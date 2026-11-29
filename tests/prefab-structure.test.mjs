// Nested prefabs and variants: structural overrides (added / removed children),
// propagation to every instance, restore, unpack.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readPrefabs,savePrefabHierarchy,instantiatePrefabHierarchy,savePrefabVariant,mutatePrefabLibrary} from '../js/core/prefab-library.js';
import {prefabStructureOverrides,applyPrefabStructure,syncPrefabStructure,restoreRemovedPrefabNodes,unpackPrefabInstance,outerPrefabLink,isPrefabInstanceRoot,prefabInstanceMembers} from '../js/core/prefab-structure.js';

const KEY='warlike.prefabs.library.v1';
const memory=()=>{const data=new Map();return {getItem:k=>data.has(k)?data.get(k):null,setItem:(k,v)=>data.set(k,String(v)),data}};
const obj=(id,name,x,y,extra={})=>({id,name,type:'object',x,y,w:10,h:10,color:'#ffffff',...extra});
// Scene: Turret(1) > Base(2), Barrel(3). Saved as a prefab, the scene objects become its instance.
function turret(storage){
 const entities=[obj(1,'Turret',100,100),obj(2,'Base',100,120,{parentId:1}),obj(3,'Barrel',120,100,{parentId:1})];
 const prefab=savePrefabHierarchy(entities[0],entities,storage,{mode:'2d'});
 for(const e of entities){e.prefabSourceId=prefab.id;e.prefabNodeKey='node-'+e.id;e.prefabInstanceRootId=1;e.prefabLinks=[{prefabId:prefab.id,nodeKey:e.prefabNodeKey,rootId:1}];e.prefabOverrides=[]}
 return {entities,prefab};
}
const instance=(storage,prefabId,nextId,x,y)=>instantiatePrefabHierarchy(readPrefabs(storage).find(p=>p.id===prefabId),nextId,x,y);
const names=(entities,rootId)=>entities.filter(e=>e.parentId===rootId).map(e=>e.name).sort();

test('libraries without structural lists resolve exactly as before',()=>{
 const storage=memory(),{prefab}=turret(storage),stored=JSON.parse(storage.getItem(KEY));
 assert.ok(!('addedNodes' in stored[0])&&!('removedNodes' in stored[0]));
 const resolved=readPrefabs(storage)[0];assert.deepEqual(resolved.nodes,prefab.nodes);assert.ok(!('addedNodes' in resolved));
});

test('instance overrides are detected: added objects, removed children, nested prefabs',()=>{
 const storage=memory(),{entities}=turret(storage);
 assert.deepEqual(prefabStructureOverrides(entities[0],entities,readPrefabs(storage)).added,[]);
 const scene=[...entities.filter(e=>e.id!==3),obj(4,'Antenna',100,60,{parentId:1}),obj(5,'Light',100,40,{parentId:4})];
 const info=prefabStructureOverrides(scene[0],scene,readPrefabs(storage));
 assert.deepEqual(info.added.map(e=>e.name),['Antenna','Light']);assert.deepEqual(info.removed,['node-3']);assert.equal(info.incompatible,false);
 assert.equal(prefabStructureOverrides(scene[1],scene,readPrefabs(storage)),null,'only the instance root reports structure');
 assert.equal(prefabStructureOverrides(obj(9,'Plain',0,0),scene,readPrefabs(storage)),null);
});

test('Apply: added and removed children go to the prefab and to every other instance',()=>{
 const storage=memory(),{entities,prefab}=turret(storage);
 const second=instance(storage,prefab.id,10,500,500);
 let scene=[...entities.filter(e=>e.id!==3),...second.entities,obj(4,'Antenna',100,60,{parentId:1,custom:{keep:true}}),obj(5,'Light',110,40,{parentId:4})];
 const result=applyPrefabStructure(scene[0],scene,second.nextId,storage);
 assert.deepEqual([result.added,result.removed,result.instancesAdded,result.instancesRemoved],[2,1,2,1]);
 scene=result.entities;
 // First instance: the added objects are now linked members; nothing was duplicated.
 const antenna=scene.find(e=>e.id===4);assert.equal(outerPrefabLink(antenna).prefabId,prefab.id);assert.equal(outerPrefabLink(antenna).rootId,1);assert.deepEqual(antenna.custom,{keep:true});
 assert.deepEqual(names(scene,1),['Antenna','Base']);
 // Second instance: Barrel removed, Antenna > Light created at the same offsets from their parents.
 assert.deepEqual(names(scene,second.rootId),['Antenna','Base']);
 const a2=scene.find(e=>e.parentId===second.rootId&&e.name==='Antenna'),l2=scene.find(e=>e.parentId===a2.id);
 assert.deepEqual([a2.x,a2.y,l2.x,l2.y],[500,460,510,440]);assert.deepEqual(a2.custom,{keep:true});
 assert.equal(new Set(scene.map(e=>e.id)).size,scene.length,'unique IDs');assert.equal(result.nextId,second.nextId+2);
 // The library: additive lists, original nodes untouched, a new instance has the new structure.
 const stored=JSON.parse(storage.getItem(KEY))[0];assert.equal(stored.nodes.length,3);assert.equal(stored.addedNodes.length,2);assert.deepEqual(stored.removedNodes,['node-3']);
 const fresh=instance(storage,prefab.id,100,0,0);assert.deepEqual(fresh.entities.map(e=>e.name.replace(/ \d+$/,'')).sort(),['Antenna','Base','Light','Turret']);
 // Nothing left to apply; applying again changes nothing.
 assert.equal(applyPrefabStructure(scene[0],scene,result.nextId,storage).changed,false);
 assert.ok(storage.getItem(KEY+'.before-v4')!=null,'a backup of the library exists');
});

test('a child deleted on purpose in one instance does not come back when the prefab gains another child',()=>{
 const storage=memory(),{entities,prefab}=turret(storage),second=instance(storage,prefab.id,10,500,500);
 // Second instance: the user deleted Base. First instance: adds Antenna and applies.
 let scene=[...entities,...second.entities.filter(e=>e.name!=='Base'),obj(4,'Antenna',100,60,{parentId:1})];
 scene=applyPrefabStructure(scene[0],scene,second.nextId,storage).entities;
 assert.deepEqual(names(scene,second.rootId),['Antenna','Barrel'],'Base stays deleted there');
 const restored=restoreRemovedPrefabNodes(scene.find(e=>e.id===second.rootId),scene,readPrefabs(storage),200);
 assert.equal(restored.restored,1);assert.deepEqual(names(restored.entities,second.rootId),['Antenna','Barrel','Base']);
 assert.equal(restoreRemovedPrefabNodes(scene[0],restored.entities,readPrefabs(storage),300).restored,0);
});

test('objects a user added under a removed child are kept and move up',()=>{
 const storage=memory(),{entities,prefab}=turret(storage),second=instance(storage,prefab.id,10,500,500);
 const barrel2=second.entities.find(e=>e.name==='Barrel');
 let scene=[...entities.filter(e=>e.id!==3),...second.entities,obj(50,'Sticker',520,500,{parentId:barrel2.id})];
 scene=applyPrefabStructure(scene[0],scene,second.nextId,storage).entities;
 const sticker=scene.find(e=>e.id===50);assert.ok(sticker,'never deleted');assert.equal(sticker.parentId,second.rootId);
 assert.ok(!scene.some(e=>e.id===barrel2.id));
});

test('variants: inherit the parent structure, and can add or remove children of their own',()=>{
 const storage=memory(),{entities,prefab}=turret(storage);
 const variant=savePrefabVariant(readPrefabs(storage)[0],{'node-2':{color:'#ff0000'}},storage,{name:'Turret Red'});
 const vi=instance(storage,variant.id,20,300,300);
 // Parent gains Antenna → the variant and its instance gain it too.
 let scene=[...entities,...vi.entities,obj(4,'Antenna',100,60,{parentId:1})];
 let result=applyPrefabStructure(scene[0],scene,vi.nextId,storage);scene=result.entities;
 assert.deepEqual(names(scene,vi.rootId),['Antenna','Barrel','Base']);
 assert.equal(readPrefabs(storage).find(p=>p.id===variant.id).nodes.length,4);
 assert.equal(scene.find(e=>e.parentId===vi.rootId&&e.name==='Base').color,'#ff0000','variant properties kept');
 // The variant removes Barrel and adds Shield: stored in the variant only.
 const vroot=scene.find(e=>e.id===vi.rootId),barrel=scene.find(e=>e.parentId===vi.rootId&&e.name==='Barrel');
 scene=[...scene.filter(e=>e!==barrel),obj(60,'Shield',300,340,{parentId:vi.rootId})];
 result=applyPrefabStructure(vroot,scene,result.nextId,storage);scene=result.entities;
 const stored=JSON.parse(storage.getItem(KEY)),sv=stored.find(p=>p.id===variant.id),sb=stored.find(p=>p.id===prefab.id);
 assert.equal(sv.addedNodes.length,1);assert.deepEqual(sv.removedNodes,['node-3']);assert.equal(sb.addedNodes.length,1);assert.ok(!('removedNodes' in sb));
 assert.deepEqual(names(scene,1),['Antenna','Barrel','Base'],'the parent prefab instance is untouched');
 const lib=readPrefabs(storage);assert.deepEqual(lib.find(p=>p.id===variant.id).nodes.map(n=>n.name).sort(),['Antenna','Base','Shield','Turret']);
 assert.deepEqual(lib.find(p=>p.id===prefab.id).nodes.map(n=>n.name).sort(),['Antenna','Barrel','Base','Turret']);
 // A variant of the variant inherits both levels.
 const deep=savePrefabVariant(lib.find(p=>p.id===variant.id),{},storage,{name:'Turret Red Elite'});
 assert.deepEqual(readPrefabs(storage).find(p=>p.id===deep.id).nodes.map(n=>n.name).sort(),['Antenna','Base','Shield','Turret']);
});

test('removing a child from the parent prunes variant overrides on it instead of breaking the variant',()=>{
 const storage=memory(),{entities,prefab}=turret(storage);
 const variant=savePrefabVariant(readPrefabs(storage)[0],{'node-3':{color:'#00ff00'},'node-2':{color:'#ff0000'}},storage,{name:'Green barrel'});
 const scene=entities.filter(e=>e.id!==3),result=applyPrefabStructure(scene[0],scene,10,storage);
 assert.equal(result.pruned,1);
 const v=readPrefabs(storage).find(p=>p.id===variant.id);assert.ok(!v.invalidVariant,v.prefabError);
 assert.deepEqual(v.nodes.map(n=>n.name).sort(),['Base','Turret']);
 const stored=JSON.parse(storage.getItem(KEY)).find(p=>p.id===variant.id);assert.deepEqual(Object.keys(stored.overrides),['node-2']);
});

test('nested prefabs: a change inside the inner prefab reaches instances of the outer prefab',()=>{
 const storage=memory(),{entities,prefab:inner}=turret(storage);
 // Outer prefab Fort(20) > [nested Turret instance].
 const nested=instance(storage,inner.id,30,40,40);nested.entities.find(e=>e.id===nested.rootId).parentId=20;
 let scene=[...entities,obj(20,'Fort',0,0),...nested.entities];
 const outer=savePrefabHierarchy(scene.find(e=>e.id===20),scene,storage,{mode:'2d'});
 assert.ok(JSON.parse(storage.getItem(KEY)).find(p=>p.id===outer.id).nodes.some(n=>n.nested),'stored as a nested slot, not a copy');
 const fort=instance(storage,outer.id,100,800,800);scene=[...entities,...fort.entities];
 const fortTurret=fort.entities.find(e=>e.parentId===fort.rootId);assert.equal(names(scene,fortTurret.id).length,2);
 // Inner prefab: its own instance gains Antenna and loses Base.
 scene=[...scene.filter(e=>e.id!==2),obj(4,'Antenna',100,60,{parentId:1})];
 const result=applyPrefabStructure(scene[0],scene,fort.nextId,storage);scene=result.entities;
 assert.deepEqual(names(scene,fortTurret.id),['Antenna','Barrel'],'the outer instance followed the inner prefab');
 const added=scene.find(e=>e.parentId===fortTurret.id&&e.name==='Antenna');
 assert.equal(outerPrefabLink(added).prefabId,outer.id);assert.equal(added.prefabSourceId,inner.id,'still an object of the nested Turret');
 assert.equal(added.prefabLinks.at(-1).rootId,fortTurret.id);
 assert.ok(!readPrefabs(storage).some(p=>p.invalidVariant));
});

test('Unpack keeps nested prefabs linked; Unpack Completely removes every link',()=>{
 const storage=memory(),{entities,prefab:inner}=turret(storage);
 const nested=instance(storage,inner.id,30,40,40);nested.entities.find(e=>e.id===nested.rootId).parentId=20;
 const outer=savePrefabHierarchy(obj(20,'Fort',0,0),[obj(20,'Fort',0,0),...nested.entities],storage,{mode:'2d'});
 const fort=instance(storage,outer.id,100,0,0),scene=[...entities,...fort.entities],root=scene.find(e=>e.id===fort.rootId);
 const partial=unpackPrefabInstance(root,scene);assert.equal(partial.unpacked,4);
 const fortAfter=partial.entities.find(e=>e.id===fort.rootId),turretAfter=partial.entities.find(e=>e.parentId===fort.rootId);
 assert.ok(!('prefabSourceId' in fortAfter));assert.ok(isPrefabInstanceRoot(turretAfter),'the nested Turret is now its own instance');assert.equal(outerPrefabLink(turretAfter).prefabId,inner.id);
 assert.equal(prefabInstanceMembers(partial.entities,turretAfter).length,3);
 const full=unpackPrefabInstance(root,scene,{completely:true});assert.ok(full.entities.filter(e=>e.id>=100).every(e=>!('prefabLinks' in e)&&!('prefabSourceId' in e)));
 assert.equal(full.entities.find(e=>e.id===1).prefabSourceId,inner.id,'other instances untouched');
 assert.deepEqual(scene.find(e=>e.id===fort.rootId).prefabLinks.length,1,'input not mutated');
 assert.equal(unpackPrefabInstance(turretAfter,scene.map(e=>e)).unpacked>=0,true);
});

test('refusals leave the library and the scene unchanged',()=>{
 const storage=memory(),{entities,prefab}=turret(storage),snapshot=storage.getItem(KEY);
 const other=instance(storage,prefab.id,30,0,0);other.entities.find(e=>e.id===other.rootId).parentId=1;
 assert.throws(()=>applyPrefabStructure(entities[0],[...entities,...other.entities],40,storage),/nouvelle composition/);
 assert.throws(()=>applyPrefabStructure(entities[1],entities,40,storage),/racine/);
 const jointed=[...entities,obj(4,'Hook',0,0,{parentId:1,joint2d:{enabled:true,targetId:99}}),obj(99,'Outside',0,0)];
 assert.throws(()=>applyPrefabStructure(jointed[0],jointed,100,storage),/extérieur/);
 assert.equal(storage.getItem(KEY),snapshot);
 assert.throws(()=>mutatePrefabLibrary(storage,entries=>{entries[0].removedNodes=['node-1']}),/deviendrait invalide/);
 assert.equal(storage.getItem(KEY),snapshot,'a write that would break a prefab is refused');
 const stale=entities.map(e=>({...e,prefabLinks:[{...e.prefabLinks[0],nodeKey:'old-'+e.id}],prefabNodeKey:'old-'+e.id}));
 assert.equal(prefabStructureOverrides(stale[0],stale,readPrefabs(storage)).incompatible,true);
 assert.throws(()=>applyPrefabStructure(stale[0],stale,40,storage),/recréer/);
 const before=readPrefabs(storage);assert.deepEqual(syncPrefabStructure(entities,before,before,40).entities,entities);
});
