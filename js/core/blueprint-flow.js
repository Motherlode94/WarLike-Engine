// @ts-check
// Unreal-style flow control nodes for Blueprint graphs: Sequence, For Loop, While Loop, For Each (objects with a
// tag), Do Once and Flip Flop. They are action nodes with several execution outputs and, for some, data outputs
// (the loop Index, the current Element, Is A).
//
// Compiled form: the node becomes one instruction whose `flow` holds the compiled steps of each output; the steps
// after « Completed » follow it in the same list. At run time a loop puts its body in front of a hidden marker
// (_loopNext) that advances the loop: a loop therefore shares the Blueprint budget (256 actions per frame) and
// a long loop continues on the next frames instead of freezing the game. MAX_LOOP_ITERATIONS stops a runaway
// While Loop with an explicit error, as Unreal's « Infinite loop detected ».
export const FLOW_TYPES=Object.freeze(['sequenceFlow','forLoop','whileLoop','forEachWithTag','doOnce','flipFlop','gate','forEachArray','castTo']);
export const MAX_LOOP_ITERATIONS=10000;
export const MAX_SEQUENCE_OUTPUTS=6;
export const isFlowType=(/** @type {any} */type)=>FLOW_TYPES.includes(type);
const count=(/** @type {any} */action)=>Math.min(MAX_SEQUENCE_OUTPUTS,Math.max(2,Math.trunc(Number(action?.value))||2));
/**
 * Execution outputs of a node, with their label. A condition has Oui / Non, an action « next ».
 * @param {any} node @returns {{port:string,label:string}[]}
 */
export function execOutputs(node){
 if(!node||node.kind==='data')return [];
 if(node.kind==='condition')return [{port:'true',label:'Oui'},{port:'false',label:'Non'}];
 const type=node.kind==='action'?node.action?.type:null;
 switch(type){
  case 'sequenceFlow':return Array.from({length:count(node.action)},(_,i)=>({port:'then'+i,label:'Then '+i}));
  case 'forLoop':case 'whileLoop':case 'forEachWithTag':return [{port:'body',label:'Loop Body'},{port:'completed',label:'Completed'}];
  case 'doOnce':return [{port:'next',label:'Completed'}];
  case 'flipFlop':return [{port:'a',label:'A'},{port:'b',label:'B'}];
  case 'gate':return [{port:'next',label:'Exit'}];
  case 'forEachArray':return [{port:'body',label:'Loop Body'},{port:'completed',label:'Completed'}];
  case 'castTo':return [{port:'succeeded',label:'Cast Succeeded'},{port:'failed',label:'Cast Failed'}];
 }
 return [{port:'next',label:''}];
}
/**
 * Execution inputs. Most nodes have one (« in »). Gate: Enter, Open, Close, Toggle; Do Once: in and Reset.
 * Entering through Open / Close / Toggle / Reset changes the node's state and goes no further.
 * @param {any} node @returns {{port:string,label:string}[]}
 */
export function execInputs(node){
 if(!node||node.kind==='data'||node.kind==='event')return [];
 switch(node.kind==='action'?node.action?.type:null){
  case 'gate':return [{port:'in',label:'Enter'},{port:'open',label:'Open'},{port:'close',label:'Close'},{port:'toggle',label:'Toggle'}];
  case 'doOnce':return [{port:'in',label:''},{port:'reset',label:'Reset'}];
 }
 return [{port:'in',label:''}];
}
/** An exec input that only changes state (no chain continues from the node through it). @param {any} node @param {string} port */
export const controlInput=(node,port)=>!!port&&port!=='in'&&execInputs(node).some(i=>i.port===port);
/** Data outputs of a flow node. @param {any} node @returns {{name:string,type:string}[]} */
export function flowDataOutputs(node){
 switch(node?.kind==='action'?node.action?.type:null){
  case 'forLoop':return [{name:'index',type:'number'}];
  case 'forEachWithTag':return [{name:'element',type:'object'},{name:'index',type:'number'}];
  case 'flipFlop':return [{name:'isA',type:'boolean'}];
  case 'forEachArray':{const t=node.action?.valueType;return [{name:'element',type:['number','boolean','string','object'].includes(t)?t:'number'},{name:'index',type:'number'}]}
  case 'castTo':return [{name:'object',type:'object'}];
 }
 return [];
}
/** Local variable that carries a flow node's data output. @param {string} nodeId @param {string} port */
export const flowKey=(nodeId,port)=>'flow:'+nodeId+':'+port;

/**
 * Compiles a flow node. `compile(nodeId)` compiles a chain, `next(port)` gives the node after an output.
 * Returns the instruction and the port whose chain continues after it (null: the chain ends here).
 * `entry` is the input the chain arrived through (Gate: in / open / close / toggle; Do Once: in / reset).
 * @param {any} node @param {any} action instruction already built (fields, data inputs, debug id)
 * @param {(edge:any)=>any[]} compile @param {(port:string)=>any} next @param {string} [entry]
 */
export function compileFlowNode(node,action,compile,next,entry='in'){
 const id=node.id,key=(/** @type {string} */p)=>flowKey(id,p);
 if(action.type==='gate'&&entry!=='in')return {instruction:{...action,type:'gateControl',op:entry,flowKeys:{state:'flow:'+id+':open'}},continueWith:null};
 if(action.type==='doOnce'&&entry==='reset')return {instruction:{...action,type:'doOnceReset',flowKeys:{state:'flow:'+id+':done'}},continueWith:null};
 switch(action.type){
  case 'sequenceFlow':return {instruction:{...action,flow:{outs:execOutputs(node).map(o=>compile(next(o.port)))}},continueWith:null};
  case 'gate':return {instruction:{...action,flowKeys:{state:'flow:'+id+':open'},flow:{body:compile(next('next'))}},continueWith:null};
  case 'forEachArray':return {instruction:{...action,flowKeys:{index:key('index'),element:key('element')},flow:{body:compile(next('body'))}},continueWith:'completed'};
  case 'castTo':return {instruction:{...action,flowKeys:{object:key('object')},flow:{a:compile(next('succeeded')),b:compile(next('failed'))}},continueWith:null};
  case 'forLoop':return {instruction:{...action,flowKeys:{index:key('index')},flow:{body:compile(next('body'))}},continueWith:'completed'};
  case 'whileLoop':return {instruction:{...action,flowKeys:{},flow:{body:compile(next('body'))}},continueWith:'completed'};
  case 'forEachWithTag':return {instruction:{...action,flowKeys:{index:key('index'),element:key('element')},flow:{body:compile(next('body'))}},continueWith:'completed'};
  case 'doOnce':return {instruction:{...action,flowKeys:{state:'flow:'+id+':done'},flow:{body:compile(next('next'))}},continueWith:null};
  case 'flipFlop':return {instruction:{...action,flowKeys:{isA:key('isA'),state:'flow:'+id+':state'},flow:{a:compile(next('a')),b:compile(next('b'))}},continueWith:null};
 }
 throw Error('Nœud de flux inconnu : '+String(action.type));
}

/**
 * Starts a flow instruction. `a` is the resolved instruction, `raw` the stored one (a While Loop re-reads its
 * condition from it). `insert(steps)` runs steps next; `locals` receive the data outputs; `memory` keeps the
 * state of Do Once / Flip Flop on the object (saved with its local variables).
 * @param {any} a @param {any} raw
 * @param {{insert:(steps:any[])=>void,locals:Record<string,any>,memory:Record<string,any>,taggedIds:(tag:string)=>number[],truthy:(v:any)=>boolean,cast?:(a:any)=>boolean}} env
 */
export function startFlow(a,raw,env){
 const flow=a.flow||{},clone=(/** @type {any} */steps)=>Array.isArray(steps)?structuredClone(steps):[];
 switch(a.type){
  // Each output but the last ends with a marker: a Wait in Then 0 lets Then 1 start at once (Unreal behaviour).
  case 'sequenceFlow':{const outs=flow.outs||[],group=String(a._nodeId||'seq')+':'+Math.random().toString(36).slice(2,8);env.insert(outs.flatMap((/** @type {any} */steps,/** @type {number} */i)=>[...clone(steps),...(i<outs.length-1?[{type:'_sequenceEnd',group}]:[])]));return}
  case 'gate':{const open=Object.hasOwn(env.memory,a.flowKeys.state)?env.memory[a.flowKeys.state]===true:a.startClosed!==true;env.memory[a.flowKeys.state]=open;if(open)env.insert(clone(flow.body));return}
  case 'gateControl':{const k=a.flowKeys.state,open=Object.hasOwn(env.memory,k)?env.memory[k]===true:a.startClosed!==true;env.memory[k]=a.op==='open'?true:a.op==='close'?false:!open;return}
  case 'doOnceReset':env.memory[a.flowKeys.state]=false;return;
  case 'forEachArray':{
   const items=a.array;if(!Array.isArray(items))throw Error('For Each Loop : relie un array à l’entrée array.');if(!items.length)return;
   const list=structuredClone(items);env.locals[a.flowKeys.index]=0;env.locals[a.flowKeys.element]=list[0];
   env.insert([...clone(flow.body),{type:'_loopNext',mode:'array',index:0,items:list,keys:a.flowKeys,body:flow.body||[]}]);return;
  }
  case 'castTo':{const ok=!!env.cast?.(a);if(ok)env.locals[a.flowKeys.object]=a.object;env.insert(clone(ok?flow.a:flow.b));return}
  case 'forLoop':{
   const first=Math.trunc(Number(a.first??0)),last=Math.trunc(Number(a.last??0));
   if(!Number.isFinite(first)||!Number.isFinite(last))throw Error('For Loop : First Index et Last Index sont des nombres.');
   if(last-first+1>MAX_LOOP_ITERATIONS)throw Error('For Loop : '+MAX_LOOP_ITERATIONS+' tours maximum.');
   if(last<first)return;
   env.locals[a.flowKeys.index]=first;env.insert([...clone(flow.body),{type:'_loopNext',mode:'for',index:first,last,keys:a.flowKeys,body:flow.body||[]}]);return;
  }
  case 'whileLoop':{
   if(!env.truthy(a.condition))return;
   env.insert([...clone(flow.body),{type:'_loopNext',mode:'while',turns:1,condition:raw.condition,keys:a.flowKeys,body:flow.body||[]}]);return;
  }
  case 'forEachWithTag':{
   const ids=env.taggedIds(String(a.value??'').trim());if(!ids.length)return;
   env.locals[a.flowKeys.index]=0;env.locals[a.flowKeys.element]={entityId:ids[0]};
   env.insert([...clone(flow.body),{type:'_loopNext',mode:'each',index:0,ids,keys:a.flowKeys,body:flow.body||[]}]);return;
  }
  case 'doOnce':if(env.memory[a.flowKeys.state]===true)return;env.memory[a.flowKeys.state]=true;env.insert(clone(flow.body));return;
  case 'flipFlop':{const isA=env.memory[a.flowKeys.state]!==true;env.memory[a.flowKeys.state]=isA;env.locals[a.flowKeys.isA]=isA;env.insert(clone(isA?flow.a:flow.b));return}
 }
 throw Error('Nœud de flux inconnu : '+String(a.type));
}
/**
 * The loop marker: next turn or end of the loop. `test(condition)` evaluates a While condition.
 * @param {any} marker @param {{insert:(steps:any[])=>void,locals:Record<string,any>,test:(condition:any)=>boolean}} env
 */
export function loopNext(marker,env){
 const again=(/** @type {any} */next)=>env.insert([...structuredClone(marker.body),next]);
 if(marker.mode==='for'){const index=marker.index+1;if(index>marker.last)return;env.locals[marker.keys.index]=index;again({...marker,index});return}
 if(marker.mode==='array'){const index=marker.index+1;if(index>=marker.items.length)return;env.locals[marker.keys.index]=index;env.locals[marker.keys.element]=marker.items[index];again({...marker,index});return}
 if(marker.mode==='each'){const index=marker.index+1;if(index>=marker.ids.length)return;env.locals[marker.keys.index]=index;env.locals[marker.keys.element]={entityId:marker.ids[index]};again({...marker,index});return}
 if(marker.mode==='while'){
  if(!env.test(marker.condition))return;
  if(marker.turns>=MAX_LOOP_ITERATIONS)throw Error('While Loop : boucle infinie détectée ('+MAX_LOOP_ITERATIONS+' tours). La condition ne devient jamais fausse.');
  again({...marker,turns:marker.turns+1});return;
 }
 throw Error('Boucle invalide.');
}
