// Deterministic repair for scenes saved by older editor builds.
//
// The deposited Iron Defiance copy exposed four legacy states that are
// never a useful authored result:
// - the UI root eye hid every Canvas in the editor (Play ignored it);
// - a script-driven selection frame was active and raycastable at rest;
// - primitive selection indicators were active/solid in Play because the
//   editor eye was mistaken for the game Active flag, and their orders
//   script had lost the indicator reference;
// - a HUD subtree had RectTransforms but no Canvas, so the Inspector
//   could select it while neither Scene View nor Play could draw it.
//
// Repair only those unambiguous states. IDs, transforms, authored Active
// flags on panels, script sources and valid scenes stay untouched. The
// function is idempotent and mutates the cloned entities it is given.
import {defaultUiCanvas,defaultUiRect} from './ui-canvas-layout.js';

const isObject=value=>!!value&&typeof value==='object'&&!Array.isArray(value);
const scriptValues=entity=>(Array.isArray(entity?.warScripts)?entity.warScripts:[])
 .filter(script=>isObject(script)&&isObject(script.values));
const indicatorName=name=>/^(selector indicator|selection indicator|marque de sélection)\b/i.test(String(name||'').trim());

export function repairLegacySceneEntities(entities){
 if(!Array.isArray(entities))return [];
 const repairs=[];
 const byId=new Map(entities.filter(isObject).map(entity=>[entity.id,entity]));
 const children=new Map();
 for(const entity of entities){
  if(!isObject(entity))continue;
  const siblings=children.get(entity.parentId);
  if(siblings)siblings.push(entity);else children.set(entity.parentId,[entity]);
 }
 const descendants=entity=>{
  const out=[],seen=new Set(),stack=[...(children.get(entity.id)||[])];
  while(stack.length){
   const child=stack.shift();
   if(!child||seen.has(child.id))continue;
   seen.add(child.id);out.push(child);stack.push(...(children.get(child.id)||[]));
  }
  return out;
 };
 const hasCanvasAncestor=entity=>{
  const seen=new Set();
  for(let parent=byId.get(entity.parentId);parent&&!seen.has(parent.id);parent=byId.get(parent.parentId)){
   if(parent.uiCanvas)return true;
   seen.add(parent.id);
  }
  return false;
 };

 // A HUD is authored scene content: it must be visible/selectable before
 // Play. The eye remains available on individual panels/canvases; only
 // the legacy UI root state that hides every Canvas is cleared.
 for(const entity of entities){
  if(entity?.name==='UI'&&entity.editorHidden===true&&descendants(entity).some(child=>child.uiCanvas)){
   delete entity.editorHidden;
   repairs.push('ui-root-editor-hidden:'+entity.id);
  }
 }

 // Script-referenced selection frames are drag-only overlays. At rest
 // they are inactive, never take the pointer, and draw above panels.
 const frames=new Set();
 for(const entity of entities){
  for(const script of scriptValues(entity)){
   for(const key of ['selectionFrame','frameRect']){
    const frame=byId.get(script.values[key]);
    if(frame&&(frame.uiRect||frame.uiElement))frames.add(frame);
   }
  }
 }
 for(const frame of frames){
  let changed=false;
  if(frame.enabled!==false){frame.enabled=false;changed=true}
  if(frame.uiElement&&frame.uiElement.interactable!==false){frame.uiElement.interactable=false;changed=true}
  if(!isObject(frame.canvasGroup)){
   frame.canvasGroup={enabled:true,alpha:1,interactable:false,blocksRaycasts:false,ignoreParentGroups:false};
   changed=true;
  }else{
   if(frame.canvasGroup.interactable!==false){frame.canvasGroup.interactable=false;changed=true}
   if(frame.canvasGroup.blocksRaycasts!==false){frame.canvasGroup.blocksRaycasts=false;changed=true}
  }
  const index=entities.indexOf(frame);
  if(index>=0&&index!==entities.length-1){entities.splice(index,1);entities.push(frame);changed=true}
  if(changed)repairs.push('selection-frame-rest:'+frame.id);
 }

 // Selection indicators are feedback, not equipment or obstacles. The
 // editor eye does not deactivate them in Play, so legacy active/solid
 // primitive markers must become inactive and non-colliding, then be
 // reconnected to the parent orders script when that link was lost.
 const referencedIndicators=new Set();
 for(const entity of entities)for(const script of scriptValues(entity)){
  const indicator=byId.get(script.values.selectionIndicator);
  if(indicator)referencedIndicators.add(indicator);
 }
 for(const entity of entities){
  const parent=byId.get(entity?.parentId);
  const legacyIndicator=parent&&indicatorName(entity.name)&&
   (entity.assetId==='primitive-cube'||entity.assetId==='primitive-cylinder'||entity.meshShape==='cube'||entity.meshShape==='cylinder');
  if(!referencedIndicators.has(entity)&&!legacyIndicator)continue;
  let changed=false;
  if(entity.enabled!==false){entity.enabled=false;changed=true}
  if(entity.collision3d!==false){entity.collision3d=false;changed=true}
  if(entity.solid3d!==false){entity.solid3d=false;changed=true}
  if(isObject(entity.collider3d)&&entity.collider3d.enabled!==false){entity.collider3d.enabled=false;changed=true}
  if(parent){
   const orders=(Array.isArray(parent.warScripts)?parent.warScripts:[]).find(script=>
    isObject(script)&&(/orders\.wls$/i.test(String(script.name||''))||
     (isObject(script.values)&&'identity' in script.values&&'health' in script.values)));
   if(orders){
    if(!isObject(orders.values))orders.values={};
    if(!byId.has(orders.values.selectionIndicator)){
     orders.values.selectionIndicator=entity.id;
     changed=true;
    }
   }
  }
  if(changed)repairs.push('selection-indicator-rest:'+entity.id);
 }

 // A named HUD subtree without any Canvas ancestor cannot render. Give
 // its root the standard overlay Canvas and re-enable only its
 // RectTransforms; authored entity Active flags still decide which
 // contextual panels appear.
 const orphanRoots=entities.filter(entity=>{
  if(!isObject(entity)||entity.uiCanvas||hasCanvasAncestor(entity))return false;
  const uiDescendants=descendants(entity).filter(child=>child.uiRect||child.uiElement);
  if(uiDescendants.length<2)return false;
  const namedHud=/\b(hud|canvas)\b/i.test(String(entity.name||''));
  const hudScript=(Array.isArray(entity.warScripts)?entity.warScripts:[])
   .some(script=>/hud/i.test(String(script?.name||'')));
  return namedHud||hudScript;
 });
 const orphanRootSet=new Set(orphanRoots.filter(entity=>
  !orphanRoots.some(other=>other!==entity&&descendants(other).includes(entity))));
 for(const root of orphanRootSet){
  root.uiCanvas={...defaultUiCanvas(),sortOrder:10,scaleText:true};
  if(!root.uiRect)root.uiRect=defaultUiRect();
  for(const child of descendants(root))if(child.uiRect?.enabled===false)child.uiRect.enabled=true;
  repairs.push('orphan-hud-canvas:'+root.id);
 }

 return repairs;
}
