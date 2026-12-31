// PREFAB.SCRIPT.01 — a prefab can be given to a script field, instantiated during the game, and travels with the project.
import test from 'node:test';
import assert from 'node:assert/strict';
import {savePrefabHierarchy,instantiatePrefabHierarchy,readPrefabs,storedPrefabs,savePrefab,instantiatePrefab} from '../js/core/prefab-library.js';
import {collectProjectPrefabs,installProjectPrefabs,prefabAsset,syncProjectPrefabs} from '../js/core/project-prefabs.js';
import {prefabPropertyOverrides,applyInspectorPrefab} from '../js/core/inspector-prefabs.js';
import {gameProject,restoreGameProject} from '../js/core/game-project.js';
import {prepareGameDefinition} from '../js/core/game-build.js';
import {warScriptRuntime} from '../js/core/war-script-runtime.js';
const unit='using UnityEngine;\npublic class Unit : MonoBehaviour { public GameObject barrel; public Transform self; public GameObject manager; public int capacity; }';
const factory='using UnityEngine;\npublic class Factory : MonoBehaviour { public GameObject model; public Unit typed; public int made; public int seen; private bool done; void Update(){ if(done) return; done = true; seen = typed.capacity; GameObject a = Instantiate(model, new Vector3(3f,0f,0f), Quaternion.identity); a.name = "Recrue"; made = 1; } }';
const base=(id,name,extra={})=>({id,name,type:'mesh3d',x:id*10,y:0,w:64,h:64,depth3d:64,elevation3d:0,rotation:0,parentId:null,collision3d:false,...extra}),script=(source,name,values)=>({scriptId:name,name:name+'.wls',enabled:true,unityAxes:true,source,values});
const memory=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k)}};
const tank=()=>[base(50,'Manager'),base(12,'Char',{warScripts:[script(unit,'Unit',{barrel:13,self:12,manager:50,capacity:13})]}),base(13,'Tourelle',{parentId:12})];
const values=o=>o.warScripts[0].values;
test('script links inside a prefab name its nodes; every instance gets its own objects; numbers and outside links stay',()=>{
 const storage=memory(),list=tank(),prefab=savePrefabHierarchy(list[1],list,storage,{mode:'3d'});assert.deepEqual(values(prefab.nodes[0].data),{barrel:{$node:'node-13'},self:{$node:'node-12'},manager:50,capacity:13});assert.equal(values(list[1]).barrel,13,'la scène n’est pas modifiée');
 for(const at of [100,200]){const made=instantiatePrefabHierarchy(readPrefabs(storage)[0],at),root=made.entities.find(o=>o.id===made.rootId);assert.deepEqual(values(root),{barrel:made.entities.find(o=>o.parentId===root.id).id,self:root.id,manager:50,capacity:13});assert.deepEqual(prefabPropertyOverrides(readPrefabs(storage)[0],root,made.entities),[],'une instance intacte n’a aucun changement')}
});
test('a prefab saved before keeps its record and gets correct links when it is read',()=>{
 const storage=memory(),list=tank(),p=savePrefabHierarchy(list[1],list,storage,{mode:'3d'});const old=JSON.parse(JSON.stringify(p));values(old.nodes[0].data).barrel=13;values(old.nodes[0].data).self=12;const text=JSON.stringify([old]);storage.setItem('warlike.prefabs.library.v1',text);
 const made=instantiatePrefabHierarchy(readPrefabs(storage)[0],100),root=made.entities.find(o=>o.id===made.rootId);assert.equal(values(root).self,root.id);assert.notEqual(values(root).barrel,13);assert.equal(storage.getItem('warlike.prefabs.library.v1'),text);
});
test('Apply from an instance changes the prefab and the other instances, each with its own links',()=>{
 const storage=memory(),list=tank(),p=savePrefabHierarchy(list[1],list,storage,{mode:'3d'}),a=instantiatePrefabHierarchy(readPrefabs(storage)[0],100),b=instantiatePrefabHierarchy(readPrefabs(storage)[0],200),scene=[list[0],...a.entities,...b.entities],ra=scene.find(o=>o.id===a.rootId);values(ra).capacity=99;
 const next=applyInspectorPrefab(readPrefabs(storage)[0],ra,scene,storage),rb=next.find(o=>o.id===b.rootId);assert.equal(values(rb).capacity,99);assert.equal(values(rb).self,rb.id);assert.deepEqual(values(storedPrefabs(storage)[0].nodes.find(n=>n.key===p.rootKey).data).self,{$node:'node-12'});
});
test('a single object prefab that names itself',()=>{const p=savePrefab(base(5,'A',{warScripts:[script(unit,'Unit',{self:5,capacity:5})]}),memory(),{mode:'3d'});assert.deepEqual(values(instantiatePrefab(p,40)),{self:40,capacity:5})});
test('a nested prefab keeps its links inside its parent',()=>{
 const storage=memory(),list=tank();savePrefabHierarchy(list[1],list,storage,{mode:'3d'});const inner=instantiatePrefabHierarchy(readPrefabs(storage)[0],100),parent=base(90,'Garage');inner.entities.find(o=>o.id===inner.rootId).parentId=90;savePrefabHierarchy(parent,[parent,...inner.entities],storage,{mode:'3d'});
 const garage=readPrefabs(storage).find(p=>p.name==='Garage');assert.ok(!garage.invalidVariant,garage.prefabError);const made=instantiatePrefabHierarchy(garage,300),car=made.entities.find(o=>o.warScripts);assert.equal(values(car).self,car.id);assert.equal(made.entities.find(o=>o.id===values(car).barrel).parentId,car.id);
});
test('the project carries what it uses, opens elsewhere, never replaces a prefab that is there',()=>{
 const storage=memory(),list=tank(),p=savePrefabHierarchy(list[1],list,storage,{mode:'3d'}),unused=savePrefab(base(7,'Inutile'),storage,{mode:'3d'}),scene=[base(1,'Usine',{warScripts:[script(factory,'Factory',{model:{$prefab:p.id}})]})],project={scenes:[],prefabs:[]};
 syncProjectPrefabs(project,scene,storage);assert.deepEqual(project.prefabs.map(x=>x.id),[p.id]);assert.ok(!project.prefabs.some(x=>x.id===unused.id));
 const other=memory();assert.equal(installProjectPrefabs(project,other),1);assert.equal(storedPrefabs(other)[0].id,p.id);assert.equal(installProjectPrefabs({prefabs:[{...p,name:'Autre'}]},other),0);assert.equal(storedPrefabs(other)[0].name,'Char');
 assert.deepEqual(collectProjectPrefabs(scene,project,memory()).map(x=>x.id),[p.id],'absent de ce navigateur : celui du projet est gardé');
});
test('an object made by a script answers at once, before its first image',()=>{
 const maker='using UnityEngine;\npublic class Maker : MonoBehaviour { public GameObject model; public int read; private bool done; void Update(){ if(done) return; done = true; GameObject a = Instantiate(model); Unit u = a.GetComponent<Unit>(); u.capacity = 77; read = u.capacity; } }',list=[base(1,'Usine',{warScripts:[script(maker,'Maker',{model:12})]}),...tank()],ctx={entities:list,mode:'3d',project:{scripts:[]},keys:new Set(),pressedKeys:new Set()};
 warScriptRuntime.update(.016,ctx);const r=list[0].warScripts[0].runtime;assert.equal(r.error||null,null);assert.equal(r.fields.read,77);
});
test('the game: the field gives the prefab, Instantiate makes a complete copy, the exported game has it',()=>{
 const storage=memory(),list=tank(),p=savePrefabHierarchy(list[1],list,storage,{mode:'3d'}),kept=JSON.stringify(gameProject),entities=[base(1,'Usine',{warScripts:[script(factory,'Factory',{model:{$prefab:p.id},typed:{$prefab:p.id}})]}),list[0]];
 const project={...JSON.parse(kept),scenes:[],prefabs:collectProjectPrefabs(entities,null,storage)},ctx={entities,mode:'3d',project,keys:new Set(),pressedKeys:new Set()};
 warScriptRuntime.update(.016,ctx);warScriptRuntime.update(.016,ctx);const f=entities[0].warScripts[0].runtime;assert.equal(f.error||null,null);assert.equal(f.fields.made,1);assert.equal(f.fields.seen,13);
 const asset=entities.find(o=>o._prefabAsset===p.id),copy=entities.find(o=>o.name==='Recrue');assert.equal(asset.enabled,false);assert.equal(prefabAsset(entities,project,p.id),asset,'faite une seule fois');assert.ok(copy&&copy.enabled!==false&&!copy._prefabAsset&&!copy._prefabPart);assert.equal(values(copy).self,copy.id);assert.equal(entities.find(o=>o.id===values(copy).barrel).parentId,copy.id);
 const authored=[base(1,'Usine',{warScripts:[script(factory,'Factory',{model:{$prefab:p.id}})]})],made=prepareGameDefinition({entities:authored,mode:'3d',project:{...project,id:'x'}});assert.deepEqual((made.definition||made.project||made).prefabs.map(x=>x.id),[p.id]);
 restoreGameProject({...JSON.parse(kept),prefabs:[...project.prefabs,null,{id:3}]},{entities:[]});assert.deepEqual(gameProject.prefabs.map(x=>x.id),[p.id]);restoreGameProject(JSON.parse(kept),{entities:[]});assert.deepEqual(gameProject.prefabs,[]);
});
