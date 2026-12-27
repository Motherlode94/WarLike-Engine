// Base, turret and gun as independent GameObjects: same look as the full model, pivots at the right place, driven by scripts.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {parseGlb,realModels3d} from '../js/assets/real-models-3d.js';
import {prefab3d} from '../js/assets/catalog-3d.js';
import {warlikeTurretPartModels3d as parts} from '../js/assets/warlike-turret-parts.js';
import {articulationParts,canSeparateParts,separateModelParts} from '../js/core/model-articulation.js';
import {updateEditorEntityHierarchy3d,pivotFrame3d,legacyReferenceMatrix3d} from '../js/core/scene-graph-v2.js';
import {makePrefabHierarchy,instantiatePrefabHierarchy} from '../js/core/prefab-library.js';
import {WarScriptRuntime} from '../js/core/war-script-runtime.js';
const byId=new Map(realModels3d.map(m=>[m.id,m])),cache=new Map();
const load=async id=>{if(!cache.has(id)){const b=readFileSync(new URL('../'+byId.get(id).url.slice(2),import.meta.url));cache.set(id,await parseGlb(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)))}return cache.get(id)};
const masters=[...new Set(parts.map(p=>p.articulation.of))],TANK='warlike-vehicle-main-battle-tank';
const sizeOf=o=>[o.w/64,o.h/64,(o.depth3d??o.h)/64],frame=o=>pivotFrame3d(o.worldMatrix3d||legacyReferenceMatrix3d(o),o);
// Every drawn triangle in the world, as the renderer places it: the geometry fills the box of the object, around its pivot.
async function triangles(entities){const out=[];for(const o of entities){const g=await load(o.model3dId),m=frame(o),s=sizeOf(o).map((v,i)=>v/g.normalizedSize[i]);
 for(const p of g.parts)for(let i=0;i<p.vertices.length;i+=18){const t=[0,6,12].map(j=>{const v=[0,1,2].map(k=>p.vertices[i+j+k]*s[k]);return [0,1,2].map(r=>m[r]*v[0]+m[r+4]*v[1]+m[r+8]*v[2]+m[r+12])});
  const [a,b]=[1,2].map(j=>t[j].map((v,k)=>v-t[0][k])),area=Math.hypot(a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]);if(area>1e-9)out.push(t)}}
 return out}
const signature=list=>list.map(t=>[0,1,2].map(k=>(t[0][k]+t[1][k]+t[2][k])/3)).sort((a,b)=>a[0]-b[0]||a[1]-b[1]||a[2]-b[2]);
// Largest distance from a triangle of one set to the nearest of the other, through a grid.
function gap(a,b){const cell=.05,key=p=>p.map(v=>Math.round(v/cell)).join(),grid=new Map();for(const p of b){const k=key(p);(grid.get(k)||grid.set(k,[]).get(k)).push(p)}let worst=0;
 for(const p of a){let best=1;const c=p.map(v=>Math.round(v/cell));for(let i=-1;i<2;i++)for(let j=-1;j<2;j++)for(let k=-1;k<2;k++)for(const q of grid.get([c[0]+i,c[1]+j,c[2]+k].join())||[])best=Math.min(best,Math.hypot(p[0]-q[0],p[1]-q[1],p[2]-q[2]));worst=Math.max(worst,best)}return worst}
const place=(id,change={})=>({...prefab3d(id,1,300,200),...change});
const split=(o,extra=[])=>{const entities=[o,...extra],r=separateModelParts(o,entities,100,realModels3d);return {entities,...r}};
const pivot=o=>frame(o).slice(12,15),near=(a,b,e=1e-3,m='')=>assert.ok(Math.hypot(...a.map((v,i)=>v-b[i]))<e,m+' '+a+' ≠ '+b);

test('the parts and their catalogue are up to date with the models they come from',()=>{
 execFileSync(process.execPath,['scripts/assets/build-warlike-turret-parts.mjs','--check'],{cwd:new URL('..',import.meta.url),stdio:'pipe'});
 assert.equal(new Set(realModels3d.map(m=>m.id)).size,realModels3d.length);
 for(const e of realModels3d.filter(m=>['warlike-military-armor','warlike-military-artillery'].includes(m.pack)&&!m.variantOf&&!m.stateOf&&m.parts?.some(p=>/^(Turret|Cupola|Mount|Launcher)$/.test(p))))assert.ok(articulationParts(e.id,realModels3d).length===3,e.id+' has a base, a turret and a gun');
});

test('put together, the parts of every model draw exactly the full model',async()=>{
 for(const id of masters){const whole=place(id),o=place(id),{entities,created}=split(o);assert.ok(created.length>=1,id);
  const a=signature(await triangles([whole])),b=signature(await triangles(entities));assert.equal(b.length,a.length,id+' triangles');assert.ok(Math.max(gap(a,b),gap(b,a))<2e-3,id+' gap '+Math.max(gap(a,b),gap(b,a)));}
});

test('a tank already in a scene keeps its id, place, size, scripts and colours; turned and resized, it looks the same',async()=>{
 const change={rotation:37,elevation3d:1.5,warScripts:[{id:'s'}],materialColors:{Paint1:'#112233'},collision3d:true},whole=place(TANK,change),o=place(TANK,change);
 for(const e of [whole,o]){e.w*=1.5;e.h*=1.5;e.depth3d*=1.5}
 const before=structuredClone(o),{entities,created}=split(o);
 for(const k of Object.keys(before))if(!['assetId','model3dId'].includes(k))assert.deepEqual(o[k],before[k],k);
 assert.deepEqual(created.map(c=>[c.name,c.parentId]),[['Tourelle',1],['Canon',created[0].id]]);
 for(const c of created){assert.deepEqual(c.materialColors,{Paint1:'#112233'});assert.equal(c.warScripts,undefined);assert.equal(c.collision3d,false)}
 assert.ok(gap(signature(await triangles([whole])),signature(await triangles(entities)))<4e-3);
 assert.equal(canSeparateParts(o,realModels3d),false,'never split twice');
});

test('the turret turns about its ring and carries the gun; the hull does not move, and carries both when it does',()=>{
 const o=place(TANK),{entities,created:[turret,gun]}=split(o),hull=structuredClone(o),ring=pivot(turret),trunnion=pivot(gun),arm=Math.hypot(trunnion[0]-ring[0],trunnion[2]-ring[2]);
 turret.rotation=90;updateEditorEntityHierarchy3d(entities);
 near(pivot(turret),ring,1e-3,'the ring stays');for(const k of ['x','y','rotation','elevation3d'])assert.equal(o[k],hull[k]);
 const turned=pivot(gun);assert.ok(Math.abs(Math.hypot(turned[0]-ring[0],turned[2]-ring[2])-arm)<1e-3);assert.ok(Math.abs(Math.abs(turned[0]-ring[0])-arm)<.02,'the gun went to the side');
 gun.rotationX3d=-15;updateEditorEntityHierarchy3d(entities);near(pivot(gun),turned,1e-3,'the gun turns about its trunnions');
 o.x+=640;o.rotation=45;const local=[...turret.localMatrix3d];updateEditorEntityHierarchy3d(entities);
 near(turret.localMatrix3d,local,1e-6,'the turret keeps its own aim');assert.ok(pivot(turret)[0]-ring[0]>8,'and follows the hull');
});

test('no clip fights the Transform; driving, recoil and hatches stay with their part',()=>{
 for(const p of parts)assert.ok(!p.animationClips.some(c=>/Sweep$|Elevate$|Traverse$/.test(c)&&!/^(Ciws|Searchlight)Sweep$/.test(c)),p.id+' '+p.animationClips);
 const clips=role=>parts.find(p=>p.id===TANK+'-'+role).animationClips;
 assert.ok(clips('base').includes('Drive')&&clips('base').includes('Reverse'));assert.ok(clips('turret').includes('HatchOpen'));assert.deepEqual(clips('gun'),['Fire']);
});

test('a split tank survives saving and becomes a prefab with its hierarchy',()=>{
 const {entities}=split(place(TANK)),loaded=JSON.parse(JSON.stringify(entities));updateEditorEntityHierarchy3d(loaded);
 for(const [i,o] of loaded.entries())near(pivot(o),pivot(entities[i]),1e-6);
 const prefab={...makePrefabHierarchy(entities[0],entities,{mode:'3d'}),id:'p'},copy=instantiatePrefabHierarchy(prefab,500,900,900).entities;updateEditorEntityHierarchy3d(copy);
 assert.equal(copy.length,3);const shift=pivot(copy[0]).map((v,i)=>v-pivot(entities[0])[i]);for(const i of [1,2])near(pivot(copy[i]).map((v,k)=>v-shift[k]),pivot(entities[i]),1e-3);
});

test('the script of the documentation aims the drawn gun at its target, whatever the hull does',()=>{
 const source=readFileSync(new URL('../docs/warlike-turret-separation.md',import.meta.url),'utf8').match(/```csharp\n([\s\S]*?)```/)[1];
 for(const [tx,tz] of [[9,3],[-9,3],[6,-12]])for(const hull of [0,40]){
  const target={id:2,name:'Cible',type:'object',x:tx*64,y:tz*64,w:64,h:64,depth3d:64,elevation3d:0},o=place(TANK,{x:0,y:0,rotation:hull}),{entities,created:[turret,gun]}=split(o,[target]);
  turret.warScripts=[{scriptId:'v',name:'Visee.wls',enabled:true,values:{},unityAxes:true}];
  const ctx={mode:'3d',entities,project:{id:'t',scripts:[{id:'v',name:'Visee.wls',language:'warscript',source}]},globals:{},keys:new Set(),pressedKeys:new Set(),previousKeys:new Set(),time:{scale:1,frame:0,targetFrameRate:-1},log:()=>{}},runtime=new WarScriptRuntime();
  for(let i=0;i<400;i++){if(i<200){o.x+=.5;o.rotation+=.2}updateEditorEntityHierarchy3d(entities);runtime.update(.02,ctx);runtime.late();updateEditorEntityHierarchy3d(entities)}
  assert.deepEqual(runtime.errors,[]);
  const m=frame(gun),a=pivot(turret),b=pivot(target),d=[b[0]-a[0],b[2]-a[2]],l=Math.hypot(...d);
  assert.ok((m[8]*d[0]+m[10]*d[1])/l>.999,'target '+[tx,tz]+' hull '+hull+' : '+[m[8],m[10]]+' / '+d.map(v=>v/l));}
});
