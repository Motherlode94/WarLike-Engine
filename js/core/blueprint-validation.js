import {validateFunctionDefinitions} from './blueprint-data.js';
import {sequenceEntries,sequenceEvents,sequenceInstructions,internalInstructions} from './logic-sequences.js';
import {removedBlueprintNode,removedBlueprintMessage} from './removed-blueprint-nodes.js';
import {inspectGraph,compileGraph} from './blueprint-graph.js';
const requiredKey=new Set(['setVariable','addVariable','setLocal','addLocal','startTimer','stopTimer']);
import {getAsset} from '../assets/catalog.js';
import {gameProject,validEntities,entityProblems,safeKey} from './game-project.js';
import {hasTag} from './object-tags.js';
export function inspectBlueprintGame(entities,{project=gameProject,requirePlayer=true}={}){
 const issues=[],add=(severity,message,entityId=null)=>issues.push({severity,message,entityId});
 if(!validEntities(entities)){const problems=entityProblems(entities);return problems.length?problems.map(p=>({severity:'error',message:'Scène invalide : '+p.message,entityId:p.entityId})):[{severity:'error',message:'Scène invalide : vérifie les identifiants et les dimensions.'}]}
 for(const message of validateFunctionDefinitions(project.functions||[]))add('error',message);
 const names=new Set();for(const v of project.variables||[]){if(!safeKey(v.name)||names.has(v.name))add('error','Nom de variable globale invalide ou dupliqué : '+String(v.name));names.add(v.name)}
 const ids=new Set(entities.map(o=>o.id)),knownScenes=new Set([project.activeSceneId,...project.scenes.map(s=>s.id)]);
 if(!knownScenes.has(project.startupSceneId))add('error','La scène de démarrage est absente.');
 if(requirePlayer&&!entities.some(o=>hasTag(o,'Player')||o.type==='player'||o.type==='character'||o.playable3d||o.type==='prefab'&&getAsset(o.assetId)?.category==='Characters'))add('warning','Aucun personnage jouable (objet tagué « Player ») : les caméras et changements de scène qui suivent le joueur n’auront pas de cible.');// a warning: a game may have no player (puzzle, visit, cinematic); Play and export run it
 for(const o of entities)if(o.joint3d?.enabled!==false&&o.joint3d){if(!ids.has(Number(o.joint3d.targetId))||Number(o.joint3d.targetId)===o.id)add('error','Articulation : choisis un autre corps existant pour '+o.name,o.id);if(project.physics3d==='builtin')add('warning','Les articulations nécessitent Rapier.',o.id)}
 const emitted=new Set(),listened=new Map();
 // A removed node is kept in the graph and never runs: a warning, not an error, so Play and export go on.
 const checkConditions=(conditions,owner)=>{for(const c of Array.isArray(conditions)?conditions:[])if(c&&removedBlueprintNode(c.type,'condition'))add('warning',removedBlueprintMessage(c.type,'condition'),owner.id)};
 const scan=(steps,owner,depth=0)=>{
  if(depth>8){add('error','Trop de branches imbriquées.',owner.id);return}
  if(!Array.isArray(steps))return;
  for(const a of steps.slice(0,1024)){
   if(!a||a.disabled)continue;
   if(removedBlueprintNode(a.type,'action')){add('warning',removedBlueprintMessage(a.type,'action'),owner.id);continue}
   if(!sequenceInstructions.includes(a.type)&&!internalInstructions.includes(a.type))add('error','Instruction inconnue : '+String(a.type),owner.id);
   if(a.type==='callFunction'&&!project.functions?.some(f=>f.id===a.functionId))add('error','Fonction absente : '+String(a.functionId),owner.id);
   if(a.type==='emitSignal'&&String(a.value||a.key||''))emitted.add(String(a.value||a.key));
   if(requiredKey.has(a.type)&&!String(a.key??'').trim())add('warning','« '+a.type+' » n’a pas d’identifiant : renseigne le champ clé.',owner.id);
   if(a.targetId>0&&!ids.has(Number(a.targetId)))add('error','Objet cible absent : '+a.targetId,owner.id);
   if(a.key&&!safeKey(a.key))add('error','Nom de variable réservé ou invalide.',owner.id);
   if((a.type==='loadScene'||a.type==='unloadScene')&&!knownScenes.has(String(a.value||a.key)))add('error','Scène de destination absente : '+String(a.value||a.key),owner.id);
   if(a.type==='spawnObject'&&!ids.has(Number(a.value)))add('error','Modèle d’instance absent : '+a.value,owner.id);
   if(a.type==='branch'){checkConditions(a.conditions,owner);scan(a.thenInstructions,owner,depth+1);scan(a.elseInstructions,owner,depth+1)}
   // Flow nodes: Sequence outputs, loop bodies, Flip Flop A / B.
   if(a.flow&&typeof a.flow==='object')for(const steps of [...(Array.isArray(a.flow.outs)?a.flow.outs:[]),a.flow.body,a.flow.a,a.flow.b])scan(steps,owner,depth+1);
  }
 };
 for(const f of project.functions||[]){if(!f||typeof f!=='object')continue;if(f.graph){try{scan(compileGraph(f.graph).instructions,{id:null})}catch(error){add('error',error.message)}}else scan(f.instructions,{id:null})}
 for(const o of entities)for(const {sequence:s} of sequenceEntries(o)){
  if(s.enabled===false)continue;
  if(removedBlueprintNode(s.event,'event'))add('warning',removedBlueprintMessage(s.event,'event'),o.id);
  else if(!sequenceEvents.includes(s.event))add('error','Déclencheur inconnu : '+String(s.event),o.id);
  checkConditions(s.conditions,o);for(const b of s.branches||[])checkConditions(b.conditions,o);
  if(s.event==='signal'&&String(s.signal||'')&&!String(s.signal).includes(':'))listened.set(String(s.signal),o.id);
  if(s.graph){const errors=inspectGraph(s.graph);for(const message of errors)add('error',message,o.id);if(!errors.length){try{scan(compileGraph(s.graph).instructions,o)}catch(error){add('error',error.message,o.id)}}}
  else{scan(s.instructions,o);scan(s.elseInstructions,o);for(const b of s.branches||[])scan(b.instructions,o)}
 }
 for(const [name,ownerId] of listened)if(!emitted.has(name))add('warning','Le signal « '+name+' » est écouté mais jamais envoyé dans cette scène.',ownerId);
 return issues;
}
