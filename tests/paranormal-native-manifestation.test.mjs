import test from 'node:test';
import assert from 'node:assert/strict';
import {tickParanormalActors,paranormalActorState,resetParanormalActors} from '../js/core/runtime-session.js';
test('explicit manifestation component emits timed signals without mutating authored state',()=>{
 resetParanormalActors();
 const emitter={id:1,paranormalManifestation:{enabled:true,interval:.2}},plain={id:2};
 const entities=[emitter,plain],before=JSON.stringify(entities),events=[];
 const tick=()=>tickParanormalActors(entities,.1,{mode:'2d',signal:(...args)=>events.push(args)});
 tick();assert.equal(events.length,0);tick();
 assert.deepEqual(events,[['paranormal:manifestation:knock',1]]);
 tick();tick();assert.deepEqual(events[1],['paranormal:manifestation:whisper',1]);
 assert.equal(paranormalActorState(plain),null);
 assert.equal(JSON.stringify(entities),before);
 emitter.paranormalManifestation.enabled=false;tick();assert.equal(paranormalActorState(emitter),null);
 resetParanormalActors();
});
