// @ts-check
// FIX.CAMERA.01 — the Game view shows a game camera, never the editor's.
//
// Unity: the Scene view has its own camera; the Game view is fed only by an active, enabled Camera. With none, the
// Game view is black and says so. This module answers one question — « is there a camera that feeds the Game
// view? » — and draws the answer: a black screen with « Aucune caméra active ». Nothing is created to fill the gap.
//
// Sources, in order:
//  • the camera chosen in the Game view's « Display » list (if it still exists and is enabled);
//  • the active Scene Camera / Camera2D of the scene;
//  • the historical player-follow camera, only in a project that explicitly uses it (behaviorPolicy « legacy-v1 »),
//    in Play, with a player in the scene. A project made with neutral-v1 never gets it.
import {state} from './state.js';
import {workspace} from './workspaces.js';
import {implicitPlayerBehaviors} from './game-project.js';
import {activeSceneCamera} from './scene-camera-3d.js';
import {activeSceneCamera2d} from './scene-camera-2d.js';
import {findPlayerActor} from './player-actor.js';
import {detachedGameView,detachedGameViewActive,drawingGameView,gameViewHooks} from './game-view-detached.js';
import {playView,gamePreviewActive,scenePlayView} from './play-view.js';

export const NO_CAMERA_MESSAGE='Aucune caméra active';

/** A camera object that can feed a view: the object and its camera component are both enabled. @param {any} o @param {'2d'|'3d'} mode */
export const cameraUsable=(o,mode)=>!!o&&o.enabled!==false&&!!(mode==='3d'?o.sceneCamera3d&&o.sceneCamera3d.enabled!==false:o.camera2d&&o.camera2d.enabled!==false);

/**
 * Pure: which source feeds the Game view.
 * @param {{mode:'2d'|'3d',entities:any[],playing:boolean,forcedId?:number|null,implicit:boolean,player:boolean}} s
 * @returns {'forced'|'scene'|'legacy'|null}
 */
export function gameCameraSource({mode,entities,playing,forcedId=null,implicit,player}){
 const list=Array.isArray(entities)?entities:[];
 if(forcedId!=null&&cameraUsable(list.find(o=>o?.id===forcedId),mode))return 'forced';
 if(mode==='3d'?activeSceneCamera(list):activeSceneCamera2d(list))return 'scene';
 if(playing&&implicit&&player)return 'legacy';
 return null;
}
const hasPlayer=(/** @type {any[]} */entities,/** @type {'2d'|'3d'} */mode)=>!!findPlayerActor(entities.filter(o=>!o?._netRemote),{mode});
/** Live: the camera source of the Game view right now (null: none). */
export const currentGameCameraSource=(forcedId=detachedGameView.settings.cameraId)=>gameCameraSource({mode:workspace.mode==='3d'?'3d':'2d',entities:state.entities,playing:state.playing===true,forcedId,implicit:implicitPlayerBehaviors(),player:hasPlayer(state.entities,workspace.mode==='3d'?'3d':'2d')});
export const noGameCamera=()=>currentGameCameraSource()===null;

/**
 * The image being drawn is the game's: the exported player, the Game tab in Edit (preview), or Play with the Game view focused,
 * when the Game view is not drawn separately (the separate one has its own canvas).
 */
export const embeddedGameImage=()=>{
 if(detachedGameViewActive()||drawingGameView())return false;
 if(/** @type {any} */(globalThis).__WARLIKE_BUILD__===true)return true;
 return gamePreviewActive()||(state.playing===true&&!scenePlayView()&&playView.mode!=='scene');
};

/** Black screen with the message, on a 2D canvas (the separate Game view). @param {HTMLCanvasElement} target */
export function paintNoCamera(target){
 const ctx=target.getContext('2d');if(!ctx)return false;
 const {width,height}=target;ctx.setTransform(1,0,0,1,0,0);ctx.fillStyle='#000';ctx.fillRect(0,0,width,height);
 ctx.fillStyle='#9aa4ad';ctx.font=`${Math.max(14,Math.round(Math.min(width,height)/28))}px system-ui,sans-serif`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(NO_CAMERA_MESSAGE,width/2,height/2);
 return true;
}

/**
 * ONBOARD.01 — a way out of the black screen, offered by the editor only. The game itself still creates nothing: the
 * editor registers what its button does (add a camera to the scene), an exported game registers nothing and keeps the
 * bare message.
 * @typedef {{label:()=>string,hint:string,run:()=>void}} NoCameraAction
 */
/** @type {NoCameraAction|null} */
let coverAction=null;
/** @param {NoCameraAction|null} action */
export function setNoCameraAction(action){coverAction=action&&typeof action.run==='function'&&typeof action.label==='function'?action:null}
export const noCameraAction=()=>/** @type {any} */(globalThis).__WARLIKE_BUILD__===true?null:coverAction;

/** @type {WeakMap<HTMLElement,HTMLElement>} */
const overlays=new WeakMap();
/**
 * Shows or hides the black « Aucune caméra active » cover over a canvas that is the game's image. Called once per frame by
 * the 2D renderer and the 3D loop; it costs nothing while a camera exists.
 * @param {HTMLElement|null|undefined} canvas
 */
export function syncNoCameraCover(canvas){
 const host=canvas?.parentElement;if(!canvas||!host)return;
 // Only the canvas that is on screen (the 2D and the 3D canvases share the host): the other one is never covered.
 const show=canvas.getClientRects().length>0&&getComputedStyle(canvas).visibility!=='hidden'&&embeddedGameImage()&&noGameCamera();
 let cover=overlays.get(canvas);
 if(!show){if(cover)cover.style.display='none';return}
 if(!cover){
  cover=document.createElement('div');cover.className='game-no-camera';cover.setAttribute('role','status');
  const title=document.createElement('span');title.textContent=NO_CAMERA_MESSAGE;cover.append(title);
  Object.assign(cover.style,{position:'absolute',inset:'0',flexDirection:'column',gap:'12px',alignItems:'center',justifyContent:'center',padding:'16px',textAlign:'center',background:'#000',color:'#9aa4ad',font:'600 15px system-ui,sans-serif',pointerEvents:'none',zIndex:'3'});
  if(getComputedStyle(host).position==='static')host.style.position='relative';
  host.append(cover);overlays.set(canvas,cover);
 }
 // The editor's way out: one sentence and one button. Added when an action exists, removed when it no longer does.
 const action=noCameraAction();let help=/** @type {HTMLElement|null} */(cover.querySelector('.game-no-camera-help'));
 if(action&&!help){
  help=document.createElement('div');help.className='game-no-camera-help';
  Object.assign(help.style,{display:'flex',flexDirection:'column',gap:'12px',alignItems:'center',maxWidth:'420px',font:'400 13px/1.45 system-ui,sans-serif'});
  const hint=document.createElement('span');hint.textContent=action.hint;
  const button=document.createElement('button');button.type='button';
  Object.assign(button.style,{pointerEvents:'auto',padding:'8px 16px',borderRadius:'8px',border:'1px solid #4a90e2',background:'#2f6fc0',color:'#fff',font:'600 13px system-ui,sans-serif',cursor:'pointer'});
  button.addEventListener('click',()=>noCameraAction()?.run());
  help.append(hint,button);cover.append(help);
 }else if(!action&&help){help.remove();help=null}
 if(action&&help){const button=help.querySelector('button'),label=action.label();if(button&&button.textContent!==label)button.textContent=label}
 cover.style.display='flex';
}
gameViewHooks.noCamera=noGameCamera;gameViewHooks.paintNoCamera=paintNoCamera;
