import test from 'node:test';
import assert from 'node:assert/strict';
import {gameProject} from '../js/core/game-project.js';
import {gameSession,resetGameSession,captureGameSave,queueCheckpointRestore,applySessionChange,setGamePhase} from '../js/core/game-session.js';
const context=()=>({entities:[{id:10,type:'player',x:12,y:8,w:24,h:64,stats:{health:40},inventory:{items:[{id:'key',count:2}]},unknownLegacyComponent:{keep:42}}],globals:{score:7},fired:new Set(['once'])});
test('checkpoint restores position, health, items, globals and legacy data from loss',()=>{
 resetGameSession();const ctx=context();gameSession.checkpoint=captureGameSave(ctx);const before=structuredClone(gameSession.checkpoint);ctx.entities[0].x=200;ctx.entities[0].stats.health=0;ctx.entities[0].inventory.items=[];ctx.globals.score=0;setGamePhase('lost');
 queueCheckpointRestore();assert.notEqual(gameSession.pending.data,gameSession.checkpoint);applySessionChange(ctx);assert.equal(ctx.entities[0].x,12);assert.equal(ctx.entities[0].stats.health,40);assert.equal(ctx.entities[0].inventory.items[0].count,2);assert.equal(ctx.globals.score,7);assert.equal(gameSession.phase,'playing');assert.deepEqual(gameSession.checkpoint,before);
});
test('missing, corrupt, nested or foreign checkpoints leave current state and pending change intact',()=>{
 for(const invalid of [null,{}, {format:'unknown'}, {projectId:gameProject.id,checkpoint:{}}]){resetGameSession();setGamePhase('paused');gameSession.checkpoint=invalid;gameSession.pending={kind:'keep'};const before=structuredClone(gameSession);assert.throws(()=>queueCheckpointRestore());assert.deepEqual(gameSession,before)}
 resetGameSession();const ctx=context(),save=captureGameSave(ctx);for(const extra of [{projectId:'other'},{checkpoint:save}]){gameSession.checkpoint={...save,...extra};const before=structuredClone(gameSession);assert.throws(()=>queueCheckpointRestore());assert.deepEqual(gameSession,before)}
});
