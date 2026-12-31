import test from 'node:test';
import assert from 'node:assert/strict';
import {CognitiveStatus,createCognitiveCore,createCognitiveScheduler} from '../js/core/cognitive-core.js';

test('cognitive core registers agents and schedules at their interval',()=>{
 const core=createCognitiveCore({budgetMs:0});
 let calls=0;
 core.register({id:'vision',intervalMs:20,tick:()=>calls++});
 assert.equal(core.tick(10).processed,0);
 assert.equal(core.tick(10).processed,1);
 assert.equal(calls,1);
 assert.equal(core.tick(20).processed,1);
 assert.equal(calls,2);
});

test('cognitive scheduler applies priority and phase metadata',()=>{
 const core=createCognitiveScheduler({budgetMs:0});
 const order=[];
 core.register({id:'low',intervalMs:1,priority:-1,phase:'late',tick:()=>order.push('low')});
 core.register({id:'high',intervalMs:1,priority:10,phase:'early',tick:()=>order.push('high')});
 core.tick(1);
 assert.deepEqual(order,['high','low']);
 assert.deepEqual(core.snapshot().agents.map(agent=>agent.phase),['late','early']);
});

test('cognitive core pause, disable and reset are isolated',()=>{
 const core=createCognitiveCore({budgetMs:0});
 let calls=0;
 core.register({id:'agent',intervalMs:1,tick:()=>calls++});
 core.pause();
 assert.equal(core.tick(10).processed,0);
 core.resume();
 core.setEnabled('agent',false);
 core.tick(10);
 assert.equal(calls,0);
 core.setEnabled('agent',true);
 core.tick(1);
 assert.equal(calls,1);
 core.reset();
 assert.equal(core.snapshot().status,CognitiveStatus.IDLE);
 assert.equal(core.snapshot().frame,0);
});

test('cognitive core reports tick errors and keeps scheduling',()=>{
 const core=createCognitiveCore({budgetMs:0,onError:(error,agent)=>assert.equal(agent.id,'bad')});
 let second=0;
 core.register({id:'bad',intervalMs:1,tick:()=>{throw Error('boom')}});
 core.register({id:'good',intervalMs:1,tick:()=>second++});
 const result=core.tick(1);
 assert.equal(result.processed,2);
 assert.equal(second,1);
 assert.equal(core.snapshot().agents.find(agent=>agent.id==='bad').errors,1);
});
