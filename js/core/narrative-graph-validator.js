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

// Isolated authoring session. Invalid intermediate graphs remain editable;
// diagnostics are exposed separately and no runtime state is changed.
export function createNarrativeGraphEditor(initial){
 const clone=value=>JSON.parse(JSON.stringify(value));
 if(!obj(initial)||initial.schema!=='warlike.narrative.graph.v1'||!Array.isArray(initial.nodes)||!Array.isArray(initial.connections))throw new Error('Unsupported narrative graph');
 let graph=clone(initial);
 const past=[],future=[];
 const save=next=>{past.push(graph);if(past.length>100)past.shift();graph=next;future.length=0;};
 const edit=fn=>{const next=clone(graph);if(fn(next)===false)return false;save(next);return true;};
 return {
  snapshot:()=>clone(graph),
  diagnostics:()=>validateNarrativeGraph(graph),
  addNode:node=>edit(g=>{if(!obj(node)||!id(node.id)||!types.has(node.type)||g.nodes.some(n=>n.id===node.id)||g.nodes.length>=10000)return false;g.nodes.push(clone(node));return true;}),
  updateNode:(nodeId,patch)=>edit(g=>{const n=g.nodes.find(n=>n.id===nodeId);if(!n||!obj(patch)||Object.keys(patch).some(k=>!key(k)||k==='id'||k==='type'))return false;Object.assign(n,clone(patch));return true;}),
  removeNode:nodeId=>edit(g=>{if(nodeId===g.entryId||!g.nodes.some(n=>n.id===nodeId))return false;g.nodes=g.nodes.filter(n=>n.id!==nodeId);g.connections=g.connections.filter(e=>e.from!==nodeId&&e.to!==nodeId);return true;}),
  connect:(from,to,port=null)=>edit(g=>{const a=g.nodes.find(n=>n.id===from),b=g.nodes.find(n=>n.id===to);if(!a||!b||a.type==='end'||b.type==='start'||(port!==null&&!id(port))||g.connections.length>=50000||g.connections.some(e=>e.from===from&&(e.port??null)===port))return false;g.connections.push({from,to,port});return true;}),
  disconnect:(from,port=null)=>edit(g=>{const count=g.connections.length;g.connections=g.connections.filter(e=>!(e.from===from&&(e.port??null)===port));return count!==g.connections.length;}),
  undo:()=>{if(!past.length)return false;future.push(graph);graph=past.pop();return true;},
  redo:()=>{if(!future.length)return false;past.push(graph);graph=future.pop();return true;}
 };
}

// Preview is a sandbox: signals are recorded, not dispatched, and all data is copied.
// Port convention: null for sequential flow, "true"/"false" for conditions,
// "choice:0" through "choice:5" for choice indices.
export function createNarrativeGraphPreview(initial,{flags={},relationships={},context={},tension=0}={}){
 const clone=v=>JSON.parse(JSON.stringify(v));
 const g=clone(initial);
 if(!validateNarrativeGraph(g).valid)throw new Error('Invalid narrative graph');
 const nodes=new Map(g.nodes.map(n=>[n.id,n])),outputs=new Map();
 for(const e of g.connections){
  const n=nodes.get(e.from),port=e.port??null;
  const allowed=n.type==='condition'?['true','false']:n.type==='choice'?n.choices.map((_,i)=>'choice:'+i):n.type==='end'?[]:[null];
  if(!allowed.includes(port)||nodes.get(e.to).type==='start')throw new Error('Invalid preview port: '+e.from);
  if(!outputs.has(e.from))outputs.set(e.from,new Map());
  if(outputs.get(e.from).has(port))throw new Error('Ambiguous preview port: '+e.from);
  outputs.get(e.from).set(port,e.to);
 }
 const clean=v=>Object.fromEntries(Object.entries(obj(v)?v:{}).filter(([k,x])=>key(k)&&scalar(x)));
 const baseline={flags:clean(flags),relationships:clean(relationships),context:clean(context),tension:Number.isFinite(tension)?tension:0};
 let state,current,status,signals,steps,error;
 const reset=()=>{state=clone(baseline);current=g.entryId;status='ready';signals=[];steps=0;error=null;};
 const fail=reason=>{status='error';error=reason;};
 const follow=port=>{const target=outputs.get(current)?.get(port);if(!target){fail('missing-output:'+current);return;}current=target;status='ready';};
 const read=(record,k)=>Object.hasOwn(record,k)?record[k]:undefined;
 const condition=c=>{
  if(c.type==='flag')return read(state.flags,c.key)===c.value;
  if(c.type==='context')return read(state.context,c.key)===c.value;
  if(c.type==='relationship'){const v=read(state.relationships,c.key);return (Number.isFinite(v)?v:0)>=c.value;}
  return state.tension>=c.value;
 };
 const snapshot=()=>clone({node:nodes.get(current),status,state,signals,steps,error});
 const run=()=>{
  if(status!=='ready')return snapshot();
  for(let i=0;i<256;i++){
   if(++steps>10000){fail('preview-step-limit');break;}
   const n=nodes.get(current);
   if(n.type==='dialogue'||n.type==='choice'){status=n.type;break;}
   if(n.type==='end'){status='ended';break;}
   if(n.type==='variable')state.flags[n.key]=n.value;
   if(n.type==='signal')signals.push(n.signal);
   follow(n.type==='condition'?String(condition(n.condition)):null);
   if(status==='error')break;
   if(i===255)fail('automatic-transition-limit');
  }
  return snapshot();
 };
 reset();
 return {snapshot,start:run,reset:()=>{reset();return run();},
  advance:()=>{if(status==='dialogue'){follow(null);return run();}return snapshot();},
  choose:index=>{if(status==='choice'&&Number.isInteger(index)&&index>=0&&index<nodes.get(current).choices.length){follow('choice:'+index);return run();}return snapshot();}
 };
}

// Adapter for the existing dialogue action payload. Host owns actual dispatch;
// preview signals must never be emitted into a live session.
export function narrativePreviewDialogue(snapshot){
 if(!obj(snapshot)||!obj(snapshot.node))return null;
 const n=snapshot.node;
 if(snapshot.status==='dialogue'&&n.type==='dialogue'){
  return {speaker:typeof n.speaker==='string'?n.speaker.slice(0,80):'',text:n.text,signal:'dialogue:closed',choices:[]};
 }
 if(snapshot.status==='choice'&&n.type==='choice'){
  return {speaker:typeof n.speaker==='string'?n.speaker.slice(0,80):'',text:typeof n.text==='string'?n.text.slice(0,1200):'',signal:'dialogue:closed',choices:n.choices.map((c,i)=>({label:c.label,signal:'narrative:choice:'+i}))};
 }
 return null;
}
// A stale callback must not advance a different node. Host supplies the
// current preview and the node ID captured when displaying its dialogue.
export function respondToNarrativePreview(preview,nodeId,index=-1){
 const current=preview.snapshot();
 if(current.node?.id!==nodeId)return {accepted:false,snapshot:current};
 if(current.status==='dialogue'&&index===-1)return {accepted:true,snapshot:preview.advance()};
 if(current.status==='choice'&&Number.isInteger(index)&&index>=0&&index<current.node.choices.length)return {accepted:true,snapshot:preview.choose(index)};
 return {accepted:false,snapshot:current};
}

// Host-owned, isolated narrative command contract. No global session and no
// live event dispatch. The WarScript host must supply a trusted graph resolver.
export function createNarrativeCommandHost(resolveGraph){
 if(typeof resolveGraph!=='function')throw new Error('Graph resolver required');
 let preview=null;
 const requireSession=()=>{if(!preview)throw new Error('No active narrative session');return preview;};
 const arity=(args,n)=>{if(!Array.isArray(args)||args.length!==n)throw new Error('Invalid narrative arguments');};
 return {call(name,args=[]){
  switch(name){
   case 'Narrative.Start':{
    arity(args,1);if(!id(args[0]))throw new Error('Invalid graph ID');
    const graph=resolveGraph(args[0]);if(!graph)throw new Error('Narrative graph not found');
    const next=createNarrativeGraphPreview(graph);const result=next.start();preview=next;return result.status;
   }
   case 'Narrative.Advance':arity(args,0);return requireSession().advance().status;
   case 'Narrative.Choose':arity(args,1);if(!Number.isInteger(args[0])||args[0]<0||args[0]>5)throw new Error('Invalid choice index');return requireSession().choose(args[0]).status;
   case 'Narrative.GetFlag':case 'Narrative.GetRelationship':{
    arity(args,1);if(!key(args[0]))throw new Error('Invalid narrative key');
    const values=requireSession().snapshot().state[name==='Narrative.GetFlag'?'flags':'relationships'];
    return Object.hasOwn(values,args[0])?values[args[0]]:name==='Narrative.GetFlag'?null:0;
   }
   case 'Narrative.IsActive':arity(args,0);return preview!==null&&!['ended','error'].includes(preview.snapshot().status);
   case 'Narrative.Stop':arity(args,0);preview=null;return null;
   default:throw new Error('Unknown narrative command');
  }
 },snapshot:()=>preview?.snapshot()??null};
}
