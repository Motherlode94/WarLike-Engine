import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gameProject,freshGameProject} from '../js/core/game-project.js';
import {queueScene,applySessionChange,gameSession,resetGameSession} from '../js/core/game-session.js';
import {isPersistentObject,persistentTravellers,carryPersistentObjects} from '../js/core/scene-progress.js';
import {newSequence,resetSequences,updateSequences,sequenceRuntime} from '../js/core/logic-sequences.js';

const player=id=>({id,name:'Héros',type:'player',playable3d:true,x:0,y:0,w:24,h:64});
const thing=(id,name,extra={})=>({id,name,type:'object',x:id,y:0,w:16,h:16,...extra});
const keeper=(id,extra={})=>thing(id,'Score',{persistAcrossScenes:true,score:0,...extra});
// Scene « menu » owns the score keeper (#5) and its child (#6); scene « level » does not know it.
function project({level=[player(1),thing(5,'Caisse')]}={}){
 const menu=[player(1),keeper(5),thing(6,'Compteur',{parentId:5}),thing(7,'Décor')];
 Object.assign(gameProject,freshGameProject(),{activeSceneId:'menu',scenes:[{id:'menu',entities:menu,camera:{x:0,y:0,zoom:1}},{id:'level',entities:level,camera:{x:0,y:0,zoom:1}}]});
 resetGameSession();
 return {ctx:{entities:structuredClone(menu),globals:{},fired:new Set()}};
}
const go=(ctx,id,options)=>{queueScene(id,options);return applySessionChange(ctx)};
const names=ctx=>ctx.entities.map(o=>o.name);

test('scenes without a persistent object change exactly as before',()=>{
 const {ctx}=project();for(const o of ctx.entities)delete o.persistAcrossScenes;
 const change=go(ctx,'level');
 assert.deepEqual(names(ctx),['Héros','Caisse']);
 assert.deepEqual(change.persistent,[]);
 assert.equal(ctx.entities.some(o=>'_persistOrigin' in o),false);
});

test('a persistent object and its children move, live, into the next scene',()=>{
 const {ctx}=project(),live=ctx.entities.find(o=>o.name==='Score'),child=ctx.entities.find(o=>o.name==='Compteur');
 live.score=120;
 const change=go(ctx,'level');
 assert.deepEqual(names(ctx),['Héros','Caisse','Score','Compteur']);
 const moved=ctx.entities.find(o=>o.name==='Score');
 assert.equal(moved,live,'the same object, not a copy: its scripts keep running');
 assert.equal(moved.score,120);
 // #5 is taken by « Caisse » in the level: the keeper gets a free ID and its child follows it.
 assert.notEqual(moved.id,5);assert.equal(new Set(ctx.entities.map(o=>o.id)).size,ctx.entities.length);
 assert.equal(child.parentId,moved.id);
 assert.deepEqual(change.persistent,[moved.id,child.id]);
 assert.equal(ctx.entities.some(o=>o.name==='Décor'),false,'ordinary objects stay in their scene');
});

test('going back to the scene that created it does not duplicate the object',()=>{
 const {ctx}=project(),live=ctx.entities.find(o=>o.name==='Score');
 go(ctx,'level');live.score=300;
 go(ctx,'menu');
 assert.deepEqual(names(ctx).sort(),['Compteur','Décor','Héros','Score']);
 assert.equal(ctx.entities.find(o=>o.name==='Score'),live);
 assert.equal(live.score,300,'the travelled object replaces the fresh copy of the scene');
 // Round trips and a restart of the same scene keep one single keeper.
 for(const id of ['level','level','menu','menu','level'])go(ctx,id);
 assert.equal(ctx.entities.filter(o=>o.name==='Score').length,1);
 assert.equal(ctx.entities.filter(o=>o.name==='Compteur').length,1);
 assert.equal(live.score,300);
 assert.equal(new Set(ctx.entities.map(o=>o.id)).size,ctx.entities.length);
});

test('with « keep progress », the scene left behind does not remember the traveller',()=>{
 const {ctx}=project(),live=ctx.entities.find(o=>o.name==='Score');
 go(ctx,'level',{preserveProgress:true});live.score=50;
 assert.equal(gameSession.sceneProgress.menu.entities.some(o=>o.name==='Score'||o.name==='Compteur'),false);
 assert.ok(gameSession.sceneProgress.menu.entities.some(o=>o.name==='Décor'));
 go(ctx,'menu',{preserveProgress:true});
 assert.equal(ctx.entities.filter(o=>o.name==='Score').length,1);
 assert.equal(ctx.entities.find(o=>o.name==='Score').score,50);
 assert.equal(gameSession.sceneProgress.level.entities.some(o=>o.name==='Score'),false);
});

test('a second scene may add its own persistent object; both then travel together',()=>{
 const {ctx}=project({level:[player(1),thing(9,'Musique',{persistAcrossScenes:true})]});
 go(ctx,'level');
 assert.deepEqual(names(ctx).sort(),['Compteur','Héros','Musique','Score']);
 go(ctx,'menu');
 assert.deepEqual(names(ctx).sort(),['Compteur','Décor','Héros','Musique','Score']);
 go(ctx,'level');
 assert.equal(ctx.entities.filter(o=>o.name==='Musique').length,1);
});

test('which objects travel: the flag, its descendants, and nothing destroyed or remote',()=>{
 const list=[keeper(1),thing(2,'Enfant',{parentId:1}),thing(3,'Petit-enfant',{parentId:2}),thing(4,'Libre'),keeper(5,{_sequenceDestroyed:true}),keeper(6,{_netRemote:true}),thing(7,'Boucle A',{parentId:8}),thing(8,'Boucle B',{parentId:7})];
 assert.deepEqual(persistentTravellers(list).map(o=>o.id),[1,2,3]);
 assert.equal(isPersistentObject({persistAcrossScenes:'true'}),false,'only the boolean true counts');
 assert.equal(isPersistentObject(null),false);
 assert.deepEqual(persistentTravellers(null),[]);
 const destination=[thing(1,'A')],result=carryPersistentObjects(destination,[thing(2,'B')],{fromSceneId:'a',toSceneId:'b'});
 assert.equal(result.entities,destination,'nothing to carry: the list is returned untouched');
 const crowd=Array.from({length:9999},(_,i)=>thing(i+1,'x'));
 assert.throws(()=>carryPersistentObjects(crowd,[keeper(1),thing(2,'c',{parentId:1})],{fromSceneId:'a',toSceneId:'b'}),/10000/);
});

test('the « start » Blueprint of a persistent object runs once, not again in each scene',()=>{
 resetSequences();
 const start=key=>({...newSequence(),event:'start',instructions:[{type:'addVariable',key,value:1}]});
 const menu=[player(1),{...keeper(5),sequence:start('keeperStarts')},{...thing(7,'Décor'),sequence:start('decorStarts')}];
 const level=[player(1),{...thing(9,'Porte'),sequence:start('doorStarts')}];
 Object.assign(gameProject,freshGameProject(),{activeSceneId:'menu',scenes:[{id:'menu',entities:menu,camera:{x:0,y:0,zoom:1}},{id:'level',entities:level,camera:{x:0,y:0,zoom:1}}]});
 resetGameSession();
 const entities=structuredClone(menu),tick=()=>updateSequences(.016,{playing:true,entities,player:entities[0],keys:new Set()});
 tick();tick();
 assert.equal(sequenceRuntime.globals.keeperStarts,1);assert.equal(sequenceRuntime.globals.decorStarts,1);
 queueScene('level');tick();tick();tick();
 assert.ok(entities.some(o=>o.name==='Score'),'the keeper is in the level');
 assert.equal(sequenceRuntime.globals.doorStarts,1,'objects of the new scene start normally');
 assert.equal(sequenceRuntime.globals.keeperStarts,1,'the persistent object does not start a second time');
});

test('the Inspector has the Persistant checkbox and stores nothing when it is off',()=>{
 const inspector=readFileSync(new URL('../js/ui/inspector.js',import.meta.url),'utf8');
 assert.match(inspector,/persistToggle\.checked=o\.persistAcrossScenes===true/);
 assert.match(inspector,/if\(persistToggle\.checked\)o\.persistAcrossScenes=true;else delete o\.persistAcrossScenes/);
 assert.match(inspector,/identity\.append\(icon,activeToggle,name\)/);
 assert.match(inspector,/labels\.append\(renderField,sceneField,staticField,persistField\)/);
 assert.doesNotMatch(readFileSync(new URL('../js/core/scene-progress.js',import.meta.url),'utf8'),/localStorage|from '\.\.\/ui\//);
});
