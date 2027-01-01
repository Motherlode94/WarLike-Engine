import {captureHierarchyPhysics2d,propagateHierarchyPhysics2d} from './local-transform-editor.js';
// WarLike 2D Play loop: scripts, physics 2D, Blueprints, cameras. Game behaviour (moving the
// player, shooting, health, enemies…) belongs to scripts: there is no built-in character here.
// Play simulation is independent from the canvas currently displayed (2D or 3D).
import {bindPointerState} from './pointer-state.js';
import {gameCamera2d,scenePlayView} from './play-view.js';
import {profileScope} from './runtime-profiler.js';
import {runRuntimeFrame} from './runtime-session.js';
import {isLanGuest} from './lan-state.js';
import {gameplayInputBlocked,gameplayKeys} from './gameplay-input.js';
import {stepPhysics2d} from './physics-2d.js';
import {transportMovedPlatforms2d,rememberPlatforms2d} from './platform-transport.js';
import {updateNavMeshAgents} from './nav-mesh-agent.js';
import {resetWarAI,updateWarAI} from './warai-runtime.js';
import {loadRapier2d,createRapierScene2d,disposeRapierScene2d,synchronizeRapierScene2d,stepRapierScene2d,activateRapierQueries2d} from './rapier-physics-2d.js';
import {gameProject,implicitPlayerBehaviors} from './game-project.js';
import {faceMovement2d} from './character-facing.js';
import {gameIsRunning,gameSession} from './game-session.js';
import {findPlayerActor} from './player-actor.js';
import {tickEngineDiagnostics} from './engine-diagnostics.js';
import {updateEngineDiagnosticsPanel} from '../runtime/ui/engine-diagnostics-panel.js';
import {updateSequences,drawSequenceMessages} from './logic-sequences.js';
import {followCamera2d} from './play-camera.js';
import {bindStrategyInput,updateStrategyCamera2d} from './strategy-camera.js';
import {mapBounds2d} from './gaia-2d-look.js';
import {activeSceneCamera2d,cameraView2d,cameraLayout2d,setCameraOutput2d,clearCameraOutput2d} from './scene-camera-2d.js';
import {workspace} from './workspaces.js';
import {state,notify} from './state.js';

/** Camera follow without a Camera 2D object: on by default in Play (C toggles it in the editor). */
export const motion={cameraFollow:true,cameraInitialized:false,lastCameraId:null,cameraFraming:null};
const playerEntity=()=>findPlayerActor(state.entities,{mode:'2d'});
export function resetGame(){motion.cameraInitialized=false;motion.lastCameraId=null;motion.cameraFraming=null;resetWarAI();stopPhysics2d()}

// The strategy camera stays over the tilemaps (their drawn rectangles), or is free when there is none.
function strategyBounds2d(entities){let b=null;for(const t of entities){if(!t?.tilemap2d||t.enabled===false)continue;const m=mapBounds2d(t.tilemap2d),x=Number(t.x)||0,y=Number(t.y)||0;b=b?{minX:Math.min(b.minX,x),maxX:Math.max(b.maxX,x+m.w),minY:Math.min(b.minY,y),maxY:Math.max(b.maxY,y+m.h)}:{minX:x,maxX:x+m.w,minY:y,maxY:y+m.h}}return b}
/** The 2D camera: a Camera 2D object when the scene has one, else it follows the « Player » object. */
export function followPlayer(player,canvas,dt){
 if(!canvas)return;
 const cam=activeSceneCamera2d(state.entities);
 if(cam){
  // Device pixel ratio matches the renderer (capped at 2) for Pixel Perfect.
  const viewport={width:canvas.clientWidth,height:canvas.clientHeight,pixelRatio:Math.min(2,globalThis.devicePixelRatio||1)};
  const layout=cameraLayout2d(cam,viewport);setCameraOutput2d(cam,layout);
  if(cam.camera2d?.mode==='strategy'&&state.playing)updateStrategyCamera2d(cam,{keys:gameplayInputBlocked()?new Set():state.keys,dt,bounds:strategyBounds2d(state.entities),zoom:layout?.zoom||1});
  // In the Scene view during Play the game camera keeps moving, hidden; the editor camera is drawn.
  const gameCamera=gameCamera2d();
  // The follow framing state (dead zone, look-ahead) lives in motion, never on the camera that the project saves.
  const target=cameraView2d(cam,state.entities,viewport,dt,{snap:!motion.cameraInitialized||motion.lastCameraId!==cam.id,previous:{...gameCamera,framing:motion.cameraFraming}});
  if(target){const {framing,...view}=target;motion.cameraFraming=framing||null;Object.assign(gameCamera,view)}
  motion.lastCameraId=cam.id;motion.cameraInitialized=true;
  return;
 }
 motion.lastCameraId=null;clearCameraOutput2d();
 if(!implicitPlayerBehaviors()||!motion.cameraFollow||!player)return;
 const gameCamera=gameCamera2d();Object.assign(gameCamera,followCamera2d(gameCamera,player,{width:canvas.clientWidth,height:canvas.clientHeight},dt,{snap:!motion.cameraInitialized}));motion.cameraInitialized=true;
}

function gameSequenceContext(){return {mode:'2d',playing:state.playing,entities:state.entities,keys:gameplayKeys(state.keys),pressedKeys:gameplayInputBlocked()?new Set():state.keyPresses,player:playerEntity(),allocateId(){state.nextId=Math.max(state.nextId,...state.entities.map(o=>o.id+1));return state.nextId++},onSceneChange(change){state.nextId=Math.max(0,...state.entities.map(o=>o.id))+1;if(change.camera)Object.assign(state.camera,change.camera);
 // The objects were all replaced: the editor's windows show the new scene. A selection made in another scene
 // would point at strangers; a loaded save keeps the selected objects it still has.
 state.selected=change.kind!=='scene'?state.selected.filter(id=>state.entities.some(o=>o.id===id)):[];notify()}}}

export function updateGame(dt){return runRuntimeFrame(dt,{update:updateGameSystems})}
function updateGameSystems(dt){
 const canvas=globalThis.document?.getElementById('canvas');
 if(isLanGuest()){followPlayer(playerEntity(),canvas,dt);return}
 if(!state.playing)return;
 if(!gameIsRunning()||gameSession.pending){updateSequences(dt,gameSequenceContext());return}
 tickEngineDiagnostics(dt);updateEngineDiagnosticsPanel(state);
 if(gameplayInputBlocked())state.keyPresses?.clear();
 const hierarchyBefore=captureHierarchyPhysics2d(state.entities);
 profileScope('physics2d',()=>stepPhysics2dFrame(dt));
 propagateHierarchyPhysics2d(state.entities,hierarchyBefore);
 followPlayer(playerEntity(),canvas,dt);
 updateSequences(dt,gameSequenceContext());
}

// ---- 2D physics: Rapier 2D (project setting) or the built-in solver -------------------------------
/** The Rapier 2D world of the current Play: null until loaded, rebuilt when the scene changes shape. */
export const physics2d={scene:null,api:null,loading:false,accumulator:0,error:null};
const rapier2dWanted=()=>gameProject.physics2d==='rapier';
export function rapierScene2d(){return physics2d.scene}
function stepPhysics2dFrame(dt){
 // Nav Mesh Agents walk their paths (set by SetDestination in the scripts' Update).
 profileScope('warai',()=>updateWarAI(state.entities,dt,'2d'));
 updateNavMeshAgents(state.entities,dt,'2d');
 // PHY.02: platforms moved by scripts or animations carry what rests on them, whatever the solver.
 transportMovedPlatforms2d(state.entities);
 try{stepPhysics2dSolver(dt)}finally{rememberPlatforms2d(state.entities)}
}
function stepPhysics2dSolver(dt){
 if(!rapier2dWanted()){if(physics2d.scene)stopPhysics2d();stepPhysics2d(state.entities,dt);return}
 if(!physics2d.api){
  // The WASM loads once per page (a few ms); bodies wait for it rather than using another solver.
  if(!physics2d.loading){physics2d.loading=true;loadRapier2d().then(api=>{physics2d.loading=false;physics2d.api=api;if(!api){physics2d.error='Rapier 2D indisponible';console.warn('[WarLike] Rapier 2D indisponible, physique 2D interne utilisée')}})}
  if(physics2d.error)stepPhysics2d(state.entities,dt);
  return;
 }
 if(!physics2d.scene||!synchronizeRapierScene2d(physics2d.scene,state.entities)){
  disposeRapierScene2d(physics2d.scene);
  physics2d.scene=createRapierScene2d(physics2d.api,state.entities);activateRapierQueries2d(physics2d.scene);physics2d.accumulator=0;
  for(const error of physics2d.scene.errors)console.warn('[WarLike] Physique 2D : '+error);
 }
 const fixed=1/60;physics2d.accumulator=Math.min(.25,physics2d.accumulator+dt);let steps=0;
 while(physics2d.accumulator>=fixed&&steps++<6){stepRapierScene2d(physics2d.scene,state.entities,fixed);physics2d.accumulator-=fixed}
}
/** Play stopped or the scene was replaced: the world goes; the next frame builds a new one. */
export function stopPhysics2d(){disposeRapierScene2d(physics2d.scene);physics2d.scene=null;physics2d.accumulator=0}

/** Play overlay of the 2D canvas: Blueprint messages. */
export function drawGame(ctx,width,height){if(!state.playing)return;drawSequenceMessages(ctx,width,height)}

let simulationStarted=false;
export function startGameSimulation(){
 if(simulationStarted)return;
 simulationStarted=true;
 let previous=performance.now();
 function frame(now){
  requestAnimationFrame(frame);
  const delta=Math.min(.05,Math.max(0,(now-previous)/1000));previous=now;
  if(!state.playing&&physics2d.scene)stopPhysics2d();
  if(state.playing&&workspace.mode==='2d'){
   const positions=implicitPlayerBehaviors()?new Map(state.entities.map(o=>[o,{x:o.x,y:o.y}])):null;updateGame(delta);
   // Characters face where they move, whatever moved them (script, physics, Blueprint).
   if(positions)for(const o of state.entities){const before=positions.get(o);if(before&&(o.type==='character'||o.type==='player'))faceMovement2d(o,o.x-before.x,o.y-before.y)}
  }
 }
 requestAnimationFrame(frame);
}
/** Mouse position in the world, for scripts (Input.mousePosition). */
export const pointer={x:0,y:0,down:false};
export function bindGameInput(canvas){
 bindPointerState(canvas);bindStrategyInput(canvas);
 // 3D: the WebGL canvas lies over the 2D one and receives the mouse — scripts read it there too (Input.mousePosition,
 // GetMouseButton, Camera.ScreenPointToRay(Input.mousePosition) in a 3D game).
 const canvas3d=typeof document!=='undefined'?document.getElementById('canvas3d'):null;if(canvas3d&&canvas3d!==canvas)bindPointerState(canvas3d);
 canvas.addEventListener('pointermove',e=>{const rect=canvas.getBoundingClientRect(),c=state.camera;pointer.x=((e.clientX-rect.left)*canvas.clientWidth/rect.width-c.x)/c.zoom;pointer.y=((e.clientY-rect.top)*canvas.clientHeight/rect.height-c.y)/c.zoom});
 canvas.addEventListener('pointerdown',e=>{if(state.playing&&!scenePlayView()&&e.button===0)pointer.down=true});
 const release=()=>{pointer.down=false};globalThis.addEventListener?.('pointerup',release);globalThis.addEventListener?.('blur',release);
}
