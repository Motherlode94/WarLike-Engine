import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {WarScriptRuntime} from '../js/core/war-script-runtime.js';
const source=name=>readFileSync(new URL('../examples/gameplay/2d/'+name+'.wls',import.meta.url),'utf8');
test('GP.13 actual WarScript runtime: collectible, locked exit, unlocked exit, destroyed collectible',()=>{
 const mission={id:1,name:'Mission',type:'object',x:0,y:0,w:16,h:16,warScripts:[{scriptId:'mission',name:'PlatformerMission.wls',enabled:true,unityAxes:true,values:{requiredCollectibles:1}}]};
 const hero={id:2,name:'Hero',type:'object',x:0,y:0,w:32,h:32,boxCollider2d:{enabled:true},warScripts:[{scriptId:'picker',name:'PlatformerCollectibles.wls',enabled:true,unityAxes:true,values:{missionObject:1}}]};
 const coin={id:3,name:'Coin',tags:['Coin'],x:40,y:0,w:16,h:16,boxCollider2d:{enabled:true,isTrigger:true}};
 const exit={id:4,name:'Finish',tags:['Finish'],x:80,y:0,w:16,h:16,boxCollider2d:{enabled:true,isTrigger:true}};
 const entities=[mission,hero,coin,exit],runtime=new WarScriptRuntime();
 const ctx={mode:'2d',entities,project:{id:'gp13',scripts:[{id:'mission',name:'PlatformerMission.wls',language:'warscript',source:source('PlatformerMission')},{id:'picker',name:'PlatformerCollectibles.wls',language:'warscript',source:source('PlatformerCollectibles')}]},globals:{},keys:new Set(),pressedKeys:new Set(),previousKeys:new Set(),time:{scale:1,frame:0,targetFrameRate:-1},log:()=>{}};
 runtime.update(.02,ctx);runtime.late();
 // The runtime publishes a new fields snapshot after each cross-script call.
 const fields=()=>mission.warScripts[0].runtime.fields;
 assert.deepEqual(runtime.errors,[]);
 const enter=other=>{
  runtime.contact({kind:'trigger',stage:'enter',ownerId:2,otherId:other.id,otherName:other.name,dimension:'2d'});
  assert.deepEqual(runtime.errors,[],'trigger '+other.name+' must execute without script errors');
 };
 enter(exit);assert.equal(fields().completed,false);
 enter(coin);assert.equal(fields().collected,1);assert.equal(coin._sequenceDestroyed,true);
 enter(exit);assert.equal(fields().completed,true);assert.deepEqual(runtime.errors,[]);
});
