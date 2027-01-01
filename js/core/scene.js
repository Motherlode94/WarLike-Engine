// @ts-check
/** @typedef {import('../../types/scene-object').SceneObject} SceneObject */
import {tileAtlasEntity2d} from './tile-atlas-2d.js';
import {placeOnIso2d} from './isometric-2d.js';
import {setSiblingEdge} from './editor-sibling-order.js';
import {createProductionValidationScene} from './production-validation-scene.js';
import {cleanupPlay} from './play-cleanup.js';
import {deleteEntitySubtrees,duplicateEntitySubtrees,reparentEntities,updateEditorEntityHierarchy3d,legacyReferenceMatrix3d} from './scene-graph-v2.js';
import {encodeProjectAssets,restoreProjectAssets} from './portable-assets.js';
import {encodeProjectHdri,restoreProjectHdri} from './project-hdri-assets.js';
import {stopAnimationEditorPreviews} from './animation-clips.js';
import {inspectorMetadata} from './inspector-model.js';
import {normalizeMaterialColors} from './model-material-colors.js';
import {canonicalScene,runtimeEntities} from './scene-contract.js';
import {repairLegacySceneEntities} from './legacy-scene-repair.js';
import {portableGaiaSceneEntity} from './gaia-scene-portability.js';
import {startRuntimeSession,stopRuntimeSession} from './runtime-session.js';
import {inspectRuntimeCompatibility} from './runtime-capabilities.js';
import {gameProject,freshGameProject,restoreGameProject} from './game-project.js';
import {inspectGraph,applyGraph} from './blueprint-graph.js';
import {inspectBlueprintGame} from './blueprint-validation.js';
import {resetEngineDiagnostics,stopEngineDiagnostics} from './engine-diagnostics.js';
import {resetSequences,sequenceEntries} from './logic-sequences.js';
import {prefab3d,get3dAsset} from '../assets/catalog-3d.js';
import {workspace,workspacePayload,restoreWorkspaces,captureWorkspace} from './workspaces.js';
import {lighting} from './lighting.js';
import {humanoidClips} from '../assets/humanoid-rigs.js';
import {animationClips} from '../assets/catalog.js';
import {resetGame} from './play-2d.js';
import {getAsset} from '../assets/catalog.js';
import {state,notify,replaceEntities} from './state.js';
import {solidCollider2d} from './physics-2d.js';
import {defaultBoxCollider2d} from './unity-physics-2d.js';
import {record,renderHistory} from './history.js';
import {setCamera} from './camera.js';
import {planEditorCreation} from './editor-creation-plan.js';
/** @param {SceneObject} item @param {string} label */
function commitCreatedEntity(item,label){
 const plan=planEditorCreation(state.entities,item.id+1,[item],item.id);
 replaceEntities(plan.entities,'scene');state.nextId=plan.nextId;state.selected=plan.selected;record(label);notify();
}
export function addEntity(type='object'){if(state.playing)return;const id=state.nextId;commitCreatedEntity({id,name:(type==='player'?'Player ':type==='character'?'Character ':'Object ')+id,type,x:80+id*20,y:80+id*15,w:type==='character'?64:type==='player'?38:64,h:type==='character'?96:type==='player'?38:64,color:type==='player'?'#41cdb5':'#8195ef',...(type==='character'?{skin:'scout',animation:'idle'}:{})},'Créer '+type)}
/**
 * The scene object a 2D catalog asset creates (not added to the scene), or null for an unknown asset.
 * @param {string} assetId
 * @param {number} id
 * @returns {SceneObject|null}
 */
export function prefab2dEntity(assetId,id){
 const asset=getAsset(assetId);if(!asset)return null;
 const tilemap=tileAtlasEntity2d(asset,id);if(tilemap)return tilemap;
 /** @type {SceneObject} */
 const item={id:0,x:0,y:0};Object.assign(item,{id,name:asset.name+' '+id,type:'prefab',assetId:asset.id,x:120+(id%10)*25,y:100+(id%7)*25,w:asset.width,h:asset.height,color:'#6f9eaf',animation:asset.kind==='effect'?'loop':'idle',animationSpeed:1,animationPreview:false,animationAuto:false});
 if(solidCollider2d(item))item.boxCollider2d=defaultBoxCollider2d();
 return item;
}
/**
 * @param {string} assetId
 * @param {{position?:{x:number,y:number}|null}} [options]
 */
export function addPrefab(assetId,{position=null}={}){
 if(state.playing)return;const asset=getAsset(assetId);if(!asset)return;
 const id=state.nextId;const item=/** @type {SceneObject} */(prefab2dEntity(assetId,id));
 if(position&&Number.isFinite(position.x)&&Number.isFinite(position.y)){item.x=Math.round(position.x-(item.w||0)/2);item.y=Math.round(position.y-(item.h||0)/2)}
 // Dropped on an isometric tilemap: its foot stands on the centre of the diamond under it.
 placeOnIso2d(item,state.entities);
 commitCreatedEntity(item,'Ajouter '+asset.name);
}
export function addLight(type='point'){
 if(state.playing)return;
 const id=state.nextId;commitCreatedEntity({id,name:type==='spot'?'Spot Light':'Point Light',type:'object',x:320,y:220,w:28,h:28,elevation3d:2.5,color:'#ffe5a3',
 lightType:type,lightEnabled:true,lightColor:type==='spot'?'#d7eaff':'#ffcd8a',lightIntensity:3,lightRange:13,lightAngle:45,rotation:0},'Ajouter '+type+' light');
}
export function addAudioEmitter(){
 if(state.playing)return;
 const id=state.nextId;commitCreatedEntity({id,name:'Audio Source',type:'object',x:410,y:260,w:28,h:28,elevation3d:1,color:'#84dcee',collision3d:false,visible:false,
 audioEnabled:true,audioClip:'vehicle',audioGain:.55,audioRange:18,audioInterval:3,audioLoop:true,audioSpatial:true},'Ajouter Audio Source');
}
export function deleteSelected(){
 if(state.playing||!state.selected.length)return;
 const result=deleteEntitySubtrees(state.entities,state.selected);
 if(!result.removed.size)return;
 replaceEntities(result.entities,'scene');
 state.selected=[];
 record('Supprimer '+result.removed.size+' objet(s) et enfants');notify();
}
/**
 * @param {number} id
 * @param {number|null} parentId
 */
export function reparentSelected(id,parentId){
 if(state.playing)throw Error('Impossible de déplacer la hiérarchie pendant Play');
 const current=state.entities.find(o=>o.id===id);
 if(!current)throw Error('GameObject absent');
 if((current.parentId??null)===(parentId??null))return false;
 // Build the current absolute world transform *before* touching parent IDs.
 // Keep world when placing an object under a new hierarchy branch.
 let world=null;
 if(workspace.mode==='3d')world=updateEditorEntityHierarchy3d(state.entities).get(id);
 const next=reparentEntities(state.entities,id,parentId);
 if(world){
  const moved=next.find((/** @type {SceneObject} */o)=>o.id===id);
  delete moved.localMatrix3d;
  moved.worldMatrix3d=[...world];
  moved.matrixReference3d=legacyReferenceMatrix3d(moved);
 }
 replaceEntities(next,'scene');
 if(world)updateEditorEntityHierarchy3d(state.entities);
 record('Changer le parent de '+current.name);
 notify();return true;
}
export {togglePlay} from './play-session.js';

export async function exportScene(){if(state.playing)return;stopAnimationEditorPreviews();const payload=/** @type {Record<string,any>} */({version:5,...workspacePayload(),entities:structuredClone(state.entities),scene:canonicalScene(state.entities,{id:gameProject.activeSceneId}),camera:structuredClone(state.camera),lighting:{hour:lighting.hour,speed:lighting.speed,dayNight:lighting.dayNight,sunEnabled:lighting.sunEnabled,sunIntensity:lighting.sunIntensity,ambient:lighting.ambient}});payload.importedAssets=await encodeProjectAssets(payload);payload.environmentHdri=await encodeProjectHdri(gameProject.id);const json=JSON.stringify(payload,null,2),url=URL.createObjectURL(new Blob([json],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='warlike-scene.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1500)}
// Import preserves explicit configuration; the model category never creates it.
/** @param {SceneObject} o */
function legacyPrefabProperties(o){
 const fields=['hp','aiSpeed','detectionRadius','behavior','elementEnabled','elementValue','elementDamage','elementRadius','elementTargetX','elementTargetY','elementKey','elementCooldown','elementUsed','buildState','constructionProgress','buildHp','buildMaxHp','buildLevel','buildTeam','buildPowered','buildCollision','buildProduction','buildTime','buildQueue','buildTimer','buildGrid','houseDoorOpen','houseDoorProgress','houseLightsOn','weaponClass','weaponDamage','weaponInterval','weaponRange','weaponOwner','maxSpeed','acceleration','brakeForce','turnRate','drag','collisionRadius','reverseRatio','traction','steeringResponse'];
 return {assetId:getAsset(o.assetId)?.id||'crate',animation:typeof o.animation==='string'?o.animation:'idle',animationSpeed:Number.isFinite(o.animationSpeed)&&o.animationSpeed>0?o.animationSpeed:1,animationPreview:!!o.animationPreview,...Object.fromEntries(fields.filter(k=>Object.hasOwn(o,k)&&['number','boolean','string'].includes(typeof o[k])).map(k=>[k,o[k]]))};
}
/** @param {Blob} file */
export async function importScene(file){if(state.playing)throw Error('Arrêter Play avant import');if(!file)throw Error('Aucun fichier');const data=JSON.parse(await file.text());if(data.schema==='warlike.scene.v2')data.entities=runtimeEntities(data);else if(!Array.isArray(data.entities)&&data.scene?.schema==='warlike.scene.v2')data.entities=runtimeEntities(data.scene);if(!Array.isArray(data.entities)||data.entities.length>10000)throw Error('Format de scène invalide');await restoreProjectAssets(data.importedAssets??data.importedModels);if(Object.hasOwn(data,'environmentHdri')){await restoreProjectHdri(gameProject.id,data.environmentHdri);window.dispatchEvent(new CustomEvent('warlike:hdri-project',{detail:{projectId:gameProject.id}}))}const ids=new Set();let next=1;const parsed=data.entities.map((/** @type {any} */o)=>{if(!o||!['object','player','character','prefab','mesh3d','road','road-junction','terrain3d','water'].includes(o.type)||typeof o.name!=='string'||(!['road','road-junction','terrain3d','water'].includes(o.type)&&(typeof o.color!=='string'||!/^#[0-9a-f]{6}$/i.test(o.color)||!['x','y','w','h'].every(k=>Number.isFinite(o[k]))||o.w<=0||o.h<=0)))throw Error('Objet invalide');let id=Number.isSafeInteger(o.id)&&o.id>0&&!ids.has(o.id)?o.id:next;while(ids.has(id))id++;ids.add(id);next=Math.max(next,id+1);const gaia=portableGaiaSceneEntity(o,id);if(gaia)return gaia;return{...inspectorMetadata(o),...Object.fromEntries(['localMatrix3d','worldMatrix3d','matrixReference3d'].filter(k=>Array.isArray(o[k])&&o[k].length===16&&o[k].every(Number.isFinite)).map(k=>[k,[...o[k]]])),id,name:o.name.slice(0,100),type:o.type,x:o.x,y:o.y,w:o.w,h:o.h,color:o.color,colorCustomized:o.colorCustomized===true,rotation:Number.isFinite(o.rotation)?o.rotation:0,...(typeof o.collision3d==='boolean'?{collision3d:o.collision3d}:{}),...(typeof o.solid3d==='boolean'?{solid3d:o.solid3d}:{}),...(Number.isFinite(o.depth3d)&&o.depth3d>0?{depth3d:o.depth3d}:{}),...(typeof o.spriteDataUrl==='string'&&o.spriteDataUrl.startsWith('data:image/png;base64,')&&o.spriteDataUrl.length<=1500000?{spriteDataUrl:o.spriteDataUrl}:{}),...(normalizeMaterialColors(o.materialColors)?{materialColors:normalizeMaterialColors(o.materialColors)}:{}),...(Number.isFinite(o.materialRoughness)?{materialRoughness:Number.isFinite(o.materialRoughness)?Math.max(.04,Math.min(1,o.materialRoughness)):.7}:{}),...(Number.isFinite(o.materialMetallic)?{materialMetallic:Number.isFinite(o.materialMetallic)?Math.max(0,Math.min(1,o.materialMetallic)):0}:{}),...Object.fromEntries(['blueprintOverrides','blueprintVariables','threatIntel','weaponSystem','cameraRig','uiCanvas','uiRect','uiElement','fpsController','worldPoliceConfig','worldInfectedConfig','animationMap'].filter(key=>o[key]&&typeof o[key]==='object'&&!Array.isArray(o[key])).map(key=>[key,structuredClone(o[key])])),...(typeof o.aiFaction==='string'?{aiFaction:o.aiFaction.slice(0,40)}:{}),...(Number.isSafeInteger(o.aiTargetId)&&o.aiTargetId>0?{aiTargetId:o.aiTargetId}:{}),...(Array.isArray(o.tags)?{tags:o.tags.filter((/** @type {unknown} */tag)=>typeof tag==='string').slice(0,128).map((/** @type {string} */tag)=>tag.slice(0,60))}:{}),...(Number.isFinite(o.hp)?{hp:o.hp}:{}),...(o.stats&&typeof o.stats==='object'&&!Array.isArray(o.stats)?{stats:structuredClone(o.stats)}:{}),...(o.inventory&&typeof o.inventory==='object'&&!Array.isArray(o.inventory)?{inventory:structuredClone(o.inventory)}:{}),...(o.ai&&typeof o.ai==='object'&&!Array.isArray(o.ai)?{ai:structuredClone(o.ai)}:{}),...(o.controller3d&&typeof o.controller3d==='object'&&!Array.isArray(o.controller3d)?{controller3d:structuredClone(o.controller3d)}:{}),...Object.fromEntries(['lifeSim','lifeState','lifeNpc','lifePlace','company','companyUnit','companyBase','companyCover','battlefield','vehicleConfig','vehicleWeapon','collider3d','joint3d','adventure','adventureInteractable','survival','survivalState','survivalNode','survivalWorld','survivalThreat','animatorGraph','animationStudio','animationRig','animatorParameters','collider2d','rigidbody2d','joint2d','effector2d','controller2d','superhero','heroState','rpgProgression','fxEmitter','simulationNode','tacticalUnit','rtsOrder','trafficAI'].filter(k=>o[k]&&typeof o[k]==='object'&&!Array.isArray(o[k])).map(k=>[k,structuredClone(o[k])])),...(o.rigidbody3d&&typeof o.rigidbody3d==='object'&&!Array.isArray(o.rigidbody3d)?{rigidbody3d:structuredClone(o.rigidbody3d)}:{}),...(Array.isArray(o.csharpComponents)?{csharpComponents:structuredClone(o.csharpComponents.filter((/** @type {any} */c)=>c&&typeof c.kind==='string').slice(0,64))}:{}),...(o.csharpScript&&typeof o.csharpScript.name==='string'&&typeof o.csharpScript.source==='string'?{csharpScript:{...(typeof o.csharpScript.enabled==='boolean'?{enabled:o.csharpScript.enabled}:{}),...(o.csharpScript.values&&typeof o.csharpScript.values==='object'?{values:structuredClone(o.csharpScript.values)}:{}),name:o.csharpScript.name.slice(0,64),source:o.csharpScript.source.slice(0,1048576),...(typeof o.csharpScript.scriptId==='string'?{scriptId:o.csharpScript.scriptId}:{})}}:{}),...(Array.isArray(o.webScripts)?{webScripts:structuredClone(o.webScripts)}:{}),...(Array.isArray(o.warScripts)?{warScripts:structuredClone(o.warScripts)}:{}),...(Array.isArray(o.scripts)?{scripts:o.scripts.filter((/** @type {unknown} */id)=>typeof id==='string')}:{}),...(Array.isArray(o.blueprintVariables)?{blueprintVariables:structuredClone(o.blueprintVariables)}:{}),...(typeof o.sceneObjectId==='string'?{sceneObjectId:o.sceneObjectId}:{}),...(Number.isSafeInteger(o.parentId)?{parentId:o.parentId}:{}),...(Array.isArray(o.sequences)?{sequences:structuredClone(o.sequences.slice(0,32))}:{}),...(o.sequence&&typeof o.sequence==='object'?{sequence:structuredClone(o.sequence)}:{}),elevation3d:Number.isFinite(o.elevation3d)?o.elevation3d:0,...(o.type==='mesh3d'?{assetId:get3dAsset(o.assetId)?.id||'primitive-cube',meshShape:get3dAsset(o.assetId)?.shape||'cube',depth3d:Number.isFinite(o.depth3d)?o.depth3d:64,collision3d:o.collision3d!==false,...(typeof o.playable3d==='boolean'?{playable3d:o.playable3d}:{}),...(typeof o.model3dId==='string'&&get3dAsset(o.model3dId)?{model3dId:o.model3dId}:{}),rotation:Number.isFinite(o.rotation)?o.rotation:0}:{}),...Object.fromEntries(Object.entries(o).filter(([key,value])=>["rotationX3d","rotationZ3d","lightType","lightEnabled","lightColor","lightIntensity","lightRange","lightAngle","audioEnabled","audioClip","audioGain","audioRange","audioInterval","audioLoop","audioSpatial","audioDoppler","audioFileName","visible","collision3d","solid2d","editorHidden","hideLabelInPlay","hierarchyGroup","animationAuto","animation3dClip","animationLoop","animationPreview","animationSpeed"].includes(key)&&['string','number','boolean'].includes(typeof value))),...(o.gameMode&&typeof o.gameMode==='object'?{gameMode:structuredClone(o.gameMode)}:{}),...(Number.isInteger(o.team)?{team:o.team}:{}),...(o.logic&&typeof o.logic==='object'?{logic:structuredClone(o.logic)}:{}),...(o.dialogue&&typeof o.dialogue==='object'?{dialogue:structuredClone(o.dialogue)}:{}),...Object.fromEntries(['horrorAiConfig','horrorHideConfig','horrorFearConfig'].filter(k=>o[k]&&typeof o[k]==='object'&&!Array.isArray(o[k])).map(k=>[k,structuredClone(o[k])])),...(o.type==='character'?{skin:['scout','soldier'].includes(o.skin)?o.skin:'scout',animation:(animationClips.includes(o.animation)||humanoidClips(o.assetId||'').includes(o.animation))?o.animation:'idle',animationSpeed:Number.isFinite(o.animationSpeed)&&o.animationSpeed>0?o.animationSpeed:1,animationPreview:!!o.animationPreview}:{}),...(o.type==='prefab'?legacyPrefabProperties(o):{})}});if(data.lighting&&typeof data.lighting==='object'){
 for(const key of ['hour','speed','sunIntensity','ambient'])if(Number.isFinite(data.lighting[key]))lighting[key]=data.lighting[key];
 for(const key of ['dayNight','sunEnabled'])if(typeof data.lighting[key]==='boolean')lighting[key]=data.lighting[key];
 }
 // Components declared in the registry (Unity standard components, UI controls,
 // 2D joints, Character Select…) are plain JSON on the object: keep them, as
 // the Hub save does. Only registered IDs are accepted, never arbitrary keys.
 const {carryRegisteredComponents}=await import('./component-import.js');
 data.entities.forEach((/** @type {any} */source,/** @type {number} */index)=>carryRegisteredComponents(source,parsed[index]));
 repairLegacySceneEntities(parsed);
 replaceEntities(parsed,'scene');import('../assets/real-models-3d.js').then(m=>m.prefetchSceneModels(parsed)).catch(()=>{});state.nextId=next;state.selected=parsed.length?[parsed[0].id]:[];setCamera(data.camera);if(data.workspaces)restoreWorkspaces(data,true);
 const openingView=/** @type {any} */(state.camera)?.editorView3d;
 if(workspace.mode==='3d'&&openingView){
  const {restoreEditorView3d,view3d}=await import('./viewport-3d-shared.js');
  restoreEditorView3d(view3d,openingView);
 }
 record('Importer scène');notify()}

// Hierarchy > Set as first / last sibling: one undoable edit.
/** @param {'first'|'last'} edge */
export function setSelectedSiblingEdge(edge){
 if(state.playing)throw Error('Impossible de réordonner la hiérarchie pendant Play');
 const result=setSiblingEdge(state.entities,[...state.selected],edge,{mode:workspace.mode});
 if(!result.changed)return false;
 replaceEntities(result.entities,'scene');state.selected=result.selected;
 record(edge==='first'?'Placer en premier frère':'Placer en dernier frère');notify();return true;
}
export function duplicateSelected(){
 if(state.playing||!state.selected.length)return;
 // Unity duplicates in place; the copy is selected so it can be moved.
 const result=duplicateEntitySubtrees(state.entities,state.selected,state.nextId,{offset:0});
 if(!result.selected.length)return;
 replaceEntities(result.entities,'scene');state.selected=result.selected;state.nextId=result.nextId;
 record('Dupliquer '+result.selected.length+' objet(s) avec leurs enfants');
 notify();
}

export function loadAuthoredDemo(kind='town'){
 if(state.playing)return false;
 /** @type {Record<string,(mode:string)=>any>} */const builders={productionlab:createProductionValidationScene};
 const build=Object.hasOwn(builders,kind)?builders[kind]:null;if(!build)throw Error('Scène démo inconnue.');
 const demo=build(workspace.mode);record('Avant changement de scène démo');
 Object.assign(state,{entities:demo.entities,selected:demo.selected,nextId:demo.nextId,demoGuide:demo.guide});
 setCamera(demo.camera||{x:0,y:0,zoom:.8});
 record('Scène démo · '+kind);notify();return true;
}
export function load3dBetaDemo(kind='town'){
 if(state.playing||workspace.mode!=='3d')return false;
 return loadAuthoredDemo(kind);
}
