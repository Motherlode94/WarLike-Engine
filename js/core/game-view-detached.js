// @ts-check
// Detached Game view, as in Unity: during Play the Scene view and the Game view are visible at the same
// time. The main viewport shows the Scene (editor camera, selection, gizmos) and a separate window shows
// the Game (game cameras). Each image is drawn twice by the same renderer: first through the game camera,
// copied into the Game window, then through the editor camera into the main viewport.
// Editor tool only: never saved in the project, never active in a built game, off by default.
import {state} from './state.js';
import {playView,camera2dViews} from './play-view.js';

/** @type {{enabled:boolean,canvas:HTMLCanvasElement|null}} */
export const detachedGameView={enabled:false,canvas:null};

/** True while both views are drawn: the window is open, the game is playing, and this is the editor. */
export const detachedGameViewActive=()=>detachedGameView.enabled&&!!detachedGameView.canvas&&state.playing===true&&globalThis.__WARLIKE_BUILD__!==true;

/**
 * Copies the image just drawn into the Game window canvas, letterboxed to keep its aspect ratio.
 * @param {HTMLCanvasElement|OffscreenCanvas|{width:number,height:number}} source
 */
export function blitGameView(source){
 const target=detachedGameView.canvas;
 if(!target||!source?.width||!source?.height)return false;
 const box=target.getBoundingClientRect?.()||{width:target.width,height:target.height};
 const ratio=Math.min(2,globalThis.devicePixelRatio||1);
 const width=Math.max(1,Math.round((box.width||target.width||1)*ratio)),height=Math.max(1,Math.round((box.height||target.height||1)*ratio));
 if(target.width!==width)target.width=width;
 if(target.height!==height)target.height=height;
 const ctx=target.getContext('2d');if(!ctx)return false;
 ctx.setTransform(1,0,0,1,0,0);ctx.fillStyle='#000';ctx.fillRect(0,0,width,height);
 const k=Math.min(width/source.width,height/source.height),w=source.width*k,h=source.height*k;
 ctx.drawImage(/** @type {CanvasImageSource} */(/** @type {unknown} */(source)),(width-w)/2,(height-h)/2,w,h);
 return true;
}

/**
 * Draws one image in both views. `game` and `scene` draw the current frame; the view that has the focus
 * (keyboard and game input, play-view.js) is restored afterwards, even if a pass throws.
 * @param {{game:()=>void,scene:()=>void,source:any}} passes
 */
export function drawBothViews({game,scene,source}){
 const focus=playView.mode;
 try{
  playView.mode='game';game();blitGameView(source);
  playView.mode='scene';scene();
 }finally{playView.mode=focus}
}

const copyCamera=(/** @type {any} */camera)=>camera?JSON.parse(JSON.stringify(camera)):null;
/**
 * 2D: runs `draw` with state.camera set to the camera of one view, then puts the focused view's camera back.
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
 * 2D Game tab outside Play: runs `draw` with state.camera set to the view of the active Camera2D, as Play
 * would place it at its first image. Without a Camera2D the editor camera is drawn.
 * @param {any} cameraObject the active Camera2D GameObject, or null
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
