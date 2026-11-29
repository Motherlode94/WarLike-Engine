// Fichier ▸ Ouvrir GOSTOMEL : la mission tactique dans son propre projet 3D.
// Un seul projet, réutilisé à chaque ouverture (jamais de copie) : un projet GOSTOMEL
// existant garde les modifications de l'utilisateur. Le projet en cours est enregistré
// par le Hub avant le changement et n'est jamais modifié.
import {state,notify,replaceEntities} from '../core/state.js';
import {record} from '../core/history.js';
import {createProject,saveProject,openProject,listProjects,hub} from '../core/project-hub.js';
import {gameProject} from '../core/game-project.js';
import {createGostomelScene,GOSTOMEL_TITLE} from '../core/gostomel-scene.js';

export const findGostomelProject=(projects=listProjects())=>projects.find(p=>p.name===GOSTOMEL_TITLE&&p.type==='3d')||null;
export function openGostomel(){
 if(state.playing)throw Error('Arrête Play avant d’ouvrir GOSTOMEL.');
 const existing=findGostomelProject();let created=false;
 if(existing){if(hub.projectId!==existing.id&&!openProject(existing.id)&&hub.projectId!==existing.id)throw Error('Le projet GOSTOMEL n’a pas pu être ouvert.')}
 else{
  const scene=createGostomelScene('3d');
  createProject(GOSTOMEL_TITLE,'3d');
  gameProject.title=GOSTOMEL_TITLE;gameProject.genre=scene.genre;
  replaceEntities(scene.entities,'gostomel');state.nextId=scene.nextId;state.selected=[...scene.selected];state.camera={...scene.camera};state.demoGuide=scene.guide;
  record('Ouvrir GOSTOMEL');if(!saveProject())throw Error('Le projet GOSTOMEL n’a pas pu être enregistré.');notify();created=true;
 }
 if(document.body.classList.contains('hub-open'))document.getElementById('hubClose')?.click();
 return {projectId:hub.projectId,created};
}
