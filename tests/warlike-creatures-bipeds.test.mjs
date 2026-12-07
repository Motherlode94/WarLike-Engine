import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseGlb} from '../js/assets/real-models-3d.js';
import {sampleRigPose,deformGlbParts,resolveAnimationClip} from '../js/core/gltf-animation.js';
import {createHumanoidAvatar,inspectHumanoidRestPose} from '../js/core/humanoid-avatar.js';
import {modelMaterials,assetMaterialPalettes,materialColorOverride} from '../js/core/model-material-colors.js';
import {warlikeCreatureModels3d,warlikeCreatureFamilies} from '../js/assets/warlike-creatures.js';
import {BIPED_BUDGETS,LOD1_DETAIL} from '../scripts/assets/build-warlike-creatures.mjs';

const file=path=>new URL('../'+path.replace(/^\.\//,''),import.meta.url);
const cache=new Map(),loadUrl=async url=>{if(!cache.has(url)){const b=readFileSync(file(url));cache.set(url,await parseGlb(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)))}return cache.get(url)},load=entry=>loadUrl(entry.url);
const bipeds=warlikeCreatureModels3d.filter(e=>e.rig?.humanoid===true),props=warlikeCreatureModels3d.filter(e=>e.category==='Props');
const clipOf=(g,name)=>g.rig.animations.find(c=>c.name===name),node=(g,name)=>g.rig.nodes.findIndex(n=>n.name===name);
const pose=(g,clip,phase)=>sampleRigPose(g.rig,clip?clipOf(g,clip):null,clip?clipOf(g,clip).duration*phase:0,{loop:false});
const at=(g,clip,phase,bone)=>{const i=node(g,bone);assert.ok(i>=0,bone);const w=pose(g,clip,phase).world[i];return [w[12],w[13],w[14]]};
const dist=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
const lowest=(g,clip,phase)=>{let min=1e9;for(const v of deformGlbParts(g,pose(g,clip,phase)))for(let i=1;i<v.length;i+=6){const y=v[i]*g.normalizationScale+g.normalizationCenter[1];assert.ok(Number.isFinite(y));if(y<min)min=y}return min};

test('goblins and skeletons: six bodies each, in the catalogue with their family packs',()=>{
 assert.deepEqual(warlikeCreatureFamilies.map(f=>f.id),['slime','goblin','skeleton']);
 for(const family of ['goblin','skeleton']){const mine=bipeds.filter(e=>e.taxonomy.family===family);assert.equal(mine.length,6,family);assert.ok(mine.every(e=>e.pack==='warlike-creatures-'+family+'s'));
  assert.ok(mine.some(e=>['boss','mini-boss'].includes(e.taxonomy.role)),family+' has a boss');assert.ok(mine.some(e=>e.taxonomy.role==='ranged')&&mine.some(e=>e.taxonomy.role==='caster'),family+' has a ranged one and a caster');
  // Really different bodies: heights and builds spread widely inside the family.
  const heights=mine.map(e=>e.collider.height),widths=mine.map(e=>e.collider.radius);assert.ok(Math.max(...heights)>1.6*Math.min(...heights),family+' heights '+heights);assert.ok(Math.max(...widths)>1.8*Math.min(...widths),family+' builds '+widths)}
});

test('every biped is a T-pose humanoid the engine Avatar maps, with sockets, named materials and embedded textures',async()=>{
 for(const entry of bipeds){const g=await load(entry);assert.deepEqual(g.materialWarnings,[],entry.id);
  const report=inspectHumanoidRestPose(g.rig,createHumanoidAvatar(g.rig));assert.deepEqual(report.errors,[],entry.id);assert.deepEqual(report.warnings,[],entry.id);assert.equal(report.pose,'t-pose',entry.id);assert.ok(report.skinned,entry.id);
  for(const socket of ['Socket_RightHand','Socket_LeftHand','Socket_Head','Socket_Back','Socket_Hip'])assert.ok(entry.rig.sockets.includes(socket)&&node(g,socket)>=0,entry.id+' '+socket);
  assert.ok(node(g,'Jaw')>=0,entry.id+' has a jaw');if(entry.taxonomy.family==='goblin')for(const ear of ['EarL','EarR'])assert.ok(node(g,ear)>=0,entry.id+' '+ear);
  assert.deepEqual(modelMaterials(g).map(m=>m.name).sort(),entry.rig.materials.slice().sort(),entry.id+' every declared material is used');
  assert.ok(g.parts.some(p=>p.texture&&p.texcoords.length/2===p.vertices.length/6),entry.id+' has an embedded texture with UVs');
  assert.ok(entry.triangles<=BIPED_BUDGETS[entry.taxonomy.tier],entry.id+' '+entry.triangles+' triangles');assert.ok(entry.rig.primitives<=18,entry.id+' draw calls '+entry.rig.primitives);
  // Detachable equipment: each piece is its own mesh node, so it can be hidden.
  const b=readFileSync(file(entry.url)),json=JSON.parse(b.subarray(20,20+b.readUInt32LE(12)).toString('utf8')),meshNodes=json.nodes.filter(n=>n.mesh!==undefined).map(n=>n.name);
  assert.ok(entry.rig.equipment.length>0,entry.id+' wears something');for(const piece of entry.rig.equipment)assert.ok(meshNodes.includes(piece),entry.id+' '+piece);assert.ok(meshNodes.includes('Body'));
  // Collider: a capsule about as tall as the creature, feet on the ground.
  const c=entry.collider;assert.equal(c.shape,'capsule');assert.ok(c.radius>.1&&c.height>=c.radius*2-1e-6&&Math.abs(c.centerY-c.height/2)<1e-6,entry.id+' collider');
  // Skins from another tribe or crypt: palettes name real materials and recolour them.
  const palettes=assetMaterialPalettes(entry);assert.ok(Object.keys(palettes).length>=4,entry.id+' palettes');for(const colours of Object.values(palettes))for(const name of Object.keys(colours))assert.ok(entry.rig.materials.includes(name),entry.id+' '+name);
  const first=Object.values(palettes)[1],[material,colour]=Object.entries(first)[0],part=g.parts.find(p=>p.materialName===material);assert.ok(materialColorOverride({materialColors:{[material]:colour}},part));
 }
});

test('biped clips: the body walks, strikes, falls and gets up; loops close',async()=>{
 for(const entry of bipeds){const g=await load(entry),clips=g.rig.animations,names=clips.map(c=>c.name),crawler=entry.id.endsWith('crawler');assert.deepEqual(names,entry.animationClips,entry.id);
  for(const name of ['Idle','Walk','Run','Attack','Hit','Death'])assert.ok(names.includes(name),entry.id+' '+name);if(!crawler)assert.ok(names.includes('Jump'),entry.id+' Jump');
  for(const [state,name] of [['idle','Idle'],['walk','Walk'],['attack','Attack'],['death','Death']])assert.equal(resolveAnimationClip(clips,state)?.name,name,entry.id+' '+state);
  for(const c of clips)for(const p of [0,.5,1])lowest(g,c.name,p);
  const H=entry.collider.height,head=(c,p)=>at(g,c,p,'mixamorig:Head')[1];
  assert.ok(lowest(g,'Idle',0)>-.08&&lowest(g,'Idle',0)<.1,entry.id+' idle stands on the ground ('+lowest(g,'Idle',0).toFixed(2)+')');
  // Walking moves the limbs: feet for those who have legs, hands for the crawler.
  const limb=crawler?'mixamorig:LeftHand':'mixamorig:LeftFoot';assert.ok(dist(at(g,'Walk',.25,limb),at(g,'Walk',.75,limb))>.08*H,entry.id+' walk moves '+limb);
  assert.ok(dist(at(g,'Attack',.55,'mixamorig:RightHand'),at(g,'Attack',0,'mixamorig:RightHand'))>.15*H,entry.id+' attack swings the right arm');
  assert.ok(head('Death',1)<.5*head('Idle',0)||crawler&&head('Death',1)<head('Idle',0),entry.id+' death ends on the ground');
  const near=(a,b,label)=>{for(const [i,m] of a.world.entries())for(let k=0;k<16;k++)assert.ok(Math.abs(m[k]-b.world[i][k])<3e-3,entry.id+' '+label+' '+g.rig.nodes[i].name)};
  for(const name of ['Idle','Walk','Run','Taunt','Sneak','Rattle'].filter(n=>names.includes(n)))near(pose(g,name,0),pose(g,name,1),name+' loops');
  if(entry.taxonomy.family==='goblin'){assert.ok(head('Sneak',.3)<.9*head('Idle',0),entry.id+' sneaks low');
   const jaw=p=>pose(g,'Taunt',p).world[node(g,'Jaw')],open=[0,.1,.2,.3,.4].map(p=>jaw(p)[5]);assert.ok(Math.max(...open)-Math.min(...open)>.01,entry.id+' taunt moves the jaw')}
  if(entry.taxonomy.family==='skeleton'){assert.ok(names.includes('Rise')&&names.includes('Rattle'),entry.id);
   assert.ok(Math.abs(head('Rise',1)-head('Idle',0))<.12*H,entry.id+' rise ends standing');assert.ok(head('Rise',0)<head('Rise',1)-(crawler?.01:.3*H),entry.id+' rise starts from the heap')}
  if(names.includes('Shoot')){const hand=at(g,'Shoot',.6,'mixamorig:LeftHand'),hips=at(g,'Shoot',.6,'mixamorig:Hips'),draw=at(g,'Shoot',.6,'mixamorig:RightHand');
   assert.ok(dist([hand[0],0,hand[2]],[hips[0],0,hips[2]])>.25*H*.5,entry.id+' bow arm stretched out');assert.ok(dist(hand,draw)>.2*H*.5,entry.id+' string drawn')}
  if(names.includes('Cast'))assert.ok(at(g,'Cast',.7,'mixamorig:LeftHand')[1]>at(g,'Idle',0,'mixamorig:LeftHand')[1]+.15*H,entry.id+' cast raises the arms');
  if(names.includes('Throw'))assert.ok(dist(at(g,'Throw',.5,'mixamorig:RightHand'),at(g,'Throw',.35,'mixamorig:RightHand'))>.2*H,entry.id+' throw');
 }
});

test('weapons: in the fist on their own bone, dropped on death, and available as standalone props',async()=>{
 const armed=bipeds.filter(e=>e.weapon);assert.ok(armed.length>=8);
 for(const entry of armed){const g=await load(entry);for(const name of ['Prop_Weapon','Socket_Weapon'])assert.ok(node(g,name)>=0,entry.id+' '+name);
  for(const c of ['Idle','Walk','Attack'])for(const p of [0,.5,1])assert.ok(dist(at(g,c,p,'Prop_Weapon'),at(g,c,p,'mixamorig:RightHand'))<1e-3,entry.id+' '+c+' weapon in the hand');
  const end=at(g,'Death',1,'Prop_Weapon');assert.ok(end[1]<.35,entry.id+' weapon on the ground ('+end[1].toFixed(2)+')');assert.ok(dist(end,at(g,'Death',1,'mixamorig:RightHand'))>.08,entry.id+' weapon left the hand');assert.ok(dist(end,at(g,'Death',.8,'Prop_Weapon'))<.02,entry.id+' weapon rests');
  assert.ok(props.some(p=>p.id===entry.weapon.prop),entry.id+' → '+entry.weapon.prop);assert.ok(entry.rig.equipment.includes('Weapon'))}
 for(const entry of bipeds.filter(e=>e.leftHand))assert.ok(props.some(p=>p.id===entry.leftHand.prop),entry.id+' bow prop');
 assert.equal(props.length,9);
 for(const entry of props){const g=await load(entry);assert.ok(!g.rig?.animations?.length,entry.id+' is static');assert.deepEqual(g.materialWarnings,[],entry.id);assert.ok(entry.triangles<400,entry.id);assert.equal(entry.attach.socket,'Socket_RightHand');
  // Origin in the fist: the grip is at the origin and the weapon runs along +Z.
  const c=g.normalizationCenter,size=entry.placeSize;assert.ok(Math.abs(c[0])<.2&&Math.abs(c[1])<.2,entry.id+' centred on its length axis');assert.ok(size[2]>=size[0]&&size[2]>=size[1]||entry.id.endsWith('bomb'),entry.id+' runs along Z')}
});

test('LOD 1: same rig, same clips, same materials, far fewer triangles',async()=>{
 for(const entry of bipeds){assert.equal(entry.lods.length,1,entry.id);const lod=entry.lods[0],g=await load(entry),low=await loadUrl(lod.url);
  assert.equal(lod.level,1);assert.ok(lod.triangles<.6*entry.triangles,entry.id+' LOD 1 '+lod.triangles+' / '+entry.triangles);assert.ok(LOD1_DETAIL<1);
  assert.deepEqual(low.rig.nodes.map(n=>n.name).filter(n=>!['Body','Cloth','Armor','Weapon','Hat','Pack','Shield'].includes(n)&&!n.startsWith('WarLike_')),g.rig.nodes.map(n=>n.name).filter(n=>!['Body','Cloth','Armor','Weapon','Hat','Pack','Shield'].includes(n)&&!n.startsWith('WarLike_')),entry.id+' same bones');
  assert.deepEqual(low.rig.animations.map(c=>c.name),g.rig.animations.map(c=>c.name),entry.id+' same clips');
  for(const m of modelMaterials(low))assert.ok(entry.rig.materials.includes(m.name),entry.id+' LOD material '+m.name);
  // Same size: it replaces the full model at a distance without a jump.
  assert.ok(Math.abs(low.normalizationScale-g.normalizationScale)<.12*g.normalizationScale,entry.id+' same size')}
});

test('the identity sheet describes the bipeds for the 2D and 2.5D versions: proportions, colours, equipment, clips',()=>{
 const identity=JSON.parse(readFileSync(file('assets/free/warlike/creatures/identity.json'),'utf8'));
 for(const entry of bipeds){const c=identity.creatures.find(x=>x.model3dId===entry.id);assert.ok(c,entry.id);assert.equal(c.family,entry.taxonomy.family);
  for(const key of ['legs','torso','head','shoulder','arm','height'])assert.ok(c.proportionsMetres[key]>0,entry.id+' '+key);assert.deepEqual(c.equipment,entry.rig.equipment);assert.deepEqual(c.clips,entry.animationClips);assert.ok(c.silhouette.length>15)}
});
