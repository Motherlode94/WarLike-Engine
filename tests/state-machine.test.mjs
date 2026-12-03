import test from 'node:test';
import assert from 'node:assert/strict';
import {createStateMachine,validateStateMachine} from '../js/core/state-machine.js';
const graph={initial:'a',states:[{id:'a'},{id:'b'}],transitions:[{from:'a',to:'b',condition:'ready'}]};
test('state machine transitions and lifecycle are explicit',()=>{const events=[];const m=createStateMachine(graph,{condition:(id,c)=>id==='ready'&&c,onEnter:id=>events.push('enter:'+id),onExit:id=>events.push('exit:'+id)});assert.equal(m.tick(false),'a');assert.equal(m.tick(true),'b');assert.deepEqual(events,['enter:a','exit:a','enter:b']);});
test('invalid references rejected',()=>{assert.ok(validateStateMachine({...graph,initial:'missing'}).length);});
test('instances do not share state',()=>{const a=createStateMachine(graph,{condition:()=>true}),b=createStateMachine(graph);a.tick();assert.equal(b.tick(),'a');});
