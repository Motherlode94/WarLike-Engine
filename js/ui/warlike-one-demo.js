// Explicit request only (Fichier ▸ Ouvrir la démo WARLIKE ONE): the trailer
// scene opens as a new 3D project, with the WARLIKE ONE scene as its second scene. The current project is saved first by
// createProject and is never modified; new projects stay empty by default.
import {state,notify,replaceEntities} from '../core/state.js';
import {record} from '../core/history.js';
import {view3d} from '../core/viewport-3d.js';
import {createProject,saveProject,openProject,listProjects,hub} from '../core/project-hub.js';
import {createWarlikeOneGame,WARLIKE_ONE_TITLE} from '../core/warlike-one-game.js';
import {openPlayerPreview} from './player-preview.js';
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

// Fichier ▸ Ouvrir WARLIKE ONE: the game of the public site, in the editor.
// One project, reused on every opening (never a second copy), whose scene comes
// from the same definition as the site; then the real player shows it with the
// same title screen and CSS. An existing WARLIKE ONE project keeps the user's edits.
export const findWarlikeOneProject=(projects=listProjects())=>projects.find(p=>p.name===WARLIKE_ONE_TITLE&&p.type==='3d')||null;
export function openWarlikeOne({preview=true}={}){
 if(state.playing)throw Error('Arrête Play avant d’ouvrir WARLIKE ONE.');
 const existing=findWarlikeOneProject();let created=false;
 if(existing){if(hub.projectId!==existing.id&&!openProject(existing.id)&&hub.projectId!==existing.id)throw Error('Le projet WARLIKE ONE n’a pas pu être ouvert.')}
 else{
  const game=createWarlikeOneGame();
  createProject(WARLIKE_ONE_TITLE,'3d');
  gameProject.title=game.title;gameProject.genre=game.genre;
  replaceEntities(game.entities,'warlike-one');state.nextId=game.nextId;state.selected=[...(game.selected||[])];state.camera={...game.camera};state.demoGuide=game.guide;
  record('Ouvrir WARLIKE ONE');if(!saveProject())throw Error('Le projet WARLIKE ONE n’a pas pu être enregistré.');notify();created=true;
 }
 if(document.body.classList.contains('hub-open'))document.getElementById('hubClose')?.click();
 if(preview)openPlayerPreview();
 return {projectId:hub.projectId,created};
}
