import {inspectAnimatorGraph} from './animator-graph.js';

// Editor preset for the ten-clip Tactical Pack. No change on load or during Play.
export const infantrySet={library:'warlike-weapon-animations',set:'Rifle'};
const layout={
 Idle:[1,2],Walk:[2,2],Run:[3,2],Sprint:[4,2],
 Crouch:[1,3],CrouchWalk:[2,3],TurnLeft:[0,3],TurnRight:[0,1],
 Jump:[3,0],Interact:[4,0],Hit:[0,0],Reload:[1,0],
 Aim:[1,1],Aim_Walk:[2,1],Attack:[3,1]
};
const native=Object.keys(layout).slice(0,10);
const triggers={hit:'Hit',reload:'Reload',shoot:'Attack',jump:'Jump',interact:'Interact',turnLeft:'TurnLeft',turnRight:'TurnRight'};

export function canLinkInfantry(graph){
 return graph?.states?.length===native.length&&!graph.transitions?.length&&!graph.machines?.length&&
  native.every(name=>graph.states.some(s=>s.clip===name&&!s.blend?.length&&!s.blend2d?.length&&!s.machineId))&&
  graph.states.find(s=>s.id===graph.entry)?.clip==='Idle';
}

export function linkInfantry(graph,clips){
 if(!canLinkInfantry(graph))throw Error('Le graphe ne correspond plus au modèle d’infanterie sans transitions.');
 const result=structuredClone(graph),byName=new Map(result.states.map(s=>[s.clip,s]));
 result.parameters??=[];
 for(const name of ['aim','crouch',...Object.keys(triggers)]){
  const type=name in triggers?'trigger':'bool',prior=result.parameters.find(p=>p.name===name);
  if(prior&&prior.type!==type)throw Error('Type de paramètre incompatible : '+name);
  if(!prior)result.parameters.push({name,type,default:false});
 }
 for(const [name,[column,row]] of Object.entries(layout)){
  const motion=name==='Sprint'?'Sprint_Rifle':name;
  const clip=clips.find(c=>c.name===motion);
  if(!clip||!Number.isFinite(clip.duration)||clip.duration<=0)throw Error('Animation indisponible : '+motion);
  let state=byName.get(name);
  if(!state){
   state={id:'rifle-'+name,name,speed:1,events:[]};
   result.states.push(state);byName.set(name,state);
  }
  Object.assign(state,{clip:motion,duration:clip.duration,loop:!Object.values(triggers).includes(name),x:24+column*256,y:24+row*166});
 }
 const id=name=>name==='*'?'*':byName.get(name).id;
 const when=(parameter,value,operator='==')=>({parameter,operator,value});
 const speed=(op,n)=>when('speed',n,op);
 const edge=(from,to,...conditions)=>result.transitions.push({from:id(from),to:id(to),conditions,blend:.12,interruptionSource:'next'});
 const finish=(from,to,...conditions)=>{edge(from,to,...conditions);Object.assign(result.transitions.at(-1),{hasExitTime:true,exitTime:1})};
 for(const [key,name] of Object.entries(triggers)){
  edge(key.startsWith('turn')?'Idle':'*',name,{parameter:key,operator:'trigger'});
  if(name==='Attack'||name==='Reload')finish(name,'Aim',when('aim',true));
  finish(name,'Idle');
 }
 // Hysteresis keeps small changes of speed from alternating states each frame.
 for(const from of ['Idle','Walk','Run','Sprint']){
  edge(from,from==='Idle'?'Crouch':'CrouchWalk',when('crouch',true));
  edge(from,from==='Idle'?'Aim':'Aim_Walk',when('aim',true));
 }
 for(const [slow,fast,up,down] of [['Idle','Walk',.15,.08],['Walk','Run',3.3,3],['Run','Sprint',6,5.6]]){
  edge(slow,fast,speed('>=',up));edge(fast,slow,speed('<',down));
 }
 for(const [still,moving,flag] of [['Aim','Aim_Walk','aim'],['Crouch','CrouchWalk','crouch']]){
  edge(still,'Idle',when(flag,false));edge(moving,'Walk',when(flag,false));
  edge(still,moving,speed('>=',.15));edge(moving,still,speed('<',.08));
 }
 const errors=inspectAnimatorGraph(result);
 if(errors.length)throw Error(errors.join(' · '));
 return result;
}
