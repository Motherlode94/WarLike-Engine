// WarLike 3D viewport — editor camera (Scene View only): 2D/3D switch, focus, orbit / pan / dolly / fly
// navigation, marquee selection, drag to move, gizmos and Scene Camera markers. Never loaded by the player.
import {editorViewActive} from './play-view.js';
import {V,clamp,focusScene3d,objectBounds3d,record,view3d,EDITOR_MAX_RADIUS_3D,EDITOR_MIN_RADIUS_3D} from './viewport-3d-shared.js';
import {editorServices} from './editor-services.js';
import {groundHit3d,project3d} from './viewport-3d-picking.js';
import {isTypingTarget} from './editor-clipboard.js';
import {notify,state} from './state.js';
import {switchWorkspace,workspace} from './workspaces.js';
import {updateAffineEditorPose3d,updateEditorEntityHierarchy3d} from './scene-graph-v2.js';
import {captureEditorTransforms,restoreEditorTransforms} from './editor-transform-snapshot.js';
import {climbSelection} from './selection-hierarchy-3d.js';

// Transform only the topmost selected ancestors; descendants inherit the edit.
function transformSelectionRoots(entities,ids){
 const selected=new Set(ids),parents=new Map(entities.map(o=>[o.id,o.parentId]));
 return [...selected].filter(id=>{if(!parents.has(id))return false;const seen=new Set([id]);let p=parents.get(id);while(p!=null&&!seen.has(p)){if(selected.has(p))return false;seen.add(p);p=parents.get(p)}return true});
}

export const initSceneGizmo3d=(...args)=>editorServices.initSceneGizmo3d(...args);

/** Installs the Scene View camera and editor input. Editor only.
 * @param {import('./viewport-3d-shared.js').Viewport3dContext} vp
 */
export function createEditorCamera3d(vp){
 const {canvas,host,buttons}=vp;
 const focusScene=vp.focusScene=focusScene3d;
 const sync=vp.sync=()=>{canvas.hidden=!view3d.enabled;document.getElementById('canvas').hidden=view3d.enabled;buttons.toggle.classList.toggle('active',view3d.enabled);buttons.toggle.textContent=view3d.enabled?'◈ 3D Beta':'▣ 2D';buttons.status.hidden=!view3d.enabled;document.querySelector('#viewport')?.classList.toggle('view-3d-active',view3d.enabled);if(view3d.enabled)vp.resize()};
 const change=vp.change=enabled=>{if(state.playing)return false;if(!switchWorkspace(enabled?'3d':'2d'))return false;view3d.enabled=enabled;focusScene();sync();return true};
 buttons.toggle.addEventListener('click',()=>change(!view3d.enabled));
 buttons.focus.addEventListener('click',()=>{if(view3d.enabled)focusScene()});
 focusScene();sync();
 // Hub restores workspace.mode directly; do not leave a 3D project on the 2D canvas.
 // Keep the view renderer synchronized after loading or creating a named project.
 const syncProjectView=()=>{
  if(!editorViewActive())return;
  const expected=workspace.mode==='3d';
  if(view3d.enabled===expected)return;
  view3d.enabled=expected;focusScene();sync();
 };
 document.addEventListener('warlike:project',syncProjectView);
 document.addEventListener('warlike:change',syncProjectView);
 syncProjectView();
 document.addEventListener('keydown',e=>{if(!editorViewActive()||!view3d.enabled||view3d.drag?.nav!=='look'||isTypingTarget(e.target))return;if(['KeyW','KeyA','KeyS','KeyD','KeyQ','KeyE','ShiftLeft','ShiftRight'].includes(e.code)){e.preventDefault();vp.editorKeys.add(e.code)}});document.addEventListener('keyup',e=>vp.editorKeys.delete(e.code));window.addEventListener('blur',()=>{vp.editorKeys.clear();cancelEditorDrag();});
 const updateGizmos=vp.updateGizmos=initSceneGizmo3d({canvas,host,state,view3d,project3d,objectBounds3d,getCamera:vp.camera,record,notify});
 const sceneCameraMarkers=document.createElement('div');
 sceneCameraMarkers.className='warlike-scene-camera-markers';
 sceneCameraMarkers.style.cssText='position:absolute;inset:0;pointer-events:none;z-index:10;overflow:hidden';
 host.append(sceneCameraMarkers);
 const cameraMarkerNodes=new Map();
 const renderSceneCameraMarkers=vp.renderSceneCameraMarkers=()=>{
  sceneCameraMarkers.style.display=!editorViewActive()||!view3d.enabled?'none':'block';
  if(!editorViewActive()||!view3d.enabled)return;
  const shown=new Set();
  const rect=canvas.getBoundingClientRect(),cam=vp.camera();
  for(const actor of state.entities.filter(o=>o.sceneCamera3d)){
   const pos=[(Number(actor.x)||0)/64,(Number(actor.elevation3d)||0),(Number(actor.y)||0)/64];
   const point=project3d(pos,cam,rect.width,rect.height);
   if(!point||point.x<0||point.x>rect.width||point.y<0||point.y>rect.height)continue;
   shown.add(actor.id);let label=cameraMarkerNodes.get(actor.id);
   if(!label){
    label=document.createElement('button');label.type='button';label.className='scene-camera-marker';
    label.innerHTML='<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M2 5h10v10H2z M12 8l6-3v10l-6-3"/></svg><span></span>';
    label.title='Sélectionner la Camera · réglages dans Inspector';
    label.onclick=()=>{state.selected=[actor.id];notify();};
    cameraMarkerNodes.set(actor.id,label);sceneCameraMarkers.append(label);
   }
   label.setAttribute('aria-label','Caméra dans la scène : '+actor.name);label.setAttribute('aria-pressed',String(state.selected.includes(actor.id)));
   label.querySelector('span').textContent=actor.name;
   label.style.left=point.x+'px';label.style.top=point.y+'px';
  }
  for(const [id,node] of cameraMarkerNodes)if(!shown.has(id)){node.remove();cameraMarkerNodes.delete(id)}
 };
 // Scene View input (editor): selection, marquee, orbit / pan / dolly / look, drag to move.
 canvas.addEventListener('pointerdown',e=>{
  if(!view3d.enabled||!editorViewActive())return;
  const p=vp.rectPoint(e),cam=vp.camera();
  if(![0,1,2].includes(e.button))return;e.preventDefault();
  document.activeElement?.blur?.();
  const hand=document.querySelector('[data-tool="hand"]')?.classList.contains('active');
  const nav=e.altKey?(e.button===2?'dolly':e.button===1?'pan':'orbit'):e.button===2?'look':e.button===1||hand?'pan':null;
  const baseSelection=state.selected.slice(),selected=!nav&&e.button===0?vp.pick(p,cam):null;
  if(!nav&&e.button===0&&selected){
   if(e.ctrlKey||e.metaKey||e.shiftKey){state.selected=state.selected.includes(selected.id)?state.selected.filter(i=>i!==selected.id):[...state.selected,selected.id];notify();return;}
   else {if(!state.selected.includes(selected.id))state.selected=[selected.id];notify()}
  }else if(!nav&&e.button===0&&!e.shiftKey&&!e.ctrlKey&&!e.metaKey){state.selected=[];notify()}
  const point=groundHit3d(p.x,p.y,cam,p.w,p.h);
  view3d.drag={sceneEntities:state.entities,originalTransforms:!nav&&selected?captureEditorTransforms(state.entities,state.selected):[],selectionBefore:[...state.selected],button:e.button,nav:nav||(!selected?'marquee':'move'),x:p.x,y:p.y,target:[...view3d.target],eye:cam.eye.slice(),radius:view3d.radius,yaw:view3d.yaw,pitch:view3d.pitch,start:point,baseSelection,add:e.shiftKey||e.ctrlKey||e.metaKey,selected:selected&&e.button===0?state.entities.filter(o=>transformSelectionRoots(state.entities,state.selected).includes(o.id)).map(o=>({id:o.id,x:o.x,y:o.y,z:o.z||0,worldMatrix3d:Array.isArray(o.worldMatrix3d)?[...o.worldMatrix3d]:null,matrixReference3d:Array.isArray(o.matrixReference3d)?[...o.matrixReference3d]:null})):null,moved:false,pointer:e.pointerId};
  canvas.setPointerCapture(e.pointerId);
 });
 canvas.addEventListener('pointermove',e=>{
  if(!view3d.enabled||!editorViewActive())return;const p=vp.rectPoint(e),cam=vp.camera();
  const drag=view3d.drag;if(!drag||drag.pointer!==e.pointerId)return;
  const dx=p.x-drag.x,dy=p.y-drag.y;
  if(Math.hypot(dx,dy)>4)drag.moved=true;
  if(drag.nav==='look'||drag.nav==='orbit'){
   view3d.yaw=drag.yaw-dx*.009;view3d.pitch=clamp(drag.pitch+dy*.009,-1.48,1.48);
   if(drag.nav==='look'){const radius=drag.radius;view3d.target=[drag.eye[0]-radius*Math.cos(view3d.pitch)*Math.sin(view3d.yaw),drag.eye[1]-radius*Math.sin(view3d.pitch),drag.eye[2]-radius*Math.cos(view3d.pitch)*Math.cos(view3d.yaw)]}
  }else if(drag.nav==='dolly')view3d.radius=clamp(drag.radius*Math.exp(dy*.01),EDITOR_MIN_RADIUS_3D,EDITOR_MAX_RADIUS_3D);
  else if(drag.nav==='pan'){
   const amount=view3d.radius/Math.max(180,p.h)*1.9;
   view3d.target=V.add(drag.target,V.add(V.mul(cam.right,-dx*amount),V.mul(cam.up,dy*amount)));
  }else if(drag.nav==='marquee'&&drag.moved){
   const left=Math.min(drag.x,p.x),top=Math.min(drag.y,p.y),right=Math.max(drag.x,p.x),bottom=Math.max(drag.y,p.y),scale=Number.parseFloat(getComputedStyle(document.body).zoom)||1;
   Object.assign(vp.selectionRect.style,{left:left/scale+'px',top:top/scale+'px',width:(right-left)/scale+'px',height:(bottom-top)/scale+'px'});vp.selectionRect.hidden=false;
   const ids=state.entities.filter(o=>{if(o.editorHidden)return false;const b=objectBounds3d(o),screen=project3d([b.x,b.y,b.z],cam,p.w,p.h);return screen&&screen.x>=left&&screen.x<=right&&screen.y>=top&&screen.y<=bottom}).map(o=>o.id);
   state.selected=drag.add?[...new Set([...drag.baseSelection,...ids])]:ids;
  }else if(drag.button===0&&drag.selected&&drag.start){
   const hit=groundHit3d(p.x,p.y,cam,p.w,p.h);
   if(hit){for(const start of drag.selected){const obj=state.entities.find(o=>o.id===start.id);if(obj){obj.x=Math.round(start.x+(hit[0]-drag.start[0])*64);obj.y=Math.round(start.y+(hit[2]-drag.start[2])*64);if(start.worldMatrix3d&&start.matrixReference3d)updateAffineEditorPose3d(obj,start.worldMatrix3d,start.matrixReference3d)}}updateEditorEntityHierarchy3d(state.entities,{worldOverrideIds:new Set(drag.selected.map(o=>o.id))})}
  }
 });
 // ED.SC.07: double-click climbs from the object under the pointer to its parent group, then higher, then back.
 let climbState=null;
 canvas.addEventListener('dblclick',e=>{
  if(!view3d.enabled||!editorViewActive()||state.playing||e.button!==0)return;
  const hit=view3d.pickAt?.(e.clientX,e.clientY);if(!hit)return;
  const result=climbSelection(state.entities,hit.id,state.selected,climbState,performance.now());
  climbState=result.state;
  if(result.ids.length&&(result.ids.length!==state.selected.length||result.ids.some((id,i)=>id!==state.selected[i]))){state.selected=result.ids;notify()}
 });
 function cancelEditorDrag(e){
  const d=view3d.drag;if(!d||e?.pointerId!==undefined&&e.pointerId!==d.pointer)return false;
  view3d.drag=null;vp.editorKeys.clear();vp.selectionRect.hidden=true;
  if(d.sceneEntities===state.entities){
   restoreEditorTransforms(state.entities,d.originalTransforms||[]);
   state.selected=(d.nav==='marquee'?d.baseSelection:d.selectionBefore).filter(id=>state.entities.some(o=>o.id===id));
   if(['look','orbit','dolly','pan'].includes(d.nav))Object.assign(view3d,{target:[...d.target],radius:d.radius,yaw:d.yaw,pitch:d.pitch});
  }
  if(canvas.hasPointerCapture?.(d.pointer))canvas.releasePointerCapture(d.pointer);
  notify();return true;
 }
 // Capture cancellation before the shared runtime pointerup handler can commit
 // an editor gesture. The exported player imports no editor cancellation code.
 canvas.addEventListener('pointercancel',cancelEditorDrag,true);
 canvas.addEventListener('lostpointercapture',cancelEditorDrag,true);
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&view3d.enabled&&editorViewActive()&&!isTypingTarget(document.activeElement)&&cancelEditorDrag()){e.preventDefault();e.stopImmediatePropagation();}},true);
}
