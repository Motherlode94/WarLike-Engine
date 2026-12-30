// Five composite Tactical Pack characters built on Modern Infantry Soldier:
// same GLB/rig/clips, distinct catalogue weapons and procedural props.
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
 }
});

test('each variant has distinct, recognisable equipment anchored to the body',()=>{
 const signatures=new Set();
 for(const v of variants){
  const children=v.nativePrefab.nodes.slice(1);
  assert.ok(children.length>=4,v.id+' equipment children');
  assert.equal(children[0].data.assetId,want[v.id][1],v.id+' primary weapon first');
  assert.equal(children[0].data.socket3d.bone,'Socket_Weapon',v.id);
  assert.ok(children[0].data.socket3d.secondHand,v.id+' second hand guides the arms');
  for(const child of children){
   assert.equal(child.parentKey,'root',v.id+'/'+child.key);
   assert.ok(child.data.socket3d?.carry?.joint,v.id+'/'+child.key+' carry joint');
   assert.ok(child.data.socket3d.carry.offset.every(Number.isFinite),v.id+'/'+child.key+' offset');
   if(child.data.model3dId)assert.ok(get3dAsset(child.data.model3dId),v.id+'/'+child.key+' catalogue weapon');
  }
  signatures.add(children.map(c=>c.name).join('|'));
 }
 assert.equal(signatures.size,5,'five different silhouettes');
 const byId=id=>variants.find(v=>v.id===id).nativePrefab.nodes.map(n=>n.name).join(' ');
 assert.match(byId('warlike-tactical-anti-air-manpads-soldier'),/antiaérien T17/);
 assert.match(byId('warlike-tactical-grenadier-breacher-soldier'),/sous canon/);
 assert.match(byId('warlike-tactical-grenadier-breacher-soldier'),/pompe de brèche/);
 assert.match(byId('warlike-tactical-squad-leader-soldier'),/Béret/);
 assert.match(byId('warlike-tactical-squad-leader-soldier'),/Tablette/);
 assert.match(byId('warlike-tactical-radio-jtac-operator-soldier'),/Sac radio/);
 assert.match(byId('warlike-tactical-radio-jtac-operator-soldier'),/Antenne fouet/);
 assert.match(byId('warlike-tactical-radio-jtac-operator-soldier'),/Jumelles/);
 assert.match(byId('warlike-tactical-commando-soldier'),/NVG/);
 assert.match(byId('warlike-tactical-commando-soldier'),/C4/);
 const commando=variants.find(v=>v.id.endsWith('commando-soldier'));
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

test('anchor geometry: weapons clear the torso, back gear stays dorsal, head gear sits on the head',()=>{
 // Geometric sanity only (Hardi validates the look in Play): primary weapons
 // in front of the spine, dorsal equipment behind it, beret/NVG/antennae
 // above their joints so the silhouettes read at RTS distance.
 const node=(v,key)=>v.nativePrefab.nodes.find(n=>n.key===key);
 const byId=Object.fromEntries(variants.map(v=>[v.id,v]));
 for(const v of variants){
  const primary=v.nativePrefab.nodes[1],carry=primary.data.socket3d.carry;
  assert.ok(carry.offset[2]>0.15,v.id+' primary weapon forward of the torso');
 }
 for(const [id,key] of [['warlike-tactical-radio-jtac-operator-soldier','radio-pack'],
   ['warlike-tactical-anti-air-manpads-soldier','spare-tube'],
   ['warlike-tactical-grenadier-breacher-soldier','breach-shotgun']]){
  const n=node(byId[id],key),carry=n.data.socket3d.carry;
  assert.ok(carry.offset[2]<-0.25,id+'/'+key+' dorsal, clear of the back');
 }
 const leader=byId['warlike-tactical-squad-leader-soldier'];
 assert.equal(node(leader,'beret').data.socket3d.carry.joint,'head');
 assert.ok(node(leader,'beret').data.socket3d.carry.offset[1]>0.1,'beret above the head joint');
 assert.ok(node(leader,'antenna').data.h/64>0.8,'leader antenna reads at RTS distance');
 const jtac=byId['warlike-tactical-radio-jtac-operator-soldier'];
 assert.ok(node(jtac,'whip-antenna').data.h/64>1.2,'JTAC whip antenna is the tallest silhouette');
 const commando=byId['warlike-tactical-commando-soldier'];
 for(const key of ['nvg-left','nvg-right']){
  const carry=node(commando,key).data.socket3d.carry;
  assert.equal(carry.joint,'head');assert.ok(carry.offset[2]>0.15,key+' in front of the face');
 }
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
