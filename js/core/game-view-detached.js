// @ts-check
// Separate Game view, as in Unity: the Scene view and the Game view are visible at the same time, in Edit,
// Play and Pause. One scene, one runtime state, one simulation: each image is drawn twice by the same
// renderer, first through the game camera (copied into the Game view), then through the editor camera
// (the main viewport). Nothing is copied or simulated a second time, so any change made in the Scene or
// the Inspector shows in the Game view at the next image.
// Editor tool only: never saved in the project, never active in a built game, off by default.
import {state} from './state.js';
import {playView,camera2dViews} from './play-view.js';
import {setPointerSceneOnly} from './pointer-state.js';

export const GAME_VIEW_ASPECTS=Object.freeze({free:null,'16:9':16/9,'16:10':16/10,'4:3':4/3,'21:9':21/9});

/**
 * @typedef {{aspect:string,width:number,height:number,scale:number,fit:boolean,panX:number,panY:number,cameraId:number|null,gizmos:boolean}} GameViewSettings
 * @type {{enabled:boolean,canvas:HTMLCanvasElement|null,pass:'game'|'scene'|null,settings:GameViewSettings,lastSource:{width:number,height:number,cssWidth:number,cssHeight:number,view:{width:number,height:number}}|null}}
 */
export const detachedGameView={enabled:false,canvas:null,pass:null,lastSource:null,
 settings:{aspect:'free',width:1920,height:1080,scale:1,fit:true,panX:0,panY:0,cameraId:null,gizmos:false}};

/** True while both views are drawn: the Game view is open and this is the editor (Edit, Play or Pause). */
export const detachedGameViewActive=()=>detachedGameView.enabled&&!!detachedGameView.canvas&&/** @type {any} */(globalThis).__WARLIKE_BUILD__!==true;
// The editor's canvases show the Scene while the Game view feeds the game: their clicks never reach the scripts.
setPointerSceneOnly(detachedGameViewActive);
/** The pass being drawn is the Game view's. */
export const drawingGameView=()=>detachedGameView.pass==='game';
/** Gizmos asked for in the Game view (selection outlines and editor markers), during its pass only. */
export const gameViewGizmos=()=>drawingGameView()&&detachedGameView.settings.gizmos===true;
/** FIX.CAMERA.01: set by game-camera-source.js — whether any game camera feeds the Game view, and how to paint « no camera ». */
export const gameViewHooks=/** @type {{noCamera:()=>boolean,paintNoCamera:((target:HTMLCanvasElement)=>boolean)|null}} */({noCamera:()=>false,paintNoCamera:null});
/** The camera chosen in the Game view's « Display » list, if it still exists and is enabled (the object and its camera component). @param {any[]} entities */
export function gameViewCamera(entities){
 const id=detachedGameView.settings.cameraId;if(!drawingGameView()||id==null)return null;
 const o=(entities||[]).find(e=>e?.id===id&&e.enabled!==false);
 return o&&(o.sceneCamera3d?o.sceneCamera3d.enabled!==false:o.camera2d?o.camera2d.enabled!==false:true)?o:null;
}

/** Aspect ratio of the Game view's image, or null for Free Aspect. */
export function gameViewAspect(settings=detachedGameView.settings){
 if(settings.aspect==='custom'){const w=Number(settings.width),h=Number(settings.height);return w>0&&h>0?w/h:null}
 return GAME_VIEW_ASPECTS[/** @type {keyof typeof GAME_VIEW_ASPECTS} */(settings.aspect)]??null;
}

/**
 * Where the image goes in the Game view: the source cropped to the chosen aspect (same vertical field of
 * view as the game camera), fitted to the view or scaled, then moved by the pan of an enlarged image.
 * @param {{width:number,height:number}} source
 * @param {{width:number,height:number}} view
 */
export function gameViewLayout(source,view,settings=detachedGameView.settings){
 const aspect=gameViewAspect(settings)??source.width/source.height;
 let sw=source.width,sh=source.height;
 if(sw/sh>aspect)sw=sh*aspect;else sh=sw/aspect;
 const sx=(source.width-sw)/2,sy=(source.height-sh)/2;
 const fit=Math.min(view.width/sw,view.height/sh);
 const scale=settings.fit?fit:fit*Math.max(1,Math.min(5,Number(settings.scale)||1));
 const w=sw*scale,h=sh*scale;
 // An image larger than the view can be moved; a smaller one stays centred.
 const maxX=Math.max(0,(w-view.width)/2),maxY=Math.max(0,(h-view.height)/2);
 const panX=Math.max(-maxX,Math.min(maxX,Number(settings.panX)||0)),panY=Math.max(-maxY,Math.min(maxY,Number(settings.panY)||0));
 return {sx,sy,sw,sh,dx:(view.width-w)/2+panX,dy:(view.height-h)/2+panY,dw:w,dh:h,panX,panY,maxX,maxY};
}

/**
 * Copies the image just drawn into the Game view canvas (crop to aspect, fit or scale, pan).
 * @param {HTMLCanvasElement|OffscreenCanvas|{width:number,height:number}} source
 */
export function blitGameView(source){
 const target=detachedGameView.canvas;
 if(!target||!source?.width||!source?.height)return false;
 const box=target.getBoundingClientRect?.()||{width:target.width,height:target.height};
 const ratio=Math.min(2,(target.ownerDocument?.defaultView||globalThis).devicePixelRatio||1);
 const width=Math.max(1,Math.round((box.width||target.width||1)*ratio)),height=Math.max(1,Math.round((box.height||target.height||1)*ratio));
 if(target.width!==width)target.width=width;
 if(target.height!==height)target.height=height;
 const ctx=target.getContext('2d');if(!ctx)return false;
 // No game camera: black and the message, never the previous image nor the editor's. Clicks on it reach nothing.
 if(gameViewHooks.noCamera()&&gameViewHooks.paintNoCamera){detachedGameView.lastSource=null;return gameViewHooks.paintNoCamera(target)}
 const l=gameViewLayout(source,{width,height});
 ctx.setTransform(1,0,0,1,0,0);ctx.fillStyle='#000';ctx.fillRect(0,0,width,height);
 ctx.drawImage(/** @type {CanvasImageSource} */(/** @type {unknown} */(source)),l.sx,l.sy,l.sw,l.sh,l.dx,l.dy,l.dw,l.dh);
 detachedGameView.lastSource={width:source.width,height:source.height,cssWidth:Number(/** @type {any} */(source).clientWidth)||source.width,cssHeight:Number(/** @type {any} */(source).clientHeight)||source.height,view:{width,height}};
 return true;
}

/**
 * Draws one image in both views. Outside Play the Game pass is the preview through the game camera (the
 * game does not run). The focused view (keyboard and game input, play-view.js) is restored afterwards,
 * even if a pass throws.
 * @param {{game:()=>void,scene:()=>void,source:any}} passes
 */
export function drawBothViews({game,scene,source}){
 const focus=playView.mode,preview=playView.preview;
 try{
  playView.mode='game';if(state.playing!==true)playView.preview=true;detachedGameView.pass='game';
  game();blitGameView(source);
  playView.mode='scene';playView.preview=false;detachedGameView.pass='scene';
  scene();
 }finally{playView.mode=focus;playView.preview=preview;detachedGameView.pass=null}
}

const copyCamera=(/** @type {any} */camera)=>camera?JSON.parse(JSON.stringify(camera)):null;
/**
 * 2D in Play: runs `draw` with state.camera set to the camera of one view, then puts the focused view's camera back.
 * The focused view owns state.camera; the other one is kept in camera2dViews (play-view.js).
 * @param {'game'|'scene'} view
 * @param {()=>void} draw
 */
export function withCamera2d(view,draw){
 const own=state.camera;
 // Scene view focused: state.camera is the editor camera and the game camera waits in camera2dViews.game.
 // Game view focused: state.camera is the game camera; the editor camera is where it was before Play.
 let camera=own;
 if(camera2dViews.game)camera=view==='game'?camera2dViews.game:own;
 else if(view==='scene')camera=camera2dViews.editor||(camera2dViews.editor=copyCamera(state.playCameraBackup)||copyCamera(own));
 if(!camera||camera===own){draw();return}
 state.camera=camera;
 try{draw()}finally{state.camera=own}
}

/**
 * 2D Game view without the running game's camera (Edit, or a camera chosen in « Display »): runs `draw`
 * with state.camera set to the view of that Camera2D. Without one, the editor camera is drawn.
 * @param {any} cameraObject the Camera2D GameObject, or null
 * @param {(camera:any)=>any} viewOf returns {x,y,zoom} for that camera, or null
 * @param {()=>void} draw
 */
export function withPreviewCamera2d(cameraObject,viewOf,draw){
 const own=state.camera,view=cameraObject&&own?viewOf(cameraObject):null;
 if(!view){draw();return}
 const {framing,...values}=view;
 state.camera={...own,...values};
 try{draw()}finally{state.camera=own}
}

/**
 * A point of the Game view (CSS pixels from its top-left corner) on the game's screen: the inverse of the
 * crop to aspect, fit or scale, and pan of the copied image. Returns the game's screen point in the CSS
 * pixels the game was drawn in (as for a click on the game itself), or null on the black bars.
 * @param {number} x @param {number} y @param {{width:number,height:number}} box the Game view's CSS size
 */
export function gameViewPointToScreen(x,y,box,source=detachedGameView.lastSource,settings=detachedGameView.settings){
 if(!source||!box?.width||!box?.height)return null;
 const view=source.view||{width:box.width,height:box.height},kx=view.width/box.width,ky=view.height/box.height;
 const l=gameViewLayout(source,view,settings),vx=x*kx,vy=y*ky;
 if(vx<l.dx||vy<l.dy||vx>l.dx+l.dw||vy>l.dy+l.dh)return null;
 const sx=l.sx+(vx-l.dx)*l.sw/l.dw,sy=l.sy+(vy-l.dy)*l.sh/l.dh;
 const cw=source.cssWidth||source.width,ch=source.cssHeight||source.height;
 return {x:sx*cw/source.width,y:sy*ch/source.height,width:cw,height:ch};
}
