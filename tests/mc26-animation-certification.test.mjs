import test from 'node:test';
import assert from 'node:assert/strict';
import {freshGameProject,restoreGameProject,captureGameScene,gameProject} from '../js/core/game-project.js';
import {createNativeAnimationAsset,importNativeAnimationAsset,applyNativeAnimationDrop,nativeAnimationLinkStatus,synchronizeNativeAnimationLink,updateNativeAnimationAsset,renameNativeAnimationAsset,removeNativeAnimationAsset} from '../js/core/native-animation-assets.js';
import {compileSkeletalClip} from '../js/core/skeletal-animation.js';
const clip={name:'Idle',duration:1,loop:true,channels:[{bone:'Hip',path:'translation',keys:[{time:0,value:[0,0,0]},{time:1,value:[0,1,0]}]}]};
const rig={nodes:[{name:'Hip'}],animations:[]};
const setup=()=>{const p=freshGameProject(),a=createNativeAnimationAsset(p,clip,'model-a'),o={id:1,name:'Character',model3dId:'model-a',x:0,y:0,w:32,h:32};applyNativeAnimationDrop(p,o,a.id,rig,{addState:true});return {p,a,o};};
const status=(p,o)=>nativeAnimationLinkStatus(p,o,o.nativeAnimationLinks[0]);
test('MC.26 native JSON export/import is a validated independent resource',()=>{
 const {p,a}=setup(),copy=importNativeAnimationAsset(p,JSON.parse(JSON.stringify(a)));
 assert.notEqual(copy.id,a.id);assert.deepEqual(copy.clip,a.clip);
 copy.clip.channels[0].keys[1].value[1]=7;
 assert.equal(a.clip.channels[0].keys[1].value[1],1);
 const count=p.nativeAnimationAssets.length;
 assert.throws(()=>importNativeAnimationAsset(p,{...a,clip:{...clip,duration:-1}}));
 assert.equal(p.nativeAnimationAssets.length,count);
});
test('MC.26 explicit update synchronizes duration and retains Animator state identity',()=>{
 const {p,a,o}=setup(),stateId=o.animatorGraph.entry,localName=o.animationRig.clips[0].name;
 const publisher={model3dId:'model-a',animationRig:{clips:[{...structuredClone(clip),duration:2}]}};
 updateNativeAnimationAsset(p,a.id,publisher,'Idle');
 assert.equal(status(p,o),'outdated');
 assert.equal(synchronizeNativeAnimationLink(p,o,localName,rig),true);
 assert.equal(status(p,o),'current');
 assert.equal(o.animatorGraph.entry,stateId);
 assert.equal(o.animatorGraph.states[0].clip,localName);
 assert.equal(o.animatorGraph.states[0].duration,2);
 assert.equal(compileSkeletalClip(rig,o.animationRig.clips[0]).duration,2);
 assert.equal(synchronizeNativeAnimationLink(p,o,localName,rig),false);
});
test('MC.26 local editing blocks synchronization atomically',()=>{
 const {p,a,o}=setup();renameNativeAnimationAsset(p,a.id,'Idle revised');
 o.animationRig.clips[0].channels[0].keys[1].value[1]=3;
 assert.equal(status(p,o),'local-edit');const before=structuredClone(o);
 assert.throws(()=>synchronizeNativeAnimationLink(p,o,'Idle',rig),/local-edit/);
 assert.deepEqual(o,before);
});
test('MC.26 removal retains executable local clip and graph',()=>{
 const {p,a,o}=setup(),before=structuredClone(o);
 assert.equal(removeNativeAnimationAsset(p,a.id),true);assert.equal(status(p,o),'missing-asset');
 assert.deepEqual(o,before);assert.equal(compileSkeletalClip(rig,o.animationRig.clips[0]).channels.length,1);
});
test('MC.26 project JSON roundtrip preserves scene links, revisions and clips',()=>{
 const {p,a,o}=setup();renameNativeAnimationAsset(p,a.id,'Idle revised');
 restoreGameProject(p);captureGameScene([o],{x:0,y:0,zoom:1});
 const serialized=JSON.stringify(gameProject);restoreGameProject(JSON.parse(serialized));
 const reopened=gameProject.scenes[0].entities[0];
 assert.deepEqual(reopened.nativeAnimationLinks,o.nativeAnimationLinks);
 assert.deepEqual(reopened.animationRig,o.animationRig);
 assert.deepEqual(reopened.animatorGraph,o.animatorGraph);
 assert.equal(status(gameProject,reopened),'outdated');
 assert.equal(synchronizeNativeAnimationLink(gameProject,reopened,'Idle',rig),true);
 assert.equal(status(gameProject,reopened),'current');
});
