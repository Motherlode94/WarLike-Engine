import {validParticleTexture,MAX_PARTICLE_TEXTURE_BYTES,particlePresets,particlePresetData,particleInspectorModule,parseParticleKeys,sampleParticleKeys} from '../core/particle-system.js';
import {colliderEdit,editableCollider} from '../core/collider-editor-2d.js';
import {bindObjectReferenceDrop,objectReferenceKeys} from './object-reference-drag-drop.js';
import {defaultInputActions,inspectInputActions,inputActionDefaults} from '../core/input-actions.js';
// Fallback Inspector for registered data-driven Web components without a
// dedicated editor. Never replace a custom inspector and never mutate in Play.
import {componentChoices,resetObjectComponent,removeObjectComponent,componentRemovalBlockers,validateEditorProperty} from '../core/component-definitions.js';
import {commonInspectorFields,inspectValue,setInspectorValue,inspectorNumber} from '../core/inspector-model.js';
import {state,notify} from '../core/state.js';
import {record} from '../core/history.js';
import {workspace} from '../core/workspaces.js';
import {orthographicSizeForLegacyZoom} from '../core/scene-camera-2d.js';

export function editCustomInputAction(config,name,binding,previous=null){
 if(!config||typeof config!=='object'||config.customActions!=null&&(typeof config.customActions!=='object'||Array.isArray(config.customActions)))return {ok:false,error:'Le registre existant doit être conservé et corrigé avant édition.'};
 const actions=config.customActions||{};
 if(typeof name!=='string'||!/^[A-Za-z][A-Za-z0-9_-]{0,63}$/.test(name)||['constructor','prototype','__proto__'].includes(name))return {ok:false,error:'Nom : lettre initiale, puis lettres, chiffres, _ ou - (64 caractères).'};
 if(name!==previous&&(Object.hasOwn(inputActionDefaults,name)||Object.hasOwn(actions,name)))return {ok:false,error:'Ce nom est déjà utilisé ou réservé à une commande native.'};
 if(previous!=null&&!Object.hasOwn(actions,previous))return {ok:false,error:'Action d’origine introuvable.'};
 if(previous==null&&Object.keys(actions).length>=64)return {ok:false,error:'64 actions personnalisées maximum dans cet éditeur.'};
 if(typeof binding!=='string'||inspectInputActions({...defaultInputActions(),forward:binding}).length)return {ok:false,error:'Entre une à huit touches ou commandes de manette valides, séparées par des virgules.'};
 const next={...actions};if(previous!=null&&previous!==name)delete next[previous];Object.defineProperty(next,name,{value:binding.trim(),enumerable:true,writable:true,configurable:true});config.customActions=next;return {ok:true};
}
export function removeCustomInputAction(config,name){if(!config?.customActions||Array.isArray(config.customActions)||!Object.hasOwn(config.customActions,name))return false;delete config.customActions[name];return true;}
const inputLabels={enabled:'Commandes activées',replaceDefaults:'Remplacer les touches par défaut',forward:'Avancer',backward:'Reculer',left:'Gauche',right:'Droite',sprint:'Courir',jump:'Sauter',dodge:'Esquiver',interact:'Interagir',handbrake:'Frein à main',crouch:'S’accroupir',flashlight:'Lampe'};
function customInputEditor(body,config){
 const section=document.createElement('section');section.className='custom-input-actions';section.append(text('h4','Actions personnalisées'));
 const actions=config.customActions;
 if(actions!=null&&(typeof actions!=='object'||Array.isArray(actions))){section.append(text('p','Le registre existant est conservé ; son format ne permet pas cette édition.'));body.append(section);return;}
 const row=(name='',binding='',fresh=false)=>{
  const line=document.createElement('div');line.className='custom-input-action-row';line.dataset.actionName=name;
  const key=document.createElement('input'),value=document.createElement('input'),save=document.createElement('button'),error=document.createElement('p');key.value=name;value.value=String(binding);key.maxLength=64;value.maxLength=256;
  key.setAttribute('aria-label',fresh?'Nouvelle action':'Nom de l’action '+name);value.setAttribute('aria-label',fresh?'Touches de la nouvelle action':'Touches de l’action '+name);key.placeholder='ex. utiliser';value.placeholder='ex. v, gamepad0:button2';save.type='button';save.textContent=fresh?'Ajouter l’action':'Enregistrer '+name;error.setAttribute('role','alert');
  key.disabled=value.disabled=save.disabled=state.playing;
  save.onclick=()=>{if(state.playing)return;const result=editCustomInputAction(config,key.value.trim(),value.value,fresh?null:name);if(!result.ok){error.textContent=result.error;return;}record('Input : '+(fresh?'ajouter':'modifier')+' une action');notify();};line.append(key,value,save);
  if(!fresh){const remove=document.createElement('button');remove.type='button';remove.textContent='Supprimer '+name;remove.disabled=state.playing;remove.onclick=()=>{if(!state.playing&&removeCustomInputAction(config,name)){record('Input : supprimer une action');notify()}};line.append(remove);}
  line.append(error);section.append(line);
 };
 for(const [name,binding] of Object.entries(actions||{}))row(name,binding);row('','',true);body.append(section);
}
const dedicated=new Set([
 'webScripts','warScripts','sequence','animatorGraph',
 'collider2d','rigidbody2d','joint2d','effector2d','controller2d','collider3d','rigidbody3d','joint3d',
 'controller3d','cameraRig','sceneCamera3d','uiCanvas','uiRect','uiElement','stats','inventory','ai',
 'adventure','adventureInteractable','survival','survivalNode','survivalWorld',
 'superhero','rpgProgression','simulationNode','tacticalUnit'
]);
// Extension components declare a typed schema in their manifest. The fallback
// Inspector honours it (enum choices, number limits, colour format) so an edit
// can never store a value the manifest itself would reject. Stored values that
// already break the schema are displayed and kept untouched (WL-COMPAT-001).
export function extensionPropertyMeta(definition,path){
 if(!definition?.extension||!Array.isArray(path)||path.length!==1)return null;
 const properties=definition.properties;
 if(!properties||typeof properties!=='object'||!Object.hasOwn(properties,path[0]))return null;
 const meta=properties[path[0]];
 return meta&&typeof meta==='object'&&typeof meta.type==='string'?meta:null;
}
export function validateExtensionEdit(definition,path,value){
 const meta=extensionPropertyMeta(definition,path);
 return meta?validateEditorProperty(meta,value):value;
}
export function extensionNumberHint(meta){
 if(meta?.type!=='number')return '';
 const min=Number.isFinite(meta.min),max=Number.isFinite(meta.max);
 return min&&max?'Entre '+meta.min+' et '+meta.max:min?'Minimum '+meta.min:max?'Maximum '+meta.max:'';
}
const text=(tag,value,cls='')=>{const e=document.createElement(tag);e.textContent=value;if(cls)e.className=cls;return e};
export function genericComponentDefinitions(entity,mode,rendered=[]){
 const present=new Set(rendered);
 return componentChoices(mode).filter(d=>!dedicated.has(d.id)&&
   entity?.[d.id]!=null&&!present.has(d.id)&&
   entity[d.id]&&typeof entity[d.id]==='object'&&!Array.isArray(entity[d.id]));
}
// Read-only visualization of the same normalized keys used by the runtime.
// Edit the adjacent key string; no independent visual/runtime data to diverge.
function particleCurvePreview(key,value){
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 svg.setAttribute('viewBox','0 0 240 44');svg.setAttribute('width','100%');svg.setAttribute('height','44');svg.setAttribute('role','img');svg.setAttribute('aria-label','Aperçu '+key);
 const shape=(tag,attrs)=>{const node=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))node.setAttribute(k,String(v));svg.append(node);return node};
 const color=key==='colorKeys',velocity=key.startsWith('velocity'),keys=parseParticleKeys(value,{color,min:velocity?-4000:0,max:velocity?4000:key==='alphaKeys'?1:3});
 shape('rect',{x:0,y:0,width:240,height:44,rx:3,fill:'#20242d'});
 if(!keys.length){const label=shape('text',{x:8,y:25,fill:'#c0c5d0','font-size':11});label.textContent='Courbe par défaut';return svg}
 if(color){for(let i=0;i<60;i++)shape('rect',{x:i*4,y:3,width:4,height:38,fill:sampleParticleKeys(keys,(i+.5)/60,'#ffffff')});return svg}
 const values=keys.map(k=>Number(k.value)),lo=velocity?Math.min(0,...values):0,hi=Math.max(key==='alphaKeys'?1:velocity?1:3,...values),range=Math.max(.0001,hi-lo);
 const y=v=>40-36*(v-lo)/range;
 shape('line',{x1:0,y1:y(0),x2:240,y2:y(0),stroke:'#727985','stroke-width':.5});
 const points=Array.from({length:61},(_,i)=>[i*4,y(Number(sampleParticleKeys(keys,i/60,0)))].join(',')).join(' ');
 shape('polyline',{points,fill:'none',stroke:'#76c8f2','stroke-width':1.5});
 for(const k of keys)shape('circle',{cx:k.time*240,cy:y(Number(k.value)),r:2,fill:'#f2f6ff'});
 return svg;
}

export function renderGenericComponents(root,entity){
 const shown=[...root.querySelectorAll(':scope>.inspector-component')]
  .map(card=>card.dataset.componentKey).filter(Boolean);
 for(const definition of genericComponentDefinitions(entity,workspace.mode,shown)){
  const card=document.createElement('details');
  card.className='inspector-component';
  card.dataset.componentKey=definition.id;
  card.dataset.componentTitle=definition.name;
  const summary=text('summary',definition.name);
  const body=document.createElement('div');body.className='component-content';
  // Fields added to a component later appear on older data too; nothing is
  // written until the user edits one (WL-COMPAT-001).
  let defaults={};try{defaults=definition.create?.()||{}}catch{}
  const data=entity[definition.id],view=defaults&&typeof defaults==='object'&&!Array.isArray(defaults)?{...defaults,...data}:data;
  // The curves (size, opacity) are edited in the FX Studio; the plain values stay in this card.
  if(definition.id==='fxEmitter'){const open=document.createElement('button');open.type='button';open.textContent='Courbes et préréglages · FX Studio';open.onclick=()=>document.dispatchEvent(new CustomEvent('warlike:fx-open',{detail:{id:entity.id}}));body.append(open)}
  if(editableCollider(entity,definition.id)){const edit=document.createElement('button');edit.type='button';edit.textContent='Edit Collider';edit.disabled=state.playing;edit.setAttribute('aria-pressed',String(colliderEdit.id===entity.id&&colliderEdit.key===definition.id));edit.onclick=()=>{if(state.playing)return;const active=colliderEdit.id===entity.id&&colliderEdit.key===definition.id;colliderEdit.id=active?null:entity.id;colliderEdit.key=active?null:definition.id;notify()};body.append(edit);}
  const particleGroups=new Map();
  const groupFor=key=>{
   if(definition.id!=='particleSystem')return body;
   const name=particleInspectorModule(key);
   if(!particleGroups.has(name)){
    const section=document.createElement('details');section.open=name==='Main'||name==='Emission';
    section.className='particle-inspector-module';section.append(text('summary',name));body.append(section);particleGroups.set(name,section);
   }
   return particleGroups.get(name);
  };
  if(definition.id==='particleSystem'){
   const bar=document.createElement('section'),select=document.createElement('select'),apply=text('button','Appliquer le preset');
   const empty=document.createElement('option');empty.value='';empty.textContent='Choisir un preset';select.append(empty);
   for(const [id,preset] of Object.entries(particlePresets)){const option=document.createElement('option');option.value=id;option.textContent=preset.label;select.append(option)}
   select.setAttribute('aria-label','Particle System · preset');select.disabled=state.playing;apply.type='button';apply.disabled=true;
   select.onchange=()=>{apply.disabled=state.playing||!select.value};
   apply.onclick=()=>{if(state.playing||!state.entities.includes(entity)||entity.particleSystem!==data)return;
    const next=particlePresetData(select.value,data);if(!next)return;
    if(!confirm('Appliquer ce preset ? Les réglages de simulation seront remplacés. La texture et les références sont conservées.'))return;
    entity.particleSystem=next;record('Particle System : preset '+select.value);notify();
   };
   bar.append(select,apply);body.append(bar);
  }
  const fields=commonInspectorFields([view]);
  for(const path of fields){
   if(definition.id==='inputActions'&&path[0]==='customActions')continue;
   if(definition.id==='particleSystem'&&path[0]==='textureDataUrl')continue;
   if(definition.id==='camera2d'&&['backgroundImage','backgroundLayers'].includes(path[0]))continue;
   if(definition.id==='camera2d'&&path[0].startsWith('rts')&&view.mode!=='strategy')continue;
   if(definition.id==='camera2d'&&/^(deadZone|lookAhead|bounds)/.test(path[0])&&view.mode!=='follow')continue;
   if(definition.id==='camera2d'&&/^bounds(Min|Max)/.test(path[0])&&!view.boundsEnabled)continue;
   const value=inspectValue(view,path),missing=path.length===1&&!Object.hasOwn(data,path[0]);
   if(!['boolean','string','number'].includes(typeof value))continue;
   const row=document.createElement('div');row.className='property-row';
   const name=text('label',definition.fieldLabels?.[path.join('.')]||(definition.id==='inputActions'?inputLabels[path[0]]:null)||path.join(' · '));
   const fieldOptions=definition.fieldOptions?.[path.join('.')];
   const meta=extensionPropertyMeta(definition,path);
   const enumOptions=meta?.type==='enum'&&Array.isArray(meta.options)?meta.options.filter(option=>typeof option===typeof value):null;
   const choices=definition.fieldChoices?.[path.join('.')]||(enumOptions?.length?(enumOptions.includes(value)?enumOptions:[...enumOptions,value]):null);
   const cameraMode=Array.isArray(fieldOptions)||['sceneCamera3d','camera2d'].includes(definition.id)&&path.length===1&&path[0]==='mode';
   const reference=objectReferenceKeys.includes(path.at(-1))&&typeof value==='number';
   const input=document.createElement(cameraMode||choices||reference?'select':'input');
   if(reference){
    const key=path.at(-1),others=['sourceId','connectedId'].includes(key)?state.entities.filter(o=>o.id!==entity.id):state.entities;
    const objects=[{id:0,name:key==='connectedId'?'Aucun · point du monde':'Aucun'},...others];if(value&&!objects.some(o=>o.id===value))objects.push({id:value,name:'Référence manquante'});
    for(const object of objects){const option=document.createElement('option');option.value=String(object.id);option.textContent=object.name+' · #'+object.id;input.append(option)}
    bindObjectReferenceDrop(input);
   }else if(cameraMode){
    const modes=Array.isArray(fieldOptions)?fieldOptions:definition.id==='camera2d'?[['fixed','Fixed · position dans la scène'],['follow','Follow · suivre la cible'],['strategy','Stratégie (RTS) · déplacer et zoomer en Play']]:[['fixed','Fixed · caméra libre'],['thirdPerson','Third Person · orbite / souris'],['follow','Follow (ancien mode)'],['firstPerson','First Person · joueur']];
    for(const [kind,label] of modes){
     const option=document.createElement('option');option.value=kind;option.textContent=label;input.append(option);
    }
   }else if(choices){for(const choice of choices){const option=document.createElement('option');option.value=String(choice);option.textContent=enumOptions&&!enumOptions.includes(choice)?choice+' · valeur hors schéma':String(choice);input.append(option)}}else input.type=typeof value==='boolean'?'checkbox':typeof value==='string'&&/^#[0-9a-f]{6}$/i.test(value)?'color':'text';
   if(!cameraMode&&typeof value==='number')input.inputMode='decimal';
   if(typeof value==='boolean')input.checked=value;else input.value=String(value);
   const hint=extensionNumberHint(meta);if(hint)input.title=hint;
   input.setAttribute('aria-label',name.textContent);if(definition.id==='inputActions')input.setAttribute('aria-label',inputLabels[path[0]]||path.join(' · '));
   input.onchange=()=>{
    try{
     let next=typeof value==='boolean'?input.checked:
       typeof value==='number'?inspectorNumber(input.value):input.value;
     if(meta)next=validateExtensionEdit(definition,path,next);
     if(missing&&typeof next===typeof value)entity[definition.id][path[0]]=next;
     else if(!setInspectorValue([entity[definition.id]],path,next))throw Error('Propriété non modifiable');
     record('Inspector : '+definition.name+' · '+path.join('.'));notify();
    }catch(error){if(input.setCustomValidity){input.setCustomValidity(error.message);input.reportValidity?.()}}
   };
   input.oninput=()=>input.setCustomValidity?.('');
   row.append(name,input);groupFor(path[0]).append(row);
   if(definition.id==='particleSystem'&&['sizeKeys','alphaKeys','colorKeys','velocityXKeys','velocityYKeys','velocityZKeys'].includes(path[0]))groupFor(path[0]).append(particleCurvePreview(path[0],value));
  }
  if(definition.id==='inputActions')customInputEditor(body,entity.inputActions);
  if(definition.id==='particleSystem'){
   const cfg=entity.particleSystem,section=document.createElement('section'),file=document.createElement('input'),label=text('label','Texture de particule · PNG embarqué (1 Mio, 1024 × 1024 max.)'),clear=text('button','Retirer la texture'),status=text('p',cfg.textureDataUrl?'Texture enregistrée':'Aucune texture · rendu procédural');
   file.type='file';file.accept='image/png';file.disabled=clear.disabled=state.playing;clear.type='button';
   const current=()=>!state.playing&&state.entities.includes(entity)&&entity.particleSystem===cfg;
   file.onchange=()=>{const image=file.files?.[0];if(!image)return;if(image.type!=='image/png'||image.size>MAX_PARTICLE_TEXTURE_BYTES){status.textContent='PNG trop volumineux ou format non accepté.';return}
    const reader=new FileReader();reader.onerror=()=>{status.textContent='Lecture impossible.'};reader.onload=()=>{if(!current())return;const data=validParticleTexture(reader.result);if(!data){status.textContent='PNG invalide ou dimensions excessives.';return}
     const decoded=new Image();decoded.onerror=()=>{status.textContent='PNG non décodable.'};decoded.onload=()=>{if(!current())return;cfg.textureDataUrl=data;record('Particle System : texture');notify()};decoded.src=data;};reader.readAsDataURL(image);
   };
   clear.onclick=()=>{if(current()){cfg.textureDataUrl='';record('Particle System : retirer la texture');notify()}};
   label.append(file);section.append(label,clear,status);groupFor('textureDataUrl').append(section);
  }
  if(definition.id==='camera2d'){
   const upload=document.createElement('input'),label=text('label','Image de fond PNG'),clear=text('button','Retirer l’image');upload.type='file';upload.accept='image/png';upload.disabled=clear.disabled=state.playing;clear.type='button';
   upload.onchange=async()=>{const file=upload.files?.[0];if(!file)return;if(file.type!=='image/png'||file.size>1024*1024)return alert('PNG de 1 Mio maximum.');const reader=new FileReader();reader.onload=()=>{if(state.playing||!state.entities.includes(entity)||!entity.camera2d)return;entity.camera2d.backgroundImage=String(reader.result);entity.camera2d.backgroundMode='image';record('Camera 2D : image de fond');notify()};reader.readAsDataURL(file)};
   clear.onclick=()=>{if(state.playing)return;entity.camera2d.backgroundImage='';record('Camera 2D : retirer le fond');notify()};label.append(upload);body.append(label,clear);
   const section=document.createElement('section');section.append(text('h4','Parallax · couches arrière vers avant'));
   const layers=Array.isArray(entity.camera2d.backgroundLayers)?entity.camera2d.backgroundLayers:[];
   const commitLayers=()=>{entity.camera2d.backgroundLayers=layers;record('Camera 2D : parallax');notify()};
   for(const [index,layer] of layers.entries()){
    const row=document.createElement('fieldset');row.append(text('legend','Couche '+(index+1)));
    for(const [key,title,initial] of [['factorX','Facteur X',.2],['factorY','Facteur Y',0],['opacity','Opacité',1],['offsetX','Décalage X',0],['offsetY','Décalage Y',0],['scrollX','Défilement X · px/s',0],['scrollY','Défilement Y · px/s',0]]){
     const input=document.createElement('input'),label=text('label',title);input.type='number';input.step='.1';input.value=String(layer[key]??initial);input.onchange=()=>{const value=Number(input.value);if(Number.isFinite(value)){layer[key]=value;commitLayers()}};label.append(input);row.append(label);
    }
    for(const [key,title] of [['repeatX','Répéter X'],['repeatY','Répéter Y']]){const input=document.createElement('input'),label=text('label',title);input.type='checkbox';input.checked=!!layer[key];input.onchange=()=>{layer[key]=input.checked;commitLayers()};label.append(input);row.append(label)}
    const file=document.createElement('input');file.type='file';file.accept='image/png';file.disabled=state.playing;file.onchange=()=>{const image=file.files?.[0];if(!image||image.type!=='image/png'||image.size>1024*1024)return;const reader=new FileReader();reader.onload=()=>{if(state.playing||!state.entities.includes(entity)||entity.camera2d.backgroundLayers!==layers||!layers.includes(layer))return;layer.image=String(reader.result);commitLayers()};reader.readAsDataURL(image)};row.append(file);
    const remove=text('button','Retirer la couche');remove.type='button';remove.disabled=state.playing;remove.onclick=()=>{if(!state.playing){layers.splice(index,1);commitLayers()}};row.append(remove);section.append(row);
   }
   const add=text('button','Ajouter une couche');add.type='button';add.disabled=state.playing||layers.length>=8;add.onclick=()=>{if(state.playing||layers.length>=8)return;layers.push({image:'',factorX:.2,factorY:0,opacity:1,offsetX:0,offsetY:0,fit:'cover'});entity.camera2d.backgroundMode='parallax';commitLayers()};section.append(add);body.append(section);
  }
  if(definition.id==='camera2d'&&entity.camera2d.sizeMode!=='orthographic'){
   // Explicit, reversible conversion: same framing as now, then fixed like Unity.
   const section=document.createElement('section');section.className='camera2d-size-migration';
   section.append(text('p','Zoom ancien : la zone visible dépend de la taille de la fenêtre. Unity garde une hauteur fixe (Orthographic Size).'));
   const button=document.createElement('button');button.type='button';button.textContent='Passer en Orthographic Size (cadrage actuel)';button.disabled=state.playing;
   button.onclick=()=>{
    if(state.playing)return;
    const height=document.getElementById('canvas')?.clientHeight||720;
    entity.camera2d.orthographicSize=orthographicSizeForLegacyZoom(entity.camera2d.zoom,height);
    entity.camera2d.sizeMode='orthographic';record('Camera 2D : Orthographic Size');notify();
   };
   section.append(button);body.append(section);
  }
  if(!fields.length&&definition.id!=='navigationAgent')body.append(text('p','Ce composant contient des données complexes. Utilise son éditeur spécialisé ou la configuration de son extension.'));
  const actions=document.createElement('div');actions.className='warlike-component-actions';
  const reset=text('button','Réinitialiser'),remove=text('button','Supprimer');
  reset.type=remove.type='button';
  reset.disabled=state.playing;
  const blockers=componentRemovalBlockers(entity,definition.id);
  remove.disabled=state.playing||blockers.length>0;
  if(blockers.length)remove.title='Requis par : '+blockers.join(', ');
  reset.onclick=()=>{if(state.playing)return;if(resetObjectComponent(entity,definition.id)){record('Réinitialiser '+definition.name);notify()}};
  remove.onclick=()=>{if(state.playing)return;if(removeObjectComponent(entity,definition.id)){record('Supprimer '+definition.name);notify()}};
  actions.append(reset,remove);body.append(actions);card.append(summary,body);root.append(card);
 }
}
