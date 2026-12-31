import test from 'node:test';
import assert from 'node:assert/strict';
import {createExactPoseCache3d} from '../js/core/instancing-3d.js';
test('exact identical samples share one immutable result',()=>{
 const cache=createExactPoseCache3d(),g={},clip={name:'walk'};let builds=0;
 const build=()=>({id:++builds});
 const a=cache.get(g,clip,.5,true,null,1,build);
 assert.equal(cache.get(g,clip,.5,true,null,1,build),a);
 assert.notEqual(cache.get(g,clip,.51,true,null,1,build),a);
 assert.notEqual(cache.get(g,clip,.5,false,null,1,build),a);
 assert.notEqual(cache.get(g,{name:'walk'},.5,true,null,1,build),a);
 assert.notEqual(cache.get({},clip,.5,true,null,1,build),a);
 assert.equal(cache.stats().hits,1);
});
test('transitions retain previous clip identity, time and blend',()=>{
 const c=createExactPoseCache3d(),g={},clip={},old={};let n=0;const build=()=>({id:++n});
 const a=c.get(g,clip,1,true,{clip:old,time:.2},.5,build);
 assert.equal(c.get(g,clip,1,true,{clip:old,time:.2},.5,build),a);
 assert.notEqual(c.get(g,clip,1,true,{clip:old,time:.3},.5,build),a);
 assert.notEqual(c.get(g,clip,1,true,{clip:old,time:.2},.6,build),a);
 assert.notEqual(c.get(g,clip,1,true,{clip:{},time:.2},.5,build),a);
});
test('cache bounded and never shared across frames',()=>{
 const c=createExactPoseCache3d(1),g={},clip={},build=()=>({});
 const a=c.get(g,clip,0,true,null,1,build);
 const b=c.get(g,clip,1,true,null,1,build);
 assert.notEqual(c.get(g,clip,1,true,null,1,build),b);
 assert.equal(c.stats().entries,1);
 assert.notEqual(createExactPoseCache3d().get(g,clip,0,true,null,1,build),a);
});
