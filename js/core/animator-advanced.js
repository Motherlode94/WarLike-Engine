// Freeform 2D blending: barycentric weights inside the closest local triangle,
// projected edge weights outside the convex hull. Exact control points are exact.
const normalizedWeights=values=>{const kept=values.filter(p=>p.weight>1e-8),total=kept.reduce((sum,p)=>sum+p.weight,0);return total>0?kept.map(p=>({...p,weight:p.weight/total})):[];};
export function blendSamples2d(points,x,y){
 // Compute each distance once per query. Stable sorting preserves authored tie order.
 const ranked=points.map(point=>({point,distance:(point.x-x)**2+(point.y-y)**2})).sort((a,b)=>a.distance-b.distance);
 if(!ranked.length)return [];
 if(ranked[0].distance<1e-12||ranked.length===1)return [{clip:ranked[0].point.clip,weight:1}];
 let best=null;
 for(let i=0;i<ranked.length;i++)for(let j=i+1;j<ranked.length;j++)for(let k=j+1;k<ranked.length;k++){
  const ra=ranked[i],rb=ranked[j],rc=ranked[k],score=ra.distance+rb.distance+rc.distance;
  // Only a strictly better score can replace the existing triangle.
  if(best&&!(score<best.score))continue;
  const a=ra.point,b=rb.point,c=rc.point,det=(b.y-c.y)*(a.x-c.x)+(c.x-b.x)*(a.y-c.y);
  if(Math.abs(det)<1e-10)continue;
  const u=((b.y-c.y)*(x-c.x)+(c.x-b.x)*(y-c.y))/det,v=((c.y-a.y)*(x-c.x)+(a.x-c.x)*(y-c.y))/det,w=1-u-v;
  if(Math.min(u,v,w)<-1e-8)continue;
  best={score,values:[{clip:a.clip,weight:Math.max(0,u)},{clip:b.clip,weight:Math.max(0,v)},{clip:c.clip,weight:Math.max(0,w)}]};
 }
 if(best)return normalizedWeights(best.values);
 // Keep the original edge traversal and tie-breaking for points outside the hull.
 let edge;
 for(let i=0;i<points.length;i++)for(let j=i+1;j<points.length;j++){const a=points[i],b=points[j],dx=b.x-a.x,dy=b.y-a.y,length=dx*dx+dy*dy;if(!length)continue;const t=Math.max(0,Math.min(1,((x-a.x)*dx+(y-a.y)*dy)/length)),d=(x-a.x-t*dx)**2+(y-a.y-t*dy)**2;if(!edge||d<edge.d||d===edge.d&&length<edge.length)edge={d,length,values:[{clip:a.clip,weight:1-t},{clip:b.clip,weight:t}]};}
 return edge?normalizedWeights(edge.values):[{clip:ranked[0].point.clip,weight:1}];
}
export function machineAncestors(graph,stateId){const result=[],seen=new Set();let id=graph.states.find(s=>s?.id===stateId)?.machineId;while(id&&!seen.has(id)){seen.add(id);result.push(id);id=(Array.isArray(graph.machines)?graph.machines:[]).find(m=>m?.id===id)?.parentId}return result;}
// Resolve an authored default entry, or select the first matching conditional Entry
// for each visited sub-machine. The predicate is optional: editing/validation still
// resolves the stable default, and old graphs keep their original behaviour.
export function resolveMachineState(graph,id,accept=null){
 const seen=new Set(),machines=Array.isArray(graph.machines)?graph.machines:[];
 while(typeof id==='string'&&id.startsWith('@')){
  if(seen.has(id))return null;seen.add(id);
  const machine=machines.find(m=>m&&'@'+m.id===id);
  if(!machine)return null;
  const entry=accept&&Array.isArray(machine.entryTransitions)?machine.entryTransitions.find(rule=>rule&&accept(rule)):null;
  id=entry?entry.to:machine.entry;
 }
 return graph.states.some(s=>s?.id===id)?id:null;
}
export function machineEntryTargets(graph,machineId){
 return [...graph.states.filter(s=>s?.machineId===machineId).map(s=>({value:s.id,label:s.name||s.id})),...(Array.isArray(graph.machines)?graph.machines:[]).filter(m=>m?.parentId===machineId).map(m=>({value:'@'+m.id,label:'▱ '+(m.name||m.id)}))];
}
// Exit is an instantaneous routing node, never an animated state. The serialized
// transition retains its actual destination for existing runtime and scripting APIs.
export function machineExitTargets(graph,machineId){
 const machines=Array.isArray(graph.machines)?graph.machines:[],machine=machines.find(m=>m?.id===machineId);
 if(!machine)return [];
 const parent=machine.parentId||null;
 return [...graph.states.filter(s=>s&&(s.machineId||null)===parent).map(s=>({value:s.id,label:s.name||s.id})),...machines.filter(m=>m&&m.id!==machineId&&(m.parentId||null)===parent).map(m=>({value:'@'+m.id,label:'▱ '+(m.name||m.id)}))];
}
export function inspectMachineExit(graph,t){
 if(t?.exitMachineId==null)return [];
 if(typeof t.exitMachineId!=='string'||!machineAncestors(graph,t.from).includes(t.exitMachineId)||!machineExitTargets(graph,t.exitMachineId).some(x=>x.value===t.to))return ['Transition Exit invalide : état source interne et destination dans la machine parente requis.'];
 return [];
}
const validEntryCondition=(graph,c)=>!!c&&typeof c.parameter==='string'&&/^[-a-zA-Z0-9_]{1,40}$/.test(c.parameter)&&!['__proto__','constructor','prototype'].includes(c.parameter)&&!(Array.isArray(graph.parameters)&&graph.parameters.some(p=>p?.name===c.parameter&&p.type==='trigger'))&&['==','!=','>','>=','<','<='].includes(c.operator||'==')&&['number','string','boolean'].includes(typeof c.value)&&(typeof c.value!=='number'||Number.isFinite(c.value));
export function inspectMachineEntries(graph,machine){
 if(machine.entryTransitions==null)return [];
 if(!Array.isArray(machine.entryTransitions)||machine.entryTransitions.length>32)return ['32 transitions Entry maximum par sous-machine.'];
 const targets=new Set(machineEntryTargets(graph,machine.id).map(t=>t.value));
 if(machine.entryTransitions.some(rule=>!rule||!targets.has(rule.to)||!Array.isArray(rule.conditions)||!rule.conditions.length||rule.conditions.length>12||rule.conditions.some(c=>!validEntryCondition(graph,c))))return ['Transition Entry invalide : enfant direct et conditions non-Trigger requis.'];
 return [];
}
export function inspectMachines(graph){const errors=[],machines=graph.machines||[];if(!Array.isArray(machines)||machines.length>16)return ['16 sous-machines maximum.'];const ids=new Set();for(const machine of machines){if(!machine||typeof machine.id!=='string'||!/^[-a-zA-Z0-9_]{1,40}$/.test(machine.id)||ids.has(machine.id)){errors.push('Identifiant de sous-machine invalide.');continue}ids.add(machine.id);}
 for(const machine of machines){if(!machine)continue;if(machine.parentId&&!ids.has(machine.parentId))errors.push('Sous-machine parente absente.');let current=machine,visited=new Set();while(current){if(visited.has(current.id)){errors.push('Sous-machines cycliques.');break}visited.add(current.id);current=machines.find(m=>m?.id===current.parentId);}const entry=resolveMachineState(graph,'@'+machine.id);if(!entry||!machineAncestors(graph,entry).includes(machine.id))errors.push('Entrée de sous-machine hors de son groupe.');errors.push(...inspectMachineEntries(graph,machine));}
 for(const state of graph.states)if(state?.machineId&&!ids.has(state.machineId))errors.push('Sous-machine de l’état absente.');for(const t of Array.isArray(graph.transitions)?graph.transitions:[])errors.push(...inspectMachineExit(graph,t));return [...new Set(errors)];}
export const transitionOrigins=['none','current','next','currentThenNext','nextThenCurrent'];

// Editor navigation only: project a state or machine endpoint onto the current
// level. An endpoint outside the viewed machine uses the parent gateway.
export function animatorMachineView(graph,scope=null){
 const machines=Array.isArray(graph.machines)?graph.machines:[],byId=new Map(machines.filter(Boolean).map(m=>[m.id,m]));
 const valid=scope===null||scope===''||byId.has(scope),level=valid?scope:null;
 const chain=[],seen=new Set();let id=level;
 while(id&&byId.has(id)&&!seen.has(id)){seen.add(id);const m=byId.get(id);chain.unshift(m);id=m.parentId;}
 const directStates=level===null?graph.states:graph.states.filter(s=>(s.machineId||'')===level);
 const children=level===null?machines:machines.filter(m=>(m.parentId||'')===level);
 function project(endpoint){
  if(typeof endpoint!=='string')return null;
  const isMachine=endpoint.startsWith('@'),machine=isMachine?byId.get(endpoint.slice(1)):null,leaf=isMachine?null:graph.states.find(s=>s.id===endpoint);
  if(!machine&&!leaf)return null;
  if(level===null)return endpoint;
  if(machine?.id===level)return '$parent';
  if(leaf&&(leaf.machineId||'')===level)return endpoint;
  let cursor=machine?.id||leaf?.machineId,visited=new Set();
  while(cursor&&byId.has(cursor)&&!visited.has(cursor)){visited.add(cursor);const m=byId.get(cursor);if((m.parentId||'')===level)return '@'+m.id;if(cursor===level)break;cursor=m.parentId;}
  return '$parent';
 }
 return {level,chain,directStates,children,project};
}

// Editor helpers use the actual serialized layer graph, not a second UI model.
export function animatorLayerGraph(layer){return layer?.stateMachine??(Array.isArray(layer?.states)?layer:null)}
export function createAnimatorLayerMachine(layer={},duration=1){
 if(animatorLayerGraph(layer))throw Error('Cette couche possède déjà une machine.');
 const clip=typeof layer.clip==='string'?layer.clip:'',id='entry-state';
 return {entry:id,states:[{id,name:clip||'New State',clip,...(!clip?{motionNone:true}:{}),loop:layer.loop!==false,speed:1,duration:Number.isFinite(duration)?Math.max(.05,Math.min(3600,duration)):1,...(Number.isFinite(layer.offset)&&layer.offset>0?{cycleOffset:Math.min(1,layer.offset)}:{}),x:240,y:160,events:[]}],transitions:[],machines:[]};
}
export function animatorLayerName(controller,index){return index<0?'Base Layer':String(controller.layers?.[index]?.name||'Layer '+(index+1))}
export function uniqueAnimatorLayerName(controller,name,except=-1){
 if(typeof name!=='string'||!name.trim()||name.trim().length>80)return false;
 const key=name.trim().toLowerCase();return key!=='base layer'&&!(controller.layers||[]).some((_,i)=>i!==except&&animatorLayerName(controller,i).toLowerCase()===key);
}
