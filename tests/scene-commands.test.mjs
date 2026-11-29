// Scene writes go through commands; direct assignment keeps working through them.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync,statSync} from 'node:fs';
import {join} from 'node:path';
import {state,replaceEntities,keepEntities,sceneWrites} from '../js/core/state.js';
import * as commands from '../js/core/scene-commands.js';

const reset=()=>replaceEntities([],'test');

test('replaceEntities replaces the list, counts the write and remembers who asked',()=>{
 reset();const before=sceneWrites().revision,list=[{id:1,name:'A'},{id:2,name:'B'}];
 assert.equal(replaceEntities(list,'import'),list);assert.equal(state.entities,list,'same array, no copy');
 assert.deepEqual(sceneWrites(),{revision:before+1,lastReason:'import',objects:2});
});

test('an invalid list is refused and the scene is left as it was',()=>{
 reset();const good=[{id:1}];replaceEntities(good,'good');const revision=sceneWrites().revision;
 for(const bad of [null,undefined,{entities:[]},'[]',42])assert.throws(()=>replaceEntities(bad,'load'),/Scène invalide \(load\)/);
 for(const bad of [[{id:1},null],[[1]],['x'],[undefined]])assert.throws(()=>replaceEntities(bad,'load'),/entrée \d+ n’est pas un objet/);
 assert.throws(()=>{state.entities=null},TypeError,'direct assignment is validated too');
 assert.equal(state.entities,good);assert.equal(sceneWrites().revision,revision);
});

test('direct assignment still works (scripts, plugins, older code) and goes through the command',()=>{
 reset();const revision=sceneWrites().revision,list=[{id:7}];
 state.entities=list;assert.equal(state.entities,list);assert.deepEqual(sceneWrites(),{revision:revision+1,lastReason:'assignment',objects:1});
 Object.assign(state,{entities:[{id:8}]});assert.equal(state.entities[0].id,8);
 // The list itself is still a plain array: in-place edits behave as before.
 state.entities.push({id:9});state.entities[0].name='edited';assert.deepEqual(state.entities.map(e=>e.id),[8,9]);
});

test('state keeps its shape for spread, JSON and cloning',()=>{
 reset();state.entities=[{id:1,name:'A'}];
 assert.ok(Object.keys(state).includes('entities'));assert.deepEqual({...state}.entities,[{id:1,name:'A'}]);
 assert.deepEqual(JSON.parse(JSON.stringify({entities:state.entities,nextId:state.nextId})).entities,[{id:1,name:'A'}]);
 assert.deepEqual(structuredClone({entities:state.entities}).entities,[{id:1,name:'A'}]);
});

test('keepEntities removes by predicate and reports the count',()=>{
 reset();replaceEntities([{id:1},{id:2,dead:true},{id:3,dead:true}],'setup');const list=state.entities,revision=sceneWrites().revision;
 assert.equal(keepEntities(()=>true,'noop'),0);assert.equal(state.entities,list,'nothing removed: same list');assert.equal(sceneWrites().revision,revision,'and no write counted');
 assert.equal(keepEntities(o=>!o.dead,'cleanup'),2);assert.deepEqual(state.entities.map(e=>e.id),[1]);assert.equal(sceneWrites().lastReason,'cleanup');
});

test('scene-commands.js is the public name of the same functions',()=>{
 assert.equal(commands.replaceEntities,replaceEntities);assert.equal(commands.keepEntities,keepEntities);assert.equal(commands.sceneWrites,sceneWrites);
});

test('no engine or editor file assigns state.entities directly any more',()=>{
 const files=[],walk=dir=>{for(const name of readdirSync(dir)){const path=join(dir,name);if(statSync(path).isDirectory())walk(path);else if(path.endsWith('.js'))files.push(path)}};
 walk(new URL('../js',import.meta.url).pathname);
 const offenders=[];
 for(const file of files){if(file.endsWith(join('core','state.js')))continue;const source=readFileSync(file,'utf8').replace(/\/\/[^\n]*/g,'');if(/state\.entities\s*=(?!=)/.test(source))offenders.push(file.split('/js/')[1])}
 assert.deepEqual(offenders,[]);assert.ok(files.length>300);
});
