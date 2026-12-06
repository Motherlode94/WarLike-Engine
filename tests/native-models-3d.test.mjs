// Native 3D models: polygon meshes with their own colours, within the object's box, one rigid piece.
import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {buildNativeModel,packRotor,hasNativeModel,NATIVE_SHAPES} from '../js/core/native-models-3d.js';
import {allAssets3d} from '../js/assets/catalog-3d.js';
const BODY=[.25,.75,.35,1],natives=allAssets3d().filter(a=>a.shape!=='glb'&&!a.nativePrefab&&hasNativeModel(a.shape,a.id));
const colours=r=>new Set(Array.from({length:r.count},(_,k)=>Array.from(r.colors.slice(k*4,k*4+3)).map(v=>v.toFixed(3)).join()));
test('every vehicle, building, nature element and prop of the 3D library has a native polygon model',()=>{
 assert.ok(natives.length>=55,'native models: '+natives.length);
 for(const kind of ['car','truck','tank','bike','airplane','helicopter','house','hangar','tower','tree','pine','rock','bush','cactus','log','wall','fence','lamp','table','bench'])assert.ok(NATIVE_SHAPES.includes(kind),kind);
 // Plain primitives stay primitives: they are modelling tools.
 for(const id of ['primitive-cube','primitive-sphere','primitive-cylinder','primitive-cone','primitive-capsule','primitive-quad'])assert.equal(buildNativeModel(allAssets3d().find(a=>a.id===id).shape,id),null,id);
});
test('each model fits its box, has valid geometry, its own colours and a bounded size',()=>{
 for(const a of natives){const r=buildNativeModel(a.shape,a.id,BODY);assert.ok(r.count>0&&r.count%3===0,a.id);
  for(let k=0;k<r.count;k++){const p=r.vertices.slice(k*6,k*6+3),n=r.vertices.slice(k*6+3,k*6+6);
   for(const v of p)assert.ok(Number.isFinite(v)&&Math.abs(v)<=.53,a.id+' vertex '+Array.from(p));
   assert.ok(Math.abs(Math.hypot(...n)-1)<1e-4,a.id+' normal')}
  // Lit as designed: the renderer divides normals by the object scale; at the default size each normal is then
  // perpendicular to its triangle (Codex review: sloped faces were lit up to 42° off).
  const size=a.shape==='airplane'?[760,150,640]:null;if(size)for(let t=0;t<r.count;t+=3){const P=[0,1,2].map(j=>Array.from(r.vertices.slice((t+j)*6,(t+j)*6+3)).map((v,i)=>v*size[i]));const N=Array.from(r.vertices.slice(t*6+3,t*6+6)).map((v,i)=>v/size[i]);const e1=P[1].map((v,i)=>v-P[0][i]),e2=P[2].map((v,i)=>v-P[0][i]);const l=Math.hypot(...N);assert.ok(Math.abs(e1.reduce((s,v,i)=>s+v*N[i],0)/l)<1e-3*Math.hypot(...e1)+1e-6&&Math.abs(e2.reduce((s,v,i)=>s+v*N[i],0)/l)<1e-3*Math.hypot(...e2)+1e-6,a.id+' normal perpendicular to its face')}
  assert.ok(r.triangles<=1200,a.id+' triangles '+r.triangles);
  const c=colours(r);assert.ok(c.has(BODY.slice(0,3).map(v=>v.toFixed(3)).join())||a.id==='prop-cone','the body takes the object colour: '+a.id);
  if(['car','truck','tank','bike','airplane','helicopter','house','hangar','tower','tree','pine'].includes(a.shape))assert.ok(c.size>=3,a.id+' has its own materials: '+c.size);
 }
});
test('distinct silhouettes: a tank is not a car, a truck is not a car, variants differ',()=>{
 const sig=(s,id)=>{const r=buildNativeModel(s,id,BODY);let h=0;for(let k=0;k<r.vertices.length;k++)h=(h*31+Math.round(r.vertices[k]*1e4))|0;return r.count+':'+h};
 const all=[['car','vehicle-sedan'],['car','vehicle-police'],['car','vehicle-formula'],['truck','vehicle-truck'],['truck','vehicle-bus'],['truck','vehicle-firetruck'],['tank','vehicle-tank'],['tank','vehicle-artillery'],['tank','vehicle-excavator'],['bike','vehicle-bike'],['bike','vehicle-quad']].map(([s,id])=>sig(s,id));
 assert.equal(new Set(all).size,all.length);
 // A tank has tracks and a turret, not headlights; a car has tyres at the ground.
 const tank=colours(buildNativeModel('tank','vehicle-tank',BODY)),car=buildNativeModel('car','vehicle-sedan',BODY);
 assert.ok(!tank.has([1,.95,.74].map(v=>v.toFixed(3)).join()),'no headlights on a tank');
 let tyresLow=0;for(let k=0;k<car.count;k++)if(car.colors[k*4]<.1&&car.vertices[k*6+1]<-.4)tyresLow++;assert.ok(tyresLow>20,'tyres on the ground');
});
test('the body colour changes only the body; the rotor has its own mesh',()=>{
 const a=buildNativeModel('car','vehicle-sedan',[1,0,0,1]),b=buildNativeModel('car','vehicle-sedan',[0,0,1,1]);assert.deepEqual(a.vertices,b.vertices);
 let changed=0,kept=0;for(let k=0;k<a.count;k++){const same=a.colors[k*4]===b.colors[k*4]&&a.colors[k*4+2]===b.colors[k*4+2];same?kept++:changed++}assert.ok(changed>0&&kept>0);
 assert.ok(packRotor(2,0).count>0);assert.notDeepEqual(packRotor(2,0).vertices,packRotor(2,1).vertices);
});
test('the viewport draws a native model as one mesh at the object transform (the whole model turns with the object)',()=>{
 const src=readFileSync(new URL('../js/core/viewport-3d-renderer.js',import.meta.url),'utf8');
 assert.match(src,/const native=nativeMesh\(shape,o\.assetId,color\);\s*if\(native\)\{\s*drawShape\(native,\[b\.x,b\.y,b\.z\],\[b\.w,b\.h,b\.d\]/);
 assert.ok(src.indexOf('const native=nativeMesh(')<src.indexOf("if(['sphere','rock','bush'].includes(shape))"),'native models come before the primitive fallbacks');
});
