#!/usr/bin/env node
// WarLike Originals · Prefabs and Animator Controllers of the animated characters, soldiers and creatures.
// For every animated model of the three catalogues this writes, in js/assets/warlike-prefabs.js:
//  - an Animator Controller in the engine's project format ({id, name, revision, graph}), built by the engine's own
//    character template from the model's real clips (names, durations and loop flags read in its GLB), then
//    completed with one state per remaining clip. Models with the same clips share one controller;
//  - a native prefab ({components:{type:'mesh3d', model3dId, animatorGraph…}}) that carries its own copy of it.
// Nothing here is gameplay: the controller exposes parameters, the creator's scripts set them.
//   node scripts/assets/build-warlike-prefabs.mjs          write
//   node scripts/assets/build-warlike-prefabs.mjs --check  fail when the file is stale
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
import {createCharacterAnimatorGraph} from '../../js/core/animator-model-template.js';
import {inspectAnimatorGraph} from '../../js/core/animator-graph.js';
import {warlikeCharacterModels3d} from '../../js/assets/warlike-characters.js';
import {warlikeMilitaryModels3d} from '../../js/assets/warlike-military.js';
import {warlikeCreatureModels3d} from '../../js/assets/warlike-creatures.js';
const root=fileURLToPath(new URL('../../',import.meta.url)),OUT='js/assets/warlike-prefabs.js';
/** Clips of a GLB as the kits wrote them: name, duration in seconds (last key), loop flag (animation.extras.loop). */
export function glbClips(url){const b=readFileSync(join(root,url.replace(/^\.\//,''))),j=JSON.parse(b.subarray(20,20+b.readUInt32LE(12)).toString('utf8'));
 return (j.animations||[]).map(a=>({name:a.name,loop:a.extras?.loop===true,duration:+Math.max(.05,...a.samplers.map(s=>j.accessors[s.input].max?.[0]||0)).toFixed(4)}))}
const param=name=>name[0].toLowerCase()+name.slice(1);
// Speeds (metres per second) at which the locomotion blend reaches each gait, when the model has it.
const GAITS=[['Sprint',8]];
/**
 * Controller graph of a character or creature. The core (Locomotion blend of Idle, Walk and Run on « speed », Jump,
 * Attack, Death, driven by the parameters the engine measures: speed, grounded, vertical, attacking, dead) comes from
 * the engine's template. Every other body clip gets its own state: a Bool for loops and held poses (crouch, aim,
 * carry…), a Trigger for one-shots (interact, hit, roar…) which return to Locomotion when they end, a Trigger without
 * return for death variants. Facial clips (Face_*) are not states: they stay plain clips, to play over the body.
 */
export function characterAnimatorGraph(clips){const body=clips.filter(c=>!c.name.startsWith('Face_')),{graph,mapping}=createCharacterAnimatorGraph(body.map(c=>({name:c.name,duration:c.duration})));
 graph.profileId='warlike-originals-character';const used=new Set(Object.values(mapping).map(m=>m.name)),motion=graph.states.find(s=>s.id===graph.entry),byName=Object.fromEntries(body.map(c=>[c.name,c]));
 for(const s of graph.states){const c=byName[s.clip];if(c){s.duration=c.duration;s.loop=s===motion?true:c.loop}}
 for(const [name,threshold] of GAITS)if(byName[name]&&motion.blend&&!used.has(name)){motion.blend.push({clip:name,threshold});used.add(name)}
 const extra=body.filter(c=>!used.has(c.name));
 extra.forEach((c,i)=>{const id=param(c.name),death=/^Death/.test(c.name);graph.states.push({id,name:c.name,clip:c.name,loop:c.loop,speed:1,duration:c.duration,x:960+(i%3)*240,y:10+Math.floor(i/3)*130,events:[]});
  if(c.loop&&!death){graph.parameters.push({name:id,type:'bool',default:false});graph.transitions.push({from:'*',to:id,conditions:[{parameter:'dead',operator:'==',value:false},{parameter:id,operator:'==',value:true}],blend:.18},{from:id,to:graph.entry,conditions:[{parameter:id,operator:'==',value:false}],blend:.18})}
  else{graph.parameters.push({name:id,type:'trigger',default:false});graph.transitions.push({from:'*',to:id,conditions:[{parameter:id,operator:'trigger'}],blend:.12});if(!death)graph.transitions.push({from:id,to:graph.entry,conditions:[],hasExitTime:true,exitTime:1,blend:.18})}});
 // Death wins over everything: it is tested first.
 graph.transitions.sort((a,b)=>(b.to==='death')-(a.to==='death'));
 const errors=inspectAnimatorGraph(graph);if(errors.length)throw Error('Animator Controller invalide : '+errors.join(' '));return graph}
const prefab=e=>({id:e.id+'-prefab',name:e.name,mode:'3d',version:1,components:{type:'mesh3d',assetId:e.id,model3dId:e.id,meshShape:'glb',x:0,y:0,w:e.placeSize[0],h:e.placeSize[1],depth3d:e.placeSize[2],elevation3d:0,rotation:0,color:'#ffffff',animationAuto:false,animationPreview:false,collision3d:false,
 collider3d:{enabled:false,shape:'capsule',width:+((e.collider?.radius??e.placeSize[2]/128)*2).toFixed(2),height:+(e.collider?.height??e.placeSize[1]/64).toFixed(2),depth:+((e.collider?.radius??e.placeSize[2]/128)*2).toFixed(2),offsetX:0,offsetY:0,offsetZ:0}},validation:{nativeFormat:true,visual:false,physics:false,scaleCalibrated:true}});
export function buildPrefabs(){const controllers=new Map(),models=[];
 for(const [catalogue,list] of [['warlike-characters',warlikeCharacterModels3d],['warlike-military',warlikeMilitaryModels3d],['warlike-creatures',warlikeCreatureModels3d]])for(const e of list){if(!e.animationClips?.length||e.variantOf&&e.taxonomy?.lod)continue;
  const clips=glbClips(e.url);if(clips.map(c=>c.name).join()!==e.animationClips.join())throw Error(e.id+' : les clips du GLB ne sont pas ceux du catalogue');
  const key=JSON.stringify(clips.map(c=>[c.name,c.duration,c.loop]));if(!controllers.has(key))controllers.set(key,{id:'warlike-controller-'+e.id.replace(/^warlike-/,''),name:'Animator · '+e.name,revision:1,rootMotion:false,graph:characterAnimatorGraph(clips)});
  models.push({id:e.id,catalogue,controller:controllers.get(key).id,faceClips:clips.filter(c=>c.name.startsWith('Face_')).map(c=>c.name),prefab:prefab(e)})}
 return {controllers:[...controllers.values()],models}}
if(process.argv[1]===fileURLToPath(import.meta.url)){const {controllers,models}=buildPrefabs();
 const text='// Generated by scripts/assets/build-warlike-prefabs.mjs: do not edit by hand.\n// WarLike Originals · Animator Controllers and native prefabs of the animated characters, soldiers and creatures.\n'+
  "import {warlikeCharacterModels3d} from './warlike-characters.js';\nimport {warlikeMilitaryModels3d} from './warlike-military.js';\nimport {warlikeCreatureModels3d} from './warlike-creatures.js';\n"+
  '// Project format ({id, name, revision, graph}); models with the same clips share one controller. In place: no root motion.\nexport const warlikeAnimatorControllers=[\n'+controllers.map(c=>JSON.stringify(c)).join(',\n')+'\n];\n'+
  '// Model id → [controller id, prefab]. The prefab receives its own copy of the controller graph below.\nexport const warlikePrefabs={\n'+models.map(m=>JSON.stringify(m.id)+':'+JSON.stringify([m.controller,m.prefab])).join(',\n')+'\n};\n'+
  'const byId=new Map(warlikeAnimatorControllers.map(c=>[c.id,c]));\nfor(const e of [...warlikeCharacterModels3d,...warlikeMilitaryModels3d,...warlikeCreatureModels3d]){const p=warlikePrefabs[e.id];if(!p)continue;e.animatorController=p[0];e.nativePrefab={...p[1],components:{...p[1].components,animatorGraph:structuredClone(byId.get(p[0]).graph)}}}\n';
 const file=join(root,OUT);if(process.argv.includes('--check')){if(!existsSync(file)||readFileSync(file,'utf8')!==text){console.error('À régénérer : '+OUT);process.exit(1)}}else writeFileSync(file,text);
 console.log(models.length+' prefabs, '+controllers.length+' Animator Controllers, '+(text.length/1024|0)+' Ko')}
