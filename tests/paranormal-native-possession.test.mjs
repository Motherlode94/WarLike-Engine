import test from 'node:test';
import assert from 'node:assert/strict';
import {tickParanormalActors,paranormalActorState,resetParanormalActors} from '../js/core/runtime-session.js';
test('PH.14 opt-in runtime contract',()=>{resetParanormalActors();const o={id:1,x:0,y:0,paranormalPossession:{enabled:true,range:160}},s={id:2,x:0,y:0,paranormalSpirit:{enabled:true}};for(let i=0;i<30;i++)tickParanormalActors([o,s],.1);assert.equal(paranormalActorState(o).possession.possessed,true);resetParanormalActors();});
