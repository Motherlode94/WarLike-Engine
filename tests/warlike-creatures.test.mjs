import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {parseGlb,realModels3d} from '../js/assets/real-models-3d.js';
import {sampleRigPose,deformGlbParts,resolveAnimationClip} from '../js/core/gltf-animation.js';
import {materialColorOverride,modelMaterials,assetMaterialPalettes,applyMaterialPalette} from '../js/core/model-material-colors.js';
import {warlikeCreatureModels3d} from '../js/assets/warlike-creatures.js';
import {warlikeCreatureSprites2d} from '../js/assets/warlike-creatures-2d.js';
import {catalog} from '../js/assets/catalog.js';
import {SLIMES,SLIME_CLIP_NAMES} from '../scripts/assets/warlike-creatures/slimes.mjs';
import {BUDGETS,FAMILIES,PROPS} from '../scripts/assets/build-warlike-creatures.mjs';
const creatures=warlikeCreatureModels3d.filter(e=>e.category==='Monsters'),slimes=creatures.filter(e=>e.taxonomy.family==='slime'),SPECIES=FAMILIES.flatMap(f=>f.species);
import {TEXTURE_SIZE} from '../scripts/assets/warlike-creatures/texture.mjs';

const file=path=>new URL('../'+path.replace(/^\.\//,''),import.meta.url);
const cache=new Map(),load=async entry=>{if(!cache.has(entry.id)){const b=readFileSync(file(entry.url));cache.set(entry.id,await parseGlb(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)))}return cache.get(entry.id)};
const clipOf=(g,name)=>g.rig.animations.find(c=>c.name===name),node=(g,name)=>g.rig.nodes.findIndex(n=>n.name===name);
const pose=(g,clip,phase)=>sampleRigPose(g.rig,clip?clipOf(g,clip):null,clip?clipOf(g,clip).duration*phase:0,{loop:false});
const bounds=(g,clip,phase)=>{const parts=deformGlbParts(g,pose(g,clip,phase)),min=[1e9,1e9,1e9],max=[-1e9,-1e9,-1e9];
 for(const v of parts)for(let i=0;i<v.length;i+=6)for(let a=0;a<3;a++){const x=v[i+a]*g.normalizationScale+g.normalizationCenter[a];assert.ok(Number.isFinite(x));min[a]=Math.min(min[a],x);max[a]=Math.max(max[a],x)}return {min,max,size:max.map((v,i)=>v-min[i])}};

test('the creature GLB files, catalogues, sprites and identity sheet are up to date with their recipes',()=>{
 execFileSync(process.execPath,['scripts/assets/build-warlike-creatures.mjs','--check'],{cwd:new URL('..',import.meta.url),stdio:'pipe'});
 assert.deepEqual(warlikeCreatureModels3d.map(e=>e.id),[...SPECIES.map(s=>'warlike-creature-'+s.id),...PROPS.map(p=>'warlike-creature-prop-'+p.id),...warlikeCreatureModels3d.filter(e=>e.madeFor).map(e=>e.id)]);assert.equal(new Set(warlikeCreatureModels3d.map(e=>e.id)).size,warlikeCreatureModels3d.length);assert.deepEqual(slimes.map(e=>e.id),SLIMES.map(s=>'warlike-creature-'+s.id));
 const atlas=JSON.parse(readFileSync(file('assets/free/warlike/creatures/previews/atlas.json'),'utf8')).items;
 for(const e of warlikeCreatureModels3d){assert.ok(realModels3d.includes(e),e.id+' is in the 3D catalogue');assert.ok(atlas[e.thumbnailUrl?.split('/').pop()],e.id+' has a thumbnail');assert.deepEqual(e.taxonomy.games,['slime-adventure'])}
 for(const element of ['fire','water','ice','earth','wind','nature','lightning','poison','light','dark'])assert.equal(slimes.filter(e=>e.taxonomy.element===element&&e.taxonomy.tier==='elemental').length,1,element);
 for(const tier of ['rare','evolved','legendary'])assert.ok(slimes.some(e=>e.taxonomy.tier===tier),tier);assert.ok(slimes.some(e=>e.taxonomy.role==='boss'));assert.ok(slimes.some(e=>e.taxonomy.role==='mini-boss'));
});

test('2D and 2.5D: every creature has a side sprite and an isometric sprite at real size, linked to its 3D model',()=>{
 assert.equal(warlikeCreatureSprites2d.length,creatures.length*2);
 const png=path=>{const b=readFileSync(file(path));assert.equal(b.readUInt32BE(0),0x89504e47);return [b.readUInt32BE(16),b.readUInt32BE(20)]};
 for(const e of creatures)for(const view of ['side','iso']){const s=warlikeCreatureSprites2d.find(x=>x.model3dId===e.id&&x.view===view);assert.ok(s,e.id+' '+view);assert.ok(catalog.includes(s),s.id+' is in the 2D catalogue');
  assert.deepEqual(png(s.spriteUrl),[s.width,s.height],s.id);
  // 64 px = 1 m: the sprite is about as large as the model (a view at an angle shows a little more).
  // (placeSize is the rest pose; the sprite shows Idle, arms down: the height is what both share.)
  const [w,h,d]=e.placeSize,drawn=Math.max(s.width,s.height);assert.ok(drawn>h*.7&&drawn<Math.max(w,h,d)*1.5,s.id+' '+drawn+' px for a height of '+h+' px')}
 const identity=JSON.parse(readFileSync(file('assets/free/warlike/creatures/identity.json'),'utf8'));
 for(const c of identity.creatures){const e=warlikeCreatureModels3d.find(x=>x.id===c.model3dId);assert.ok(e,c.id);assert.ok(Math.abs(c.heightMetres*64-e.placeSize[1])<=1,c.id+' same height in the sheet and the catalogue');assert.ok(c.silhouette.length>10);assert.ok(existsSync(file(c.sprites.iso))&&existsSync(file(c.sprites.side)));
  for(const name of Object.keys(c.colours))assert.ok(e.rig.materials.includes(name),c.id+' '+name)}
});

test('every slime loads in the engine: its own rig, named materials, embedded textures, within its budget',async()=>{
 for(const entry of slimes){const g=await load(entry);assert.deepEqual(g.materialWarnings,[],entry.id);
  for(const bone of ['Root','Body','Top','EyeL','Mouth'])assert.ok(node(g,bone)>=0,entry.id+' '+bone);assert.ok(entry.rig.bones>=8,entry.id);assert.equal(entry.rig.humanoid,false);
  assert.ok(entry.triangles<=BUDGETS[entry.taxonomy.tier],entry.id+' '+entry.triangles+' triangles');assert.ok(entry.rig.primitives<=14,entry.id+' draw calls');
  const names=modelMaterials(g).map(m=>m.name);assert.deepEqual(names.slice().sort(),entry.rig.materials.slice().sort(),entry.id+' every declared material is used and named');
  const textured=g.parts.filter(p=>p.texture);assert.ok(textured.length>0,entry.id+' has an embedded texture');
  for(const p of textured){assert.equal(p.texcoords.length/2,p.vertices.length/6,entry.id+' UVs');const b=Buffer.from(p.texture.bytes);assert.equal(b.readUInt32BE(0),0x89504e47);assert.equal(b.readUInt32BE(16),TEXTURE_SIZE);
   for(const uv of p.texcoords)assert.ok(uv>=-1e-6&&uv<=1+1e-6,entry.id+' UV in range')}
  assert.ok(entry.rig.textures.length>0);assert.deepEqual(entry.textureFiles,[],'textures are inside the GLB');
  const rest=bounds(g,null,0);assert.ok(rest.min[1]>-.02&&rest.min[1]<.03,entry.id+' stands on the ground');assert.ok(Math.abs((rest.min[0]+rest.max[0])/2)<.25*rest.size[0],entry.id+' centred');
 }
});

test('slime clips really move the body: hop, lunge, recoil, melt, and loops close',async()=>{
 for(const entry of slimes){const g=await load(entry),clips=g.rig.animations;assert.deepEqual(clips.map(c=>c.name),SLIME_CLIP_NAMES,entry.id);
  for(const [state,name] of [['idle','Idle'],['walk','Walk'],['jump','Jump'],['attack','Attack'],['death','Death']])assert.equal(resolveAnimationClip(clips,state)?.name,name,entry.id+' '+state);
  const rest=bounds(g,null,0),H=rest.size[1],root=(clip,p)=>{const w=pose(g,clip,p).world[node(g,'Root')];return [w[12],w[13],w[14]]};
  for(const c of clips)for(const p of [0,.25,.5,.75,1])bounds(g,c.name,p);
  assert.ok(root('Walk',.46)[1]>.05*H&&root('Run',.46)[1]>root('Walk',.46)[1],entry.id+' hops, higher when running');assert.ok(Math.abs(root('Walk',0)[1])<1e-6);
  assert.ok(root('Jump',.55)[1]>root('Run',.46)[1],entry.id+' jump is the highest');
  assert.ok(root('Attack',.44)[2]>.15*rest.size[2],entry.id+' lunges forward');assert.ok(root('Hit',.5)[2]<-.05,entry.id+' recoils');
  const squashed=bounds(g,'Walk',.75).size[1],stretched=bounds(g,'Walk',.3);assert.ok(squashed<stretched.size[1],entry.id+' squashes on landing, stretches in the air');
  const dead=bounds(g,'Death',1);assert.ok(dead.size[1]<.45*H,entry.id+' melts ('+(dead.size[1]/H).toFixed(2)+')');assert.ok(dead.size[0]>rest.size[0]*1.15,entry.id+' spreads into a puddle');
  // Spawn ends on the rest pose; loops start where they end.
  const near=(a,b,label)=>{for(const [i,m] of a.world.entries())for(let k=0;k<16;k++)assert.ok(Math.abs(m[k]-b.world[i][k])<2e-3,entry.id+' '+label+' '+g.rig.nodes[i].name)};
  for(const name of ['Idle','Walk','Run'])near(pose(g,name,0),pose(g,name,1),name+' loops');
  const blink=pose(g,'Idle',.51).world[node(g,'EyeL')],open=pose(g,'Idle',.1).world[node(g,'EyeL')];assert.ok(Math.hypot(blink[4],blink[5],blink[6])<.5*Math.hypot(open[4],open[5],open[6]),entry.id+' blinks');
 }
});

// Occupancy of the front and side views on a 20×20 grid, normalised by the creature's largest extent.
function silhouette(g){const parts=deformGlbParts(g,pose(g,'Idle',0)),pts=[];for(const v of parts)for(let i=0;i<v.length;i+=18){const t=[0,1,2].map(k=>[0,1,2].map(a=>v[i+k*6+a]*g.normalizationScale+g.normalizationCenter[a]));
  for(let a=0;a<=6;a++)for(let b=0;b<=6-a;b++){const c=6-a-b;pts.push([0,1,2].map(k=>(t[0][k]*a+t[1][k]*b+t[2][k]*c)/6))}}
 const lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];for(const p of pts)for(let a=0;a<3;a++){if(p[a]<lo[a])lo[a]=p[a];if(p[a]>hi[a])hi[a]=p[a]}const ext=Math.max(...hi.map((v,i)=>v-lo[i])),N=20,cells=new Set();
 for(const p of pts){const cell=a=>Math.min(N-1,Math.floor((p[a]-(lo[a]+hi[a])/2)/ext*N+N/2)),y=Math.min(N-1,Math.floor((p[1]-lo[1])/ext*N));cells.add('f'+cell(0)+':'+y);cells.add('s'+cell(2)+':'+y)}return cells}
test('a species is a shape, not a colour: no two silhouettes are the same',async()=>{
 const shapes=[];for(const entry of creatures.filter(e=>!e.variantOf))shapes.push([entry.id,silhouette(await load(entry))]);let worst=['',0];
 for(let i=0;i<shapes.length;i++)for(let j=i+1;j<shapes.length;j++){const [a,b]=[shapes[i][1],shapes[j][1]],inter=[...a].filter(c=>b.has(c)).length,iou=inter/(a.size+b.size-inter);if(iou>worst[1])worst=[shapes[i][0]+' / '+shapes[j][0],iou];
  assert.ok(iou<.82,shapes[i][0]+' and '+shapes[j][0]+' are too alike ('+iou.toFixed(2)+')')}
 assert.ok(worst[1]>0,worst[0]);
});

test('materials can be recoloured without touching the model, and palettes only name real materials',async()=>{
 for(const entry of slimes){const g=await load(entry),palettes=assetMaterialPalettes(entry);
  for(const [name,colours] of Object.entries(palettes))for(const material of Object.keys(colours))assert.ok(entry.rig.materials.includes(material),entry.id+' palette '+name+' → '+material);
  const o={},gelParts=g.parts.filter(p=>p.materialName==='Gel');assert.ok(gelParts.length>0,entry.id+' has a Gel material');
  o.materialColors={Gel:'#ff00ff'};const c=materialColorOverride(o,gelParts[0]);assert.ok(c&&c[0]>.9&&c[1]<.01,entry.id);assert.equal(c[3],gelParts[0].color[3],entry.id+' keeps the jelly transparency');
  assert.equal(materialColorOverride(o,g.parts.find(p=>p.materialName!=='Gel')),null);
  if(Object.keys(palettes).length){const first=Object.values(palettes)[0],x={};assert.equal(applyMaterialPalette(x,first),Object.keys(first).length)}}
 assert.ok(Object.keys(assetMaterialPalettes(warlikeCreatureModels3d[0])).length>=4,'the common slime comes in several colours — one species');
});

test('the 2D ↔ 3D correspondence table is up to date, names real 3D models and removes nothing',()=>{
 execFileSync(process.execPath,['scripts/assets/build-warlike-correspondence.mjs','--check'],{cwd:new URL('..',import.meta.url),stdio:'pipe'});
 const table=JSON.parse(readFileSync(file('assets/free/warlike/correspondence.json'),'utf8')),ids=new Set(realModels3d.map(e=>e.id)),known=new Set(JSON.parse(readFileSync(file('scripts/assets/warlike-originals-2d-ids.json'),'utf8')).ids);
 for(const row of table.rows){if(row.model3d)assert.ok(ids.has(row.model3d),row.key+' → '+row.model3d);for(const id of row.sprite2d||[])assert.ok(known.has(id),row.key+' → '+id);assert.ok(row.model3d||row.sprite2d.length,row.key)}
 // Every 3D creature and soldier is in the table, and every 2D slime and soldier too.
 for(const e of creatures)assert.ok(table.rows.some(r=>r.model3d===e.id),e.id);
 for(const id of known)if(/^free-wlo2d-(military-|slime-adventure-slime-)/.test(id))assert.ok(table.rows.some(r=>r.sprite2d?.includes(id)),id);
 // The ten elemental slimes are paired with their three 2D stages, the adult first.
 for(const [en,fr] of Object.entries(table.elements)){const row=table.rows.find(r=>r.model3d==='warlike-creature-'+en+'-slime');assert.equal(row.status,'paired',en);assert.deepEqual(row.sprite2d,[2,1,3].map(n=>'free-wlo2d-slime-adventure-slime-'+fr+'-'+n))}
});
