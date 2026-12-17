// WarLike 3D viewport (editor). The view is assembled from four parts that share
// one context object (`vp`, see viewport-3d-shared.js):
//   viewport-3d-renderer.js       WebGL renderer and the drawing of one image
//   viewport-3d-game-flow.js      Play state, game cameras, weapons, physics, Play input
//   viewport-3d-picking.js        rays, projection and picking under the pointer
//   viewport-3d-editor-camera.js  Scene View camera, selection and gizmos (editor only)
// The game player uses initRuntime3d (viewport-3d-runtime.js): the same renderer,
// game flow and picking, without the editor camera.
import {syncNoCameraCover} from './game-camera-source.js';
import './play-2d.js';
import {workspace} from './workspaces.js';
import {state} from './state.js';
import {createViewport3dContext,startViewportLoop3d,view3d} from './viewport-3d-shared.js';
import {createRenderer3d} from './viewport-3d-renderer.js';
import {createGameFlow3d} from './viewport-3d-game-flow.js';
import {createPicking3d} from './viewport-3d-picking.js';
import {createEditorCamera3d} from './viewport-3d-editor-camera.js';
import {detachedGameViewActive,drawBothViews} from './game-view-detached.js';
import {playView} from './play-view.js';

// Public API kept at its historical path.
export {view3d,playableActor,objectBounds3d,sceneCamera3d,EDITOR_MAX_RADIUS_3D} from './viewport-3d-shared.js';
export {update3dGameFlow} from './viewport-3d-game-flow.js';
export {cameraRay3d,project3d,groundHit3d,raycastTriangles3d,raycastPlacementBox3d,sceneRay3d,pickEntity3d} from './viewport-3d-picking.js';
export {program3d,capsuleVerts,quadVerts} from './viewport-3d-renderer.js';

/**
 * Starts the editor 3D viewport.
 * @param {HTMLCanvasElement} canvas
 * @param {HTMLElement} host
 * @param {{toggle:HTMLElement,focus:HTMLElement,status:HTMLElement}} buttons
 */
export function init3d(canvas,host,buttons){
 const vp=createViewport3dContext(canvas,host,buttons);
 // FIX.CAMERA.01: after each image, cover the canvas with « Aucune caméra active » while the game has no camera.
 vp.afterFrame=()=>syncNoCameraCover(canvas);
 // Detached Game view (Unity): the game runs and its camera follows as in the Game view, then the image is
 // drawn through the game camera (copied into the Game window) and through the editor camera (this view).
 vp.drawFrame3d=now=>{
  if(!detachedGameViewActive()||workspace.mode!=='3d'||typeof vp.setSceneCamera!=='function')return false;
  const focus=playView.mode;
  try{
   playView.mode='game';vp.setSceneCamera(false);
   const frame=vp.tickFrame3d(now);if(!frame)return true;
   drawBothViews({source:canvas,
    game:()=>{vp.setSceneCamera(false);vp.renderFrame3d({...frame,finishProfile:()=>{}})},
    // dt 0: animations, particles and previews advance once per frame (in the Game pass); the Scene pass draws
    // the very same state through the editor camera.
    scene:()=>{vp.setSceneCamera(true);vp.renderFrame3d({...frame,dt:0})}});
   // The editor camera was drawn last: give gameplay readers (rays, pointer events) the game camera back.
   if(state.playing&&view3d.lastGameCamera){view3d.lastCamera=view3d.lastGameCamera;view3d.lastViewport=view3d.lastGameViewport}
  }finally{playView.mode=focus;vp.setSceneCamera(focus==='scene')}
  return true;
 };
 if(!createRenderer3d(vp))return vp.failureApi;
 createGameFlow3d(vp);
 createPicking3d(vp);
 createEditorCamera3d(vp);
 startViewportLoop3d(vp);
 return {setEnabled:vp.change,focus:vp.focusScene,syncToWorkspace:()=>{view3d.enabled=workspace.mode==='3d';vp.focusScene();vp.sync()}};
}
