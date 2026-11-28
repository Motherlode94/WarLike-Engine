import {inspectAi} from './ai-authoring.js';
import {inspectCombat,inspectCombatDefense} from './combat-runtime.js';
import {inspectPlatformMotion} from './physics-2d.js';
import {inspectAnimationRig} from './skeletal-animation.js';
import {inspectInputActions} from './input-actions.js';
import {inspectAnimalController} from './animal-controller.js';
import {inspectNavigationAgent} from './navigation-agent.js';
import {inspectVehicleController} from './vehicle-controller.js';
import {validateGroundVehiclePhysics} from './ground-vehicle-rapier.js';
import {validateAircraftActor} from './aircraft-rapier.js';
import {getRegisteredComponentManifests} from './component-registry.js';
import {inspectAnimationStudio} from './animation-clips.js';
import {inspectAnimatorGraph} from './animator-graph.js';
import {inspectWebScripts} from './web-script-runtime.js';
import {inspectWarScripts} from './war-script-runtime.js';
// One ownership table is used by Play, the Inspector and the Web exporter.
export const webComponentKinds=new Set(['Weapon','Damageable','Health','Team','Respawn','DeathmatchRules']);
export const portableComponentKinds=new Set(['Roleplay','RacingRules','SimulationEconomy','RpgProgression','FourXEmpire','VehicleController']);
export const isWebComponent=(entity,c)=>webComponentKinds.has(c.kind)||c.runtime==='web'&&portableComponentKinds.has(c.kind);
export const nativeComponentKinds=new Set(['SpawnPoint','AmmoPickup','HealthPickup','KillZone','ObjectiveZone','Projectile','Team','Damageable','Score','Weapon','Respawn','AutoRotate','Health','LinearMotion','Rigidbody','Roleplay','RacingRules','SimulationEconomy','RpgProgression','FourXEmpire','VehicleController','FollowActor','TacticalSquad','DeathmatchRules']);
export function inspectRuntimeCompatibility(entities,{target='web',backend='web',project=null}={}){
 const issues=[],add=(message,entityId=null)=>issues.push({severity:'error',message,entityId,target});
 if(target==='web'&&backend==='native')add('Ce projet utilise le runtime C# local. Choisis Play Web et remplace les composants natifs avant l’export Web.');
 for(const e of entities||[]){
  if(e.ai&&e.ai.enabled!==false)for(const error of inspectAi(e.ai))add((e.name||'#'+e.id)+' · '+error,e.id);
  if(e.platformMotion&&e.platformMotion.enabled!==false)for(const error of inspectPlatformMotion(e.platformMotion,e,{mode:e.depth3d!=null||e.type==='mesh3d'?'3d':'2d'}))add((e.name||'#'+e.id)+' · '+error,e.id);
  // Extension manifests currently provide editable data, not a verified runtime adapter.
  // Fail explicitly rather than shipping apparently functional components with no behavior.
  for(const spec of new Map([...getRegisteredComponentManifests('2d'),...getRegisteredComponentManifests('3d')].map(spec=>[spec.id,spec])).values()){
   if(e?.[spec.id]!=null) add((e.name||'#'+e.id)+' · '+spec.name+' : composant d’extension sans runtime vérifié. Exécution et export indisponibles.',e.id);
  }
  // The lightweight built-in solver handles rigidbody contacts but does not
  // solve impulse joints. Never silently ship an articulated scene without
  // its constraints: switching to Rapier is required for Web export.
  if(target==='web'&&project?.physics3d==='builtin'&&e.joint3d?.enabled!==false&&e.joint3d)
   add((e.name||'#'+e.id)+' · Joint 3D nécessite le moteur physique Rapier. Choisis Rapier dans les paramètres du projet avant l’export Web.',e.id);
  if(e.inputActions&&e.inputActions.enabled!==false)for(const error of inspectInputActions(e.inputActions))add((e.name||'#'+e.id)+' · '+error,e.id);
  if(e.animalController&&e.animalController.enabled!==false)for(const error of inspectAnimalController(e.animalController))add((e.name||'#'+e.id)+' · '+error,e.id);
  if(e.navigationAgent&&e.navigationAgent.enabled!==false)for(const error of inspectNavigationAgent(e.navigationAgent))add((e.name||'#'+e.id)+' · '+error,e.id);
  if(e.vehicleController&&e.vehicleController.enabled!==false)for(const error of inspectVehicleController(e.vehicleController))add((e.name||'#'+e.id)+' · '+error,e.id);
  if(e.aircraftPhysics?.enabled){
   for(const error of validateAircraftActor(e))add((e.name||'#'+e.id)+' · '+error,e.id);
   if(target==='web'&&project?.physics3d==='builtin')add((e.name||'#'+e.id)+' · Aircraft Physics nécessite Rapier pour Play et export Web.',e.id);
  }
  if(e.groundVehiclePhysics?.enabled){
   for(const error of validateGroundVehiclePhysics(e.groundVehiclePhysics))add((e.name||'#'+e.id)+' · '+error,e.id);
   if(!e.rigidbody3d?.enabled||e.rigidbody3d.kinematic||e.rigidbody3d.lockRotations!==false||e.collider3d?.enabled===false||!e.collider3d)add((e.name||'#'+e.id)+' · Vehicle Physics nécessite un Rigidbody3D dynamique, rotations libres et Collider3D actif.',e.id);
   if(target==='web'&&project?.physics3d==='builtin')add((e.name||'#'+e.id)+' · Vehicle Physics nécessite Rapier : choisis le backend Rapier avant export.',e.id);
  }
  if(Array.isArray(e.animatorGraph?.layers)&&e.animatorGraph.layers.some(l=>l?.avatarMask&&l.enabled!==false)&&(!e.animationRig||e.animationRig.enabled===false||!e.animationRig.avatar||e.animationRig.avatar.enabled===false))add((e.name||'#'+e.id)+' · masque humanoïde sans Avatar actif.',e.id);
  if(e.animationRig&&e.animationRig.enabled!==false)for(const error of inspectAnimationRig(e.animationRig))add((e.name||'#'+e.id)+' · '+error,e.id);
  if(e.animatorGraph&&e.animatorGraph.enabled!==false)for(const error of inspectAnimatorGraph(e.animatorGraph))add((e.name||'#'+e.id)+' · '+error,e.id);
  if(e.animationStudio&&e.animationStudio.enabled!==false&&e.animationStudio.playOnStart)for(const error of inspectAnimationStudio(e.animationStudio))add((e.name||'#'+e.id)+' · '+error,e.id);
  const components=[...(e.csharpComponents||[]),...(e.csharpComponent?[e.csharpComponent]:[])];
  for(const c of components){
   if(!c||c.enabled===false)continue;
   if(isWebComponent(e,c))continue;
   if(target==='native'&&nativeComponentKinds.has(c.kind))continue;
   add((e.name||'#'+e.id)+' · '+c.kind+' : '+(nativeComponentKinds.has(c.kind)?'nécessite le runtime C# local ; indisponible dans le jeu Web.':'composant non enregistré dans ce runtime.'),e.id);
  }
  if(e.csharpScript?.enabled!==false&&e.csharpScript?.source?.trim()&&target!=='native')add((e.name||'#'+e.id)+' · script '+e.csharpScript.name+' : ce script doit être compilé par Play C# local (.NET 8) ; utilise WarScript pour l’export Web.',e.id);
 }
 for(const e of entities)if(e.combat)for(const message of inspectCombat(e.combat))issues.push({severity:'error',entityId:e.id,message});
 for(const e of entities)if(e.combatDefense)for(const message of inspectCombatDefense(e.combatDefense))issues.push({severity:'error',entityId:e.id,message});
 return [...issues,...inspectWarScripts(entities,project),...inspectWebScripts(entities,project)];
}
export function nativePlayEntities(entities){
 return entities.map(e=>({...structuredClone(e),tags:(e.tags||[]).filter(t=>t!=='race-vehicle'),csharpComponents:(e.csharpComponents||[]).filter(c=>c.enabled!==false&&!isWebComponent(e,c)),...(webComponentKinds.has(e.csharpComponent?.kind)?{csharpComponent:null}:{})}));
}

const portableFields={Roleplay:{money:'money',reputation:'reputation'},RacingRules:{elapsed:'raceElapsed',checkpoints:'raceCheckpoint',started:'raceStarted',finished:'raceFinished'},SimulationEconomy:{money:'money',materials:'materials',maintenance:'maintenance'},RpgProgression:{gold:'gold',experience:'experience'},FourXEmpire:{turn:'turn',food:'food',industry:'industry',science:'science',territory:'territory',army:'army'}};
export function initializeWebComponents(entities,globals){
 for(const e of entities)for(const c of e.csharpComponents||[]){if(c.runtime!=='web'||c.enabled===false)continue;
  if(c.kind==='VehicleController'){for(const key of ['maxSpeed','acceleration','brakeForce','turnRate','drag','reverseRatio'])if(Number.isFinite(c[key]))e[key]=c[key];continue}
  for(const [field,key] of Object.entries(portableFields[c.kind]||{}))if(!Object.hasOwn(globals,key))globals[key]=c[field]??0;
 }
}
export function captureWebComponents(entities,globals){
 for(const e of entities)for(const c of e.csharpComponents||[])if(c.runtime==='web'&&c.enabled!==false)for(const [field,key] of Object.entries(portableFields[c.kind]||{}))if(Object.hasOwn(globals,key))c[field]=structuredClone(globals[key]);
}
