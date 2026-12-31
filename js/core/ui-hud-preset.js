// Tactical HUD Canvas preset: a generic, data-driven layout any project can
// drop into a scene and then tune in the Inspector. The engine ships the
// layout and the bindings; the gameplay (who is selected, how much ammo,
// which orders exist) stays in the project's scripts (WL-ENGINE-001).
// Nothing here knows a scene, a unit or a faction: every label, variable
// key, signal name, colour and size is an option with a neutral default.
import {defaultUiCanvas,defaultUiRect,defaultUiElement} from './ui-canvas-layout.js';

// High-contrast preset (H1): dark translucent panels, near-white text and
// saturated accents. Every text/background pair below clears WCAG AA
// (4.5:1) on both a bright and a dark scene, and information is always
// carried by a text label too, never by colour alone.
export const HUD_CONTRAST_PRESET=Object.freeze({
 panel:'#101820',panelOpacity:.82,text:'#f4f8fb',muted:'#c9d6e2',
 health:'#37d67a',stamina:'#39c2d7',ammo:'#ffc857',alert:'#ff7a59',
 objective:'#f4f8fb',button:'#1d2b3a',buttonText:'#f4f8fb',barBack:'#26313d'
});

const channel=v=>{const c=v/255;return c<=.03928?c/12.92:Math.pow((c+.055)/1.055,2.4)};
const luminance=hex=>{
 const m=/^#([0-9a-f]{6})$/i.exec(String(hex||''));if(!m)return null;
 const n=parseInt(m[1],16);return .2126*channel(n>>16&255)+.7152*channel(n>>8&255)+.0722*channel(n&255);
};
/** WCAG contrast ratio between two #RRGGBB colours (1 to 21), 0 if invalid. */
export function hudContrastRatio(foreground,background){
 const a=luminance(foreground),b=luminance(background);
 if(a===null||b===null)return 0;
 const [hi,lo]=a>=b?[a,b]:[b,a];return (hi+.05)/(lo+.05);
}

// Bounded alert queue (objectives/alerts module): project scripts push
// short messages, the HUD shows the current one, each expires on its own.
// Pure and clock-injected so expiry is testable without timers.
export function createHudAlertQueue({max=5,durationMs=4000}={}){
 const limit=Math.max(1,Math.min(32,Math.trunc(Number(max)||5)));
 const span=Math.max(250,Math.min(60000,Number(durationMs)||4000));
 let items=[];
 const prune=now=>{items=items.filter(a=>now-a.at<span)};
 return {
  push(text,now=Date.now()){
   const clean=String(text??'').trim().slice(0,256);if(!clean)return false;
   prune(now);
   if(items.some(a=>a.text===clean))return false;
   items.push({text:clean,at:now});if(items.length>limit)items=items.slice(-limit);
   return true;
  },
  current(now=Date.now()){prune(now);return items.length?items[items.length-1].text:''},
  clear(){items=[]},
  get size(){return items.length}
 };
}

// Runtime alert queue wired into the HUD: project scripts push through
// Hud.Alert (WarScript) or pushHudAlert (JS); the overlay's "alert"
// binding reads hudAlertText() every frame, so expiry and deduplication
// apply without any project-side timer. One queue per Play session.
let hudAlerts=createHudAlertQueue();
export function pushHudAlert(text,now=Date.now()){return hudAlerts.push(text,now)}
export function hudAlertText(now=Date.now()){return hudAlerts.current(now)}
export function clearHudAlerts(){hudAlerts=createHudAlertQueue()}

const num=(v,fallback,min,max)=>Number.isFinite(Number(v))?Math.max(min,Math.min(max,Number(v))):fallback;
const str=(v,fallback)=>typeof v==='string'&&v.trim()?v.trim().slice(0,256):fallback;
const key=(v,fallback)=>/^[a-zA-Z_][a-zA-Z0-9_.:-]{0,79}$/.test(String(v||''))?String(v):fallback;

/**
 * Build the tactical HUD as plain scene entities (Canvas + children).
 * Layout validated by the owner: minimap bottom-left, squad beside it,
 * ammo/orders bottom-right, top panel anchored to the top of the Game
 * View, centre kept clear.
 * Panels and texts never take the pointer (H5); only order buttons do.
 * @param {object} [options] Inspector-style parameters, all optional.
 * @returns {object[]} entities ready to merge into a scene (ids from baseId).
 */
export function tacticalHudPreset(options={}){
 const o=options&&typeof options==='object'?options:{};
 const colors={...HUD_CONTRAST_PRESET,...(o.colors&&typeof o.colors==='object'?o.colors:{})};
 const fontSize=num(o.fontSize,20,10,64),margin=num(o.margin,24,0,256);
 const selectionKey=key(o.selectionKey,'selectedId');
 const ammoKey=key(o.ammoKey,'ammo'),ammoMax=num(o.ammoMax,100,1,1000000);
 const objectiveKey=key(o.objectiveKey,'objective');
 const alertKey=key(o.alertKey,'alert');
 const orders=(Array.isArray(o.orders)&&o.orders.length?o.orders:[
  {label:'Avancer',eventName:'hud:order:advance'},
  {label:'Tenir',eventName:'hud:order:hold'},
  {label:'Repli',eventName:'hud:order:fallback'}
 ]).slice(0,6).map((order,i)=>({
  label:str(order?.label,'Ordre '+(i+1)),
  eventName:key(order?.eventName,'hud:order:'+(i+1))
 }));
 const labels={
  squad:str(o.labels?.squad,'Escouade'),health:str(o.labels?.health,'Santé'),
  stamina:str(o.labels?.stamina,'Endurance'),ammo:str(o.labels?.ammo,'Munitions'),
  objective:str(o.labels?.objective,'Objectif'),none:str(o.labels?.none,'Aucune sélection')
 };
 let nextId=Math.max(1,Math.trunc(Number(o.baseId)||1));
 const entities=[];
 const add=(name,parentId,rect,element,extra={})=>{
  const entity={id:nextId++,name,type:'object',x:0,y:0,w:64,h:64,depth3d:64,elevation3d:0,color:'#8195ef',visible:false,collision3d:false,solid2d:false,solid3d:false,...extra};
  if(parentId!=null)entity.parentId=parentId;
  if(rect)entity.uiRect={...defaultUiRect(),...rect};
  if(element)entity.uiElement={...defaultUiElement(),...element};
  entities.push(entity);return entity;
 };
 const canvas=add(str(o.name,'HUD Canvas'),null,defaultUiRect(),null,{
  uiCanvas:{...defaultUiCanvas(),scaleText:true,sortOrder:num(o.sortOrder,10,-100,100)},hudPreset:'tactical-v1'
 });
 const panel=(name,anchor,pivot,position,size)=>{
  const p=add(name,canvas.id,{anchorMin:anchor,anchorMax:anchor,pivot,anchoredPosition:position,sizeDelta:size},
   {kind:'panel',color:colors.panel,opacity:colors.panelOpacity,interactable:false});
  return p;
 };
 const text=(parent,name,position,size,value,extra={})=>add(name,parent.id,
  {anchorMin:[0,1],anchorMax:[0,1],pivot:[0,1],anchoredPosition:position,sizeDelta:size},
  {kind:'text',text:value,color:'transparent',textColor:colors.text,fontSize,alignment:'middleLeft',interactable:false,...extra});
 const bar=(parent,name,position,size,binding,color)=>add(name,parent.id,
  {anchorMin:[0,1],anchorMax:[0,1],pivot:[0,1],anchoredPosition:position,sizeDelta:size},
  {kind:'progress',text:'{value}',color,backColor:colors.barBack,textColor:colors.text,fontSize:Math.max(12,fontSize-4),dataBinding:binding,dataKey:selectionKey,interactable:false});

 const minimapSize=o.minimap===true?num(o.minimapSize,240,96,640):0;
 // Squad panel, bottom-left beside the minimap when present: selected
 // name + health/stamina of the selection, never under the map.
 const squad=panel('HUD Escouade',[0,0],[0,0],[margin+(minimapSize?minimapSize+16:0),margin],[360,150]);
 text(squad,'HUD Sélection',[16,-12],[328,34],labels.squad+' : {value}',{dataBinding:'selection',dataKey:selectionKey,dataNoneText:labels.none,fontStyle:'bold'});
 text(squad,'HUD Santé label',[16,-54],[104,30],labels.health,{textColor:colors.muted});
 bar(squad,'HUD Santé barre',[124,-54],[220,28],'selectedHealth',colors.health);
 text(squad,'HUD Endurance label',[16,-96],[104,30],labels.stamina,{textColor:colors.muted});
 bar(squad,'HUD Endurance barre',[124,-96],[220,28],'selectedStamina',colors.stamina);

 // Ammo + orders, bottom-right. Ammo is a project variable; orders are
 // buttons emitting named signals the project graphs listen to.
 const ordersHeight=64+orders.length*52;
 const command=panel('HUD Commandement',[1,0],[1,0],[-margin,margin],[360,ordersHeight]);
 text(command,'HUD Munitions',[16,-12],[328,36],labels.ammo+' : {value}',
  {dataBinding:'variable',dataKey:ammoKey,dataMax:ammoMax,textColor:colors.ammo,fontStyle:'bold'});
 orders.forEach((order,i)=>{
  add('HUD Ordre '+order.label,command.id,
   {anchorMin:[0,1],anchorMax:[0,1],pivot:[0,1],anchoredPosition:[16,-60-i*52],sizeDelta:[328,44]},
   {kind:'button',text:order.label,color:colors.button,textColor:colors.buttonText,fontSize,eventName:order.eventName,interactable:true});
 });

 // Top Panel: stretched along the top edge of the Game View at every
 // resolution. Objective and alert stay centred inside it; the centre
 // of the screen stays clear.
 const objective=add('HUD Top Panel',canvas.id,
  {anchorMin:[0,1],anchorMax:[1,1],pivot:[.5,1],anchoredPosition:[0,0],sizeDelta:[0,104]},
  {kind:'panel',color:colors.panel,opacity:colors.panelOpacity,interactable:false});
 const topText=(name,y,value,extra={})=>add(name,objective.id,
  {anchorMin:[.5,1],anchorMax:[.5,1],pivot:[.5,1],anchoredPosition:[0,y],sizeDelta:[528,36]},
  {kind:'text',text:value,color:'transparent',textColor:colors.text,fontSize,alignment:'middleCenter',interactable:false,...extra});
 topText('HUD Objectif texte',-12,labels.objective+' : {value}',
  {dataBinding:'objective',dataKey:objectiveKey,fontStyle:'bold'});
 topText('HUD Alerte',-56,'{value}',
  {dataBinding:'alert',dataKey:alertKey,textColor:colors.alert});

 // Optional minimap, anchored bottom-left like Unity RTS HUDs,
 // display-only unless the project opts in.
 if(o.minimap===true){
  const size=minimapSize;
  add('HUD Mini-carte',canvas.id,
   {anchorMin:[0,0],anchorMax:[0,0],pivot:[0,0],anchoredPosition:[margin,margin],sizeDelta:[size,size]},
   {kind:'minimap',color:colors.panel,opacity:colors.panelOpacity,interactable:false,
    mapPlane:o.minimapPlane==='xy'?'xy':'xz',
    mapMinX:num(o.mapMinX,-20,-1000000,1000000),mapMaxX:num(o.mapMaxX,20,-1000000,1000000),
    mapMinY:num(o.mapMinY,-20,-1000000,1000000),mapMaxY:num(o.mapMaxY,20,-1000000,1000000),
    mapTargets:typeof o.mapTargets==='string'?o.mapTargets.slice(0,2048):'',
    mapMarkerColor:colors.health,mapMarkerSize:6});
 }
 // SelectionFrame: authored in the scene, inactive at rest. The project
 // selection script activates it only while dragging and sets its
 // RectTransform from the pointer rectangle; it never takes the pointer.
 if(o.selectionFrame!==false){
  add('SelectionFrame',canvas.id,
   {anchorMin:[0,0],anchorMax:[0,0],pivot:[0,0],anchoredPosition:[0,0],sizeDelta:[0,0]},
   {kind:'image',color:colors.health,opacity:.22,interactable:false},
   {enabled:false,canvasGroup:{enabled:true,alpha:1,interactable:false,blocksRaycasts:false,ignoreParentGroups:false}});
 }
 return entities;
}

