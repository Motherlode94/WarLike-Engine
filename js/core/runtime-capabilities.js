import {inspectAnimationRig} from './skeletal-animation.js';
import {inspectInputActions} from './input-actions.js';
import {getRegisteredComponentManifests,componentSource} from './component-registry.js';
import {inspectAnimationStudio} from './animation-clips.js';
import {inspectAnimatorGraph} from './animator-graph.js';
import {inspectWebScripts} from './web-script-runtime.js';
import {inspectWarScripts} from './war-script-runtime.js';
import {editorServices} from './editor-services.js';
import {inspectRemovedComponents,REMOVED_NATIVE_KINDS} from './removed-components.js';
// One ownership table is used by Play, the Inspector and the Web exporter.
// One ownership table is used by Play, the Inspector and the Web exporter. The gameplay kinds
// (Weapon, Health, DeathmatchRules…) were removed: see removed-components.js.
export const webComponentKinds=new Set();
export const portableComponentKinds=new Set();
export const isWebComponent=(_entity,_c)=>false;
export const nativeComponentKinds=new Set(['Rigidbody']);
export function inspectRuntimeCompatibility(entities,{target='web',backend='web',project=null}={}){
 const issues=[],add=(message,entityId=null)=>issues.push({severity:'error',message,entityId,target});
 if(target==='web'&&backend==='native')add('Ce projet utilise le runtime C# local. Choisis Play Web et remplace les composants natifs avant l’export Web.');
 for(const e of entities||[]){
  // Extension manifests currently provide editable data, not a verified runtime adapter.
  // Fail explicitly rather than shipping apparently functional components with no behavior.
  for(const spec of new Map([...getRegisteredComponentManifests('2d'),...getRegisteredComponentManifests('3d')].map(spec=>[spec.id,spec])).values()){
   // A community pack's component (PLUG.01) is declared as data only (no behaviour claimed): Play and the
   // export carry its values as they are.
   if(componentSource(spec.id))continue;
   if(e?.[spec.id]!=null) add((e.name||'#'+e.id)+' · '+spec.name+' : composant d’extension sans runtime vérifié. Exécution et export indisponibles.',e.id);
  }
  // The lightweight built-in solver handles rigidbody contacts but does not
  // solve impulse joints. Never silently ship an articulated scene without
  // its constraints: switching to Rapier is required for Web export.
  if(target==='web'&&project?.physics3d==='builtin'&&e.joint3d?.enabled!==false&&e.joint3d)
   add((e.name||'#'+e.id)+' · Joint 3D nécessite le moteur physique Rapier. Choisis Rapier dans les paramètres du projet avant l’export Web.',e.id);
  if(e.inputActions&&e.inputActions.enabled!==false)for(const error of inspectInputActions(e.inputActions))add((e.name||'#'+e.id)+' · '+error,e.id);
  if(Array.isArray(e.animatorGraph?.layers)&&e.animatorGraph.layers.some(l=>l?.avatarMask&&l.enabled!==false)&&(!e.animationRig||e.animationRig.enabled===false||!e.animationRig.avatar||e.animationRig.avatar.enabled===false))add((e.name||'#'+e.id)+' · masque humanoïde sans Avatar actif.',e.id);
  if(e.animationRig&&e.animationRig.enabled!==false)for(const error of inspectAnimationRig(e.animationRig))add((e.name||'#'+e.id)+' · '+error,e.id);
  if(e.animatorGraph&&e.animatorGraph.enabled!==false)for(const error of inspectAnimatorGraph(e.animatorGraph))add((e.name||'#'+e.id)+' · '+error,e.id);
  if(e.animationStudio&&e.animationStudio.enabled!==false&&e.animationStudio.playOnStart)for(const error of inspectAnimationStudio(e.animationStudio))add((e.name||'#'+e.id)+' · '+error,e.id);
  const components=[...(e.csharpComponents||[]),...(e.csharpComponent?[e.csharpComponent]:[])];
  for(const c of components){
   if(!c||c.enabled===false)continue;
   if(REMOVED_NATIVE_KINDS.has(c.kind))continue;
   if(target==='native'&&nativeComponentKinds.has(c.kind))continue;
   add((e.name||'#'+e.id)+' · '+c.kind+' : '+(nativeComponentKinds.has(c.kind)?'nécessite le runtime C# local ; indisponible dans le jeu Web.':'composant non enregistré dans ce runtime.'),e.id);
  }
  if(e.csharpScript&&e.csharpScript.enabled!==false&&target!=='native'){const source=csharpScriptSource(e.csharpScript,project);if(source.trim())add((e.name||'#'+e.id)+' · script '+e.csharpScript.name+' : '+csharpWebVerdict(source),e.id)}
 }
 return [...issues,...inspectRemovedComponents(entities),...inspectWarScripts(entities,project),...inspectWebScripts(entities,project)];
}
// Languages a project can hold in Script Studio but that only run on the author's PC (local run service).
const LOCAL_ONLY_LANGUAGES={python:'Python',cpp:'C++',c:'C'};
/**
 * Priority 5: Python tools and C / C++ sources never run in Play Web nor in an exported Web game. They do not
 * block anything (they are tools, kept in the project as they are): one warning per script, linked to the
 * objects that list it. Call once per project, with the entities of every scene to look at.
 */
export function inspectLocalOnlyScripts(project,entities=[]){
 const issues=[];
 for(const script of project?.scripts||[]){
  const label=LOCAL_ONLY_LANGUAGES[script?.language];if(!label)continue;
  const name=String(script.name||script.id||'script'),owners=(entities||[]).filter(e=>Array.isArray(e?.scripts)&&e.scripts.includes(script.id));
  const message=name+' : '+label+' s’exécute seulement sur ce PC (Script Studio › Exécuter en local). Ni Play Web ni le jeu exporté ne le lancent : écris ce comportement en WarScript ou en JavaScript.';
  if(owners.length)for(const e of owners)issues.push({severity:'warning',code:'SCRIPT_LOCAL_ONLY',message:(e.name||'#'+e.id)+' · '+message,entityId:e.id,target:'web'});
  else issues.push({severity:'warning',code:'SCRIPT_LOCAL_ONLY',message,entityId:null,target:'web'});
 }
 return issues;
}
/** The C# source Play and export would use: the project's saved script first, as the Web copy does. */
export const csharpScriptSource=(component,project)=>{const saved=project?.scripts?.find(s=>s.id===component?.scriptId&&s.language==='csharp');return String(saved?.source??component?.source??'')};
/**
 * Why a C# script does not run in the Web game. In the editor, the conversion service adds the way out
 * (the Inspector conversion, or the first line that prevents it); the exported player has no converter.
 */
export function csharpWebVerdict(source){
 return 'le C# (.NET) ne s’exécute pas dans le jeu Web ; seul Play C# natif (local, sans export Web) le compile.'+editorServices.csharpConversionHint(source);
}
export function nativePlayEntities(entities){
 return entities.map(e=>({...structuredClone(e),csharpComponents:(e.csharpComponents||[]).filter(c=>c.enabled!==false&&!REMOVED_NATIVE_KINDS.has(c.kind)),...(REMOVED_NATIVE_KINDS.has(e.csharpComponent?.kind)?{csharpComponent:null}:{})}));
}
// The portable C# components that filled Blueprint variables were gameplay components (removed).
export function initializeWebComponents(_entities,_globals){}
export function captureWebComponents(_entities,_globals){}
