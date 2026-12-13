import test from 'node:test';
import assert from 'node:assert/strict';
import {gameProject} from '../js/core/game-project.js';
import {gameSession,resetGameSession,queueScene,applySessionChange,captureGameSave,loadedScenes,validateGameSave} from '../js/core/game-session.js';
import {SCENE_KEY_FIELD,AUTHORED_ID_FIELD} from '../js/core/scene-instance.js';

const box=(id,extra={})=>({id,name:'O'+id,type:'object',x:id,y:0,w:8,h:8,...extra});
const level=()=>[box(1),box(2,{parentId:1,warScripts:[{scriptId:'s',values:{cible:{entityId:1}}}]}),box(3,{targetId:2})];
const setup=()=>{
 gameProject.scenes=[{id:'a',name:'A',entities:level(),camera:{x:5,y:5}},{id:'b',name:'B',entities:level(),camera:{x:9,y:9}},
  {id:'c',name:'C',entities:[box(1,{name:'Hero',persistAcrossScenes:true}),box(2)],camera:{x:0,y:0}}];
 gameProject.activeSceneId='a';resetGameSession();
 const ctx={entities:JSON.parse(JSON.stringify(gameProject.scenes[0].entities)),globals:{},fired:new Set()};return ctx;
};

test('Single stays the default: the scene is replaced, ids and camera as before',()=>{
 const ctx=setup();queueScene('b');const change=applySessionChange(ctx);
 assert.equal(change.kind,'scene');assert.deepEqual(change.camera,{x:9,y:9});
 assert.deepEqual(ctx.entities.map(o=>o.id),[1,2,3]);assert.equal(gameSession.currentSceneId,'b');
 assert.equal(loadedScenes().length,1);assert.ok(ctx.entities.every(o=>o[SCENE_KEY_FIELD]==='b#1'));
 assert.throws(()=>queueScene('a',{mode:'merge'}),/inconnu/);
});

test('Additive keeps the running scene untouched and renumbers around objects created during Play',()=>{
 const ctx=setup();ctx.entities.push(box(4,{_spawned:true}),box(7,{_spawned:true}));
 const untag=list=>JSON.stringify(list.map(o=>{const c={...o};delete c[SCENE_KEY_FIELD];delete c[AUTHORED_ID_FIELD];return c})),before=untag(ctx.entities);
 queueScene('b',{mode:'additive'});const change=applySessionChange(ctx);
 assert.equal(change.kind,'additive');assert.equal(change.camera,undefined,'the camera stays with the active scene');
 assert.equal(gameSession.currentSceneId,'a');
 assert.equal(untag(ctx.entities.slice(0,5)),before,'running objects unchanged');
 const ids=ctx.entities.map(o=>o.id);assert.equal(new Set(ids).size,ids.length,'no id collision');
 const added=ctx.entities.slice(5);assert.deepEqual(added.map(o=>o.id),[8,9,10]);
 assert.equal(added[1].parentId,8);assert.equal(added[1].warScripts[0].values.cible.entityId,8);assert.equal(added[2].targetId,9);
 assert.deepEqual(change.loaded,[8,9,10]);assert.equal(loadedScenes().length,2);assert.equal(loadedScenes()[0].active,true);
});

test('The same scene loaded twice gives two independent instances',()=>{
 const ctx=setup();queueScene('a',{mode:'additive'});applySessionChange(ctx);queueScene('a',{mode:'additive'});applySessionChange(ctx);
 assert.deepEqual(loadedScenes().map(i=>i.key),['a#1','a#2','a#3']);assert.equal(new Set(ctx.entities.map(o=>o.id)).size,9);
 assert.deepEqual([...new Set(ctx.entities.map(o=>o[SCENE_KEY_FIELD]))],['a#1','a#2','a#3']);
 assert.deepEqual(ctx.entities.filter(o=>o[SCENE_KEY_FIELD]==='a#3').map(o=>o[AUTHORED_ID_FIELD]),[1,2,3]);
});

test('A Single load after additive loads drops every additive object and keeps persistent ones, whichever scene made them',()=>{
 const ctx=setup();queueScene('c',{mode:'additive'});applySessionChange(ctx);
 const hero=ctx.entities.find(o=>o.name==='Hero');assert.ok(hero.id>3);assert.equal(hero._persistOrigin.sceneId,'c');
 queueScene('b');const change=applySessionChange(ctx);
 assert.equal(change.kind,'scene');assert.equal(loadedScenes().length,1,'no instance is left behind');
 assert.equal(ctx.entities.length,4,'scene b (3) + the persistent object; nothing of a or c remains');
 const kept=ctx.entities.find(o=>o.name==='Hero');assert.ok(kept&&kept===hero,'the live object itself travelled');
 assert.ok(ctx.entities.every(o=>o[SCENE_KEY_FIELD]==='b#1'));assert.equal(new Set(ctx.entities.map(o=>o.id)).size,4);
});

test('Saves: refused while several scenes are loaded, identical to before otherwise, and old saves open as one scene',()=>{
 const ctx=setup();const plain=captureGameSave(ctx);
 assert.ok(!JSON.stringify(plain).includes('_sceneKey')&&!JSON.stringify(plain).includes('_authoredId'),'runtime tags never reach a save');
 queueScene('b',{mode:'additive'});applySessionChange(ctx);
 assert.throws(()=>captureGameSave(ctx),/plusieurs scènes/);
 // A save written before SCENE.ADD (no tag, no scene list) restores as a single scene.
 gameSession.pending={kind:'restore',data:validateGameSave(JSON.parse(JSON.stringify({...plain,savedAt:1})))};
 const change=applySessionChange(ctx);assert.equal(change.kind,'restore');
 assert.equal(loadedScenes().length,1);assert.deepEqual(ctx.entities.map(o=>o.id),[1,2,3]);assert.doesNotThrow(()=>captureGameSave(ctx));
});

test('Single with remembered progress ignores the additive scenes around the active one',()=>{
 const ctx=setup();ctx.entities[0].type='player';gameProject.scenes[2].entities[1].type='player';
 queueScene('b',{mode:'additive'});applySessionChange(ctx);
 queueScene('c',{preserveProgress:true});applySessionChange(ctx);
 assert.equal(gameSession.sceneProgress.a.entities.length,3,'scene a remembers its own three objects, not b’s');
});
