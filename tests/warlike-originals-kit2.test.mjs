// WarLike Originals · Kit 2: original models (CC0) built from procedural recipes, with 2D and 2.5D sprites.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {warlikeOriginalModels3d} from '../js/assets/warlike-original-models.js';
import {warlikeOriginalSprites2d} from '../js/assets/warlike-originals-2d.js';
import {warlikeOriginals} from '../scripts/assets/warlike-originals-recipes.mjs';
import {proceduralRecipeOfGlb} from '../js/core/procedural-mesh.js';
import {parseGlb} from '../js/assets/real-models-3d.js';
import {getAsset} from '../js/assets/catalog.js';
import {createHash} from 'node:crypto';
import {sampleRigPose,deformGlbParts} from '../js/core/gltf-animation.js';
import {buildProceduralMesh} from '../js/core/procedural-mesh.js';
import {KIT2_UPGRADES} from '../scripts/assets/warlike-vehicles/kit2.mjs';
const root=new URL('../',import.meta.url),file=p=>new URL(p.replace(/^\.\//,''),root);
const kit=warlikeOriginalModels3d.filter(a=>a.pack==='originals-kit2');

test('the generated files are up to date with the recipes',()=>{
 execFileSync(process.execPath,['scripts/assets/build-warlike-originals.mjs','--check'],{cwd:root,stdio:'pipe'});
});

test('at least 100 models across ten themes, CC0, each GLB loads and keeps its editable recipe',()=>{
 assert.equal(kit.length,warlikeOriginals.length);assert.ok(kit.length>=100);
 assert.deepEqual([...new Set(kit.map(a=>a.theme))].sort(),['action','adventure','city','medieval','military','nature','rpg','rts','simulation','survival']);
 for(const a of kit){
  assert.equal(a.license,'CC0-1.0');assert.equal(a.collection,'WarLike Originals');
  const b=readFileSync(file(a.url)),buffer=b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);
  const model=parseGlb(buffer);assert.ok(model.parts.length>0,a.id);
  // Rebuilt vehicles carry a static regeneration of their own geometry, so the procedural editor opens them again;
  // the recipe they were fitted into stays on disk under formerRecipe.
  if(a.rebuiltFrom){const kept=proceduralRecipeOfGlb(buffer);
   assert.ok(kept?.recipe?.parts?.length,a.id+' : la régénération procédurale manque dans le GLB');
   assert.equal(a.proceduralRegeneration,true,a.id);
   assert.ok(existsSync(file(a.proceduralRecipe)),a.proceduralRecipe);
   assert.ok(existsSync(file(a.formerRecipe)),a.formerRecipe);
   assert.notEqual(a.proceduralRecipe,a.formerRecipe,a.id);continue}
  assert.ok(model.parts.every(p=>p.metallic===0&&!p.exportDefaultMetal),a.id+' non-metal materials');
  assert.equal(proceduralRecipeOfGlb(buffer)?.recipe?.name,a.name,a.id+' recipe kept in the GLB');
  assert.ok(existsSync(file(a.proceduralRecipe)),a.proceduralRecipe);
 }
});

test('real sizes: placeSize in metres (64 px = 1 m), used for placement once #621 (dimensions3d) is merged',()=>{
 const h=id=>kit.find(a=>a.id==='warlike-kit2-'+id).placeSize[1]/64;
 assert.ok(h('pine-tree')>5&&h('pine-tree')<7,'pine '+h('pine-tree'));
 assert.ok(h('traffic-cone')>.6&&h('traffic-cone')<.9);
 assert.ok(h('castle-tower')>12,'tower '+h('castle-tower'));
 assert.ok(h('fire-hydrant')<1&&h('town-house')>7);
});

test('every model has a 2D side sprite and a 2.5D isometric sprite in the 2D catalog',()=>{
 assert.equal(warlikeOriginalSprites2d.length,kit.length*2);
 for(const s of warlikeOriginalSprites2d){
  assert.ok(existsSync(file(s.spriteUrl)),s.spriteUrl);assert.ok(['iso','side'].includes(s.view));
  assert.ok(s.width>=8&&s.height>=8);assert.equal(getAsset(s.id)?.id,s.id,'listed in the 2D catalog');
  assert.ok(kit.some(a=>a.id===s.model3dId));
 }
 const cone=warlikeOriginalSprites2d.find(s=>s.id==='warlike-kit2-side-traffic-cone');assert.ok(cone.height>40&&cone.height<60,'real size in 2D too: '+cone.height);
});

test('vehicles have real-world sizes next to a 1.83 m character',async()=>{
 const {buildProceduralMesh}=await import('../js/core/procedural-mesh.js');
 // [length, width, height] ranges in metres (height includes antennas and rotors).
 const real={tank:[[8.5,10.5],[3.3,3.9],[2.8,5]],apc:[[6,8],[2.6,3.3],[2.4,4.2]],helicopter:[[11,15],[10,13],[3.2,4.5]],'city-bus':[[10,13],[2.4,2.8],[3,3.6]],
  'compact-car':[[3.6,4.4],[1.6,2],[1.3,1.6]],'sports-car':[[4,4.8],[1.8,2.1],[1.1,1.35]],motorbike:[[1.9,2.4],[.6,.9],[.95,1.3]],'farm-tractor':[[3.3,4.3],[2,2.6],[2.4,3]],'delivery-van':[[5,6.5],[1.9,2.3],[2.1,2.8]],
  'military-truck':[[6.5,8.5],[2.4,2.8],[2.7,3.4]],'fighter-jet':[[13,17],[9,11.5],[4,5.5]],'fire-truck':[[8,10],[2.4,2.8],[2.8,3.5]],taxi:[[4.3,5],[1.7,2.1],[1.4,1.8]],
  bicycle:[[1.6,1.9],[.45,.7],[.95,1.15]],'box-truck':[[7,9],[2.4,2.7],[3.3,4]],ambulance:[[5.3,6.5],[2,2.3],[2.5,3]],'attack-helicopter':[[14,18],[12,15],[3,4.2]]};
 for(const [id,[L,W,H]] of Object.entries(real)){const r=warlikeOriginals.find(x=>x.id===id),[w,h,l]=buildProceduralMesh(r.recipe).bounds.size;
  for(const [v,[lo,hi],name] of [[l,L,'length'],[w,W,'width'],[h,H,'height']])assert.ok(v>=lo&&v<=hi,id+' '+name+' '+v.toFixed(2)+' m');}
});

test('Kit 2 vehicles rebuilt in place keep their identifier, path, origin, orientation and footprint',()=>{
 const rebuilt=kit.filter(a=>a.rebuiltFrom);assert.deepEqual(rebuilt.map(a=>a.id.replace('warlike-kit2-','')).sort(),Object.keys(KIT2_UPGRADES).sort());assert.ok(rebuilt.length>=30);
 for(const a of rebuilt){const id=a.id.replace('warlike-kit2-','');assert.equal(a.url,'./assets/free/warlike/originals-kit2/'+id+'.glb');assert.equal(a.pack,'originals-kit2');assert.equal(a.category,warlikeOriginals.find(x=>x.id===id).category);
  const b=readFileSync(file(a.url)),g=parseGlb(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)),old=buildProceduralMesh(warlikeOriginals.find(x=>x.id===id).recipe).bounds;
  // The historical model is kept, byte for byte the file main had at this path before the replacement.
  {const l=readFileSync(file(a.legacy.url));assert.equal(a.legacy.sha256,createHash('sha256').update(l).digest('hex'),a.id+' legacy');assert.equal(a.legacy.bytes,l.length);assert.ok(parseGlb(l.buffer.slice(l.byteOffset,l.byteOffset+l.byteLength)).parts.length>0,a.id+' legacy loads')}
  // The file is the one the catalogue describes: a loader can tell it from a cached copy of the old model.
  assert.equal(a.bytes,b.length);assert.equal(a.sha256,createHash('sha256').update(b).digest('hex'),a.id+' sha256');
  // Same box on the ground: length and width to the centimetre, origin where the old model had it, height close.
  const lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];for(const v of deformGlbParts(g,sampleRigPose(g.rig,null,0,{loop:false})))for(let i=0;i<v.length;i+=6)for(let k=0;k<3;k++){const p=v[i+k]*g.normalizationScale+g.normalizationCenter[k];lo[k]=Math.min(lo[k],p);hi[k]=Math.max(hi[k],p)}
  for(const k of [0,2]){assert.ok(Math.abs(lo[k]-old.min[k])<.02,a.id+' min '+'xyz'[k]+' '+lo[k].toFixed(3)+' / '+old.min[k].toFixed(3));assert.ok(Math.abs(hi[k]-lo[k]-old.size[k])<.02,a.id+' size '+'xyz'[k])}
  assert.ok(Math.abs(lo[1]-old.min[1])<.03,a.id+' stands where the old model stood');const h=(hi[1]-lo[1])/old.size[1];// The old field gun was drawn with its barrel raised; the new one rests with the barrel level, hence a lower box.
  assert.ok(h>(id==='artillery-gun'?.5:.65)&&h<1.7,a.id+' height ratio '+h.toFixed(2));
  // The new model: independent parts, clips, sockets.
  const names=g.rig.animations.map(c=>c.name);assert.deepEqual(names,a.animationClips);const veh=a.category==='Vehicles'&&!['wooden-cart'].includes(id);assert.ok(names.length>=(veh?2:1)&&a.parts.length>=(veh?2:1)&&a.sockets.length>=1,a.id+' parts, clips, sockets');assert.ok(a.triangles>(veh?1000:60)&&a.triangles<=12000,a.id+' '+a.triangles);
  // Aircraft, boats and the towed gun have no Drive clip: the wheel checks are for the land vehicles.
  if(!names.includes('Drive')||!a.parts.some(p=>p.startsWith('Wheel_')))continue;assert.ok(names.includes('Reverse'),a.id);
  const at=name=>{const i=g.rig.nodes.findIndex(n=>n.name===name);assert.ok(i>=0,a.id+' '+name);const m=sampleRigPose(g.rig,null,0,{loop:false}).world[i];return [m[12],m[13],m[14]]};
  const wheel=a.parts.find(p=>p.startsWith('Wheel_')),w0=at(wheel),c=g.rig.animations.find(x=>x.name==='Drive'),i=g.rig.nodes.findIndex(n=>n.name===wheel),m1=sampleRigPose(g.rig,c,c.duration*.125,{loop:false}).world[i];
  assert.ok(Math.hypot(m1[12]-w0[0],m1[13]-w0[1],m1[14]-w0[2])<1e-5,a.id+' the wheel spins on its axle')}
});

test('the five civil vehicles drawn for the Kit 2 have their moving parts, clips and sockets',()=>{
 const want={'city-bus':[['Door_1A','Door_1B','Door_2A','Door_2B','Wheel_L1','Wheel_R2','SteeringWheel'],['Drive','Steer','DoorsOpen'],['Socket_Driver','Socket_Passengers']],
  'garbage-truck':[['Tailgate','Lifter','Door_L','Wheel_L3'],['Drive','TailgateRaise','BinLift'],['Socket_Hopper','Socket_Bin']],
  bicycle:[['Wheel_F','Wheel_R','Crank','Pedal_L','Pedal_R','Steer'],['Drive','Steer'],['Socket_Rider','Socket_Foot_L']],
  rowboat:[['Oar_L','Oar_R'],['OarsOut','Row'],['Socket_Rower','Socket_Waterline']],
  'survival-raft':[['Sail','Rudder'],['Steer','SailTrim'],['Socket_Helm','Socket_Masthead']]};
 for(const [id,[parts,clips,sockets]] of Object.entries(want)){const a=warlikeOriginalModels3d.find(x=>x.id==='warlike-kit2-'+id);assert.equal(a.rebuiltFrom,id,id);
  for(const p of parts)assert.ok(a.parts.includes(p),id+' part '+p);for(const c of clips)assert.ok(a.animationClips.includes(c),id+' clip '+c);for(const s of sockets)assert.ok(a.sockets.includes(s),id+' socket '+s);
  // No clip moves the body: Hull has no channel.
  const b=readFileSync(new URL('../'+a.url.slice(2),import.meta.url)),json=JSON.parse(b.subarray(20,20+b.readUInt32LE(12)).toString()),hull=json.nodes.findIndex(n=>n.name==='Hull');
  for(const an of json.animations)assert.ok(an.channels.every(c=>c.target.node!==hull),id+' '+an.name+' leaves Hull still');
  assert.ok(a.triangles>=900&&a.triangles<=6500,id+' '+a.triangles)}
});

test('three visual states under one reference: every Kit 2 model has its damaged-light and damaged files',()=>{
 const json=f=>{const b=readFileSync(f),n=b.readUInt32LE(12);return JSON.parse(b.subarray(20,20+n).toString('utf8'))},sha=f=>createHash('sha256').update(readFileSync(f)).digest('hex'),rebuilt=kit.filter(a=>a.rebuiltFrom);assert.equal(rebuilt.length,125);
 for(const a of rebuilt){assert.deepEqual(Object.keys(a.states),['master','damagedLight','damaged']);assert.equal(a.states.master.url,a.url);assert.equal(a.states.master.sha256,a.sha256);const m=json(file(a.url)),names=j=>j.nodes.map(n=>n.name).sort();
  for(const k of ['damagedLight','damaged']){const f=file(a.states[k].url);assert.equal(sha(f),a.states[k].sha256,a.id+' '+k);assert.notEqual(a.states[k].sha256,a.sha256,a.id+' '+k+' differs from the master')}
  const light=json(file(a.states.damagedLight.url));assert.deepEqual(names(light),names(m),a.id+' damaged-light keeps the nodes');assert.deepEqual(light.animations.map(c=>c.name),m.animations.map(c=>c.name),a.id);
  for(const p of ['Paint1','Paint2','Paint3'])if(m.materials.some(x=>x.name===p))assert.ok(light.materials.some(x=>x.name===p),a.id+' damaged-light keeps '+p);
  assert.ok(json(file(a.states.damaged.url)).materials.some(x=>['Burnt','Rust','Hole'].includes(x.name)),a.id+' wreck shows damage')}
 assert.equal(kit.filter(a=>/-damaged/.test(a.id)).length,0,'no extra catalogue card for a state')});
