// Explicit request only (Fichier ▸ Ouvrir la démo WARLIKE ONE): the trailer
// scene opens as a new 3D project, with the WARLIKE ONE scene as its second scene. The current project is saved first by
// createProject and is never modified; new projects stay empty by default.
import {state,notify,replaceEntities} from '../core/state.js';
import {record} from '../core/history.js';
import {view3d} from '../core/viewport-3d.js';
import {createProject,saveProject} from '../core/project-hub.js';
import {createWarlikeOneTrailerScene,WARLIKE_ONE_SCENE_ID} from '../core/warlike-one-trailer.js';
import {createWarlikeOneScene} from '../core/warlike-one-scene.js';
import {gameProject,captureGameScene} from '../core/game-project.js';

export const WARLIKE_ONE_PROJECT='WARLIKE ONE — Trailer';
export function openWarlikeOneTrailer(){
 if(state.playing)throw Error('Arrête Play avant d’ouvrir la démo.');
 const scene=createWarlikeOneTrailerScene();
 createProject(WARLIKE_ONE_PROJECT,'3d');
 // Second scene of the project: WARLIKE ONE, loaded by the gate at the end of the trailer.
 const one=createWarlikeOneScene('3d');captureGameScene(one.entities,{x:0,y:0,zoom:1},{id:WARLIKE_ONE_SCENE_ID,name:'WARLIKE ONE'});
 captureGameScene(scene.entities,scene.camera,{id:'main',name:'Trailer · La poursuite'});
 gameProject.activeSceneId='main';gameProject.startupSceneId='main';
 replaceEntities(scene.entities,'warlike-one-demo');state.nextId=scene.nextId;state.selected=[];state.camera={...scene.camera};
 Object.assign(view3d,{target:[...scene.view.target],yaw:scene.view.yaw,pitch:scene.view.pitch,radius:scene.view.radius});
 record('Ouvrir la démo WARLIKE ONE');saveProject();notify();
 if(document.body.classList.contains('hub-open'))document.getElementById('hubClose')?.click();
 return scene;
}
