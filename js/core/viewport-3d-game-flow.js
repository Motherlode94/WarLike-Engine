// WarLike 3D viewport — game flow: Play entry/exit, game cameras (Camera objects, the follow rig of the
// object tagged « Player »), Rapier physics session, Play input and the per-image tick (tickFrame3d).
// Game behaviour (moving, shooting, health…) belongs to scripts: there is no built-in character here.
import {scenePlayView,gamePreviewActive,editorViewActive} from './play-view.js';
import {gameViewCamera} from './game-view-detached.js';
import {bindStrategyInput,updateStrategyCamera3d,STRATEGY_MODES_3D} from './strategy-camera.js';
import {transportMovedPlatforms3d,rememberPlatforms3d} from './platform-transport.js';
import {updateNavMeshAgents} from './nav-mesh-agent.js';
import {updateWarAI} from './warai-runtime.js';
import {CameraTransition3d} from './camera-transition-3d.js';
import {V,clamp,objectBounds3d,playableActor,record,sceneCamera3d,view3d,EDITOR_MAX_RADIUS_3D,EDITOR_MIN_RADIUS_3D,editorCameraPose3d} from './viewport-3d-shared.js';
import {getModelGeometry} from '../assets/real-models-3d.js';
import {prepareMeshColliders3d,setMeshColliderLoader} from './unity-physics-3d.js';
import {prepareCloth3d,resetCloth3d,setClothMeshLoader,stepCloth3d} from './cloth-3d.js';
import {activateRapierQueries3d,createRapierScene,disposeRapierScene,loadRapier3d,moveRapierCharacter3d,stepRapierScene,synchronizeRapierScene} from './rapier-physics-3d.js';
import {activeSceneCamera,cameraMovementYaw,cameraOwnLook,sceneCameraView} from './scene-camera-3d.js';
import {cameraHandoffStep,cameraObstacleForEntity,cameraPose,cameraRigFor,cameraTargetFor,resolveCameraBoom} from './play-camera.js';
import {cinematic} from './cinematics.js';
import {createEditorPlayCamera} from './editor-play-camera.js';
import {editorPacer,editorPacing} from './frame-pacing.js';
import {emitFx} from './fx-runtime.js';
import {emitSequenceSignal,sequenceEntries,sequenceRuntime,updateSequences} from './logic-sequences.js';
import {gameIsRunning,gameSession,setGamePhase} from './game-session.js';
import {gameProject,implicitPlayerBehaviors} from './game-project.js';
import {gameplayInputBlocked,gameplayKeys} from './gameplay-input.js';
import {cameraRay3d,groundHit3d,project3d} from './viewport-3d-picking.js';
import {createZoomSmoother3d,zoomAboutAnchor3d,zoomAnchor3d} from './scene-zoom-3d.js';
import {hasAnimationEditorPreviews} from './animation-clips.js';
import {isLanGuest} from './lan-state.js';
import {isTypingTarget} from './editor-clipboard.js';
import {lighting,updateLighting} from './lighting.js';
import {noteAnimatorAction} from './animator-graph.js';
import {notify,state} from './state.js';
import {playSound} from './audio.js';
import {profileScope,runtimeProfiler} from './runtime-profiler.js';
import {raycastScene3d,solidBody3d} from './collision-3d.js';
import {runRuntimeFrame} from './runtime-session.js';
import {shakeCameraPose3d} from './director-tracks.js';
import {skyOwner,syncSkyClock} from './atmosphere.js';
import {stepPhysics3d} from './physics-3d.js';
import {tickEngineDiagnostics} from './engine-diagnostics.js';
import {workspace} from './workspaces.js';
/** Blueprint logic of the image (no built-in defeat: a script or a Blueprint decides it). */
export function update3dGameFlow(dt,ctx){
 if(!ctx?.playing||isLanGuest())return false;
 updateSequences(dt,ctx);
 return false;
}

/** Installs the game flow (Play state, cameras, physics, Play input) on the viewport context.
 * @param {import('./viewport-3d-shared.js').Viewport3dContext} vp
 */
export function createGameFlow3d(vp){
 const {canvas,host}=vp;
 vp.tickFrame3d=tickFrame3d;
 const cameraTransition=new CameraTransition3d();
 let tracking=null;
 const shotAspect=cam=>{
  const r=cam?.sceneCamera3d?.viewportRect;
  return canvas.width*(r?.w||1)/Math.max(1,canvas.height*(r?.h||1));
 };
 // frameShake: the Timeline shake of this image, the same for every reading of the camera during the image.
 // drawnPose: the camera that drew the previous image of this game (null outside Play and on its first image).
 let transitionPose=null;let frameShake=null;vp.drawnPose=null;
 const currentSceneCameraPose=()=>transitionPose||sceneCameraView(activeSceneCamera(state.entities),state.entities,{yaw:view3d.yaw,pitch:view3d.pitch});
 bindStrategyInput(canvas);
 // ISO.08: the isometric / strategy camera of the scene, moved by its controls; kept over the Gaia terrain.
 const strategyBounds=()=>{let b=null;for(const t of state.entities){const h=t.terrainHeightfield;if(!h||t.enabled===false||!Number.isFinite(h.size))continue;const x0=h.offsetX-h.size/2,z0=h.offsetZ-h.size/2;b=b?{minX:Math.min(b.minX,x0),maxX:Math.max(b.maxX,x0+h.size),minZ:Math.min(b.minZ,z0),maxZ:Math.max(b.maxZ,z0+h.size)}:{minX:x0,maxX:x0+h.size,minZ:z0,maxZ:z0+h.size}}return b};
 const update3dPlay=dt=>{
  if(!gameIsRunning())return;
  {const cam=activeSceneCamera(state.entities);if(cam&&STRATEGY_MODES_3D.includes(cam.sceneCamera3d?.mode))updateStrategyCamera3d(cam,{keys:state.keys,dt,bounds:strategyBounds()})}
  tickEngineDiagnostics(dt);
  if(gameplayInputBlocked())state.keyPresses?.clear();
  // PHY.02: platforms moved by scripts or animations carry what rests on them, whatever the solver.
  profileScope('warai',()=>updateWarAI(state.entities,dt,'3d'));
  updateNavMeshAgents(state.entities,dt,'3d');
  transportMovedPlatforms3d(state.entities);
  if(vp.physicsSession){
   // Keep scene mutations and scripts synchronized with the native physics world.
   if(!synchronizeRapierScene(vp.physicsSession,state.entities)){
    const api=vp.physicsSession.api;
    disposeRapierScene(vp.physicsSession);
    try{vp.physicsSession=createRapierScene(api,state.entities);activateRapierQueries3d(vp.physicsSession);physicsAccumulator=0;for(const warning of vp.physicsSession.errors)console.warn('[WarLike] Collision Rapier : '+warning)}
    catch(error){console.warn('[WarLike] Rapier scene rebuild failed',error);vp.physicsSession=null}
   }
  }
  if(vp.physicsSession){
   physicsAccumulator+=dt;
   const fixed=1/60;
   let steps=0;
   while(physicsAccumulator>=fixed&&steps++<6){profileScope('physics3d',()=>stepRapierScene(vp.physicsSession,fixed));physicsAccumulator-=fixed}
  }else profileScope('physics3d',()=>stepPhysics3d(state.entities,dt));
  rememberPlatforms3d(state.entities);
  profileScope('cloth3d',()=>stepCloth3d(state.entities,dt));
 };
 const isFps=vp.isFps=()=>state.playing&&!scenePlayView()&&workspace.mode==='3d'&&(activeSceneCamera(state.entities)?.sceneCamera3d?.mode==='firstPerson'||implicitPlayerBehaviors()&&!activeSceneCamera(state.entities)&&!!playableActor(state.entities)&&cameraRigFor(playableActor(state.entities)).mode==='firstPerson');
 vp.boomDistance=null;vp.cameraFrame=1/60;let lastCameraActor=null;let lastCameraScene=null;let cameraHandoffRemaining=0;
 // The camera of the image. The Timeline shake track wobbles whichever camera draws it: a Scene Camera
 // (already shaken in transitionPose) or the default game camera, first person included.
 const camera=vp.camera=()=>{const pose=gameCamera();return frameShake&&pose?.eye&&pose!==transitionPose?shakeCameraPose3d(pose,frameShake.amplitude,frameShake.seconds):pose};
 function gameCamera(){
  // Separate Game view: the camera chosen in its « Display » list (view only; the game keeps its own).
  const shown=gameViewCamera(state.entities);if(shown?.sceneCamera3d){
   if(state.playing&&tracking?.camera===shown&&transitionPose)return transitionPose;
   const pose=sceneCameraView(shown,state.entities,{...(state.playing?{yaw:view3d.yaw,pitch:view3d.pitch}:cameraOwnLook(shown)),aspect:shotAspect(shown)});
   if(pose)return pose}
  // Scene view during Play: the editor camera, as outside Play (play-view.js).
  if(state.playing&&!scenePlayView()){const sceneCam=currentSceneCameraPose();if(sceneCam)return sceneCam}
  // Game tab outside Play: the scene through its game camera, still.
  if(gamePreviewActive()){const live=activeSceneCamera(state.entities),preview=sceneCameraView(live,state.entities,live?{...cameraOwnLook(live),aspect:shotAspect(live)}:{});if(preview)return preview}
  if(!isFps()){
   const desired=sceneCamera3d(view3d.target,view3d.yaw,view3d.pitch,view3d.radius);
   // Orbit views (Scene View, a game without a player object): draw at least four times the zoom distance.
   const actor=playableActor(state.entities);
   if(!globalThis.__WARLIKE_BUILD__&&editorViewActive())return editorCameraPose3d(view3d);
   if(!state.playing||!implicitPlayerBehaviors()||!actor||scenePlayView())return {...desired,farClip:Math.max(300,view3d.radius*4)};
   const rig=cameraRigFor(actor);
   const obstacles=state.entities.filter(o=>o!==actor&&solidBody3d(o)).map(cameraObstacleForEntity);
   const boom=rig.collision?resolveCameraBoom(view3d.target,desired.eye,obstacles,{previousDistance:vp.boomDistance,dt:0}):{eye:desired.eye,distance:view3d.radius};
   return cameraPose(view3d.target,boom.eye);
  }
  const p=playableActor(state.entities),b=objectBounds3d(p),eye=[b.x,b.y-b.h/2+b.h*.9,b.z];
  const forward=V.norm([-Math.sin(view3d.yaw)*Math.cos(view3d.pitch),-Math.sin(view3d.pitch),-Math.cos(view3d.yaw)*Math.cos(view3d.pitch)]);
  const right=V.norm(V.cross(forward,[0,1,0])),up=V.norm(V.cross(right,forward));
  return {eye,forward,right,up};
 }
 const playerTarget=()=>{if(!implicitPlayerBehaviors())return null;const p=playableActor(state.entities);return p?cameraTargetFor(objectBounds3d(p),cameraRigFor(p)):null};

 vp.physicsSession=null;let physicsGeneration=0;let physicsAccumulator=0;let lastFollowScene=null;
 const stopRapier=()=>{physicsGeneration++;disposeRapierScene(vp.physicsSession);vp.physicsSession=null;physicsAccumulator=0;resetCloth3d();};
 const enterPlay=()=>{
  view3d.drag=null;vp.boomDistance=null;cameraHandoffRemaining=0;lastCameraActor=null;lastCameraScene=null;resetCloth3d();
  const p=playableActor(state.entities),pt=playerTarget(),rig=p?cameraRigFor(p):null;view3d.followPlayer=!!pt&&!activeSceneCamera(state.entities);if(pt&&rig){view3d.target=pt.slice();view3d.radius=rig.distance;view3d.yaw=Math.PI-(Number(p.rotation)||0)*Math.PI/180;view3d.pitch=rig.mode==='firstPerson'?0:rig.mode==='orbit'?.62:.18}
  // Cloth simulates the object's own GLB mesh: load it (the cloth starts once it is ready).
  setClothMeshLoader(getModelGeometry);prepareCloth3d(state.entities);
  if(gameProject.physics3d==='builtin')return;
  const token=++physicsGeneration;
  // Mesh Colliders need their GLB triangles before the physics world is built.
  setMeshColliderLoader(getModelGeometry);
  Promise.all([loadRapier3d(),prepareMeshColliders3d(state.entities)]).then(([api])=>{
   if(!api||token!==physicsGeneration||!state.playing||workspace.mode!=='3d')return;
   try{vp.physicsSession=createRapierScene(api,state.entities);activateRapierQueries3d(vp.physicsSession);for(const error of vp.physicsSession.errors)console.warn('[WarLike] Collision Rapier : '+error)}
   catch(error){console.warn('[WarLike] Rapier unavailable, using built-in physics',error);vp.physicsSession=null}
  });
 };
 const syncPlayCamera=createEditorPlayCamera(view3d,{enter:enterPlay,leave(){
  editorKeys.clear();
  try{if(document.pointerLockElement===canvas)document.exitPointerLock?.()}finally{stopRapier()}
 }});
 document.addEventListener('warlike:change',()=>syncPlayCamera(state.playing&&workspace.mode==='3d'));
 // Detached Game view: the editor camera (true) or the game camera (false) in view3d for one drawing pass.
 vp.setSceneCamera=on=>syncPlayCamera.setSceneView(on,{keepDrag:true});
 // Scene / Game view during Play: swap the editor camera and the game camera (editor-play-camera.js).
 document.addEventListener('warlike:play-view',()=>{syncPlayCamera(state.playing&&workspace.mode==='3d');syncPlayCamera.setSceneView(scenePlayView());if(scenePlayView()){try{if(document.pointerLockElement===canvas)document.exitPointerLock?.()}catch{}}});

 const selectionRect=vp.selectionRect=document.createElement('div');selectionRect.className='scene-selection-rectangle';selectionRect.hidden=true;host.append(selectionRect);const editorKeys=vp.editorKeys=new Set();
 canvas.addEventListener('contextmenu',e=>e.preventDefault());
 // Play input: a click gives the game the keyboard and captures the cursor for free look.
 canvas.addEventListener('pointerdown',e=>{
  if(!view3d.enabled||!state.playing||scenePlayView()||!gameIsRunning()||gameplayInputBlocked())return;
  if((e.button===0||e.button===2)&&shouldMouseLook()){
   // Re-enter the game after a HUD click: key events must leave the button.
   if(!canvas.hasAttribute('tabindex'))canvas.tabIndex=0;
   canvas.focus({preventScroll:true});
   if(document.pointerLockElement!==canvas&&typeof canvas.requestPointerLock==='function'){
    try{const pending=canvas.requestPointerLock();pending?.catch?.(()=>{});}catch{/* Browser denied capture; keep free-look. */}
   }
  }
 });
 // Free mouse look in Play around the player object (no click or pointer lock required).
 const shouldMouseLook=()=>implicitPlayerBehaviors()&&state.playing&&!scenePlayView()&&workspace.mode==='3d'&&view3d.enabled&&gameIsRunning()&&!gameplayInputBlocked()&&!!playableActor(state.entities)&&!activeSceneCamera(state.entities);
 const applyMouseLook=e=>{
  if(!shouldMouseLook()||e.pointerType==='touch')return;
  const rig=cameraRigFor(playableActor(state.entities));
  const sensitivity=Number.isFinite(rig.sensitivity)?rig.sensitivity:.003;
  const dx=Number.isFinite(e.movementX)?e.movementX:0,dy=Number.isFinite(e.movementY)?e.movementY:0;
  view3d.yaw-=dx*sensitivity;view3d.pitch=clamp(view3d.pitch+dy*sensitivity,-1.25,1.25);
 };
 document.addEventListener('mousemove',e=>{if(document.pointerLockElement===canvas)applyMouseLook(e)});
 canvas.addEventListener('pointermove',e=>{if(document.pointerLockElement!==canvas)applyMouseLook(e)});
 const stop=e=>{const d=view3d.drag;if(!d||d.pointer!==e.pointerId)return;
  if(d.moved&&d.selected&&d.button===0)record('Déplacer en vue 3D');
  view3d.drag=null;editorKeys.clear();selectionRect.hidden=true;notify();
 };
 canvas.addEventListener('pointerup',stop);canvas.addEventListener('pointercancel',stop);canvas.addEventListener('lostpointercapture',stop);
 const zoomSmoother=createZoomSmoother3d(),zoomAnchorBuffer=[0,0,0],zoomLimits=[EDITOR_MIN_RADIUS_3D,EDITOR_MAX_RADIUS_3D];let zoomLoop=0,zoomLast=0;
 const zoomFrame=now=>{zoomLoop=0;const dt=Math.min(.1,(now-zoomLast)/1000);zoomLast=now;editorPacer.activity(now);
  if(view3d.drag||!view3d.enabled||state.playing&&!scenePlayView()){zoomSmoother.cancel();return}
  if(zoomSmoother.advance(dt,(factor,anchor)=>zoomAboutAnchor3d(view3d,anchor,factor,zoomLimits[0],zoomLimits[1])))zoomLoop=requestAnimationFrame(zoomFrame)};
 canvas.addEventListener('wheel',e=>{if(!view3d.enabled||e.defaultPrevented)return;e.preventDefault();const gameView=state.playing&&!scenePlayView();if(gameView&&(isFps()||!gameIsRunning()||!implicitPlayerBehaviors()&&!activeSceneCamera(state.entities)))return;if(gameView&&STRATEGY_MODES_3D.includes(activeSceneCamera(state.entities)?.sceneCamera3d?.mode))return;if(!gameView&&!globalThis.__WARLIKE_BUILD__&&editorViewActive()){ // ED.SC.02: zoom toward the pointer, smoothed over a few frames
  const pointer=vp.rectPoint(e);zoomSmoother.push(e.deltaY*.001,zoomAnchor3d(cameraRay3d(pointer.x,pointer.y,{...vp.camera(),nearClip:0},pointer.w,pointer.h),view3d,zoomAnchorBuffer));
  if(!zoomLoop){zoomLast=performance.now();zoomLoop=requestAnimationFrame(zoomFrame)}
  return;
 }
 view3d.radius=clamp(view3d.radius*Math.exp(e.deltaY*.001),gameView?1.2:!globalThis.__WARLIKE_BUILD__&&editorViewActive()?EDITOR_MIN_RADIUS_3D:3,gameView?16:EDITOR_MAX_RADIUS_3D)},{passive:false});

 // Third-person yaw looks along -Z at 0: yaw = -rotation.
 document.addEventListener('warlike:align-play-camera',event=>{const r=Number(event.detail?.rotation);if(Number.isFinite(r))view3d.yaw=-r*Math.PI/180});
 function updateCameraPose(selectedCamera,dt){
  if(selectedCamera?.sceneCamera3d.mode!=='cinematic')tracking=null;
  else if(!tracking||tracking.sceneId!==gameSession.currentSceneId)tracking={sceneId:gameSession.currentSceneId};
  const desired=sceneCameraView(selectedCamera,state.entities,tracking?
   {tracking,dt,aspect:shotAspect(selectedCamera),solid:solidBody3d}:
   {yaw:view3d.yaw,pitch:view3d.pitch});
  transitionPose=cameraTransition.update(selectedCamera,desired,dt,{previous:vp.drawnPose});
 }
 // Frame tick: game flow, cameras and Play state. Returns null when nothing is drawn.
 function tickFrame3d(now){
  if(!state.playing||workspace.mode!=='3d')tracking=null;
  // A lost WebGL context cannot draw: wait for the page to be reloaded.
  if(view3d.contextLost)return null;
  // Editor at rest: draw only on demand (never in Play nor in a built game).
  if(editorPacing.enabled&&!state.playing&&!globalThis.__WARLIKE_BUILD__&&!document.hidden&&!editorPacer.shouldRender(now,{view:'3d',focused:document.hasFocus?.()!==false,animating:view3d.animatedWater||!!view3d.drag||editorKeys.size>0||hasAnimationEditorPreviews()||!!view3d.assetPlacementPreview||state.entities.some(o=>o.animationPreview||o.animatorPreview||o.fxEmitter?.preview||o.particleSystem?.preview||o.animationRig?.playOnStart||o.videoPlayer)}))return null;
  const frameMs=now-vp.previousTime;
  const dt=Math.min(.1,Math.max(0,(now-vp.previousTime)/1000));vp.previousTime=now;
  if(document.hidden||globalThis.__WARLIKE_EDITOR_SUSPENDED__)return null;
  // Dynamic resolution: only while a 3D game is running.
  if(workspace.mode==='3d'&&view3d.dynamicResolution!==false&&(state.playing?gameIsRunning():true)){view3d.renderScale=vp.dynamicResolution.update(frameMs,now)}else if(view3d.renderScale!==1){vp.dynamicResolution.reset();view3d.renderScale=1}const finishProfile=workspace.mode==='3d'?runtimeProfiler.frame(now,{mode:'3d',phase:state.playing?gameSession.phase:'editor',entities:state.entities.length}):()=>{};vp.cameraFrame=gameIsRunning()?dt:0;
  if(!state.playing&&view3d.enabled&&view3d.drag?.nav==='look'&&editorKeys.size){
   const right=Number(editorKeys.has('KeyD'))-Number(editorKeys.has('KeyA')),forward=Number(editorKeys.has('KeyW'))-Number(editorKeys.has('KeyS')),up=Number(editorKeys.has('KeyE'))-Number(editorKeys.has('KeyQ')),length=Math.hypot(right,forward,up);
   if(length){const cam=camera(),speed=clamp(view3d.radius*.7,2.5,40)*(editorKeys.has('ShiftLeft')||editorKeys.has('ShiftRight')?3:1)*dt/length,delta=V.add(V.add(V.mul(cam.right,right*speed),V.mul(cam.forward,forward*speed)),[0,up*speed,0]);view3d.target=V.add(view3d.target,delta);view3d.drag.eye=V.add(view3d.drag.eye,delta);view3d.drag.target=view3d.target.slice();if(!view3d.drag.moved){view3d.drag.moved=true;document.dispatchEvent(new Event('warlike:scene-navigation'))}}
  }
  // A Sky carries the hour of its scene (it runs with the game logic); without one, the clock of the view.
  if(workspace.mode==='3d'&&!state.playing)syncSkyClock(state.entities,lighting,false);
  updateLighting(dt,state.playing&&workspace.mode==='3d'&&!skyOwner(state.entities));
  syncPlayCamera(state.playing&&workspace.mode==='3d');
  if(state.playing&&workspace.mode==='3d'&&!isLanGuest()){runRuntimeFrame(dt,{update(dt){update3dPlay(dt);update3dGameFlow(dt,{mode:'3d',yaw:view3d.yaw,playing:true,entities:state.entities,keys:gameplayKeys(state.keys),pressedKeys:gameplayInputBlocked()?new Set():state.keyPresses,player:playableActor(state.entities),allocateId(){state.nextId=Math.max(state.nextId,...state.entities.map(o=>o.id+1));return state.nextId++},onSceneChange(change){state.nextId=Math.max(0,...state.entities.map(o=>o.id))+1;state.selected=change?.kind!=='scene'?state.selected.filter(id=>state.entities.some(o=>o.id===id)):[];notify()}});}});}
  // A scene loaded during Play may or may not have its own Camera: decide again
  // whether the legacy follow rig drives the view (it was only decided at enterPlay).
  if(state.playing&&workspace.mode==='3d'&&lastFollowScene!==gameSession.currentSceneId){
   if(lastFollowScene!==null&&!scenePlayView()){const p=playableActor(state.entities);view3d.followPlayer=!!playerTarget()&&!activeSceneCamera(state.entities);if(view3d.followPlayer&&p)view3d.yaw=Math.PI-(Number(p.rotation)||0)*Math.PI/180}
   lastFollowScene=gameSession.currentSceneId;
  }
  if(!state.playing)lastFollowScene=null;
  if(implicitPlayerBehaviors()&&state.playing&&!scenePlayView()&&gameIsRunning()&&view3d.followPlayer){
   const actor=playableActor(state.entities),pt=playerTarget();
   if(pt){
    const sceneChanged=lastCameraScene!==null&&gameSession.currentSceneId!==lastCameraScene;
    const handoff=!!lastCameraActor&&actor!==lastCameraActor&&!sceneChanged;
    if(handoff)cameraHandoffRemaining=.65;
    if(sceneChanged)cameraHandoffRemaining=0;
    const far= Math.hypot(...V.sub(pt,view3d.target))>12;
    const snap=sceneChanged||(!handoff&&far);
    const rig=cameraRigFor(actor);
    const result=cameraHandoffStep(view3d.target,pt,view3d.radius,rig.distance,dt,
     {sharpness:rig.followSharpness,snap});
    view3d.target=result.target;
    if(cameraHandoffRemaining>0){view3d.radius=result.distance;cameraHandoffRemaining=Math.max(0,cameraHandoffRemaining-dt)}
    if(snap)vp.boomDistance=null;
   }
   lastCameraActor=actor;lastCameraScene=gameSession.currentSceneId;
  }
  if(state.playing&&workspace.mode==='3d'){
   const selectedCamera=activeSceneCamera(state.entities);
   updateCameraPose(selectedCamera,selectedCamera?.sceneCamera3d.mode==='cinematic'?vp.cameraFrame:dt);
   // Timeline shake track: a bounded wobble of the eye, skipped when the player asks for reduced motion
   // and while the game is paused. Without a Scene Camera it is applied to the default camera, in camera().
   frameShake=cinematic.shake>0&&gameIsRunning()&&!(typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion:reduce)').matches)?{amplitude:cinematic.shake,seconds:performance.now()/1000}:null;
   if(transitionPose&&frameShake)transitionPose=shakeCameraPose3d(transitionPose,frameShake.amplitude,frameShake.seconds);
  }else{cameraTransition.reset();transitionPose=null;frameShake=null;vp.drawnPose=null}
  if(!view3d.enabled){vp.updateGizmos();finishProfile();return null}
  return {now,dt,finishProfile};
 }
}
