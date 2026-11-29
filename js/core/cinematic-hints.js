// Aide de l'Inspector pour les composants de cinématique : une piste mal écrite ou une
// référence cassée ne fait rien en Play, sans message. On le signale avant le lancement
// (avertissements, Play n'est pas bloqué). Aucune donnée du projet n'est modifiée.
import {inspectPlayableDirector,parseDirectorSignals,parseDirectorActivation} from './unity-standard-components.js';
import {inspectSplineAnimate,parseCameraTrack} from './cinematics.js';

const n=(value,fallback=0)=>Number.isFinite(Number(value))?Number(value):fallback;
const round=value=>Math.round(value*100)/100;
export function cinematicHints(owner,entities=[]){
 if(!owner)return [];
 const out=[],byId=new Map((entities||[]).map(o=>[o?.id,o]));
 const d=owner.playableDirector;
 if(d&&d.enabled!==false){
  for(const error of inspectPlayableDirector(d))out.push('Playable Director : '+error);
  const duration=Math.max(.01,n(d.duration,5));
  for(const shot of parseCameraTrack(d.cameras)){
   const camera=byId.get(shot.id);
   if(!camera)out.push('Playable Director : la piste caméra cite l’objet #'+shot.id+', qui n’existe pas. Ce plan sera ignoré.');
   else if(!camera.sceneCamera3d)out.push('Playable Director : « '+(camera.name||'#'+shot.id)+' » (#'+shot.id+') n’est pas une Camera. Ce plan sera ignoré.');
   if(shot.start>=duration)out.push('Playable Director : le plan caméra #'+shot.id+' commence à '+round(shot.start)+' s, après la fin de la Timeline ('+round(duration)+' s).');
  }
  for(const clip of parseDirectorActivation(d.activation)){
   if(!byId.has(clip.id))out.push('Playable Director : la piste d’activation cite l’objet #'+clip.id+', qui n’existe pas.');
   else if(clip.id===owner.id)out.push('Playable Director : la piste d’activation ne peut pas masquer le Director lui-même (#'+clip.id+').');
  }
  const late=parseDirectorSignals(d.signals).filter(marker=>marker.time>duration);
  if(late.length)out.push('Playable Director : le signal « '+late[0].signal+' » est placé à '+round(late[0].time)+' s, après la fin de la Timeline ('+round(duration)+' s). Il ne sera jamais envoyé.');
  if(d.skippable===true&&d.letterbox!==true&&d.lockInput!==true)out.push('Playable Director : « passable » n’a d’effet que si les bandes noires ou le blocage des commandes sont cochés.');
  if(d.wrapMode==='loop'&&(n(d.fadeIn)>0||n(d.fadeOut)>0))out.push('Playable Director : les fondus sont ignorés quand la Timeline boucle.');
  else if(n(d.fadeIn)+n(d.fadeOut)>duration)out.push('Playable Director : les fondus ('+round(n(d.fadeIn)+n(d.fadeOut))+' s) durent plus longtemps que la Timeline ('+round(duration)+' s).');
 }
 const s=owner.splineAnimate;
 if(s&&s.enabled!==false)for(const error of inspectSplineAnimate(s))out.push('Spline Animate : '+error);
 const t=owner.timelineTrigger;
 if(t&&t.enabled!==false){
  const id=Math.trunc(n(t.directorId)),target=byId.get(id);
  if(!(id>0))out.push('Timeline Trigger : indique l’ID du Playable Director à lancer, sinon la zone ne déclenche aucune cinématique.');
  else if(!target)out.push('Timeline Trigger : l’objet #'+id+' n’existe pas. Choisis un objet qui porte un Playable Director.');
  else if(!target.playableDirector)out.push('Timeline Trigger : « '+(target.name||'#'+id)+' » (#'+id+') n’a pas de Playable Director.');
  if(!(n(t.radius)>0))out.push('Timeline Trigger : rayon strictement positif requis.');
 }
 return out;
}
