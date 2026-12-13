// WarLike 3D viewport for the game player (play.html and exported games).
// Same renderer, game flow and picking as the editor, without the Scene View
// camera, selection, gizmos or Scene Camera markers (viewport-3d-editor-camera.js).
import {syncNoCameraCover} from './game-camera-source.js';
import {state} from './state.js';
import {workspace} from './workspaces.js';
import {createViewport3dContext,focusScene3d,startViewportLoop3d,view3d} from './viewport-3d-shared.js';
import {createRenderer3d} from './viewport-3d-renderer.js';
import {createGameFlow3d} from './viewport-3d-game-flow.js';
import {createPicking3d} from './viewport-3d-picking.js';

/**
 * Starts the 3D view of a game. The 3D canvas is shown when the game's scene is 3D.
 * @param {HTMLCanvasElement} canvas
 * @param {HTMLElement} host
 * @param {{status:HTMLElement}} options
 */
export function initRuntime3d(canvas,host,{status}){
 // Detached stand-ins: the player has no 2D/3D switch or focus button.
 const buttons={toggle:document.createElement('button'),focus:document.createElement('button'),status};
 const vp=createViewport3dContext(canvas,host,buttons);
 vp.afterFrame=()=>syncNoCameraCover(canvas);
 if(!createRenderer3d(vp))return vp.failureApi;
 vp.sync=()=>{
  canvas.hidden=!view3d.enabled;
  const canvas2d=document.getElementById('canvas');if(canvas2d)canvas2d.hidden=view3d.enabled;
  status.hidden=!view3d.enabled;
  document.querySelector('#viewport')?.classList.toggle('view-3d-active',view3d.enabled);
  if(view3d.enabled)vp.resize();
 };
 vp.focusScene=focusScene3d;
 createGameFlow3d(vp);
 createPicking3d(vp);
 // A game changes scene through the workspace: keep the 3D canvas in step with it.
 const syncGameView=()=>{
  if(state.playing)return;
  const expected=workspace.mode==='3d';
  if(view3d.enabled===expected)return;
  view3d.enabled=expected;focusScene3d();vp.sync();
 };
 focusScene3d();vp.sync();
 document.addEventListener('warlike:project',syncGameView);
 document.addEventListener('warlike:change',syncGameView);
 syncGameView();
 startViewportLoop3d(vp);
 return {setEnabled:()=>false,focus:focusScene3d,syncToWorkspace:()=>{view3d.enabled=workspace.mode==='3d';focusScene3d();vp.sync()}};
}
