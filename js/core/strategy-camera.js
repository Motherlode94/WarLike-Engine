// Isometric and strategy cameras (ISO.01, ISO.08), 3D and 2D.
//   3D « Isométrique » : orthographic, fixed angle (dimetric 2:1 = 30°, true isometric = 35.26°,
//                        or custom), looking at a pivot from a 45° heading. Follows its target when it
//                        has one and its controls are off (action RPG); otherwise the pivot is free.
//   3D « Stratégie (RTS) » : the same rig in perspective, with a tilt the player can change.
//   2D « Stratégie (RTS) » : a Camera 2D that pans and zooms over the map.
// Controls in Play (when enabled): WASD (Z also goes up) and the arrows pan, the screen edges pan, the
// wheel zooms, Q / E turn by the rotation step (3D, smoothly), R / F tilt (3D strategy).
// Runtime state lives on the camera object (`_strategy3d`, `_strategy2d`), never in the saved data.
import {scenePlayView} from './play-view.js';
const n=(v,d=0)=>Number.isFinite(Number(v))?Number(v):d;
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const rad=Math.PI/180;
// Not enumerable: never copied by JSON (save, export, clipboard, undo snapshots).
const runtime=(o,key,value)=>Object.defineProperty(o,key,{value,writable:true,configurable:true,enumerable:false});
export const ISO_PITCHES=Object.freeze({dimetric:30,isometric:35.264,custom:null});
export const STRATEGY_MODES_3D=Object.freeze(['isometric','strategy']);
export const defaultStrategyCamera3d=(mode='isometric')=>({
 angle:'dimetric',pitch:mode==='strategy'?50:30,yaw:45,zoom:mode==='strategy'?24:10,controls:mode==='strategy',
 panSpeed:1,edgeScroll:true,rotateStep:90,zoomMin:mode==='strategy'?6:3,zoomMax:mode==='strategy'?80:40,
 tilt:mode==='strategy',tiltMin:25,tiltMax:75,follow:true,
 // ISO.10 (3D): objects in front of the target drawn see-through. On for cameras created from the menu;
 // a camera saved without the field keeps every object opaque (see strategySettings3d).
 fadeOccluders:true,fadeAlpha:.3
});
export function strategySettings3d(raw={},mode='isometric'){
 const d=defaultStrategyCamera3d(mode),s={...d,...(raw&&typeof raw==='object'?raw:{})};
 const angle=Object.hasOwn(ISO_PITCHES,s.angle)?s.angle:'dimetric';
 const zoomMin=clamp(n(s.zoomMin,d.zoomMin),.5,1000),zoomMax=Math.max(zoomMin,clamp(n(s.zoomMax,d.zoomMax),.5,5000));
 const tiltMin=clamp(n(s.tiltMin,25),5,89),tiltMax=Math.max(tiltMin,clamp(n(s.tiltMax,75),5,89));
 return {angle,pitch:angle==='custom'||mode==='strategy'?clamp(n(s.pitch,mode==='strategy'?50:30),5,89):ISO_PITCHES[angle],yaw:n(s.yaw,45),zoom:clamp(n(s.zoom,d.zoom),zoomMin,zoomMax),
  controls:s.controls===true,panSpeed:clamp(n(s.panSpeed,1),0,20),edgeScroll:s.edgeScroll!==false,rotateStep:clamp(n(s.rotateStep,90),0,180),zoomMin,zoomMax,
  tilt:s.tilt===true,tiltMin,tiltMax,follow:s.follow!==false,
  fadeOccluders:raw?.fadeOccluders===true,fadeAlpha:clamp(n(s.fadeAlpha,.3),.05,1)};
}

// ---- Input (wheel, pointer inside the canvas), shared by 2D and 3D ------------------------------------------
export const strategyInput={x:0,y:0,w:1,h:1,inside:false,wheel:0,panX:0,panY:0,orbitX:0,orbitY:0,dragging:false,lastUpdate:-Infinity};
const now=()=>globalThis.performance?.now?.()??Date.now();
// The wheel only counts while a strategy camera is being driven (updated in the last half second):
// scrolling in Edit mode, while paused or with another camera never zooms the next Play view.
const driving=()=>now()-strategyInput.lastUpdate<500;
// Called at the start of each update: a pause (new Play, camera switch) discards pending input.
// The Scene view during Play edits the scene: its mouse never pans or zooms the game camera (edges, wheel).
function takeInput(pointer){if(pointer===strategyInput){if(!driving()||scenePlayView()){pointer.wheel=pointer.panX=pointer.panY=pointer.orbitX=pointer.orbitY=0;pointer.dragging=false}if(scenePlayView())pointer.inside=false;pointer.lastUpdate=now()}}
const bound=new WeakSet();
export function bindStrategyInput(canvas){
 if(!canvas||bound.has(canvas))return;bound.add(canvas);
 const place=e=>{if(scenePlayView()){strategyInput.inside=false;return}const r=canvas.getBoundingClientRect();strategyInput.w=r.width||1;strategyInput.h=r.height||1;strategyInput.x=e.clientX-r.left;strategyInput.y=e.clientY-r.top;strategyInput.inside=true};
 let drag=null;
 const stop=()=>{drag=null;strategyInput.dragging=false};
 canvas.addEventListener('pointerdown',e=>{
  if(!driving()||scenePlayView())return;
  if(e.button===1){
   e.preventDefault();place(e);drag={id:e.pointerId,x:e.clientX,y:e.clientY,orbit:false};strategyInput.dragging=true;
   try{canvas.setPointerCapture(e.pointerId)}catch{}
  }else if(drag&&e.button===2){e.preventDefault();drag.orbit=true}
 });
 canvas.addEventListener('pointermove',e=>{
  place(e);if(!drag||drag.id!==e.pointerId)return;
  if(!driving()||scenePlayView()||!(e.buttons&4)){stop();return}
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.x=e.clientX;drag.y=e.clientY;
  if(e.buttons&2){strategyInput.orbitX+=dx;strategyInput.orbitY+=dy}
  else{strategyInput.panX+=dx;strategyInput.panY+=dy}
 });
 for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,e=>{if(drag?.id===e.pointerId&&(type!=='pointerup'||!(e.buttons&4)))stop()});
 globalThis.addEventListener?.('blur',()=>{stop();strategyInput.inside=false;strategyInput.wheel=strategyInput.panX=strategyInput.panY=strategyInput.orbitX=strategyInput.orbitY=0});
 canvas.addEventListener('auxclick',e=>{if(e.button===1&&driving()&&!scenePlayView())e.preventDefault()});
 canvas.addEventListener('pointerenter',place);
 canvas.addEventListener('pointerleave',()=>{strategyInput.inside=false});
 canvas.addEventListener('wheel',e=>{if(driving()&&!scenePlayView()){place(e);strategyInput.wheel+=Number(e.deltaY)||0}},{passive:true});
}
const has=(keys,...names)=>names.some(k=>keys?.has?.(k));
// Pan direction from the keys and the screen edges: x right, y up the screen.
function panInput(keys,settings,pointer){
 let x=Number(has(keys,'d','arrowright','KeyD','ArrowRight'))-Number(has(keys,'a','arrowleft','KeyA','ArrowLeft'));
 let y=Number(has(keys,'w','z','arrowup','KeyW','ArrowUp'))-Number(has(keys,'s','arrowdown','KeyS','ArrowDown'));
 if(settings.edgeScroll&&pointer?.inside&&!pointer.dragging){const m=Math.max(16,Math.min(40,Math.min(pointer.w,pointer.h)*.04));if(pointer.x<m)x-=1;else if(pointer.x>pointer.w-m)x+=1;if(pointer.y<m)y+=1;else if(pointer.y>pointer.h-m)y-=1}
 const l=Math.hypot(x,y);return l>1?{x:x/l,y:y/l}:{x,y};
}

// ---- 3D -------------------------------------------------------------------------------------------------------
// Intersection of the cursor ray with the horizontal plane through the pivot.
// For perspective the offset scales linearly with distance; for orthographic with size.
// Near-horizontal rays fall back to centred zoom rather than jumping across the map.
export function strategyZoomOffset3d(st,mode,settings,pointer,zoom){
 if(!pointer?.inside||!(pointer.w>0&&pointer.h>0)||!Number.isFinite(pointer.x)||!Number.isFinite(pointer.y))return null;
 const rect=settings.viewportRect||{},x=n(rect.x),y=n(rect.y),w=n(rect.w,1),h=n(rect.h,1);
 if(w<=0||h<=0)return null;
 const u=(pointer.x/pointer.w-x)/w,v=(pointer.y/pointer.h-(1-y-h))/h;
 if(u<0||u>1||v<0||v>1)return null;
 const sx=2*u-1,sy=1-2*v,aspect=pointer.w*w/(pointer.h*h);
 const yaw=st.yaw*rad,pitch=st.pitch*rad,sp=Math.sin(pitch),cp=Math.cos(pitch);
 const fx=Math.sin(yaw),fz=Math.cos(yaw),rx=-Math.cos(yaw),rz=Math.sin(yaw);
 let lateral,along;
 if(mode==='isometric'){lateral=sx*aspect*zoom;along=sy*zoom/sp}
 else{
  const k=Math.tan(clamp(n(settings.fieldOfView,60),1,179)*rad/2);
  const a=sx*aspect*k,b=sy*k,den=sp-b*cp;
  if(den<.08)return null;
  const t=zoom*sp/den;
  lateral=t*a;along=-zoom*cp+t*(cp+b*sp);
 }
 return [rx*lateral+fx*along,rz*lateral+fz*along];
}

export function strategyState3d(camera){
 const mode=camera?.sceneCamera3d?.mode,s=strategySettings3d(camera?.sceneCamera3d?.strategy,mode);
 // Rebuilt whenever the saved settings or the Transform change (Inspector edits, Play/Stop restore).
 const sig=JSON.stringify([mode,s,n(camera.x),n(camera.y),n(camera.elevation3d)]);
 if(camera._strategy3d?.sig!==sig)runtime(camera,'_strategy3d',{sig,pivot:[n(camera.x)/64,n(camera.elevation3d),n(camera.y)/64],yaw:s.yaw,targetYaw:s.yaw,pitch:s.pitch,zoom:s.zoom});
 return camera._strategy3d;
}
// One frame of the controls. bounds: {minX,maxX,minZ,maxZ} in metres or null. Returns true when it moved.
export function updateStrategyCamera3d(camera,{keys,dt,pointer=strategyInput,bounds=null,rotate=null}={}){
 const mode=camera?.sceneCamera3d?.mode;if(!STRATEGY_MODES_3D.includes(mode))return false;
 const s=strategySettings3d(camera.sceneCamera3d.strategy,mode),st=strategyState3d(camera),t=clamp(n(dt),0,.1);
 takeInput(pointer);
 const before=JSON.stringify(st);
 if(s.controls){
  const p=panInput(keys,s,pointer);
  if(p.x||p.y){
   // Up the screen is the camera's heading on the ground.
   const yaw=st.yaw*rad,speed=s.panSpeed*Math.max(4,st.zoom)*1.2*t,fx=Math.sin(yaw),fz=Math.cos(yaw),rx=-Math.cos(yaw),rz=Math.sin(yaw); // cameraPose's right vector: screen right
   st.pivot[0]+=(rx*p.x+fx*p.y)*speed;st.pivot[2]+=(rz*p.x+fz*p.y)*speed;
  }
  const dx=n(pointer.panX),dy=n(pointer.panY),ox=n(pointer.orbitX),oy=n(pointer.orbitY);
  pointer.panX=pointer.panY=pointer.orbitX=pointer.orbitY=0;
  if(dx||dy){const yaw=st.yaw*rad,k=2*st.zoom/Math.max(1,n(pointer.h,600));st.pivot[0]+=(-Math.cos(yaw)*(-dx)+Math.sin(yaw)*dy)*k;st.pivot[2]+=(Math.sin(yaw)*(-dx)+Math.cos(yaw)*dy)*k}
  if(ox){st.yaw+=ox*.35;st.targetYaw=st.yaw}
  if(oy&&s.tilt)st.pitch=clamp(st.pitch-oy*.25,s.tiltMin,s.tiltMax);
  if(pointer.wheel){
   const next=clamp(st.zoom*Math.exp(pointer.wheel*.0015),s.zoomMin,s.zoomMax);
   if(next!==st.zoom){
    const a=strategyZoomOffset3d(st,mode,camera.sceneCamera3d,pointer,st.zoom),b=strategyZoomOffset3d(st,mode,camera.sceneCamera3d,pointer,next);
    if(a&&b){st.pivot[0]+=a[0]-b[0];st.pivot[2]+=a[1]-b[1]}
    st.zoom=next;
   }
   pointer.wheel=0;
  }
  const turn=rotate??(Number(has(keys,'e','KeyE'))-Number(has(keys,'q','KeyQ')));
  if(s.rotateStep>0&&turn&&!st.turning){st.targetYaw+=turn*s.rotateStep;st.turning=true}
  if(!turn)st.turning=false;
  if(s.tilt){const tilt=Number(has(keys,'r','KeyR'))-Number(has(keys,'f','KeyF'));if(tilt)st.pitch=clamp(st.pitch+tilt*40*t,s.tiltMin,s.tiltMax)}
 }else pointer.wheel=pointer.panX=pointer.panY=pointer.orbitX=pointer.orbitY=0;
 // Smooth turn towards the step.
 st.yaw+=(st.targetYaw-st.yaw)*(1-Math.exp(-10*t));if(Math.abs(st.targetYaw-st.yaw)<.05)st.yaw=st.targetYaw;
 if(bounds){st.pivot[0]=clamp(st.pivot[0],bounds.minX,bounds.maxX);st.pivot[2]=clamp(st.pivot[2],bounds.minZ,bounds.maxZ)}
 return JSON.stringify(st)!==before;
}
// Eye, target and lens of the rig. `target`: the followed object's centre (metres) or null.
export function strategyView3d(camera,target=null){
 const mode=camera.sceneCamera3d.mode,s=strategySettings3d(camera.sceneCamera3d.strategy,mode),st=strategyState3d(camera);
 const pivot=target&&s.follow&&!s.controls?target:st.pivot;if(target&&s.follow&&!s.controls)st.pivot=[...target];
 const yaw=st.yaw*rad,pitch=st.pitch*rad,forward=[Math.sin(yaw)*Math.cos(pitch),-Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)];
 const orthographic=mode==='isometric',distance=orthographic?Math.max(60,st.zoom*6):st.zoom;
 return {eye:pivot.map((v,i)=>v-forward[i]*distance),target:[...pivot],orthographic,orthographicSize:st.zoom,distance};
}

// ---- 2D -------------------------------------------------------------------------------------------------------
// Stored flat on the Camera 2D (rts* fields) so the generic Inspector edits them.
export const defaultStrategyCamera2d=()=>({rtsPanSpeed:1,rtsEdgeScroll:true,rtsZoomMin:.5,rtsZoomMax:3,rtsControls:true});
export function strategySettings2d(raw={}){const s={...defaultStrategyCamera2d(),...(raw&&typeof raw==='object'?raw:{})};const zoomMin=clamp(n(s.rtsZoomMin,.5),.05,20);return {panSpeed:clamp(n(s.rtsPanSpeed,1),0,20),edgeScroll:s.rtsEdgeScroll!==false,zoomMin,zoomMax:Math.max(zoomMin,clamp(n(s.rtsZoomMax,3),.05,50)),controls:s.rtsControls!==false}}
export function strategyState2d(camera){
 const sig=JSON.stringify([strategySettings2d(camera?.camera2d),n(camera.x),n(camera.y),n(camera.w),n(camera.h)]);
 if(camera._strategy2d?.sig!==sig)runtime(camera,'_strategy2d',{sig,x:n(camera.x)+n(camera.w)/2,y:n(camera.y)+n(camera.h)/2,zoom:1});
 return camera._strategy2d;
}
// bounds: {minX,maxX,minY,maxY} in scene units or null; zoom: the camera's own zoom (px per unit).
export function updateStrategyCamera2d(camera,{keys,dt,pointer=strategyInput,bounds=null,zoom=1}={}){
 if(camera?.camera2d?.mode!=='strategy')return false;
 takeInput(pointer);
 const s=strategySettings2d(camera.camera2d),st=strategyState2d(camera),t=clamp(n(dt),0,.1),before=st.x+','+st.y+','+st.zoom;
 if(s.controls){
  const p=panInput(keys,s,pointer),speed=s.panSpeed*500*t/Math.max(.05,zoom*st.zoom);
  st.x+=p.x*speed;st.y-=p.y*speed;
  st.x-=n(pointer.panX)/Math.max(.05,zoom*st.zoom);st.y-=n(pointer.panY)/Math.max(.05,zoom*st.zoom);pointer.panX=pointer.panY=pointer.orbitX=pointer.orbitY=0;
  if(pointer.wheel){st.zoom=clamp(st.zoom*Math.exp(-pointer.wheel*.0015),s.zoomMin,s.zoomMax);pointer.wheel=0}
 }else pointer.wheel=pointer.panX=pointer.panY=pointer.orbitX=pointer.orbitY=0;
 if(bounds){st.x=clamp(st.x,bounds.minX,bounds.maxX);st.y=clamp(st.y,bounds.minY,bounds.maxY)}
 return before!==st.x+','+st.y+','+st.zoom;
}
