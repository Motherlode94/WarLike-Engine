// Isolate the support lookup without changing the engine. Include index construction.
import assert from 'node:assert/strict';
import {supportBody3d} from '../js/core/collision-3d.js';
import {createSpatialIndex3d} from '../js/core/spatial-index-3d.js';
const cases=[];
for(const elevation3d of [6,0]) {
  const box={type:'mesh3d',w:64,h:64,depth3d:64,solid3d:true,collision3d:true};
  const floor={...box,id:1,x:-128,y:-128,w:4096,depth3d:4096,elevation3d:-1};
  const bodies=Array.from({length:200},(_,i)=>({...box,id:i+2,
    x:i%16*160,y:Math.floor(i/16)*160,elevation3d}));
  const all=[floor,...bodies];
  const row={elevation3d};
  for(const indexed of [false,true]) {
    const times=[];
    for(let i=-10;i<41;i++){
      const start=performance.now();
      const index=indexed?createSpatialIndex3d(all):null;
      const results=bodies.map(o=>supportBody3d(o,index?index.query(o):all,.3));
      const elapsed=performance.now()-start;
      for(const result of results) assert.equal(result,elevation3d===0?floor:null);
      if(i>=0) times.push(elapsed);
    }
    times.sort((a,b)=>a-b);
    row[indexed?'indexedMs':'allMs']={median:times[20],p95:times[38]};
  }
  cases.push(row);
}
console.log(JSON.stringify(cases,null,2));
