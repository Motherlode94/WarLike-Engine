// @ts-check
/** @typedef {import('../../types/scene-object').SceneObject} SceneObject */
/**
 * Frame context handed to WarScript / GDScript by the Play runtime.
 * @typedef {{entities:SceneObject[],mode?:string,keys?:Set<string>,previousKeys?:Set<string>,pressedKeys?:Set<string>,playing?:boolean,[key:string]:any}} ScriptContext
 */
/** @typedef {{id?:string,scriptId?:string,name?:string,source?:string,enabled?:boolean,values?:Record<string,any>,runtime?:any,[key:string]:any}} WarScriptComponent */
/** @typedef {{scripts?:Array<{id:string,language?:string,source?:string}>,[key:string]:any}} ScriptProject */
/** @typedef {{entity:SceneObject,component:WarScriptComponent,clock:{delta:number,elapsed:number},context:ScriptContext,failed:boolean,gd?:boolean,instance?:any,lifecycle?:any,attached:()=>boolean,[key:string]:any}} ScriptEntry */
/** @typedef {{enter:number[],ready:number[],exit:number[]}} GdOrder */
import * as animatorApi from './animator-api.js';
import {selectObjectInteraction} from './object-interaction-targeting.js';
import {activeSelf,setActiveSelf} from './active-hierarchy.js';
import {callTagsScript} from './object-tags.js';
import {callMaterialsScript} from './model-material-colors.js';
import {get3dAsset as materialAsset3d} from '../assets/catalog-3d.js';
import {inputActionDefaults,inputActionPressed} from './input-actions.js';
import {setAnimatorParameter,setAnimatorTrigger,resetAnimatorTrigger,playAnimatorState,crossFadeAnimator,getAnimatorParameter,animatorIsName,animatorStateInfo,setAnimatorSpeed} from './animator-graph.js';
import {compileGDScript,compileWarScript,createWarScriptInstance,warScriptBuiltin,warScriptValue} from '../../script-editor/warscript.js';
import {playParticleSystem,stopParticleSystem,emitParticles} from './particle-system.js';
import {ScriptLifecycle} from './script-lifecycle.js';
import {moveBody2d} from './physics-2d.js';
import {playSound,soundDuration,syncAudioMixer,audioMixerDestination} from './audio.js';
import {sourceSpatialMix,playImportedOneShot,importedClipDuration} from './audio-sources.js';
import {moveBody3d} from './collision-3d.js';
import {callSaveScript,readPersistedField,writePersistedFields} from './script-api-save.js';
import {createUnityApi,unityText,isNative,isEnum,isVector,enumFromNumber} from './script-api-unity.js';
import {emitUiEvent,takeUiEvents,requestUiFocus,resetUiEvents} from './ui-events.js';
import {takeMouseEvents} from './mouse-events.js';
import {referenceFieldsOf} from './script-references.js';
import {setScriptReferenceFields,currentReferenceProject} from './scene-instance.js';
import {entityById} from './entity-lookup.js';
import {touchHierarchy3d} from './transform-hierarchy.js';
import {prefabAsset} from './project-prefabs.js';
import {instantiateObject,destroyObject,prefabRuntime} from './script-api-prefab.js';
import {moveCharacter,simpleMoveCharacter} from './character-controller-3d.js';
import {PREFAB_SCRIPT_CALLS,callPrefabScript} from './script-api-prefab.js';
const prefabCalls=new Set(PREFAB_SCRIPT_CALLS);
import {setBlueprintScriptApi} from './blueprint-script-bridge.js';
import {snapshotWarScriptFields,snapshotScriptValue,restoreScriptValue} from './script-api-oop.js';
import {EVENT_SCRIPT_CALLS,callEventsScript,deliverScriptEvents,beginEventFrame,pendingScriptEvents} from './script-api-events.js';
import {PHYSICS3D_SCRIPT_CALLS,PHYSICS3D_SCRIPT_READS,callPhysics3dScript,readPhysics3dScript} from './script-api-physics-3d.js';
import {SOCKET2D_SCRIPT_CALLS,callSocket2dScript} from './script-api-sockets-2d.js';
import {warAISquadRoles,warAIFormations} from './warai-component.js';
const physicsCalls=new Set(PHYSICS3D_SCRIPT_CALLS),physicsReads=new Set(PHYSICS3D_SCRIPT_READS),socket2dCalls=new Set(SOCKET2D_SCRIPT_CALLS);
const eventCalls=new Set(EVENT_SCRIPT_CALLS);
/**
 * @param {SceneObject} entity
 * @param {string} action
 * @param {Partial<ScriptContext>} [ctx]
 * @returns {{held:boolean,pressed:boolean,released:boolean}}
 */
export function scriptActionState(entity,action,ctx={}){
 const held=inputActionPressed(entity,action,ctx.keys),before=inputActionPressed(entity,action,ctx.previousKeys),edge=inputActionPressed(entity,action,ctx.pressedKeys);
 return {held,pressed:!before&&(held||edge),released:!held&&(before||edge)};
}
/**
 * @param {SceneObject} entity
 * @param {Partial<ScriptContext>} ctx
 */
export function scriptActionStates(entity,ctx){
 const names=new Set([...Object.keys(inputActionDefaults),...Object.keys(entity.inputActions?.customActions||{})]);
 return Object.fromEntries([...names].filter(name=>/^[a-zA-Z][a-zA-Z0-9_-]{0,63}$/.test(name)&&!['constructor','prototype','__proto__'].includes(name)).map(name=>[name,scriptActionState(entity,name,ctx)]));
}
/**
 * @param {WarScriptComponent} component
 * @param {ScriptProject|null|undefined} project
 * @returns {string|undefined}
 */
export const warScriptSource=(component,project)=>project?.scripts?.find(s=>s.id===component.scriptId&&['warscript','gdscript'].includes(s.language||''))?.source??component.source;
/**
 * @param {WarScriptComponent} component
 * @param {ScriptProject|null|undefined} project
 * @returns {any}
 */
export const compileAttachedScript=(component,project)=>{const record=project?.scripts?.find(s=>s.id===component.scriptId);const gd=record?record.language==='gdscript':/\.gd$/i.test(component.name||'');return compiled(warScriptSource(component,project),gd)};
// A script is compiled once per version of its text: the Inspector asks for every script of the scene at each selection,
// and the same script stands on many objects. Each caller gets its own program object (static values live on it).
/** @type {Map<string,any>[]} */
const programs=[new Map(),new Map()];
const COMPILED_LIMIT=256;
/** @param {any} source @param {boolean} gd @returns {any} */
function compiled(source,gd){
 const compile=gd?compileGDScript:compileWarScript;if(typeof source!=='string')return compile(/** @type {any} */(source));
 const cache=programs[gd?1:0];let program=cache.get(source);
 if(program){cache.delete(source);cache.set(source,program)}
 else{program=compile(source);cache.set(source,program);if(cache.size>COMPILED_LIMIT)cache.delete(/** @type {string} */(cache.keys().next().value))}
 return {...program,...(program.$statics?{$statics:{}}:{}),...(program.diagnostics?{diagnostics:[...program.diagnostics]}:{})};
}
/** Fields of an attached script that hold a scene object: every copy of objects asks for them (scene-instance.js).
 * @param {any} component @param {any} [project] @returns {Set<string>} */
export function scriptReferenceFields(component,project=currentReferenceProject()){
 if(!component?.values||typeof component.values!=='object')return new Set();
 try{return referenceFieldsOf(compileAttachedScript(component,project))}catch{return new Set()}
}
setScriptReferenceFields(scriptReferenceFields);
/** C# namespaces a WarScript can name but that do not exist in the Web game. */
export const DOTNET_ROOTS=new Set(['System','Microsoft','UnityEditor','Mono','Windows']);
/**
 * Class names declared by the scripts the game can run (project WarScripts, GDScripts and scripts stored on objects).
 * @param {SceneObject[]|null|undefined} entities
 * @param {ScriptProject|null|undefined} project
 * @returns {Set<string>}
 */
export function projectScriptClassNames(entities,project){
 const names=new Set();const scan=(/** @type {unknown} */source)=>{if(typeof source!=='string')return;for(const m of source.matchAll(/\b(?:class|struct|interface|enum|class_name)\s+([A-Za-z_][A-Za-z0-9_]*)/g))names.add(m[1])};
 for(const record of project?.scripts||[])if(['warscript','gdscript'].includes(record?.language||''))scan(record.source);
 for(const entity of entities||[])for(const component of Array.isArray(entity?.warScripts)?entity.warScripts:[])if(component&&typeof component==='object')scan(warScriptSource(component,project));// malformed entries are reported by inspectWarScripts
 return names;
}
/**
 * @param {SceneObject[]|null|undefined} entities
 * @param {ScriptProject|null|undefined} project
 */
export function inspectWarScripts(entities,project){
 /** @type {Array<{severity:string,entityId:number,message:string}>} */
 const issues=[];
 const known=projectScriptClassNames(entities,project);
 for(const entity of entities||[]){if(!Array.isArray(entity.warScripts)&&entity.warScripts!=null){issues.push({severity:'error',entityId:entity.id,message:'Liste WarScript invalide.'});continue}
  const ids=new Set();for(const component of entity.warScripts||[]){
   if(component?.enabled===false)continue;
   const add=(/** @type {string} */message)=>issues.push({severity:'error',entityId:entity.id,message:(entity.name||'#'+entity.id)+' · '+(component?.name||'WarScript')+' : '+message});
   if(!component||typeof component.scriptId!=='string'||ids.has(component.scriptId)){add('Référence de script absente ou dupliquée.');continue}ids.add(component.scriptId);
   const program=compileAttachedScript(component,project);
   if(!program.ok){for(const d of program.diagnostics)add(d.line+':'+d.column+' · '+d.message);continue}
   for(const [name,at] of Object.entries(program.externalRefs||{})){if(known.has(name))continue;const where=at.line+':'+at.column+' · ';
    if(DOTNET_ROOTS.has(name))add(where+name+'.… : API .NET non disponible dans le jeu Web (fichiers, réseau, processus…). Utilise l’API WarLike (PlayerPrefs, Debug.Log…).');
    else issues.push({severity:'warning',entityId:entity.id,message:(entity.name||'#'+entity.id)+' · '+(component?.name||'WarScript')+' : '+where+name+' : aucun script du projet ne définit cette classe ; l’appel échouera pendant le jeu.'})}
   try{createWarScriptInstance(program,{read(){throw Error('Valeur initiale inconnue.');},call:warScriptBuiltin},{values:component.values||{}})}catch(error){add(error instanceof Error?error.message:String(error))}
  }
 }
 return issues;
}
/**
 * @param {unknown} value
 * @returns {number}
 */
const numeric=value=>{if(typeof value!=='number'||!Number.isFinite(value)||Math.abs(value)>1e8)throw Error('Nombre fini entre −100 000 000 et 100 000 000 attendu.');return value};
/**
 * @param {unknown} value
 * @returns {string}
 */
const key=value=>{if(typeof value!=='string'||!value||value.length>80||['constructor','prototype','__proto__'].includes(value))throw Error('Nom de variable ou de signal invalide.');return value};
/**
 * @param {unknown} value
 * @param {number} min
 * @param {number} max
 * @returns {number}
 */
const bounded=(value,min,max)=>Math.min(max,Math.max(min,numeric(value)));
/**
 * @param {SceneObject} entity
 * @param {ScriptContext} ctx
 * @param {{delta:number,elapsed:number}} clock
 * @param {WarScriptComponent} component
 * @param {any} [scripts] the other scripts of the scene (Unity API)
 */
export function createScriptApi(entity,ctx,clock,component,scripts=null){
 // MonoBehaviour API (GameObject, Rigidbody, Vector3, Physics.Raycast…). A script created with the Unity axes
 // (component.unityAxes) also reads transform.* in Unity's frame: object centre, y up in 2D.
 // PlayerPrefs.* (script-api-unity.js) arrives as « Save.SetInt », older callers as « SetInt »: both mean Save.SetInt.
 if(!ctx.prefs)ctx.prefs=(/** @type {string} */rawName,/** @type {any[]} */args)=>{
  const name=rawName.replace(/^Save\./,'');
  if(name==='Save')return null;
  const typed=/^(Set|Get)(Int|Float|String)$/.exec(name);
  if(typed){const fallback=typed[2]==='String'?'':0;return callSaveScript(ctx,'Save.'+name,typed[1]==='Get'?[args[0],args.length>1?args[1]:fallback]:args)}
  return callSaveScript(ctx,'Save.'+name,args)};
 const unity=createUnityApi({entity,ctx,component:component||{},clock,scripts});
 const unityAxes=component?.unityAxes===true;
 const transformRef=()=>unity.read('transform');
 const unityRead=(/** @type {string} */name)=>{const segs=name.split('.');let v=transformRef();for(const k of segs.slice(1))v=unity.get(v,k);return v};
 const unityWrite=(/** @type {string} */name,/** @type {any} */value)=>{const segs=name.split('.');if(segs.length===2){unity.set(transformRef(),segs[1],value);return}const parent=unity.get(transformRef(),segs[1]);unity.set(parent,segs[2],value);unity.set(transformRef(),segs[1],parent)};
 const three=ctx.mode==='3d',position=()=>({x:entity.x/64,y:three?Number(entity.elevation3d||0):entity.y/64,z:three?entity.y/64:0});
 const gdRotation=(/** @type {string} */name)=>{const m=/^gd\.rotation(Degrees)?(2d|3d)(?:\.([xyz]))?$/.exec(name);if(!m)return null;const [,degrees,dimension,axis]=m;if((dimension==='3d')!==three)throw Error('Rotation GDScript incompatible avec la dimension de la scène.');return {property:'transform.rotation.'+(axis||'z'),factor:degrees?1:Math.PI/180};};
 const cameraConfig=()=>three?(entity.sceneCamera3d||entity.cameraRig):entity.camera2d;
 /** @type {Record<string,[number,number,number]>} */
 const cameraFields={zoom:[.04,5,1],orthographicSize:[.5,100000,360],fieldOfView:[1,179,60],targetId:[0,Number.MAX_SAFE_INTEGER,0]};
 // Camera 2D follow framing (scene-camera-2d.js): dead zone, look-ahead and world bounds, in world units.
 /** @type {Record<string,[number,number,number]>} */
 const cameraFraming2d={deadZoneWidth:[0,100000,0],deadZoneHeight:[0,100000,0],lookAheadX:[-100000,100000,0],lookAheadY:[-100000,100000,0],boundsMinX:[-1e9,1e9,0],boundsMinY:[-1e9,1e9,0],boundsMaxX:[-1e9,1e9,1920],boundsMaxY:[-1e9,1e9,1080]};
 /**
  * @param {string} name
  * @returns {any}
  */
 const read=name=>{
  if(unityAxes&&name.startsWith('transform.'))return unityRead(name);
  const gd=gdRotation(name);if(gd)return read(gd.property)*gd.factor;
  if(name==='gd.visible')return (ctx.entities.find(o=>o.id===entity.godotNode?.visualId&&o.parentId===entity.id&&o.godotVisual===true)||entity).visible!==false;
  if(name==='collision.otherId'||name==='trigger.otherId')return component?.runtime?.physicsContact?.kind===name.split('.')[0]?component.runtime.physicsContact.otherId:0;
  if(name==='collision.otherName'||name==='trigger.otherName')return component?.runtime?.physicsContact?.kind===name.split('.')[0]?component.runtime.physicsContact.otherName:'';
  if(physicsReads.has(name))return readPhysics3dScript(entity,ctx,name);
  if(name==='Time.deltaTime')return clock.delta;if(name==='Time.fixedDeltaTime')return .02;if(name==='Time.time')return clock.elapsed;
  if(name==='transform.position')return position();if(name.startsWith('transform.position.'))return position()[/** @type {'x'|'y'|'z'} */(name.at(-1))];
  if(name.startsWith('transform.rotation.'))return Number(entity[{x:'rotationX3d',y:three?'rotation':'rotationY3d',z:three?'rotationZ3d':'rotation'}[/** @type {'x'|'y'|'z'} */(name.at(-1))]]||0);
  if(name.startsWith('warai.')){
   const field=name.slice(6),agent=/** @type {any} */(entity);
   if(field==='action')return String(agent._waraiAction||'');
   if(field==='role')return String(agent._waraiRole||'');
   if(field==='squadId')return String(agent._waraiSquadId??agent.waraiAgent?.squadId??'');
   if(field==='suppression')return Math.max(0,Math.min(1,Number(agent._waraiSuppression)||0));
   if(field==='suppressed')return agent._waraiSuppressed===true;
   if(field==='targetId'){const id=agent._waraiTargetId;return id===null||id===undefined?0:(Number.isFinite(Number(id))?Number(id):String(id));}
   if(field==='shotsFired')return Number(agent._waraiShotsFired)||0;
   if(field==='lineOfSightClear')return agent._waraiLineOfSightClear===true;
   if(field==='formation')return String(agent._waraiFormation||agent.waraiAgent?.squadFormation||'none');
   if(field==='firingLaneBlocked')return agent._waraiFiringLaneBlocked===true;
   if(field==='patrolIndex')return Number(agent._waraiPatrolIndex)||0;
   if(field==='rescueTargetId'){const id=agent._waraiRescueTargetId;return id===null||id===undefined?0:(Number.isFinite(Number(id))?Number(id):String(id));}
   if(field==='rescuing')return agent._waraiRescuing===true;
   if(field==='shotsHit')return Number(agent._waraiShotsHit)||0;
   throw Error('Propriété WarAI inconnue : '+name);
  }
  if(name==='enabled')return component?.enabled!==false;if(name==='isActiveAndEnabled')return component?.enabled!==false&&entity.enabled!==false;
  if(name==='gameObject.activeSelf')return activeSelf(entity);if(name==='gameObject.activeInHierarchy')return entity.enabled!==false;
  if(name==='gameObject.name')return String(entity.name||'');if(name==='gameObject.id')return entity.id;if(name==='gameObject.active')return activeSelf(entity);
  if(name==='light.intensity')return Number(entity.lightIntensity??1);if(name==='light.enabled')return entity.lightEnabled!==false;
  if(name==='sprite.flipX'||name==='sprite.flipY')return entity[name.slice(7)]===true;
  if(name==='sprite.opacity')return Number(entity.spriteRenderer2d?.opacity??1);
  if(name==='sprite.enabled')return entity.spriteRenderer2d?.enabled!==false;
  if(name==='mesh.visible')return entity.visible!==false;
  if(name.startsWith('camera.')&&Object.hasOwn(cameraFraming2d,name.slice(7))){const field=name.slice(7);return Number(cameraConfig()?.[field]??cameraFraming2d[field][2]);}
  if(name==='camera.boundsEnabled')return cameraConfig()?.boundsEnabled===true;
  if(name.startsWith('camera.')&&Object.hasOwn(cameraFields,name.slice(7))){const field=name.slice(7);return Number(cameraConfig()?.[field]??cameraFields[field][2]);}
  if(name==='camera.mode')return String(cameraConfig()?.mode||(three?'thirdPerson':'follow'));
  if(name==='camera.distance'||name==='camera.height')return Number(cameraConfig()?.[name.slice(7)]??(name==='camera.distance'?4:.75));
  throw Error('Propriété inconnue : '+name);
 };
 /**
  * @param {string} name
  * @param {any} value
  */
 const write=(name,value)=>{
  if(unityAxes&&name.startsWith('transform.')){unityWrite(name,value);return}
  const gd=gdRotation(name);if(gd){write(gd.property,numeric(value)/gd.factor);return}
  if(name==='gd.visible'){warScriptValue('bool',value);const target=ctx.entities.find(o=>o.id===entity.godotNode?.visualId&&o.parentId===entity.id&&o.godotVisual===true)||entity;target.visible=value;return}
  if(name==='transform.position'){warScriptValue('Vector3',value);const x=numeric(value.x),y=numeric(value.y),z=numeric(value.z);entity.x=x*64;if(three){entity.elevation3d=y;entity.y=z*64}else entity.y=y*64;return}
  if(name.startsWith('transform.position.')){const p=position();p[/** @type {'x'|'y'|'z'} */(name.at(-1))]=numeric(value);write('transform.position',p);return}
  if(name.startsWith('transform.rotation.')){entity[{x:'rotationX3d',y:three?'rotation':'rotationY3d',z:three?'rotationZ3d':'rotation'}[/** @type {'x'|'y'|'z'} */(name.at(-1))]]=numeric(value);return}
  if(name==='enabled'){warScriptValue('bool',value);if(!component)throw Error('Composant de script absent.');component.enabled=value;return}
  if(name==='gameObject.active'||name==='gameObject.activeSelf'){warScriptValue('bool',value);setActiveSelf(entity,value);return}
  if(name==='light.intensity'){entity.lightIntensity=bounded(value,0,50);return}
  if(name==='light.enabled'){warScriptValue('bool',value);entity.lightEnabled=value;return}
  if(name.startsWith('sprite.')){
   if(three||!entity.spriteRenderer2d)throw Error('Sprite Renderer 2D absent.');
   const field=name.slice(7);
   if(field==='opacity'){entity.spriteRenderer2d.opacity=bounded(value,0,1);return;}
   warScriptValue('bool',value);
   if(field==='enabled')entity.spriteRenderer2d.enabled=value;
   else if(field==='flipX'||field==='flipY')entity[field]=value;
   else throw Error('Propriété Sprite Renderer inconnue.');
   return;
  }
  if(name==='mesh.visible'){if(!three)throw Error('Mesh Renderer 3D requis.');warScriptValue('bool',value);entity.visible=value;return;}
  if(name.startsWith('camera.')){
   const camera=cameraConfig(),field=name.slice(7);if(!camera)throw Error('Composant caméra absent.');
   if(field==='mode'){if(!(three?['firstPerson','thirdPerson',...(entity.sceneCamera3d?['fixed','follow','isometric','strategy']:[])]:['fixed','follow',...(entity.camera2d?['strategy']:[])]).includes(value))throw Error('Mode caméra invalide.');camera.mode=value;return;}
   if(field==='distance'||field==='height'){if(!three)throw Error('Propriété caméra 3D requise.');camera[field]=bounded(value,field==='height'?-10:.1,100);return;}
   if(Object.hasOwn(cameraFraming2d,field)||field==='boundsEnabled'){
    if(three)throw Error('Propriété de la Camera 2D : '+field+'.');
    if(field==='boundsEnabled'){warScriptValue('bool',value);camera.boundsEnabled=value;return;}
    camera[field]=bounded(value,cameraFraming2d[field][0],cameraFraming2d[field][1]);return;
   }
   if(Object.hasOwn(cameraFields,field)){
    if(three&&field==='zoom'||!three&&field==='fieldOfView')throw Error('Propriété caméra incompatible avec la dimension.');
    if(field==='targetId'){if(!Number.isSafeInteger(value)||value<0||value!==0&&!ctx.entities.some(o=>o!==entity&&o.id===value))throw Error('Cible caméra absente.');camera.targetId=value;return;}
    camera[field]=bounded(value,cameraFields[field][0],cameraFields[field][1]);
    if(!three&&field==='zoom')camera.sizeMode='legacyZoom';
    if(!three&&field==='orthographicSize')camera.sizeMode='orthographic';
    return;
   }
  }
  throw Error('Propriété non modifiable : '+name);
 };
 /**
  * @param {string} name
  * @param {any[]} args
  */
 const call=(name,args)=>{
  if(name.startsWith('Rigidbody.')){
   const rb=/** @type {any} */(three?entity.rigidbody3d:entity.rigidbody2d);
   if(!rb?.enabled)throw Error('Rigidbody actif requis.');
   const op=name.slice(10), axis=op.slice(-1).toLowerCase();
   const factor=(/** @type {string} */a)=>three&&a==='y'?1:64;
   const arity=(/** @type {number} */n)=>{if(args.length!==n)throw Error('Arguments Rigidbody invalides : '+name)};
   if(op==='IsGrounded'){arity(0);return (three?entity.grounded3d:entity.grounded2d)===true}
   if(op==='GetMass'){arity(0);return Math.max(.01,Number(rb.mass)||1)}
   if(/^GetVelocity[XYZ]$/.test(op)){arity(0);if(!three&&axis==='z')throw Error('Axe Z réservé à la 3D.');return Number(rb['v'+axis]||0)/factor(axis)}
   if(rb.kinematic||rb.bodyType==='static'||rb.bodyType==='kinematic')throw Error('Rigidbody dynamique requis.');
   if(/^SetVelocity[XYZ]$/.test(op)){arity(1);if(!three&&axis==='z')throw Error('Axe Z réservé à la 3D.');rb['v'+axis]=bounded(args[0],-1000,1000)*factor(axis);return null}
   if(op==='SetGravityScale'){arity(1);if(three)throw Error('GravityScale disponible en 2D uniquement.');rb.gravityScale=bounded(args[0],0,10);return null}
   if(op==='AddImpulse'||op==='AddForce'){
    arity(three?3:2);const values=args.map(v=>bounded(v,-100000,100000)),mass=Math.max(.01,Number(rb.mass)||1),dt=op==='AddForce'?clock.delta:1;
    for(const [i,a] of (three?['x','y','z']:['x','y']).entries())rb['v'+a]=Math.max(-1000*factor(a),Math.min(1000*factor(a),Number(rb['v'+a]||0)+values[i]*factor(a)*dt/mass));
    return null;
   }
   throw Error('API Rigidbody inconnue : '+name);
  }
  // Names shared by the historical API and Unity: Unity's form when the arguments are Unity values.
  if((name==='Instantiate'||name==='Destroy')&&args.some(isNative))return unity.call(name,args);
  if((name==='Input.GetKey'||name==='Input.GetKeyDown')&&args.some(isEnum))return unity.call(name,args);
  if((name==='transform.Translate'||name==='transform.Rotate')&&(unityAxes||args.some(isVector)))return unity.invoke(transformRef(),name.slice(10),args);
  if(unityAxes&&!three&&(name==='Move'||name==='Rotate')){
   if(name==='Move'){if(args.length!==3)throw Error('Move attend x, y, z en mètres.');const [x,y]=args.map(numeric);moveBody2d(entity,x*64,-y*64,ctx.entities);return null}
   if(args.length===1){entity.rotation=Number(entity.rotation||0)-numeric(args[0]);return null}}
  if(name==='Log'||name==='Debug.Log'){if(args.length!==1)throw Error('Log attend une valeur.');ctx.log?.(unityText(args[0])??(args[0]===null?'Null':String(args[0])),'info',entity);return null}
  if(name.startsWith('Save.')||name.startsWith('JSON.'))return callSaveScript(ctx,name,args);
  if(prefabCalls.has(name))return callPrefabScript(entity,ctx,name,args);
  if(eventCalls.has(name))return callEventsScript(entity,ctx,component,name,args);
  if(physicsCalls.has(name))return callPhysics3dScript(entity,ctx,name,args,clock.delta);
  if(socket2dCalls.has(name))return callSocket2dScript(entity,ctx,name,args);
  if(name==='Scene.Unload'){
   // Scene.Unload("id") : unloads the most recently loaded copy of a scene (SCENE.ADD); refused for the last loaded scene.
   if(args.length!==1||typeof args[0]!=='string')throw Error('Scene.Unload attend l’identifiant d’une scène.');
   const hit=(ctx.scenes?.()||[]).filter((/** @type {any} */i)=>i.sceneId===args[0]).sort((/** @type {any} */x,/** @type {any} */y)=>y.loadOrder-x.loadOrder)[0];
   if(!hit)throw Error('Scène non chargée : '+args[0]);if(!ctx.unloadScene)throw Error('Déchargement de scène indisponible.');
   return ctx.unloadScene(hit.key);
  }
  if(name==='Scene.Load'||name==='Scene.Restart'){
   // Scene.Load("id") replaces the scene (default); Scene.Load("id", "additive") adds it to the loaded ones.
   if(name==='Scene.Load'&&(args.length<1||args.length>2||typeof args[0]!=='string'||args.length===2&&!['single','additive'].includes(args[1]))||name==='Scene.Restart'&&args.length)throw Error('Arguments scène invalides.');
   const id=name==='Scene.Load'?args[0]:ctx.project?.activeSceneId;
   if(!id||!ctx.project?.scenes?.some((/** @type {{id:string}} */s)=>s.id===id))throw Error('Scène introuvable.');
   if(!ctx.requestScene)throw Error('Transition de scène indisponible.');
   return ctx.requestScene(id,name==='Scene.Load'&&args[1]==='additive'?{mode:'additive'}:undefined);
  }
  if(name==='UI.SetText'||name==='UI.SetInteractable'){
   if(args.length!==2||!Number.isSafeInteger(args[0]))throw Error('ID UI et valeur requis.');
   const target=ctx.entities.find(o=>o.id===args[0]),ui=target?.uiElement;
   if(!ui)throw Error('UI Element absent.');
   if(name==='UI.SetText'){if(typeof args[1]!=='string'||args[1].length>4096)throw Error('Texte invalide.');ui.text=args[1];}
   else{warScriptValue('bool',args[1]);ui.interactable=args[1];}
   return null;
  }
  if(name==='Interaction.Find'||name==='Interaction.Distance'){
   if(args.length!==1)throw Error('Portée en mètres requise.');
   const hit=selectObjectInteraction(entity,ctx.entities,{mode:ctx.mode,maxDistance:bounded(args[0],.01,100)});
   return name==='Interaction.Find'?(hit?.entity.id??0):(hit?.distance??-1);
  }
  if(name.startsWith('Audio.')){
   if(!Object.hasOwn(entity,'audioEnabled'))throw Error('Audio Source absent.');
   if(name==='Audio.Play'||name==='Audio.Stop'){if(args.length)throw Error('Aucun argument attendu.');entity.audioEnabled=name==='Audio.Play';return null;}
   // AudioSource.PlayOneShot([clip name], [volumeScale]): one more sound on top, the Audio Source keeps playing.
   // Imported clips (« imported » or the imported file name, as assigned
   // in the Inspector) play the entity's imported buffer through the
   // same spatial/mixer path; catalogue names keep playSound.
   // AudioSource.ClipDuration([clip name]): known length in seconds
   // (imported buffer, recorded buffer, procedural tone), 0 unknown.
   if(name==='Audio.PlayOneShot'||name==='Audio.ClipDuration'){
    const clip=typeof args[0]==='string'&&args[0]?args[0]:entity.audioClip;
    const imported=clip==='imported'||(!!entity.audioFileName&&clip===entity.audioFileName);
    const pitch=Number.isFinite(Number(entity.audioPitch))?Number(entity.audioPitch):1;
    if(name==='Audio.ClipDuration'){
     if(!clip)return 0;
     const seconds=imported?importedClipDuration(entity):soundDuration(clip);
     return seconds/Math.max(.05,Math.min(3,Math.abs(pitch)||1));
    }
    const scale=typeof args[0]==='number'?args[0]:typeof args[1]==='number'?args[1]:1;
    if(!clip)throw Error('PlayOneShot : aucun clip (Audio Clip de l’Audio Source ou nom de son).');
    syncAudioMixer(ctx.project?.audioMixerGroups);
    const mix=entity.audioSpatialModel==='world3d'||Number.isFinite(entity.audioSpatialBlend)?sourceSpatialMix(entity,{mode:ctx.mode,entities:ctx.entities}):{gain:1,pan:0};
    if(entity.audioMuted===true||mix.gain<=0||Number(entity.audioGain??1)<=0||scale<=0)return null;
    const gain=mix.gain*Math.max(0,Math.min(1,Number(entity.audioGain??1)))*Math.max(0,Math.min(1,scale));
    const destination=audioMixerDestination(entity.audioMixerGroup);
    if(imported)playImportedOneShot(entity,{destination,pan:mix.pan,gain,pitch});
    else playSound(clip,{destination,pan:mix.pan,gain,cooldown:0,pitch:Number.isFinite(Number(entity.audioPitch))?Number(entity.audioPitch):1});
    return null;
   }
   if(args.length!==1)throw Error('Un argument attendu.');
   if(name==='Audio.SetVolume'){entity.audioGain=bounded(args[0],0,1);return null;}
   if(name==='Audio.SetSpatial'){warScriptValue('bool',args[0]);entity.audioSpatial=args[0];delete entity.audioSpatialBlend;return null;}
  }
  if(name.startsWith('WarAI.')){
   const method=name.slice(6),agent=/** @type {any} */(entity);
   const arity=(/** @type {number} */min,/** @type {number} */max=min)=>{if(args.length<min||args.length>max)throw Error('Arguments WarAI invalides : '+name)};
   const needComponent=()=>{if(!agent.waraiAgent||typeof agent.waraiAgent!=='object')throw Error('Composant WarAI Agent absent.');return agent.waraiAgent};
   if(method==='GetAction'){arity(0);return read('warai.action')}
   if(method==='GetRole'){arity(0);return read('warai.role')}
   if(method==='GetSquadId'){arity(0);return read('warai.squadId')}
   if(method==='GetTargetId'){arity(0);return read('warai.targetId')}
   if(method==='GetSuppression'){arity(0);return read('warai.suppression')}
   if(method==='IsSuppressed'){arity(0);return read('warai.suppressed')}
   if(method==='HasLineOfSight'){arity(0);return read('warai.lineOfSightClear')}
   if(method==='GetShotsFired'){arity(0);return read('warai.shotsFired')}
   if(method==='GetFormation'){arity(0);return read('warai.formation')}
   if(method==='IsFiringLaneBlocked'){arity(0);return read('warai.firingLaneBlocked')}
   if(method==='GetPatrolIndex'){arity(0);return read('warai.patrolIndex')}
   if(method==='GetRescueTargetId'){arity(0);return read('warai.rescueTargetId')}
   if(method==='IsRescuing'){arity(0);return read('warai.rescuing')}
   if(method==='GetShotsHit'){arity(0);return read('warai.shotsHit')}
   if(method==='SetPatrol'){arity(1);const cfg=needComponent();
    if(typeof args[0]!=='string')throw Error('WarAI.SetPatrol attend les points « x,y ; x,y » en mètres.');
    cfg.patrolPoints=args[0];cfg.patrolEnabled=args[0].trim()!=='';return null;}
   if(method==='SetFormation'){arity(1);const cfg=needComponent();
    if(!warAIFormations.includes(args[0]))throw Error('Formation WarAI invalide : '+args[0]+' (none, line, column, wedge, grid).');
    cfg.squadFormation=args[0];return null;}
   if(method==='SetSquad'){arity(1,2);const cfg=needComponent();
    if(typeof args[0]!=='string'&&!Number.isFinite(Number(args[0])))throw Error('WarAI.SetSquad attend un identifiant d’escouade.');
    cfg.squadId=String(args[0]);
    if(args.length===2){if(!warAISquadRoles.includes(args[1]))throw Error('Rôle WarAI invalide : '+args[1]+' (auto, leader, assault, support, marksman).');cfg.squadRole=args[1];}
    return null;}
   if(method==='SetRole'){arity(1);const cfg=needComponent();
    if(!warAISquadRoles.includes(args[0]))throw Error('Rôle WarAI invalide : '+args[0]+' (auto, leader, assault, support, marksman).');
    cfg.squadRole=args[0];return null;}
   if(method==='SetEnabled'){arity(1);warScriptValue('bool',args[0]);needComponent().enabled=args[0];return null;}
   if(method==='Suppress'){arity(1);const amount=bounded(args[0],0,1);
    agent._waraiSuppression=Math.max(0,Math.min(1,(Number(agent._waraiSuppression)||0)+amount));
    agent._waraiSuppressed=agent._waraiSuppression>=Number(agent.waraiAgent?.suppressionThreshold??0.6);
    return agent._waraiSuppression;}
   if(method==='ClearSuppression'){arity(0);agent._waraiSuppression=0;agent._waraiSuppressed=false;return null;}
   throw Error('Méthode WarAI inconnue : '+name);
  }
  if(name.startsWith('Animator.')){const method=name.slice(9);if(!entity.animatorGraph)throw Error('Composant Animator absent.');
   // One dispatcher for WarScript, JavaScript and C# (animator-api.js): same calls, same meaning, same errors.
   // Results in the same Unity types as in C# (info.fullPathHash, clips[0].clip.name…).
   const shared=animatorApi.callAnimator(entity,method,args);
   if(shared!==animatorApi.ANIMATOR_NOT_HANDLED)return animatorApi.animatorScriptValue(method,shared);
   if(method==='IsName'){if(args.length!==1||typeof args[0]!=='string')throw Error('Animator.IsName attend un nom d’état.');return animatorIsName(entity,args[0]);}
   if(method==='GetNormalizedTime')return animatorStateInfo(entity)?.normalizedTime??0;
   throw Error('Paramètre Animator ou type incompatible.');}// unknown method: same message as before
  // Particle System, same calls from WarScript, JavaScript and TypeScript.
  if(name.startsWith('Tags.'))return callTagsScript(entity,ctx,name.slice(5),args,{setActive:setActiveSelf});
  // Colours per material name of this object's 3D model (a faction, a team, a paint job).
  if(name.startsWith('Materials.'))return callMaterialsScript(entity,name.slice(10),args,e=>materialAsset3d(e.model3dId||e.assetId));
  if(name.startsWith('Particles.')){const method=name.slice(10);if(!entity.particleSystem)throw Error('Composant Particle System absent.');if(method==='Play'){if(args.length)throw Error('Particles.Play n’attend aucun argument.');playParticleSystem(entity);return null}if(method==='Stop'){if(args.length)throw Error('Particles.Stop n’attend aucun argument.');stopParticleSystem(entity);return null}if(method==='Emit'){if(args.length!==1||!Number.isFinite(args[0])||args[0]<1||args[0]>1600)throw Error('Particles.Emit attend un nombre de 1 à 1600.');emitParticles(entity,args[0]);return null}throw Error('Méthode Particles inconnue : '+method)}
  if(name==='gameObject.SetActive'){if(args.length!==1)throw Error('SetActive attend un booléen.');write('gameObject.active',args[0]);return null}
  if(name==='Log'||name==='Debug.Log'){if(args.length!==1)throw Error('Log attend une valeur.');ctx.log?.(String(args[0]),'info',entity);return null}
  if(name==='Get'){if(args.length!==1)throw Error('Get attend un nom.');return ctx.globals[key(args[0])]??0}
  if(name==='Set'){if(args.length!==2||!['number','string','boolean'].includes(typeof args[1]))throw Error('Set attend un nom et une valeur simple.');ctx.globals[key(args[0])]=args[1];return null}
  if(name==='Signal'){if(args.length!==1)throw Error('Signal attend un nom.');ctx.signal?.(key(args[0]),entity.id);return null}
  if(['Input.GetAction','Input.GetActionDown','Input.GetActionUp'].includes(name)){
   if(args.length!==1||typeof args[0]!=='string')throw Error('Input action attend un nom entre guillemets.');
   const action=scriptActionState(entity,args[0],ctx);return action[name==='Input.GetAction'?'held':name==='Input.GetActionDown'?'pressed':'released'];
  }
  if(name==='Input.GetKey'||name==='Input.GetKeyDown'){if(args.length!==1||typeof args[0]!=='string')throw Error('Input attend une touche entre guillemets.');return (name==='Input.GetKey'?ctx.keys:ctx.pressedKeys)?.has(args[0].toLowerCase())||false}
  if(name==='Move'||name==='transform.Translate'){if(args.length!==3)throw Error('Move attend x, y, z en mètres.');const [x,y,z]=args.map(numeric);if(three)moveBody3d(entity,x*64,z*64,y*64,ctx.entities);else moveBody2d(entity,x*64,y*64,ctx.entities);return null}
  if(name==='Rotate'||name==='transform.Rotate'){if(args.length===1){entity.rotation=Number(entity.rotation||0)+numeric(args[0]);return null}if(args.length!==3)throw Error('Rotate attend un angle, ou x, y, z.');for(const [i,axis] of ['x','y','z'].entries())write('transform.rotation.'+axis,read('transform.rotation.'+axis)+numeric(args[i]));return null}
  if(name==='SetVisible'){if(args.length!==1)throw Error('SetVisible attend un booléen.');warScriptValue('bool',args[0]);write('gd.visible',args[0]);return null}
  if(name==='SetLight'){if(args.length!==1)throw Error(name+' attend une valeur.');write('light.enabled',args[0]);return null}
  return warScriptBuiltin(name,args);
 };
 return {read,write,call,unity};
}
// The native entity hierarchy is authoritative. Order GDScript callbacks
// without moving legacy WarScript callbacks relative to each other.
/**
 * @param {SceneObject[]} entities
 * @returns {GdOrder}
 */
export function gdSceneOrder(entities){
 const ids=new Set(entities.map(e=>e.id));
 /** @type {Map<number,number[]>} */
 const children=new Map();
 /** @type {number[]} */
 const roots=[];
 if(ids.size!==entities.length)throw Error('SceneTree : identifiants dupliqués.');
 for(const e of entities){
  if(e.parentId==null||!ids.has(e.parentId))roots.push(e.id);
  else{if(!children.has(e.parentId))children.set(e.parentId,[]);children.get(e.parentId)?.push(e.id);}
 }
 /** @type {number[]} */
 const enter=[],ready=[];const seen=new Set(),stack=roots.slice().reverse().map(id=>({id,exit:false}));
 while(stack.length){const {id,exit}=/** @type {{id:number,exit:boolean}} */(stack.pop());if(exit){ready.push(id);continue;}
  if(seen.has(id))throw Error('SceneTree : cycle de parentage.');seen.add(id);enter.push(id);stack.push({id,exit:true});
  for(const child of (children.get(id)||[]).slice().reverse())stack.push({id:child,exit:false});
 }
 if(seen.size!==ids.size)throw Error('SceneTree : cycle de parentage.');
 return {enter,ready,exit:enter.slice().reverse()};
}
/**
 * @param {ScriptEntry[]} entries
 * @param {number[]} ids
 * @returns {ScriptEntry[]}
 */
function orderGdEntries(entries,ids){
 const rank=new Map(ids.map((id,i)=>[id,i])),gd=entries.filter(e=>e.gd).sort((a,b)=>(rank.get(a.entity.id)??Infinity)-(rank.get(b.entity.id)??Infinity));let i=0;
 return entries.map(e=>e.gd?gd[i++]:e);
}
/**
 * The public state of a script (Inspector, saves, Blueprints) follows its fields. It is copied when somebody reads it,
 * once per change, not after every call of every script.
 * @param {any} entry
 */
const publishFields=entry=>{
 entry.fieldsCopy=null;const {runtime}=entry.component;if(entry.published===runtime)return;entry.published=runtime;
 Object.defineProperty(runtime,'fields',{configurable:true,enumerable:true,get:()=>entry.fieldsCopy??=snapshotWarScriptFields(entry.instance.fields),set:value=>{entry.published=null;Object.defineProperty(runtime,'fields',{configurable:true,enumerable:true,writable:true,value})}});
};
/** The script stops: its last values stay on the component, without a link to the instance (which holds the whole scene). @param {any} entry */
const settleFields=entry=>{const {runtime}=entry.component;if(entry.published&&entry.published===runtime)runtime.fields=runtime.fields;entry.published=null;entry.fieldsCopy=null};
export class WarScriptRuntime {
 constructor(){
  /** @type {Map<WarScriptComponent,ScriptEntry>} */this.instances=new Map();this.elapsed=0;this.fixed=0;
  /** Cache of scriptsApi's entriesOn, per entity id; cleared on adopt / dispose / failure. @type {Map<number,{entity:any,entries:ScriptEntry[]}>} */this.entriesCache=new Map();
  /** @type {ScriptContext|null} */this.context=null;
  /** @type {string[]} */this.errors=[];
  /** @type {GdOrder} */this.gdOrder={enter:[],ready:[],exit:[]};
  /** Static fields shared by every instance of a script class. @type {Map<string,Record<string,any>>} */this.statics=new Map();
  this.crossDepth=0;
  /** Something other than a script may have moved objects since the last run. */this.outside=true;
  /** @type {Array<{id:number,event:string,fn:any,owner:ScriptEntry}>} */this.uiListeners=[];
  /** @type {any} */this.blueprintApi=null}
 /** A component was adopted, disposed or failed: cached entriesOn lists may have changed. */
 bumpEntriesCache(){this.entriesCache.clear()}
 /** The other scripts of the scene, for GetComponent<OtherScript>() and SendMessage. */
 /** @param {ScriptEntry|null} [owner] the script that uses the API (UI listeners belong to it) */
 scriptsApi(owner=null){
  const runtime=this,entries=()=>[...this.instances.values()].filter(e=>!e.failed&&e.instance&&e.attached());
  // The running scripts of one object, read from the object itself (not by walking every script of the scene).
  // Cached per object: a perception scan resolves GetComponent on dozens of candidates per tick,
  // and this list only changes when a component is adopted, disposed or fails — the runtime clears
  // the cache at exactly those points (see bumpEntriesCache).
  const entriesOn=(/** @type {number} */id)=>{const entity=entityById(runtime.context?.entities||[],id);if(!entity||entity._sequenceDestroyed)return [];const cached=runtime.entriesCache.get(id);if(cached&&cached.entity===entity)return cached.entries;const out=/** @type {ScriptEntry[]} */([]);for(const component of entity.warScripts||[]){const e=runtime.instances.get(component);if(e&&!e.failed&&e.instance&&e.entity===entity)out.push(e)}runtime.entriesCache.set(id,{entity,entries:out});return out};
  const entryOf=(/** @type {number} */id,/** @type {string} */script)=>entriesOn(id).find(e=>e.program?.className===script)||null;
  // While the scene starts, a field may name a script further down the hierarchy that is not created yet: it is there all the same.
  const upcoming=(/** @type {number} */id,/** @type {string} */script)=>{const entity=entityById(runtime.context?.entities||[],id);return !!entity&&!entity._sequenceDestroyed&&(entity.warScripts||[]).some((/** @type {any} */c)=>{if(runtime.instances.has(c))return false;try{const p=compileAttachedScript(c,runtime.context?.project);return p.ok&&p.className===script}catch{return false}})};
  const need=(/** @type {number} */id,/** @type {string} */script)=>{const e=entryOf(id,script);if(!e)throw Error('MissingReferenceException : le script '+script+' n’est plus sur l’objet.');return e};
  const cross=(/** @type {()=>any} */fn)=>{if(++runtime.crossDepth>8){runtime.crossDepth--;throw Error('Appels entre scripts trop imbriqués (8).')}try{return fn()}finally{runtime.crossDepth--}};
  const publicField=(/** @type {any} */e,/** @type {string} */name)=>{const f=e.program.fields.find((/** @type {any} */f)=>f.name===name);if(!f)throw Error(e.program.className+' n’a pas de champ '+name+'.');if(!f.public&&!f.property&&!f.static)throw Error(e.program.className+'.'+name+' est privé : ajoute public.');return f};
  return {
   find:(/** @type {number} */id,/** @type {string} */script)=>!!entryOf(id,script)||upcoming(id,script),
   getField(/** @type {number} */id,/** @type {string} */script,/** @type {string} */name){const e=need(id,script);/* Behaviour.enabled of another script, as in Unity */if(name==='enabled')return e.component.enabled!==false;const f=publicField(e,name);return f.static?runtime.staticsOf(script)?.[name]:e.instance.fields[name]},
   setField(/** @type {number} */id,/** @type {string} */script,/** @type {string} */name,/** @type {any} */value){const e=need(id,script);if(name==='enabled'){e.component.enabled=warScriptValue('bool',value);return}const f=publicField(e,name);if(f.readonlyOutside||f.readonly||f.constant)throw Error(script+'.'+name+' est en lecture seule.');const v=warScriptValue(f.type,value,e.program.classes);if(f.static)/** @type {any} */(runtime.staticsOf(script))[name]=v;else e.instance.fields[name]=v},
   call(/** @type {number} */id,/** @type {string} */script,/** @type {string} */name,/** @type {any[]} */args){if(!owner)runtime.enterFromOutside(runtime.context);const e=need(id,script);if(!Object.hasOwn(e.program.methods,name))throw Error(script+' n’a pas de méthode '+name+'.');return cross(()=>{const r=e.instance.run(name,args);publishFields(e);return r})},
   send(/** @type {number} */id,/** @type {string} */method,/** @type {any[]} */args){for(const e of entriesOn(id))if(Object.hasOwn(e.program.methods,method)){const n=e.program.methodSignatures[method].parameters.length;cross(()=>runtime.invoke(e,method,false,args.slice(0,n)))}},
   characterMove(/** @type {any} */o,/** @type {string} */name,/** @type {any} */v){
    const ctx=runtime.context,dt=Math.max(1e-4,Number(runtime.frameDelta)||1/60);
    if(ctx?.mode!=='3d'){moveBody2d(o,v.x*64*(name==='SimpleMove'?dt:1),-(v.y)*64*(name==='SimpleMove'?dt:1),/** @type {any} */(ctx?.entities||[]));return name==='SimpleMove'?true:{$enum:'CollisionFlags',value:'None'}}
    if(name==='SimpleMove')return simpleMoveCharacter(o,v.x,Number(v.z)||0,ctx.entities,dt);
    const flags=Number(moveCharacter(o,v.x,v.y,Number(v.z)||0,ctx.entities,dt))||0;
    return enumFromNumber('CollisionFlags',flags&7)},
   instantiate(/** @type {any} */source,/** @type {number|undefined} */parentId){const ctx=runtime.context;if(!ctx)throw Error('Instantiate indisponible hors Play.');const id=instantiateObject(ctx,source.id,{parentId});const copy=ctx.entities.find(o=>o.id===id);if(!copy)throw Error('Instantiate a échoué.');runtime.adoptAll(ctx.entities.filter(o=>o._spawned));return copy},
   prefab(/** @type {string} */id){const ctx=runtime.context;const asset=ctx?prefabAsset(ctx.entities,ctx.project,id):null;if(ctx&&asset)runtime.adoptAll(ctx.entities.filter(o=>o._prefabPart));return asset},
   destroy(/** @type {any} */o,/** @type {number} */delay){const ctx=runtime.context;if(delay>0){prefabRuntime.timers.push({id:o.id,remaining:Math.min(3600,delay)});return}destroyObject(/** @type {any} */(ctx?.entities||[]),o.id)},
   destroyScript(/** @type {any} */o,/** @type {string} */script){const e=entries().find(e=>e.entity===o&&e.program?.className===script);if(e&&Array.isArray(o.warScripts)){o.warScripts=o.warScripts.filter((/** @type {any} */c)=>c!==e.component);runtime.bumpEntriesCache()}},
   legacy(/** @type {any} */o,/** @type {string} */legacyName,/** @type {any[]} */args){const ctx=runtime.context;if(!ctx)throw Error('Indisponible hors Play.');return createScriptApi(o,ctx,{delta:Number(runtime.frameDelta)||0,elapsed:runtime.elapsed},/** @type {any} */(null)).call(legacyName,args)},
   createPrimitive(/** @type {any} */type){throw Error('GameObject.CreatePrimitive n’est pas encore disponible : duplique un objet de la scène avec Instantiate.')},
   // Unity UI events: button.onClick.AddListener(…), slider.onValueChanged…
   uiListen(/** @type {number} */id,/** @type {string} */event,/** @type {any} */fn){if(!owner)throw Error('AddListener indisponible ici.');if(runtime.uiListeners.length>=512)throw Error('512 écouteurs UI maximum.');runtime.uiListeners.push({id,event,fn,owner})},
   uiUnlisten(/** @type {number} */id,/** @type {string} */event,/** @type {any} */fn){runtime.uiListeners=runtime.uiListeners.filter(l=>!(l.owner===owner&&l.id===id&&l.event===event&&(fn===null||l.fn===fn||!!fn.name&&l.fn.name===fn.name)))},
   // From a script (slider.value = …, onClick.Invoke()): the listeners run at once, as in Unity.
   uiQueue(/** @type {number} */id,/** @type {string} */event,/** @type {any} */value){if(runtime.context)cross(()=>runtime.dispatchUiEvent({id,type:event,value},runtime.context?.entities||[]));else emitUiEvent(id,/** @type {any} */(event),value)},
   uiSelect(/** @type {number} */id){requestUiFocus(id)}
  };
 }
 /** @param {string} className */
 staticsOf(className){return this.statics.get(className)||null}
 /**
  * A public field edited in the Inspector during Play: the running script reads the new value from its next line.
  * Returns false when the script does not run (not started, failed) or has no such field; throws on a wrong type.
  * @param {any} component @param {string} name @param {any} value
  */
 setField(component,name,value){
  const entry=this.instances.get(component),program=/** @type {any} */(entry?.program),field=program?.fields?.find((/** @type {any} */f)=>f.name===name&&f.public&&!f.static);
  if(!entry?.instance||entry.failed||!field)return false;
  entry.instance.fields[name]=Object.hasOwn(program.enums||{},field.type)?value:warScriptValue(field.type,value);
  publishFields(entry);return true;
 }
 /**
  * @param {ScriptEntry} entry
  * @param {any} error
  */
 report(entry,error){entry.failed=true;this.bumpEntriesCache();entry.component.runtime.error=(entry.component.name||'WarScript')+':'+(error.line||1)+':'+(error.column||1)+' · '+error.message;this.errors.push(entry.component.runtime.error);if(this.errors.length>64)this.errors.shift();this.context?.log?.(entry.component.runtime.error,'error',entry.entity)}
 /**
  * @param {ScriptEntry} entry
  * @param {string} method
  * @param {boolean} [cleanup]
  * @param {any[]} [args]
  */
 invoke(entry,method,cleanup=false,args=[]){if(entry.failed&&!cleanup)return;
  // A phase the script does not have (FixedUpdate, LateUpdate…): nothing to run.
  if(entry.published&&entry.published===entry.component.runtime&&entry.program&&!Object.hasOwn(entry.program.methods,method))return;
  try{entry.instance.run(method,args);publishFields(entry)}catch(error){this.report(entry,error)}}
 /**
  * @param {ScriptEntry} entry
  * @param {string} [method]
  */
 phase(entry,method){try{if(method==='activation')entry.lifecycle.refresh();else if(method)entry.lifecycle.run(method);else entry.lifecycle.start()}catch(error){this.report(entry,error)}}
 /** Creates the instance of a script of an object (its fields, not its Awake: the next phase runs it).
  * @param {any} entity @param {WarScriptComponent} component @param {ScriptContext} ctx */
 adopt(entity,component,ctx){
   const clock={delta:0,elapsed:this.elapsed};const created=/** @type {ScriptEntry} */({entity,component,clock,context:{...ctx},failed:false,attached:()=>entityById(created.context.entities,entity.id)===entity&&!entity._sequenceDestroyed&&!!entity.warScripts?.includes(component)});const entry=created;component.runtime??={started:false,fields:{},error:''};component.runtime.error='';
   try{const program=compileAttachedScript(component,ctx.project);if(!program.ok)throw Error('WarScript invalide : '+program.diagnostics.map((/** @type {any} */d)=>d.line+':'+d.column+' '+d.message).join(' ; '));if(program.gdBase&&program.gdBase!=='Node'&&(program.gdBase==='Node3D')!==(ctx.mode==='3d'))throw Error('Type '+program.gdBase+' incompatible avec la scène '+ctx.mode+'.');created.gd=!!program.gdBase;created.program=program;const statics=program.className?(this.statics.get(program.className)||(this.statics.set(program.className,{}),this.statics.get(program.className))):null;created.instance=createWarScriptInstance(program,createScriptApi(entity,created.context,clock,component,this.scriptsApi(created)),{values:component.values||{},saved:component.runtime.started||component.runtime.awakened?component.runtime.fields:null,...(statics?{statics,staticsOf:(/** @type {string} */name)=>this.staticsOf(name)}:{})});this.restorePersisted(created,program);created.lifecycle=new ScriptLifecycle(created,(/** @type {string} */hook,/** @type {boolean} */cleanup)=>this.invoke(created,hook,cleanup));this.instances.set(component,created);
   }catch(error){this.instances.set(component,created);this.report(created,error)}
   this.bumpEntriesCache();
 }
 /** Objects made by a script have their components at once: `Instantiate(soldier).GetComponent<Health>()`. @param {any[]} objects */
 adoptAll(objects){const ctx=this.context;if(ctx)for(const entity of objects)for(const component of entity.warScripts||[])if(!this.instances.has(component))this.adopt(entity,component,ctx)}
 /**
  * @param {ScriptContext} ctx
  */
 sync(ctx){
  this.context=ctx;const live=new Set();
  for(const entity of ctx.entities)for(const component of entity.warScripts||[]){live.add(component);const entry=this.instances.get(component);if(entry)Object.assign(entry.context,ctx);else this.adopt(entity,component,ctx)}
  this.disposeDetached(ctx,entry=>!live.has(entry.component));
  if([...this.instances.values()].some(e=>e.gd&&!e.failed)){
   try{this.gdOrder=gdSceneOrder(ctx.entities);}catch(error){for(const entry of this.instances.values())if(entry.gd&&!entry.failed)this.report(entry,error);}
  }
 }
 // Cleanup is shared between sync and late so a gameplay mutation in the
 // middle of a frame cannot invoke ScriptLifecycle.dispose in flat order.
 /**
  * @param {ScriptContext|null} ctx
  * @param {(entry:ScriptEntry)=>boolean} [detached]
  */
 disposeDetached(ctx,detached=entry=>!entry.attached()){
  const removed=[...this.instances.values()].filter(detached);
  if(removed.length)this.bumpEntriesCache();
  for(const entry of orderGdEntries(removed,this.gdOrder.exit)){
   if(ctx)Object.assign(entry.context,ctx);entry.lifecycle?.dispose();settleFields(entry);this.instances.delete(entry.component);
  }
 }
 /**
  * [Persist] fields (WS.22): a new script starts with the values saved by an earlier session.
  * A script restored from a game save keeps the values of that save.
  * @param {ScriptEntry} entry
  * @param {any} program
  */
 restorePersisted(entry,program){
  const persisted=(program.fields||[]).filter((/** @type {any} */f)=>f.persist);entry.persist=persisted.map((/** @type {any} */f)=>({name:f.name,type:f.type}));entry.persistShadow=new Map();if(!persisted.length)return;
  const restoring=entry.component.runtime?.started||entry.component.runtime?.awakened;
  for(const field of entry.persist){
   if(!restoring){const value=readPersistedField(entry.context,entry.entity.id,field.name,field.type);if(value!==undefined)try{entry.instance.fields[field.name]=warScriptValue(field.type,restoreScriptValue(value),program.classes)}catch{}}
   entry.persistShadow.set(field.name,JSON.stringify(snapshotScriptValue(entry.instance.fields[field.name])));
  }
 }
 /**
  * Saves the [Persist] fields that changed since the last frame, in one write.
  * @param {ScriptContext|null} ctx
  */
 flushPersisted(ctx){
  if(!ctx)return;const changes=[];
  for(const entry of this.instances.values()){if(!entry.persist?.length||!entry.instance)continue;
   for(const field of entry.persist){const value=snapshotScriptValue(entry.instance.fields[field.name]),json=JSON.stringify(value);if(json!==entry.persistShadow.get(field.name)){entry.persistShadow.set(field.name,json);changes.push({entityId:entry.entity.id,field:field.name,fieldType:field.type,value})}}}
  try{writePersistedFields(ctx,changes)}catch(error){this.errors.push('[Persist] '+(error instanceof Error?error.message:String(error)))}
 }
 /**
  * @param {number} dt
  * @param {ScriptContext} ctx
  */
 update(dt,ctx){
  // Blueprints read / write / call this runtime's scripts (blueprint-script-bridge.js).
  this.outside=true;this.enterFromOutside(ctx);
  setBlueprintScriptApi(this.blueprintApi??=this.scriptsApi());
  const delta=Math.min(.1,Math.max(0,Number(dt)||0));this.elapsed+=delta;this.frameDelta=delta;this.sync(ctx);this.fixed+=delta;
  // UI callbacks read this frame's time, including a zero scaled delta at pause.
  for(const entry of this.instances.values()){entry.clock.delta=delta;entry.clock.elapsed=this.elapsed}
  this.dispatchUiEvents(ctx);this.dispatchMouseEvents();
  const entries=[...this.instances.values()],enter=orderGdEntries(entries,this.gdOrder.enter),ready=orderGdEntries(entries,this.gdOrder.ready);
  for(const entry of enter)if(entry.lifecycle){entry.clock.elapsed=this.elapsed;entry.clock.delta=delta;this.phase(entry,'activation')}
  for(const entry of ready)if(entry.lifecycle)this.phase(entry);
  while(delta>0&&this.fixed>=.02-1e-8){this.fixed-=.02;for(const entry of enter)if(entry.lifecycle){entry.clock.delta=.02;this.phase(entry,'FixedUpdate')}}
  for(const entry of enter)if(entry.lifecycle){entry.clock.delta=delta;this.phase(entry,'Update')}
  // Coroutines and Invoke run after Update, like Unity; an inactive GameObject stops them.
  for(const entry of enter){if(!entry.instance?.tick||entry.failed)continue;
   if(entry.entity.enabled===false||!entry.attached()||entry.lifecycle&&!entry.lifecycle.awakened){if(entry.entity.enabled===false&&entry.instance.pending)entry.instance.stopCoroutines();continue}
   try{entry.clock.delta=delta;entry.instance.tick(delta,Number.isFinite(ctx.time?.unscaledDelta)?Math.max(0,ctx.time.unscaledDelta):delta);publishFields(entry)}catch(error){this.report(entry,error)}}
  this.deliverEvents(enter);
  this.markAnimatorMovers();
  this.flushPersisted(ctx);
  this.outside=true;// physics, agents and animations run now
 }
 /** Unity's OnMouse… messages (mouse-events.js) to the scripts of the object, before Update. */
 dispatchMouseEvents(){
  const events=takeMouseEvents();if(!events.length)return;
  for(const [id,method] of events)for(const e of this.instances.values()){if(e.entity.id!==id||e.failed||!e.instance||!Object.hasOwn(e.program?.methods||{},method))continue;if(e.entity.enabled===false||e.component?.enabled===false)continue;try{this.invoke(e,method,false,[]);publishFields(e)}catch(error){this.report(e,error)}}
 }
 /**
  * Unity EventSystem: what the player did on the UI (clicks, new values) runs the Button's « On Click () »
  * list from the Inspector, then the listeners scripts added with AddListener.
  * @param {ScriptContext} ctx
  */
 dispatchUiEvents(ctx){
  const events=takeUiEvents();if(!events.length)return;
  this.uiListeners=this.uiListeners.filter(l=>!l.owner.failed&&l.owner.attached()&&this.instances.get(l.owner.component)===l.owner);
  for(const ev of events.slice(0,64))this.dispatchUiEvent(ev,ctx.entities);
 }
 /**
  * One UI event: the Button's « On Click () » list, then the scripts' listeners.
  * @param {{id:number,type:string,value?:any}} ev @param {any[]} entities
  */
 dispatchUiEvent(ev,entities){
  const target=entities.find(o=>o.id===ev.id);if(!target)return;
  if(ev.type==='click')for(const call of Array.isArray(target.uiElement?.onClick)?target.uiElement.onClick.slice(0,16):[])this.persistentCall(call);
  for(const l of this.uiListeners.slice()){
   if(l.id!==ev.id||l.event!==ev.type||l.owner.failed||!this.uiListeners.includes(l))continue;
   try{l.owner.instance.callLambda(l.fn,['click','pointerEnter','pointerExit'].includes(ev.type)?[]:[ev.value]);publishFields(l.owner)}catch(error){this.report(l.owner,error)}
  }
 }
 /**
  * One entry of a Button's « On Click () » list: a method of a script on another object, with an optional
  * argument converted to the method's parameter type.
  * @param {{targetId?:number,method?:string,argument?:any}} call
  */
 persistentCall(call){
  const id=Number(call?.targetId),method=String(call?.method||'');if(!Number.isSafeInteger(id)||!/^[A-Za-z_][A-Za-z0-9_]{0,63}$/.test(method))return;
  for(const entry of this.instances.values()){
   if(entry.entity.id!==id||entry.failed||!entry.program||!Object.hasOwn(entry.program.methods,method))continue;
   const params=entry.program.methodSignatures[method].parameters,raw=call.argument;let args=/** @type {any[]} */([]);
   // An empty argument is a valid string (a button that clears a label); for numbers and bools it means 0 / false.
   if(params.length&&raw!==undefined&&raw!==null){const t=params[0].type;if(raw!==''||t==='string')args=[t==='int'?Math.trunc(Number(raw)):t==='float'?Number(raw):t==='bool'?raw===true||raw==='true':String(raw)];else args=[t==='bool'?false:0]}
   if(params.length>args.length)continue;
   this.invoke(entry,method,false,args);
  }
 }
 /**
  * WS.24: events emitted this frame reach their handlers after Update, in script order.
  * @param {ScriptEntry[]} entries
  */
 deliverEvents(entries){
  beginEventFrame();
  // No event queued: deliverScriptEvents would return without reading a listener, so the
  // per-frame listener list (one descriptor per running script) is not built at all.
  if(!pendingScriptEvents())return;
  const listeners=entries.filter(e=>e.lifecycle&&e.program).map(entry=>({entry,entity:entry.entity,component:entry.component,get active(){return !entry.failed&&!!entry.lifecycle?.active&&entry.attached()},parameters:(/** @type {string} */m)=>Object.hasOwn(entry.program.methods,m)?entry.program.methodSignatures[m].parameters.length:null}));
  deliverScriptEvents(listeners,(listener,method,args)=>this.invoke(/** @type {any} */(listener).entry,method,false,args),(listener,message)=>this.report(/** @type {any} */(listener).entry,Error(message)));
 }
 /**
  * Physics, agents, animations, JavaScript and Blueprints move objects between two runs of the scripts, without a note
  * (transform-hierarchy.js). The first script that reads after them brings every child back onto its parent, once.
  * @param {ScriptContext|null|undefined} ctx
  */
 enterFromOutside(ctx){if(!this.outside)return;this.outside=false;if(ctx?.mode==='3d'&&Array.isArray(ctx.entities))touchHierarchy3d(ctx.entities)}
 /**
  * @param {{kind:string,stage:string,ownerId:number,otherId:number,otherName:string,dimension?:string}} event
  */
 contact(event){this.enterFromOutside(this.context);
  // 2D messages end in « 2D », as in Unity; 3D ones do not.
  const suffix=event.dimension==='3d'?'':'2D';
  /** @type {Record<string,Record<string,string>>} */
  const hooks={trigger:{enter:'OnTriggerEnter'+suffix,stay:'OnTriggerStay'+suffix,exit:'OnTriggerExit'+suffix},collision:{enter:'OnCollisionEnter'+suffix,stay:'OnCollisionStay'+suffix,exit:'OnCollisionExit'+suffix}};
  const method=hooks[event.kind]?.[event.stage];if(!method)return;
  for(const entry of this.instances.values()){
   if(entry.entity.id!==event.ownerId||!entry.lifecycle||entry.failed)continue;
   entry.lifecycle.refresh();if(!entry.lifecycle.active)continue;
   entry.component.runtime.physicsContact={kind:event.kind,otherId:event.otherId,otherName:event.otherName};
   const takes=entry.program?.methodSignatures?.[method]?.parameters?.length===1;
   /** @type {any[]} */let args=[];if(takes)try{args=[entry.instance.unityContact?.(event)??createUnityApi({entity:entry.entity,ctx:entry.context,component:entry.component,clock:entry.clock,scripts:this.scriptsApi()}).contactArgument(event)]}catch(error){this.report(entry,error);continue}
   try{this.invoke(entry,method,false,args)}finally{delete entry.component.runtime.physicsContact}
  }
 }
 late(){this.outside=true;this.enterFromOutside(this.context);this.disposeDetached(this.context);
  // OnAnimatorMove, as in Unity: after the animation step (root motion computed), every script's before any LateUpdate.
  for(const entry of this.instances.values())if(entry.lifecycle&&entry.attached()&&entry.lifecycle.active&&entry.entity?.animatorGraph&&entry.program?.methods&&Object.hasOwn(entry.program.methods,'OnAnimatorMove'))this.phase(entry,'OnAnimatorMove');
  // Then OnAnimatorIK(layerIndex): the base layer and the « IK Pass » layers; the IK it sets is solved on this frame's pose.
  for(const entry of this.instances.values())if(entry.lifecycle&&entry.attached()&&entry.lifecycle.active&&entry.entity?.animatorGraph&&entry.program?.methods&&Object.hasOwn(entry.program.methods,'OnAnimatorIK'))for(const layer of animatorApi.animatorIkLayers(entry.entity))this.invoke(entry,'OnAnimatorIK',false,[layer]);
  for(const entry of this.instances.values())if(entry.lifecycle){if(!entry.attached()){this.disposeDetached(this.context);continue;}this.phase(entry,'LateUpdate')}this.disposeDetached(this.context)}
 /** Tells the engine which objects have an active script with OnAnimatorMove: their root motion is left to it. */
 markAnimatorMovers(){
  const movers=new Set();for(const entry of this.instances.values())if(entry.lifecycle?.active&&entry.entity?.animatorGraph&&entry.program?.methods&&Object.hasOwn(entry.program.methods,'OnAnimatorMove'))movers.add(entry.entity);
  for(const o of this.animatorMovers||[])if(!movers.has(o))animatorApi.setAnimatorMoveHandler(o,'warscript',false);
  for(const o of movers)animatorApi.setAnimatorMoveHandler(o,'warscript',true);this.animatorMovers=movers;
 }
 stop(){for(const o of this.animatorMovers||[])animatorApi.setAnimatorMoveHandler(o,'warscript',false);this.animatorMovers=new Set();this.flushPersisted(this.context);for(const entry of orderGdEntries([...this.instances.values()],this.gdOrder.exit)){entry.lifecycle?.dispose();settleFields(entry)}this.instances.clear();this.entriesCache.clear();this.elapsed=0;this.fixed=0;this.context=null;this.errors=[];this.gdOrder={enter:[],ready:[],exit:[]};this.statics=new Map();this.crossDepth=0;this.uiListeners=[];resetUiEvents()}
}
export const warScriptRuntime=new WarScriptRuntime();
/**
 * Live public fields of a running script on an entity, or null when the
 * script does not run. Unlike component.runtime.fields (a published copy),
 * these are the instance values the script itself reads next frame: engine
 * systems that write health/identity must write here, not into the copy.
 * @param {any} entity @param {string} className @returns {Record<string,any>|null}
 */
export function warScriptLiveFields(entity,className){
 for(const component of Array.isArray(entity?.warScripts)?entity.warScripts:[]){
  const entry=warScriptRuntime.instances.get(component);
  if(entry&&!entry.failed&&entry.instance&&entry.entity===entity&&entry.program?.className===className)return entry.instance.fields;
 }
 return null;
}
/**
 * Write one live field and republish the public copy. False when the
 * script does not run or declares no such public field.
 * @param {any} entity @param {string} className @param {string} name @param {any} value
 */
export function setWarScriptLiveField(entity,className,name,value){
 for(const component of Array.isArray(entity?.warScripts)?entity.warScripts:[]){
  const entry=warScriptRuntime.instances.get(component);
  if(!entry||entry.failed||!entry.instance||entry.entity!==entity||entry.program?.className!==className)continue;
  const field=(entry.program.fields||[]).find((/** @type {any} */f)=>f.name===name&&f.public&&!f.static);
  if(!field)return false;
  entry.instance.fields[name]=value;
  publishFields(entry);
  return true;
 }
 return false;
}
