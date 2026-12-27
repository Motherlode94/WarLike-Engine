// DUP.01 — a copy is independent from its original, in every game: scripts, children, Animator, NavMesh, colliders, sockets,
// UI events. Links to objects that are not copied (a Manager) are kept. Same rule for duplicate, paste, Instantiate, scenes.
import test from 'node:test';
import assert from 'node:assert/strict';
import {duplicateEntitySubtrees,deleteEntitySubtrees,copiedObjects} from '../js/core/scene-graph-v2.js';
import {copyEntitiesPayload,pasteEntitiesPayload} from '../js/core/editor-clipboard.js';
import {openSceneInstance,createSceneSet} from '../js/core/scene-instance.js';
import {scriptReferenceFields} from '../js/core/war-script-runtime.js';
import {instantiateObject,destroyObject,prefabRuntime} from '../js/core/script-api-prefab.js';
import {bridgeScene,runtimeEntities} from '../js/core/scene-contract.js';
const unit=`using UnityEngine;
public enum Mood { Calm, Angry }
public class Unit : MonoBehaviour { public Identity identity; public GameObject barrel; public Transform aim; [SerializeField] private Manager manager; public Identity leader; public int capacity; public float range; public int targetId; public string label; public Mood mood; public Vector3 post; }`;
const manager='using UnityEngine;\npublic class Manager : MonoBehaviour { public int count; }';
const base=(id,name,extra={})=>({id,name,type:'mesh3d',x:id*10,y:0,w:64,h:64,depth3d:64,elevation3d:0,rotation:0,parentId:null,...extra});
const script=(source,values)=>({scriptId:'s-'+source.length,name:'Unit.wls',enabled:true,source,values});
// 1 Manager · 100 soldier › 101 barrel, 102 aim · 103 weapon in its hand (not a child) · 200 vehicle › 201 turret › 202 gun
const scene=()=>[base(1,'Manager',{warScripts:[script(manager,{count:100})]}),
 base(100,'Soldat',{sceneObjectId:'entity-100',warScripts:[script(unit,{identity:100,barrel:101,aim:102,manager:1,leader:200,capacity:100,range:101,targetId:102,label:'100',mood:{$enum:'Mood',value:'Calm',index:0},post:{x:100,y:101,z:102}})],
  navMeshAgent:{enabled:true,speed:3},collider3d:{enabled:true,shape:'box',size:[1,1,1]},animatorGraph:{enabled:true,entry:'a',states:[{id:'a',name:'Idle',clip:'Idle',x:100,y:101}],transitions:[],parameters:[]},
  uiElement:{kind:'button',onClick:[{targetId:100,action:'x'},{targetId:1,action:'y'}]},joint3d:{enabled:true,connectedId:101},hp:100}),
 base(101,'Canon',{parentId:100}),base(102,'Visée',{parentId:101}),base(103,'Arme',{socket3d:{enabled:true,targetId:100,bone:'Hand',offset:[0,0,0]}}),
 base(200,'Char',{warScripts:[script(unit,{identity:200,barrel:202,aim:201,manager:1,leader:200,capacity:200})],navMeshAgent:{enabled:true}}),base(201,'Tourelle',{parentId:200,turretController:{enabled:true,targetId:0}}),base(202,'Tube',{parentId:201})];
const named=(list,name)=>list.find(o=>o.name===name),values=o=>o.warScripts[0].values;
test('only the type declared in the script tells an object from a number',()=>{
 assert.deepEqual([...scriptReferenceFields(script(unit,{}))].sort(),['aim','barrel','identity','leader','manager']);assert.deepEqual([...scriptReferenceFields({name:'x.wls',source:'pas du code',values:{}})],[]);
});
test('a soldier: its own parts follow, the Manager and the leader stay, numbers do not move',()=>{
 const before=scene(),{entities,selected}=duplicateEntitySubtrees(before,[100],300,{offset:0});assert.deepEqual(before,scene(),'l’original n’est pas modifié');
 assert.equal(entities.length,before.length+4);const copy=entities.find(o=>o.id===selected[0]),[barrel,aim,weapon]=['Canon','Visée','Arme'].map(n=>entities.find(o=>o.id>=300&&o.name===n));
 assert.deepEqual(values(copy),{...values(before[1]),identity:copy.id,barrel:barrel.id,aim:aim.id});
 assert.equal(barrel.parentId,copy.id);assert.equal(aim.parentId,barrel.id);assert.equal(weapon.socket3d.targetId,copy.id);assert.equal(copy.joint3d.connectedId,barrel.id);assert.deepEqual(copy.uiElement.onClick.map(e=>e.targetId),[copy.id,1]);
 for(const k of ['navMeshAgent','collider3d','animatorGraph','hp']){assert.deepEqual(copy[k],before[1][k]);if(typeof copy[k]==='object')assert.notEqual(copy[k],before[1][k])}
 assert.equal(copy.sceneObjectId,undefined);assert.equal(new Set(entities.map(o=>o.id)).size,entities.length);
});
test('a squad: links between its members stay inside the copy; two copies in a row stay independent',()=>{
 let {entities,selected}=duplicateEntitySubtrees(scene(),[100,200],300,{offset:0});const [s,v]=selected.map(id=>entities.find(o=>o.id===id));assert.equal(values(s).leader,v.id);assert.equal(values(v).leader,v.id);assert.equal(values(s).manager,1);
 const again=duplicateEntitySubtrees(entities,selected,2,{offset:0});assert.equal(new Set(again.entities.map(o=>o.id)).size,again.entities.length,'identifiants uniques même avec un compteur en retard');const s2=again.entities.find(o=>o.id===again.selected[0]);assert.equal(values(s2).identity,s2.id);assert.equal(values(s2).leader,again.selected[1]);
});
test('the original is deleted: the copy keeps every link; the file is saved, reopened, and nothing is lost',()=>{
 const made=duplicateEntitySubtrees(scene(),[100,200],300,{offset:0}),left=deleteEntitySubtrees(made.entities,[100,200,103]).entities,ids=new Set(left.map(o=>o.id));
 const check=list=>{for(const id of made.selected)for(const [k,v] of Object.entries(values(list.find(o=>o.id===id))))if(['identity','barrel','aim','leader','manager'].includes(k))assert.ok(ids.has(v),k+' → '+v)};check(left);
 const reopened=runtimeEntities(JSON.parse(JSON.stringify(bridgeScene(left,{mode:'3d'}))));check(reopened);assert.equal(reopened.length,left.length);assert.deepEqual(reopened.map(o=>o.warScripts?.[0].values),left.map(o=>o.warScripts?.[0].values));
});
test('copy and paste, and a scene opened twice, follow the same rule',()=>{
 const list=scene(),{all}=copiedObjects(list,[100]);const pasted=pasteEntitiesPayload(copyEntitiesPayload(list,[...all],'3d'),{entities:list,mode:'3d',nextId:300,offset:0}),copy=pasted.entities.find(o=>o.id>=300&&o.name.startsWith('Soldat'));assert.equal(values(copy).identity,copy.id);assert.equal(values(copy).manager,1);assert.equal(values(copy).capacity,100);
 const set=createSceneSet(),first=openSceneInstance(set,[],'a',list,'additive'),second=openSceneInstance(set,first.entities,'a',list,'additive'),s=named(second.entities,'Soldat');assert.equal(values(s).identity,s.id);assert.equal(values(s).manager,named(second.entities,'Manager').id);assert.equal(values(s).targetId,102);
});
test('Instantiate during the game, and an object taken again from the pool',()=>{
 const entities=scene(),ctx={entities,mode:'3d'};prefabRuntime.pools.clear();prefabRuntime.spawnedThisFrame=0;const id=instantiateObject(ctx,100),copy=entities.find(o=>o.id===id),barrel=entities.find(o=>o.parentId===id);assert.equal(values(copy).identity,id);assert.equal(values(copy).barrel,barrel.id);assert.equal(values(copy).manager,1);
 copy._pooled=true;prefabRuntime.pools.set(copy._poolKey,[id]);values(copy).identity=7;assert.equal(instantiateObject(ctx,100),id);assert.equal(values(copy).identity,id);assert.equal(values(copy).barrel,barrel.id);destroyObject(entities,100);assert.ok(!copy._sequenceDestroyed);prefabRuntime.pools.clear();
});
test('a copied prefab instance is an instance of its own; a piece copied alone is no longer part of it',()=>{
 const link=(rootId,nodeKey)=>({prefabSourceId:'p',prefabNodeKey:nodeKey,prefabInstanceRootId:rootId,prefabLinks:[{prefabId:'p',nodeKey,rootId}],prefabOverrides:[]});
 const list=[base(1,'A',link(1,'node-1')),base(2,'B',{parentId:1,...link(1,'node-2')})],whole=duplicateEntitySubtrees(list,[1],10).entities;assert.deepEqual(whole.slice(2).map(o=>[o.prefabInstanceRootId,o.prefabLinks[0].rootId]),[[10,10],[10,10]]);
 const piece=duplicateEntitySubtrees(list,[2],10).entities.at(-1);assert.equal(piece.prefabSourceId,undefined);assert.equal(piece.parentId,1);
});
test('hundreds of objects are copied without freezing the editor',()=>{
 for(const n of [300,3000]){const list=Array.from({length:n},(_,i)=>base(i+1,'Cube')),t=performance.now(),made=duplicateEntitySubtrees(list,list.map(o=>o.id),n+1);assert.equal(new Set(made.entities.map(o=>o.name)).size,n+1);assert.ok(performance.now()-t<1500,n+' : '+(performance.now()-t)+' ms')}
});
