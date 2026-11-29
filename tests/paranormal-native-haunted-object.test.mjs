import test from 'node:test';
import assert from 'node:assert/strict';
import {tickParanormalActors,paranormalActorState,resetParanormalActors} from '../js/core/runtime-session.js';
test('haunted door emits once during cooldown',()=>{resetParanormalActors();const o={id:1,x:0,y:0,paranormalHauntedObject:{enabled:true,kind:'door',range:100,cooldown:5}},a={id:2,x:10,y:0,paranormalSanity:{enabled:true}};const events=[];for(let i=0;i<3;i++)tickParanormalActors([o,a],.1,{signal:(...v)=>events.push(v)});assert.deepEqual(events,[['paranormal:object:toggleDoor',1]]);assert.ok(paranormalActorState(o).haunted.cooldown>0);resetParanormalActors();});
