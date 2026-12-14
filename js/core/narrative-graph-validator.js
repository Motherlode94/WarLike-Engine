// Generic, non-mutating authoring validator. No execution or runtime dependencies.
const types=new Set(['start','dialogue','choice','condition','signal','variable','end']);
const id=value=>typeof value==='string'&&value.trim().length>0&&value.length<=128;
const obj=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
const key=value=>id(value)&&!['__proto__','prototype','constructor'].includes(value);
const scalar=value=>typeof value==='string'||typeof value==='boolean'||Number.isFinite(value);
export function validateNarrativeGraph(graph){
 const errors=[],warnings=[];
 const fail=(code,nodeId=null)=>errors.push({code,nodeId});
 if(!obj(graph)||graph.schema!=='warlike.narrative.graph.v1'||!Array.isArray(graph.nodes)||!Array.isArray(graph.connections)){
  fail('invalid-document');return {valid:false,errors,warnings};
 }
 if(!id(graph.id))fail('invalid-graph-id');
 if(graph.nodes.length>10000||graph.connections.length>50000){fail('graph-too-large');return {valid:false,errors,warnings};}
 const nodes=new Map(),edges=new Map();
 let starts=0;
 for(const n of graph.nodes){
  if(!obj(n)||!id(n.id)){fail('invalid-node');continue;}
  if(nodes.has(n.id)){fail('duplicate-node',n.id);continue;}
  nodes.set(n.id,n);edges.set(n.id,[]);
  if(!types.has(n.type))fail('unknown-node-type',n.id);
  if(n.type==='start')starts++;
  if(n.type==='dialogue'&&(typeof n.text!=='string'||n.text.length>1200))fail('invalid-dialogue',n.id);
  if(n.type==='choice'&&(!Array.isArray(n.choices)||n.choices.length<1||n.choices.length>6||n.choices.some(c=>!obj(c)||typeof c.label!=='string'||!c.label.trim()||c.label.length>100)))fail('invalid-choices',n.id);
  if(n.type==='condition'){
   const c=n.condition;
   if(!obj(c)||!['flag','relationship','context','tensionAtLeast'].includes(c.type)||!scalar(c.value)||(c.type!=='tensionAtLeast'&&!key(c.key))||(['relationship','tensionAtLeast'].includes(c.type)&&!Number.isFinite(c.value)))fail('invalid-condition',n.id);
  }
  if(n.type==='variable'&&(!key(n.key)||!scalar(n.value)))fail('invalid-variable',n.id);
  if(n.type==='signal'&&(typeof n.signal!=='string'||!n.signal.trim()||n.signal.length>60))fail('invalid-signal',n.id);
 }
 if(starts!==1||nodes.get(graph.entryId)?.type!=='start')fail('invalid-entry');
 const seenEdges=new Map();
 for(const e of graph.connections){
  if(!obj(e)||!nodes.has(e.from)||!nodes.has(e.to)){fail('orphan-connection');continue;}
  const token=JSON.stringify([e.to,e.port??null]);
  if(!seenEdges.has(e.from))seenEdges.set(e.from,new Set());
  if(seenEdges.get(e.from).has(token)){fail('duplicate-connection',e.from);continue;}
  seenEdges.get(e.from).add(token);
  edges.get(e.from).push(e.to);
  if(nodes.get(e.from).type==='end')fail('end-has-output',e.from);
 }
 // Iterative traversal avoids recursion limits. Cycles are warnings, not errors.
 const visited=new Set(),active=new Set();
 if(nodes.has(graph.entryId)){
  const stack=[{id:graph.entryId,index:0}];visited.add(graph.entryId);active.add(graph.entryId);
  while(stack.length){
   const f=stack.at(-1),next=edges.get(f.id);
   if(f.index>=next.length){active.delete(f.id);stack.pop();continue;}
   const to=next[f.index++];
   if(active.has(to)){warnings.push({code:'cycle',nodeId:to});continue;}
   if(!visited.has(to)){visited.add(to);active.add(to);stack.push({id:to,index:0});}
  }
 }
 for(const nodeId of nodes.keys())if(!visited.has(nodeId))warnings.push({code:'unreachable-node',nodeId});
 return {valid:errors.length===0,errors,warnings};
}
