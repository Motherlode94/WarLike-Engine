import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {parseGlb,realModels3d} from '../js/assets/real-models-3d.js';
import {createHumanoidAvatar,inspectHumanoidRestPose} from '../js/core/humanoid-avatar.js';
import {sampleRigPose,deformGlbParts,resolveAnimationClip} from '../js/core/gltf-animation.js';
import {warlikeMilitaryModels3d,warlikeMilitaryPalettes,warlikeMilitaryWeaponClips} from '../js/assets/warlike-military.js';
import {warlikeCharacterModels3d} from '../js/assets/warlike-characters.js';
import {MILITARY,ARMIES,ROLES,ROLES_MIL01,ROLES_SPECIAL,WEAPONS} from '../scripts/assets/warlike-characters/military.mjs';
import {warlikeMilitarySprites2d} from '../js/assets/warlike-military-2d.js';
import {catalog} from '../js/assets/catalog.js';
import {MILITARY_CLIP_NAMES} from '../scripts/assets/warlike-characters/military-clips.mjs';
import {TRIANGLE_BUDGET} from '../scripts/assets/build-warlike-military.mjs';

const soldiers=warlikeMilitaryModels3d.filter(e=>e.category==='Characters'),props=warlikeMilitaryModels3d.filter(e=>e.taxonomy.family==='weapon'),gear=warlikeMilitaryModels3d.filter(e=>e.category==='Props'&&e.taxonomy.family!=='weapon');
const cache=new Map(),load=async entry=>{if(!cache.has(entry.id)){const b=readFileSync(new URL('../'+entry.url.slice(2),import.meta.url));cache.set(entry.id,await parseGlb(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)))}return cache.get(entry.id)};
const clipOf=(g,name)=>g.rig.animations.find(c=>c.name===name);
const boneAt=(g,clip,phase,name)=>{const pose=sampleRigPose(g.rig,clip,clip.duration*phase,{loop:false}),i=g.rig.nodes.findIndex(n=>n.name===name);assert.ok(i>=0,name);return [pose.world[i][12],pose.world[i][13],pose.world[i][14]]};
const dist=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
const width=(g,clip,phase)=>{const parts=deformGlbParts(g,sampleRigPose(g.rig,clip,clip.duration*phase,{loop:false}));let min=1e9,max=-1e9;
 for(const v of parts)for(let i=0;i<v.length;i+=6){const x=v[i]*g.normalizationScale+g.normalizationCenter[0];assert.ok(Number.isFinite(x));min=Math.min(min,x);max=Math.max(max,x)}return max-min};

test('the military GLB files, their weapons and the catalogue are up to date with their recipes',()=>{
 execFileSync(process.execPath,['scripts/assets/build-warlike-military.mjs','--check'],{cwd:new URL('..',import.meta.url),stdio:'pipe'});
 assert.equal(MILITARY.length,ARMIES.length*(ROLES.length+3+ROLES_MIL01.length+ROLES_SPECIAL.length));
 assert.deepEqual(soldiers.map(e=>e.id),MILITARY.map(c=>'warlike-military-'+c.id));
 assert.deepEqual(props.map(e=>e.id),WEAPONS.map(w=>'warlike-military-weapon-'+w.id));
 assert.equal(new Set(warlikeMilitaryModels3d.map(e=>e.id)).size,warlikeMilitaryModels3d.length,'stable, unique ids');
 const atlas=JSON.parse(readFileSync(new URL('../assets/free/warlike/military/previews/atlas.json',import.meta.url),'utf8')).items;
 for(const e of warlikeMilitaryModels3d){assert.ok(realModels3d.includes(e),e.id+' is in the 3D catalog');assert.ok(atlas[e.thumbnailUrl?.split('/').pop()],e.id+' has a thumbnail in the atlas')}
});

test('every army has the sixteen roles and the eight of lot MIL.01, and its rifleman in the four environments',()=>{
 for(const army of ARMIES){const mine=soldiers.filter(e=>e.taxonomy.faction===army.id);
  assert.deepEqual([...new Set(mine.map(e=>e.taxonomy.role))].sort(),[...ROLES,...ROLES_MIL01,...ROLES_SPECIAL].map(r=>r.id).sort(),army.id);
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
  assert.ok(props.some(p=>p.id===entry.weapon.prop),entry.id+' has a matching weapon prop');
  const hand=(c,p)=>boneAt(g,clipOf(g,c),p,'mixamorig:RightHand'),weapon=(c,p)=>boneAt(g,clipOf(g,c),p,'Prop_Weapon'),spine=(c,p)=>boneAt(g,clipOf(g,c),p,'mixamorig:Spine2');
  for(const c of warlikeMilitaryWeaponClips.inHand)for(const p of [0,.5,1])assert.ok(dist(hand(c,p),weapon(c,p))<1e-3,entry.id+' '+c+' weapon in the hand');
  for(const c of warlikeMilitaryWeaponClips.slung)for(const p of [0,.5,1]){const w=weapon(c,p),s=spine(c,p);
   assert.ok(dist(w,hand(c,p))>.12,entry.id+' '+c+' hand is free');assert.ok(dist(w,s)<.75,entry.id+' '+c+' weapon follows the back ('+dist(w,s).toFixed(2)+')')}
  // Death: in the hand at first, then on the ground, away from the hand, and it stays there.
  assert.ok(dist(hand('Death',0),weapon('Death',0))<1e-3,entry.id+' death starts armed');
  const end=weapon('Death',1);assert.ok(end[1]<.25,entry.id+' weapon on the ground ('+end[1].toFixed(2)+')');assert.ok(dist(end,weapon('Death',.7))<.02,entry.id+' weapon rests');
  // Sling puts it on the back, Unsling brings it back.
  assert.ok(dist(weapon('Sling',0),hand('Sling',0))<1e-3);assert.ok(dist(weapon('Sling',1),hand('Sling',1))>.12);assert.ok(dist(weapon('Unsling',1),hand('Unsling',1))<1e-3);
 }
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
 for(const entry of soldiers){const p=entry.materialPalettes;assert.deepEqual(Object.keys(p),['forest','desert','urban','winter','état · usé','état · boue','état · brûlé'],entry.id);
  for(const env of ['forest','desert','urban','winter'])assert.deepEqual(Object.keys(p[env]),['Camo1','Camo2','Camo3','Camo4']);
  // Wear states are palettes too: they darken or soil the uniform and the gear, without a second geometry.
  for(const state of ['état · usé','état · boue','état · brûlé']){assert.ok(Object.keys(p[state]).length>=8,entry.id+' '+state);for(const c of Object.values(p[state]))assert.match(c,/^#[0-9a-f]{6}$/)}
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
 for(const entry of props){const g=await load(entry);assert.ok(!g.rig?.animations?.length,entry.id);assert.ok(entry.triangles<1800,entry.id+' (middle level of detail of the WPN.01 master)');assert.equal(entry.category,'Weapons');assert.ok(entry.masterModel3dId.startsWith('warlike-weapon-')&&entry.genres.length&&entry.tags.includes('arme'));
  const longest=g.normalizationScale;assert.ok(longest>.7&&longest<1.45,entry.id+' length '+longest);
  assert.equal(entry.attach.socket,'Socket_RightHand');
  const c=g.normalizationCenter;assert.ok(Math.abs(c[0])<.35&&Math.abs(c[1])<.1&&Math.abs(c[2])<.15,entry.id+' origin near the grip');}
});

test('lot MIL.01: the eight new roles carry their own equipment, and every soldier has a recommended collider',async()=>{
 const of=role=>soldiers.filter(e=>e.taxonomy.role===role);
 assert.deepEqual(ROLES_MIL01.map(r=>r.id),['recruit','grenadier','heavygunner','mortar','eod','radio','droneop','para']);
 for(const role of ROLES_MIL01)assert.equal(of(role.id).length,ARMIES.length,role.id);
 // What tells each role apart is real geometry with its own named material or weapon.
 for(const e of of('eod')){assert.ok(e.rig.materials.includes('BombSuit')&&e.rig.materials.includes('Visor'),e.id);assert.ok(!e.weapon,e.id+' carries no rifle')}
 for(const e of of('droneop'))assert.ok(e.rig.materials.includes('Drone'),e.id);
 for(const e of of('para'))assert.ok(e.rig.materials.includes('Canopy'),e.id);
 for(const e of of('mortar'))assert.ok(e.rig.materials.includes('Launcher'),e.id);
 for(const e of of('radio'))assert.ok(e.rig.materials.includes('Radio'),e.id);
 for(const e of of('grenadier'))assert.equal(e.weapon.prop,'warlike-military-weapon-grenade-launcher',e.id);
 for(const e of of('heavygunner'))assert.equal(e.weapon.prop,'warlike-military-weapon-heavy-machine-gun',e.id);
 for(const e of of('recruit')){assert.ok(!e.rig.garments.includes('Armor'),e.id+' has no body armour');assert.ok(e.triangles<of('rifleman').find(x=>x.taxonomy.faction===e.taxonomy.faction&&x.taxonomy.variant===e.taxonomy.variant).triangles,e.id+' is lighter than the rifleman')}
 // The specialists are bulkier than the recruit of the same army: the gear is really there.
 for(const army of ARMIES){const size=role=>of(role).find(e=>e.taxonomy.faction===army.id).placeSize;for(const role of ['heavygunner','mortar','radio','droneop','para'])assert.ok(size(role)[2]>size('recruit')[2]+3,army.id+' '+role+' has a pack');
  assert.ok(size('radio')[1]>size('recruit')[1]+40,army.id+' radio aerial rises above the head')}
 // The materials of the lot are declared on its own soldiers only: the first set is untouched.
 for(const e of soldiers.filter(e=>!ROLES_MIL01.some(r=>r.id===e.taxonomy.role)&&e.taxonomy.role!=='freefall'))for(const m of ['BombSuit','Drone','Canopy'])assert.ok(!e.rig.materials.includes(m),e.id+' '+m);
 for(const e of soldiers){const c=e.collider;assert.equal(c.shape,'capsule',e.id);assert.ok(c.radius>.2&&c.radius<.35&&c.height>1.5&&c.height<2&&Math.abs(c.centerY-c.height/2)<1e-3,e.id+' collider')}
 const g=await load(of('eod')[0]);assert.ok(g.rig.animations.some(c=>c.name==='Walk')&&g.rig.animations.some(c=>c.name==='Face_Talk'));
});

test('independent equipment: head gear, packs, launchers and tools exist alone, pivot on their socket, with both previews',async()=>{
 const atlas=JSON.parse(readFileSync(new URL('../assets/free/warlike/military/previews/atlas.json',import.meta.url),'utf8')).items;
 assert.ok(gear.length>=170);assert.equal(new Set(gear.map(e=>e.id)).size,gear.length);
 for(const army of ARMIES){const mine=gear.filter(e=>e.taxonomy.faction===army.id);for(const family of ['headgear','pack','launcher','tool'])assert.ok(mine.some(e=>e.taxonomy.family===family),army.id+' '+family);
  for(const kind of ['helmet','soft','eod','jump','pilot'])assert.ok(mine.some(e=>e.id.endsWith('-head-'+kind)),army.id+' '+kind);for(const kind of ['radio','radio-long','medic','drone','parachute','mortar','ammo'])assert.ok(mine.some(e=>e.id.endsWith('-pack-'+kind)),army.id+' '+kind)}
 for(const entry of gear){const owner=soldiers.find(e=>e.id===entry.madeFor);assert.ok(owner,entry.id);assert.ok(owner.rig.sockets.includes(entry.attach.socket),entry.id+' '+entry.attach.socket);assert.equal(entry.attach.pivot,'socket');
  assert.ok(atlas[entry.thumbnailUrl?.split('/').pop()],entry.id+' preview alone');assert.ok(atlas[entry.wornPreviewUrl?.split('/').pop()],entry.id+' preview worn');assert.ok(entry.triangles<2600,entry.id+' '+entry.triangles)}
 // Sample of real files: static, in metres, placed where the socket expects them.
 for(const entry of gear.filter((e,i)=>i%9===0)){const g=await load(entry),b=readFileSync(new URL('../'+entry.url.slice(2),import.meta.url)),info=JSON.parse(b.subarray(20,20+b.readUInt32LE(12)).toString('utf8')).asset.extras.warlikeProp;
  assert.ok(!g.rig?.animations?.length,entry.id+' is static');assert.deepEqual(g.materialWarnings,[],entry.id);const {min,max}=info.bounds,cx=(min[0]+max[0])/2;
  if(entry.taxonomy.family==='headgear'){assert.ok(Math.abs(cx)<.06,entry.id+' centred on the head');assert.ok(max[1]>-.12&&min[1]<.05,entry.id+' sits on Socket_Head')}
  if(entry.taxonomy.family==='pack'){assert.ok(Math.abs(cx)<.12,entry.id+' centred on the back');assert.ok(max[2]<.16,entry.id+' stays behind the back')}
  for(let a=0;a<3;a++)assert.ok(max[a]-min[a]<1.5,entry.id+' no stray fragment far from the piece')}
});

test('lot MIL.01 sprites: every soldier has a 2D side sprite and a 2.5D isometric sprite at 64 px per metre',()=>{
 assert.equal(warlikeMilitarySprites2d.length,soldiers.length*2);
 for(const e of soldiers)for(const view of ['side','iso']){const s=warlikeMilitarySprites2d.find(x=>x.model3dId===e.id&&x.view===view);assert.ok(s,e.id+' '+view);
  const png=readFileSync(new URL('../'+s.spriteUrl.slice(2),import.meta.url));assert.equal(png.readUInt32BE(0),0x89504e47);assert.equal(png.readUInt32BE(16),s.width);assert.equal(png.readUInt32BE(20),s.height);
  assert.ok(s.height>100&&s.height<190,e.id+' '+view+' height '+s.height);assert.ok(catalog.includes(s),s.id+' is in the 2D catalogue')}
});

test('special units: six operators in the seven factions, built from the existing wardrobe without touching it',()=>{
 assert.deepEqual(ROLES_SPECIAL.map(r=>r.id),['commando','sniper','recon','breacher','freefall','jtac']);
 const soldiers=warlikeMilitaryModels3d.filter(e=>e.rig&&!e.variantOf);
 for(const role of ROLES_SPECIAL){const mine=soldiers.filter(e=>e.taxonomy.role===role.id);assert.equal(mine.length,ARMIES.length,role.id);for(const e of mine){assert.ok(e.animationClips.includes('Idle')&&e.animationClips.includes('Aim')&&e.animationClips.includes('Death'),e.id);assert.ok(e.thumbnailUrl,e.id+' thumbnail');assert.ok(e.triangles>3000,e.id)}}
 assert.ok(soldiers.find(e=>e.taxonomy.role==='sniper').weapon,'the sniper carries a rifle');
});
