// Blueprint lot 1 (Unreal): flow control nodes, pure math / logic / text nodes, and the WarScript bridge.
import test from 'node:test';
import assert from 'node:assert/strict';
import {resetSequences,updateSequences,sequenceRuntime,newSequence,sequenceInstructions} from '../js/core/logic-sequences.js';
import {applyGraph,inspectGraph,compileGraph} from '../js/core/blueprint-graph.js';
import {connectBlueprintPorts} from '../js/core/blueprint-connections.js';
import {dataNodePorts,evaluateDataExpression,dataOperations} from '../js/core/blueprint-ports.js';
import {execOutputs,FLOW_TYPES,MAX_LOOP_ITERATIONS} from '../js/core/blueprint-flow.js';
import {setBlueprintScriptApi} from '../js/core/blueprint-script-bridge.js';
import {inspectBlueprintGame} from '../js/core/blueprint-validation.js';
import {freshGameProject} from '../js/core/game-project.js';

const ev={id:'event',kind:'event',x:0,y:0,event:'start'};
const act=(id,type,extra={})=>({id,kind:'action',x:0,y:0,action:{type,...extra}});
const data=(id,op,extra={})=>({id,kind:'data',x:0,y:0,op,valueType:'number',inputs:{},...extra});
const exec=(from,to,port='next')=>({from,to,port});
const wire=(from,fromPort,to,toPort)=>({kind:'data',from,fromPort,to,toPort});
/** Runs a graph on Start until the object's jobs are done; returns messages and debug logs. */
function run(nodes,links,{entities=[],frames=40,variables=[]}={}){
 resetSequences();
 const owner={id:1,name:'Owner',x:0,y:0,w:32,h:32,sequence:{...newSequence(),event:'start',graph:{version:3,nodes:[ev,...nodes],links,variables}}};
 assert.deepEqual(inspectGraph(owner.sequence.graph),[]);applyGraph(owner.sequence);
 const player={id:99,type:'player',x:0,y:0,w:20,h:20},context={playing:true,mode:'2d',entities:[owner,player,...entities],player,keys:new Set()};
 for(let i=0;i<frames;i++)updateSequences(.016,context);
 return {owner,messages:sequenceRuntime.messages.map(m=>m.text),errors:sequenceRuntime.errors,trace:sequenceRuntime.trace};
}
const msg=text=>({type:'message',value:text});

test('flow node types are instructions with the Unreal outputs',()=>{
 for(const type of FLOW_TYPES)assert.ok(sequenceInstructions.includes(type),type);
 assert.ok(sequenceInstructions.includes('setScriptField')&&sequenceInstructions.includes('callScriptMethod'));
 assert.deepEqual(execOutputs(act('s','sequenceFlow',{value:3})).map(o=>o.label),['Then 0','Then 1','Then 2']);
 assert.deepEqual(execOutputs(act('f','forLoop')).map(o=>o.port),['body','completed']);
 assert.deepEqual(execOutputs(act('f','flipFlop')).map(o=>o.port),['a','b']);
 assert.deepEqual(dataNodePorts(act('f','forLoop')).outputs,[{name:'index',type:'number'}]);
 assert.deepEqual(dataNodePorts(act('f','forEachWithTag')).outputs.map(p=>p.name),['element','index']);
 assert.deepEqual(dataNodePorts(act('s','sequenceFlow',{value:2})).inputs,[],'the number of outputs is not a data pin');
});

test('Sequence runs its outputs in order; connections refuse an unknown output',()=>{
 const {messages}=run([act('s','sequenceFlow',{value:3}),act('a','message',{value:'A'}),act('b','message',{value:'B'}),act('c','message',{value:'C'}),act('d','message',{value:'D'})],
  [exec('event','s'),exec('s','a','then0'),exec('a','d'),exec('s','b','then1'),exec('s','c','then2')]);
 assert.deepEqual(messages,['A','D','B','C']);
 const graph={nodes:[ev,act('s','sequenceFlow',{value:2}),act('a','message')],links:[exec('event','s')]};
 assert.equal(connectBlueprintPorts(graph,{nodeId:'s',kind:'exec',port:'then5'},{nodeId:'a',kind:'exec',port:'in'}).ok,false);
 assert.equal(connectBlueprintPorts(graph,{nodeId:'s',kind:'exec',port:'then1'},{nodeId:'a',kind:'exec',port:'in'}).ok,true);
});

test('For Loop: body for First…Last with its Index, then Completed',()=>{
 const {messages}=run([act('f','forLoop',{first:1,last:4}),data('t','toText'),act('m','message',{value:''}),act('done','message',{value:'fin'})],
  [exec('event','f'),exec('f','m','body'),exec('f','done','completed'),wire('f','index','t','value'),wire('t','value','m','value')]);
 assert.deepEqual(messages,['1','2','3','4','fin']);
 // Last < First: no turn, straight to Completed.
 assert.deepEqual(run([act('f','forLoop',{first:5,last:0}),act('m','message',{value:'x'}),act('done','message',{value:'fin'})],[exec('event','f'),exec('f','m','body'),exec('f','done','completed')]).messages,['fin']);
});

test('a long For Loop is spread over frames instead of freezing the game; nested loops work',()=>{
 const long=run([act('f','forLoop',{first:1,last:400}),act('add','addLocal',{key:'n',value:1}),act('done','message',{value:'fin'})],[exec('event','f'),exec('f','add','body'),exec('f','done','completed')],{frames:1});
 assert.ok(!long.messages.includes('fin'),'not finished in one frame');
 const full=run([act('f','forLoop',{first:1,last:400}),act('add','addLocal',{key:'n',value:1}),act('done','message',{value:'fin'})],[exec('event','f'),exec('f','add','body'),exec('f','done','completed')],{frames:20});
 assert.ok(full.messages.includes('fin'));assert.equal(full.owner.sequenceLocal.n,400);
 const nested=run([act('i','forLoop',{first:1,last:3}),act('j','forLoop',{first:1,last:4}),act('add','addLocal',{key:'n',value:1})],[exec('event','i'),exec('i','j','body'),exec('j','add','body')]);
 assert.equal(nested.owner.sequenceLocal.n,12);
});

test('While Loop re-reads its condition; a condition that never becomes false is stopped with an error',()=>{
 const counter={kind:'data',id:'n',x:0,y:0,op:'variable',scope:'local',name:'n',valueType:'number',inputs:{}};
 const {owner,messages}=run([act('init','setLocal',{key:'n',value:0,valueType:'number'}),act('w','whileLoop',{condition:false}),counter,data('lt','less',{inputs:{b:5}}),act('add','addLocal',{key:'n',value:1}),act('done','message',{value:'fin'})],
  [exec('event','init'),exec('init','w'),exec('w','add','body'),exec('w','done','completed'),wire('n','value','lt','a'),wire('lt','value','w','condition')]);
 assert.equal(owner.sequenceLocal.n,5);assert.deepEqual(messages,['fin']);
 const forever=run([act('w','whileLoop',{condition:true}),act('add','addLocal',{key:'n',value:1})],[exec('event','w'),exec('w','add','body')],{frames:120});
 assert.ok(forever.trace.some(t=>t.status==='error'&&/boucle infinie détectée \(10000 tours\)/.test(t.message)),'runaway loop reported');
 assert.equal(forever.owner.sequenceLocal.n,MAX_LOOP_ITERATIONS);
});

test('For Each with a tag gives each object and its index',()=>{
 const enemies=[{id:10,name:'Gobelin',tags:['Ennemi'],x:0,y:0,w:10,h:10},{id:11,name:'Orc',tags:['Ennemi'],x:0,y:0,w:10,h:10},{id:12,name:'Arbre',tags:['Décor'],x:0,y:0,w:10,h:10}];
 const {messages}=run([act('e','forEachWithTag',{value:'Ennemi'}),data('t','toText',{valueType:'object'}),act('m','message',{value:''}),act('hide','setVisibility',{value:false}),act('done','message',{value:'fin'})],
  [exec('event','e'),exec('e','m','body'),exec('m','hide'),exec('e','done','completed'),wire('e','element','t','value'),wire(  'e','element','hide','target'),wire('t','value','m','value')],{entities:enemies});
 assert.deepEqual(messages,['Gobelin','Orc','fin']);
 assert.deepEqual(enemies.map(e=>e.visible),[false,false,undefined]);
});

test('Do Once and Flip Flop keep their state on the object',()=>{
 resetSequences();
 const graph={version:3,nodes:[{...ev,event:'keyDown'},act('o','doOnce'),act('once','message',{value:'une fois'}),act('ff','flipFlop'),act('a','message',{value:'A'}),act('b','message',{value:'B'}),act('s','sequenceFlow',{value:2})],
  links:[exec('event','s'),exec('s','o','then0'),exec('o','once'),exec('s','ff','then1'),exec('ff','a','a'),exec('ff','b','b')],variables:[]};
 const owner={id:1,x:0,y:0,w:32,h:32,sequence:{...newSequence(),event:'keyDown',key:'e',graph}};applyGraph(owner.sequence);
 const player={id:99,type:'player',x:0,y:0,w:20,h:20},ctx={playing:true,mode:'2d',entities:[owner,player],player,keys:new Set()};
 for(let press=0;press<3;press++){ctx.keys=new Set(['e']);updateSequences(.016,ctx);updateSequences(.016,ctx);ctx.keys=new Set();updateSequences(.016,ctx)}
 assert.deepEqual(sequenceRuntime.messages.map(m=>m.text),['une fois','A','B','A']);
});

test('pure nodes: comparisons, logic, math, random ranges, select and text',()=>{
 const e=(op,inputs,type='number',extra={})=>evaluateDataExpression({$expr:op,type,inputs,...extra},{});
 assert.equal(e('less',{a:1,b:2},'boolean'),true);assert.equal(e('greaterEqual',{a:2,b:2},'boolean'),true);assert.equal(e('notEquals',{a:'x',b:'x'},'boolean'),false);
 assert.equal(e('or',{a:false,b:true},'boolean'),true);assert.equal(e('xor',{a:true,b:true},'boolean'),false);
 assert.equal(e('clamp',{value:12,min:0,max:10}),10);assert.equal(e('lerp',{a:0,b:10,alpha:.25}),2.5);assert.equal(e('min',{a:3,b:-1}),-1);
 assert.equal(e('abs',{value:-4}),4);assert.equal(e('modulo',{a:7,b:3}),1);assert.equal(e('power',{a:2,b:10}),1024);assert.equal(Math.round(e('sin',{value:90})),1);
 for(let i=0;i<50;i++){const r=e('randomInt',{min:1,max:3});assert.ok([1,2,3].includes(r));const f=e('randomRange',{min:2,max:4});assert.ok(f>=2&&f<=4)}
 assert.equal(e('select',{pick:false,ifTrue:'oui',ifFalse:'non'},'string'),'non');
 assert.equal(e('concat',{a:'Score : ',b:'12'},'string'),'Score : 12');assert.equal(e('toText',{value:[1,2.5,3]},'string'),'(1, 2.5, 3)');
 assert.throws(()=>e('modulo',{a:1,b:0}),/Modulo par zéro/);assert.throws(()=>e('sqrt',{value:-1}),/négatif/);
 for(const op of ['less','clamp','lerp','randomInt','select','concat','scriptField','distance'])assert.ok(dataOperations[op],op);
});

test('WarScript bridge: a Blueprint writes a field, calls a method with its result, and reads a field',()=>{
 const fields={health:10,label:'ok'},calls=[];
 setBlueprintScriptApi({find:()=>true,getField:(id,script,name)=>{assert.equal(script,'Player');return fields[name]},setField:(id,script,name,v)=>{fields[name]=v},call:(id,script,name,args)=>{calls.push([id,script,name,args]);return 42}});
 const read=data('r','scriptField',{script:'Player',field:'health'}),self=data('self','entity',{role:'self',valueType:'object'});
 const {owner,messages}=run([act('set','setScriptField',{script:'Player',field:'health',valueType:'number',value:'25'}),act('call','callScriptMethod',{script:'Player',method:'Heal',value:5,resultKey:'res'}),read,self,data('t','toText'),act('m','message',{value:''})],
  [exec('event','set'),exec('set','call'),exec('call','m'),wire('self','value','r','object'),wire('r','value','t','value'),wire('t','value','m','value')]);
 assert.equal(fields.health,25);assert.deepEqual(calls,[[1,'Player','Heal',[5]]]);assert.equal(owner.sequenceLocal.res,42);assert.deepEqual(messages,['25']);
 setBlueprintScriptApi(null);
 const missing=run([act('set','setScriptField',{script:'Player',field:'health',valueType:'number',value:'1'})],[exec('event','set')]);
 assert.ok(missing.trace.some(t=>t.status==='error'&&/WarScript n’est pas démarré/.test(t.message)));
 const bad=run([act('set','setScriptField',{script:'Player-1',field:'health',valueType:'number',value:'1'})],[exec('event','set')]);
 assert.ok(bad.trace.some(t=>/Script invalide/.test(t.message)));
});

test('graphs saved before lot 1 compile exactly as before; validation scans loop bodies',()=>{
 const old={version:3,nodes:[ev,act('a','message',{value:'A'}),{id:'c',kind:'condition',x:0,y:0,conditions:[{type:'always'}]},act('b','message',{value:'B'})],links:[exec('event','a'),exec('a','c'),exec('c','b','true')],variables:[]};
 assert.deepEqual(compileGraph(old).instructions.map(s=>s.type),['message','branch']);
 const looped={...newSequence(),event:'start',graph:{version:3,nodes:[ev,act('f','forLoop',{first:0,last:1}),act('x','unknownThing')],links:[exec('event','f'),exec('f','x','body')],variables:[]}};applyGraph(looped);
 const project=freshGameProject(),report=inspectBlueprintGame([{id:1,name:'O',x:0,y:0,w:32,h:32,sequence:looped}],{project,requirePlayer:false});
 assert.ok(JSON.stringify(report).includes('Instruction inconnue : unknownThing'),JSON.stringify(report).slice(0,300));
});
