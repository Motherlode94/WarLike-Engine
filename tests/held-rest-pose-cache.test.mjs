import test from 'node:test';
import assert from 'node:assert/strict';
import {createHeldRestPoseCache3d} from '../js/core/instancing-3d.js';

const clip={name:'Idle'},opts={samples:[{clip,weight:1,time:0,loop:true}]};
const owner={id:1,animationSet:{library:'arms',set:'rifle'}};
const held=(id=1)=>[{socket3d:{targetId:id,bone:'Socket_Weapon',offset:[0,0,0],rotationOffset:[0,0,0],secondHand:{position:[1,2,3],weight:1}}}];
function fixture(){const cache=createHeldRestPoseCache3d(),geometry={},builds={n:0};const build=()=>({id:++builds.n,vertices:[new Float32Array(6)]});return {cache,geometry,builds,build};}

test('editor still pose is built once for 32 copies over 60 frames',()=>{
 const {cache,geometry,builds,build}=fixture();
 const a=cache.get(geometry,owner,opts,held(),build);
 for(let frame=0;frame<60;frame++)for(let id=1;id<=32;id++)
  assert.equal(cache.get(geometry,{...owner,id,x:100*id},opts,held(id),build),a);
 assert.equal(builds.n,1);
});
test('socket edits in place invalidate cached pose; restoring reuses equivalent pose',()=>{
 const {cache,geometry,build}=fixture(),items=held();
 const a=cache.get(geometry,owner,opts,items,build);
 items[0].socket3d.secondHand.position[0]=4;
 const b=cache.get(geometry,owner,opts,items,build);
 assert.notEqual(a,b);items[0].socket3d.secondHand.position[0]=1;
 assert.equal(cache.get(geometry,owner,opts,items,build),a);
});
test('rotation, carry, weight, bone and attachment order separate poses',()=>{
 const {cache,geometry,build}=fixture();const a=cache.get(geometry,owner,opts,held(),build);
 for(const patch of [{rotationOffset:[0,30,0]},{carry:{joint:'chest',offset:[1,0,0]}},{secondHand:{position:[1,2,3],weight:.5}},{bone:'other'}]){
  const h=held();Object.assign(h[0].socket3d,patch);assert.notEqual(cache.get(geometry,owner,opts,h,build),a);
 }
 const h=[...held(),...held()];h[1].socket3d.bone='other';
 assert.notEqual(cache.get(geometry,owner,opts,h,build),cache.get(geometry,owner,opts,h.reverse(),build));
});
test('geometry, clip identity, time and animation-set arm trust separate poses',()=>{
 const {cache,geometry,build}=fixture();const a=cache.get(geometry,owner,opts,held(),build);
 assert.notEqual(cache.get({},owner,opts,held(),build),a);
 assert.notEqual(cache.get(geometry,{...owner,animationSet:null},opts,held(),build),a);
 for(const s of [{clip:{name:'Idle'}},{time:1},{loop:false}])assert.notEqual(cache.get(geometry,owner,{samples:[{...opts.samples[0],...s}]},held(),build),a);
});
test('custom rig, preview, blended or world-IK poses never enter this cache',()=>{
 const {cache,geometry,builds,build}=fixture();
 for(const o of [{animationRig:{}},{animationPreview:true},{animatorPreview:true}])assert.equal(cache.get(geometry,{...owner,...o},opts,held(),build),null);
 for(const p of [{footIK:1},{mirror:true},{layers:[{}]},{previous:{}},{samples:[opts.samples[0],opts.samples[0]]}])assert.equal(cache.get(geometry,owner,{...opts,...p},held(),build),null);
 assert.equal(cache.get(geometry,owner,opts,[],build),null);assert.equal(builds.n,0);
});
test('per-geometry cache has bounded LRU capacity',()=>{
 const cache=createHeldRestPoseCache3d(2),geometry={},build=()=>({});
 const a=cache.get(geometry,owner,opts,held(),build);
 const h=held();h[0].socket3d.offset[0]=1;const b=cache.get(geometry,owner,opts,h,build);
 assert.equal(cache.get(geometry,owner,opts,held(),build),a);
 h[0].socket3d.offset[0]=2;cache.get(geometry,owner,opts,h,build);
 h[0].socket3d.offset[0]=1;assert.notEqual(cache.get(geometry,owner,opts,h,build),b);
});
