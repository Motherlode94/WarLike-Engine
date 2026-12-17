import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pickEntity3d,cameraRay3d} from '../js/core/viewport-3d-picking.js';
import {objectBounds3d,sceneCamera3d} from '../js/core/viewport-3d-shared.js';
import {editorHiddenInactiveIds} from '../js/core/active-hierarchy.js';
import {createPickIndex3d} from '../js/core/pick-index-3d.js';

// The historical implementation, kept here as the reference the index must reproduce exactly.
function reference(entities,point,cam,{playing=false}={}){
 const ray=cameraRay3d(point.x,point.y,cam,point.w,point.h),direction=ray.direction,eye=ray.origin;let selected=null,distance=300;
 const hidden=playing?null:editorHiddenInactiveIds(entities);
 for(const o of entities){
  if(!playing&&(o.editorHidden||hidden.has(o.id))||playing&&(o.enabled===false||o.visible===false))continue;
  const b=objectBounds3d(o),angle=(Number(o.rotation)||0)*Math.PI/180,cs=Math.cos(angle),sn=Math.sin(angle),dx=eye[0]-b.x,dy=eye[1]-b.y,dz=eye[2]-b.z;
  const origin=[dx*cs+dz*sn,dy,-dx*sn+dz*cs],r=[direction[0]*cs+direction[2]*sn,direction[1],-direction[0]*sn+direction[2]*cs],extents=[b.w/2,b.h/2,b.d/2];let near=0,far=distance,hit=true;
  for(let a=0;a<3;a++){if(Math.abs(r[a])<1e-8){if(Math.abs(origin[a])>extents[a]){hit=false;break}}else{const t1=(-extents[a]-origin[a])/r[a],t2=(extents[a]-origin[a])/r[a];near=Math.max(near,Math.min(t1,t2));far=Math.min(far,Math.max(t1,t2));if(near>far){hit=false;break}}}
  if(hit&&far>0&&near<distance){distance=near;selected=o}
 }return selected;
}
const rng=seed=>()=>(seed=(seed*16807)%2147483647)/2147483647;
const scene=(n,span,r)=>Array.from({length:n},(_,i)=>({id:i+1,name:'o'+i,x:Math.round((r()-.5)*span*64),y:Math.round((r()-.5)*span*64),w:64*(1+r()*8),h:64*(1+r()*6),depth3d:64*(1+r()*8),elevation3d:r()*3,rotation:Math.round(r()*360)}));
const cams=r=>Array.from({length:25},()=>({...sceneCamera3d([(r()-.5)*40,r()*3,(r()-.5)*40],r()*6.28,.15+r()*1.3,10+r()*150),fieldOfView:60}));
const points=(r,n)=>Array.from({length:n},()=>({x:r()*1280,y:r()*720,w:1280,h:720}));
const same=(entities,r,options)=>{let hits=0;for(const cam of cams(r))for(const p of points(r,16)){const a=pickEntity3d(entities,p,cam,options),b=reference(entities,p,cam,options);assert.equal(a?.id??null,b?.id??null);if(a)hits++}return hits};

test('indexed picking returns exactly what the brute-force reference returns',()=>{
 const r=rng(7),entities=scene(600,300,r);
 assert.ok(same(entities,r)>50,'the scene produces real hits');
 const dense=scene(400,30,r);assert.ok(same(dense,r)>40,'dense overlapping scene');
});

test('the cache follows moved, rotated, resized, hidden, removed and reordered entities',()=>{
 const r=rng(11),entities=scene(300,120,r);
 same(entities,r);
 entities[5].x+=64*20;entities[9].rotation+=45;entities[11].w*=3;entities[20].editorHidden=true;entities[30].elevation3d+=4;same(entities,r);
 entities.splice(40,10);same(entities,r);
 entities.reverse();same(entities,r);
 entities.push(...scene(50,120,r).map((o,i)=>({...o,id:9000+i})));same(entities,r);
 for(const o of entities.slice(0,100))o.enabled=false;same(entities,r);
 same(entities,r,{playing:true});
 const replaced=entities.map(o=>({...o}));same(replaced,r);
});

test('huge objects, vertical rays and far objects keep working',()=>{
 const r=rng(3),entities=scene(200,100,r);
 entities.push({id:5000,name:'ground',x:-1024*64,y:-1024*64,w:2048*64,h:64,depth3d:2048*64,elevation3d:-.5,rotation:0});
 entities.push({id:5001,name:'far',x:260*64,y:0,w:640,h:640,depth3d:640,elevation3d:0,rotation:30});
 same(entities,r);
 const down={...sceneCamera3d([0,0,0],0,1.5707,60),fieldOfView:60};
 for(const p of points(r,40))assert.equal(pickEntity3d(entities,p,down)?.id??null,reference(entities,p,down)?.id??null);
});

test('the index tests few entities per ray on a large scene',()=>{
 const r=rng(5),entities=scene(3000,1000,r),index=createPickIndex3d(objectBounds3d);
 index.refresh(entities);
 const cam={...sceneCamera3d([0,0,0],-.68,.62,80),fieldOfView:60};let total=0,count=0;
 for(const p of points(r,60)){const ray=cameraRay3d(p.x,p.y,cam,p.w,p.h);total+=index.candidates(ray.origin,ray.direction,300).length;count++}
 assert.ok(total/count<entities.length*.2,`average candidates ${total/count}`);
 assert.equal(index.refresh(entities),false,'nothing changed: no rebuild');
 entities[3].x+=64;assert.equal(index.refresh(entities),true);
 assert.equal(index.rebuilds,2);
});

test('the Scene View picking path still goes through pickEntity3d',()=>{
 const src=readFileSync(new URL('../js/core/viewport-3d-picking.js',import.meta.url),'utf8');
 assert.match(src,/createPickIndex3d\(objectBounds3d\)/);
 assert.doesNotMatch(src.slice(src.indexOf('export function pickEntity3d'),src.indexOf('// Default insertion')),/for\(const o of entities\)/,'no full scan');
});

test('the model sphere test never rejects a ray that hits a triangle',async()=>{
 const {rayMissesModelSphere3d,raycastTriangles3d}=await import('../js/core/viewport-3d-picking.js');
 const r=rng(77);let totalHits=0;
 for(let m=0;m<40;m++){
  const triangles=1+Math.floor(r()*30),vertices=[];
  for(let t=0;t<triangles;t++)for(let k=0;k<3;k++)vertices.push((r()-.5)*4,(r()-.5)*4,(r()-.5)*4,0,1,0);
  const geometry={parts:[{vertices}]};
  const scale=[.2+r()*3,.2+r()*3,.2+r()*3],yaw=r()*6.28,c=Math.cos(yaw),s=Math.sin(yaw),pos=[(r()-.5)*80,r()*5,(r()-.5)*80];
  const transform=p=>{const v=[p[0]*scale[0],p[1]*scale[1],p[2]*scale[2]];return [v[0]*c+v[2]*s+pos[0],v[1]+pos[1],-v[0]*s+v[2]*c+pos[2]]};
  for(let i=0;i<150;i++){
   const origin=[(r()-.5)*120,r()*40,(r()-.5)*120],target=[pos[0]+(r()-.5)*8,pos[1]+(r()-.5)*8,pos[2]+(r()-.5)*8];
   const d=[target[0]-origin[0],target[1]-origin[1],target[2]-origin[2]],len=Math.hypot(...d),ray={origin,direction:d.map(v=>v/len)};
   const hit=raycastTriangles3d(ray.origin,ray.direction,vertices,transform,{maxDistance:300});
   if(hit){totalHits++;assert.equal(rayMissesModelSphere3d(ray,transform,geometry,scale,null,300),false,'a real hit is never rejected')}
  }
 }
 assert.ok(totalHits>100,'real hits were exercised: '+totalHits);
 const far={origin:[0,0,0],direction:[1,0,0]},geometry={parts:[{vertices:[0,0,0,0,1,0,1,0,0,0,1,0,0,1,0,0,1,0]}]};
 assert.equal(rayMissesModelSphere3d(far,p=>[p[0]+50,p[1]+30,p[2]],geometry,[1,1,1],null,300),true,'a model off to the side is rejected');
 assert.equal(rayMissesModelSphere3d(far,p=>[p[0]+50,p[1],p[2]],geometry,[1,1,1],null,10),true,'beyond the current nearest hit');
});

test('skip excludes entities without changing the index cache key',()=>{
 const r=rng(5),entities=scene(200,60,r),cam=cams(r)[0];
 const odd=o=>o.id%2===0;
 for(const p of points(r,60)){
  const a=pickEntity3d(entities,p,cam,{skip:odd}),b=pickEntity3d(entities.filter(o=>!odd(o)),p,cam);
  assert.equal(a?.id??null,b?.id??null);
 }
});

test('the allocation-free triangle raycast is bit-for-bit the generic one',async()=>{
 const {raycastTriangles3d}=await import('../js/core/viewport-3d-picking.js');
 const r=rng(123);let hits=0;
 for(let m=0;m<60;m++){
  const vertices=[];for(let t=0;t<40;t++)for(let k=0;k<3;k++)vertices.push((r()-.5)*4,(r()-.5)*4,(r()-.5)*4,0,1,0);
  const q=(()=>{const a=[r()-.5,r()-.5,r()-.5,r()-.5],l=Math.hypot(...a);return a.map(v=>v/l)})(),[qx,qy,qz,qw]=q;
  const scale=[.3+r()*2,.3+r()*2,.3+r()*2],box={x:(r()-.5)*30,z:(r()-.5)*30},renderY=r()*3;
  const correction=m%2?null:Array.from({length:16},(_,i)=>i%5===0?1+(r()-.5)*.4:(r()-.5)*.2);
  const transform=pos=>{const v=pos.map((n,i)=>n*scale[i]),t=[2*(qy*v[2]-qz*v[1]),2*(qz*v[0]-qx*v[2]),2*(qx*v[1]-qy*v[0])];
   const rotated=[v[0]+qw*t[0]+qy*t[2]-qz*t[1],v[1]+qw*t[1]+qz*t[0]-qx*t[2],v[2]+qw*t[2]+qx*t[1]-qy*t[0]],world=[rotated[0]+box.x,rotated[1]+renderY,rotated[2]+box.z];
   return correction?[correction[0]*world[0]+correction[4]*world[1]+correction[8]*world[2]+correction[12],correction[1]*world[0]+correction[5]*world[1]+correction[9]*world[2]+correction[13],correction[2]*world[0]+correction[6]*world[1]+correction[10]*world[2]+correction[14]]:world};
  const fast=Object.assign(pos=>transform(pos),{into:(px,py,pz,out)=>{const v0=px*scale[0],v1=py*scale[1],v2=pz*scale[2],t0=2*(qy*v2-qz*v1),t1=2*(qz*v0-qx*v2),t2=2*(qx*v1-qy*v0);
   const w0=v0+qw*t0+qy*t2-qz*t1+box.x,w1=v1+qw*t1+qz*t0-qx*t2+renderY,w2=v2+qw*t2+qx*t1-qy*t0+box.z;
   if(correction){out[0]=correction[0]*w0+correction[4]*w1+correction[8]*w2+correction[12];out[1]=correction[1]*w0+correction[5]*w1+correction[9]*w2+correction[13];out[2]=correction[2]*w0+correction[6]*w1+correction[10]*w2+correction[14]}else{out[0]=w0;out[1]=w1;out[2]=w2}}});
  for(let i=0;i<120;i++){
   const origin=[box.x+(r()-.5)*20,renderY+(r()-.5)*20,box.z+(r()-.5)*20],d=[r()-.5,r()-.5,r()-.5],l=Math.hypot(...d),direction=d.map(v=>v/l);
   const slow=raycastTriangles3d(origin,direction,vertices,transform,{maxDistance:50}),quick=raycastTriangles3d(origin,direction,vertices,fast,{maxDistance:50});
   assert.deepEqual(quick,slow);if(slow)hits++;
  }
 }
 assert.ok(hits>100,'hits exercised: '+hits);
});

test('meshHit skips a model only when its bounding sphere is MISSED (wiring polarity)',async()=>{
 const {readFileSync}=await import('node:fs');
 const src=readFileSync(new URL('../js/core/viewport-3d-picking.js',import.meta.url),'utf8');
 assert.match(src,/if\(!deformed&&rayMissesModelSphere3d\(ray,transform,loaded\.geometry,glbScale,correction,nearest\?\.distance\?\?1e4\)\)continue;/);
 assert.doesNotMatch(src,/!rayMissesModelSphere3d\(/,'a negated miss test would skip the models the ray hits');
});
