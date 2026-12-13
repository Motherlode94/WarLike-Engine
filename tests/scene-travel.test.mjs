// A game that changes scene: the scene being edited is the one Play returns to, the scripts question
// is asked once, a persistent object finds its ID again at home and never hangs under a stranger, its
// JavaScript scripts go on. (The Tags API of JavaScript has its own file: script-tags-js-ts.test.mjs.)
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {freshGameProject,registerPlayedScene} from '../js/core/game-project.js';
import {authorizeScripts,revokeScriptTrust} from '../js/core/script-trust.js';
import {carryPersistentObjects} from '../js/core/scene-progress.js';
import {scriptWorkerMain} from '../js/core/web-script-worker.js';
import {IsolatedWebScripts,validateScriptReply,scriptSourcesToAuthorize} from '../js/core/web-script-sandbox.js';
import {webScriptCode,webScriptRecord} from '../js/core/web-script-runtime.js';

const thing=(id,name,extra={})=>({id,name,type:'object',x:id*10,y:0,w:16,h:16,...extra});

// ---- Play and the scene being edited
test('Play registers the scene being edited: never captured, it is added under the active ID',()=>{
 const project={...freshGameProject(),activeSceneId:'main'},entities=[thing(1,'Héros'),thing(2,'Caisse')];
 assert.equal(registerPlayedScene(entities,{x:4,y:5,zoom:2},project),true);
 assert.deepEqual(project.scenes.map(s=>[s.id,s.name,s.entities.length]),[['main','Scène principale',2]]);
 assert.deepEqual(project.scenes[0].camera,{x:4,y:5,zoom:2});
 // A copy: the game may change it without touching what was given.
 project.scenes[0].entities[0].name='changed';assert.equal(entities[0].name,'Héros');
});
test('Play registers the scene being edited: a stale capture is replaced, its name and the other scenes are kept',()=>{
 const project={...freshGameProject(),activeSceneId:'menu',scenes:[{id:'level',name:'Niveau',entities:[thing(1,'Héros')],camera:{x:0,y:0,zoom:1}},{id:'menu',name:'Menu',entities:[thing(1,'Ancien')],camera:{x:0,y:0,zoom:1}}]};
 const level=JSON.stringify(project.scenes[0]);
 assert.equal(registerPlayedScene([thing(1,'Héros'),thing(9,'Ajout')],null,project),true);
 assert.deepEqual(project.scenes.map(s=>s.id),['level','menu']);
 assert.deepEqual(project.scenes[1].entities.map(o=>o.name),['Héros','Ajout']);assert.equal(project.scenes[1].name,'Menu');
 assert.deepEqual(project.scenes[1].camera,{x:0,y:0,zoom:1});assert.equal(JSON.stringify(project.scenes[0]),level);
});
test('Play registers the scene being edited: an invalid scene or a full project is left as it is',()=>{
 const project={...freshGameProject(),activeSceneId:'main'};
 assert.equal(registerPlayedScene([{id:1,name:'sans taille'}],null,project),false);assert.deepEqual(project.scenes,[]);
 assert.equal(registerPlayedScene([thing(1,'a'),thing(1,'b')],null,project),false,'duplicate IDs');
 const full={...freshGameProject(),activeSceneId:'new',scenes:Array.from({length:40},(_,i)=>({id:'s'+i,name:'S'+i,entities:[],camera:{x:0,y:0,zoom:1}}))};
 assert.equal(registerPlayedScene([thing(1,'a')],null,full),false);assert.equal(full.scenes.length,40);
 assert.equal(registerPlayedScene([thing(1,'a')],null,{...freshGameProject(),activeSceneId:'__proto__'}),false);
});
test('Play calls it with the authored copy, and Stop restores the project',()=>{
 const play=readFileSync(new URL('../js/core/play-session.js',import.meta.url),'utf8');
 assert.match(play,/state\.playProjectBackup=projectBackup;[\s\S]*registerPlayedScene\(JSON\.parse\(backup\),state\.camera\)/,'registered after the project was backed up');
 assert.match(play,/if\(state\.playProjectBackup\)\{\s*const saved=JSON\.parse\(state\.playProjectBackup\)/,'Stop restores the project');
});

// ---- The scripts question
test('scripts are authorised one source at a time: another combination of the same scripts asks nothing',async()=>{
 revokeScriptTrust();const a={project:'p',id:'a',source:'export function Update(){}'},b={project:'p',id:'b',source:'export function Start(){}'},c={project:'p',id:'c',source:'export function Awake(){}'},asks=[];
 const yes=async count=>{asks.push(count);return true};
 await authorizeScripts([a,b],{ask:yes});assert.deepEqual(asks,[2]);
 for(const set of [[a],[b],[b,a],[a,a,b]])await authorizeScripts(set,{ask:()=>assert.fail('already authorised: '+set.map(s=>s.id))});
 // A source never seen is asked alone; refused, nothing is granted.
 await assert.rejects(authorizeScripts([a,c],{ask:async count=>{asks.push(count);return false}}),/non autorisés/);assert.deepEqual(asks,[2,1]);
 await assert.rejects(authorizeScripts([c],{ask:async()=>false}),/non autorisés/);
 await authorizeScripts([a,c],{ask:yes});assert.deepEqual(asks,[2,1,1]);
 // The same code under another project or another script ID is another source; so is modified code.
 for(const other of [{...a,project:'q'},{...a,id:'z'},{...a,source:a.source+'//'}])await assert.rejects(authorizeScripts([other],{ask:async()=>false}),/non autorisés/);
 revokeScriptTrust();await assert.rejects(authorizeScripts([a],{ask:async()=>false}),/non autorisés/);
});
test('the question covers the scripts of every scene of the game, once each scene is readable',()=>{
 const js=(id,source,extra={})=>({scriptId:id,name:id+'.js',language:'javascript',values:{},source,...extra});
 const here=thing(2,'Score',{webScripts:[js('count','export function Update(){}')]});
 const project={id:'jeu',scripts:[],scenes:[
  {id:'menu',entities:[structuredClone(here)]},
  {id:'level',entities:[thing(3,'Balise',{webScripts:[js('beacon','export function Start(){}'),js('off','export function Awake(){}',{enabled:false})]}),thing(4,'Éteint',{enabled:false,webScripts:[js('asleep','export function Update(){}')]}),
   thing(5,'TypeScript non compilé',{webScripts:[{scriptId:'ts',name:'a.ts',language:'typescript',source:'export function Update(){}'}]}),thing(6,'Sans script'),{id:7}]},
  null,{id:'vide'}]};
 const records=(component,p)=>webScriptCode(webScriptRecord(component,p)),entries=[{entity:here,component:here.webScripts[0],source:records(here.webScripts[0],project)}];
 const sources=scriptSourcesToAuthorize({project},entries,records);
 assert.deepEqual(sources.map(s=>s.id),['count','count','beacon'],'the scene being prepared, then the enabled scripts of every scene');
 assert.ok(sources.every(s=>s.project==='jeu'&&typeof s.source==='string'));
 // Without a project, or with a project without scenes: the scene being prepared only, as before.
 assert.deepEqual(scriptSourcesToAuthorize({},entries,records).map(s=>s.id),['count']);
 assert.deepEqual(scriptSourcesToAuthorize({project:{id:'x'}},entries,records).map(s=>[s.project,s.id]),[['x','count']]);
});

// ---- Persistent objects
const keeper=(id,extra={})=>thing(id,'Score',{persistAcrossScenes:true,...extra});
test('back in the scene that owns it, a persistent object has its own ID again, and so have its children',()=>{
 const menu=()=>[thing(1,'Héros'),keeper(2),thing(3,'Compteur',{parentId:2}),thing(4,'Décor')],level=()=>[thing(1,'Héros'),thing(2,'Caisse'),thing(3,'Balise')];
 const source=menu(),live=source[1],child=source[2];
 let scene=carryPersistentObjects(level(),source,{fromSceneId:'menu',toSceneId:'level'});
 assert.deepEqual(scene.entities.map(o=>[o.id,o.name]),[[1,'Héros'],[2,'Caisse'],[3,'Balise'],[4,'Score'],[5,'Compteur']]);assert.equal(child.parentId,4);
 scene=carryPersistentObjects(menu(),scene.entities,{fromSceneId:'level',toSceneId:'menu'});
 assert.deepEqual(scene.entities.map(o=>[o.id,o.name]),[[1,'Héros'],[4,'Décor'],[2,'Score'],[3,'Compteur']],'the IDs the menu knows them by');
 assert.equal(scene.entities[2],live,'the travelled object, not the fresh copy');assert.equal(child.parentId,2);assert.deepEqual(scene.carried,[2,3]);
 // Many round trips: the IDs do not drift.
 for(let i=0;i<4;i++){scene=carryPersistentObjects(level(),scene.entities,{fromSceneId:'menu',toSceneId:'level'});assert.deepEqual([live.id,child.id,child.parentId],[4,5,4]);scene=carryPersistentObjects(menu(),scene.entities,{fromSceneId:'level',toSceneId:'menu'});assert.deepEqual([live.id,child.id,child.parentId],[2,3,2])}
 assert.equal(new Set(scene.entities.map(o=>o.id)).size,scene.entities.length);
});
test('the ID a scene expects is never taken by another traveller',()=>{
 // « Musique » was created in the level under the ID the menu gives to « Score ».
 const menu=()=>[thing(1,'Héros'),keeper(2)],level=()=>[thing(1,'Héros'),thing(2,'Caisse'),thing(3,'Musique',{persistAcrossScenes:true})];
 let scene=carryPersistentObjects(level(),menu(),{fromSceneId:'menu',toSceneId:'level'});
 const score=scene.entities.find(o=>o.name==='Score'),music=scene.entities.find(o=>o.name==='Musique');assert.equal(score.id,4);
 // Two round trips later « Musique » may hold #2 in the level… and « Score » still gets #2 in the menu.
 score.id=7;music.id=2;scene.entities=[thing(1,'Héros'),music,score];
 scene=carryPersistentObjects(menu(),scene.entities,{fromSceneId:'level',toSceneId:'menu'});
 assert.equal(score.id,2,'the keeper has the ID of its twin');assert.notEqual(music.id,2);assert.equal(new Set(scene.entities.map(o=>o.id)).size,scene.entities.length);
 assert.deepEqual(scene.entities.map(o=>o.name).sort(),['Héros','Musique','Score']);
});
test('a parent that stays behind is let go: the traveller is not hung under the object that has its ID next',()=>{
 const menu=[thing(1,'Héros'),thing(2,'Managers'),keeper(3,{parentId:2,x:260,y:-120,localMatrix3d:[1,0,0,0,0,1,0,0,0,0,1,0,5,0,2,1]}),thing(4,'Compteur',{parentId:3})];
 const level=[thing(1,'Héros'),thing(2,'Tour'),thing(3,'Caisse')];
 const scene=carryPersistentObjects(level,menu,{fromSceneId:'menu',toSceneId:'level'}),score=scene.entities.find(o=>o.name==='Score'),child=scene.entities.find(o=>o.name==='Compteur');
 assert.equal('parentId' in score,false,'« Tour » (#2) is not its parent');assert.equal('localMatrix3d' in score,false,'the matrix relative to the old parent goes with the link');
 assert.deepEqual([score.x,score.y],[260,-120],'it stays where it is: positions are in world space');
 assert.equal(child.parentId,score.id,'its own children still follow it');assert.equal(scene.entities.some(o=>o.name==='Managers'),false);
 // Back home the keeper keeps its freedom (the link was let go); it does not come back under « Managers » by accident.
 const home=carryPersistentObjects([thing(1,'Héros'),thing(2,'Managers'),keeper(3,{parentId:2}),thing(4,'Compteur',{parentId:3})],scene.entities,{fromSceneId:'level',toSceneId:'menu'});
 assert.deepEqual(home.entities.map(o=>[o.id,o.name,o.parentId??null]),[[1,'Héros',null],[2,'Managers',null],[3,'Score',null],[4,'Compteur',3]]);
});

// ---- JavaScript in the worker: the real worker code, fed with the real snapshot, its commands applied by the real API.
async function workerGame(ctx,scripts,{prepare={}}={}){
 const saved={self:globalThis.self,postMessage:globalThis.postMessage,addEventListener:globalThis.addEventListener,Blob:globalThis.Blob,create:URL.createObjectURL,revoke:URL.revokeObjectURL};
 const replies=[];let handler=null;
 globalThis.self=globalThis;globalThis.postMessage=message=>replies.push(message);globalThis.addEventListener=(type,listener)=>{if(type==='message')handler=listener};
 globalThis.Blob=class extends saved.Blob{constructor(parts,options){super(parts,options);this.source=parts.join('')}};
 URL.createObjectURL=blob=>'data:text/javascript,'+encodeURIComponent(blob.source);URL.revokeObjectURL=()=>{};
 const restore=()=>{globalThis.self=saved.self;globalThis.postMessage=saved.postMessage;globalThis.addEventListener=saved.addEventListener;globalThis.Blob=saved.Blob;URL.createObjectURL=saved.create;URL.revokeObjectURL=saved.revoke};
 scriptWorkerMain();assert.deepEqual(replies.shift(),{ready:true});
 const sandbox=new IsolatedWebScripts();sandbox.ctx=ctx;
 sandbox.entries=scripts.map(([entity,source])=>{const component=entity.webScripts?.[0]||{scriptId:'s'+entity.id,language:'javascript',source,enabled:true,values:{}};entity.webScripts=[component];return {entity,component,entityIndex:ctx.entities.indexOf(entity),source}});
 let id=0;
 const send=async(type,payload)=>{await handler({data:{id:++id,type,payload}});const reply=replies.shift();assert.equal(reply.ok,true,reply.error);return reply};
 const payload=sandbox.snapshot();payload.scripts=sandbox.entries.map((e,index)=>({index,entityIndex:e.entityIndex,source:e.source,enabled:true,values:{},fields:e.component.runtime?.fields||{},started:e.component.runtime?.started===true,awakened:e.component.runtime?.awakened===true,active:prepare.active===true}));
 if(prepare.elapsed!==undefined)payload.elapsed=prepare.elapsed;
 sandbox.apply(await send('prepare',payload));
 return {sandbox,restore,async frame(dt=.05){const reply=await send('update',sandbox.snapshot(dt));validateScriptReply(reply,sandbox.entries);sandbox.dt=dt;sandbox.apply(reply);return reply},errors:()=>sandbox.entries.map(e=>e.component.runtime?.error||'')};
}
const game=entities=>({mode:'2d',playing:true,entities,globals:{},keys:new Set(),pressedKeys:new Set(),signal(){},log(){}});

test('the worker may say whether a script is running; anything else than true or false is refused',()=>{
 const entries=[{entity:thing(1,'a'),component:{}}],state={index:0,fields:{},started:true,awakened:true,active:true,error:''};
 validateScriptReply({commands:[],states:[state]},entries);validateScriptReply({commands:[],states:[{...state,active:false}]},entries);
 assert.throws(()=>validateScriptReply({commands:[],states:[{...state,active:'yes'}]},entries),/État du sandbox invalide/);
 validateScriptReply({commands:[],states:[{index:0,fields:{},started:true,awakened:true,error:''}]},entries);// a reply without « active » stays valid
});

const lifeSource=`export const fields={awake:0,enables:0,disables:0,starts:0,ticks:0};
export function Awake(ctx){ctx.fields.awake++} export function OnEnable(ctx){ctx.fields.enables++} export function OnDisable(ctx){ctx.fields.disables++}
export function Start(ctx){ctx.fields.starts++} export function Update(ctx){ctx.fields.ticks++;ctx.fields.time=ctx.Time.time;ctx.fields.name=ctx.gameObject.name;ctx.fields.x=ctx.entity.x}`;
test('a script already running is not enabled a second time when the scripts are prepared again, and its clock goes on',async()=>{
 const owner=thing(1,'Gardien'),first=await workerGame(game([owner]),[[owner,lifeSource]]);
 try{await first.frame(.5);await first.frame(.5)}finally{first.restore()}
 const before=structuredClone(owner.webScripts[0].runtime.fields);assert.deepEqual([before.awake,before.enables,before.starts,before.ticks,before.time],[1,1,1,2,1]);
 assert.equal(first.sandbox.entries[0].active,true,'the game knows the script is running');
 // The scene changed: the object travelled with its component, the scripts are prepared again in a new worker.
 const again=await workerGame(game([thing(7,'Autre'),owner]),[[owner,lifeSource]],{prepare:{active:true,elapsed:1}});
 try{
  await again.frame(.25);const f=owner.webScripts[0].runtime.fields;
  assert.deepEqual([f.awake,f.enables,f.disables,f.starts,f.ticks],[1,1,0,1,3],'no second Awake, OnEnable or Start; the counter goes on');assert.equal(f.time,1.25,'Time.time goes on');
  // Switched off then on in the new scene: the usual OnDisable and OnEnable.
  owner.enabled=false;await again.frame(.25);owner.enabled=true;await again.frame(.25);
  assert.deepEqual([owner.webScripts[0].runtime.fields.disables,owner.webScripts[0].runtime.fields.enables],[1,2]);
 }finally{again.restore()}
 // An object loaded from a save is a new object: it is enabled, as before.
 const loaded=structuredClone(owner);loaded.webScripts[0].runtime.fields={...before};const resumed=await workerGame(game([loaded]),[[loaded,lifeSource]]);
 try{await resumed.frame(.25);const f=loaded.webScripts[0].runtime.fields;assert.deepEqual([f.awake,f.enables,f.starts,f.ticks,f.time],[1,2,1,3,.25])}finally{resumed.restore()}
});
test('a script follows its object when the object changes ID or place in the scene',async()=>{
 const owner=thing(4,'Gardien'),decor=thing(6,'Décor'),ctx=game([thing(1,'Héros'),owner]),run=await workerGame(ctx,[[owner,lifeSource]]);
 try{
  await run.frame();assert.equal(owner.webScripts[0].runtime.fields.name,'Gardien');
  // Back in its own scene the object takes ID 2; ID 4 now belongs to another object, placed before it.
  owner.id=2;owner.x=777;decor.id=4;ctx.entities.splice(0,ctx.entities.length,thing(1,'Héros'),decor,thing(9,'Autre'),owner);
  await run.frame();const f=owner.webScripts[0].runtime.fields;
  assert.deepEqual([f.name,f.x,f.ticks,f.disables],['Gardien',777,2,0],'still on its object, not on the one that took its ID, and not disposed');
  // Gone from the scene: disposed, as before.
  ctx.entities.splice(ctx.entities.indexOf(owner),1);await run.frame();assert.equal(run.sandbox.entries[0].active,false);
 }finally{run.restore()}
});

// ---- The editor follows the game
test('when the game changes scene, the editor shows the new scene and drops a selection made in the old one',()=>{
 const read=file=>readFileSync(new URL('../js/'+file,import.meta.url),'utf8');
 assert.match(read('core/play-2d.js'),/onSceneChange\(change\)\{[^}]*state\.selected=\(change\.kind==='restore'\|\|change\.kind==='additive'\)\?state\.selected\.filter\(id=>state\.entities\.some\(o=>o\.id===id\)\):\[\];notify\(\)\}/);
 assert.match(read('core/viewport-3d-game-flow.js'),/onSceneChange\(change\)\{[^}]*state\.selected=\(change\?\.kind==='restore'\|\|change\?\.kind==='additive'\)\?state\.selected\.filter\(id=>state\.entities\.some\(o=>o\.id===id\)\):\[\];notify\(\)\}/);
 assert.match(read('ui/hierarchy-view.js'),/scene\.id===\(state\.playing\?gameSession\.currentSceneId:gameProject\.activeSceneId\)/);
});
