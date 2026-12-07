// WarLike Originals · every animated character, soldier and creature ships as a native prefab with its Animator Controller.
import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {realModels3d} from '../js/assets/real-models-3d.js';
import {warlikeAnimatorControllers,warlikePrefabs} from '../js/assets/warlike-prefabs.js';
import {warlikeCharacterModels3d} from '../js/assets/warlike-characters.js';
import {warlikeMilitaryModels3d} from '../js/assets/warlike-military.js';
import {warlikeCreatureModels3d} from '../js/assets/warlike-creatures.js';
import {inspectAnimatorGraph,stepAnimator,resetAnimators,setAnimatorParameter,setAnimatorTrigger,animatorStateInfo} from '../js/core/animator-graph.js';
import {validateAnimatorControllerAsset} from '../js/core/animator-controller-assets.js';
import {glbClips} from '../scripts/assets/build-warlike-prefabs.mjs';
const all=[...warlikeCharacterModels3d,...warlikeMilitaryModels3d,...warlikeCreatureModels3d],animated=all.filter(e=>e.nativePrefab);

test('the prefab file is up to date with the models',()=>{execFileSync(process.execPath,['scripts/assets/build-warlike-prefabs.mjs','--check'],{cwd:new URL('..',import.meta.url),stdio:'pipe'})});

test('every animated model has a native prefab and a valid, shared Animator Controller made of its real clips',()=>{
 assert.equal(animated.length,Object.keys(warlikePrefabs).length);assert.ok(animated.length>=200);assert.ok(warlikeAnimatorControllers.length<animated.length/5,'controllers are shared, not duplicated');
 assert.equal(new Set(warlikeAnimatorControllers.map(c=>c.id)).size,warlikeAnimatorControllers.length);for(const c of warlikeAnimatorControllers){assert.deepEqual(validateAnimatorControllerAsset(c),[],c.id);assert.equal(c.rootMotion,false)}
 for(const e of all.filter(e=>e.animationClips?.length&&e.rig))assert.ok(e.nativePrefab,e.id+' has a prefab');
 for(const e of animated){const p=e.nativePrefab,c=warlikeAnimatorControllers.find(x=>x.id===e.animatorController),g=p.components.animatorGraph;assert.ok(c,e.id);assert.ok(realModels3d.includes(e));
  assert.equal(p.id,e.id+'-prefab');assert.equal(p.components.type,'mesh3d');assert.equal(p.components.model3dId,e.id);assert.equal(p.components.meshShape,'glb');assert.equal(p.validation.nativeFormat,true);assert.deepEqual(inspectAnimatorGraph(g),[],e.id);assert.deepEqual(g,c.graph);assert.notEqual(g,c.graph);
  // Every clip a state plays exists in the model; every body clip of the model is played by a state; faces stay free clips.
  const clips=e.animationClips,played=new Set(g.states.flatMap(s=>[s.clip,...(s.blend||[]).map(b=>b.clip)]));for(const name of played)assert.ok(clips.includes(name),e.id+' '+name+' is a real clip');
  for(const name of clips)assert.equal(played.has(name),!name.startsWith('Face_'),e.id+' '+name);assert.equal(g.entry,'motion');assert.ok(g.states[0].blend?.some(b=>b.clip==='Idle'),e.id+' rests in Idle');
  const declared=new Set(g.parameters.map(x=>x.name)),measured=['speed','grounded','vertical','attacking','dead'];for(const t of g.transitions)for(const cnd of t.conditions)assert.ok(declared.has(cnd.parameter)||measured.includes(cnd.parameter),e.id+' '+cnd.parameter);
  for(const s of g.states)assert.ok(s.id===g.entry||g.transitions.some(t=>t.to===s.id),e.id+' '+s.name+' is reachable')}
});

test('durations and loops are the ones stored in the GLB',()=>{
 for(const e of [animated.find(x=>x.id==='warlike-military-fluvia-rifleman'),animated.find(x=>x.id.startsWith('warlike-creature-')),animated.find(x=>x.id.startsWith('warlike-character-'))]){assert.ok(e);const clips=Object.fromEntries(glbClips(e.url).map(c=>[c.name,c]));
  for(const s of e.nativePrefab.components.animatorGraph.states){assert.ok(Math.abs(s.duration-clips[s.clip].duration)<1e-3,e.id+' '+s.clip);if(s.id!=='motion')assert.equal(s.loop,clips[s.clip].loop,e.id+' '+s.clip+' loop')}}
});

test('a soldier controller runs in the engine Animator: rest, walk, crouch, interact, attack, death',()=>{
 const e=animated.find(x=>x.id==='warlike-military-fluvia-rifleman'),owner={id:1,x:0,y:0,elevation3d:0,rotation:0,grounded3d:true,stats:{health:100},animatorGraph:structuredClone(e.nativePrefab.components.animatorGraph)};resetAnimators();
 const run=(n,dx=0)=>{for(let i=0;i<n;i++){owner.y+=dx;stepAnimator(owner,1/60,{mode:'3d'})}return animatorStateInfo(owner)?.name};
 assert.equal(run(5),'Locomotion');assert.equal(run(30,4),'Locomotion','moving stays in the blend tree');
 setAnimatorParameter(owner,'crouch',true);assert.equal(run(20),'Crouch');setAnimatorParameter(owner,'crouch',false);assert.equal(run(30),'Locomotion');
 setAnimatorTrigger(owner,'interact');assert.equal(run(3),'Interact');assert.equal(run(120),'Locomotion','a one-shot returns by itself');
 owner.stats.health=0;assert.equal(run(10),'Mort');setAnimatorParameter(owner,'crouch',true);assert.equal(run(20),'Mort','nothing interrupts death');
});
