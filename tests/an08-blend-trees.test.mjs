import test from 'node:test';
import assert from 'node:assert/strict';
import {animatorBlendSamples,stepAnimator} from '../js/core/animator-graph.js';
import {blendSamples2d} from '../js/core/animator-advanced.js';
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-10,`${a} != ${b}`);
const weights=rows=>Object.fromEntries(rows.map(r=>[r.clip,r.weight]));
test('AN.08 1D close thresholds interpolate exactly and clamp endpoints',()=>{
 const state={clip:'idle',parameter:'speed',blend:[{clip:'idle',threshold:0},{clip:'walk',threshold:.0002},{clip:'run',threshold:1}]};
 let w=weights(animatorBlendSamples(state,{speed:.0001}));near(w.idle,.5);near(w.walk,.5);
 w=weights(animatorBlendSamples(state,{speed:.0002}));near(w.walk,1);
 assert.deepEqual(animatorBlendSamples(state,{speed:-1}),[{clip:'idle',weight:1}]);
 assert.deepEqual(animatorBlendSamples(state,{speed:2}),[{clip:'run',weight:1}]);
});
test('AN.08 2D exact points, interior triangle, edges and exterior projection',()=>{
 const points=[{clip:'idle',x:0,y:0},{clip:'right',x:1,y:0},{clip:'forward',x:0,y:1}];
 assert.deepEqual(blendSamples2d(points,1,0),[{clip:'right',weight:1}]);
 const w=weights(blendSamples2d(points,.25,.25));near(w.idle,.5);near(w.right,.25);near(w.forward,.25);
 const edge=weights(blendSamples2d(points,.5,-2));near(edge.idle,.5);near(edge.right,.5);
 for(let i=0;i<=30;i++)for(let j=0;j<=30;j++){
  const result=blendSamples2d(points,i/15-.5,j/15-.5);
  near(result.reduce((s,p)=>s+p.weight,0),1);
  assert.ok(result.every(p=>Number.isFinite(p.weight)&&p.weight>0&&p.weight<=1));
 }
 const tiny=blendSamples2d(points,.2,5e-9);near(tiny.reduce((s,p)=>s+p.weight,0),1);
});
test('AN.08 collinear points and Animator runtime parameters',()=>{
 const points=[{clip:'left',x:-1,y:0},{clip:'idle',x:0,y:0},{clip:'right',x:1,y:0}];
 const w=weights(blendSamples2d(points,.5,.5));near(w.idle,.5);near(w.right,.5);
 const owner={animatorGraph:{enabled:true,entry:'motion',states:[{id:'motion',clip:'idle',duration:1,loop:true,blend2d:points,parameterX:'horizontal',parameterY:'verticalInput'}],transitions:[],parameters:[{name:'horizontal',type:'float',default:0},{name:'verticalInput',type:'float',default:0}]}};
 const frame=stepAnimator(owner,.02,{parameters:{horizontal:.5,verticalInput:0}});
 const samples=weights(frame.samples);near(samples.idle,.5);near(samples.right,.5);
});
