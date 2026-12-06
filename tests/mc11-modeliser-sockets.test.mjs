import test from 'node:test';
import assert from 'node:assert/strict';
import {readAnimationRig,sampleRigPose} from '../js/core/gltf-animation.js';

test('Modeliser socket metadata and accessory hierarchy follow animated joint',()=>{
 const json={nodes:[{name:'Joint',children:[1,3]},{name:'AccessorySocket',translation:[0,1,0],extras:{warlikeSocket:true},children:[2]},{name:'Prop',translation:[1,0,0]},{name:'Unmarked'},{name:'Invalid',extras:{warlikeSocket:true}}],skins:[{joints:[0]}],animations:[{name:'Move',samplers:[{input:0,output:1}],channels:[{sampler:0,target:{node:0,path:'translation'}}]}]};
 const accessor=i=>i===0?{count:2,data:[0,1],components:1}:{count:2,data:[0,0,0,2,0,0],components:3};
 const rig=readAnimationRig(json,accessor);
 assert.deepEqual(rig.sockets,[{name:'AccessorySocket',node:1,parent:0}]);
 const before=sampleRigPose(rig,rig.animations[0],0,{loop:false});
 const after=sampleRigPose(rig,rig.animations[0],1,{loop:false});
 assert.deepEqual(Array.from(before.world[2]).slice(12,15),[1,1,0]);
 assert.deepEqual(Array.from(after.world[2]).slice(12,15),[3,1,0]);
 assert.equal(rig.nodes[0].translation[0],0);
});
