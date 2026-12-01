// Battle royale extension (3D): a zone that closes in, fighters who all fight each other,
// and the last one standing wins. It rides on the FPS extension for weapons and loot.
//   battleRoyaleZone      : on a marker; its place is the centre of the zone. Waits, shrinks,
//                           waits again… Anyone outside loses health; computer fighters
//                           walk back in. Declares the victory of the last one standing.
//   battleRoyaleCombatant : marks a fighter of the match (the player counts without it).
// Objects tagged « royale-post » are laid out on the edge of the zone: they show it.
// Variables for Blueprints: royale_alive, royale_total, royale_radius, royale_phase,
// royale_countdown, royale_outside, royale_rank. Signals: start of a shrink, end of the match.
import {damage,findPlayerActor} from './gameplay-components.js';
import {healthOf} from './ai-perception.js';

const n=(value,fallback=0)=>Number.isFinite(Number(value))?Number(value):fallback;
const clamp=(value,min,max,fallback=min)=>Math.max(min,Math.min(max,n(value,fallback)));
const on=c=>!!c&&typeof c==='object'&&c.enabled!==false;
const safeSignal=/^[a-zA-Z][a-zA-Z0-9_.:-]{0,95}$/;
const alive=o=>o&&o.enabled!==false&&!o._sequenceDestroyed&&o.sequenceEnabled!==false;

export const defaultBattleRoyaleZone=()=>({enabled:true,startRadius:45,endRadius:5,waitTime:20,shrinkTime:20,phases:3,damagePerSecond:5,damageGrowth:3,victory:true,eventName:'',endEvent:''});
export const defaultBattleRoyaleCombatant=()=>({enabled:true});
export const battleRoyaleLabels=Object.freeze({
 battleRoyaleZone:{enabled:'Actif',startRadius:'Rayon de départ (m)',endRadius:'Rayon final (m)',waitTime:'Attente avant chaque rétrécissement (s)',shrinkTime:'Durée d’un rétrécissement (s)',phases:'Nombre de rétrécissements',damagePerSecond:'Dégâts par seconde hors zone',damageGrowth:'Dégâts en plus à chaque phase',victory:'Le dernier debout gagne',eventName:'Signal émis quand la zone commence à rétrécir',endEvent:'Signal émis à la fin du match'},
 battleRoyaleCombatant:{enabled:'Participe au match'}});

// Where the zone is `time` seconds into the match.
export function zoneAt(c,time){
 const start=clamp(c?.startRadius,1,2000,45),end=clamp(c?.endRadius,0,start,5),wait=clamp(c?.waitTime,0,3600,20),shrink=clamp(c?.shrinkTime,.1,3600,20),phases=Math.round(clamp(c?.phases,1,20,3)),t=Math.max(0,n(time)),step=wait+shrink;
 const at=k=>start+(end-start)*k/phases,phase=Math.floor(t/step);
 if(phase>=phases)return {phase:phases,phases,radius:end,shrinking:false,countdown:0,done:true};
 const local=t-phase*step;
 if(local<wait)return {phase,phases,radius:at(phase),shrinking:false,countdown:wait-local,done:false};
 const f=(local-wait)/shrink;return {phase,phases,radius:at(phase)+(at(phase+1)-at(phase))*f,shrinking:true,countdown:shrink-(local-wait),done:false};
}
export const zoneOwner=entities=>entities.find(o=>alive(o)&&on(o.battleRoyaleZone))||null;
const centre=o=>({x:n(o.x)+n(o.w,64)/2,y:n(o.y)+n(o.depth3d??o.h,64)/2});
export const isRoyaleFighter=(o,player=null)=>alive(o)&&(o===player||on(o.battleRoyaleCombatant));
export const royaleFighters=(entities,player=null)=>entities.filter(o=>isRoyaleFighter(o,player));
// Distance from the centre of the zone, in metres.
export const zoneDistance=(zone,o)=>{const a=centre(zone),b=centre(o);return Math.hypot(b.x-a.x,b.y-a.y)/64};

let session={time:0,tick:0,over:false,shrinkSignal:-1,rank:0};
export function resetBattleRoyale(){session={time:0,tick:0,over:false,shrinkSignal:-1,rank:0}}
export const battleRoyaleSession=()=>session;

export function updateBattleRoyale(dt,ctx,{globals={},emitSignal=()=>{},setPhase=()=>{}}={}){
 const entities=ctx?.entities;if(!ctx?.playing||!Array.isArray(entities)||ctx.mode!=='3d')return false;
 const zone=zoneOwner(entities);if(!zone)return false;
 const c=zone.battleRoyaleZone,found=ctx.player||findPlayerActor(entities,{mode:'3d'}),player=found&&alive(found)?found:null,signal=(name,id)=>{const text=String(name||'').trim();if(safeSignal.test(text))try{emitSignal(text,id)}catch{}};
 if(!session.over)session.time+=Math.max(0,n(dt));
 const state=zoneAt(c,session.time),here=centre(zone),fighters=royaleFighters(entities,player),living=fighters.filter(o=>healthOf(o)>0);
 if(state.shrinking&&session.shrinkSignal<state.phase){session.shrinkSignal=state.phase;signal(c.eventName,zone.id)}
 // The edge of the zone, shown by the posts.
 const posts=entities.filter(o=>alive(o)&&Array.isArray(o.tags)&&o.tags.includes('royale-post'));
 posts.forEach((post,i)=>{const angle=i/posts.length*Math.PI*2;post.x=here.x+Math.cos(angle)*state.radius*64-n(post.w,16)/2;post.y=here.y+Math.sin(angle)*state.radius*64-n(post.depth3d??post.h,16)/2});
 // Outside: health goes down twice a second; computer fighters walk back in.
 session.tick+=Math.max(0,n(dt));const strike=session.tick>=.5;if(strike)session.tick-=.5;
 const perSecond=Math.max(0,n(c.damagePerSecond,5)+Math.min(state.phase,state.phases)*n(c.damageGrowth,3));let outside=0;
 for(const o of living){
  const distance=zoneDistance(zone,o);
  if(o!==player&&distance>Math.max(0,state.radius-1.5)&&distance>.01){const p=centre(o),speed=clamp(o.ai?.speed,60,600,150)*Math.max(0,n(dt)),k=Math.min(1,speed/(distance*64));o.x+=(here.x-p.x)*k;o.y+=(here.y-p.y)*k}
  if(distance>state.radius){if(o===player)outside=1;if(strike&&!session.over&&perSecond>0)damage(o,perSecond*.5)}
 }
 const remaining=fighters.filter(o=>healthOf(o)>0),playerAlive=!!player&&healthOf(player)>0;
 if(!session.over){
  if(player&&!playerAlive){session.over=true;session.rank=remaining.length+1;signal(c.endEvent,zone.id)}
  else if(playerAlive&&remaining.length===1&&fighters.length>1){session.over=true;session.rank=1;signal(c.endEvent,zone.id);if(c.victory!==false)try{setPhase('won','Dernier debout ! Victoire royale.')}catch{}}
 }
 Object.assign(globals,{royale_alive:remaining.length,royale_total:fighters.length,royale_radius:Math.round(state.radius*10)/10,royale_phase:Math.min(state.phase+1,state.phases),royale_countdown:Math.ceil(state.countdown),royale_outside:outside,royale_rank:session.rank});
 return true;
}
// What the interface shows, or null outside a battle royale scene.
export function battleRoyaleHud(entities,player=null){
 if(!Array.isArray(entities))return null;const zone=zoneOwner(entities);if(!zone)return null;
 const state=zoneAt(zone.battleRoyaleZone,session.time),fighters=royaleFighters(entities,player&&alive(player)?player:null);
 return {alive:fighters.filter(o=>healthOf(o)>0).length,total:fighters.length,radius:Math.round(state.radius),phase:Math.min(state.phase+1,state.phases),phases:state.phases,shrinking:state.shrinking,done:state.done,countdown:Math.ceil(state.countdown),outside:!!player&&alive(player)&&zoneDistance(zone,player)>state.radius,rank:session.rank};
}
