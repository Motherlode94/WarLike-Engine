import test from 'node:test';
import assert from 'node:assert/strict';
import {callEventsScript,createEventBus,deliverScriptEvents,MAX_EVENTS_PER_FRAME} from '../js/core/script-api-events.js';
test('group events snapshot recipients and payload',()=>{
 const bus=createEventBus(),value={x:1},ctx={entities:[{id:2,tags:['g']},{id:2,tags:['g']},{id:3,tags:['g'],enabled:false},{id:4,tags:['other']},{id:5,tags:['g']}]};
 callEventsScript({id:1},ctx,{},'Events.SendToGroup',['g','changed',value],bus);value.x=9;
 assert.deepEqual(bus.queue.map(e=>e.target),[2,5]);assert.equal(bus.queue[0].value.x,1);bus.queue[0].value.x=7;assert.equal(bus.queue[1].value.x,1);
});
test('group enqueue is atomic at budget limit',()=>{const bus=createEventBus();bus.queue=Array(MAX_EVENTS_PER_FRAME-1).fill({});assert.throws(()=>callEventsScript({id:1},{entities:[{id:2,tags:['g']},{id:3,tags:['g']}]},{},'Events.SendToGroup',['g','changed'],bus));assert.equal(bus.queue.length,MAX_EVENTS_PER_FRAME-1);});
test('empty group does not broadcast',()=>{const bus=createEventBus();callEventsScript({id:1},{entities:[]},{},'Events.SendToGroup',['g','changed'],bus);assert.equal(bus.queue.length,0);});
