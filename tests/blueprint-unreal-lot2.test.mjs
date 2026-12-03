// Blueprint lot 2 (Unreal): Gate, Do Once Reset, Sequence that does not wait, Custom Events with a value,
// Cast To, arrays (variables, Make Array, For Each Loop, Add / Remove / Set / Clear, Get / Length / Find).
import test from 'node:test';
import assert from 'node:assert/strict';
import {resetSequences,updateSequences,sequenceRuntime,newSequence,sequenceEvents,internalInstructions} from '../js/core/logic-sequences.js';
import {applyGraph,inspectGraph,compileGraph} from '../js/core/blueprint-graph.js';
import {connectBlueprintPorts} from '../js/core/blueprint-connections.js';
import {dataNodePorts} from '../js/core/blueprint-ports.js';
import {execInputs,execOutputs} from '../js/core/blueprint-flow.js';
import {typedValue,coerceVariable,parseArrayText,variableTypes} from '../js/core/blueprint-types.js';
import {setBlueprintScriptApi} from '../js/core/blueprint-script-bridge.js';

const act=(id,type,extra={})=>({id,kind:'action',x:0,y:0,action:{type,...extra}});
const data=(id,op,extra={})=>({id,kind:'data',x:0,y:0,op,valueType:'number',inputs:{},...extra});
const exec=(from,to,port='next',toPort)=>({from,to,port,...(toPort?{toPort}:{})});
const wire=(from,fromPort,to,toPort)=>({kind:'data',from,fromPort,to,toPort});
const seq=(event,nodes,links,extra={})=>{const s={...newSequence(),event,...extra,graph:{version:3,nodes:[{id:'event',kind:'event',x:0,y:0,event},...nodes],links,variables:[]}};assert.deepEqual(inspectGraph(s.graph),[]);applyGraph(s);return s};
function world(objects){resetSequences();const player={id:99,type:'player',x:0,y:0,w:20,h:20};return {ctx:{playing:true,mode:'2d',entities:[...objects,player],player,keys:new Set()},tick(n=1,dt=.016){for(let i=0;i<n;i++)updateSequences(dt,this.ctx)},messages:()=>sequenceRuntime.messages.map(m=>m.text),trace:()=>sequenceRuntime.trace}}
const press=(w,key)=>{w.ctx.keys=new Set([key]);w.tick(2);w.ctx.keys=new Set();w.tick()};

test('Gate: Enter passes only while open; Open, Close, Toggle change it; wiring Exit back to Close is allowed',()=>{
 assert.deepEqual(execInputs(act('g','gate')).map(i=>i.label),['Enter','Open','Close','Toggle']);
 assert.deepEqual(execOutputs(act('g','gate')).map(o=>o.label),['Exit']);
 const o={id:1,x:0,y:0,w:10,h:10,sequence:seq('keyDown',[act('g','gate',{startClosed:true}),act('m','message',{value:'passé'})],[exec('event','g'),exec('g','m')],{key:'e'}),
  sequences:[seq('keyDown',[act('o','message',{value:'ouvre'})],[exec('event','o')],{key:'o'}),seq('keyDown',[act('c','message',{value:'ferme'})],[exec('event','c')],{key:'c'})]};
 // The open / close graphs drive the gate of the first graph through its node id: same object, same memory.
 o.sequences[0].graph.nodes.push(act('g','gate',{startClosed:true}));o.sequences[0].graph.links.push(exec('o','g','next','open'));applyGraph(o.sequences[0]);
 o.sequences[1].graph.nodes.push(act('g','gate',{startClosed:true}));o.sequences[1].graph.links.push(exec('c','g','next','toggle'));applyGraph(o.sequences[1]);
 const w=world([o]);
 press(w,'e');press(w,'o');press(w,'e');press(w,'c');press(w,'e');
 assert.deepEqual(w.messages(),['ouvre','passé','ferme']);
 // Exit → Close of the same gate: lets the first passage through, then closes.
 const graph={nodes:[{id:'event',kind:'event'},act('g','gate'),act('m','message',{value:'x'})],links:[exec('event','g'),exec('g','m')]};
 assert.equal(connectBlueprintPorts(graph,{nodeId:'m',kind:'exec',port:'next'},{nodeId:'g',kind:'exec',port:'close'}).ok,true);
 assert.equal(connectBlueprintPorts(graph,{nodeId:'m',kind:'exec',port:'next'},{nodeId:'g',kind:'exec',port:'in'}).ok,false,'a real loop is still refused');
 assert.deepEqual(inspectGraph(graph),[]);
 const once={id:2,x:0,y:0,w:10,h:10,sequence:seq('keyDown',[act('g','gate'),act('m','message',{value:'une seule'})],[exec('event','g'),exec('g','m'),exec('m','g','next','close')],{key:'e'})};
 const w2=world([once]);press(w2,'e');press(w2,'e');assert.deepEqual(w2.messages(),['une seule']);
});

test('Do Once Reset lets it run again',()=>{
 const o={id:1,x:0,y:0,w:10,h:10,sequence:seq('keyDown',[act('d','doOnce'),act('m','message',{value:'une fois'})],[exec('event','d'),exec('d','m')],{key:'e'}),
  sequences:[seq('keyDown',[act('r','message',{value:'reset'}),act('d','doOnce')],[exec('event','r'),exec('r','d','next','reset')],{key:'r'})]};
 const w=world([o]);press(w,'e');press(w,'e');press(w,'r');press(w,'e');
 assert.deepEqual(w.messages(),['une fois','reset','une fois']);
});

test('Sequence: a Wait in Then 0 no longer delays Then 1 (Unreal); without Wait the order is unchanged',()=>{
 const o={id:1,x:0,y:0,w:10,h:10,sequence:seq('start',[act('s','sequenceFlow',{value:2}),act('w','wait',{value:.2}),act('a','message',{value:'A après attente'}),act('b','message',{value:'B'})],[exec('event','s'),exec('s','w','then0'),exec('w','a'),exec('s','b','then1')])};
 const w=world([o]);w.tick(1);assert.deepEqual(w.messages(),['B'],'Then 1 runs during the Wait of Then 0');
 w.tick(20);assert.deepEqual(w.messages(),['B','A après attente']);
 const plain={id:2,x:0,y:0,w:10,h:10,sequence:seq('start',[act('s','sequenceFlow',{value:3}),act('a','message',{value:'1'}),act('b','message',{value:'2'}),act('c','message',{value:'3'})],[exec('event','s'),exec('s','a','then0'),exec('s','b','then1'),exec('s','c','then2')])};
 const w2=world([plain]);w2.tick();assert.deepEqual(w2.messages(),['1','2','3']);
});

test('Custom Event: called on one object, with a value; others with the same event name do not run',()=>{
 assert.ok(sequenceEvents.includes('customEvent'));
 const target={id:2,x:0,y:0,w:10,h:10,sequence:seq('customEvent',[data('p','eventPayload'),data('t','toText'),act('m','message',{value:''})],[exec('event','m'),wire('p','value','t','value'),wire('t','value','m','value')],{signal:'Toucher'})};
 const other={id:3,x:0,y:0,w:10,h:10,sequence:seq('customEvent',[act('m','message',{value:'autre'})],[exec('event','m')],{signal:'Toucher'})};
 const caller={id:1,x:0,y:0,w:10,h:10,sequence:seq('start',[act('call','callCustomEvent',{value:'Toucher',payload:'25',targetId:2})],[exec('event','call')])};
 const w=world([caller,target,other]);w.tick(3);
 assert.deepEqual(w.messages(),['25']);
 const bad=world([{id:1,x:0,y:0,w:10,h:10,sequence:seq('start',[act('call','callCustomEvent',{value:'',targetId:1})],[exec('event','call')])}]);bad.tick(2);
 assert.ok(bad.trace().some(t=>/Nom d’événement invalide/.test(t.message)));
});

test('Cast To: by tag, WarScript class or component, with Cast Succeeded / Failed and the cast object',()=>{
 setBlueprintScriptApi({find:(id,name)=>id===3&&name==='Player',getField(){},setField(){},call(){}});
 const make=(castKind,value,id)=>({id:1,x:0,y:0,w:10,h:10,sequence:seq('start',[data('e','entity',{role:'id',entityId:id,valueType:'object'}),act('c','castTo',{castKind,value}),data('t','toText',{valueType:'object'}),act('ok','message',{value:''}),act('ko','message',{value:'échec'})],
  [exec('event','c'),exec('c','ok','succeeded'),exec('c','ko','failed'),wire('e','value','c','object'),wire('c','object','t','value'),wire('t','value','ok','value')])});
 const others=[{id:2,name:'Gobelin',tags:['Ennemi'],x:0,y:0,w:10,h:10},{id:3,name:'Héros',x:0,y:0,w:10,h:10,rigidbody2d:{enabled:true}}];
 const run=(...args)=>{const w=world([make(...args),...structuredClone(others)]);w.tick(2);return w.messages()};
 assert.deepEqual(run('tag','Ennemi',2),['Gobelin']);assert.deepEqual(run('tag','Ennemi',3),['échec']);
 assert.deepEqual(run('script','Player',3),['Héros']);assert.deepEqual(run('script','Player',2),['échec']);
 assert.deepEqual(run('component','rigidbody2d',3),['Héros']);assert.deepEqual(run('component','rigidbody2d',2),['échec']);
 setBlueprintScriptApi(null);
});

test('arrays: type, Make Array, For Each Loop, Add / Remove / Set / Clear, Get / Length / Contains / Find',()=>{
 assert.ok(variableTypes.includes('array'));
 assert.deepEqual(parseArrayText('1, 2.5, oui, true, Gobelin'),[1,2.5,'oui',true,'Gobelin']);
 assert.deepEqual(typedValue('array',[1,'a',{entityId:4}]),[1,'a',{entityId:4}]);assert.throws(()=>typedValue('array',[[1]]),/array attendu/);
 assert.deepEqual(coerceVariable('array','3, 4'),[3,4]);assert.deepEqual(coerceVariable('array',null),[]);
 assert.deepEqual(dataNodePorts(data('m','makeArray',{count:2})).inputs.map(p=>p.name+':'+p.type),['item0:any','item1:any']);
 const o={id:1,x:0,y:0,w:10,h:10,sequence:seq('start',[
  data('mk','makeArray',{count:3,inputs:{item0:10,item1:20,item2:30}}),act('f','forEachArray',{valueType:'number'}),data('t','toText'),act('m','message',{value:''}),
  act('add','arrayAdd',{key:'liste',scope:'local',value:'7'}),act('add2','arrayAdd',{key:'liste',scope:'local',value:'Orc'}),act('set','arraySetAt',{key:'liste',scope:'local',index:0,value:'8'}),act('add3','arrayAdd',{key:'liste',scope:'local',value:'9'}),act('rm','arrayRemoveAt',{key:'liste',scope:'local',index:1}),
  {id:'v',kind:'data',x:0,y:0,op:'variable',scope:'local',name:'liste',valueType:'array',inputs:{}},data('len','arrayLength'),data('lt','toText'),act('ml','message',{value:''}),
  data('find','arrayFind',{inputs:{item:9}}),data('ft','toText'),act('mf','message',{value:''}),data('get','arrayGet',{valueType:'number',inputs:{index:0}}),data('gt','toText'),act('mg','message',{value:''}),
  act('clr','arrayClear',{key:'liste',scope:'local'})],
  [exec('event','f'),exec('f','m','body'),exec('f','add','completed'),exec('add','add2'),exec('add2','set'),exec('set','add3'),exec('add3','rm'),exec('rm','ml'),exec('ml','mf'),exec('mf','mg'),exec('mg','clr'),
   wire('mk','value','f','array'),wire('f','element','t','value'),wire('t','value','m','value'),wire('v','value','len','array'),wire('len','value','lt','value'),wire('lt','value','ml','value'),
   wire('v','value','find','array'),wire('find','value','ft','value'),wire('ft','value','mf','value'),wire('v','value','get','array'),wire('get','value','gt','value'),wire('gt','value','mg','value')])};
 const w=world([o]);w.tick(5);
 assert.deepEqual(w.messages(),['10','20','30','2','1','8'],JSON.stringify(w.trace().filter(t=>t.status==='error')));
 assert.deepEqual(o.sequenceLocal.liste,[]);
 const oob=world([{id:1,x:0,y:0,w:10,h:10,sequence:seq('start',[act('rm','arrayRemoveAt',{key:'vide',scope:'local',index:3})],[exec('event','rm')])}]);oob.tick(2);
 assert.ok(oob.trace().some(t=>/Index 3 hors de l’array \(0 éléments\)/.test(t.message)));
});

test('compatibility: graphs without the new inputs compile as before; internal instructions are not in the palette',()=>{
 const old={version:3,nodes:[{id:'event',kind:'event'},act('a','message',{value:'A'}),act('d','doOnce'),act('b','message',{value:'B'})],links:[exec('event','a'),exec('a','d'),exec('d','b')],variables:[]};
 const steps=compileGraph(old).instructions;assert.deepEqual(steps.map(s=>s.type),['message','doOnce']);assert.equal(steps[1].flow.body[0].type,'message');
 assert.ok(internalInstructions.includes('gateControl'));
 const bad={nodes:[{id:'event',kind:'event'},act('a','message')],links:[exec('event','a','next','open')]};
 assert.ok(inspectGraph(bad).some(m=>/Entrée d’exécution inconnue/.test(m)));
});
