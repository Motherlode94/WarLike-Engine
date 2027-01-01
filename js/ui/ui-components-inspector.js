import {defaultUiCanvas,defaultUiRect,defaultUiElement,validateUiCanvas,validateUiRect,repairUiCanvas,repairUiRect,uiLayoutTree,resolveUiRect} from '../core/ui-canvas-layout.js';
import {UI_ANCHOR_H,UI_ANCHOR_V,uiAnchorPresetOf,applyUiAnchorPreset,uiRectOffsets,setUiRectOffset} from '../core/ui-rect-edit.js';
import {childAlignments,readUiFontFile,registerUiFont,uiFontState,uiFontElement} from '../core/ui-layout-components.js';
import {state,notify} from '../core/state.js';
import {record} from '../core/history.js';
import {compileAttachedScript} from '../core/war-script-runtime.js';
import {gameProject} from '../core/game-project.js';
import {catalog,urlFor} from '../assets/catalog.js';
import {canvasEditSize,applyPicture,filePicture} from './ui-canvas-view.js';
const LIFECYCLE=new Set(['Awake','Start','Update','FixedUpdate','LateUpdate','OnEnable','OnDisable','OnDestroy']);
/** Public methods a Button may call on an object's scripts (none or one simple parameter), like Unity's list. @param {any} target */
function callableMethods(target){
 const out=[];
 for(const component of target?.warScripts||[]){let program;try{program=compileAttachedScript(component,gameProject)}catch{continue}if(!program?.ok)continue;
  for(const [name,sig] of Object.entries(program.methodSignatures||{})){if(LIFECYCLE.has(name)||/^On(Collision|Trigger)/.test(name)||sig.parameters.length>1||sig.parameters.some(p=>!['int','float','string','bool'].includes(p.type)))continue;out.push({script:program.className||component.name,name,param:sig.parameters[0]?.type||''})}}
 return out;
}
/** Unity's « On Click () » list: object + method (+ argument), run in Play when the button is clicked. */
function onClickList(body,entity){
 const box=document.createElement('fieldset');box.className='warlike-onclick';box.style.cssText='border:1px solid #3c4450;border-radius:4px;padding:6px;margin:6px 0';
 const legend=document.createElement('legend');legend.textContent='On Click ()';box.append(legend);
 const list=Array.isArray(entity.uiElement.onClick)?entity.uiElement.onClick:[];
 const commit=(next,label)=>{entity.uiElement.onClick=next;record('On Click () · '+label);notify()};
 if(!list.length){const empty=document.createElement('p');empty.className='inspector-note';empty.textContent='Liste vide : ajoute un appel (objet + méthode d’un script).';box.append(empty)}
 list.forEach((call,index)=>{
  const row=document.createElement('div');row.style.cssText='display:grid;grid-template-columns:1fr 1fr auto;gap:4px;margin-bottom:4px';
  const object=document.createElement('select');object.disabled=state.playing;object.setAttribute('aria-label','On Click objet '+(index+1));
  const none=document.createElement('option');none.value='0';none.textContent='None (Object)';object.append(none);
  for(const o of state.entities.filter(e=>e.warScripts?.length)){const opt=document.createElement('option');opt.value=String(o.id);opt.textContent=(o.name||'Objet')+' (#'+o.id+')';if(o.id===call.targetId)opt.selected=true;object.append(opt)}
  object.onchange=()=>commit(list.map((c,i)=>i===index?{targetId:Number(object.value),method:'',argument:''}:c),'objet');
  const method=document.createElement('select');method.disabled=state.playing||!call.targetId;method.setAttribute('aria-label','On Click méthode '+(index+1));
  const noFn=document.createElement('option');noFn.value='';noFn.textContent='No Function';method.append(noFn);
  const methods=callableMethods(state.entities.find(e=>e.id===call.targetId));
  for(const m of methods){const opt=document.createElement('option');opt.value=m.name;opt.textContent=m.script+'.'+m.name+'('+m.param+')';if(m.name===call.method)opt.selected=true;method.append(opt)}
  method.onchange=()=>commit(list.map((c,i)=>i===index?{...c,method:method.value,argument:''}:c),'méthode');
  const remove=document.createElement('button');remove.type='button';remove.textContent='−';remove.title='Retirer cet appel';remove.disabled=state.playing;remove.setAttribute('aria-label','Retirer l’appel '+(index+1));
  remove.onclick=()=>commit(list.filter((_,i)=>i!==index),'retirer');
  row.append(object,method,remove);box.append(row);
  const param=methods.find(m=>m.name===call.method)?.param;
  if(param){const arg=document.createElement('input');arg.type=param==='bool'?'checkbox':param==='string'?'text':'number';arg.disabled=state.playing;arg.setAttribute('aria-label','On Click argument '+(index+1));
   if(arg.type==='checkbox')arg.checked=call.argument===true||call.argument==='true';else arg.value=String(call.argument??'');
   arg.onchange=()=>commit(list.map((c,i)=>i===index?{...c,argument:arg.type==='checkbox'?arg.checked:arg.type==='number'?Number(arg.value):arg.value}:c),'argument');box.append(arg)}
 });
 const add=document.createElement('button');add.type='button';add.textContent='＋ Ajouter';add.disabled=state.playing||list.length>=16;add.setAttribute('aria-label','Ajouter un appel On Click');
 add.onclick=()=>commit([...list,{targetId:0,method:'',argument:''}],'ajouter');box.append(add);body.append(box);
}
/** The picture of an element: chosen in the 2D Library — in 3D projects too — or brought from the computer. @param {HTMLElement} body @param {any} entity */
function picturePicker(body,entity){
 const box=document.createElement('details');box.className='warlike-picture-picker';const title=document.createElement('summary'),e=entity.uiElement,asset=e.sprite?catalog.find(a=>a.id===e.sprite):null;title.textContent='🖼 Choisir une image'+(asset?' · '+asset.name:e.texture?' · image importée':'');box.append(title);
 const put=picture=>{if(state.playing||!applyPicture(entity,picture))return;record('Image de '+entity.name);notify()};
 box.addEventListener('toggle',()=>{if(!box.open||box.childElementCount>1)return;
  const search=document.createElement('input'),grid=document.createElement('div'),note=document.createElement('p');search.type='search';search.placeholder='Rechercher : button, panel, icon…';search.setAttribute('aria-label','Rechercher une image');search.style.width='100%';grid.style.cssText='display:grid;grid-template-columns:repeat(auto-fill,minmax(54px,1fr));gap:4px;max-height:230px;overflow:auto;margin:6px 0';note.className='inspector-note';
  const fill=()=>{const words=search.value.toLowerCase().split(/\s+/).filter(Boolean),rank=a=>/^ui|interface|hud|button|panel|icon/i.test(a.id+' '+a.category)?0:1,found=catalog.filter(a=>{const t=(a.id+' '+a.name+' '+a.category).toLowerCase();return words.every(w=>t.includes(w))}).sort((a,b)=>rank(a)-rank(b)).slice(0,60);
   grid.replaceChildren(...found.map(a=>{const b=document.createElement('button');b.type='button';b.title=a.name;b.disabled=state.playing;b.style.cssText='aspect-ratio:1;padding:3px;background:#20252b';const img=document.createElement('img');img.loading='lazy';img.alt=a.name;img.src=urlFor(a.id);img.style.cssText='width:100%;height:100%;object-fit:contain';b.append(img);b.onclick=()=>put({sprite:a.id,name:a.name});return b}));note.textContent=found.length?'':'Aucune image trouvée.'};
  search.oninput=fill;box.append(search,grid,note);
  if(['image','rawImage'].includes(e.kind)){const file=document.createElement('input');file.type='file';file.accept='image/png,image/jpeg,image/webp,image/gif';file.disabled=state.playing;file.setAttribute('aria-label','Importer une image');file.onchange=async()=>{const list=state.entities;try{const picture=await filePicture(file.files?.[0]||null);if(state.entities===list)put(picture)}catch(error){note.textContent=String(error?.message||error)}};box.append(file)}
  fill()});
 body.append(box);
}
// Native UI authoring inspector. Stores component data on GameObjects rather
// than a separate HTML UI builder. No event/script execution in editor.
const panel=(root,title)=>{
 const node=document.createElement('details');node.className='inspector-component';node.dataset.componentTitle=title;node.open=false;
 const heading=document.createElement('summary');heading.textContent=title;
 const content=document.createElement('div');content.className='component-content';
 node.append(heading,content);root.append(node);return content;
};
// ---- Unity RectTransform header: anchor presets and Pos / Width or Left / Right fields --------------------
/** Where the element is, in canvas units at the reference resolution: its rectangle and its parent's. @param {any} entity */
export function uiRectPlacement(entity){
 const byId=id=>state.entities.find(e=>e.id===id);let canvas=entity;for(let i=0;canvas&&!canvas.uiCanvas&&i<64;i++)canvas=canvas.parentId!=null?byId(canvas.parentId):null;
 if(!canvas||canvas===entity)return null;
 // The canvas is laid out at the size of the game view (Canvas Scaler), in canvas units.
 const view=globalThis.document?.getElementById?.('viewport'),ref=repairUiCanvas(canvas.uiCanvas).referenceResolution;
 // While the Canvas is edited flat, at the screen size chosen there.
 const flat=canvasEditSize(),w=flat?flat[0]:view?.clientWidth>0?view.clientWidth:ref[0],h=flat?flat[1]:view?.clientHeight>0?view.clientHeight:ref[1];
 let item=null;try{item=uiLayoutTree(state.entities,w,h,{all:true}).find(i=>i.id===entity.id)}catch{}
 if(item){const k=1/(item.scale||1),sc=r=>({x:r.x*k,y:r.y*k,width:r.width*k,height:r.height*k});return {rect:sc(item.rect),parent:sc(item.parentRect),driven:item.driven}}
 // Inactive objects are not laid out: place them against the canvas.
 const parent={x:0,y:0,width:ref[0],height:ref[1]};return {rect:resolveUiRect(entity.uiRect,parent),parent,driven:false};
}
// A single diagram encodes both axes without depending on font metrics.
function anchorIcon(h,v){
 const icon=document.createElementNS('http://www.w3.org/2000/svg','svg');
 icon.setAttribute('viewBox','0 0 24 24');
 icon.setAttribute('aria-hidden','true');
 icon.style.cssText='display:block;width:22px;height:22px;max-width:100%;max-height:100%;pointer-events:none';
 const rect=(x,y,w,height,fill)=>{
  const shape=document.createElementNS(icon.namespaceURI,'rect');
  for(const [key,value] of Object.entries({x,y,width:w,height,fill,stroke:'currentColor'}))shape.setAttribute(key,String(value));
  icon.append(shape);
 };
 rect(1.5,1.5,21,21,'none');
 if(h==='custom'||v==='custom'){
  rect(6,6,12,12,'none');
  icon.lastElementChild.setAttribute('stroke-dasharray','2 2');
 }else{
  const x={left:4,center:9,right:14,stretch:4}[h],y={top:4,middle:9,bottom:14,stretch:4}[v];
  rect(x,y,h==='stretch'?16:6,v==='stretch'?16:6,'currentColor');
 }
 return icon;
}
const anchorStyle='display:grid;place-items:center;box-sizing:border-box;padding:2px;flex:none;';
function rectTransformFields(body,entity,{save,disabled}){
 const placement=uiRectPlacement(entity),r=repairUiRect(entity.uiRect),preset=uiAnchorPresetOf(r);
 const commit=(next,label)=>{entity.uiRect=validateUiRect(next);record('RectTransform '+label);notify()};
 const head=document.createElement('div');head.className='warlike-rect-head';head.style.cssText='display:flex;gap:8px;align-items:flex-start;margin:4px 0 8px';
 // Anchor presets (Unity's square button): Shift also sets the pivot, Alt also moves the element.
 const button=document.createElement('button');button.type='button';button.className='warlike-anchor-preset';button.disabled=disabled||!placement;
 button.style.cssText=anchorStyle+'width:44px;height:44px';button.append(anchorIcon(preset.h,preset.v));
 button.title='Préréglages d’ancrage : '+preset.h+' / '+preset.v+(placement?'':' (place l’objet sous un Canvas)');button.setAttribute('aria-label','Anchor Presets');
 const pop=document.createElement('div');pop.className='warlike-anchor-popup';pop.hidden=true;pop.setAttribute('role','dialog');pop.setAttribute('aria-label','Anchor Presets');
 pop.style.cssText='position:absolute;z-index:40;background:#1f2328;border:1px solid #3c4450;border-radius:6px;padding:8px;box-shadow:0 8px 24px #0008';
 const mods=document.createElement('div');mods.style.cssText='display:flex;gap:10px;margin-bottom:6px;font-size:11px';
 const flagBox=label=>{const l=document.createElement('label'),i=document.createElement('input');i.type='checkbox';l.append(i,document.createTextNode(' '+label));mods.append(l);return i};
 const shiftBox=flagBox('Shift : pivot'),altBox=flagBox('Alt : position');
 const grid=document.createElement('div');grid.style.cssText='display:grid;grid-template-columns:repeat(4,34px);gap:4px';
 for(const v of Object.keys(UI_ANCHOR_V))for(const h of Object.keys(UI_ANCHOR_H)){
  const cell=document.createElement('button');cell.type='button';cell.dataset.anchorH=h;cell.dataset.anchorV=v;cell.append(anchorIcon(h,v));cell.title=h+' / '+v;
  cell.setAttribute('aria-label','Ancrage '+h+' '+v);cell.style.cssText=anchorStyle+'width:34px;height:34px'+(h===preset.h&&v===preset.v?';outline:2px solid #5fb0ff':'');
  cell.onclick=event=>{if(!placement)return;const now=uiRectPlacement(entity)||placement;commit(applyUiAnchorPreset(entity.uiRect,now.parent,now.rect,h,v,{pivot:event.shiftKey||shiftBox.checked,position:event.altKey||altBox.checked}),'ancrage '+h+' '+v);pop.hidden=true};
  grid.append(cell)}
 pop.append(mods,grid);
 button.onclick=()=>{pop.hidden=!pop.hidden};
 const fields=document.createElement('div');fields.style.cssText='display:grid;grid-template-columns:repeat(3,1fr);gap:4px 6px;flex:1';
 const field=(label,value,apply)=>{const l=document.createElement('label');l.style.cssText='display:flex;flex-direction:column;font-size:11px';const caption=document.createElement('span');caption.textContent=label;
  const input=document.createElement('input');input.type='number';input.step='1';input.value=String(Math.round(value*100)/100);input.disabled=disabled||!!placement?.driven;input.setAttribute('aria-label','RectTransform '+label);
  input.onchange=()=>{const v=Number(input.value);if(!Number.isFinite(v)||Math.abs(v)>100000){input.setCustomValidity('Valeur invalide.');input.reportValidity();return}input.setCustomValidity('');commit(apply(v),label)};l.append(caption,input);fields.append(l)};
 const o=uiRectOffsets(r),sx=preset.h==='stretch',sy=preset.v==='stretch'||r.anchorMin[1]!==r.anchorMax[1];
 const stretchX=sx||r.anchorMin[0]!==r.anchorMax[0];
 if(stretchX)field('Left',o.left,v=>setUiRectOffset(entity.uiRect,'left',v));else field('Pos X',r.anchoredPosition[0],v=>({...entity.uiRect,anchoredPosition:[v,entity.uiRect.anchoredPosition[1]]}));
 if(sy)field('Top',o.top,v=>setUiRectOffset(entity.uiRect,'top',v));else field('Pos Y',r.anchoredPosition[1],v=>({...entity.uiRect,anchoredPosition:[entity.uiRect.anchoredPosition[0],v]}));
 field('Pos Z',0,()=>entity.uiRect);fields.lastChild.querySelector('input').disabled=true;
 if(stretchX)field('Right',o.right,v=>setUiRectOffset(entity.uiRect,'right',v));else field('Width',r.sizeDelta[0],v=>({...entity.uiRect,sizeDelta:[v,entity.uiRect.sizeDelta[1]]}));
 if(sy)field('Bottom',o.bottom,v=>setUiRectOffset(entity.uiRect,'bottom',v));else field('Height',r.sizeDelta[1],v=>({...entity.uiRect,sizeDelta:[entity.uiRect.sizeDelta[0],v]}));
 const wrap=document.createElement('div');wrap.style.cssText='position:relative;flex:none';wrap.append(button,pop);head.append(wrap,fields);body.append(head);
 if(placement?.driven){const note=document.createElement('p');note.className='inspector-note';note.textContent='Certaines valeurs sont pilotées par le Layout Group du parent.';body.append(note)}
}
export function renderUiComponentsInspector(root,entity){
 const save=(component,key,value)=>{entity[component][key]=value;record('UI '+component+' '+key);notify()};
 const number=(body,component,key,label,min,max,step=1,fallback=null)=>{
  const row=document.createElement('label');row.className='property-row';const span=document.createElement('span');span.textContent=label;
  const input=document.createElement('input');input.type='number';input.inputMode='decimal';input.step=String(step);input.min=String(min);input.max=String(max);input.value=String(entity[component][key]??fallback??(key==='dataMax'?1:0));input.disabled=state.playing;
  input.setAttribute('aria-label',label);
  input.onchange=()=>{const v=Number(input.value);if(!Number.isFinite(v)||v<min||v>max){input.setCustomValidity('Valeur hors limites.');input.reportValidity();return}input.setCustomValidity('');save(component,key,v)};
  input.oninput=()=>input.setCustomValidity('');row.append(span,input);body.append(row);
 };
 const flag=(body,component,key,label)=>{
  const row=document.createElement('label');row.className='logic-flag';
  const input=document.createElement('input');input.type='checkbox';input.checked=entity[component][key]!==false;input.disabled=state.playing;
  input.onchange=()=>save(component,key,input.checked);row.append(input,document.createTextNode(label));body.append(row);
 };
 const options=(body,component,key,label,choices)=>{
  const row=document.createElement('label');row.className='property-row';const caption=document.createElement('span');caption.textContent=label;
  const select=document.createElement('select');select.disabled=state.playing;select.setAttribute('aria-label',label);
  for(const [value,text] of choices){const option=document.createElement('option');option.value=value;option.textContent=text;select.append(option)}
  select.value=entity[component][key]??choices[0][0];select.onchange=()=>save(component,key,select.value);
  row.append(caption,select);body.append(row);
 };
 const pair=(body,component,key,label,low,high,step=1)=>{
  const row=document.createElement('div');row.className='property-row warlike-pair';const caption=document.createElement('span');caption.textContent=label;row.append(caption);
  const values=entity[component][key];
  for(let i=0;i<2;i++){
   const input=document.createElement('input');input.type='number';input.step=String(step);input.value=String(values[i]);input.disabled=state.playing;
   input.title=(i===0?'X / width':'Y / height')+' : '+label;input.setAttribute('aria-label',label+(i===0?' X':' Y'));
   input.onchange=()=>{const next=entity[component][key].slice(),v=Number(input.value);next[i]=v;
    if(!Number.isFinite(v)||v<low||v>high||component==='uiRect'&&['anchorMin','anchorMax'].includes(key)&&next.some((n,index)=>key==='anchorMin'?n>entity.uiRect.anchorMax[index]:n<entity.uiRect.anchorMin[index])){input.setCustomValidity('Ancrages ou dimensions invalides.');input.reportValidity();return}
    input.setCustomValidity('');save(component,key,next);
   };
   input.oninput=()=>input.setCustomValidity('');row.append(input);
  }body.append(row);
 };
 if(entity.uiCanvas){
  let canvasRepaired=false;try{entity.uiCanvas=validateUiCanvas(entity.uiCanvas)}catch{entity.uiCanvas=repairUiCanvas(entity.uiCanvas);canvasRepaired=true}
  const mode=entity.uiCanvas.renderMode;
  const body=panel(root,mode==='world'?'UI Canvas · World Space':mode==='camera'?'UI Canvas · Screen Space - Camera':'UI Canvas · Overlay');
  if(canvasRepaired){const note=document.createElement('p');note.className='inspector-note';note.textContent='Valeurs Canvas invalides réparées pour l’affichage (bornées) : vérifie-les puis sauvegarde.';body.append(note)}
  // Unity Render Mode. World Space: the canvas is a plane in the scene, sized by its RectTransform.
  {const row=document.createElement('label');row.className='property-row';const caption=document.createElement('span');caption.textContent='Render Mode';
   const select=document.createElement('select');select.disabled=state.playing;select.setAttribute('aria-label','Render Mode');
   for(const [value,text] of [['overlay','Screen Space - Overlay'],['camera','Screen Space - Camera'],['world','World Space']]){const o=document.createElement('option');o.value=value;o.textContent=text;select.append(o)}
   select.value=mode;select.onchange=()=>{entity.uiCanvas.renderMode=select.value;if(select.value==='world'){entity.uiRect??=defaultUiRect();const sd=entity.uiRect.sizeDelta;if(!Array.isArray(sd)||sd[0]===200&&sd[1]===60)entity.uiRect.sizeDelta=[800,600]}record('Canvas Render Mode');notify()};
   row.append(caption,select);body.append(row)}
  if(mode==='camera'){number(body,'uiCanvas','planeDistance','Plane Distance',.01,100000,.1,100);const note=document.createElement('p');note.className='inspector-note';note.textContent='Dessiné par-dessus la vue, comme Overlay : la profondeur avec les objets 3D n’est pas gérée.';body.append(note)}
  if(mode==='world'){number(body,'uiCanvas','worldScale','Échelle (m par pixel)',.0001,10,.001,.01);const note=document.createElement('p');note.className='inspector-note';note.textContent='Taille du Canvas : Size Delta de son RectTransform. Position et rotation : Transform du GameObject.';body.append(note)}
  if(mode!=='world')options(body,'uiCanvas','scaleMode','Canvas Scaler',[['scaleWithScreenSize','Scale With Screen Size'],['constantPixelSize','Constant Pixel Size']]);
  if(mode!=='world')pair(body,'uiCanvas','referenceResolution','Résolution de référence',64,16384);
  number(body,'uiCanvas','matchWidthOrHeight','Match Width / Height',0,1,.05);
  number(body,'uiCanvas','sortOrder','Sort Order',-100,100,1);
  flag(body,'uiCanvas','scaleText','Canvas Scaler · mettre aussi le texte à l’échelle');
  flag(body,'uiCanvas','enabled','Canvas activé');
 }
 if(entity.uiRect&&entity.uiCanvas&&entity.uiCanvas.renderMode!=='world'){const body=panel(root,'UI RectTransform');const note=document.createElement('p');note.className='inspector-note';note.textContent='Le Canvas occupe tout l’écran : sa taille suit le Canvas Scaler. Place ses enfants, pas lui.';body.append(note)}
 else if(entity.uiRect){
  let rectRepaired=false;try{entity.uiRect=validateUiRect(entity.uiRect)}catch{entity.uiRect=repairUiRect(entity.uiRect);rectRepaired=true}
  const body=panel(root,'UI RectTransform');body.parentElement.open=true; // Unity shows the RectTransform first, unfolded
  if(rectRepaired){const note=document.createElement('p');note.className='inspector-note';note.textContent='Valeurs RectTransform invalides réparées pour l’affichage (ancres bornées/remises en ordre) : vérifie-les puis sauvegarde.';body.append(note)}
  rectTransformFields(body,entity,{save,disabled:state.playing});
  // What the fields above already say in another way is folded.
  const more=document.createElement('details'),title=document.createElement('summary');more.className='warlike-rect-more';title.textContent='Ancres et pivot (valeurs)';more.append(title);body.append(more);
  pair(more,'uiRect','anchorMin','Anchor Min',0,1,.05);pair(more,'uiRect','anchorMax','Anchor Max',0,1,.05);
  pair(more,'uiRect','pivot','Pivot',0,1,.05);pair(more,'uiRect','anchoredPosition','Position ancrée',-100000,100000);
  pair(more,'uiRect','sizeDelta','Size Delta',-100000,100000);
  number(body,'uiRect','rotation','Rotation (°)',-360,360);
  flag(body,'uiRect','enabled','RectTransform activé');
 }
 if(entity.uiElement){
  entity.uiElement={...defaultUiElement(),...entity.uiElement};
  const body=panel(root,'UI Element');
  options(body,'uiElement','kind','Type',[['panel','Panel'],['text','Text'],['button','Button'],['progress','Barre de progression'],['image','Image'],['rawImage','Raw Image'],['minimap','Mini-map']]);
  for(const [key,label] of [['text','Texte'],['color','Fond'],['textColor','Couleur du texte'],['eventName','Signal WarNode au clic'],['dataKey','Clé objectif / chrono / variable / sélection']]){
   const row=document.createElement('label');row.className='property-row';
   const caption=document.createElement('span');caption.textContent=label;
   const input=document.createElement('input');input.type='text';input.value=String(entity.uiElement[key]||'');input.maxLength=256;input.disabled=state.playing;input.setAttribute('aria-label',label);
   input.onchange=()=>{const value=input.value.trim();if(['color','textColor'].includes(key)&&!/^#[0-9a-f]{6}$/i.test(value)){input.setCustomValidity('Couleur hexadécimale requise.');input.reportValidity();return}input.setCustomValidity('');
    // A new Button keeps Unity's pale state colours for a white graphic only: once recoloured, they follow its colour.
    const u=entity.uiElement;if(key==='color'&&u.kind==='button'&&u.highlightedColor==='#f5f5f5'&&u.pressedColor==='#c8c8c8'&&u.disabledColor==='#c8c8c8'&&!/^#f[0-9a-f]f[0-9a-f]f[0-9a-f]$/i.test(value)){delete u.highlightedColor;delete u.pressedColor;delete u.disabledColor};save('uiElement',key,value)};
   row.append(caption,input);
   if(['color','textColor'].includes(key)){
    // A colour is picked with the eyes; the code stays beside it for who has one to paste.
    const both=document.createElement('span'),picker=document.createElement('input');both.style.cssText='display:grid;grid-template-columns:44px minmax(0,1fr);gap:6px';picker.type='color';picker.value=/^#[0-9a-f]{6}$/i.test(input.value)?input.value:'#ffffff';picker.disabled=state.playing;picker.setAttribute('aria-label',label+' · choisir');picker.style.cssText='width:100%;height:28px;padding:2px';picker.oninput=()=>{input.value=picker.value};picker.onchange=()=>{input.value=picker.value;input.onchange()};input.replaceWith(both);both.append(picker,input)}
   body.append(row);
  }
  if(['image','rawImage','button','panel','minimap'].includes(entity.uiElement.kind))picturePicker(body,entity);
  options(body,'uiElement','dataBinding','Valeur de jeu',[['none','Texte fixe'],['health','Santé'],['stamina','Endurance'],['selection','Sélection (nom)'],['selectedHealth','Sélection · Santé'],['selectedStamina','Sélection · Endurance'],['objective','Objectif'],['alert','Alerte HUD'],['timer','Chronomètre'],['variable','Variable Blueprint']]);
  number(body,'uiElement','dataMax','Maximum variable / chrono',.001,1000000000,.1);
  number(body,'uiElement','healthTargetId','ID cible · 0 = joueur',0,1000000000,1);
  flag(body,'uiElement','interactable','Interactable (Play)');
  number(body,'uiElement','opacity','Opacité (0 à 1)',0,1,.05,1);
  if(entity.uiElement.kind==='progress'){number(body,'uiElement','fillAmount','Valeur sans liaison (0 à 1)',0,1,.05,0);const row=document.createElement('label');row.className='property-row';const caption=document.createElement('span');caption.textContent='Fond de la barre';const input=document.createElement('input');input.type='color';input.value=/^#[0-9a-f]{6}$/i.test(entity.uiElement.backColor)?entity.uiElement.backColor:'#1e2630';input.disabled=state.playing;input.onchange=()=>save('uiElement','backColor',input.value);row.append(caption,input);body.append(row)}
  if(entity.uiElement.kind==='button')onClickList(body,entity);
  const kind=entity.uiElement.kind,text=(key,label,placeholder='')=>{
   const row=document.createElement('label');row.className='property-row';const caption=document.createElement('span');caption.textContent=label;
   const input=document.createElement('input');input.type='text';input.value=String(entity.uiElement[key]||'');input.placeholder=placeholder;input.maxLength=key==='texture'?200000:key==='mapTargets'?2048:160;input.disabled=state.playing;input.setAttribute('aria-label',label);
   input.onchange=()=>{const value=input.value.trim();if(key.endsWith('Color')&&value&&!/^#[0-9a-f]{6}$/i.test(value)){input.setCustomValidity('Couleur hexadécimale requise (ou vide).');input.reportValidity();return}input.setCustomValidity('');if(value)save('uiElement',key,value);else{delete entity.uiElement[key];record('UI uiElement '+key);notify()}};
   row.append(caption,input);body.append(row);
  };
  // Unity Text (Character / Paragraph). Defaults reproduce the historical rendering.
  if(['text','button','panel','image','rawImage'].includes(kind)){
   number(body,'uiElement','fontSize','Font Size',1,300,1,15);
   const fontRow=document.createElement('div');fontRow.className='property-row';
   const label=document.createElement('span');label.textContent='Font Asset';
   const select=document.createElement('select');select.disabled=state.playing;select.setAttribute('aria-label','Font Asset');
   const addOption=(value,text)=>{const opt=document.createElement('option');opt.value=value;opt.textContent=text;select.append(opt)};
   addOption('',entity.uiElement.fontData?'Police locale historique':'Police système');
   for(const asset of gameProject.fontAssets||[])if(asset?.id&&asset?.name)addOption(asset.id,asset.name+' · '+(asset.variant||'Regular'));
   const current=entity.uiElement.fontAssetId||'';
   if(current&&!Array.from(select.options).some(o=>o.value===current))addOption(current,'Police manquante : '+current);
   select.value=current;
   select.onchange=()=>{if(state.playing)return;if(select.value)entity.uiElement.fontAssetId=select.value;else delete entity.uiElement.fontAssetId;record('UI assigner police');notify()};
   const file=document.createElement('input');file.type='file';file.accept='.woff2,.ttf,.otf';file.disabled=state.playing;file.setAttribute('aria-label','Importer une police');
   const fontStatus=document.createElement('span');
   const remove=document.createElement('button');remove.type='button';remove.textContent='Police système';remove.disabled=state.playing||(!current&&!entity.uiElement.fontData);
   remove.onclick=()=>{delete entity.uiElement.fontAssetId;delete entity.uiElement.fontData;delete entity.uiElement.fontName;record('UI retirer police');notify()};
   file.onchange=async()=>{
    const chosen=file.files?.[0],original=entity.uiElement,projectId=gameProject.id,registry=gameProject.fontAssets;
    if(!chosen||state.playing)return;
    try{
     const input=await readUiFontFile(chosen);
     if(!state.entities.includes(entity)||entity.uiElement!==original||state.playing||gameProject.id!==projectId||gameProject.fontAssets!==registry)return;
     const asset=registerUiFont(gameProject,input);
     original.fontAssetId=asset.id;record('UI importer police partagée');notify();
    }catch(error){fontStatus.textContent=error instanceof Error?error.message:'Impossible de charger la police.'}
   };
   fontRow.append(label,select,file,fontStatus,remove);body.append(fontRow);
   const fontState=uiFontState(uiFontElement(gameProject,entity.uiElement));
   if(['failed','invalid','limit','unavailable'].includes(fontState.status)||(current&&!gameProject.fontAssets?.some(a=>a?.id===current))){const warning=document.createElement('p');warning.className='inspector-note';warning.textContent='Police non disponible : rendu de secours utilisé.';body.append(warning)}
   options(body,'uiElement','fontStyle','Font Style',[['','Semi-gras (historique)'],['normal','Normal'],['bold','Bold'],['italic','Italic'],['boldItalic','Bold And Italic']]);
   options(body,'uiElement','alignment','Alignment',childAlignments.map(v=>[v,v.replace(/([A-Z])/g,' $1').replace(/^./,c=>c.toUpperCase())]).sort((a,b)=>(a[0]==='middleCenter'?-1:0)-(b[0]==='middleCenter'?-1:0)));
   options(body,'uiElement','overflow','Overflow',[['wrap','Wrap'],['overflow','Overflow'],['truncate','Truncate']]);
  }
  // Unity Selectable · Transition (Button).
  if(kind==='button'){
   options(body,'uiElement','transition','Transition',[['','None (historique)'],['colorTint','Color Tint'],['spriteSwap','Sprite Swap']]);
   text('sprite','Source Image · ID d’asset 2D','aucune');
   if(entity.uiElement.transition==='spriteSwap'){text('highlightedSprite','Highlighted Sprite','= Source Image');text('pressedSprite','Pressed Sprite','= Source Image');text('disabledSprite','Disabled Sprite','= Source Image')}
   if(entity.uiElement.transition==='colorTint'){
    text('highlightedColor','Highlighted Color','auto');text('pressedColor','Pressed Color','auto');text('disabledColor','Disabled Color','auto');
    number(body,'uiElement','fadeDuration','Fade Duration · s',0,5,.05,.1);
   }
  }
  // Unity Raw Image: Texture (fichier du projet, image intégrée ou adresse https).
  if(kind==='rawImage')text('texture','Texture · ./assets/… , data:image ou https','./assets/…');
  if(kind==='rawImage'||kind==='minimap')number(body,'uiElement','renderTextureCameraId','Render Texture · ID caméra 3D (0 = aucune)',0,1000000000,1,0);
  // Unity Image: Source Image, Image Type, Fill.
  if(kind==='minimap'){
   text('sprite','Fond de carte · ID d’asset 2D','facultatif');
   options(body,'uiElement','mapPlane','Plan',[['xy','XY · 2D'],['xz','XZ · 3D']]);
   for(const [key,label,value] of [['mapMinX','X minimum · m',-20],['mapMaxX','X maximum · m',20],['mapMinY','Y/Z minimum · m',-20],['mapMaxY','Y/Z maximum · m',20]])number(body,'uiElement',key,label,-1000000,1000000,.5,value);
   text('mapTargets','IDs des objets suivis','ex. 12, 23, 45');
   text('mapMarkerColor','Marker Color','#48cba9');
   number(body,'uiElement','mapMarkerSize','Marker Size',2,24,1,6);
   flag(body,'uiElement','mapInteractive','Clic sur la mini-map (écran)');
   if(entity.uiElement.mapInteractive===true){
    flag(body,'uiElement','mapNavigateCamera','Déplacer la caméra RTS (clic / glisser)');
    text('mapVariableX','Variable X · m','minimap_'+entity.id+'_x');
    text('mapVariableY','Variable Y/Z · m','minimap_'+entity.id+'_y');
    const hint=document.createElement('p');hint.className='inspector-note';hint.textContent='Le clic écrit les coordonnées avant le signal (par défaut ui:minimap:'+entity.id+'). Active le déplacement natif de la caméra RTS, ou traite le signal dans un script.';body.append(hint);
   }
  }
  if(kind==='panel')text('sprite','Source Image · ID d’asset 2D','aucune');
  if(kind==='image'){
   text('sprite','Source Image · ID d’asset 2D','ex. crate');
   options(body,'uiElement','imageType','Image Type',[['simple','Simple'],['filled','Filled'],['sliced','Sliced (Nine Slice)']]);
   {const row=document.createElement('label');row.className='logic-flag';const input=document.createElement('input');input.type='checkbox';input.checked=entity.uiElement.preserveAspect===true;input.disabled=state.playing;input.onchange=()=>save('uiElement','preserveAspect',input.checked);row.append(input,document.createTextNode('Preserve Aspect'));body.append(row)}
   if(entity.uiElement.imageType==='filled'){
    options(body,'uiElement','fillMethod','Fill Method',[['horizontal','Horizontal'],['vertical','Vertical']]);
    options(body,'uiElement','fillOrigin','Fill Origin',[['start','Left / Bottom'],['end','Right / Top']]);
    number(body,'uiElement','fillAmount','Fill Amount',0,1,.05,1);
   }
  }
  if(kind==='panel'||kind==='button')options(body,'uiElement','imageType','Image Type',[['simple','Simple'],['sliced','Sliced (Nine Slice)']]);
  if(['image','panel','button'].includes(kind)&&entity.uiElement.imageType==='sliced'){
   for(const side of ['Left','Top','Right','Bottom'])number(body,'uiElement','slice'+side,'Border '+side+' · px',0,4096,1,8);
  }
 }
}
