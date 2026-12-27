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

// ---- WARAI.01 acceptance criteria (#900) ----------------------------------------------------------------------------
const clock=()=>{const c={t:0,now:()=>c.t};return c};

test('phases run in order, then priority, then due time; the order is the same every time',()=>{
 const run=()=>{const core=createCognitiveCore({budgetMs:0}),order=[];
  for(const [id,phase,priority] of [['act','action',99],['think','decision',0],['see-low','perception',1],['see-high','perception',5],['later','unknown phase',500]])core.register({id,phase,priority,intervalMs:10,tick:()=>order.push(id)});
  core.tick(10);return order};
 assert.deepEqual(run(),['see-high','see-low','think','act','later']);assert.deepEqual(run(),run());
});

test('the rhythm does not drift; missed turns are counted and never replayed in a burst',()=>{
 const core=createCognitiveCore({budgetMs:0});let calls=0;core.register({id:'a',intervalMs:100,tick:()=>calls++});
 for(let i=0;i<1000;i++)core.tick(16);// 16 s: a drifting scheduler would lose one call in eight
 assert.equal(calls,160);
 const before=calls,result=core.tick(5000);assert.equal(calls,before+1);assert.equal(result.missed,49);
});

test('a budget that is always spent starves nobody, whatever the priorities',()=>{
 const c=clock(),core=createCognitiveCore({budgetMs:4,now:c.now}),calls={};
 for(let i=0;i<20;i++){calls[i]=0;core.register({id:'a'+i,intervalMs:16,priority:i<4?100:0,phase:i<4?'perception':'action',tick:()=>{calls[i]++;c.t+=2}})}
 for(let i=0;i<200;i++){const r=core.tick(16);assert.ok(r.processed<=3);assert.equal(r.processed+r.skipped,20)}
 assert.ok(Math.min(...Object.values(calls))>=8,JSON.stringify(calls));assert.ok(calls[0]>calls[10],'priority still counts');
 // One agent longer than the whole budget still lets the queue move.
 const slow=createCognitiveCore({budgetMs:1,now:c.now});let other=0;slow.register({id:'slow',intervalMs:1,priority:9,tick:()=>{c.t+=50}});slow.register({id:'other',intervalMs:1,tick:()=>other++});
 for(let i=0;i<40;i++)slow.tick(1);assert.ok(other>=3);
});

test('durations, overruns and P95 come from the agent itself; an error stays in its agent',()=>{
 const c=clock(),seen=[],core=createCognitiveCore({budgetMs:0,now:c.now,onOverrun:(a,ms)=>seen.push([a.id,ms])});
 core.register({id:'long',intervalMs:10,budgetMs:3,tick:()=>{c.t+=5}});core.register({id:'short',intervalMs:10,budgetMs:3,tick:()=>{c.t+=1}});core.register({id:'bad',intervalMs:10,tick:()=>{throw Error('x')}});
 for(let i=0;i<3;i++)core.tick(10);
 const by=Object.fromEntries(core.snapshot().agents.map(a=>[a.id,a]));
 assert.equal(by.long.overruns,3);assert.equal(by.long.p95DurationMs,5);assert.equal(by.short.overruns,0);assert.equal(by.bad.errors,3);assert.equal(by.short.executions,3);assert.deepEqual(seen[0],['long',5]);
});

test('invalid settings are refused without changing the agent; ticking from inside an agent is refused',()=>{
 const core=createCognitiveCore({budgetMs:0,maxAgents:2});const ok=()=>{};
 for(const bad of [{intervalMs:0},{intervalMs:-5},{frequencyHz:NaN},{frequencyHz:0},{priority:'high'},{phase:''}])assert.throws(()=>core.register({id:'x',tick:ok,...bad}));
 assert.equal(core.size,0);core.register({id:'x',intervalMs:10,priority:3,tick:ok});
 assert.throws(()=>core.update('x',{priority:9,intervalMs:-1}));assert.equal(core.snapshot().agents[0].priority,3);
 assert.equal(core.update('nobody',{priority:1}),false);core.register({id:'y',tick:ok});assert.throws(()=>core.register({id:'z',tick:ok}),/limit/);
 let error=null;const nested=createCognitiveCore({budgetMs:0,onError:e=>{error=e}});nested.register({id:'n',intervalMs:1,tick:()=>nested.tick(1)});nested.tick(1);assert.match(error.message,/depuis un agent/);assert.equal(nested.tick(1).processed,1);
});

test('agents may add, remove and wake each other, and clear() inside a callback stops everything',()=>{
 const core=createCognitiveCore({budgetMs:0}),log=[];
 core.register({id:'boss',intervalMs:10,priority:9,tick:()=>{log.push('boss');core.unregister('gone');if(!core.has('new'))core.register({id:'new',intervalMs:10,tick:()=>log.push('new')})}});
 core.register({id:'gone',intervalMs:10,tick:()=>log.push('gone')});core.tick(10);assert.deepEqual(log,['boss']);core.tick(10);assert.deepEqual(log,['boss','boss','new']);
 core.register({id:'sleeper',intervalMs:1e6,tick:()=>log.push('sleeper')});assert.equal(core.wake('sleeper'),true);core.tick(1);assert.equal(log.at(-1),'sleeper');
 core.register({id:'end',intervalMs:1,priority:99,phase:'perception',tick:()=>{log.length=0;core.clear()}});core.tick(20);assert.deepEqual(log,[]);assert.equal(core.size,0);assert.equal(core.tick(1000).processed,0);
});

test('a thousand agents: only those that are due are looked at',()=>{
 const core=createCognitiveCore({budgetMs:0});let calls=0;
 for(let i=0;i<1000;i++)core.register({id:'a'+i,intervalMs:100,delayMs:i%100,tick:()=>calls++});
 let most=0;for(let i=0;i<625;i++)most=Math.max(most,core.tick(16).processed);
 assert.ok(Math.abs(calls-1000*100)<=1000,'10 thoughts per second each, for 10 s: '+calls);assert.ok(most<=180,'spread over the frames: '+most);
 const idle=createCognitiveCore({budgetMs:0});for(let i=0;i<1000;i++)idle.register({id:'i'+i,intervalMs:1e7,get tick(){return ()=>{}}});
 const t=performance.now();for(let i=0;i<20000;i++)idle.tick(.01);assert.ok(performance.now()-t<1500,'an idle crowd costs nothing');
});
