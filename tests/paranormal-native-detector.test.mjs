import test from 'node:test';
import assert from 'node:assert/strict';
import {tickParanormalActors,paranormalActorState,resetParanormalActors} from '../js/core/runtime-session.js';
test('detector is opt-in, remappable and measures spirits without changing authored state',()=>{
 resetParanormalActors();
 const actor={id:1,x:0,y:0,inputActions:{enabled:true,customActions:{detector:'f'}},paranormalDetector:{enabled:true,active:false,battery:100,range:100,drain:1,toggleAction:'detector'}};
 const spirit={id:2,x:50,y:0,paranormalSpirit:{enabled:true,kind:'ghost'}};
 const entities=[actor,spirit],before=JSON.stringify(entities),events=[];
 const tick=(keys=[])=>tickParanormalActors(entities,.1,{mode:'2d',inputOwner:actor,pressedKeys:new Set(keys),signal:(...args)=>events.push(args)});
 tick();assert.equal(paranormalActorState(actor).detector.reading,0);
 tick(['f']);assert.equal(paranormalActorState(actor).detector.reading,.5);
 assert.equal(paranormalActorState(actor).detector.level,3);
 assert.ok(paranormalActorState(actor).detector.config.battery<100);
 assert.ok(events.some(e=>e[0]==='paranormal:detector:level:3'));
 tick();assert.equal(paranormalActorState(actor).detector.config.active,true);
 tick(['f']);assert.equal(paranormalActorState(actor).detector.reading,0);
 assert.equal(JSON.stringify(entities),before);
 resetParanormalActors();assert.equal(paranormalActorState(actor),null);
});
