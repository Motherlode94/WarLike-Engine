import test from 'node:test';
import assert from 'node:assert/strict';
import {gameUiBinding} from '../js/core/ui-game-overlay.js';
import {gameSession,resetGameSession,setObjective,advanceObjective,startTimer,tickGameSession,setGamePhase} from '../js/core/game-session.js';
import {sequenceRuntime} from '../js/core/logic-sequences.js';
test('HUD follows objectives, timer and variables without editing authored fields',()=>{
 resetGameSession();setObjective('keys','Clés',3);advanceObjective('keys',2);const e={dataBinding:'objective',dataKey:'keys',text:'Clés {value}'},before=structuredClone(e);assert.deepEqual(gameUiBinding(e,[]),{value:2,max:3,text:'2 / 3'});assert.deepEqual(e,before);
 startTimer('clock',65);assert.equal(gameUiBinding({dataBinding:'timer',dataKey:'clock',dataMax:65},[]).text,'1:05');tickGameSession(.1);setGamePhase('paused');const time=gameSession.timers.clock.remaining;tickGameSession(.1);assert.equal(gameSession.timers.clock.remaining,time);
 sequenceRuntime.globals.score=12;assert.deepEqual(gameUiBinding({dataBinding:'variable',dataKey:'score',dataMax:10},[]),{value:10,max:10,text:'12'});
});
test('missing and hostile bindings render an explicit empty value without property traversal',()=>{
 for(const key of ['__proto__','constructor','a.b','missing'])assert.equal(gameUiBinding({dataBinding:'variable',dataKey:key},[]).text,'—');
 sequenceRuntime.globals.object={value:3};sequenceRuntime.globals.nan=NaN;for(const dataKey of ['object','nan'])assert.equal(gameUiBinding({dataBinding:'variable',dataKey},[]).text,'—');
 sequenceRuntime.globals.literal='<img onerror=alert(1)>';assert.equal(gameUiBinding({dataBinding:'variable',dataKey:'literal'},[]).text,'<img onerror=alert(1)>');
});
