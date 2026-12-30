// Five composite Tactical Pack characters built on Modern Infantry Soldier:
// same GLB/rig/clips, distinct catalogue weapons and procedural props.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {warlikeOriginalModels3d} from '../js/assets/warlike-original-models.js';
import {prefab3dHierarchy,get3dAsset} from '../js/assets/catalog-3d.js';
import {gameRuntimeModels} from '../js/core/game-build.js';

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
