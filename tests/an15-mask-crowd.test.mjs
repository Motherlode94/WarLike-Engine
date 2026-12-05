import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveTransformMask} from '../js/core/animation-mask.js';
const reference=(mask,rig)=>rig.nodes.map((_,index)=>{
 let current=index;
 while(current>=0){
  const row=mask.transforms.find(r=>r.bone===rig.nodes[current].name&&(current===index||r.recursive!==false));
  if(row)return row.weight;
  current=rig.parents[current];
 }
 return mask.defaultWeight;
});
test('AN.15 optimized mask matches original semantics for 256 actors and unordered bones',()=>{
 const count=127,nodes=Array.from({length:count},(_,i)=>({name:'bone'+i})),parents=nodes.map((_,i)=>i===count-1?-1:Math.floor((i+count)/2));
 const rig={nodes,parents},mask={schema:'warlike.avatar-mask.v1',defaultWeight:.25,transforms:nodes.filter((_,i)=>i%5===0).map((n,i)=>({bone:n.name,weight:(i%4)/3,recursive:i%2===0}))};
 const expected=reference(mask,rig);
 for(let i=0;i<256;i++)assert.deepEqual(resolveTransformMask(mask,rig),expected);
 mask.transforms[0].weight=.83;
 assert.deepEqual(resolveTransformMask(mask,rig),reference(mask,rig));
});
test('AN.15 local-only rows never override inherited child weights',()=>{
 const rig={nodes:[{name:'child'},{name:'parent'},{name:'root'}],parents:[1,2,-1]};
 const mask={schema:'warlike.avatar-mask.v1',defaultWeight:1,transforms:[{bone:'root',weight:.2},{bone:'parent',weight:0,recursive:false}]};
 assert.deepEqual(resolveTransformMask(mask,rig),[.2,0,.2]);
});
