import test from 'node:test';
import assert from 'node:assert/strict';
import {defaultAnimatorGraph,stepAnimator,setAnimatorParameter,resetAnimators} from '../js/core/animator-graph.js';
import {createAnimatorControllerAsset,assignAnimatorControllerAsset,saveAnimatorControllerAsset,setAnimatorControllerShared,animatorControllerOutdated} from '../js/core/animator-controller-assets.js';
import {freshGameProject} from '../js/core/game-project.js';

const actor=id=>({id,name:'Actor '+id,x:0,y:0,animatorGraph:defaultAnimatorGraph(),animationRig:{avatar:{id:'avatar-'+id}},animatorParameters:{speed:id}});
test('publishing a Controller updates clean shared objects in active and saved scenes, not local copies',()=>{
 const project=freshGameProject(),a=actor(1),b=actor(2),c=actor(3),d=actor(4),e=actor(5);
 const asset=createAnimatorControllerAsset(project,a,{shared:true});
 for(const o of [b,c,d])assignAnimatorControllerAsset(project,o,asset.id,{shared:true});
 assignAnimatorControllerAsset(project,e,asset.id);
 project.scenes=[{id:'other',entities:[c]}];
 b.animatorGraph.machines=[];
 d.animatorGraph.states[0].speed=3;
 a.animatorGraph.states[0].speed=2;
 const rig=structuredClone(b.animationRig),parameters=structuredClone(b.animatorParameters);
 saveAnimatorControllerAsset(project,a,{entities:[a,b,d,e]});
 assert.equal(asset.revision,2);
 for(const o of [a,b,c]){assert.equal(o.animatorGraph.states[0].speed,2);assert.equal(o.animatorControllerRevision,2);}
 assert.notEqual(a.animatorGraph,b.animatorGraph);
 assert.deepEqual(b.animationRig,rig);assert.deepEqual(b.animatorParameters,parameters);
 assert.equal(d.animatorGraph.states[0].speed,3);assert.equal(e.animatorGraph.states[0].speed,1);
 assert.equal(animatorControllerOutdated(project,d),true);
 assert.throws(()=>saveAnimatorControllerAsset(project,d,{entities:[a,b,d]}),/modifié/);
 assert.equal(asset.revision,2);
});
test('existing snapshots can opt in and out, preserving local edits until explicit synchronization',()=>{
 const project=freshGameProject(),a=actor(1),b=actor(2),asset=createAnimatorControllerAsset(project,a);
 assignAnimatorControllerAsset(project,b,asset.id);
 b.animatorGraph.states[0].speed=2;
 assert.throws(()=>setAnimatorControllerShared(project,b,true),/Confirme/);
 assert.equal(b.animatorGraph.states[0].speed,2);
 setAnimatorControllerShared(project,b,true,{confirmed:true});
 assert.equal(b.animatorGraph.states[0].speed,1);
 setAnimatorControllerShared(project,b,false);
 a.animatorGraph.states[0].speed=4;
 saveAnimatorControllerAsset(project,a,{entities:[a,b]});
 assert.equal(b.animatorGraph.states[0].speed,1);
});
test('shared topology still has independent parameters and runtime state per instance',()=>{
 const project=freshGameProject(),a=actor(1),b=actor(2);
 a.animatorGraph={entry:'idle',states:[{id:'idle',clip:'idle'},{id:'run',clip:'run'}],transitions:[{from:'idle',to:'run',conditions:[{parameter:'Moving',operator:'==',value:true}],blend:0}],parameters:[{name:'Moving',type:'bool',default:false}]};
 const asset=createAnimatorControllerAsset(project,a,{shared:true});
 assignAnimatorControllerAsset(project,b,asset.id,{shared:true});
 resetAnimators();setAnimatorParameter(a,'Moving',true);
 assert.equal(stepAnimator(a,.1).stateId,'run');
 assert.equal(stepAnimator(b,.1).stateId,'idle');
});
