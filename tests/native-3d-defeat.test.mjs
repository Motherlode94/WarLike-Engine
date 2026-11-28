import test from 'node:test';
import assert from 'node:assert/strict';
import {update3dGameFlow} from '../js/core/viewport-3d.js';
import {state} from '../js/core/state.js';
import {gameSession,resetGameSession,setGamePhase,captureGameSave,requestGameStep} from '../js/core/game-session.js';
import {resetSequences,emitSequenceSignal,sequenceRuntime} from '../js/core/logic-sequences.js';
import {battlefieldMatch} from '../js/core/battlefield-runtime.js';
import {lanState} from '../js/core/lan-state.js';
import {blueprintDebugger} from '../js/core/blueprint-debugger.js';
import {annotationState} from '../js/core/annotations.js';
const player=extra=>({id:10,type:'player',playable3d:true,x:0,y:0,w:24,h:64,stats:{health:0,maxHealth:100},unknownLegacyComponent:{keep:42},...extra});
const ctx=entities=>({mode:'3d',playing:true,entities,keys:new Set(),pressedKeys:new Set()});
const seq=(event,instructions,extra={})=>({enabled:true,event,instructions,...extra});
function reset(){resetSequences();resetGameSession();battlefieldMatch.active=false;Object.assign(lanState,{connected:false,role:null});annotationState.open=false;state.keys.clear();state.keyPresses.clear();}
test.afterEach(reset);
test('a dead controlled actor opens the default defeat once and clears live input without editing its data',()=>{
 reset();const p=player(),before=structuredClone(p),c=ctx([p]);state.keys.add('w');state.keyPresses.add('k');
 assert.equal(update3dGameFlow(.1,c),true);assert.equal(gameSession.phase,'lost');assert.match(gameSession.notice,/checkpoint/);assert.equal(state.keys.size,0);assert.equal(state.keyPresses.size,0);assert.deepEqual(p,before);
 const revision=gameSession.revision;assert.equal(update3dGameFlow(.1,c),false);assert.equal(gameSession.revision,revision);
});
test('legacy hp works, while healthy, disabled, destroyed and absent actors do not lose',()=>{
 for(const p of [player({stats:{health:10}}),player({enabled:false}),player({_sequenceDestroyed:true}),{id:2,type:'object',hp:0,x:0,y:0,w:1,h:1}]){reset();assert.equal(update3dGameFlow(.1,ctx([p])),false);assert.equal(gameSession.phase,'playing')}
 reset();assert.equal(update3dGameFlow(.1,ctx([])),false);const p=player({stats:undefined,hp:0});assert.equal(update3dGameFlow(.1,ctx([p])),true);assert.equal(p.stats,undefined);
});
test('editor mode, guests and independently managed matches keep their own outcomes',()=>{
 reset();const p=player();assert.equal(update3dGameFlow(.1,{...ctx([p]),playing:false}),false);
 Object.assign(lanState,{connected:true,role:'guest'});assert.equal(update3dGameFlow(.1,ctx([p])),false);assert.equal(gameSession.phase,'playing');
 reset();battlefieldMatch.active=true;assert.equal(update3dGameFlow(.1,ctx([p])),false);assert.equal(gameSession.phase,'playing');
 reset();assert.equal(update3dGameFlow(.1,ctx([p,{id:2,company:{enabled:true}}])),false);assert.equal(gameSession.phase,'playing');
});
test('pause, debugger, annotation and explicit win/loss messages are preserved',()=>{
 for(const phase of ['paused','won','lost']){reset();setGamePhase(phase,'Issue choisie');assert.equal(update3dGameFlow(.1,ctx([player()])),false);assert.equal(gameSession.phase,phase);assert.equal(gameSession.notice,'Issue choisie')}
 reset();blueprintDebugger.paused=true;assert.equal(update3dGameFlow(.1,ctx([player()])),false);assert.equal(gameSession.phase,'playing');
 reset();annotationState.open=true;assert.equal(update3dGameFlow(.1,ctx([player()])),false);assert.equal(gameSession.phase,'playing');
});
test('death hooks can heal even when lethal damage happens after their event has been inspected',()=>{
 reset();const p=player({stats:{health:40,maxHealth:100},sequences:[seq('death',[{type:'setHealth',value:25},{type:'addVariable',key:'revived',value:1}]),seq('signal',[{type:'setHealth',value:0}],{signal:'kill'})]}),c=ctx([p]);
 update3dGameFlow(.1,c);emitSequenceSignal('kill');assert.equal(update3dGameFlow(.1,c),false);assert.equal(p.stats.health,0);assert.equal(gameSession.phase,'playing');
 assert.equal(update3dGameFlow(.1,c),false);assert.equal(p.stats.health,25);assert.equal(sequenceRuntime.globals.revived,1);assert.equal(gameSession.phase,'playing');
});
test('death hooks can win or queue a checkpoint without being overwritten by the default defeat',()=>{
 reset();let p=player({stats:{health:40,maxHealth:100},sequence:seq('death',[{type:'winGame',value:'Sacrifice accompli'}])}),c=ctx([p]);update3dGameFlow(.1,c);p.stats.health=0;
 assert.equal(update3dGameFlow(.1,c),false);assert.equal(gameSession.phase,'won');assert.equal(gameSession.notice,'Sacrifice accompli');
 reset();p=player({stats:{health:40,maxHealth:100},sequence:seq('death',[{type:'restoreCheckpoint'}])});c=ctx([p]);update3dGameFlow(.1,c);gameSession.checkpoint=captureGameSave({entities:c.entities,globals:{score:7},fired:[]});p.stats.health=0;
 assert.equal(update3dGameFlow(.1,c),false);assert.equal(gameSession.pending.kind,'restore');assert.equal(gameSession.phase,'playing');
 assert.equal(update3dGameFlow(.1,c),false);assert.notEqual(c.entities[0],p);assert.equal(c.entities[0].stats.health,40);assert.equal(sequenceRuntime.globals.score,7);
});
test('a death Blueprint can finish its wait before healing or selecting a custom outcome',()=>{
 for(const ending of [[{type:'setHealth',value:30}], [{type:'loseGame',value:'Fin personnalisée'}]]){
  reset();const p=player({stats:{health:40,maxHealth:100},sequence:seq('death',[{type:'wait',value:.2},...ending])}),c=ctx([p]);update3dGameFlow(.1,c);p.stats.health=0;
  assert.equal(update3dGameFlow(.1,c),false);assert.equal(gameSession.phase,'playing');
  update3dGameFlow(.1,c);update3dGameFlow(.1,c);
  if(ending[0].type==='setHealth'){assert.equal(p.stats.health,30);assert.equal(gameSession.phase,'playing')}else {assert.equal(gameSession.phase,'lost');assert.equal(gameSession.notice,'Fin personnalisée')}
 }
});

test('one paused editor Step does not replace the selected pause with a defeat',()=>{
 reset();setGamePhase('paused','Inspection de la scène');assert.equal(requestGameStep(),true);
 assert.equal(update3dGameFlow(.1,ctx([player()])),false);assert.equal(gameSession.phase,'paused');assert.equal(gameSession.notice,'Inspection de la scène');
});
