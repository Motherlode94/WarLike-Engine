// Five composite Tactical Pack characters built on Modern Infantry Soldier:
// same GLB/rig/clips and catalogue weapons only — no procedural prop.
// Equipment without a catalogue model is documented as missing, not faked.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {warlikeOriginalModels3d} from '../js/assets/warlike-original-models.js';
import {prefab3dHierarchy,get3dAsset} from '../js/assets/catalog-3d.js';
import {gameRuntimeModels} from '../js/core/game-build.js';
import {parseGlb} from '../js/assets/real-models-3d.js';

const pack=warlikeOriginalModels3d.filter(a=>a.pack==='tactical-pack');
const base=pack.find(a=>a.id==='warlike-tactical-modern-infantry-soldier');
const variants=pack.filter(a=>a.variantOf);
const want={
 'warlike-tactical-anti-air-manpads-soldier':['Spécialiste antiaérien MANPADS','warlike-tactical-weapon-anti-air-launcher'],
 'warlike-tactical-grenadier-breacher-soldier':['Grenadier / Breacher','warlike-tactical-weapon-assault-rifle'],
 'warlike-tactical-squad-leader-soldier':['Chef d’escouade','warlike-tactical-weapon-carbine'],
 'warlike-tactical-radio-jtac-operator-soldier':['Opérateur radio / JTAC','warlike-tactical-weapon-carbine'],
 'warlike-tactical-commando-soldier':['Commando','warlike-tactical-weapon-carbine-suppressed'],
};
const root=new URL('../',import.meta.url);
const readJson=url=>JSON.parse(readFileSync(new URL(url.replace('./',''),root),'utf8'));

test('the catalogue holds the 5 variants beside the 7 original characters, on the Modern Infantry base',()=>{
 assert.equal(pack.length,28);
 assert.equal(pack.filter(a=>a.tacticalFamily==='Characters').length,12);
 assert.deepEqual(variants.map(v=>v.id).sort(),Object.keys(want).sort());
 for(const v of variants){
  assert.equal(v.variantOf,base.id,v.id);
  assert.equal(v.url,base.url,v.id+' reuses the base GLB, no copied binary');
  assert.equal(v.sha256,base.sha256,v.id);
  assert.deepEqual(v.animationClips,base.animationClips,v.id+' keeps the base clips');
  assert.equal(v.nameFr,want[v.id][0],v.id);
  assert.deepEqual(v.stripMeshIslands,[1451],v.id+' baked rifleman rifle stripped at load');
  assert.equal(v.category,'Characters');assert.equal(v.tacticalFamily,'Characters');
  // The native prefab file on disk is exactly the catalogue prefab.
  assert.deepEqual(readJson(v.nativePrefabUrl),v.nativePrefab,v.id+' prefab file');
  const recipe=readJson(v.recipeUrl);
  assert.equal(recipe.baseModelId,base.id);assert.equal(recipe.status,'composite_prefab_no_new_glb');
  assert.deepEqual(recipe.equipment,v.equipment);
  assert.deepEqual(recipe.missingEquipment,v.missingEquipment,v.id+' missing equipment documented');
  assert.ok(v.missingEquipment.length>0,v.id+' honestly lists what the catalogue lacks');
  assert.ok(recipe.children.every(c=>c.meshShape==='glb'&&!c.assetId.startsWith('primitive-')),v.id+' recipe has no prototype child');
 }
});

test('each variant carries catalogue weapons only, no procedural prototype block',()=>{
 // Regression (Hardi): the variants shipped grey primitive props (radio
 // pack, beret, NVG, tablet…) that broke the art direction, and the primary
 // weapon's authored grip offset was overwritten with [0,0,0], so the
 // holding hand went to the middle of the weapon instead of its grip.
 const signatures=new Set();
 for(const v of variants){
  const children=v.nativePrefab.nodes.slice(1);
  assert.ok(children.length>=1,v.id+' equipment children');
  assert.equal(children[0].data.assetId,want[v.id][1],v.id+' primary weapon first');
  assert.equal(children[0].data.socket3d.bone,'Socket_Weapon',v.id);
  assert.ok(children[0].data.socket3d.secondHand,v.id+' second hand guides the arms');
  const authored=get3dAsset(want[v.id][1]).nativePrefab.components.socket3d;
  assert.deepEqual(children[0].data.socket3d.offset,authored.offset,v.id+' authored grip offset preserved');
  // Second hand: same authored side/weight, position retargeted onto the
  // visible handguard/grip unit of this variant's hold (the authored point
  // sat above the handguard, palm floating under it in Play).
  assert.equal(children[0].data.socket3d.secondHand.side,authored.secondHand.side,v.id+' second hand side');
  assert.ok(children[0].data.socket3d.secondHand.position.every(Number.isFinite),v.id+' second hand position');
  assert.ok(children[0].data.socket3d.offset.some(x=>x!==0),v.id+' grip is not the weapon centre');
  for(const child of children){
   assert.equal(child.parentKey,'root',v.id+'/'+child.key);
   assert.equal(child.data.meshShape,'glb',v.id+'/'+child.key+' catalogue model, never a primitive');
   assert.ok(!String(child.data.assetId).startsWith('primitive-'),v.id+'/'+child.key+' no prototype block');
   assert.ok(get3dAsset(child.data.model3dId),v.id+'/'+child.key+' catalogue weapon');
   assert.ok(child.data.socket3d?.carry?.joint,v.id+'/'+child.key+' carry joint');
   assert.ok(child.data.socket3d.carry.offset.every(Number.isFinite),v.id+'/'+child.key+' offset');
   // Bounded, human-scale equipment (legacy units are 64 per metre).
   for(const size of [child.data.w,child.data.h,child.data.depth3d])
    assert.ok(size>0&&size/64<=1.6,v.id+'/'+child.key+' dimension '+size/64+' m');
   if(child!==children[0]){
    assert.equal(child.data.socket3d.bone,'Socket_Carry',v.id+'/'+child.key+' secondary gear does not take the weapon socket');
    assert.equal(child.data.socket3d.secondHand,undefined,v.id+'/'+child.key+' secondary gear does not guide the arms');
   }
  }
  signatures.add(children.map(c=>c.name).join('|'));
 }
 assert.equal(signatures.size,5,'five different equipment sets');
 const byId=id=>variants.find(v=>v.id===id);
 const names=id=>byId(id).nativePrefab.nodes.map(n=>n.name).join(' ');
 assert.match(names('warlike-tactical-anti-air-manpads-soldier'),/antiaérien T17/);
 assert.match(names('warlike-tactical-grenadier-breacher-soldier'),/pompe de brèche/);
 assert.match(names('warlike-tactical-squad-leader-soldier'),/Pistolet T12/);
 assert.match(names('warlike-tactical-commando-soldier'),/C4/);
 assert.match(names('warlike-tactical-commando-soldier'),/Couteau/);
 // The rejected prototypes are gone from the scene and only documented.
 for(const v of variants)
  assert.doesNotMatch(v.nativePrefab.nodes.map(n=>n.name).join(' '),/Sac radio|Béret|NVG|Tablette|Antenne|Jumelles|Gilet/,v.id+' no prototype prop node');
 assert.ok(byId('warlike-tactical-radio-jtac-operator-soldier').missingEquipment.some(e=>/Sac radio/.test(e)),'JTAC radio pack documented as missing');
 assert.ok(byId('warlike-tactical-squad-leader-soldier').missingEquipment.some(e=>/Béret/.test(e)),'leader beret documented as missing');
 assert.ok(byId('warlike-tactical-commando-soldier').missingEquipment.some(e=>/NVG/.test(e)),'commando NVG documented as missing');
 const commando=byId('warlike-tactical-commando-soldier');
 assert.equal(commando.nativePrefab.components.colorCustomized,true,'dark outfit tint');
});

test('placing a variant instantiates the whole hierarchy and exports its weapons',()=>{
 for(const v of variants){
  const made=prefab3dHierarchy(v.id,100,160,160);
  assert.equal(made.entities.length,v.nativePrefab.nodes.length,v.id);
  assert.equal(made.nextId,100+made.entities.length,v.id);
  const [soldier,...equipment]=made.entities;
  assert.equal(soldier.id,made.rootId);assert.equal(soldier.model3dId,v.id);
  assert.deepEqual(soldier.animatorGraph,base.nativePrefab.components.animatorGraph,v.id+' base animator');
  for(const child of equipment){
   assert.equal(child.parentId,made.rootId,v.id+'/'+child.name+' parent');
   assert.equal(child.socket3d.targetId,made.rootId,v.id+'/'+child.name+' socket target');
   assert.equal(child.prefabSourceId,undefined,'built-in template, no fake library source');
  }
  const exported=gameRuntimeModels({project:{scenes:[{entities:made.entities}]}}).map(a=>a.id);
  assert.ok(exported.includes(v.id),v.id+' exported');
  assert.ok(exported.includes(want[v.id][1]),v.id+' primary weapon exported');
 }
 // A plain model still places as one object.
 const single=prefab3dHierarchy(base.id,7,0,0);
 assert.equal(single.entities.length,1);assert.equal(single.nextId,8);
});

test('anchor geometry: weapon held by its grip, second hand apart, back gear dorsal',()=>{
 // Geometric sanity only (Hardi validates the look in Play): primary weapons
 // in front of the torso, the grip point (negated authored offset) and the
 // second-hand point are two distinct hand positions along the weapon, and
 // dorsal/hip gear stays where it belongs.
 const node=(v,key)=>v.nativePrefab.nodes.find(n=>n.key===key);
 const byId=Object.fromEntries(variants.map(v=>[v.id,v]));
 for(const v of variants){
  const primary=v.nativePrefab.nodes[1],socket=primary.data.socket3d;
  // Rifles sit forward of the spine; the MANPADS tube rests on the
  // shoulder joint itself, extending both ways from its centre.
  assert.ok(socket.carry.offset[2]>(socket.carry.joint==='rightUpperArm'?0:0.03),v.id+' primary weapon forward of its joint');
  const grip=socket.offset.map(x=>-x),second=socket.secondHand.position;
  const apart=Math.hypot(...grip.map((x,i)=>x-second[i]));
  assert.ok(apart>0.1&&apart<0.45,v.id+' two hands apart on the weapon ('+apart.toFixed(3)+' m)');
  assert.ok(Math.abs(grip[2])<primary.data.depth3d/64,v.id+' grip along the weapon');
  assert.ok(Math.abs(second[2])<primary.data.depth3d/64,v.id+' second hand along the weapon');
 }
 // Regression (Hardi captures after #981): left hand floated under the
 // handguard and the C4 hung in mid-air. Every anchor must touch the body:
 // rifle centre close to the chest, yawed across it so grip and handguard
 // are both within arm reach; secondary gear against back/hip/chest.
 const joints={spine:[0.043,1.04,-0.007],hips:[-0.003,0.88,-0.058],rightUpperArm:[-0.193,1.39,-0.018]};
 // Renderer convention: positive rotation is a clockwise yaw, the weapon
 // axis (+Z) becomes (-sin, 0, cos). The previous formula here used the
 // opposite sign and validated a mirrored hold that never existed in Play.
 const yaw=(v,deg)=>{const r=deg*Math.PI/180;return [v[0]*Math.cos(r)-v[2]*Math.sin(r),v[1],v[0]*Math.sin(r)+v[2]*Math.cos(r)]};
 for(const v of variants){
  const primary=v.nativePrefab.nodes[1],socket=primary.data.socket3d,carry=socket.carry;
  const centre=joints[carry.joint].map((x,i)=>x+carry.offset[i]);
  const grip=yaw(socket.offset.map(x=>-x),socket.rotationOffset[1]).map((x,i)=>x+centre[i]);
  const second=yaw(socket.secondHand.position,socket.rotationOffset[1]).map((x,i)=>x+centre[i]);
  assert.ok(Math.hypot(grip[0]+0.143,grip[1]-1.15,grip[2]-0.182)<(carry.joint==='rightUpperArm'?0.34:0.22),v.id+' grip within right arm reach');
  assert.ok(Math.hypot(second[0]-0.187,second[1]-1.39,second[2]+0.018)<0.52,v.id+' handguard within left arm reach');
  assert.ok(centre[2]<0.30,v.id+' weapon centre not floating forward of the chest');
  // Right-handed hold, not mirrored: muzzle toward the character's left
  // (+X), grip on the right of the handguard point, centre at chest height
  // (the old +28 yaw and waist-level centre read as a vertical carbine
  // against the torso with the left hand in empty air).
  const axis=yaw([0,0,1],socket.rotationOffset[1]);
  assert.ok(axis[0]>0.05&&axis[2]>0.9,v.id+' muzzle forward-left, axis '+axis.map(x=>x.toFixed(2)));
  assert.ok(grip[0]<second[0],v.id+' grip right of handguard');
  assert.ok(centre[1]>1.24&&centre[1]<1.46,v.id+' centre at chest/shoulder height '+centre[1].toFixed(2));
 }
 const grenadier=byId['warlike-tactical-grenadier-breacher-soldier'];
 const shotgun=node(grenadier,'breach-shotgun').data.socket3d.carry.offset;
 assert.ok(shotgun[2]>-0.22&&shotgun[2]<-0.12,'breach shotgun against the back, not floating behind it');
 const leader=byId['warlike-tactical-squad-leader-soldier'];
 assert.equal(node(leader,'pistol').data.socket3d.carry.joint,'hips','pistol on the hip');
 assert.ok(Math.abs(node(leader,'pistol').data.socket3d.carry.offset[0])<=0.20,'pistol against the hip');
 const commando=byId['warlike-tactical-commando-soldier'];
 assert.equal(node(commando,'knife').data.socket3d.carry.joint,'hips','knife on the hip');
 assert.ok(Math.abs(node(commando,'knife').data.socket3d.carry.offset[0])<=0.20,'knife against the hip');
 const c4=node(commando,'c4').data.socket3d.carry.offset;
 assert.ok(c4[2]>=0.12&&c4[2]<=0.20,'C4 against the chest vest, not hanging in mid-air');
 // The primary weapon guides the arms at full trust; secondary carried
 // gear never steals the arm IK whatever the entity order.
 const skeletal=readFileSync(new URL('js/core/skeletal-animation.js',root),'utf8');
 assert.match(skeletal,/held\.find\(o=>secondHandOf\(o\)\)\|\|held\.find\(guidesArms\)/,'primary weapon preferred for arm IK');
 assert.match(skeletal,/carried\?1\.05:/,'carried primary weapon: full second-hand trust');
 // The IK grip target must be the rendered grip: place() already applies
 // the rotationOffset, so the offset must not be un-rotated first.
 assert.match(skeletal,/const grip=place\(vector\(socket\.offset\)\?mul\(socket\.offset,-1\):\[0,0,0\]\)/,'grip target is the rendered grip');
 assert.doesNotMatch(skeletal,/rotate\(\[-turn\[0\]/,'no un-rotated grip target');
 // Open-palm rigs: hands twist around the forearm so fingers wrap the
 // carried weapon instead of spreading under the handguard.
 assert.match(skeletal,/twist\(side,70\*sign\)/,'second hand wraps the handguard');
 assert.match(skeletal,/if\(carried&&result!==pose\)/,'hand twist only for carried weapons');
 // No prone clip exists on the base rig: dorsal clipping in prone cannot be
 // claimed until such a clip lands (documented for Hardi's Play validation).
 assert.ok(!base.animationClips.some(c=>/prone|crawl/i.test(c)));
});

test('every editor placement path commits the whole hierarchy, never the bare root',()=>{
 // Regression (Hardi, after #969): click/drag placement, canvas drop and the
 // Inspector "add instance" button used prefab3d(), which returns only the
 // root entity — the five variants landed as the bare Modern Infantry model
 // with none of their weapons or props. All paths must go through
 // prefab3dHierarchy so each variant keeps its own weapon.
 const read=path=>readFileSync(new URL(path,root),'utf8');
 const workspace=read('js/ui/workspace.js'),inspector=read('js/ui/inspector-assets.js');
 assert.match(workspace,/function commitPlaced3d\(id,placed\)\{\s*const made=prefab3dHierarchy\(id,state\.nextId,placed\.x,placed\.y\)/);
 assert.match(workspace,/commitPlaced3d\(placementAsset,result\.obj\)/,'click placement keeps equipment');
 assert.match(workspace,/commitPlaced3d\(id,obj\)/,'canvas drop keeps equipment');
 assert.doesNotMatch(workspace,/obj\.id=state\.nextId\+\+;obj\.name=get3dAsset\((?:placementAsset|id)\)\.name/,'no root-only commit left');
 assert.match(inspector,/prefab3dHierarchy\(asset\.id,state\.nextId\)/,'inspector add keeps equipment');
 assert.match(read('js/ui/placement-tool.js'),/made=prefab3dHierarchy\(source\.id,nextId,o\.x,o\.y\)/,'brush placement keeps equipment');
 assert.match(read('js/core/script-api-prefab.js'),/prefab3dHierarchy\(source,1,0,0\)/,'runtime Instantiate keeps equipment');
 assert.doesNotMatch(inspector,/\bprefab3d\(/,'inspector no longer places the bare root');
 for(const v of variants){
  const made=prefab3dHierarchy(v.id,500,0,0);
  const weapons=made.entities.filter(e=>e.socket3d?.bone==='Socket_Weapon');
  assert.deepEqual(weapons.map(e=>e.assetId),[want[v.id][1]],v.id+' exactly its own primary weapon, no rifleman weapon added');
 }
});

test('the baked rifleman rifle is stripped from the variant geometry, base untouched',()=>{
 const bytes=readFileSync(new URL(base.url.replace('./',''),root));
 const buffer=bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length);
 const whole=parseGlb(buffer),stripped=parseGlb(buffer,{stripMeshIslands:[1451]});
 assert.equal(whole.triangleCount-stripped.triangleCount,1451,'rifle island removed');
 assert.ok(stripped.triangleCount>9000,'body kept');
 assert.equal(parseGlb(buffer,{stripMeshIslands:[999999]}).triangleCount,whole.triangleCount,'no match = fail safe');
});
