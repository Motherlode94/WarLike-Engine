// Generic state graph; project callbacks supply all behavior.
export function validateStateMachine(graph){
 const errors=[],ids=new Set();
 if(!Array.isArray(graph?.states)||!Array.isArray(graph?.transitions))return ['Invalid graph'];
 for(const s of graph.states){if(typeof s?.id!=='string'||!s.id||ids.has(s.id))errors.push('Invalid or duplicate state');else ids.add(s.id)}
 if(!ids.has(graph.initial))errors.push('Missing initial state');
 for(const t of graph.transitions)if(!ids.has(t?.from)||!ids.has(t?.to)||typeof t.condition!=='string')errors.push('Invalid transition');
 return errors;
}
export function createStateMachine(graph,{condition=()=>false,onEnter=()=>{},onExit=()=>{},onUpdate=()=>{}}={}){
 const errors=validateStateMachine(graph);if(errors.length)throw Error(errors.join('; '));
 const data=structuredClone(graph);let current=null,busy=false;
 const enter=(next,context)=>{const prev=current;if(prev!==null)onExit(prev,context);current=next;onEnter(next,context)};
 return {get current(){return current},reset(context){if(busy)throw Error('Reentrant state machine');busy=true;try{enter(data.initial,context)}finally{busy=false}},
 tick(context){if(busy)throw Error('Reentrant state machine');busy=true;try{if(current===null)enter(data.initial,context);onUpdate(current,context);const next=data.transitions.find(t=>t.from===current&&condition(t.condition,context));if(next)enter(next.to,context);return current}finally{busy=false}}};
}
