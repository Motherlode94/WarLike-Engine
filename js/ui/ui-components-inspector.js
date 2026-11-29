import {defaultUiCanvas,defaultUiRect,defaultUiElement,validateUiCanvas,validateUiRect} from '../core/ui-canvas-layout.js';
import {childAlignments} from '../core/ui-layout-components.js';
import {state,notify} from '../core/state.js';
import {record} from '../core/history.js';
// Native UI authoring inspector. Stores component data on GameObjects rather
// than a separate HTML UI builder. No event/script execution in editor.
const panel=(root,title)=>{
 const node=document.createElement('details');node.className='inspector-component';node.dataset.componentTitle=title;node.open=false;
 const heading=document.createElement('summary');heading.textContent=title;
 const content=document.createElement('div');content.className='component-content';
 node.append(heading,content);root.append(node);return content;
};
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
  const row=document.createElement('div');row.className='property-row';const caption=document.createElement('span');caption.textContent=label;row.append(caption);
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
  entity.uiCanvas=validateUiCanvas(entity.uiCanvas);
  const body=panel(root,'UI Canvas · Overlay');
  options(body,'uiCanvas','scaleMode','Canvas Scaler',[['scaleWithScreenSize','Scale With Screen Size'],['constantPixelSize','Constant Pixel Size']]);
  pair(body,'uiCanvas','referenceResolution','Résolution de référence',64,16384);
  number(body,'uiCanvas','matchWidthOrHeight','Match Width / Height',0,1,.05);
  number(body,'uiCanvas','sortOrder','Sort Order',-100,100,1);
  flag(body,'uiCanvas','scaleText','Canvas Scaler · mettre aussi le texte à l’échelle');
  flag(body,'uiCanvas','enabled','Canvas activé');
 }
 if(entity.uiRect){
  entity.uiRect=validateUiRect(entity.uiRect);
  const body=panel(root,'UI RectTransform');
  pair(body,'uiRect','anchorMin','Anchor Min',0,1,.05);pair(body,'uiRect','anchorMax','Anchor Max',0,1,.05);
  pair(body,'uiRect','pivot','Pivot',0,1,.05);pair(body,'uiRect','anchoredPosition','Position ancrée',-100000,100000);
  pair(body,'uiRect','sizeDelta','Size Delta',-100000,100000);
  number(body,'uiRect','rotation','Rotation (°)',-360,360);
  flag(body,'uiRect','enabled','RectTransform activé');
 }
 if(entity.uiElement){
  entity.uiElement={...defaultUiElement(),...entity.uiElement};
  const body=panel(root,'UI Element');
  options(body,'uiElement','kind','Type',[['panel','Panel'],['text','Text'],['button','Button'],['progress','Barre de progression'],['image','Image'],['rawImage','Raw Image']]);
  for(const [key,label] of [['dataKey','Clé objectif / chrono / variable'],['text','Texte'],['color','Fond'],['textColor','Couleur du texte'],['eventName','Signal WarNode au clic']]){
   const row=document.createElement('label');row.className='property-row';
   const caption=document.createElement('span');caption.textContent=label;
   const input=document.createElement('input');input.type='text';input.value=String(entity.uiElement[key]||'');input.maxLength=256;input.disabled=state.playing;input.setAttribute('aria-label',label);
   input.onchange=()=>{const value=input.value.trim();if(['color','textColor'].includes(key)&&!/^#[0-9a-f]{6}$/i.test(value)){input.setCustomValidity('Couleur hexadécimale requise.');input.reportValidity();return}input.setCustomValidity('');save('uiElement',key,value)};
   row.append(caption,input);body.append(row);
  }
  options(body,'uiElement','dataBinding','Valeur de jeu',[['none','Texte fixe'],['health','Santé'],['stamina','Endurance'],['objective','Objectif'],['timer','Chronomètre'],['variable','Variable Blueprint']]);
  number(body,'uiElement','dataMax','Maximum variable / chrono',.001,1000000000,.1);
  number(body,'uiElement','healthTargetId','ID cible · 0 = joueur',0,1000000000,1);
  flag(body,'uiElement','interactable','Interactable (Play)');
  const kind=entity.uiElement.kind,text=(key,label,placeholder='')=>{
   const row=document.createElement('label');row.className='property-row';const caption=document.createElement('span');caption.textContent=label;
   const input=document.createElement('input');input.type='text';input.value=String(entity.uiElement[key]||'');input.placeholder=placeholder;input.maxLength=key==='texture'?200000:160;input.disabled=state.playing;input.setAttribute('aria-label',label);
   input.onchange=()=>{const value=input.value.trim();if(key.endsWith('Color')&&value&&!/^#[0-9a-f]{6}$/i.test(value)){input.setCustomValidity('Couleur hexadécimale requise (ou vide).');input.reportValidity();return}input.setCustomValidity('');if(value)save('uiElement',key,value);else{delete entity.uiElement[key];record('UI uiElement '+key);notify()}};
   row.append(caption,input);body.append(row);
  };
  // Unity Text (Character / Paragraph). Defaults reproduce the historical rendering.
  if(['text','button','panel','image','rawImage'].includes(kind)){
   number(body,'uiElement','fontSize','Font Size',1,300,1,15);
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
  // Unity Image: Source Image, Image Type, Fill.
  if(kind==='image'){
   text('sprite','Source Image · ID d’asset 2D','ex. crate');
   options(body,'uiElement','imageType','Image Type',[['simple','Simple'],['filled','Filled']]);
   {const row=document.createElement('label');row.className='logic-flag';const input=document.createElement('input');input.type='checkbox';input.checked=entity.uiElement.preserveAspect===true;input.disabled=state.playing;input.onchange=()=>save('uiElement','preserveAspect',input.checked);row.append(input,document.createTextNode('Preserve Aspect'));body.append(row)}
   if(entity.uiElement.imageType==='filled'){
    options(body,'uiElement','fillMethod','Fill Method',[['horizontal','Horizontal'],['vertical','Vertical']]);
    options(body,'uiElement','fillOrigin','Fill Origin',[['start','Left / Bottom'],['end','Right / Top']]);
    number(body,'uiElement','fillAmount','Fill Amount',0,1,.05,1);
   }
  }
 }
}
