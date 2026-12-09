// WarLike Originals · Aéroport civil, built with the vehicle kit.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {parseGlb,realModels3d} from '../js/assets/real-models-3d.js';
import {sampleRigPose,deformGlbParts} from '../js/core/gltf-animation.js';
import {warlikeAirportModels3d,warlikeAirportAnimatorControllers} from '../js/assets/warlike-airport.js';
import {warlikeAirportSprites2d} from '../js/assets/warlike-airport-2d.js';
import {catalog} from '../js/assets/catalog.js';
import {inspectAnimatorGraph} from '../js/core/animator-graph.js';
import {validateAnimatorControllerAsset} from '../js/core/animator-controller-assets.js';
const file=p=>new URL('../'+p.replace(/^\.\//,''),import.meta.url),load=async url=>{const b=readFileSync(file(url));return parseGlb(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength))};
const models=warlikeAirportModels3d.filter(e=>!e.variantOf),of=id=>models.find(e=>e.id==='warlike-airport-'+id),node=(g,n)=>g.rig.nodes.findIndex(x=>x.name===n);
const moved=async(id,clip,part,from=0)=>{const g=await load(of(id).url),n=node(g,part),c=g.rig.animations.find(a=>a.name===clip);assert.ok(n>=0&&c,id+' '+clip+' '+part);const p0=deformGlbParts(g,sampleRigPose(g.rig,c,c.duration*from,{loop:false})),p1=deformGlbParts(g,sampleRigPose(g.rig,c,c.duration*(from?.25:1),{loop:false}));let m=0;g.parts.forEach((p,i)=>{if(p.motion?.nodeIndex===n)for(let k=0;k<p1[i].length;k+=6)m=Math.max(m,Math.hypot(p1[i][k]-p0[i][k],p1[i][k+1]-p0[i][k+1],p1[i][k+2]-p0[i][k+2]))});return m*g.normalizationScale};

test('eight airport models at real sizes, with size, SHA-256, wreck, levels of detail and civil liveries',async()=>{
 assert.deepEqual(models.map(e=>e.id.replace('warlike-airport-','')),['airliner','terminal','jet-bridge','runway-segment','pushback-tug','baggage-cart','stairs-truck','apron-light-mast']);const s=id=>of(id).collider.size;
 assert.ok(s('airliner')[2]>35&&s('airliner')[2]<40&&s('airliner')[0]>33&&s('airliner')[0]<36&&s('airliner')[1]>10&&s('airliner')[1]<13);assert.ok(Math.abs(s('runway-segment')[2]-40)<.1&&s('runway-segment')[0]>29);assert.ok(s('terminal')[0]>30&&s('terminal')[1]>12);assert.ok(s('apron-light-mast')[1]>18&&s('pushback-tug')[1]<3&&s('baggage-cart')[2]<4.5);
 for(const e of warlikeAirportModels3d){assert.ok(realModels3d.includes(e),e.id);const b=readFileSync(file(e.url));assert.equal(e.bytes,b.length);assert.equal(e.sha256,createHash('sha256').update(b).digest('hex'),e.id);assert.ok(e.thumbnailUrl,e.id);assert.equal(e.theme,'city')}
 for(const e of models){const g=await load(e.url);assert.deepEqual(g.materialWarnings,[],e.id);assert.ok(e.triangles>700&&e.triangles<=12000,e.id+' '+e.triangles);assert.deepEqual(g.rig.animations.map(a=>a.name),e.animationClips);assert.equal(Object.keys(e.materialPalettes).length,6);
  let low=1e9;for(const v of deformGlbParts(g,sampleRigPose(g.rig,null,0,{loop:false})))for(let i=1;i<v.length;i+=6)low=Math.min(low,v[i]*g.normalizationScale+g.normalizationCenter[1]);assert.ok(Math.abs(low)<.06,e.id+' rests at y = 0 ('+low.toFixed(3)+')');
  assert.equal(e.lods.length,2);assert.ok(e.lods[1].triangles<.8*e.triangles,e.id);assert.ok(warlikeAirportModels3d.some(w=>w.variantOf===e.id),e.id+' wreck')}
});

test('airport moving parts: fans, gear, flaps, rudder, doors, jet bridge, tow bar, light crown',async()=>{
 assert.ok(await moved('airliner','GearUp','Gear_N')>1);assert.ok(await moved('airliner','FlapsDown','Flap_L')>.3);assert.ok(await moved('airliner','DoorsOpen','Door_L')>.8);assert.ok(await moved('airliner','RudderTurn','Rudder',.0001)>.2);assert.ok(await moved('airliner','FanSpin','Fan_L',.0001)>.3);
 assert.ok(await moved('terminal','DoorsOpen','Door_R')>1.2);assert.ok(await moved('jet-bridge','BridgeExtend','Extension')>5);assert.ok(await moved('pushback-tug','TowBarLower','TowBar')>1.5);assert.ok(await moved('apron-light-mast','CrownLower','Crown')>14);
 for(const id of ['pushback-tug','baggage-cart','stairs-truck'])for(const c of ['Drive','Reverse','Steer'])assert.ok(of(id).animationClips.includes(c),id+' '+c);for(const s of ['Socket_Door','Socket_Tow','Socket_Passengers'])assert.ok(of('airliner').sockets.includes(s),s);
 assert.ok(of('jet-bridge').sockets.includes('Socket_Door')&&of('stairs-truck').sockets.includes('Socket_Door')&&of('pushback-tug').sockets.includes('Socket_Tow'));
});

test('prefabs, Animator Controllers, sprites, masks and metadata',()=>{
 for(const c of warlikeAirportAnimatorControllers)assert.deepEqual(validateAnimatorControllerAsset(c),[],c.id);for(const e of models){const g=e.nativePrefab.components.animatorGraph;assert.deepEqual(inspectAnimatorGraph(g),[],e.id);assert.deepEqual(g.states.map(s=>s.clip),e.animationClips)}
 assert.equal(warlikeAirportSprites2d.length,models.length*3);for(const s of warlikeAirportSprites2d)assert.ok(catalog.includes(s));const meta=JSON.parse(readFileSync(file('assets/free/warlike/airport/metadata.json'),'utf8'));assert.equal(meta.models.length,models.length);
 for(const m of meta.models)for(const view of ['side','top','iso']){const s=m.sprites[view],png=readFileSync(file(s.mask));assert.equal(png.readUInt32BE(16),s.width,m.id+' '+view);assert.equal(png.readUInt32BE(20),s.height)}
});
