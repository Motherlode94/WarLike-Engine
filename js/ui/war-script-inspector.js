import {detachScript} from '../../script-editor/core.js';
import {compileWarScript,createWarScriptInstance,warScriptBuiltin,warScriptValue,warScriptStaticApi} from '../../script-editor/warscript.js';
import {compileAttachedScript,warScriptRuntime} from '../core/war-script-runtime.js';
import {gameProject} from '../core/game-project.js';
import {state,notify} from '../core/state.js';
import {record} from '../core/history.js';
import {UNITY_ENUMS,createUnityApi} from '../core/script-api-unity.js';
import {workspace} from '../core/workspaces.js';
import {readPrefabs,prefabsForMode} from '../core/prefab-library.js';
import {prefabReference} from '../core/project-prefabs.js';
import {bindObjectReferenceDrop} from './object-reference-drag-drop.js';
import {prefabDragType} from './prefab-drag-drop.js';
const plainTypes=['int','float','bool','string','Vector3','Vector2','Color','var'];
/** A Unity object type or another script's class (GameObject, Rigidbody2D, PlayerHealth). @param {string} t */
const referenceType=t=>!plainTypes.includes(t)&&!Object.hasOwn(UNITY_ENUMS,t)&&/^[A-Z][A-Za-z0-9_]*$/.test(t)&&t!=='Quaternion';
const inspectable=(/** @type {string} */t)=>plainTypes.includes(t)||Object.hasOwn(UNITY_ENUMS,t)||referenceType(t)&&!['Collision','Collision2D','RaycastHit','RaycastHit2D','ContactPoint','ContactPoint2D','Coroutine','IEnumerator','Scene','Ray','Bounds'].includes(t);
/** Unity's nice names: moveSpeed → Move Speed. @param {string} n */
const niceName=n=>n.replace(/^_+/,'').replace(/^m_/,'').replace(/([a-z0-9])([A-Z])/g,'$1 $2').replace(/^./,c=>c.toUpperCase());
/** Scene objects a reference field may point to. @param {string} type */
function candidates(type,entities=state.entities||[]){
 const unity=createUnityApi({entity:{id:0},ctx:{entities,mode:workspace.mode==='3d'?'3d':'2d'},component:{unityAxes:true},clock:{delta:0,elapsed:0},scripts:{find:(id,script)=>entities.find(o=>o.id===id)?.warScripts?.some(c=>{const p=compileAttachedScript(c,gameProject);return p.ok&&p.className===script})}});
 if(type==='GameObject'||type==='Transform'||type==='Object')return entities;
 return entities.filter(o=>{try{return !!unity.objectField(type,o.id)}catch{return false}});
}
/** Prefabs of the library a field accepts: any for a GameObject or a Transform, else those whose root has the component. @param {string} type */
const prefabCandidates=type=>prefabsForMode(readPrefabs(),workspace.mode==='3d'?'3d':'2d').filter((/** @type {any} */p)=>{if(p.invalidVariant)return false;const data=p.nodes?.find((/** @type {any} */n)=>n.parentKey==null)?.data||p.components;try{return candidates(type,[{...data,id:1,parentId:null}]).length>0}catch{return false}});
/** A prefab dragged from Project onto the field. @param {HTMLSelectElement} select */
function bindPrefabFieldDrop(select){
 const accepts=(/** @type {DragEvent} */e)=>!state.playing&&!select.disabled&&Array.from(e.dataTransfer?.types||[]).includes(prefabDragType),clear=()=>select.classList.remove('editor-reference-drop-target');
 select.addEventListener('dragover',e=>{if(!accepts(e))return;e.preventDefault();e.stopPropagation();if(e.dataTransfer)e.dataTransfer.dropEffect='copy';select.classList.add('editor-reference-drop-target')});select.addEventListener('dragleave',clear);
 select.addEventListener('drop',e=>{clear();if(!accepts(e))return;e.preventDefault();e.stopPropagation();
  try{const value='prefab:'+JSON.parse(e.dataTransfer?.getData(prefabDragType)||'{}').id;if(![...select.options].some(o=>o.value===value))throw Error('Ce prefab n’a pas le composant attendu par ce champ.');select.setCustomValidity('');select.value=value;select.dispatchEvent(new Event('change',{bubbles:true}))}
  catch(error){select.setCustomValidity(/** @type {any} */(error).message);select.reportValidity()}});
}
// In Play the fields show the running script (`live`) and can be edited: the new value is given to the instance and is
// undone at Stop, as in Unity. References and the scripts themselves stay locked.
export function renderWarScriptInspector(root,entity,{component,live=(/** @type {{input:any,read:()=>any}} */_)=>{}}){
 for(const [index,script] of (entity.warScripts||[]).entries()){
  const gd=/\.gd$/i.test(script.name||'');
  component(root,(gd?'GDScript':'WarScript')+' · '+script.name,body=>{
   const info=document.createElement('p');info.textContent=gd?'.gd · compatibilité v0.1 · Play Web / export Web':'.wls · Play Web / C# local · export Web';body.append(info);
   const open=document.createElement('button');open.type='button';open.textContent=gd?'Modifier le GDScript':'Modifier le WarScript';open.disabled=state.playing;open.onclick=()=>document.dispatchEvent(new CustomEvent('warlike:script-open',{detail:{language:gd?'gdscript':'warscript',entityId:entity.id,scriptId:script.scriptId}}));body.append(open);
   const detach=document.createElement('button');detach.type='button';detach.textContent='Retirer le script de cet objet';detach.disabled=state.playing;detach.onclick=()=>{if(!state.playing&&detachScript(entity,script.scriptId)){record('Retirer '+script.name);notify()}};body.append(detach);
   const remove=document.createElement('button');remove.type='button';remove.textContent='Supprimer le script du projet';remove.disabled=state.playing;remove.onclick=()=>document.dispatchEvent(new CustomEvent('warlike:script-delete',{detail:{scriptId:script.scriptId}}));body.append(remove);
   const program=compileAttachedScript(script,gameProject);
   if(!program.ok){const error=document.createElement('p');error.textContent=program.diagnostics.map(d=>d.line+':'+d.column+' · '+d.message).join('\n');error.className='inspector-script-error';body.append(error);return}
   let defaults;try{defaults=createWarScriptInstance(program,warScriptStaticApi).fields}catch(error){const p=document.createElement('p');p.textContent=error.message;body.append(p);return}
   // WS.25: object fields (classes) are created by the script, not edited in the Inspector.
   // Unity fields: [Header], [Tooltip], [Range], [Space], Color, enums and scene references (GameObject, Rigidbody, another script).
   for(const field of program.fields.filter(f=>f.public&&!f.static&&inspectable(f.type))){
    const current=()=>script.runtime?.fields?.[field.name]??script.values?.[field.name]??defaults[field.name];
    const value=state.playing?script.runtime?.fields?.[field.name]??script.values?.[field.name]??defaults[field.name]:script.values?.[field.name]??defaults[field.name];
    if(field.header){const h=document.createElement('strong');h.className='warlike-component-header';h.textContent=field.header;body.append(h)}
    else if(field.space){const gap=document.createElement('div');gap.style.height='8px';body.append(gap)}
    const row=document.createElement('label');row.className='warlike-component-field';if(field.tooltip)row.title=field.tooltip;const label=document.createElement('span');label.textContent=niceName(field.name);row.append(label);
    const commit=(/** @type {any} */assigned,/** @type {HTMLInputElement|HTMLSelectElement} */input)=>{try{if(Array.isArray(field.range)&&typeof assigned==='number')assigned=Math.min(field.range[1],Math.max(field.range[0],assigned));if(typeof field.min==='number'&&typeof assigned==='number')assigned=Math.max(field.min,assigned);if(!referenceType(field.type)&&!program.enums?.[field.type])warScriptValue(field.type,assigned);if(state.playing){input.setCustomValidity('');if(!warScriptRuntime.setField(script,field.name,assigned))throw Error('Le script ne tourne pas.');return}script.values??={};script.values[field.name]=assigned;delete script.runtime;record('WarScript : '+field.name);notify()}catch(error){input.setCustomValidity(error.message);input.reportValidity()}};
    // An enum declared in the script (public State state;): a list of its values, stored as {$enum, value, index}.
    const userEnum=program.enums?.[field.type];
    if(userEnum){
     const select=document.createElement('select');select.setAttribute('aria-label','WarScript '+field.name);live({input:select,read:()=>String(userEnum.members.indexOf(current()?.value))});
     userEnum.members.forEach((/** @type {string} */name,/** @type {number} */i)=>{const option=document.createElement('option');option.value=String(i);option.textContent=name;if(value?.value===name)option.selected=true;select.append(option)});
     select.onchange=()=>{const i=Number(select.value);commit({$enum:field.type,value:userEnum.members[i],index:userEnum.values[i]},select)};row.append(select);body.append(row);continue}
    if(referenceType(field.type)){
     // A scene reference is stored as the object's id (0 = None), like dragging an object onto the field in Unity.
     const select=document.createElement('select');select.disabled=state.playing;select.setAttribute('aria-label','WarScript '+field.name);
     const none=document.createElement('option');none.value='0';none.textContent='None ('+field.type+')';select.append(none);
     const target=(/** @type {any} */v)=>typeof v==='number'?v:v&&typeof v==='object'&&Number.isSafeInteger(v.id)?v.id:0,id=target(value),asset=prefabReference(script.values?.[field.name]);live({input:select,read:()=>asset&&state.playing?'prefab:'+asset:String(target(current()))});
     for(const o of candidates(field.type)){const option=document.createElement('option');option.value=String(o.id);option.textContent=(o.name||'Objet #'+o.id)+' (#'+o.id+')';if(o.id===id)option.selected=true;select.append(option)}
     const prefabs=prefabCandidates(field.type);
     if(prefabs.length||asset){
      const group=document.createElement('optgroup');group.label='Prefabs';for(const p of prefabs)group.append(new Option(p.name,'prefab:'+p.id));
      if(asset&&!prefabs.some((/** @type {any} */p)=>p.id===asset))group.append(new Option('Prefab absent de la bibliothèque','prefab:'+asset));select.append(group);if(asset)select.value='prefab:'+asset;
     }
     bindObjectReferenceDrop(select);bindPrefabFieldDrop(select);select.title='Glisser un objet de la Hiérarchie ou un prefab de Project';
     select.onchange=()=>commit(select.value.startsWith('prefab:')?{$prefab:select.value.slice(7)}:Number(select.value),select);row.append(select);body.append(row);continue}
    if(Object.hasOwn(UNITY_ENUMS,field.type)){
     const select=document.createElement('select');select.setAttribute('aria-label','WarScript '+field.name);live({input:select,read:()=>current()?.value});
     for(const v of UNITY_ENUMS[field.type]){const option=document.createElement('option');option.value=v;option.textContent=v;if(value?.value===v)option.selected=true;select.append(option)}
     select.onchange=()=>commit({$enum:field.type,value:select.value},select);row.append(select);body.append(row);continue}
    if(field.type==='Color'){
     const input=document.createElement('input');input.type='color';input.setAttribute('aria-label','WarScript '+field.name);const c=value||{r:1,g:1,b:1,a:1},hex=(/** @type {any} */c)=>'#'+[c.r,c.g,c.b].map(v=>Math.round(Math.min(1,Math.max(0,Number(v)||0))*255).toString(16).padStart(2,'0')).join('');input.value=hex(c);live({input,read:()=>hex(current()||c)});
     input.onchange=()=>{const n=parseInt(input.value.slice(1),16);commit({r:(n>>16&255)/255,g:(n>>8&255)/255,b:(n&255)/255,a:Number(c.a??1)},input)};row.append(input);body.append(row);continue}
    if(field.type==='string'&&field.textArea){const area=document.createElement('textarea');area.value=String(value??'');area.rows=3;live({input:area,read:()=>String(current()??'')});area.setAttribute('aria-label','WarScript '+field.name);area.onchange=()=>commit(area.value,/** @type {any} */(area));row.append(area);body.append(row);continue}
    const axes=field.type==='Vector3'?['x','y','z']:field.type==='Vector2'?['x','y']:[null];
    for(const axis of axes){const input=document.createElement('input'),v=axis?value?.[axis]??0:value;input.type=typeof v==='boolean'?'checkbox':typeof v==='number'?'number':'text';input.step=field.type==='int'?'1':'any';
     if(Array.isArray(field.range)&&!axis){input.type='range';input.min=String(field.range[0]);input.max=String(field.range[1]);input.step=field.type==='int'?'1':String((field.range[1]-field.range[0])/100||.01)}
     if(input.type==='checkbox')input.checked=v;else input.value=String(v);input.setAttribute('aria-label','WarScript '+field.name+(axis?' '+axis:''));live({input,read:()=>{const now=current();return axis?now?.[axis]??0:now}});
     input.onchange=()=>{const next=input.type==='checkbox'?input.checked:input.type==='number'||input.type==='range'?(input.value.trim()?Number(input.value):NaN):input.value;commit(axis?{...((state.playing?current():value)||{}),[axis]:next}:next,input)};row.append(input);
     if(input.type==='range'){const shown=document.createElement('output');shown.textContent=String(v);input.oninput=()=>{shown.textContent=input.value};row.append(shown)}}
    body.append(row);
   }
   const status=document.createElement('small');status.textContent=script.runtime?.error||('✓ Script valide · '+Object.keys(program.methods).join(', '));body.append(status);
  });const card=root.lastElementChild;card.dataset.warScriptIndex=String(index);card.dataset.componentKey='warScripts';
 }
}
