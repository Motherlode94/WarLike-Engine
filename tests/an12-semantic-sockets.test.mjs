import test from 'node:test';
import assert from 'node:assert/strict';
import {configureHumanoidSocket3d} from '../js/core/scene-graph-v2.js';
import {canonicalScene,runtimeEntities} from '../js/core/scene-contract.js';
const setup=()=>({rig:{nodes:[{name:'mixamorig:RightHand'},{name:'mixamorig:LeftHand'}]},entities:[
 {id:1,name:'Actor',type:'mesh3d',x:0,y:0,w:64,h:128,depth3d:64,animationRig:{enabled:true,clips:[],ik:[],avatar:{schema:'warlike.avatar.v1',enabled:true,bones:{rightHand:'mixamorig:RightHand',leftHand:'mixamorig:LeftHand'}}}},
 {id:2,name:'Equipment',type:'mesh3d',x:0,y:0,w:32,h:32,depth3d:32}
]});
test('AN.12 semantic hand socket preserves local offsets and scene serialization',()=>{
 const {rig,entities}=setup(),offset=[.1,.2,.3],rotationOffset=[0,90,0];
 const socket=configureHumanoidSocket3d(entities,2,1,rig,{slot:'rightHand',offset,rotationOffset});
 assert.equal(socket.bone,'mixamorig:RightHand');assert.deepEqual(socket.offset,offset);
 offset[0]=5;assert.equal(socket.offset[0],.1);
 assert.deepEqual(runtimeEntities(canonicalScene(entities)).find(e=>e.id===2).socket3d,socket);
 const before=structuredClone(entities);
 assert.throws(()=>configureHumanoidSocket3d(entities,2,1,rig,{slot:'leftHand'}),/remplacement explicite/);
 assert.throws(()=>configureHumanoidSocket3d(entities,2,1,rig,{slot:'leftHand',replace:true,offset:[NaN,0,0]}),/Transform/);
 assert.deepEqual(entities,before);
 configureHumanoidSocket3d(entities,2,1,rig,{slot:'leftHand',replace:true});
 assert.equal(entities[1].socket3d.bone,'mixamorig:LeftHand');
});
test('AN.12 rejects ambiguous bones and dependency cycles without mutation',()=>{
 const {rig,entities}=setup();rig.nodes.push({...rig.nodes[0]});
 assert.throws(()=>configureHumanoidSocket3d(entities,2,1,rig,{slot:'rightHand'}),/ambigu/);
 entities[0].parentId=2;
 assert.throws(()=>configureHumanoidSocket3d(entities,2,1,rig,{slot:'leftHand'}),/cyclique/);
 assert.equal(entities[1].socket3d,undefined);
});
