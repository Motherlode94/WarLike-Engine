// WarLike Tactical Weapons: real files, moving parts, sockets, and a Bone Socket ready to hold them.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {warlikeTacticalWeaponModels3d as weapons} from '../js/assets/warlike-tactical-weapons.js';
import {warlikeRegistryModels3d} from '../js/assets/warlike-collection-index.js';
import {parseGlb} from '../js/assets/real-models-3d.js';
import {prefab3d} from '../js/assets/catalog-3d.js';
import {collectionPacks,warlikeFolderGroups} from '../js/core/asset-browser.js';
import {sampleRigPose,deformGlbParts} from '../js/core/gltf-animation.js';
import {inspectAnimatorGraph,stepAnimator,setAnimatorTrigger,resetAnimators} from '../js/core/animator-graph.js';
const load=m=>{const b=readFileSync(new URL('../'+m.url,import.meta.url));return parseGlb(b.buffer.slice(b.byteOffset,b.byteOffset+b.length))};
test('87 weapons and 6 accessories, registered, under « Armes », light and named without a brand',()=>{
 assert.equal(weapons.length,93);assert.equal(weapons.filter(w=>w.taxonomy.role==='accessory').length,6);assert.equal(new Set(weapons.map(w=>w.id)).size,93);
 const thumbs=JSON.parse(readFileSync(new URL('../assets/free/warlike/tactical-weapons/previews/atlas.json',import.meta.url))).items;
 for(const w of weapons){assert.ok(warlikeRegistryModels3d.some(m=>m.id===w.id));assert.ok(thumbs[w.taxonomy.variant+'.webp'],w.id);const g=load(w);assert.equal(g.triangleCount,w.triangles);assert.ok(w.triangles<4600);assert.ok(readFileSync(new URL('../'+w.url,import.meta.url)).length<400e3);for(let i=0;i<3;i++)assert.ok(Math.abs(g.normalizedSize[i]-w.normalizedSize[i])<1e-4,w.id)}
 // Different models, not repaints: no two weapons share their outline (box and triangle count).
 assert.equal(new Set(weapons.map(w=>w.triangles+':'+w.placeSize.join())).size,93);
 assert.equal(new Set(weapons.map(w=>w.taxonomy.nation).filter(Boolean)).size,16);
 assert.ok(warlikeFolderGroups(collectionPacks(weapons,'3d')).find(g=>g.id==='weapons').items.length);
});
test('faces look outwards: the volume of every weapon is positive',()=>{
 for(const w of weapons){let v=0;for(const p of load(w).parts){const a=p.vertices;for(let i=0;i<a.length;i+=18)v+=(a[i]*(a[i+7]*a[i+14]-a[i+8]*a[i+13])-a[i+1]*(a[i+6]*a[i+14]-a[i+8]*a[i+12])+a[i+2]*(a[i+6]*a[i+13]-a[i+7]*a[i+12]))}assert.ok(v>0,w.id+' '+v)}
});
test('sockets and clips: muzzle in front, magazine and bolt move, Fire and Reload come back to Idle',()=>{
 for(const w of weapons){
  const g=load(w),names=g.rig?.nodes.map(n=>n.name)||[];for(const s of w.sockets)assert.ok(names.includes(s),w.id+' '+s);
  if(!w.animationClips.includes('Fire'))continue;
  const at=(clip,t)=>deformGlbParts(g,sampleRigPose(g.rig,g.rig.animations.find(a=>a.name===clip),t,{loop:false})).flatMap(v=>[...v]),still=at('Idle',0),fired=at('Fire',.03),end=at('Fire',9),reload=w.animationClips.includes('Reload')?at('Reload',.8):null;
  assert.ok(fired.some((v,i)=>Math.abs(v-still[i])>1e-4),w.id+' Fire');if(reload)assert.ok(reload.some((v,i)=>Math.abs(v-still[i])>1e-3),w.id+' Reload');if(!['grenade-launcher','revolver','snub-revolver','rotary-machine-gun','revolver-shotgun'].includes(w.taxonomy.variant))assert.ok(end.every((v,i)=>Math.abs(v-still[i])<1e-4),w.id);
  const graph=w.nativePrefab.components.animatorGraph;assert.deepEqual(inspectAnimatorGraph(graph),[]);resetAnimators();const o={id:1,x:0,y:0,elevation3d:0,rotation:0,animatorGraph:structuredClone(graph)},run=s=>{for(let i=0;i<s*60;i++)stepAnimator(o,1/60,{mode:'3d'});return o._animatorFrame.name};
  run(.1);setAnimatorTrigger(o,'fire');assert.equal(run(.05),'Fire');assert.equal(run(1),'Idle');if(reload){setAnimatorTrigger(o,'reload');assert.equal(run(.5),'Reload');assert.equal(run(3),'Idle')}
 }
});
test('a weapon taken from the library has its Bone Socket set: only the soldier is left to choose',()=>{
 for(const w of weapons.filter(w=>w.attach)){const o=prefab3d(w.id,9,0,0);assert.equal(o.socket3d.bone,'Socket_Weapon');assert.equal(o.socket3d.targetId,null);assert.equal(o.collision3d,false);
  // offset = middle of the box seen from the grip: the grip itself lands on the socket.
  w.attach.grip.forEach((v,i)=>assert.ok(Math.abs(v+o.socket3d.offset[i])<1e-6))}
});
