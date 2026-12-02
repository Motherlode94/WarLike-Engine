import '../core/safe-storage.js'; // first: storage refused by the browser must not stop the game
import {initRuntimeProfilerUi} from './ui/profiler.js';
import {state,notify} from '../core/state.js';
import {restoreWorkspaces,workspace} from '../core/workspaces.js';
import {view3d} from '../core/viewport-3d-shared.js';
import {restoreGameProject} from '../core/game-project.js';
import {toolsState} from '../core/view-options.js';
import {startRenderer} from '../core/renderer.js';
import {initRuntime3d} from '../core/viewport-3d-runtime.js';
import {bindGameInput,startGameSimulation,motion} from '../core/play-2d.js';
import {initializeNative3d} from '../core/native-3d.js';
import {loadRenderQuality} from '../core/render-quality.js';
import {updateAudioSources,stopSources} from '../core/audio-sources.js';
import {unlockAudio} from '../core/audio.js';
import {createGameUiOverlay} from '../core/ui-game-overlay.js';
import {emitSequenceSignal} from '../core/logic-sequences.js';
import {createUnityMediaRuntime} from '../core/unity-media-events.js';
import {bindPlayerInput} from './input.js';
import {initCinematicUi} from './ui/cinematic-ui.js';
import {initLinkOfferUi} from './ui/link-offer-ui.js';
import {initWeatherOverlay} from './ui/weather-overlay.js';
import {initGameFlowUi} from './ui/game-flow-ui.js';
let started=false;
export function startPlayer(data){
 if(started)throw Error('Le lecteur est déjà initialisé.');
 if(data?.format!=='warlike.game.v1'||!['2d','3d'].includes(data.mode))throw Error('Format de jeu inconnu.');
 const scene=data.project?.scenes?.find(s=>s.id===data.project.startupSceneId);if(!scene)throw Error('Scène de démarrage absente.');
 const slot={entities:scene.entities,selected:[],nextId:Math.max(0,...scene.entities.map(o=>o.id))+1,camera:scene.camera||{x:0,y:0,zoom:1},game:{...data.project,activeSceneId:scene.id}},empty=()=>({entities:[],selected:[],nextId:1,camera:{x:0,y:0,zoom:1}});
 if(!restoreWorkspaces({workspaceMode:data.mode,workspaces:{'2d':data.mode==='2d'?slot:empty(),'3d':data.mode==='3d'?slot:empty()}}))throw Error('Scènes de jeu invalides.');
 restoreGameProject({...data.project,activeSceneId:scene.id});toolsState.grid=false;state.selected=[];motion.cameraFollow=true;
 const host=document.getElementById('viewport'),canvas=document.getElementById('canvas');if(!host||!canvas)throw Error('Document du lecteur incomplet.');
 started=true;initRuntimeProfilerUi();loadRenderQuality();initializeNative3d();bindPlayerInput();bindGameInput(canvas);
 const overlay=createGameUiOverlay(host,{onSignal:signal=>emitSequenceSignal(signal)});
 const unityMedia=createUnityMediaRuntime(host,{emit:(signal,actorId)=>emitSequenceSignal(signal,actorId)});
 document.addEventListener('pointerdown',()=>{unlockAudio()},{capture:true});
 startRenderer(canvas,host);startGameSimulation();
 // Runtime 3D view: renderer, game flow and picking, without the editor camera.
 initRuntime3d(document.getElementById('canvas3d'),host,{status:document.getElementById('view3dStatus')});
 initGameFlowUi();initCinematicUi();initLinkOfferUi();initWeatherOverlay();
 let wasPlaying=false;const frame=now=>{requestAnimationFrame(frame);if(wasPlaying&&!state.playing)stopSources();wasPlaying=state.playing;updateAudioSources(now/1000);overlay.update(state.entities,{playing:state.playing,width:host.clientWidth,height:host.clientHeight,view:{mode:workspace.mode,camera2d:state.camera,camera3d:view3d.lastCamera,rasterized:true}});unityMedia.update(state.entities,{playing:state.playing})};requestAnimationFrame(frame);
 document.dispatchEvent(new Event('warlike:project'));notify();
}
