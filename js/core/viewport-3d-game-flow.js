// WarLike 3D viewport — game flow: Play entry/exit, game cameras, FPS / third-person weapons, RTS camera
// and orders, Rapier physics session, Play input and the per-image tick (tickFrame3d).
import {CameraTransition3d} from './camera-transition-3d.js';
import {FORMATIONS,applyFogOfWar,assignGroup,createControlGroups,createFog,recallGroup} from './rts-command.js';
import {V,clamp,objectBounds3d,playableActor,record,sceneCamera3d,view3d,EDITOR_MAX_RADIUS_3D} from './viewport-3d-shared.js';
import {activateRapierQueries3d,createRapierScene,disposeRapierScene,loadRapier3d,moveRapierCharacter3d,stepRapierScene,synchronizeRapierScene} from './rapier-physics-3d.js';
import {activeSceneCamera,cameraMovementYaw,sceneCameraView} from './scene-camera-3d.js';
import {aircraftCameraView} from './aircraft-camera.js';
import {attack3d,damage,updateAi,updateController3d,updateStats} from './gameplay-components.js';
import {awardExperience,progressionDamageScale} from './rpg-progression.js';
import {battlefieldMatch,consumeBattlefieldShot,isBattlefieldSoldier,resetBattlefield,tickBattlefield} from './battlefield-runtime.js';
import {cameraHandoffStep,cameraObstacleForEntity,cameraPose,cameraRigFor,cameraTargetFor,resolveCameraBoom} from './play-camera.js';
import {centerRtsCamera3d,rtsCameraSettings,rtsDistanceRange3d,rtsPanDirection,rtsStartPoint,stepRtsCamera3d,zoomRtsCamera3d} from './rts-camera.js';
import {cinematic} from './cinematics.js';
import {combatAttack,setCombatAim,setCombatPointer,usesCombatRuntime} from './combat-runtime.js';
import {commandCompany,companyController,selectCompanySquad} from './company-runtime.js';
import {createEditorPlayCamera} from './editor-play-camera.js';
import {createGrabSession3d,discardGrabSession3d,releaseGrab3d,tickGrab3d} from './grab-physics-3d.js';
import {currentSpread,fireWeapon,hitZoneOf,startReload,tickWeapon,weaponDamage} from './fps-weapons.js';
import {currentVehicle3d,resetDriving3d,updateDriving3d} from './vehicle-3d.js';
import {damageSimulationNode} from './simulation-nodes.js';
import {editorPacer,editorPacing} from './frame-pacing.js';
import {emitFx} from './fx-runtime.js';
import {emitSequenceSignal,sequenceEntries,sequenceRuntime,updateSequences} from './logic-sequences.js';
import {fpsArmed,fpsBeginFrame,fpsCycleWeapon,fpsGrenadeKey,fpsSlotFromKeys,fpsSounds,fpsSwitchWeapon,fpsThrowGrenade} from './fps-extension.js';
import {gameIsRunning,gameSession,setGamePhase} from './game-session.js';
import {gameProject} from './game-project.js';
import {gameplayInputBlocked,gameplayKeys} from './gameplay-input.js';
import {groundHit3d,project3d} from './viewport-3d-picking.js';
import {hasAnimationEditorPreviews} from './animation-clips.js';
import {healthOf,sameFaction} from './ai-perception.js';
import {heroCenter} from './hero-movement.js';
import {horror,updateHorror,updateHorrorPerception} from './horror-survival.js';
import {isLanGuest} from './lan-state.js';
import {isRtsSelectable,isRtsUnit,orderRtsGroup,orderRtsMove,updateRtsOrders} from './rts-orders.js';
import {isRtsSite,rtsAssignBuilder,rtsCancelPlacement,rtsConfirmPlacement,rtsHoverPlacement,rtsPlacing} from './rts-build.js';
import {isTypingTarget} from './editor-clipboard.js';
import {lighting,updateLighting} from './lighting.js';
import {moveCompanyCamera} from './company-camera.js';
import {noteAnimatorAction} from './animator-graph.js';
import {notify,state} from './state.js';
import {playSound} from './audio.js';
import {profileScope,runtimeProfiler} from './runtime-profiler.js';
import {raycastScene3d,solidBody3d} from './collision-3d.js';
import {rtsOrderableIds,rtsPlayerTeamOf,rtsTeamOf,rtsWorldBounds} from './rts-economy.js';
import {runRuntimeFrame} from './runtime-session.js';
import {shakeCameraPose3d} from './director-tracks.js';
import {skyOwner,syncSkyClock} from './atmosphere.js';
import {stepPhysics3d} from './physics-3d.js';
import {tickEngineDiagnostics} from './engine-diagnostics.js';
import {tickHeroRuntime} from './superhero-runtime.js';
import {updateHorrorAudio} from './horror-audio.js';
import {updateOpenWorld} from './open-world-systems.js';
import {workspace} from './workspaces.js';
// Let death Blueprints observe the transition before supplying the default
// outcome. A death caused inside a Blueprint is reconciled on the next frame;
// healing, scene loads and explicit outcomes keep their authored behavior.
export function update3dGameFlow(dt,ctx){
 if(!ctx?.playing||isLanGuest())return false;
 const player=playableActor(ctx.entities),dead=player&&healthOf(player)<=0;
 updateSequences(dt,ctx);
 if(!dead||player!==playableActor(ctx.entities)||healthOf(player)>0||
    gameSession.phase!=='playing'||!gameIsRunning()||gameSession.pending||battlefieldMatch.active||companyController(ctx.entities))return false;
 const deathSequences=new Set(sequenceEntries(player).filter(entry=>entry.sequence.enabled!==false&&entry.sequence.event==='death').map(entry=>entry.key));
 if(sequenceRuntime.jobs.some(job=>job.objectId===player.id&&deathSequences.has(job.sequenceKey??player.id)))return false;
 setGamePhase('lost','Ton personnage est tombé. Recommence ou reprends un checkpoint ou une sauvegarde.');
 state.keys.clear();state.keyPresses?.clear();
 if(globalThis.document?.pointerLockElement)globalThis.document.exitPointerLock?.();
 return true;
}

/** Installs the game flow (Play state, cameras, weapons, physics, Play input) on the viewport context.
 * @param {import('./viewport-3d-shared.js').Viewport3dContext} vp
 */
export function createGameFlow3d(vp){
 const {canvas,host,buttons}=vp;
 vp.tickFrame3d=tickFrame3d;
 const cameraTransition=new CameraTransition3d();
 // frameShake: the Timeline shake of this image, the same for every reading of the camera during the image.
 // drawnPose: the camera that drew the previous image of this game (null outside Play and on its first image).
 let transitionPose=null;let frameShake=null;vp.drawnPose=null;
 const currentSceneCameraPose=()=>transitionPose||sceneCameraView(activeSceneCamera(state.entities),state.entities,{yaw:view3d.yaw,pitch:view3d.pitch});
 const grabSession=vp.grabSession=createGrabSession3d();
 // Fog of war grid: 500 × 500 m (64 units per metre), 64-unit cells.
 const rtsFog=createFog(32000,32000,64);let rtsFogClock=1;
 const update3dPlay=dt=>{
  if(!gameIsRunning()||companyController(state.entities))return;
  tickBattlefield(state.entities,dt,{keys:gameplayKeys(state.keys),pressedKeys:gameplayInputBlocked()?new Set():state.keyPresses,onPlayerRespawn:resetDriving3d});
  if(battlefieldMatch.active&&battlefieldMatch.winner!==null)return;
  updateRtsOrders(state.entities,dt,true,{mode:'3d'});
  rtsFogClock+=dt;if(rtsFogClock>=.1){rtsFogClock=0;applyFogOfWar(rtsFog,state.entities,{alive:o=>healthOf(o)>0});}
  tickEngineDiagnostics(dt);
  const p=playableActor(state.entities),input=p&&healthOf(p)<=0?new Set():gameplayKeys(state.keys);
  if(gameplayInputBlocked())state.keyPresses?.clear();
  tickHeroRuntime(state.entities,p,dt,{mode:'3d',sceneId:gameSession.currentSceneId,keys:state.keys,pressedKeys:state.keyPresses,yaw:(cameraMovementYaw(currentSceneCameraPose())??view3d.yaw),inputBlocked:gameplayInputBlocked()});
  if(p)p._vehicleInputConsumed=false;
  updateStats(state.entities,dt);
  updateOpenWorld(dt,p,state.entities,sequenceRuntime.globals);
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
  if(!p)releaseGrab3d(grabSession,state.entities);
  if(!p){updateAi(state.entities,null,dt,{mode:'3d'});return;}
  updateHorror(dt,p,state.entities,input,{mode:'3d',pressedKeys:gameplayInputBlocked()?new Set():state.keyPresses});updateHorrorPerception(dt,p,state.entities,input,{mode:'3d'});updateHorrorAudio(dt,p,state.entities,input,horror);horror.jumpscare=Math.max(0,horror.jumpscare-dt);
  const inVehicle=updateDriving3d(state.entities,p,input,dt,{pressedKeys:gameplayInputBlocked()?new Set():state.keyPresses});
  if(!inVehicle&&p.controller3d)updateController3d(p,input,dt,(cameraMovementYaw(currentSceneCameraPose())??view3d.yaw),state.entities,{pressedKeys:gameplayInputBlocked()?new Set():state.keyPresses,moveCharacter:vp.physicsSession?.actors.get(p.id)?.controller?(actor,dx,dy,dz,options)=>moveRapierCharacter3d(vp.physicsSession,actor,dx,dy,dz,options):null});
  if(p.combat){setCombatAim(p,combatAimContext());setCombatPointer(p,fpsFiring)}
  // Physics pickup shares the same 3D actor, colliders and camera yaw as gameplay.
  // G = take/drop; T = throw. Never allow picking while driving or UI blocks input.
  const aim=[-Math.sin(view3d.yaw)*Math.cos(view3d.pitch),-Math.sin(view3d.pitch),-Math.cos(view3d.yaw)*Math.cos(view3d.pitch)];
  const actorEye=[(Number(p.x)||0)/64+(Number(p.w)||32)/128,(Number(p.elevation3d)||0)+(Number(p.h)||96)/64*.85,(Number(p.y)||0)/64+(Number(p.depth3d??p.h)||32)/128];
  tickGrab3d(grabSession,{actor:inVehicle?null:p,entities:state.entities,origin:actorEye,direction:aim,
   pressedKeys:gameplayInputBlocked()?new Set():state.keyPresses,blocked:gameplayInputBlocked(),dt,
   onEvent:(action,target)=>emitSequenceSignal('grab3d:'+action+':'+target.id)});

  updateAi(state.entities,p,dt,{mode:'3d'});
  p._attackCooldown=Math.max(0,(p._attackCooldown||0)-dt);
  // FPS weapon model (opt-in « FPS · Arme » / « FPS · Arsenal »): spread, recoil, ADS, reload, hit zones.
  if(fpsArmed(p)&&isFps()&&!inVehicle&&healthOf(p)>0){tickFpsWeapon(p,dt,input);return;}
  // Mouse left fires, mouse right aims. F remains an optional legacy attack binding.
  if(!usesCombatRuntime(p)&&(p.weaponSystem||p.inventory?.equipment?.weapon||p.battlefield?.enabled)&&p.adventure?.combatEnabled!==false&&!inVehicle&&healthOf(p)>0&&(!gameplayInputBlocked()&&fpsFiring||input.has('f')||!gameplayInputBlocked()&&state.keyPresses?.has('f'))&&p._attackCooldown===0){if(isFps()){shootFps();return;}const weapon=p.inventory?.equipment?.weapon;const hit=attack3d(p,state.entities,{range:weapon?180:110,damageAmount:weapon?35:15});p._attackCooldown=.45;if(hit){p.animation='attack';emitFx('electric',heroCenter(hit,'3d'),{mode:'3d',color:'#ffd899',count:16,ring:true,lifetime:.3,scale:.7})}}
 };
 const isFps=vp.isFps=()=>state.playing&&workspace.mode==='3d'&&!currentVehicle3d(state.entities)&&(activeSceneCamera(state.entities)?.sceneCamera3d?.mode==='firstPerson'||!activeSceneCamera(state.entities)&&cameraRigFor(playableActor(state.entities)).mode==='firstPerson');
 vp.boomDistance=null;vp.cameraFrame=1/60;let lastCameraActor=null;let lastCameraScene=null;let cameraHandoffRemaining=0;
 // RTS extension · command camera: scrolls over the battlefield when the scene has no
 // character to follow and no Camera object. Decided once per frame.
 vp.rtsCam=null;let rtsCameraStarted=null;const rtsPointer={x:0,y:0,inside:false};
 const rtsBounds=()=>rtsWorldBounds(state.entities,state.entities.find(o=>o.enabled!==false&&o.rtsMinimap&&o.rtsMinimap.enabled!==false)?.rtsMinimap||{});
 const rtsAllocate={allocateId(){state.nextId=Math.max(state.nextId,...state.entities.map(o=>o.id+1));return state.nextId++}};
 // The camera of the image. The Timeline shake track wobbles whichever camera draws it: a Scene Camera
 // (already shaken in transitionPose) or the default game camera, first person and vehicles included.
 const camera=vp.camera=()=>{const pose=gameCamera();return frameShake&&pose?.eye&&pose!==transitionPose?shakeCameraPose3d(pose,frameShake.amplitude,frameShake.seconds):pose};
 function gameCamera(){
  if(state.playing){
   const vehicle=currentVehicle3d(state.entities);
   if(vehicle?.aircraftPhysics?.enabled){
    const pose=aircraftCameraView(vehicle,{mode:vp.aircraftViewMode||vehicle.aircraftCamera?.mode});
    if(pose)return pose;
   }
   const sceneCam=currentSceneCameraPose();if(sceneCam)return sceneCam;
  }
  if(!isFps()){
   const desired=sceneCamera3d(view3d.target,view3d.yaw,view3d.pitch,view3d.radius);
   // Orbit views (Scene View, RTS / company command): draw at least four times the zoom distance.
   if(!state.playing||companyController(state.entities)||vp.rtsCam)return {...desired,farClip:Math.max(300,view3d.radius*4)};
   const actor=currentVehicle3d(state.entities)||playableActor(state.entities),rig=cameraRigFor(actor,!!currentVehicle3d(state.entities));
   const obstacles=state.entities.filter(o=>o!==actor&&solidBody3d(o)).map(cameraObstacleForEntity);
   const boom=rig.collision?resolveCameraBoom(view3d.target,desired.eye,obstacles,{previousDistance:vp.boomDistance,dt:0}):{eye:desired.eye,distance:view3d.radius};
   return cameraPose(view3d.target,boom.eye);

  }
  const p=playableActor(state.entities),b=objectBounds3d(p),eye=[b.x,b.y-b.h/2+b.h*.9,b.z];
  const forward=V.norm([-Math.sin(view3d.yaw)*Math.cos(view3d.pitch),-Math.sin(view3d.pitch),-Math.cos(view3d.yaw)*Math.cos(view3d.pitch)]);
  const right=V.norm(V.cross(forward,[0,1,0])),up=V.norm(V.cross(right,forward));
  return {eye,forward,right,up,...(p._fpsFov&&p._fpsFov!==1?{fieldOfView:60*p._fpsFov}:{})};
 }
 let fpsAiming=false,fpsFiring=false,fpsWheelAt=0;
 // Mouse wheel in first person: next / previous weapon of the arsenal (one step per notch).
 const fpsWheel=e=>{
  if(!isFps()||!gameIsRunning()||gameplayInputBlocked()||!e.deltaY)return;
  const p=playableActor(state.entities),now=performance.now();
  if(!fpsArmed(p)||p.fpsLoadout?.wheel===false||healthOf(p)<=0||now-fpsWheelAt<140)return;
  if(fpsCycleWeapon(p,e.deltaY>0?1:-1,now/1000)){fpsWheelAt=now;if(fpsSounds(p))playSound('click',{cooldown:.08})}
 };
 const shootFps=()=>{
  if(!isFps()||!gameIsRunning()||gameplayInputBlocked())return false;
  const player=playableActor(state.entities),cam=camera();
  // FPS weapon: the frame tick fires; a click shorter than one frame still registers.
  if(fpsArmed(player)){player._fpsPulse=true;return false;}
  if(player.combat)return combatAttack(player,{...combatAimContext(),entities:state.entities,mode:'3d',playing:gameIsRunning(),blocked:gameplayInputBlocked()}).ok;if(usesCombatRuntime(player)||!(player.weaponSystem||player.inventory?.equipment?.weapon||player.battlefield?.enabled)||player.adventure?.combatEnabled===false)return false;if(healthOf(player)<=0||(player._attackCooldown||0)>0)return false;
  if(!consumeBattlefieldShot(player))return false;
  player._attackCooldown=.23;noteAnimatorAction(player,'attack',.35);
  const damageable=o=>healthOf(o)>0&&!sameFaction(o,player)&&(isBattlefieldSoldier(o)||o.vehicleConfig?.driveable&&o.stats||o.assetId?.includes('character-')||o.ai?.enabled||o.simulationNode?.kind==='destructible'&&o.simulationNode.health>0);
  const hit=raycastScene3d(cam.eye,cam.forward,state.entities,{exclude:player,maxDistance:45,target:damageable}),best=hit&&damageable(hit.entity)?hit.entity:null;
  if(hit&&!best)emitFx('electric',hit.point,{mode:'3d',color:'#ffd899',count:10,lifetime:.2});
  if(best){const amount=25*progressionDamageScale(player),before=best.stats?.health??best.hp??100;if(best.simulationNode?.kind==='destructible')damageSimulationNode(best,amount,player,{mode:'3d'});else{best._battlefieldThreat=player.id;damage(best,amount);if(before>0&&(best.stats?.health??best.hp)<=0)awardExperience(player,40)}best.animation='hurt';emitFx('electric',heroCenter(best,'3d'),{mode:'3d',color:'#ffd899',count:12,lifetime:.25})}
  return !!best;
 };
 // Advanced FPS weapons (fps-weapons.js). The weapons carried live in the FPS
 // extension (fps-extension.js); p._fpsWeapon points at the one in hand for the HUD.
 const tickFpsWeapon=(p,dt,input)=>{
  const time=performance.now()/1000,blocked=gameplayInputBlocked(),loadout=fpsBeginFrame(p,time);if(!loadout)return;
  const sounds=fpsSounds(p);
  // 1–9 (or the same keys of an AZERTY keyboard) put another weapon in hand.
  if(!blocked&&loadout.slots.length>1){const slot=fpsSlotFromKeys(state.keyPresses);if(slot>=0&&fpsSwitchWeapon(p,slot,time)&&sounds)playSound('click',{cooldown:.08})}
  // Grenade: one press throws it where the player looks; it becomes an object of the scene.
  if(!blocked&&p.fpsGrenades&&p.fpsGrenades.enabled!==false&&state.keyPresses?.has(fpsGrenadeKey(p))&&gameIsRunning()){
   const cam=camera();state.nextId=Math.max(state.nextId,...state.entities.map(o=>o.id+1));
   const grenade=fpsThrowGrenade(p,{origin:cam.eye,direction:cam.forward,time,id:state.nextId});
   if(grenade){state.nextId++;state.entities.push(grenade);noteAnimatorAction(p,'attack',.3);if(sounds)playSound('click',{cooldown:.1})}
  }
  const w=p._fpsWeapon=loadout.slots[loadout.active].state,switching=time<loadout.switchUntil,wasReloading=w.reloading;
  const t=tickWeapon(w,dt,{time,aiming:fpsAiming&&!blocked&&!switching});
  view3d.pitch=clamp(view3d.pitch+t.recover[0]*Math.PI/180,-1.25,1.25);view3d.yaw-=t.recover[1]*Math.PI/180;p._fpsFov=t.fovScale;
  if(!blocked&&!switching&&(input.has('r')||state.keyPresses?.has('r')))startReload(w,time);
  const moving=['w','a','s','d','z','q','arrowup','arrowdown','arrowleft','arrowright'].some(k=>input.has(k)),airborne=!(p._grounded??true)&&Math.abs(p.velocityY3d||0)>.5;
  w.lastSpread=currentSpread(w,{moving,airborne});
  const trigger=(fpsFiring||p._fpsPulse||input.has('f'))&&!blocked&&!switching&&gameIsRunning();delete p._fpsPulse;
  // An empty weapon with nothing left in reserve clicks once per pull.
  if(sounds&&trigger&&!w.triggerWasDown&&w.ammo<=0&&w.reserve<=0&&!w.reloading)playSound('click',{cooldown:.12});
  // Up to 4 shots per frame so automatic cadence (RPM) holds at low frame rates.
  const fire=()=>{for(let burst=0;burst<4;burst++){
  const shot=fireWeapon(w,{time,trigger,moving,airborne});
  if(!shot)return;
  if(sounds)playSound('shot',{cooldown:.045,gain:w.def.pellets>1?1.25:w.def.damage>60?1.3:.8});
  noteAnimatorAction(p,'attack',.2);
  view3d.pitch=clamp(view3d.pitch-shot.kick.pitch*Math.PI/180,-1.25,1.25);view3d.yaw-=shot.kick.yaw*Math.PI/180;
  const cam=camera(),damageable=o=>healthOf(o)>0&&!sameFaction(o,p)&&(isBattlefieldSoldier(o)||o.vehicleConfig?.driveable&&o.stats||o.assetId?.includes('character-')||o.ai?.enabled||o.simulationNode?.kind==='destructible'&&o.simulationNode.health>0);
  for(const pellet of shot.pellets){
   const dir=V.norm(V.add(cam.forward,V.add(V.mul(cam.right,Math.tan(pellet.yaw*Math.PI/180)),V.mul(cam.up,Math.tan(-pellet.pitch*Math.PI/180)))));
   const hit=raycastScene3d(cam.eye,dir,state.entities,{exclude:p,maxDistance:w.def.range,target:damageable}),target=hit&&damageable(hit.entity)?hit.entity:null;
   if(hit&&!target){emitFx('electric',hit.point,{mode:'3d',color:'#ffd899',count:6,lifetime:.15});continue;}
   if(!target)continue;
   const zone=hitZoneOf(hit.point,objectBounds3d(target)),amount=weaponDamage(w.def,hit.distance,zone)*progressionDamageScale(p);
   const before=target.stats?.health??target.hp??100;
   if(target.simulationNode?.kind==='destructible')damageSimulationNode(target,amount,p,{mode:'3d'});else{target._battlefieldThreat=p.id;damage(target,amount);if(before>0&&(target.stats?.health??target.hp)<=0){awardExperience(p,zone==='head'?60:40);p._fpsKillfeed=[{name:target.name||'Cible',zone,at:time},...(p._fpsKillfeed||[])].slice(0,5);}}
   target.animation='hurt';p._fpsHitmarker={zone,at:time};
   emitFx('electric',hit.point,{mode:'3d',color:zone==='head'?'#ff5a4f':'#ffd899',count:zone==='head'?16:10,lifetime:.22});
  }}};
  fire();
  // A reload that starts this frame (R, or the last round of the magazine).
  if(sounds&&!wasReloading&&w.reloading)playSound('switch',{cooldown:.3});
 };
 const combatAimContext=()=>{const pose=camera();return {aim:{x:pose.eye[0]*64+pose.forward[0]*10000,y:pose.eye[2]*64+pose.forward[2]*10000,z:pose.eye[1]*64+pose.forward[1]*10000}}};
 const fireThirdPerson=()=>{
  const actor=playableActor(state.entities);
  if(actor?.combat){setCombatPointer(actor,true);return combatAttack(actor,{...combatAimContext(),entities:state.entities,mode:'3d',playing:gameIsRunning(),blocked:gameplayInputBlocked()}).ok;}
  // A short click must fire immediately, even if no rendering frame occurs
  // between pointerdown/pointerup; held fire still uses the frame cooldown.
  const player=playableActor(state.entities);
  if(!player||usesCombatRuntime(player)||!(player.weaponSystem||player.inventory?.equipment?.weapon)||isFps()||!gameIsRunning()||gameplayInputBlocked()||
     currentVehicle3d(state.entities)||player.adventure?.combatEnabled===false||
     healthOf(player)<=0||(player._attackCooldown||0)>0)return false;
  const weapon=player.inventory?.equipment?.weapon;
  const hit=attack3d(player,state.entities,{range:weapon?180:110,damageAmount:weapon?35:15});
  player._attackCooldown=.45;
  if(hit){player.animation='attack';emitFx('electric',heroCenter(hit,'3d'),{mode:'3d',color:'#ffd899',count:16,ring:true,lifetime:.3,scale:.7})}
  return true;
 };
 const releasePlayMouse=e=>{if(!e||e.button===0){fpsFiring=false;setCombatPointer(playableActor(state.entities),false)}if(!e||e.button===2)fpsAiming=false;};canvas.addEventListener('pointerup',releasePlayMouse);canvas.addEventListener('pointercancel',()=>releasePlayMouse());window.addEventListener('pointerup',releasePlayMouse);window.addEventListener('blur',()=>releasePlayMouse());
 const playerTarget=()=>{const vehicle=currentVehicle3d(state.entities),p=vehicle||playableActor(state.entities);return p?cameraTargetFor(objectBounds3d(p),cameraRigFor(p,!!vehicle)):null};

 vp.physicsSession=null;let physicsGeneration=0;let physicsAccumulator=0;let lastFollowScene=null;
 const stopRapier=()=>{physicsGeneration++;disposeRapierScene(vp.physicsSession);vp.physicsSession=null;physicsAccumulator=0;};
 const enterPlay=()=>{
  resetBattlefield(state.entities);fpsAiming=false;fpsFiring=false;
  view3d.drag=null;vp.boomDistance=null;cameraHandoffRemaining=0;lastCameraActor=null;lastCameraScene=null;resetDriving3d();vp.aircraftViewMode=null;vp.aircraftViewFor=null;vp.aircraftCameraKeyHeld=false;
  const p=playableActor(state.entities),pt=playerTarget(),rig=cameraRigFor(p);view3d.followPlayer=!!pt&&!activeSceneCamera(state.entities);if(pt){view3d.target=pt.slice();view3d.radius=rig.distance;view3d.yaw=Math.PI-(Number(p.rotation)||0)*Math.PI/180;view3d.pitch=rig.mode==='firstPerson'?0:rig.mode==='orbit'?.62:.18}
  if(companyController(state.entities)){view3d.followPlayer=false;view3d.target=[14,0,14];view3d.radius=32;view3d.pitch=.92;view3d.yaw=-.55;return}
  if(gameProject.physics3d==='builtin')return;
  const token=++physicsGeneration;
  loadRapier3d().then(api=>{
   if(!api||token!==physicsGeneration||!state.playing||workspace.mode!=='3d')return;
   try{vp.physicsSession=createRapierScene(api,state.entities);activateRapierQueries3d(vp.physicsSession);for(const error of vp.physicsSession.errors)console.warn('[WarLike] Collision Rapier : '+error)}
   catch(error){console.warn('[WarLike] Rapier unavailable, using built-in physics',error);vp.physicsSession=null}
  });
 };
 const syncPlayCamera=createEditorPlayCamera(view3d,{enter:enterPlay,leave(){
  releasePlayMouse();editorKeys.clear();
  try{if(document.pointerLockElement===canvas)document.exitPointerLock?.();resetDriving3d();discardGrabSession3d(grabSession)}finally{stopRapier()}
 }});
 document.addEventListener('warlike:change',()=>syncPlayCamera(state.playing&&workspace.mode==='3d'));


 const selectionRect=vp.selectionRect=document.createElement('div');selectionRect.className='scene-selection-rectangle';selectionRect.hidden=true;host.append(selectionRect);const editorKeys=vp.editorKeys=new Set();
 // RTS keys during Play (not in FPS): Ctrl+1..9 assign a control group, Shift+1..9 add,
 // 1..9 recall (double tap centres the camera), Alt+F cycles the formation, Alt+A arms
 // attack-move for the next right-click (Ctrl+right-click also attack-moves).
 const rtsGroups=createControlGroups();
 document.addEventListener('keydown',e=>{
  if(!state.playing||!view3d.enabled||isFps()||isTypingTarget(e.target)||!state.entities.some(isRtsUnit))return;
  const digit=/^Digit([0-9])$/.exec(e.code)?.[1];
  if(digit){
   if(e.ctrlKey||e.metaKey){const ids=state.selected.filter(id=>isRtsUnit(state.entities.find(o=>o.id===id)));if(ids.length){assignGroup(rtsGroups,digit,ids);e.preventDefault();}return;}
   if(e.shiftKey){assignGroup(rtsGroups,digit,state.selected.filter(id=>isRtsUnit(state.entities.find(o=>o.id===id))),{add:true});e.preventDefault();return;}
   if(e.altKey)return;
   const {ids,focus}=recallGroup(rtsGroups,digit,state.entities,performance.now()/1000,o=>healthOf(o)>0);
   if(ids.length){state.selected=ids;notify();e.preventDefault();
    if(focus){const members=state.entities.filter(o=>ids.includes(o.id)).map(o=>objectBounds3d(o));view3d.target=[members.reduce((a,b)=>a+b.x,0)/members.length,0,members.reduce((a,b)=>a+b.z,0)/members.length];}}
   return;
  }
  if(e.altKey&&e.code==='KeyF'){const i=FORMATIONS.indexOf(view3d.rtsFormation);view3d.rtsFormation=FORMATIONS[(i+1)%FORMATIONS.length];buttons.status.hidden=false;buttons.status.textContent='Formation : '+{box:'carré',line:'ligne',column:'colonne',wedge:'coin'}[view3d.rtsFormation];e.preventDefault();return;}
  if(e.altKey&&e.code==='KeyA'){view3d.rtsAttackArmed=true;buttons.status.hidden=false;buttons.status.textContent='Attaque-déplacement : clic droit sur le sol';e.preventDefault();}
 });
 canvas.addEventListener('contextmenu',e=>e.preventDefault());
 // Play input (runtime): squads, RTS orders, weapons and free look.
 canvas.addEventListener('pointerdown',e=>{
  if(!view3d.enabled||!state.playing)return;
  const p=vp.rectPoint(e),cam=camera();
  {
   if(!gameIsRunning()||gameplayInputBlocked())return;
   if(companyController(state.entities)&&!isLanGuest()){
    const picked=vp.pick(p,cam);e.preventDefault();
    if(e.button===0){
     if(picked?.companyUnit&&picked.team===1){state.selected=selectCompanySquad(state.entities,picked.companyUnit.squadId,{selected:state.selected,add:e.shiftKey||e.ctrlKey});notify()}
     view3d.drag={nav:'company-marquee',x:p.x,y:p.y,pointer:e.pointerId,baseSelection:[...state.selected],add:e.shiftKey||e.ctrlKey,moved:false};canvas.setPointerCapture(e.pointerId);
    }else if(e.button===2){
     if(picked&&(picked.companyUnit||picked.companyBase)&&picked.team===2)commandCompany(state.entities,state.selected,'attack',picked.id);
     else {const hit=groundHit3d(p.x,p.y,cam,p.w,p.h);if(hit)commandCompany(state.entities,state.selected,'move',{x:hit[0]*64,y:hit[2]*64})}
    }else if(e.button===1){view3d.drag={nav:'company-pan',x:p.x,y:p.y,target:[...view3d.target],pointer:e.pointerId,moved:false};canvas.setPointerCapture(e.pointerId)}
    return;
   }
   if(!isFps()&&!isLanGuest()&&rtsPlacing()){
    e.preventDefault();
    if(e.button===0){const hit=groundHit3d(p.x,p.y,cam,p.w,p.h);if(hit&&rtsConfirmPlacement(state.entities,{x:hit[0]*64,y:hit[2]*64},{mode:'3d',globals:sequenceRuntime.globals,ctx:rtsAllocate}).ok)notify()}
    else if(e.button===2)rtsCancelPlacement();
    return;
   }
   if(vp.rtsCam&&e.button===1){view3d.drag={nav:'company-pan',x:p.x,y:p.y,target:[...view3d.target],pointer:e.pointerId,moved:false};canvas.setPointerCapture(e.pointerId);e.preventDefault();return}
   if(!isFps()&&e.button===0&&!isLanGuest()){const unit=vp.pick(p,cam);if(unit&&isRtsSelectable(unit)){state.selected=e.shiftKey||e.ctrlKey||e.metaKey?(state.selected.includes(unit.id)?state.selected.filter(id=>id!==unit.id):[...state.selected,unit.id]):[unit.id];e.preventDefault();notify();return}}
   if(!isFps()&&e.button===2&&!isLanGuest()){const target=vp.pick(p,cam),own=rtsOrderableIds(state.entities,state.selected);
    // Right click on a building site of my team: the selected builders go and build it.
    if(target&&isRtsSite(target)&&state.entities.filter(o=>own.includes(o.id)).filter(o=>rtsAssignBuilder(o,target)).length){e.preventDefault();return}
    if(target&&(target.ai?.enabled||target.tags?.includes('enemy'))&&orderRtsGroup(state.entities,own,'attack',target.id)){e.preventDefault();return}const hit=groundHit3d(p.x,p.y,cam,p.w,p.h);if(hit&&orderRtsMove(state.entities,own,{x:hit[0]*64,y:hit[2]*64},{type:e.ctrlKey||e.metaKey||view3d.rtsAttackArmed?'attackMove':'move',queue:e.shiftKey,formation:view3d.rtsFormation||null})){view3d.rtsAttackArmed=false;e.preventDefault();return}}
   // Free look starts on pointer movement, without holding a button.
   // The first aim/fire click may capture the cursor for continuous rotation
   // at screen edges. Pointer Lock can be denied; never block gameplay for it.
   if((e.button===0||e.button===2)&&shouldMouseLook()){
    // Re-enter the game after a HUD click: key events must leave the button.
    if(!canvas.hasAttribute('tabindex'))canvas.tabIndex=0;
    canvas.focus({preventScroll:true});
    if(document.pointerLockElement!==canvas&&typeof canvas.requestPointerLock==='function'){
     try{const pending=canvas.requestPointerLock();pending?.catch?.(()=>{});}catch{/* Browser denied capture; keep free-look. */}
    }
   }
   if(isFps()){if(e.button===0){e.preventDefault();fpsFiring=true;shootFps()}else if(e.button===2){e.preventDefault();fpsAiming=true}return}
   if(e.button===0){e.preventDefault();fpsFiring=true;fireThirdPerson();return}if(e.button===2){e.preventDefault();fpsAiming=true;return}
   return;
  }
 });
 // Free mouse look in Play: no click or pointer lock required, including TPS rigs.
 const shouldMouseLook=()=>state.playing&&workspace.mode==='3d'&&view3d.enabled&&gameIsRunning()&&!gameplayInputBlocked()&&!companyController(state.entities)&&!!(currentVehicle3d(state.entities)||playableActor(state.entities));
 const applyMouseLook=e=>{
  if(!shouldMouseLook()||e.pointerType==='touch')return;
  const activeVehicle=currentVehicle3d(state.entities);
  const rig=cameraRigFor(activeVehicle||playableActor(state.entities),!!activeVehicle);
  const sensitivity=(Number.isFinite(rig.sensitivity)?rig.sensitivity:.003)*(fpsAiming?.65:1);
  const dx=Number.isFinite(e.movementX)?e.movementX:0,dy=Number.isFinite(e.movementY)?e.movementY:0;
  view3d.yaw-=dx*sensitivity;view3d.pitch=clamp(view3d.pitch+dy*sensitivity,-1.25,1.25);
 };
 document.addEventListener('mousemove',e=>{if(document.pointerLockElement===canvas)applyMouseLook(e)});
 canvas.addEventListener('pointermove',e=>{if(document.pointerLockElement!==canvas)applyMouseLook(e)});
 canvas.addEventListener('pointermove',e=>{
  if(!view3d.enabled||!state.playing)return;const p=vp.rectPoint(e),cam=camera();
  {
   Object.assign(rtsPointer,{x:p.x,y:p.y,inside:true});
   if(!gameIsRunning()||gameplayInputBlocked())return;const d=view3d.drag;
   if(rtsPlacing()){const hit=groundHit3d(p.x,p.y,cam,p.w,p.h);if(hit)rtsHoverPlacement(state.entities,{x:hit[0]*64,y:hit[2]*64},'3d')}
   if(vp.rtsCam&&d?.nav==='company-pan'&&d.pointer===e.pointerId){const dx=p.x-d.x,dy=p.y-d.y,amount=view3d.radius/Math.max(180,p.h)*1.9,next=V.add(d.target,V.add(V.mul(cam.right,-dx*amount),V.mul(cam.up,dy*amount)));view3d.target=centerRtsCamera3d(view3d.target,{x:next[0]*64,y:next[2]*64},rtsBounds());return}
   if(companyController(state.entities)&&d?.pointer===e.pointerId){
    const dx=p.x-d.x,dy=p.y-d.y;d.moved ||= Math.hypot(dx,dy)>5;
    if(d.nav==='company-pan'){const amount=view3d.radius/Math.max(180,p.h)*1.9;view3d.target=V.add(d.target,V.add(V.mul(cam.right,-dx*amount),V.mul(cam.up,dy*amount)));view3d.target[1]=0}
    else if(d.nav==='company-marquee'&&d.moved){
     const left=Math.min(d.x,p.x),top=Math.min(d.y,p.y),right=Math.max(d.x,p.x),bottom=Math.max(d.y,p.y),scale=Number.parseFloat(getComputedStyle(document.body).zoom)||1;
     Object.assign(selectionRect.style,{left:left/scale+'px',top:top/scale+'px',width:(right-left)/scale+'px',height:(bottom-top)/scale+'px'});selectionRect.hidden=false;
     let ids=d.add?[...d.baseSelection]:[];for(const unit of state.entities.filter(o=>o.companyUnit&&o.team===1&&healthOf(o)>0)){const b=objectBounds3d(unit),at=project3d([b.x,b.y,b.z],cam,p.w,p.h);if(at&&at.x>=left&&at.x<=right&&at.y>=top&&at.y<=bottom)ids=selectCompanySquad(state.entities,unit.companyUnit.squadId,{selected:ids,add:true})}state.selected=ids;
    }return;
   }// No click-drag camera rotation in Play.
   return;
  }
 });
 const stop=e=>{const d=view3d.drag;if(!d||d.pointer!==e.pointerId)return;
  if(d.moved&&d.selected&&d.button===0)record('Déplacer en vue 3D');
  view3d.drag=null;editorKeys.clear();selectionRect.hidden=true;notify();
 };
 canvas.addEventListener('pointerup',stop);canvas.addEventListener('pointercancel',stop);canvas.addEventListener('lostpointercapture',stop);
 canvas.addEventListener('pointerleave',()=>{rtsPointer.inside=false});
 canvas.addEventListener('wheel',e=>{if(!view3d.enabled||e.defaultPrevented)return;e.preventDefault();if(state.playing&&(isFps()||!gameIsRunning())){fpsWheel(e);return}if(state.playing&&vp.rtsCam){view3d.radius=zoomRtsCamera3d(view3d.radius,Math.exp(e.deltaY*.001));return}view3d.radius=clamp(view3d.radius*Math.exp(e.deltaY*.001),state.playing?(companyController(state.entities)?12:1.2):3,state.playing?(companyController(state.entities)?70:16):EDITOR_MAX_RADIUS_3D)},{passive:false});

 // Third-person yaw looks along -Z at 0, like a vehicle at rotation 0: yaw = -rotation.
document.addEventListener('warlike:align-play-camera',event=>{const r=Number(event.detail?.rotation);if(Number.isFinite(r))view3d.yaw=-r*Math.PI/180});
document.addEventListener('warlike:company-focus',event=>{if(!state.playing||!companyController(state.entities)||![event.detail?.x,event.detail?.y].every(Number.isFinite))return;view3d.target=[event.detail.x/64,0,event.detail.y/64]});
 // Frame tick: game flow, cameras and Play state. Returns null when nothing is drawn.
 function tickFrame3d(now){
  // A lost WebGL context cannot draw: wait for the page to be reloaded.
  if(view3d.contextLost)return null;
  // Editor at rest: a few images per second are enough (never in Play nor in a built game).
  if(editorPacing.enabled&&!state.playing&&!globalThis.__WARLIKE_BUILD__&&!document.hidden&&!editorPacer.shouldRender(now,{view:'3d',focused:document.hasFocus?.()!==false,animating:!!view3d.drag||editorKeys.size>0||hasAnimationEditorPreviews()||!!view3d.assetPlacementPreview||state.entities.some(o=>o.animationPreview||o.animatorPreview||o.fxEmitter?.preview||o.particleSystem?.preview||o.animationRig?.playOnStart||o.videoPlayer)}))return null;
  const frameMs=now-vp.previousTime;
  const dt=Math.min(.1,Math.max(0,(now-vp.previousTime)/1000));vp.previousTime=now;
  if(document.hidden||globalThis.__WARLIKE_EDITOR_SUSPENDED__)return null;
  // Dynamic resolution: only while a 3D game is running.
  if(state.playing&&workspace.mode==='3d'&&view3d.dynamicResolution!==false&&gameIsRunning()){view3d.renderScale=vp.dynamicResolution.update(frameMs,now)}else if(view3d.renderScale!==1){vp.dynamicResolution.reset();view3d.renderScale=1}const finishProfile=workspace.mode==='3d'?runtimeProfiler.frame(now,{mode:'3d',phase:state.playing?gameSession.phase:'editor',entities:state.entities.length}):()=>{};vp.cameraFrame=gameIsRunning()?dt:0;
  if(!state.playing&&view3d.enabled&&view3d.drag?.nav==='look'&&editorKeys.size){
   const right=Number(editorKeys.has('KeyD'))-Number(editorKeys.has('KeyA')),forward=Number(editorKeys.has('KeyW'))-Number(editorKeys.has('KeyS')),up=Number(editorKeys.has('KeyE'))-Number(editorKeys.has('KeyQ')),length=Math.hypot(right,forward,up);
   if(length){const cam=camera(),speed=clamp(view3d.radius*.7,2.5,40)*(editorKeys.has('ShiftLeft')||editorKeys.has('ShiftRight')?3:1)*dt/length,delta=V.add(V.add(V.mul(cam.right,right*speed),V.mul(cam.forward,forward*speed)),[0,up*speed,0]);view3d.target=V.add(view3d.target,delta);view3d.drag.eye=V.add(view3d.drag.eye,delta);view3d.drag.target=view3d.target.slice();if(!view3d.drag.moved){view3d.drag.moved=true;document.dispatchEvent(new Event('warlike:scene-navigation'))}}
  }
  const company=state.playing&&workspace.mode==='3d'?companyController(state.entities):null;if(company&&!gameplayInputBlocked()){view3d.target=moveCompanyCamera(view3d.target,view3d.yaw,gameplayKeys(state.keys),dt,company.company.bounds)}
  // A Sky carries the hour of its scene (it runs with the game logic); without one, the clock of the view.
  if(workspace.mode==='3d'&&!state.playing)syncSkyClock(state.entities,lighting,false);
  updateLighting(dt,state.playing&&workspace.mode==='3d'&&!skyOwner(state.entities));
  syncPlayCamera(state.playing&&workspace.mode==='3d');
  vp.rtsCam=state.playing&&workspace.mode==='3d'&&!company&&!isFps()&&!playableActor(state.entities)&&!currentVehicle3d(state.entities)&&!activeSceneCamera(state.entities)?rtsCameraSettings(state.entities):null;
  view3d.rtsCamera=!!vp.rtsCam;
  if(vp.rtsCam){
   // Start of a game: on the player's headquarters and at the asked distance, once.
   if(rtsCameraStarted!==sequenceRuntime.globals){rtsCameraStarted=sequenceRuntime.globals;const start=vp.rtsCam.startOnBase?rtsStartPoint(state.entities,rtsPlayerTeamOf(state.entities),rtsTeamOf):null;if(start)view3d.target=centerRtsCamera3d([0,0,0],start);if(vp.rtsCam.distance>0)view3d.radius=clamp(vp.rtsCam.distance,rtsDistanceRange3d[0],rtsDistanceRange3d[1])}
   if(gameIsRunning()&&!gameplayInputBlocked()&&view3d.drag?.nav!=='company-pan')view3d.target=stepRtsCamera3d(view3d.target,view3d.yaw,rtsPanDirection(gameplayKeys(state.keys),rtsPointer,{width:canvas.clientWidth,height:canvas.clientHeight},vp.rtsCam),dt,rtsBounds(),{speed:vp.rtsCam.speed,distance:view3d.radius});
  }else if(!state.playing){rtsCameraStarted=null;rtsPointer.inside=false;if(rtsPlacing())rtsCancelPlacement()}
  if(state.playing&&workspace.mode==='3d'&&!isLanGuest()){runRuntimeFrame(dt,{update(dt){update3dPlay(dt);const defeated=update3dGameFlow(dt,{mode:'3d',yaw:view3d.yaw,playing:true,entities:state.entities,keys:gameplayKeys(state.keys),pressedKeys:gameplayInputBlocked()?new Set():state.keyPresses,player:playableActor(state.entities),allocateId(){state.nextId=Math.max(state.nextId,...state.entities.map(o=>o.id+1));return state.nextId++},onSceneChange(change){state.nextId=Math.max(0,...state.entities.map(o=>o.id))+1;state.selected=change?.kind==='restore'?state.selected.filter(id=>state.entities.some(o=>o.id===id)):[];notify()}});if(defeated)releasePlayMouse();}});}
  // A scene loaded during Play may or may not have its own Camera: decide again
  // whether the legacy follow rig drives the view (it was only decided at enterPlay).
  if(state.playing&&workspace.mode==='3d'&&lastFollowScene!==gameSession.currentSceneId){
   if(lastFollowScene!==null){const p=playableActor(state.entities);view3d.followPlayer=!!playerTarget()&&!activeSceneCamera(state.entities);if(view3d.followPlayer&&p)view3d.yaw=Math.PI-(Number(p.rotation)||0)*Math.PI/180}
   lastFollowScene=gameSession.currentSceneId;
  }
  if(!state.playing)lastFollowScene=null;
  if(state.playing&&gameIsRunning()&&view3d.followPlayer){
   const vehicle=currentVehicle3d(state.entities);
   const actor=vehicle||playableActor(state.entities),pt=playerTarget();
   if(pt){
    const sceneChanged=lastCameraScene!==null&&gameSession.currentSceneId!==lastCameraScene;
    const handoff=!!lastCameraActor&&actor!==lastCameraActor&&!sceneChanged;
    if(handoff)cameraHandoffRemaining=.65;
    if(sceneChanged)cameraHandoffRemaining=0;
    const far= Math.hypot(...V.sub(pt,view3d.target))>12;
    const snap=sceneChanged||(!handoff&&far);
    const rig=cameraRigFor(actor,!!vehicle);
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
   const desired=sceneCameraView(selectedCamera,state.entities,{yaw:view3d.yaw,pitch:view3d.pitch});
   transitionPose=cameraTransition.update(selectedCamera,desired,dt,{previous:vp.drawnPose});
   // Timeline shake track: a bounded wobble of the eye, skipped when the player asks for reduced motion
   // and while the game is paused. Without a Scene Camera it is applied to the default camera, in camera().
   frameShake=cinematic.shake>0&&gameIsRunning()&&!(typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion:reduce)').matches)?{amplitude:cinematic.shake,seconds:performance.now()/1000}:null;
   if(transitionPose&&frameShake)transitionPose=shakeCameraPose3d(transitionPose,frameShake.amplitude,frameShake.seconds);
  }else{cameraTransition.reset();transitionPose=null;frameShake=null;vp.drawnPose=null}
  if(!view3d.enabled){vp.updateGizmos();finishProfile();return null}
  return {now,dt,finishProfile};
 }
}
