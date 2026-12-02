// WarLike 2D Play loop: scripts, physics 2D, Blueprints, cameras. Game behaviour (moving the
// player, shooting, health, enemies…) belongs to scripts: there is no built-in character here.
// Play simulation is independent from the canvas currently displayed (2D or 3D).
import {profileScope} from './runtime-profiler.js';
import {runRuntimeFrame} from './runtime-session.js';
import {isLanGuest} from './lan-state.js';
import {gameplayInputBlocked,gameplayKeys} from './gameplay-input.js';
import {stepPhysics2d} from './physics-2d.js';
import {faceMovement2d} from './character-facing.js';
import {gameIsRunning,gameSession} from './game-session.js';
import {findPlayerActor} from './player-actor.js';
import {tickEngineDiagnostics} from './engine-diagnostics.js';
import {updateEngineDiagnosticsPanel} from '../runtime/ui/engine-diagnostics-panel.js';
import {updateSequences,drawSequenceMessages} from './logic-sequences.js';
import {followCamera2d} from './play-camera.js';
import {activeSceneCamera2d,cameraView2d,cameraLayout2d,setCameraOutput2d,clearCameraOutput2d} from './scene-camera-2d.js';
import {workspace} from './workspaces.js';
import {state,notify} from './state.js';

/** Camera follow without a Camera 2D object: on by default in Play (C toggles it in the editor). */
export const motion={cameraFollow:true,cameraInitialized:false,lastCameraId:null};
const playerEntity=()=>findPlayerActor(state.entities,{mode:'2d'});
export function resetGame(){motion.cameraInitialized=false;motion.lastCameraId=null}

/** The 2D camera: a Camera 2D object when the scene has one, else it follows the « Player » object. */
export function followPlayer(player,canvas,dt){
 if(!canvas)return;
 const cam=activeSceneCamera2d(state.entities);
 if(cam){
  // Device pixel ratio matches the renderer (capped at 2) for Pixel Perfect.
  const viewport={width:canvas.clientWidth,height:canvas.clientHeight,pixelRatio:Math.min(2,globalThis.devicePixelRatio||1)};
  setCameraOutput2d(cam,cameraLayout2d(cam,viewport));
  const target=cameraView2d(cam,state.entities,viewport,dt,{snap:!motion.cameraInitialized||motion.lastCameraId!==cam.id,previous:state.camera});
  if(target)Object.assign(state.camera,target);
  motion.lastCameraId=cam.id;motion.cameraInitialized=true;
  return;
 }
 motion.lastCameraId=null;clearCameraOutput2d();
 if(!motion.cameraFollow||!player)return;
 Object.assign(state.camera,followCamera2d(state.camera,player,{width:canvas.clientWidth,height:canvas.clientHeight},dt,{snap:!motion.cameraInitialized}));motion.cameraInitialized=true;
}

function gameSequenceContext(){return {mode:'2d',playing:state.playing,entities:state.entities,keys:gameplayKeys(state.keys),pressedKeys:gameplayInputBlocked()?new Set():state.keyPresses,player:playerEntity(),allocateId(){state.nextId=Math.max(state.nextId,...state.entities.map(o=>o.id+1));return state.nextId++},onSceneChange(change){state.nextId=Math.max(0,...state.entities.map(o=>o.id))+1;if(change.camera)Object.assign(state.camera,change.camera);
 // The objects were all replaced: the editor's windows show the new scene. A selection made in another scene
 // would point at strangers; a loaded save keeps the selected objects it still has.
 state.selected=change.kind==='restore'?state.selected.filter(id=>state.entities.some(o=>o.id===id)):[];notify()}}}

export function updateGame(dt){return runRuntimeFrame(dt,{update:updateGameSystems})}
function updateGameSystems(dt){
 const canvas=globalThis.document?.getElementById('canvas');
 if(isLanGuest()){followPlayer(playerEntity(),canvas,dt);return}
 if(!state.playing)return;
 if(!gameIsRunning()||gameSession.pending){updateSequences(dt,gameSequenceContext());return}
 tickEngineDiagnostics(dt);updateEngineDiagnosticsPanel(state);
 if(gameplayInputBlocked())state.keyPresses?.clear();
 profileScope('physics2d',()=>stepPhysics2d(state.entities,dt));
 followPlayer(playerEntity(),canvas,dt);
 updateSequences(dt,gameSequenceContext());
}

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
  if(state.playing&&workspace.mode==='2d'){
   const positions=new Map(state.entities.map(o=>[o,{x:o.x,y:o.y}]));updateGame(delta);
   // Characters face where they move, whatever moved them (script, physics, Blueprint).
   for(const o of state.entities){const before=positions.get(o);if(before&&(o.type==='character'||o.type==='player'))faceMovement2d(o,o.x-before.x,o.y-before.y)}
  }
 }
 requestAnimationFrame(frame);
}
/** Mouse position in the world, for scripts (Input.mousePosition). */
export const pointer={x:0,y:0,down:false};
export function bindGameInput(canvas){
 canvas.addEventListener('pointermove',e=>{const rect=canvas.getBoundingClientRect(),c=state.camera;pointer.x=((e.clientX-rect.left)*canvas.clientWidth/rect.width-c.x)/c.zoom;pointer.y=((e.clientY-rect.top)*canvas.clientHeight/rect.height-c.y)/c.zoom});
 canvas.addEventListener('pointerdown',e=>{if(state.playing&&e.button===0)pointer.down=true});
 const release=()=>{pointer.down=false};globalThis.addEventListener?.('pointerup',release);globalThis.addEventListener?.('blur',release);
}
