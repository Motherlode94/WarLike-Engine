// A bounded execution graph compiled into the shared sequence runtime.
export {variableTypes,coerceVariable} from './blueprint-types.js';
import {inspectDataGraph,compileDataInputs} from './blueprint-ports.js';
import {execOutputs,execInputs,controlInput,isFlowType,compileFlowNode} from './blueprint-flow.js';
export const graphPort=edge=>edge.port||'next';
export function createGraph(sequence={}){
 const nodes=[{id:'event',kind:'event',x:48,y:150,event:sequence.event||'interact'}],links=[];
 let serial=0;
 const chain=(steps,from,port='next',x=340,y=150)=>{
  let previous=from,output=port;
  for(const [i,step] of (Array.isArray(steps)?steps:[]).entries()){if(serial>=128)throw Error('128 nœuds maximum par graphe.');if(step.type==='branch'){const id='condition'+(++serial);nodes.push({id,kind:'condition',x,y,conditions:structuredClone(step.conditions||[]),conditionMode:step.conditionMode||'all'});links.push({from:previous,to:id,port:output});const tail=steps.slice(i+1);chain([...(step.thenInstructions||[]),...tail],id,'true',x+280,y);chain([...(step.elseInstructions||[]),...tail],id,'false',x+280,y+230);return}const id='action'+(++serial);nodes.push({id,kind:'action',x,y,action:structuredClone(step)});links.push({from:previous,to:id,port:output});previous=id;output='next';x+=280}
 };
 if(sequence.branches?.length){
  let previous='event',port='next';
  for(const [i,branch] of sequence.branches.entries()){
   const id='condition'+(++serial),x=340+i*280,y=150+i*230;
   nodes.push({id,kind:'condition',x,y,conditions:structuredClone(branch.conditions||[]),conditionMode:branch.conditionMode||'all'});
   links.push({from:previous,to:id,port});chain(branch.instructions,id,'true',x+280,y);previous=id;port='false';
  }
  chain(sequence.elseInstructions,previous,'false',340+sequence.branches.length*280,150+sequence.branches.length*230);
 }else chain(sequence.instructions,'event');
 return {version:2,nodes,links,variables:[]};
}
// Detailed diagnostics: every issue carries the node it concerns so the editor can highlight it.
export function inspectGraphDetailed(graph){
 const issues=[],seen=new Set(),add=(message,nodeId=null)=>{const key=message+'|'+nodeId;if(!seen.has(key)){seen.add(key);issues.push({message,nodeId})}};
 if(!graph||!Array.isArray(graph.nodes)||!Array.isArray(graph.links))return [{message:'Graphe invalide',nodeId:null}];
 if(graph.nodes.length>128||graph.links.length>256)return [{message:'Graphe trop volumineux (128 nœuds maximum)',nodeId:null}];
 const ids=new Set(),byId=new Map();
 for(const node of graph.nodes){
  if(!node||typeof node.id!=='string'||ids.has(node.id)||!['event','action','condition','data'].includes(node.kind)){add('Nœud invalide ou ID dupliqué',typeof node?.id==='string'?node.id:null);continue}
  ids.add(node.id);byId.set(node.id,node);
 }
 const events=graph.nodes.filter(n=>n?.kind==='event');if(events.length!==1)add('Un seul nœud Event est nécessaire',events[1]?.id??null);
 const outputs=new Set(),inbound=new Map(),edges=new Map();
 for(const edge of graph.links.filter(e=>e?.kind!=='data')){
  const node=byId.get(edge?.from),port=graphPort(edge||{}),key=edge?.from+':'+port;
  if(node?.kind==='data'||byId.get(edge?.to)?.kind==='data'||!ids.has(edge?.from)||!ids.has(edge?.to)||edge.from===edge.to||outputs.has(key)||!execOutputs(node).some(o=>o.port===port)){add('Connexion invalide ou sortie déjà utilisée',ids.has(edge?.from)?edge.from:null);continue}
  if(byId.get(edge.to)?.kind==='event'){add('Event ne peut pas recevoir de connexion',edge.from);continue}
  if(!execInputs(byId.get(edge.to)).some(i=>i.port===(edge.toPort||'in'))){add('Entrée d’exécution inconnue : '+String(edge.toPort),edge.to);continue}
  outputs.add(key);inbound.set(edge.to,(inbound.get(edge.to)||0)+1);
  // Gate Open / Close / Toggle and Do Once Reset only change a state: the chain stops there (no loop).
  const list=edges.get(edge.from)||[];list.push({to:edge.to,through:!controlInput(byId.get(edge.to),edge.toPort)});edges.set(edge.from,list);
 }
 for(const node of graph.nodes)if(node?.kind!=='event'&&node?.kind!=='data'&&!inbound.has(node?.id))add('Graphe déconnecté : relie toutes les actions et conditions à Event',node?.id??null);
 const visiting=new Set(),visited=new Set();
 const visit=id=>{if(visiting.has(id)){add('Boucle de connexion détectée',id);return}if(visited.has(id))return;visiting.add(id);for(const next of edges.get(id)||[]){if(next.through)visit(next.to);else visited.add(next.to)}visiting.delete(id);visited.add(id)};
 if(events[0])visit(events[0].id);
 for(const id of ids)if(byId.get(id)?.kind!=='data'&&!visited.has(id))add('Graphe déconnecté : certains nœuds ne sont pas exécutables',id);
 issues.push(...inspectDataGraph(graph));
 return issues;
}
export function inspectGraph(graph){return [...new Set(inspectGraphDetailed(graph).map(issue=>issue.message))]}
export function compileGraph(graph,{nodeIds=false}={}){
 const errors=inspectGraph(graph);if(errors.length)throw Error(errors.join(' · '));
 const byId=new Map(graph.nodes.map(node=>[node.id,node]));
 const nextEdge=(id,port='next')=>graph.links.find(edge=>edge.kind!=='data'&&edge.from===id&&graphPort(edge)===port);
 let expanded=0;
 const compile=edge=>{
  const steps=[];let id=edge?.to,entry=edge?.toPort||'in';
  const follow=e=>{id=e?.to;entry=e?.toPort||'in'};
  while(id){
   if(++expanded>1024)throw Error('Graphe trop complexe après compilation ; sépare les comportements.');
   const node=byId.get(id);
   if(node.kind==='condition'){
    const branch={type:'branch',conditions:[...structuredClone(node.conditions||[]),...compileDataInputs(graph,node).conditions],conditionMode:node.conditionMode||'all',thenInstructions:compile(nextEdge(id,'true')),elseInstructions:compile(nextEdge(id,'false'))};
    if(node.breakpoint)branch.breakpoint=true;if(nodeIds)branch._nodeId=id;steps.push(branch);return steps;
   }
   const action={...structuredClone(node.action||{type:'message',value:'Action'}),...compileDataInputs(graph,node).action};if(node.breakpoint)action.breakpoint=true;if(nodeIds)action._nodeId=id;
   // Sequence, loops, Do Once, Flip Flop: each output compiles into the instruction; the chain may go on after « Completed ».
   if(isFlowType(action.type)){const from=id,flow=compileFlowNode(node,action,compile,port=>nextEdge(from,port),entry);steps.push(flow.instruction);if(!flow.continueWith)return steps;follow(nextEdge(from,flow.continueWith));continue}
   steps.push(action);follow(nextEdge(id));
  }
  return steps;
 };
 const event=graph.nodes.find(node=>node.kind==='event');
 return {event:event.event||'interact',instructions:compile(nextEdge(event.id))};
}
export function applyGraph(sequence){
 const compiled=compileGraph(sequence.graph,{nodeIds:true});sequence.event=compiled.event;sequence.instructions=compiled.instructions;delete sequence.branches;delete sequence.elseInstructions;return sequence;
}
