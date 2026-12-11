import test from 'node:test';
import assert from 'node:assert/strict';
import {blendSamples2d} from '../js/core/animator-advanced.js';
// Frozen reference of the pre-AN.06 algorithm for strict parity.
const normalizedWeights=values=>{const kept=values.filter(p=>p.weight>1e-8),total=kept.reduce((sum,p)=>sum+p.weight,0);return total>0?kept.map(p=>({...p,weight:p.weight/total})):[];};
function reference(points,x,y){
 const distance=p=>(p.x-x)**2+(p.y-y)**2,sorted=points.slice().sort((a,b)=>distance(a)-distance(b));if(!sorted.length)return [];if(distance(sorted[0])<1e-12)return [{clip:sorted[0].clip,weight:1}];if(sorted.length===1)return [{clip:sorted[0].clip,weight:1}];let best=null;
 for(let i=0;i<sorted.length;i++)for(let j=i+1;j<sorted.length;j++)for(let k=j+1;k<sorted.length;k++){const a=sorted[i],b=sorted[j],c=sorted[k],det=(b.y-c.y)*(a.x-c.x)+(c.x-b.x)*(a.y-c.y);if(Math.abs(det)<1e-10)continue;const u=((b.y-c.y)*(x-c.x)+(c.x-b.x)*(y-c.y))/det,v=((c.y-a.y)*(x-c.x)+(a.x-c.x)*(y-c.y))/det,w=1-u-v;if(Math.min(u,v,w)<-1e-8)continue;const score=distance(a)+distance(b)+distance(c);if(!best||score<best.score)best={score,values:[{clip:a.clip,weight:Math.max(0,u)},{clip:b.clip,weight:Math.max(0,v)},{clip:c.clip,weight:Math.max(0,w)}]};}
 if(best)return normalizedWeights(best.values);let edge;
 for(let i=0;i<points.length;i++)for(let j=i+1;j<points.length;j++){const a=points[i],b=points[j],dx=b.x-a.x,dy=b.y-a.y,length=dx*dx+dy*dy;if(!length)continue;const t=Math.max(0,Math.min(1,((x-a.x)*dx+(y-a.y)*dy)/length)),d=(x-a.x-t*dx)**2+(y-a.y-t*dy)**2;if(!edge||d<edge.d||d===edge.d&&length<edge.length)edge={d,length,values:[{clip:a.clip,weight:1-t},{clip:b.clip,weight:t}]};}return edge?normalizedWeights(edge.values):[{clip:sorted[0].clip,weight:1}];
}
function compareCorpus(assertEqual){
 let seed=0x5eeda123,checks=0;
 const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
 const sample=(points,x,y)=>{const a=reference(points,x,y),b=blendSamples2d(points,x,y);assertEqual(a,b);checks++};
 for(let trial=0;trial<200;trial++){
  const count=trial%17,points=Array.from({length:count},(_,i)=>({clip:'c'+i,x:Math.round((random()-.5)*16)/2,y:trial%4===0?0:Math.round((random()-.5)*16)/2}));
  Object.freeze(points);for(const p of points)Object.freeze(p);
  for(const p of points)sample(points,p.x,p.y);
  for(let j=0;j<20;j++)sample(points,(random()-.5)*16,(random()-.5)*16);
 }
 const symmetric=[{clip:'a',x:-1,y:-1},{clip:'b',x:1,y:-1},{clip:'c',x:1,y:1},{clip:'d',x:-1,y:1}];
 for(let i=0;i<4;i++){const p=[...symmetric.slice(i),...symmetric.slice(0,i)];for(const x of [-2,-1,-.5,0,.5,1,2])for(const y of [-2,-1,-.5,0,.5,1,2])sample(p,x,y)}
 return checks;
}
test('optimized 2D sampling preserves authored order and exact weights over deterministic corpus',()=>{assert.ok(compareCorpus((a,b)=>assert.deepEqual(a,b))>5000);});
