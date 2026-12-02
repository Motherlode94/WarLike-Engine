// WS.24 — Events System: custom events and communication between scripts.
import test from 'node:test';
import assert from 'node:assert/strict';
import {compileWarScript,runWarScriptPreview} from '../script-editor/warscript.js';
import {WarScriptRuntime} from '../js/core/war-script-runtime.js';
import {callEventsScript,deliverScriptEvents,queueSignalEvent,resetScriptEvents,scriptEvents,createEventBus,MAX_EVENTS_PER_FRAME,MAX_SUBSCRIPTIONS} from '../js/core/script-api-events.js';
import {emitSequenceSignal,addSequenceSignalListener,sequenceRuntime} from '../js/core/logic-sequences.js';

const script=(id,source,name='S')=>({id,name:'O'+id,type:'object',x:0,y:0,w:8,h:8,warScripts:[{scriptId:name+id,name:name+'.wls',source}]});
const ctxFor=(entities,signals=[])=>({mode:'2d',entities,project:{scripts:[]},globals:{},keys:new Set(),pressedKeys:new Set(),signal:(/** @type {string} */n,/** @type {number} */a)=>signals.push([n,a])});
const fields=(entities,i)=>entities[i].warScripts[0].runtime.fields;
const frames=(runtime,ctx,n=1)=>{for(let i=0;i<n;i++)runtime.update(.02,ctx)};

test('Events.Emit reaches every subscribed script after Update, with its value, name and sender',()=>{
 resetScriptEvents();
 const entities=[
  script(1,'Start(){Events.On("door.open","Opened");}\nvoid Update(){if(Time.time>0.03){Events.Emit("door.open",7);}}'),
  script(2,'public int got;public string name;public int sender;public int calls;\nStart(){Events.On("door.open","Opened");}\nvoid Opened(int code){got=code;name=Events.Name();sender=Events.Sender();calls=calls+1;}'),
  script(3,'public int calls;\nStart(){Events.On("door.open","Ping");}\nvoid Ping(){calls=calls+1;}')
 ];
 entities[0].warScripts[0].source='public int calls;\nStart(){Events.On("door.open","Opened");}\nvoid Opened(){calls=calls+1;}\nvoid Update(){if(Time.time>0.03&&calls==0){Events.Emit("door.open",7);}}';
 const ctx=ctxFor(entities),runtime=new WarScriptRuntime();frames(runtime,ctx,4);
 assert.deepEqual(runtime.errors,[]);
 assert.deepEqual({...fields(entities,1)},{got:7,name:'door.open',sender:1,calls:1});
 assert.equal(fields(entities,2).calls,1,'a handler without parameter ignores the value');
 assert.equal(fields(entities,0).calls,1,'the sender hears its own event too');
});

test('Once fires a single time; Off removes one handler or all handlers of an event',()=>{
 resetScriptEvents();
 const entities=[script(1,'public int once;public int a;public int b;\nStart(){Events.Once("tick","One");Events.On("tick","A");Events.On("tick","B");}\nvoid One(){once=once+1;}\nvoid A(){a=a+1;if(a==2){Events.Off("tick","A");}}\nvoid B(){b=b+1;if(b==3){Events.Off("tick");}}\nvoid Update(){Events.Emit("tick");}')];
 const ctx=ctxFor(entities),runtime=new WarScriptRuntime();frames(runtime,ctx,6);
 assert.deepEqual(runtime.errors,[]);
 assert.deepEqual({...fields(entities,0)},{once:1,a:2,b:3});
 assert.deepEqual(entities[0].warScripts[0].runtime.subscriptions,[]);
});

test('SendTo and SendMessage only reach the target object; SendMessage skips scripts without the method',()=>{
 resetScriptEvents();
 const entities=[
  script(1,'Start(){Events.SendTo(2,"hit",5);SendMessage(3,"Heal",20);SendMessage(2,"Heal",1);}'),
  script(2,'public int hits;\nStart(){Events.On("hit","Hit");}\nvoid Hit(int d){hits=hits+d;}'),
  script(3,'public int hits;public int healed;\nStart(){Events.On("hit","Hit");}\nvoid Hit(int d){hits=hits+d;}\nvoid Heal(int n){healed=healed+n;}')
 ];
 const ctx=ctxFor(entities),runtime=new WarScriptRuntime();frames(runtime,ctx,2);
 assert.deepEqual(runtime.errors,[]);
 assert.equal(fields(entities,1).hits,5);assert.equal(fields(entities,2).hits,0,'SendTo has one target');
 assert.equal(fields(entities,2).healed,20);
});

test('events emitted by handlers chain in the same frame, without recursion, in a bounded number of rounds',()=>{
 resetScriptEvents();
 const entities=[script(1,'public int depth;\nStart(){Events.On("ping","Ping");Events.Emit("ping",0);}\nvoid Ping(int n){depth=n;if(n<20){Events.Emit("ping",n+1);}}')];
 const ctx=ctxFor(entities),runtime=new WarScriptRuntime();
 frames(runtime,ctx,1);assert.equal(fields(entities,0).depth,7,'8 rounds in the first frame');
 frames(runtime,ctx,1);assert.equal(fields(entities,0).depth,15,'the rest continues the next frame');
 frames(runtime,ctx,1);assert.equal(fields(entities,0).depth,20);
});

test('values are copied, limited in size; names and handlers are checked',()=>{
 resetScriptEvents();
 const bus=createEventBus(),entity={id:1},component={runtime:{}},ctx={};
 const vector={x:1,y:2,z:3};callEventsScript(entity,ctx,component,'Events.Emit',['v',vector],bus);vector.x=9;
 assert.equal(bus.queue[0].value.x,1,'the sender cannot change a value already sent');
 assert.throws(()=>callEventsScript(entity,ctx,component,'Events.Emit',['bad name!'],bus),/Nom d’événement invalide/);
 assert.throws(()=>callEventsScript(entity,ctx,component,'Events.Emit',['big','x'.repeat(17000)],bus),/trop volumineuse/);
 assert.throws(()=>callEventsScript(entity,ctx,component,'Events.On',['a','not a method'],bus),/Nom de méthode/);
 for(let i=0;i<MAX_SUBSCRIPTIONS;i++)callEventsScript(entity,ctx,component,'Events.On',['e'+i,'M'],bus);
 assert.throws(()=>callEventsScript(entity,ctx,component,'Events.On',['one-more','M'],bus),/abonnements maximum/);
 callEventsScript(entity,ctx,component,'Events.On',['e0','M'],bus);assert.equal(component.runtime.subscriptions.length,MAX_SUBSCRIPTIONS,'subscribing twice changes nothing');
 const full=createEventBus();for(let i=0;i<MAX_EVENTS_PER_FRAME;i++)callEventsScript(entity,ctx,component,'Events.Emit',['f'],full);
 assert.throws(()=>callEventsScript(entity,ctx,component,'Events.Emit',['f'],full),/en attente maximum/);
});

test('a missing or two-parameter handler is reported on the listening script only',()=>{
 resetScriptEvents();
 const entities=[script(1,'string handler="Ghost";\nStart(){Events.On("x",handler);Events.Emit("x");}'),script(2,'public int n;\nStart(){Events.On("x","Got");}\nvoid Got(){n=n+1;}')];
 const ctx=ctxFor(entities),runtime=new WarScriptRuntime();frames(runtime,ctx,1);
 assert.match(runtime.errors.join('\n'),/introuvable : Ghost/);assert.equal(fields(entities,1).n,1,'other listeners still get the event');
 const calls=[],missing=[];resetScriptEvents();
 scriptEvents.queue.push({name:'x',value:1,sender:0,target:0});
 deliverScriptEvents([{entity:{id:1},component:{runtime:{subscriptions:[{event:'x',method:'Two'}]}},active:true,parameters:()=>2}],(l,m,a)=>calls.push(m),(l,message)=>missing.push(message));
 assert.deepEqual(calls,[]);assert.match(missing[0],/0 ou 1 paramètre/);
});

test('Blueprint bridge: Emit also emits the signal; a Blueprint signal reaches subscribed scripts once',()=>{
 resetScriptEvents();const signals=[];
 const entities=[script(1,'public int heard;public int from;\nStart(){Events.On("alarm","Heard");Events.Emit("door");}\nvoid Heard(){heard=heard+1;from=Events.Sender();}')];
 const ctx=ctxFor(entities,signals);
 ctx.signal=(name,actor)=>{signals.push([name,actor]);emitSequenceSignal(name,actor)};
 const stop=addSequenceSignalListener((name,actor)=>queueSignalEvent(name,actor));
 try{
  const runtime=new WarScriptRuntime();frames(runtime,ctx,1);
  assert.deepEqual(signals,[['door',1]],'the script event becomes a Blueprint signal');
  assert.ok(!scriptEvents.queue.some(e=>e.name==='door'),'no echo back to the scripts');
  emitSequenceSignal('alarm',42);frames(runtime,ctx,1);
  assert.deepEqual({...fields(entities,0)},{heard:1,from:42});
 }finally{stop();sequenceRuntime.signals.length=0}
});

test('subscriptions are part of the saved script state and survive a reload',()=>{
 resetScriptEvents();
 const entities=[script(1,'public int got;\nStart(){Events.On("load","Got");}\nvoid Got(int n){got=n;}')];
 const ctx=ctxFor(entities);new WarScriptRuntime().update(.02,ctx);
 const saved=structuredClone(entities);assert.deepEqual(saved[0].warScripts[0].runtime.subscriptions,[{event:'load',method:'Got'}]);
 const runtime=new WarScriptRuntime(),loaded=ctxFor(saved);
 queueSignalEvent('load',0);scriptEvents.queue[0].value=3;runtime.update(.02,loaded);
 assert.equal(saved[0].warScripts[0].runtime.fields.got,3,'Start did not run again, the old subscription still works');
});

test('compiler checks literal handlers; the editor preview delivers events to the script itself',()=>{
 assert.equal(compileWarScript('Start(){Events.On("hit","Hit");SendMessage(2,"Anything",1);Log(Events.Value());}\nvoid Hit(int d){}').ok,true);
 assert.match(compileWarScript('Start(){Events.On("hit","Nope");}').diagnostics[0].message,/introuvable : Nope/);
 assert.match(compileWarScript('Start(){Events.On("hit","Two");}\nvoid Two(int a,int b){}').diagnostics[0].message,/0 ou 1 paramètre/);
 assert.match(compileWarScript('Start(){Events.Emit("bad name");}').diagnostics[0].message,/Nom d’événement invalide/);
 const preview=runWarScriptPreview('public int sum;\nStart(){Events.On("add","Add");}\nvoid Update(){Events.Emit("add",2);}\nvoid Add(int n){sum=sum+n;}',{frames:3});
 assert.equal(preview.ok,true);assert.equal(preview.fields.sum,6);
 assert.ok(preview.logs.some(l=>l.method==='simulated:Events.Emit'));
});
