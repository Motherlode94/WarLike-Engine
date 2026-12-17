import test from 'node:test';
import assert from 'node:assert/strict';
import {gameProject} from '../js/core/game-project.js';
import {gameSession,resetGameSession,queueScene,queueUnloadScene,applySessionChange,loadedScenes,ensureSceneSet,captureGameSave} from '../js/core/game-session.js';
import {WarScriptRuntime} from '../js/core/war-script-runtime.js';

const box=(id,extra={})=>({id,name:'O'+id,type:'object',x:id,y:0,w:8,h:8,...extra});
const lvl=()=>[box(1),box(2,{parentId:1}),box(3)];
const setup=()=>{
 gameProject.scenes=[{id:'a',name:'A',entities:lvl(),camera:{x:0,y:0}},{id:'b',name:'B',entities:lvl(),camera:{x:0,y:0}},{id:'c',name:'C',entities:[box(1,{name:'Hero',persistAcrossScenes:true}),box(2,{parentId:1,name:'HeroChild'}),box(3,{parentId:9,name:'Orphan'})],camera:{x:0,y:0}}];
 gameProject.activeSceneId='a';resetGameSession();
 return {entities:JSON.parse(JSON.stringify(gameProject.scenes[0].entities)),globals:{},fired:new Set()};
};
const addScene=(ctx,id)=>{queueScene(id,{mode:'additive'});applySessionChange(ctx)};
const alive=ctx=>ctx.entities.filter(o=>!o._sequenceDestroyed);

test('Unloading an additive scene removes only its objects, through the destroy path, and closes the instance',()=>{
 const ctx=setup();addScene(ctx,'b');const before=alive(ctx).filter(o=>o._sceneKey==='a#1').map(o=>JSON.stringify(o));
 queueUnloadScene('b#1',ctx.entities);const change=applySessionChange(ctx);
 assert.equal(change.kind,'unload');assert.deepEqual(change.removed,[4,5,6]);
 assert.ok(ctx.entities.filter(o=>o._sceneKey==='b#1').every(o=>o._sequenceDestroyed===true));
 assert.deepEqual(alive(ctx).filter(o=>o._sceneKey==='a#1').map(o=>JSON.stringify(o)),before,'the other scene is untouched');
 assert.deepEqual(loadedScenes().map(i=>i.key),['a#1']);assert.equal(applySessionChange(ctx),null,'nothing left to apply');
});

test('The last loaded scene and unknown scenes cannot be unloaded',()=>{
 const ctx=setup();ensureSceneSet(ctx.entities);
 assert.throws(()=>queueUnloadScene('a#1',ctx.entities),/dernière/);assert.throws(()=>queueUnloadScene('zz#1',ctx.entities),/non chargée/);
});

test('References left pointing into an unloaded scene are removed and reported, never silent',()=>{
 const ctx=setup();addScene(ctx,'b');
 ctx.entities[0].targetId=5;ctx.entities[2].roadJunction3d={roadIds:[4,2]};ctx.entities[2].warScripts=[{values:{cible:{entityId:6}}}];
 queueUnloadScene('b#1',ctx.entities);const change=applySessionChange(ctx);
 assert.deepEqual(change.dangling.map(d=>[d.ownerId,d.path,d.targetId]).sort(),[[1,'.targetId',5],[3,'.roadJunction3d.roadIds',4],[3,'.warScripts[0].values.cible.entityId',6]].sort());
 assert.equal(ctx.entities[0].targetId,undefined);assert.deepEqual(ctx.entities[2].roadJunction3d.roadIds,[2]);assert.equal(ctx.entities[2].warScripts[0].values.cible.entityId,undefined);
});

test('Persistent objects survive the unload, join the active scene and let go of a parent that stays behind',()=>{
 const ctx=setup();addScene(ctx,'c');
 const hero=ctx.entities.find(o=>o.name==='Hero'),child=ctx.entities.find(o=>o.name==='HeroChild'),orphan=ctx.entities.find(o=>o.name==='Orphan');
 queueUnloadScene('c#1',ctx.entities);const change=applySessionChange(ctx);
 assert.ok(!hero._sequenceDestroyed&&!child._sequenceDestroyed&&orphan._sequenceDestroyed);
 assert.equal(hero._sceneKey,'a#1');assert.equal(child.parentId,hero.id,'the hierarchy of a traveller stays whole');
 assert.deepEqual(change.kept.sort(),[hero.id,child.id].sort());
});

test('Unloading the active scene hands the role to the next scene; objects created in it go with it',()=>{
 const ctx=setup();addScene(ctx,'b');ctx.entities.push(box(50,{_spawned:true}));
 queueUnloadScene('a#1',ctx.entities);const change=applySessionChange(ctx);
 assert.equal(gameSession.currentSceneId,'b');assert.equal(change.active,'b#1');assert.equal(loadedScenes()[0].active,true);
 assert.ok(ctx.entities.find(o=>o.id===50)._sequenceDestroyed);
 assert.doesNotThrow(()=>captureGameSave({...ctx,entities:alive(ctx)}),'a single scene is left: saving works again');
});

test('Ids of an unloaded scene are not handed out again, and a Single load cancels queued unloads',()=>{
 const ctx=setup();addScene(ctx,'b');queueUnloadScene('b#1',ctx.entities);applySessionChange(ctx);
 ctx.entities=alive(ctx);addScene(ctx,'b');assert.deepEqual(ctx.entities.filter(o=>o._sceneKey==='b#2').map(o=>o.id),[7,8,9]);
 queueUnloadScene('b#2',ctx.entities);queueScene('c');applySessionChange(ctx);assert.equal(gameSession.unloads.length,0);assert.equal(loadedScenes().length,1);
});

test('Script API: UnloadSceneAsync, MoveGameObjectToScene, GetRootGameObjects, IsValid',()=>{
 const scenes=[{id:'main',name:'Main'},{id:'ui',name:'Hud'}];
 const loaded=[{key:'main#1',sceneId:'main',active:true,loadOrder:0},{key:'ui#1',sceneId:'ui',active:false,loadOrder:1}];const asked=[];
 const o={id:3,name:'Script',type:'object',x:0,y:0,w:1,h:1,_sceneKey:'main#1',warScripts:[{scriptId:'a',enabled:true,values:{},unityAxes:true}]};
 const kid={id:4,name:'Kid',type:'object',x:0,y:0,w:1,h:1,parentId:3,_sceneKey:'main#1'},hud={id:5,name:'HudRoot',type:'object',x:0,y:0,w:1,h:1,_sceneKey:'ui#1'};
 const src='using UnityEngine;\nusing UnityEngine.SceneManagement;\npublic class App : MonoBehaviour { public int roots; public bool valid; public bool ghost; void Start(){ Scene hud=SceneManager.GetSceneByName("Hud"); roots=hud.GetRootGameObjects().Length; valid=hud.IsValid(); ghost=SceneManager.GetSceneByName("Nope").IsValid(); SceneManager.MoveGameObjectToScene(gameObject, hud); SceneManager.UnloadSceneAsync("Hud"); } }';
 const c={mode:'2d',entities:[o,kid,hud],project:{id:'app',title:'Jeu',scenes,scripts:[{id:'a',name:'App.wls',language:'warscript',source:src}]},globals:{},keys:new Set(),pressedKeys:new Set(),previousKeys:new Set(),time:{scale:1,frame:0,targetFrameRate:-1},pointer:{},log:()=>{},
  scenes:()=>loaded.map(i=>({...i})),unloadScene:key=>asked.push(key),requestScene:()=>{}};
 const rt=new WarScriptRuntime();rt.update(.02,c);rt.late();assert.deepEqual(rt.errors,[]);
 assert.deepEqual([o.warScripts[0].runtime.fields.roots,o.warScripts[0].runtime.fields.valid,o.warScripts[0].runtime.fields.ghost],[1,true,false]);
 assert.deepEqual([o._sceneKey,kid._sceneKey],['ui#1','ui#1'],'the hierarchy moved with its root');assert.deepEqual(asked,['ui#1']);
});
