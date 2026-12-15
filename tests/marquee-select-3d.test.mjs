import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {marqueeIds3d} from '../js/core/marquee-select-3d.js';
import {createPickIndex3d} from '../js/core/pick-index-3d.js';
import {project3d} from '../js/core/viewport-3d-picking.js';
import {objectBounds3d,sceneCamera3d} from '../js/core/viewport-3d-shared.js';

const W=1280,H=720;
function scene(n){
 let seed=7;const r=()=>(seed=(seed*16807)%2147483647)/2147483647;
 return Array.from({length:n},(_,i)=>({id:i+1,name:'o'+i,x:Math.round((r()-.5)*40000),y:Math.round((r()-.5)*40000),w:64+Math.round(r()*300),h:64,depth3d:64+Math.round(r()*300),elevation3d:r()*3,rotation:Math.round(r()*360),assetId:'cube',editorHidden:r()<.05}));
}
// The implementation this replaces, verbatim.
const legacy=(entities,rect,cam)=>entities.filter(o=>{if(o.editorHidden)return false;const b=objectBounds3d(o),screen=project3d([b.x,b.y,b.z],cam,W,H);return screen&&screen.x>=rect.left&&screen.x<=rect.right&&screen.y>=rect.top&&screen.y<=rect.bottom}).map(o=>o.id);
const cam=sceneCamera3d([0,0,0],-.6,.7,260);

for(const n of [100,1000,3000,10000])test(`marquee on ${n} entities selects exactly what the former code selected`,()=>{
 const entities=scene(n),index=createPickIndex3d(objectBounds3d),buffer=[];
 const rects=[{left:0,top:0,right:W,bottom:H},{left:200,top:100,right:900,bottom:500},{left:600,top:300,right:640,bottom:340},{left:0,top:0,right:1,bottom:1}];
 for(const rect of rects){
  const project=p=>project3d(p,cam,W,H);
  assert.deepEqual([...marqueeIds3d(index,entities,rect,project,buffer)],legacy(entities,rect,cam),JSON.stringify(rect));
 }
 assert.equal(index.rebuilds,1,'one drag over a static scene builds the cache once');
});

test('only modified objects are recomputed; hidden and moved objects follow immediately',()=>{
 const entities=scene(1000),calls={n:0};
 const index=createPickIndex3d(o=>{calls.n++;return objectBounds3d(o)});
 const rect={left:0,top:0,right:W,bottom:H},project=p=>project3d(p,cam,W,H);
 marqueeIds3d(index,entities,rect,project);const first=calls.n;
 assert.equal(first,1000);
 for(let i=0;i<20;i++)marqueeIds3d(index,entities,rect,project);
 assert.equal(calls.n,first,'20 more mouse moves: no bounds recomputed');
 entities[10].x+=64*30;entities[500].elevation3d+=5;
 assert.deepEqual([...marqueeIds3d(index,entities,rect,project)],legacy(entities,rect,cam));
 assert.equal(calls.n,first+2,'exactly the two modified entities were recomputed');
 entities[3].editorHidden=!entities[3].editorHidden;
 assert.deepEqual([...marqueeIds3d(index,entities,rect,project)],legacy(entities,rect,cam),'editorHidden is read live');
 entities.splice(7,1);entities.push({id:99999,x:0,y:0,w:64,h:64,depth3d:64,assetId:'cube'});
 assert.deepEqual([...marqueeIds3d(index,entities,rect,project)],legacy(entities,rect,cam),'added/removed entities');
});

test('the editor marquee uses the shared pick index (ED.SC.06) and returns a fresh array',()=>{
 const src=readFileSync(new URL('../js/core/viewport-3d-editor-camera.js',import.meta.url),'utf8');
 assert.match(src,/\[\.\.\.marqueeIds3d\(pickIndexFor\(state\.entities\),state\.entities,/);
 assert.doesNotMatch(src,/state\.entities\.filter\(o=>\{if\(o\.editorHidden\)return false;const b=objectBounds3d/);
});

test('marquee cost scales without recomputing bounds (timing, informational bound)',()=>{
 const entities=scene(10000),index=createPickIndex3d(objectBounds3d),buffer=[];
 const rect={left:0,top:0,right:W,bottom:H},project=p=>project3d(p,cam,W,H);
 marqueeIds3d(index,entities,rect,project,buffer);
 let t=performance.now();for(let i=0;i<20;i++)marqueeIds3d(index,entities,rect,project,buffer);
 const cached=(performance.now()-t)/20;
 t=performance.now();for(let i=0;i<5;i++)legacy(entities,rect,cam);
 const old=(performance.now()-t)/5;
 console.log(`# 10000 entities per mouse move: cached ${cached.toFixed(2)} ms, former ${old.toFixed(2)} ms`);
 assert.ok(cached<old,'cached path is faster');
});
