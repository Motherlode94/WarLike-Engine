import test from 'node:test';
import assert from 'node:assert/strict';
import {gameProject,freshGameProject} from '../js/core/game-project.js';
import {queueScene,applySessionChange,gameSession,resetGameSession} from '../js/core/game-session.js';
const player=(id,x=0)=>({id,type:'player',playable3d:true,x,y:0,w:24,h:64,elevation3d:3,stats:{health:40,maxHealth:100},inventory:{items:[{id:'key',count:2}]},unknown:{keep:true}});
const setup=()=>{
 const source=[player(1)],destination=[player(2),{id:40,type:'object',assetId:'spawn-pad',x:300,y:200,w:24,h:8,elevation3d:2,rotation:90}];
 Object.assign(gameProject,freshGameProject(),{activeSceneId:'a',scenes:[{id:'a',entities:source,camera:{x:0,y:0,zoom:1}},{id:'b',entities:destination,camera:{x:0,y:0,zoom:1}}]});resetGameSession();return {source,destination,ctx:{entities:structuredClone(source),globals:{},fired:new Set()}};
};
for(const preserveProgress of [false,true])test('scene entry uses native marker position/height/yaw; preserve='+preserveProgress,()=>{
 const s=setup(),before=structuredClone(s.destination);queueScene('b',{preserveProgress,spawnId:40});applySessionChange(s.ctx);const p=s.ctx.entities.find(o=>o.type==='player');assert.deepEqual([p.x,p.y,p.elevation3d,p.rotation],[300,200,2,90]);assert.equal(p.stats.health,40);assert.equal(p.inventory.items[0].count,2);assert.deepEqual(s.destination,before);assert.equal(gameSession.currentSceneId,'b');
});
test('missing, disabled or destroyed marker refuses transition without changing scene or party',()=>{
 for(const flag of ['missing','enabled','sequenceEnabled','elementEnabled','_sequenceDestroyed']){
  const s=setup();if(flag==='missing')s.destination.pop();else s.destination[1][flag]=flag==='_sequenceDestroyed'?true:false;
  const before=structuredClone(s.ctx.entities);queueScene('b',{preserveProgress:true,spawnId:40});assert.throws(()=>applySessionChange(s.ctx),/absent ou désactivé/);assert.deepEqual(s.ctx.entities,before);assert.equal(gameSession.currentSceneId,'a');assert.deepEqual(gameSession.sceneProgress,{});
 }
});
test('legacy scene transition keeps authored destination elevation and explicit coordinates work without party transfer',()=>{
 const s=setup();queueScene('b',{preserveProgress:true});applySessionChange(s.ctx);assert.equal(s.ctx.entities[0].elevation3d,3);
 const next=setup();queueScene('b',{entryX:90,entryY:80,entryElevation:5});applySessionChange(next.ctx);assert.deepEqual([next.ctx.entities[0].x,next.ctx.entities[0].y,next.ctx.entities[0].elevation3d],[90,80,5]);
});
test('invalid marker ID is rejected before queuing a transition',()=>{setup();for(const spawnId of [-1,NaN,.5,'40'])assert.throws(()=>queueScene('b',{spawnId}),/ID du point/);assert.equal(gameSession.pending,null);});
