import {hasObjectSprite2d} from './object-visual.js';
import {textMeshActive} from './text-mesh.js';import {textMeshProActive} from './text-pro-component.js';
import {editorHiddenIds} from './active-hierarchy.js';
import {placeOnIso2d} from './isometric-2d.js';
import {gameProject} from './game-project.js';
import {snapshotPose2d,propagatePose2d} from './local-transform-editor.js';
import {captureEditorTransforms,restoreEditorTransforms} from './editor-transform-snapshot.js';
import {colliderEdit,editedCollider,hitColliderHandle,resizeColliderRect,setColliderRect} from './collider-editor-2d.js';
import {socketEdit,editedSprite2d,hitSocketHandle2d,dragSocket2d} from './sprite-socket-editor-2d.js';
import {colliderShape2d} from './collider-shapes-2d.js';
import {spriteBounds2d,spriteContains2d,spriteWorldToLocal2d,spriteVisualCenter2d,spritePivot2d,spritePivotUnit2d,keepSpritePoint2d} from './sprite-pivot-2d.js';
import {suspendGamepadInput} from './input-actions.js';
import {isTypingTarget} from './editor-clipboard.js';
import {toolsState} from './view-options.js';
import {hitGizmo2d,gizmoCenter} from './gizmos-2d.js';
import {state,notify} from './state.js';
import {editorViewActive,scenePlayView} from './play-view.js';
import {toWorld,zoomAt} from './camera.js';
import {record,undo,redo} from './history.js';
import {deleteSelected,duplicateSelected} from './scene.js';

// Live, screen-independent marquee rectangle. Renderer reads these world coordinates.
export const selectionBox={active:false,start:null,end:null};
export const rectFromPoints=(a,b)=>({x:Math.min(a.x,b.x),y:Math.min(a.y,b.y),w:Math.abs(a.x-b.x),h:Math.abs(a.y-b.y)});
// Drawn bounds: a turned sprite is picked by the box around what is on screen.
export const touchesSelection=(entity,rect,contain=false)=>{const b=spriteBounds2d(entity);return contain
 ?b.x>=rect.x&&b.y>=rect.y&&b.x+b.w<=rect.x+rect.w&&b.y+b.h<=rect.y+rect.h
 :b.x<rect.x+rect.w&&b.x+b.w>rect.x&&b.y<rect.y+rect.h&&b.y+b.h>rect.y};

// Transform only the topmost selected ancestors; descendants inherit the edit.
export function transformSelectionRoots(entities,ids){
 const selected=new Set(ids),parents=new Map(entities.map(o=>[o.id,o.parentId]));
 return [...selected].filter(id=>{if(!parents.has(id))return false;const seen=new Set([id]);let p=parents.get(id);while(p!=null&&!seen.has(p)){if(selected.has(p))return false;seen.add(p);p=parents.get(p)}return true});
}
const selectionOrder=()=>state.selected.map(id=>state.entities.find(o=>o.id===id)).filter(Boolean);
// Click picking follows the drawn (rotated about its pivot) sprite.
// A world point in the object's unturned frame (where its collider rectangle is defined).
const unturned2d=(o,p)=>{if(gameProject.physics2d!=='rapier')return p;const l=spriteWorldToLocal2d(o,p);return {x:l.x+(Number(o.x)||0),y:l.y+(Number(o.y)||0)}};
// An object on a raised isometric cell is drawn higher by its lift (ISO.09): it is picked where it is seen.
export const pickEntity2d=(entities,point,hidden=editorHiddenIds(entities))=>[...entities].reverse().find(o=>!hidden.has(o.id)&&(hasObjectSprite2d(o)||o.camera2d||textMeshActive(o)||textMeshProActive(o))&&spriteContains2d(o,o._isoLift2d?{...point,y:point.y+o._isoLift2d}:point))||null;
export const selectInRect=(entities,rect,contain=false,hidden=editorHiddenIds(entities))=>entities.filter(e=>!hidden.has(e.id)&&touchesSelection(e,rect,contain)).map(e=>e.id);
export function attachInput(canvas,host){
 let drag=null,space=false;
 const beginDrag=data=>{drag={entities:state.entities,selectionBefore:[...state.selected],...data};};
 const screen=e=>{const r=canvas.getBoundingClientRect();return{x:(e.clientX-r.left)*canvas.clientWidth/r.width,y:(e.clientY-r.top)*canvas.clientHeight/r.height}};
 document.addEventListener('warlike:change',()=>{if(editorViewActive())return;const pointer=drag?.pointer;drag=null;space=false;clearBox();if(pointer!==undefined&&canvas.hasPointerCapture?.(pointer))canvas.releasePointerCapture(pointer)});
 const additive=e=>e.shiftKey||e.ctrlKey||e.metaKey;
 const clearBox=()=>{selectionBox.active=false;selectionBox.start=null;selectionBox.end=null};
 canvas.addEventListener('contextmenu',e=>e.preventDefault());
 canvas.addEventListener('pointerdown',e=>{
  // In Play the game (scripts) owns the pointer, except in the Scene view (editor camera, selection, gizmos).
  if(!editorViewActive())return;
  if(e.button!==0&&e.button!==1&&e.button!==2)return;
  if(e.button===2){const point=toWorld(screen(e)),object=pickEntity2d(state.entities,point);if(object&&!state.selected.includes(object.id)){state.selected=[object.id];notify()}return}
  const p=screen(e);
  if(e.button===1||e.altKey||space||toolsState.tool==='hand'){
   beginDrag({mode:'pan',pointer:e.pointerId,p,x:state.camera.x,y:state.camera.y});
   canvas.setPointerCapture(e.pointerId);return;
  }
  const w=toWorld(p);
  const current=selectionOrder();
  // AN.2D.03: in socket edit mode, the points of the sprite take the pointer before the Transform gizmo.
  const socketOwner=editedSprite2d(state.entities,state.selected);
  if(socketOwner){const hit=hitSocketHandle2d(socketOwner,w,state.camera.zoom);
   if(hit){socketEdit.socket=hit.socket;drag={mode:'socket',pointer:e.pointerId,start:w,handle:hit.handle,socket:hit.socket,object:socketOwner,original:structuredClone(socketOwner.spriteAnimation2d.sockets),moved:false};canvas.setPointerCapture(e.pointerId);e.preventDefault();notify();return}}
  const edited=editedCollider(state.entities,state.selected);
  if(edited){const rect=colliderShape2d(edited),local=unturned2d(edited,w),handle=hitColliderHandle(rect,local,state.camera.zoom);
   if(handle){beginDrag({mode:'collider',pointer:e.pointerId,start:local,rect,handle,key:colliderEdit.key,object:edited,original:{...edited[colliderEdit.key]},moved:false});canvas.setPointerCapture(e.pointerId);e.preventDefault();return}
   colliderEdit.id=null;colliderEdit.key=null;
  }
  const handle=hitGizmo2d(w,current,toolsState.tool,state.camera.zoom);
  if(handle){
   const handleMode=toolsState.tool==='transform'?(handle==='rotate'?'rotate':handle==='uniform'?'scale':'move'):toolsState.tool==='rect'?'scale':toolsState.tool;
   beginDrag({mode:handleMode,axis:handle,pointer:e.pointerId,start:w,center:gizmoCenter(current),handlePosition:toolsState.handlePosition,
    transforms:captureEditorTransforms(state.entities,state.selected),starting:current.filter(o=>transformSelectionRoots(state.entities,state.selected).includes(o.id)).map(o=>({id:o.id,x:o.x,y:o.y,w:o.w,h:o.h,rotation:o.rotation||0,lift:o._isoLift2d||0})),moved:false});
   document.activeElement?.blur?.();
   canvas.setPointerCapture(e.pointerId);e.preventDefault();return;
  }
  const object=pickEntity2d(state.entities,w);
  if(!object){
   const selectionBefore=[...state.selected];
   if(!additive(e)){state.selected=[];notify()}
   beginDrag({mode:'marquee',pointer:e.pointerId,start:w,current:w,base:state.selected.slice(),selectionBefore,add:additive(e),moved:false});
   selectionBox.start=w;selectionBox.end=w;selectionBox.active=false;
   canvas.setPointerCapture(e.pointerId);return;
  }
  if(additive(e)){
   state.selected=state.selected.includes(object.id)?state.selected.filter(id=>id!==object.id):[...state.selected,object.id];
   notify();return;
  }
  if(!state.selected.includes(object.id))state.selected=[object.id];
  beginDrag({mode:toolsState.tool==='rotate'?'rotate':toolsState.tool==='scale'?'scale':toolsState.tool==='rect'?'rect':'move',
   transforms:captureEditorTransforms(state.entities,state.selected),
   pointer:e.pointerId,start:w,center:gizmoCenter(selectionOrder()),handlePosition:toolsState.handlePosition,starting:state.entities.filter(i=>transformSelectionRoots(state.entities,state.selected).includes(i.id))
   .map(i=>({id:i.id,x:i.x,y:i.y,w:i.w,h:i.h,rotation:i.rotation||0,lift:i._isoLift2d||0})),moved:false});
  canvas.setPointerCapture(e.pointerId);notify();
 });
 canvas.addEventListener('pointermove',e=>{
  if(!drag||!editorViewActive()||e.pointerId!==drag.pointer)return;
  const p=screen(e);
  if(drag.mode==='pan'){state.camera.x=drag.x+p.x-drag.p.x;state.camera.y=drag.y+p.y-drag.p.y;return}
  const w=toWorld(p),dx=w.x-drag.start.x,dy=w.y-drag.start.y;
  if(drag.mode==='socket'){try{dragSocket2d(drag.object,drag.socket,drag.handle,w)}catch{}drag.moved ||=Math.abs(dx)+Math.abs(dy)>.1;return}
  if(drag.mode==='collider'){const l=unturned2d(drag.object,w),ldx=l.x-drag.start.x,ldy=l.y-drag.start.y;setColliderRect(drag.object,drag.key,resizeColliderRect(drag.rect,drag.handle,ldx,ldy));drag.moved ||=Math.abs(dx)+Math.abs(dy)>.1;return}
  if(drag.mode==='marquee'){
   drag.current=w;
   drag.moved ||=Math.hypot(dx,dy)>3/(state.camera.zoom||1);
   selectionBox.active=drag.moved;selectionBox.end=w;
   if(drag.moved){
    const box=rectFromPoints(drag.start,w),ids=selectInRect(state.entities,box,dx>=0);
    state.selected=drag.add?[...new Set([...drag.base,...ids])]:ids;
    notify();
   }
   return;
  }
  for(const start of drag.starting){
   const o=state.entities.find(i=>i.id===start.id);if(!o)continue;const before2d=snapshotPose2d(o);
   if(drag.mode==='rotate'){
    const center=drag.center||spritePivot2d({...start,spriteRenderer2d:o.spriteRenderer2d});
    const angle=Math.atan2(w.y-center.y,w.x-center.x)-Math.atan2(drag.start.y-center.y,drag.start.x-center.x);
    o.rotation=Math.round(start.rotation+angle*180/Math.PI);
   }else if(drag.mode==='scale'||drag.mode==='rect'){
    if(drag.axis==='uniform'){
     const factor=Math.max(.1,1+(dx+dy)/Math.max(16,start.w+start.h));
     o.w=Math.max(4,Math.round(start.w*factor));o.h=Math.max(4,Math.round(start.h*factor));
    }else{o.w=Math.max(4,Math.round(start.w+dx));o.h=Math.max(4,Math.round(start.h+dy))}
   }else{
    o.x=Math.round(start.x+(drag.axis==='y'?0:dx));
    o.y=Math.round(start.y+(drag.axis==='x'?0:dy));
   }
   // Isometric tilemap under the object: Snap puts its foot on the centre of the diamond cell.
   if(toolsState.snap&&drag.mode==='move'&&placeOnIso2d(o,state.entities,{lift:start.lift||0})){}
   else if(toolsState.snap){
    for(const axis of drag.mode==='move'?['x','y']:drag.mode==='rotate'?['rotation']:['w','h'])
     o[axis]=Math.round(o[axis]/(axis==='rotation'?15:16))*(axis==='rotation'?15:16);
   }
   // Center: the objects turn around the handle (their pivots orbit it); Pivot: each about its own pivot.
   if(drag.mode==='rotate'&&drag.handlePosition==='center'&&drag.center){const center=drag.center,turned=(o.rotation-start.rotation)*Math.PI/180,before=spritePivot2d({...start,spriteRenderer2d:o.spriteRenderer2d}),vx=before.x-center.x,vy=before.y-center.y,u=spritePivotUnit2d(o);o.x=center.x+Math.cos(turned)*vx-Math.sin(turned)*vy-o.w*u.x;o.y=center.y+Math.sin(turned)*vx+Math.cos(turned)*vy-o.h*u.y}
   // Scale grows about the pivot (Unity); the Rect Tool keeps the opposite (top-left) corner.
   if(drag.mode==='scale'&&drag.handlePosition==='center'){
    // Center: each sprite keeps its drawn centre; a uniform scale also spreads the objects from the handle.
    keepSpritePoint2d(o,start,.5,.5);
    if(drag.axis==='uniform'&&drag.starting.length>1&&drag.center){const k=start.w>0?o.w/start.w:1,c=spriteVisualCenter2d({...start,spriteRenderer2d:o.spriteRenderer2d});o.x+=(c.x-drag.center.x)*(k-1);o.y+=(c.y-drag.center.y)*(k-1)}
   }else if(drag.mode==='scale'){const u=spritePivotUnit2d(o);keepSpritePoint2d(o,start,u.x,u.y)}
   else if(drag.mode==='rect')keepSpritePoint2d(o,start,0,0);
   propagatePose2d(state.entities,o,before2d,new Set(drag.starting.map(s=>s.id)));
  }
  drag.moved ||=Math.abs(dx)+Math.abs(dy)>.1;
 });
 const finish=e=>{
  if(!drag||e?.pointerId!==undefined&&e.pointerId!==drag.pointer)return;
  if(drag.mode==='collider'&&e?.type==='pointercancel'){drag.object[drag.key]=drag.original;drag.moved=false}
  if(drag.mode==='socket'&&e?.type==='pointercancel'){drag.object.spriteAnimation2d.sockets=drag.original;drag.moved=false}
  if(drag.mode==='marquee'&&!drag.moved){state.selected=drag.base.slice()}
  if(drag.mode!=='pan'&&drag.mode!=='marquee'&&drag.moved)
   record('Modifier '+state.selected.length+' objet(s) • '+drag.mode);
  clearBox();drag=null;notify();
 };
 const cancel=e=>{
  if(!drag||e?.pointerId!==undefined&&e.pointerId!==drag.pointer)return false;
  // Specialized gestures may own their rollback in finish (e.g. socket
  // editing). Preserve that path instead of committing or dropping their data.
  if(!drag.entities){finish({pointerId:drag.pointer,type:'pointercancel'});return true;}
  const previous=drag;drag=null;clearBox();
  if(previous.entities===state.entities){
   restoreEditorTransforms(state.entities,previous.transforms||[]);
   if(previous.mode==='collider')previous.object[previous.key]=previous.original;
   if(previous.mode==='pan')Object.assign(state.camera,{x:previous.x,y:previous.y});
   state.selected=previous.selectionBefore.filter(id=>state.entities.some(o=>o.id===id));
  }
  if(canvas.hasPointerCapture?.(previous.pointer))canvas.releasePointerCapture(previous.pointer);
  notify();return true;
 };
 canvas.addEventListener('pointerup',finish);
 canvas.addEventListener('pointercancel',cancel);
 canvas.addEventListener('lostpointercapture',cancel);
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!state.playing&&drag?.entities&&!isTypingTarget(document.activeElement)&&cancel()){e.preventDefault();e.stopImmediatePropagation();}},true);
 canvas.addEventListener('wheel',e=>{if(e.defaultPrevented)return;e.preventDefault();zoomAt(e.deltaY<0?1.1:1/1.1,screen(e))},{passive:false});
 window.addEventListener('keydown',e=>{
  if(e.defaultPrevented||isTypingTarget(document.activeElement)||isTypingTarget(e.target)||document.body?.classList.contains('hub-open'))return;
  const key=e.key.toLowerCase();
  // During Play, prevent Space / arrows from activating focused editor controls
  // or scrolling the page while they are used for walking, sprint and jump.
  if(state.playing&&!scenePlayView()&&[' ','arrowup','arrowdown','arrowleft','arrowright'].includes(key)&&!e.ctrlKey&&!e.metaKey)e.preventDefault();
  if((e.ctrlKey||e.metaKey)&&key==='a'&&!state.playing){
   e.preventDefault();state.selected=state.entities.map(o=>o.id);notify();return;
  }
  if(key==='escape'&&!state.playing){e.preventDefault();if(colliderEdit.id===null&&editedSprite2d(state.entities,state.selected)){if(drag?.mode==='socket')drag.object.spriteAnimation2d.sockets=drag.original;drag=null;socketEdit.id=null;socketEdit.socket=null;notify();return}if(colliderEdit.id!==null){if(drag?.mode==='collider')drag.object[drag.key]=drag.original;drag=null;colliderEdit.id=null;colliderEdit.key=null;notify();return}drag=null;clearBox();state.selected=[];notify();return}
  if((e.ctrlKey||e.metaKey)&&key==='z'){e.preventDefault();e.shiftKey?redo():undo();return}
  if((e.ctrlKey||e.metaKey)&&key==='y'){e.preventDefault();redo();return}
  if(!state.playing&&(e.ctrlKey||e.metaKey)&&key==='d'){e.preventDefault();duplicateSelected();return}
  if(!state.playing&&(key==='delete'||key==='backspace')){e.preventDefault();deleteSelected();return}
  if((e.ctrlKey||e.metaKey)&&key!=='control')return;
  if(e.code==='Space')space=true;
  // The Scene view during Play does not drive the game (Space still pans the editor view).
  if(scenePlayView())return;
  state.keys.add(key);
  if(state.playing&&!e.repeat)state.keyPresses?.add(key);
  if(key.startsWith('arrow'))e.preventDefault();
 });
 window.addEventListener('keyup',e=>{state.keys.delete(e.key.toLowerCase());if(e.code==='Space')space=false});
 document.addEventListener('visibilitychange',()=>{if(document.hidden){suspendGamepadInput(state);state.keys.clear();state.keyPresses?.clear();cancel()}});
 window.addEventListener('blur',()=>{suspendGamepadInput(state);state.keys.clear();state.keyPresses?.clear();space=false;cancel();clearBox()});
}
