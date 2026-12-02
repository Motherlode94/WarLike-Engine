// WS.23 — Prefab API: Instantiate, Destroy, references and object pools from WarScript.
import test from 'node:test';
import assert from 'node:assert/strict';
import {compileWarScript,runWarScriptPreview} from '../script-editor/warscript.js';
import {WarScriptRuntime} from '../js/core/war-script-runtime.js';
import {callPrefabScript,instantiateObject,destroyObject,purgeDestroyedCopies,tickPrefabRuntime,resetPrefabRuntime,prefabRuntime,MAX_SPAWNS_PER_FRAME} from '../js/core/script-api-prefab.js';
import {getAsset} from '../js/assets/catalog.js';

const scene=()=>[
 {id:1,name:'Spawner',type:'object',x:0,y:0,w:32,h:32},
 {id:10,name:'Bullet',type:'object',x:640,y:128,w:8,h:8,visible:false,enabled:false,tags:['bullet'],warScripts:[{scriptId:'b',name:'Bullet.wls',source:'public int ticks=0;\nUpdate(){ticks=ticks+1;}',runtime:{started:true,fields:{ticks:99},error:''}}]},
 {id:11,name:'Trail',type:'object',x:650,y:128,w:4,h:4,parentId:10},
 {id:12,name:'Spark',type:'object',x:652,y:130,w:2,h:2,parentId:11},
 {id:20,name:'Door',type:'object',x:64,y:64,w:32,h:64,tags:['door']}
];
const ctxFor=(entities,mode='2d')=>({mode,entities,project:{scripts:[]},globals:{},keys:new Set(),pressedKeys:new Set(),signal(){}});
const keepIn=entities=>predicate=>{const kept=entities.filter(predicate),removed=entities.length-kept.length;entities.splice(0,entities.length,...kept);return removed};
const runScript=(entities,source,{mode='2d',frames=1}={})=>{
 entities[0].warScripts=[{scriptId:'s',name:'S.wls',source}];const ctx=ctxFor(entities,mode),runtime=new WarScriptRuntime();
 for(let i=0;i<frames;i++){runtime.update(.02,ctx);tickPrefabRuntime(.02,entities)}
 return {ctx,runtime,errors:runtime.errors,fields:entities[0].warScripts[0].runtime.fields};
};

test('Instantiate copies a scene model with its children, new ids, and restarts its scripts',()=>{
 resetPrefabRuntime();const entities=scene(),ctx=ctxFor(entities);
 const id=instantiateObject(ctx,10);
 const copies=entities.filter(o=>o._spawned);assert.equal(copies.length,3,'root, child and grandchild');
 const [root,trail,spark]=copies;assert.equal(root.id,id);assert.ok(id>20);
 assert.equal(trail.parentId,root.id);assert.equal(spark.parentId,trail.id,'the hierarchy is remapped');
 assert.equal(root.name,'Bullet (copie)');assert.notEqual(root.enabled,false);assert.equal(root.visible,true,'a hidden, disabled model gives a visible, active copy');
 assert.equal(root.warScripts[0].runtime,undefined,'the copy\'s script starts again');
 assert.equal(entities.find(o=>o.id===10).warScripts[0].runtime.fields.ticks,99,'the model is untouched');
 const runtime=new WarScriptRuntime();runtime.update(.02,ctx);
 assert.equal(root.warScripts[0].runtime.fields.ticks,1,'Awake/Start/Update run on the copy');
});

test('Instantiate by name, by catalogue asset, at a position, turned, under a parent (2D and 3D units)',()=>{
 resetPrefabRuntime();const entities=scene(),ctx=ctxFor(entities);
 const named=callPrefabScript(entities[0],ctx,'Instantiate',['Door',{x:2,y:3,z:0},90,1]);
 const door=entities.find(o=>o.id===named);
 assert.deepEqual([door.x,door.y,door.rotation,door.parentId],[128,192,90,1],'2D: metres × 64');
 const asset=getAsset('crate')?'crate':entities.length&&null;
 const id2d=callPrefabScript(entities[0],ctx,'Instantiate',[asset??'Door']);assert.ok(entities.find(o=>o.id===id2d));
 const scene3d=[{id:1,name:'Spawner',type:'object',x:0,y:0,w:32,h:32}],ctx3d=ctxFor(scene3d,'3d');
 const cube=callPrefabScript(scene3d[0],ctx3d,'Instantiate',['primitive-cube',{x:1,y:2,z:3}]);
 const made=scene3d.find(o=>o.id===cube);assert.ok(made,'a 3D catalogue primitive');
 assert.deepEqual([made.x,made.y,made.elevation3d],[64,192,2],'3D: x and z on the ground, y is the height');
 assert.throws(()=>callPrefabScript(entities[0],ctx,'Instantiate',['Nothing here']),/Aucun objet ni asset/);
 assert.throws(()=>callPrefabScript(entities[0],ctx,'Instantiate',[10,{x:0,y:0,z:0},0,999]),/introuvable/);
});

test('Destroy: the object and its children, OnDestroy on their scripts, copies removed, scene objects kept marked',()=>{
 resetPrefabRuntime();const entities=scene();
 entities.push({id:30,name:'Mortal',type:'object',x:0,y:0,w:8,h:8,warScripts:[{scriptId:'m',name:'M.wls',source:'OnDestroy(){Set("destroyed",1);}'}]});
 const ctx=ctxFor(entities),runtime=new WarScriptRuntime();runtime.update(.02,ctx);
 const copy=instantiateObject(ctx,10);
 destroyObject(entities,30);destroyObject(entities,copy);
 runtime.update(.02,ctx);runtime.late?.();
 assert.equal(ctx.globals.destroyed,1,'OnDestroy ran');
 assert.equal(purgeDestroyedCopies(entities,keepIn(entities)),3,'the copy and its two children are removed');
 assert.ok(entities.find(o=>o.id===30)?._sequenceDestroyed,'an authored object stays in the scene, marked (Stop restores it)');
 assert.equal(destroyObject(entities,30),false,'destroying twice is harmless');
});

test('Destroy(id, seconds) waits for game time; Destroy() destroys the script\'s own object',()=>{
 resetPrefabRuntime();const entities=scene();
 runScript(entities,'Start(){Destroy(20, .1);}');
 assert.ok(!entities.find(o=>o.id===20)._sequenceDestroyed,'not yet');
 for(let i=0;i<5;i++)tickPrefabRuntime(.02,entities);
 assert.ok(entities.find(o=>o.id===20)._sequenceDestroyed,'after 0.1 s');
 const self=scene();runScript(self,'Start(){Destroy();}');assert.ok(self[0]._sequenceDestroyed);
});

test('Find, FindWithTag, CountWithTag and GameObject.* read and change other objects',()=>{
 resetPrefabRuntime();const entities=scene();
 const {fields,errors}=runScript(entities,'public int door;public int tagged;public int count;public bool exists;public string name;public Vector3 at;public int parent;\nStart(){door=Find("Door");tagged=FindWithTag("door");count=CountWithTag("door");exists=GameObject.Exists(door);name=GameObject.Name(door);GameObject.SetPosition(door,Vector3(1,1,0));at=GameObject.Position(door);GameObject.SetParent(door,gameObject.id);parent=GameObject.Parent(door);GameObject.SetActive(door,false);}');
 assert.deepEqual(errors,[]);
 assert.deepEqual({...fields},{door:20,tagged:20,count:1,exists:true,name:'Door',at:{x:1,y:1,z:0},parent:1});
 assert.equal(entities.find(o=>o.id===20).enabled,false);
 assert.equal(runScript(scene(),'public int none;\nStart(){none=Find("Ghost");}').fields.none,0);
 const ctx=ctxFor(scene());assert.throws(()=>callPrefabScript(ctx.entities[0],ctx,'GameObject.SetParent',[10,12]),/propre descendant/);
});

test('object pool: Preload hides ready instances, Instantiate reuses them, Release returns them',()=>{
 resetPrefabRuntime();const entities=scene(),ctx=ctxFor(entities);
 callPrefabScript(entities[0],ctx,'Prefab.Preload',['Bullet',3]);
 const pooled=entities.filter(o=>o._pooled&&o.parentId==null);assert.equal(pooled.length,3);assert.ok(pooled.every(o=>o.enabled===false));
 const before=entities.length,id=callPrefabScript(entities[0],ctx,'Instantiate',['Bullet',{x:0,y:0,z:0}]);
 assert.equal(entities.length,before,'no new object: a pooled one is reused');assert.ok(pooled.some(o=>o.id===id));
 const reused=entities.find(o=>o.id===id);assert.ok(!reused._pooled&&reused.enabled!==false);assert.equal(reused.warScripts[0].runtime,undefined,'its script starts again');
 callPrefabScript(entities[0],ctx,'Prefab.Release',[id]);assert.ok(reused._pooled);
 assert.throws(()=>callPrefabScript(entities[0],ctx,'Prefab.Release',[20]),/créé par Instantiate/);
});

test('limits: spawns per frame, scene size, invalid arguments',()=>{
 resetPrefabRuntime();const entities=scene(),ctx=ctxFor(entities);
 for(let i=0;i<MAX_SPAWNS_PER_FRAME;i++)instantiateObject(ctx,20);
 assert.throws(()=>instantiateObject(ctx,20),/par image/);
 tickPrefabRuntime(.02,entities);assert.equal(prefabRuntime.spawnedThisFrame,0,'a new frame, a new budget');
 assert.throws(()=>callPrefabScript(entities[0],ctx,'Destroy',[20,-1]),/Délai/);
 assert.throws(()=>callPrefabScript(entities[0],ctx,'GameObject.Name',[0]),/entier positif/);
});

test('a script on an object destroyed by a Blueprint stops and runs OnDestroy',()=>{
 resetPrefabRuntime();const entities=[{id:1,name:'A',type:'object',x:0,y:0,w:8,h:8,warScripts:[{scriptId:'a',name:'A.wls',source:'public int n=0;\nUpdate(){n=n+1;}\nOnDestroy(){Set("gone",n);}'}]}];
 const ctx=ctxFor(entities),runtime=new WarScriptRuntime();runtime.update(.02,ctx);runtime.update(.02,ctx);
 entities[0]._sequenceDestroyed=true;runtime.update(.02,ctx);runtime.update(.02,ctx);
 assert.equal(ctx.globals.gone,2,'Update stopped when the object was destroyed');
});

test('compiler and editor preview know the Prefab API; gameObject.id is read-only',()=>{
 assert.equal(compileWarScript('Start(){int b=Instantiate("Bullet",Vector3(0,1,0),90);Destroy(b,2);Log(Find("Door"));Log(gameObject.id);}').ok,true);
 assert.equal(compileWarScript('Start(){gameObject.id=4;}').ok,false);
 const preview=runWarScriptPreview('public int a;public int b;\nStart(){a=Instantiate("X");b=Instantiate("X");Destroy(a);}',{frames:1});
 assert.equal(preview.ok,true);assert.deepEqual([preview.fields.a,preview.fields.b],[1000,1001]);
});
