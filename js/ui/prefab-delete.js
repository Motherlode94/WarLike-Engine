import {planPrefabDeletion,replayPrefabDeletes} from '../core/prefab-deletion.js';
import {record,recordPrefabDeletion} from '../core/history.js';
import {state,notify,replaceEntities} from '../core/state.js';
import {gameProject} from '../core/game-project.js';

export function deletePrefabs(ids,selection,userFolders){
  if(state.playing)return;
  try{
   const plan=planPrefabDeletion(ids,state.entities,gameProject);
   const names=plan.removed.map(x=>x.entry.name||x.entry.id);
   const label=names.length===1?'« '+names[0]+' »':names.length+' prefabs';
   if(!confirm('Supprimer '+label+' de la bibliothèque partagée ?\n'+plan.instances+
    ' instance(s) du projet ouvert seront dissociées. Les objets resteront en place.\n'+
    'Les autres projets sauvegardés restent inchangés. Annulation possible avec Ctrl + Z.'))return;
   record('Avant suppression de '+label);
   replayPrefabDeletes([plan.removed],false);
   replaceEntities(plan.entities,'visual-asset-packs');
   gameProject.scenes=plan.scenes;gameProject.prefabs=plan.prefabs;
   if(gameProject.assetFolders)gameProject.assetFolders.items=plan.items;
   recordPrefabDeletion('Supprimer '+label,plan.removed);
   selection.clear();notify();
   userFolders.say('Suppression terminée · '+plan.instances+' instance(s) dissociée(s).');
  }catch(error){userFolders.say('Suppression impossible : '+error.message);alert(error.message)}
}

export function addPrefabDeleteButton(card,asset,button,deleteAsset){
    const remove=button(card,'Supprimer',deleteAsset);
    remove.setAttribute('aria-label','Supprimer le prefab '+asset.name);
    remove.title='Supprimer le prefab · Suppr';
    remove.onkeydown=event=>{
     if(event.key!=='Delete'&&event.key!=='Backspace')return;
     event.preventDefault();event.stopPropagation();deleteAsset();
    };
}
