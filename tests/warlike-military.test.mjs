import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {parseGlb,realModels3d} from '../js/assets/real-models-3d.js';
import {createHumanoidAvatar,inspectHumanoidRestPose} from '../js/core/humanoid-avatar.js';
import {sampleRigPose,deformGlbParts,resolveAnimationClip} from '../js/core/gltf-animation.js';
import {warlikeMilitaryModels3d,warlikeMilitaryPalettes,warlikeMilitaryWeaponClips} from '../js/assets/warlike-military.js';
import {warlikeCharacterModels3d} from '../js/assets/warlike-characters.js';
import {MILITARY,ARMIES,ROLES,WEAPONS} from '../scripts/assets/warlike-characters/military.mjs';
import {MILITARY_CLIP_NAMES} from '../scripts/assets/warlike-characters/military-clips.mjs';
import {TRIANGLE_BUDGET} from '../scripts/assets/build-warlike-military.mjs';

const soldiers=warlikeMilitaryModels3d.filter(e=>e.category==='Characters'),props=warlikeMilitaryModels3d.filter(e=>e.category==='Props');
const cache=new Map(),load=async entry=>{if(!cache.has(entry.id)){const b=readFileSync(new URL('../'+entry.url.slice(2),import.meta.url));cache.set(entry.id,await parseGlb(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)))}return cache.get(entry.id)};
const clipOf=(g,name)=>g.rig.animations.find(c=>c.name===name);
const boneAt=(g,clip,phase,name)=>{const pose=sampleRigPose(g.rig,clip,clip.duration*phase,{loop:false}),i=g.rig.nodes.findIndex(n=>n.name===name);assert.ok(i>=0,name);return [pose.world[i][12],pose.world[i][13],pose.world[i][14]]};
const dist=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
const width=(g,clip,phase)=>{const parts=deformGlbParts(g,sampleRigPose(g.rig,clip,clip.duration*phase,{loop:false}));let min=1e9,max=-1e9;
 for(const v of parts)for(let i=0;i<v.length;i+=6){const x=v[i]*g.normalizationScale+g.normalizationCenter[0];assert.ok(Number.isFinite(x));min=Math.min(min,x);max=Math.max(max,x)}return max-min};

test('the military GLB files, their weapons and the catalogue are up to date with their recipes',()=>{
 execFileSync(process.execPath,['scripts/assets/build-warlike-military.mjs','--check'],{cwd:new URL('..',import.meta.url),stdio:'pipe'});
 assert.equal(MILITARY.length,ARMIES.length*(ROLES.length+3));
 assert.deepEqual(soldiers.map(e=>e.id),MILITARY.map(c=>'warlike-military-'+c.id));
 assert.deepEqual(props.map(e=>e.id),WEAPONS.map(w=>'warlike-military-weapon-'+w.id));
 assert.equal(new Set(warlikeMilitaryModels3d.map(e=>e.id)).size,warlikeMilitaryModels3d.length,'stable, unique ids');
 const atlas=JSON.parse(readFileSync(new URL('../assets/free/warlike/military/previews/atlas.json',import.meta.url),'utf8')).items;
 for(const e of warlikeMilitaryModels3d){assert.ok(realModels3d.includes(e),e.id+' is in the 3D catalog');assert.ok(atlas[e.thumbnailUrl?.split('/').pop()],e.id+' has a thumbnail in the atlas')}
});

test('every army has the sixteen roles, and its rifleman in the four environments',()=>{
 for(const army of ARMIES){const mine=soldiers.filter(e=>e.taxonomy.faction===army.id);
  assert.deepEqual([...new Set(mine.map(e=>e.taxonomy.role))].sort(),ROLES.map(r=>r.id).sort(),army.id);
  assert.deepEqual(mine.filter(e=>e.taxonomy.role==='rifleman').map(e=>e.taxonomy.variant).sort(),['desert','forest','urban','winter'],army.id);
  assert.equal(mine[0].pack,'warlike-military-'+army.id);assert.deepEqual(mine[0].taxonomy.games,['iron-defiance','broken-front'])}
});

test('every soldier is a skinned humanoid in T-pose that the engine Avatar maps without errors',async()=>{
 for(const entry of soldiers){const g=await load(entry),avatar=createHumanoidAvatar(g.rig),report=inspectHumanoidRestPose(g.rig,avatar);
  assert.deepEqual(report.errors,[],entry.id);assert.deepEqual(report.warnings,[],entry.id);assert.equal(report.pose,'t-pose',entry.id);assert.ok(report.skinned,entry.id);
  for(const socket of entry.rig.sockets)assert.ok(g.rig.nodes.some(n=>n.name===socket),entry.id+' socket '+socket);
  assert.ok(entry.triangles<TRIANGLE_BUDGET,entry.id+' triangles '+entry.triangles);assert.ok(entry.rig.primitives<=44,entry.id+' draw calls '+entry.rig.primitives);
  const armed=!!entry.weapon;assert.deepEqual(g.rig.animations.map(c=>c.name).filter(n=>!n.startsWith('Face_')),MILITARY_CLIP_NAMES(armed),entry.id);
  for(const [state,name] of [['idle','Idle'],['walk','Walk'],['jump','Jump'],['attack','Attack'],['death','Death']])assert.equal(resolveAnimationClip(g.rig.animations,state)?.name,name);
  const head=boneAt(g,clipOf(g,'Idle'),0,'mixamorig:Head')[1];assert.ok(head>1.4&&head<1.7,entry.id+' head height');
  assert.ok(boneAt(g,clipOf(g,'Death'),1,'mixamorig:Head')[1]<.45,entry.id+' death ends lying down');
 }
});

test('the weapon stays in the hands to fight, goes on the back to interact, carry and climb, and is dropped on death',async()=>{
 assert.deepEqual(warlikeMilitaryWeaponClips.slung,['Interact','Carry','Climb']);
 for(const entry of soldiers.filter(e=>e.weapon)){const g=await load(entry);
  for(const name of ['Prop_Weapon','Socket_Weapon','Socket_Sling'])assert.ok(g.rig.nodes.some(n=>n.name===name),entry.id+' '+name);
  assert.ok(props.some(p=>p.id===entry.weapon.prop),entry.id+' has a matching weapon prop');const holstered=entry.weapon.carry==='holster';
  const hand=(c,p)=>boneAt(g,clipOf(g,c),p,'mixamorig:RightHand'),weapon=(c,p)=>boneAt(g,clipOf(g,c),p,'Prop_Weapon'),spine=(c,p)=>boneAt(g,clipOf(g,c),p,holstered?'mixamorig:RightUpLeg':'mixamorig:Spine2');
  for(const c of warlikeMilitaryWeaponClips.inHand)for(const p of [0,.5,1])assert.ok(dist(hand(c,p),weapon(c,p))<1e-3,entry.id+' '+c+' weapon in the hand');
  for(const c of warlikeMilitaryWeaponClips.slung)for(const p of [0,.5,1]){const w=weapon(c,p),s=spine(c,p);
   assert.ok(dist(w,hand(c,p))>(holstered?.08:.12),entry.id+' '+c+' hand is free');assert.ok(dist(w,s)<.75,entry.id+' '+c+' weapon follows the back ('+dist(w,s).toFixed(2)+')')}
  // Death: in the hand at first, then on the ground, away from the hand, and it stays there.
  assert.ok(dist(hand('Death',0),weapon('Death',0))<1e-3,entry.id+' death starts armed');
  const end=weapon('Death',1);assert.ok(end[1]<.25,entry.id+' weapon on the ground ('+end[1].toFixed(2)+')');assert.ok(dist(end,weapon('Death',.7))<.02,entry.id+' weapon rests');
  // Sling puts it on the back, Unsling brings it back.
  assert.ok(dist(weapon('Sling',0),hand('Sling',0))<1e-3);assert.ok(dist(weapon('Sling',1),hand('Sling',1))>(holstered?.08:.12));assert.ok(dist(weapon('Unsling',1),hand('Unsling',1))<1e-3);
 }
});

test('every speciality carries its own weapon: inside an army, no two roles share a model',async()=>{
 for(const army of ARMIES){const mine=soldiers.filter(e=>e.taxonomy.faction===army.id&&e.taxonomy.variant===warlikeMilitaryPalettes[army.id].home);
  assert.equal(mine.length,ROLES.length);assert.ok(mine.every(e=>e.weapon),army.id+' everybody is armed');
  assert.equal(new Set(mine.map(e=>e.weapon.prop)).size,ROLES.length,army.id+' has sixteen different weapons');}
 const kind=role=>[...new Set(soldiers.filter(e=>e.taxonomy.role===role).map(e=>e.weapon.kind))];
 assert.deepEqual(kind('marksman'),['sniper-rifle']);assert.deepEqual(kind('support'),['machine-gun']);assert.deepEqual(kind('engineer'),['shotgun']);assert.deepEqual(kind('antiair'),['missile-launcher']);assert.deepEqual(kind('officer'),['pistol']);
 // Aiming, the barrel (-X of the weapon bone) points straight ahead and the left hand is on the weapon.
 for(const entry of soldiers.filter(e=>e.taxonomy.variant===warlikeMilitaryPalettes[e.taxonomy.faction].home)){const g=await load(entry),clip=clipOf(g,'Aim'),pose=sampleRigPose(g.rig,clip,0,{loop:false}),m=pose.world[g.rig.nodes.findIndex(n=>n.name==='Prop_Weapon')];
  assert.ok(-m[2]/Math.hypot(m[0],m[1],m[2])>.94,entry.id+' aims forward');
  assert.ok(dist(boneAt(g,clip,0,'mixamorig:LeftHand'),boneAt(g,clip,0,'mixamorig:RightHand'))<.6,entry.id+' left hand near the weapon');}
});

test('Interact starts and ends with the arms down (no T-pose frame), for soldiers and for the shared characters',async()=>{
 const sample=[...soldiers.filter(e=>['rifleman','medic','pilot'].includes(e.taxonomy.role)&&e.taxonomy.variant===warlikeMilitaryPalettes[e.taxonomy.faction].home),
  ...warlikeCharacterModels3d.filter(e=>['warlike-character-civilian-man','warlike-character-nurse','warlike-character-worker'].includes(e.id))];
 for(const entry of sample){const g=await load(entry);
  for(const clip of ['Interact','Attack'])for(const p of [0,1]){if(clip==='Attack'&&entry.weapon)continue;const w=width(g,clipOf(g,clip),p);assert.ok(w<1.25,entry.id+' '+clip+' at '+p+': width '+w.toFixed(2))}
  // The hand does reach forward in the middle of the clip.
  const reach=boneAt(g,clipOf(g,'Interact'),.55,'mixamorig:RightHand')[2]-boneAt(g,clipOf(g,'Interact'),0,'mixamorig:RightHand')[2];assert.ok(reach>.2,entry.id+' reaches '+reach.toFixed(2));
 }
});

test('uniform palettes: Camo1..Camo4 exist on every camouflaged soldier and each environment variant uses its palette',async()=>{
 const hex=c=>'#'+c.slice(0,3).map(v=>Math.round(255*(v<=.0031308?v*12.92:1.055*v**(1/2.4)-.055)).toString(16).padStart(2,'0')).join('');
 for(const entry of soldiers){const p=entry.materialPalettes;assert.deepEqual(Object.keys(p),['forest','desert','urban','winter'],entry.id);
  for(const env of Object.keys(p))assert.deepEqual(Object.keys(p[env]),['Camo1','Camo2','Camo3','Camo4']);
  if(!['crew','pilot'].includes(entry.taxonomy.role))assert.ok(entry.rig.materials.includes('Camo1'),entry.id)}
 for(const army of ARMIES)for(const env of ['forest','desert','urban','winter']){
  const entry=soldiers.find(e=>e.taxonomy.faction===army.id&&e.taxonomy.role==='rifleman'&&e.taxonomy.variant===env),b=readFileSync(new URL('../'+entry.url.slice(2),import.meta.url));
  const json=JSON.parse(b.subarray(20,20+b.readUInt32LE(12)).toString('utf8')),m=json.materials.find(x=>x.name==='Camo1');
  assert.equal(hex(m.pbrMetallicRoughness.baseColorFactor),entry.materialPalettes[env].Camo1,entry.id);
  // Cloth is never metallic; only weapons and buckles are.
  for(const x of json.materials.filter(x=>/^(Camo|Vest|Pack|Pouch|Webbing|Skin)/.test(x.name)))assert.equal(x.pbrMetallicRoughness.metallicFactor,0,entry.id+' '+x.name);
 }
});

test('weapon props are static, light, in metres, with the grip at the origin (they attach to Socket_RightHand)',async()=>{
 for(const entry of props){const g=await load(entry);assert.ok(!g.rig?.animations?.length,entry.id);assert.ok(entry.triangles<2000,entry.id);
  const longest=g.normalizationScale;const [min,max]=/pistol|revolver/.test(entry.taxonomy.role)?[.12,.55]:/launcher/.test(entry.taxonomy.role)?[1,1.7]:[.5,1.5];assert.ok(longest>min&&longest<max,entry.id+' length '+longest);
  assert.equal(entry.attach.socket,'Socket_RightHand');
  const c=g.normalizationCenter;assert.ok(Math.abs(c[0])<.42&&Math.abs(c[1])<.1&&Math.abs(c[2])<.15,entry.id+' origin near the grip');}
});
