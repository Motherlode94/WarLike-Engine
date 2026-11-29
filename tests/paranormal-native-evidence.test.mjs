import test from 'node:test';
import assert from 'node:assert/strict';
import {tickParanormalActors,paranormalActorState,resetParanormalActors} from '../js/core/runtime-session.js';
test('EMF evidence collected once and objective completed',()=>{resetParanormalActors();const o={id:1,x:0,y:0,paranormalDetector:{enabled:true,active:true,battery:100,range:100,drain:1},paranormalEvidence:{enabled:true,requiredKinds:'emf'}},s={id:2,x:10,y:0,paranormalSpirit:{enabled:true}};tickParanormalActors([o,s],.1);tickParanormalActors([o,s],.1);assert.equal(paranormalActorState(o).evidence.progress.complete,true);assert.equal(paranormalActorState(o).evidence.journal.length,1);resetParanormalActors();});
