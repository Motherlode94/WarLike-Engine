import {snapshotPose2d,propagatePose2d} from './local-transform-editor.js';
import {colliderEdit,editedCollider,hitColliderHandle,resizeColliderRect,setColliderRect} from './collider-editor-2d.js';
import {colliderShape2d} from './collider-shapes-2d.js';
import {suspendGamepadInput} from './input-actions.js';
import {isTypingTarget} from './editor-clipboard.js';
import {toolsState} from './view-options.js';
import {hitGizmo2d,gizmoCenter} from './gizmos-2d.js';
import {state,notify} from './state.js';
import {toWorld,zoomAt} from './camera.js';
import {record,undo,redo} from './history.js';
import {deleteSelected,duplicateSelected} from './scene.js';

// Live, screen-independent marquee rectangle. Renderer reads these world coordinates.
export const selectionBox={active:false,start:null,end:null};
export const rectFromPoints=(a,b)=>({x:Math.min(a.x,b.x),y:Math.min(a.y,b.y),w:Math.abs(a.x-b.x),h:Math.abs(a.y-b.y)});
export const touchesSelection=(entity,rect,contain=false)=>contain
 ?entity.x>=rect.x&&entity.y>=rect.y&&entity.x+entity.w<=rect.x+rect.w&&entity.y+entity.h<=rect.y+rect.h
 :entity.x<rect.x+rect.w&&entity.x+entity.w>rect.x&&entity.y<rect.y+rect.h&&entity.y+entity.h>rect.y;
export const selectInRect=(entities,rect,contain=false)=>entities.filter(e=>!e.editorHidden&&touchesSelection(e,rect,contain)).map(e=>e.id);
export function attachInput(canvas,host){
 let drag=null,space=false;
 const screen=e=>{const r=canvas.getBoundingClientRect();return{x:(e.clientX-r.left)*canvas.clientWidth/r.width,y:(e.clientY-r.top)*canvas.clientHeight/r.height}};
 document.addEventListener('warlike:change',()=>{if(!state.playing)return;const pointer=drag?.pointer;drag=null;space=false;clearBox();if(pointer!==undefined&&canvas.hasPointerCapture?.(pointer))canvas.releasePointerCapture(pointer)});
 const additive=e=>e.shiftKey||e.ctrlKey||e.metaKey;
 const clearBox=()=>{selectionBox.active=false;selectionBox.start=null;selectionBox.end=null};
 canvas.addEventListener('contextmenu',e=>e.preventDefault());
 canvas.addEventListener('pointerdown',e=>{
  // In Play the game (scripts) owns the pointer.
  if(state.playing)return;
  if(e.button!==0&&e.button!==1&&e.button!==2)return;
  if(e.button===2){const point=toWorld(screen(e)),object=[...state.entities].reverse().find(o=>!o.editorHidden&&point.x>=o.x&&point.x<=o.x+o.w&&point.y>=o.y&&point.y<=o.y+o.h);if(object&&!state.selected.includes(object.id)){state.selected=[object.id];notify()}return}
  const p=screen(e);
  if(e.button===1||e.altKey||space||toolsState.tool==='hand'){
   drag={mode:'pan',pointer:e.pointerId,p,x:state.camera.x,y:state.camera.y};
   canvas.setPointerCapture(e.pointerId);return;
  }
  const w=toWorld(p);
  const current=state.entities.filter(o=>state.selected.includes(o.id));
  const edited=editedCollider(state.entities,state.selected);
  if(edited){const rect=colliderShape2d(edited),handle=hitColliderHandle(rect,w,state.camera.zoom);
   if(handle){drag={mode:'collider',pointer:e.pointerId,start:w,rect,handle,key:colliderEdit.key,object:edited,original:{...edited[colliderEdit.key]},moved:false};canvas.setPointerCapture(e.pointerId);e.preventDefault();return}
   colliderEdit.id=null;colliderEdit.key=null;
  }
  const handle=hitGizmo2d(w,current,toolsState.tool,state.camera.zoom);
  if(handle){
   const handleMode=toolsState.tool==='transform'?(handle==='rotate'?'rotate':handle==='uniform'?'scale':'move'):toolsState.tool==='rect'?'scale':toolsState.tool;
   drag={mode:handleMode,axis:handle,pointer:e.pointerId,start:w,center:gizmoCenter(current),
    starting:current.map(o=>({id:o.id,x:o.x,y:o.y,w:o.w,h:o.h,rotation:o.rotation||0})),moved:false};
   canvas.setPointerCapture(e.pointerId);e.preventDefault();return;
  }
  const object=[...state.entities].reverse().find(o=>!o.editorHidden&&w.x>=o.x&&w.y>=o.y&&w.x<=o.x+o.w&&w.y<=o.y+o.h);
  if(!object){
   if(!additive(e)){state.selected=[];notify()}
   drag={mode:'marquee',pointer:e.pointerId,start:w,current:w,base:state.selected.slice(),add:additive(e),moved:false};
   selectionBox.start=w;selectionBox.end=w;selectionBox.active=false;
   canvas.setPointerCapture(e.pointerId);return;
  }
  if(additive(e)){
   state.selected=state.selected.includes(object.id)?state.selected.filter(id=>id!==object.id):[...state.selected,object.id];
   notify();return;
  }
  if(!state.selected.includes(object.id))state.selected=[object.id];
  drag={mode:toolsState.tool==='rotate'?'rotate':toolsState.tool==='scale'?'scale':toolsState.tool==='rect'?'rect':'move',
   pointer:e.pointerId,start:w,starting:state.entities.filter(i=>state.selected.includes(i.id))
   .map(i=>({id:i.id,x:i.x,y:i.y,w:i.w,h:i.h,rotation:i.rotation||0})),moved:false};
  canvas.setPointerCapture(e.pointerId);notify();
 });
 canvas.addEventListener('pointermove',e=>{
  if(!drag||state.playing||e.pointerId!==drag.pointer)return;
  const p=screen(e);
  if(drag.mode==='pan'){state.camera.x=drag.x+p.x-drag.p.x;state.camera.y=drag.y+p.y-drag.p.y;return}
  const w=toWorld(p),dx=w.x-drag.start.x,dy=w.y-drag.start.y;
  if(drag.mode==='collider'){setColliderRect(drag.object,drag.key,resizeColliderRect(drag.rect,drag.handle,dx,dy));drag.moved ||=Math.abs(dx)+Math.abs(dy)>.1;return}
  if(drag.mode==='marquee'){
   drag.current=w;
   drag.moved ||=Math.hypot(dx,dy)>3/(state.camera.zoom||1);
   selectionBox.active=drag.moved;selectionBox.end=w;
   if(drag.moved){
    const box=rectFromPoints(drag.start,w),ids=selectInRect(state.entities,box,dx<0);
    state.selected=drag.add?[...new Set([...drag.base,...ids])]:ids;
    notify();
   }
   return;
  }
  for(const start of drag.starting){
   const o=state.entities.find(i=>i.id===start.id);if(!o)continue;const before2d=snapshotPose2d(o);
   if(drag.mode==='rotate'){
    const center=drag.center||{x:start.x+start.w/2,y:start.y+start.h/2};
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
   if(toolsState.snap){
    for(const axis of drag.mode==='move'?['x','y']:drag.mode==='rotate'?['rotation']:['w','h'])
     o[axis]=Math.round(o[axis]/(axis==='rotation'?15:16))*(axis==='rotation'?15:16);
   }
   propagatePose2d(state.entities,o,before2d,new Set(drag.starting.map(s=>s.id)));
  }
  drag.moved ||=Math.abs(dx)+Math.abs(dy)>.1;
 });
 const finish=e=>{
  if(!drag||e?.pointerId!==undefined&&e.pointerId!==drag.pointer)return;
  if(drag.mode==='collider'&&e?.type==='pointercancel'){drag.object[drag.key]=drag.original;drag.moved=false}
  if(drag.mode==='marquee'&&!drag.moved){state.selected=drag.base.slice()}
  if(drag.mode!=='pan'&&drag.mode!=='marquee'&&drag.moved)
   record('Modifier '+state.selected.length+' objet(s) • '+drag.mode);
  clearBox();drag=null;notify();
 };
 canvas.addEventListener('pointerup',finish);
 canvas.addEventListener('pointercancel',finish);
 canvas.addEventListener('lostpointercapture',finish);
 canvas.addEventListener('wheel',e=>{if(e.defaultPrevented)return;e.preventDefault();zoomAt(e.deltaY<0?1.1:1/1.1,screen(e))},{passive:false});
 window.addEventListener('keydown',e=>{
  if(e.defaultPrevented||isTypingTarget(document.activeElement)||isTypingTarget(e.target)||document.body?.classList.contains('hub-open'))return;
  const key=e.key.toLowerCase();
  // During Play, prevent Space / arrows from activating focused editor controls
  // or scrolling the page while they are used for walking, sprint and jump.
  if(state.playing&&[' ','arrowup','arrowdown','arrowleft','arrowright'].includes(key)&&!e.ctrlKey&&!e.metaKey)e.preventDefault();
  if((e.ctrlKey||e.metaKey)&&key==='a'&&!state.playing){
   e.preventDefault();state.selected=state.entities.map(o=>o.id);notify();return;
  }
  if(key==='escape'&&!state.playing){e.preventDefault();if(colliderEdit.id!==null){if(drag?.mode==='collider')drag.object[drag.key]=drag.original;drag=null;colliderEdit.id=null;colliderEdit.key=null;notify();return}drag=null;clearBox();state.selected=[];notify();return}
  if((e.ctrlKey||e.metaKey)&&key==='z'){e.preventDefault();e.shiftKey?redo():undo();return}
  if((e.ctrlKey||e.metaKey)&&key==='y'){e.preventDefault();redo();return}
  if(!state.playing&&(e.ctrlKey||e.metaKey)&&key==='d'){e.preventDefault();duplicateSelected();return}
  if(!state.playing&&(key==='delete'||key==='backspace')){e.preventDefault();deleteSelected();return}
  if((e.ctrlKey||e.metaKey)&&key!=='control')return;
  if(e.code==='Space')space=true;
  state.keys.add(key);
  if(state.playing&&!e.repeat)state.keyPresses?.add(key);
  if(key.startsWith('arrow'))e.preventDefault();
 });
 window.addEventListener('keyup',e=>{state.keys.delete(e.key.toLowerCase());if(e.code==='Space')space=false});
 document.addEventListener('visibilitychange',()=>{if(document.hidden){suspendGamepadInput(state);state.keys.clear();state.keyPresses?.clear()}});
 window.addEventListener('blur',()=>{suspendGamepadInput(state);state.keys.clear();state.keyPresses?.clear();space=false;drag=null;clearBox()});
}
