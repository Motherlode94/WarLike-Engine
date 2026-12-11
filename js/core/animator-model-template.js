// Character Animator profile built from the *real* clip list of an imported GLB.
// Never silently invent missing animations: return explicit diagnostics instead.
import {inspectAnimatorGraph} from './animator-graph.js';
const LABELS={
 idle:{name:'Repos'},walk:{name:'Marche'},run:{name:'Course'},jump:{name:'Saut'},fall:{name:'Chute'},attack:{name:'Attaque'},death:{name:'Mort'}
};
// How a clip name is read: armature prefixes dropped (« Armature|Armature|TRex_Idle »), camelCase, digits,
// « _ », « - », « . » and spaces split into lower-case words.
const words=name=>String(name||'').split('|').at(-1).replace(/([a-z])([A-Z])/g,'$1 $2').replace(/([A-Za-z])(\d)/g,'$1 $2').replace(/(\d)([A-Za-z])/g,'$1 $2').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
// Each state: the words that name it (best first), words that make a clip a variant of it (carrying,
// crouched, holding a weapon, strafing…) and words that make it something else entirely. A hit
// *reaction* (HitReact, RecieveHit, Hit_Chest) is never an attack. Words common to every clip of a pack
// (« Alien », « TRex ») cost the same everywhere, so the plainest clip of each state wins.
const VARIANT=['crouch','formal','carry','holding','hold','torch','talking','talk','pistol','gun','sword','staff','spell','swim','swimming','sitting','sit','fold','arms','injured','back','left','right','strafe','aim','weapon','tall','drive','driving','wheelchair','skate','slow','ninja','push','bow','dagger','flying','fly','eating','zombie','lantern','shield','phone','rail','yes','no'];
// The weapon is what an attack is about: it does not make an attack clip a variant.
const WEAPONS=['sword','staff','dagger','bow','gun','pistol','shield'];
const RULES={
 idle:{names:['idle','stand','standing','neutral','rest','breath','breathing','wait'],not:['attack','attacking','jump','walk','run','death','hit','closed','open']},
 walk:{names:['walk','walking','stride'],not:['jump','run','attack','death','hit']},
 run:{names:['run','running','jog','sprint','gallop'],not:['jump','attack','shoot','death','hit']},
 jump:{names:['jump','leap','hop'],prefer:['start','up','begin','takeoff'],avoid:['land','landing','idle','loop','air'],not:['attack','death','hit']},
 fall:{names:['fall','falling','drop','air','airborne'],also:[['jump','loop'],['jump','idle'],['jump','air']],avoid:['land','start'],not:['attack','death','hit','to']},
 attack:{names:['attack','melee','slash','punch','strike','swing','stab','jab','kick','bite','headbutt','cross','shoot'],avoid:['run','jump','rec','recovery','combo'],not:['hit','react','recieve','receive','knockback','hurt','damage','impact','idle','attacking','aim','reload','draw','holding','hold','death']},
 death:{names:['death','die','dead','dying'],not:['hit']}
};
const NEUTRAL=new Set(['loop','cycle','fwd','forward','anim','animation','a','b','c','in','place']);
function clipScore(key,tokens){
 const rule=RULES[key];if(tokens.some(t=>rule.not?.includes(t)))return null;
 let index=rule.names.findIndex(word=>tokens.includes(word)),score;
 if(index>=0)score=100-index*3;
 else if(rule.also?.some(pair=>pair.every(word=>tokens.includes(word))))score=70;
 else return null;
 for(const t of tokens){
  if(rule.names.includes(t))continue;
  if(rule.prefer?.includes(t))score+=8;
  else if(rule.avoid?.includes(t))score-=12;
  else if(VARIANT.includes(t)&&!(key==='attack'&&WEAPONS.includes(t)))score-=20;
  else if(!NEUTRAL.has(t)&&!/^\d+$/.test(t))score-=2;
 }
 return score;
}
export function matchModelAnimationClips(clips=[]){
 const candidates=(Array.isArray(clips)?clips:[]).filter(c=>typeof(c?.name??c)==='string').map(c=>typeof c==='string'?{name:c,duration:1}:c);
 const found={};
 for(const key of Object.keys(LABELS)){
  let best=null,bestScore=-Infinity;
  for(const item of candidates){const score=clipScore(key,words(item.name));if(score!==null&&score>bestScore){best=item;bestScore=score}}
  if(best)found[key]={name:best.name,duration:Number.isFinite(best.duration)&&best.duration>.05?best.duration:1};
 }
 return found;
}
export function createCharacterAnimatorGraph(clips=[]){
 const clipsFound=matchModelAnimationClips(clips),warnings=[];
 if(!clipsFound.idle){
  const first=clips.find(c=>(typeof c==='string'?c:c?.name));
  if(!first)throw Error('Aucun clip GLB : importe un modèle animé ou crée un clip dans Squelette.');
  const name=typeof first==='string'?first:first.name;
  clipsFound.idle={name,duration:typeof first==='string'?1:first.duration||1};
  warnings.push('Aucun Idle reconnu : '+name+' utilisé comme état de repos. Vérifie son animation.');
 }
 const states=[{id:'motion',name:'Locomotion',clip:clipsFound.idle.name,loop:true,speed:1,duration:clipsFound.idle.duration,x:240,y:190,events:[]}];
 if(clipsFound.walk&&clipsFound.run){
  states[0].blend=[{clip:clipsFound.idle.name,threshold:0},{clip:clipsFound.walk.name,threshold:2.2},{clip:clipsFound.run.name,threshold:5.5}];
  states[0].parameter='speed';
 }else if(clipsFound.walk||clipsFound.run){
  const clip=clipsFound.walk||clipsFound.run;
  states[0].blend=[{clip:clipsFound.idle.name,threshold:0},{clip:clip.name,threshold:clipsFound.walk?2.2:5.5}];
  states[0].parameter='speed';
  warnings.push('Locomotion partielle : il manque '+(clipsFound.walk?'Run':'Walk')+'.');
 }else warnings.push('Locomotion sans Walk/Run : un seul clip disponible.');
 const transitions=[];
 for(const [key,y] of [['jump',10],['fall',320],['attack',470],['death',620]]){
  const clip=clipsFound[key];if(!clip){warnings.push('Clip manquant : '+LABELS[key].name);continue}
  states.push({id:key,name:LABELS[key].name,clip:clip.name,loop:key==='fall',speed:1,duration:clip.duration,x:660,y,events:[]});
  const conditions=key==='jump'?[{parameter:'grounded',operator:'==',value:false},{parameter:'vertical',operator:'>',value:0}]:
   key==='fall'?[{parameter:'grounded',operator:'==',value:false}]:
   key==='attack'?[{parameter:'attacking',operator:'==',value:true}]:
   [{parameter:'dead',operator:'==',value:true}];
  transitions.push({from:'*',to:key,conditions,blend:.16});
  if(key!=='death')transitions.push({from:key,to:'motion',conditions:key==='attack'?[{parameter:'attacking',operator:'==',value:false}]:[{parameter:'grounded',operator:'==',value:true}],hasExitTime:key==='attack',exitTime:key==='attack'?1:undefined,blend:.18});
 }
 const graph={enabled:true,entry:'motion',states,transitions,layers:[],parameters:[],profileId:'meshy-character'};
 const issues=inspectAnimatorGraph(graph);if(issues.length)throw Error('Animator généré invalide : '+issues.join(' · '));
 return {graph,warnings,mapping:clipsFound};
}

// Exact clip names only: do not rely on runtime fallback matching when authoring
// a controller against a known source library.
export function inspectAnimatorClipBindings(graph,clips){
 const issues=inspectAnimatorGraph(graph);
 if(issues.length)return issues;
 const counts=new Map();
 for(const c of clips||[]){
  if(typeof c?.name!=='string'||!Number.isFinite(c.duration)||c.duration<=0||!c.channels?.length)continue;
  counts.set(c.name,(counts.get(c.name)||0)+1);
 }
 const check=(name,where)=>{
  const count=counts.get(name)||0;
  if(count!==1)issues.push(where+' : clip '+(count?'ambigu':'absent')+' — '+name);
 };
 for(const state of graph.states){
  check(state.clip,'État '+state.id);
  for(const p of state.blend||[])check(p.clip,'Blend 1D '+state.id);
  for(const p of state.blend2d||[])check(p.clip,'Blend 2D '+state.id);
 }
 for(const [i,layer] of (graph.layers||[]).entries()){
  const own=layer.stateMachine??(Array.isArray(layer.states)?layer:null);
  if(own){for(const state of own.states){if(!state.motionNone)check(state.clip,'Couche '+i+' · état '+state.id);for(const p of [...(state.blend||[]),...(state.blend2d||[])])check(p.clip,'Couche '+i+' · blend '+state.id);}}else check(layer.clip,'Couche '+i);
  if(layer.referenceClip)check(layer.referenceClip,'Référence additive '+i);
 }
 return [...new Set(issues)];
}
// Build a neutral controller from explicit clip selections. No gameplay rules,
// inferred loop semantics or replacement of an existing authored graph.
export function createExplicitAnimatorGraph(clips,{states,entry,transitions=[],parameters=[],layers=[]}={}){
 if(!Array.isArray(states)||!states.length)throw Error('Sélection d’états requise.');
 const graph={enabled:true,entry,states:states.map((s,i)=>{
  const matches=(clips||[]).filter(c=>c?.name===s.clip&&Number.isFinite(c.duration)&&c.duration>0&&c.channels?.length);
  if(matches.length!==1)throw Error('Clip absent ou ambigu : '+s.clip);
  if(typeof s.loop!=='boolean')throw Error('Boucle explicite requise : '+s.clip);
  return {...structuredClone(s),name:s.name||s.id,duration:Math.max(.05,matches[0].duration),speed:s.speed??1,x:s.x??80+(i%4)*240,y:s.y??80+Math.floor(i/4)*150,events:structuredClone(s.events||[])};
 }),transitions:structuredClone(transitions),parameters:structuredClone(parameters),layers:structuredClone(layers)};
 const errors=inspectAnimatorClipBindings(graph,clips);
 if(errors.length)throw Error(errors.join(' · '));
 return graph;
}
