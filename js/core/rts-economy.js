// RTS extension: economy, production, headquarters and an opponent.
//   Resource Node → Harvester → Depot / Headquarters → team stock
//   Production building: pays a cost, waits a build time, spawns a unit, sends it to a rally point
//   Headquarters: starting stock, supply cap, win / lose when destroyed
//   Commander: an opponent that trains units and sends attack waves
// Team stock lives in Blueprint variables (`rts_<team>_<resource>`), so UI texts
// and Blueprint conditions can read it without any extra API.
// Movement reuses the existing RTS orders (A* paths, separation, formations).
import {healthOf} from './ai-perception.js';
import {heroCenter} from './hero-movement.js';
import {isRtsUnit} from './rts-orders.js';

const n=(value,fallback=0)=>Number.isFinite(Number(value))?Number(value):fallback;
const clamp=(value,min,max)=>Math.max(min,Math.min(max,n(value,min)));
const on=c=>!!c&&typeof c==='object'&&c.enabled!==false;
const clean=text=>String(text??'').trim().replace(/[^a-zA-Z0-9]+/g,'_').replace(/^_+|_+$/g,'').slice(0,24)||'x';

export const rtsComponentIds=Object.freeze(['rtsResource','rtsHarvester','rtsDepot','rtsProduction','rtsHeadquarters','rtsCommander','rtsMinimap']);
export const defaultRtsResource=()=>({enabled:true,resource:'gold',amount:500,gatherAmount:10,gatherTime:1.5,whenEmpty:'hide'});
export const defaultRtsHarvester=()=>({enabled:true,resource:'any',capacity:10,speed:90,searchRadius:1600,passFriendlyUnits:true,carrying:0,carryingResource:''});
export const defaultRtsDepot=()=>({enabled:true,accepts:'any'});
export const defaultRtsProduction=()=>({enabled:true,unitSourceId:0,unitName:'',costResource:'gold',cost:50,buildTime:5,queue:0,progress:0,maxQueue:5,autoTrain:false,spawnOffsetX:0,spawnOffsetY:80,rallyX:0,rallyY:160,eventName:'',requires:''});
export const defaultRtsHeadquarters=()=>({enabled:true,startResources:'gold:200',supplyCap:20,whenDestroyed:'auto'});
export const defaultRtsCommander=()=>({enabled:true,firstAttack:30,attackInterval:25,waveSize:3,train:true,target:'nearest',build:false,research:false});
export const defaultRtsMinimap=()=>({enabled:true,size:180,corner:'bottomRight',worldWidth:0,worldHeight:0});
export const rtsComponentLabels=Object.freeze({
 rtsResource:{enabled:'Actif',resource:'Ressource · nom (gold, wood, ore…)',amount:'Quantité restante',gatherAmount:'Quantité par récolte',gatherTime:'Durée d’une récolte (s)',whenEmpty:'Une fois vide'},
 rtsHarvester:{enabled:'Actif',resource:'Ressource récoltée (any = toutes)',capacity:'Capacité de transport',speed:'Vitesse (unités/s, sans Unité tactique)',searchRadius:'Rayon de recherche',passFriendlyUnits:'Traverse les unités alliées (évite les blocages)',carrying:'Charge actuelle',carryingResource:'Ressource transportée'},
 rtsDepot:{enabled:'Actif',accepts:'Ressource acceptée (any = toutes)'},
 rtsProduction:{enabled:'Actif',unitSourceId:'Unité modèle · ID de l’objet à copier (peut être inactif)',unitName:'Nom affiché de l’unité',costResource:'Coût · ressource',cost:'Coût · quantité',buildTime:'Durée de production (s)',queue:'File d’attente',progress:'Progression de l’unité en cours (0–1, en jeu)',maxQueue:'File maximale',autoTrain:'Produire en continu',spawnOffsetX:'Apparition · décalage X',spawnOffsetY:'Apparition · décalage Y (sol)',rallyX:'Point de ralliement · X',rallyY:'Point de ralliement · Y (sol)',eventName:'Signal émis à chaque unité produite',requires:'Technologie requise (nom, vide = aucune)'},
 rtsHeadquarters:{enabled:'Actif',startResources:'Ressources de départ « gold:200 ; wood:100 »',supplyCap:'Population maximale apportée',whenDestroyed:'Quand il est détruit'},
 rtsCommander:{enabled:'Actif',firstAttack:'Première attaque après (s)',attackInterval:'Intervalle entre les vagues (s)',waveSize:'Unités par vague',train:'Produire des unités dès que possible',target:'Cible prioritaire',build:'Construire des bâtiments (bâtisseur et modèles constructibles requis)',research:'Rechercher les technologies de son équipe'},
 rtsMinimap:{enabled:'Actif',size:'Taille (px)',corner:'Coin de l’écran',worldWidth:'Largeur du monde (0 = automatique)',worldHeight:'Profondeur du monde (0 = automatique)'}
});
export const rtsComponentOptions=Object.freeze({
 rtsResource:{whenEmpty:[['hide','Disparaît'],['destroy','Est détruit'],['keep','Reste en place']]},
 rtsHeadquarters:{whenDestroyed:[['auto','Défaite si c’est le mien, victoire au dernier QG ennemi'],['lose','Défaite'],['win','Victoire'],['none','Rien']]},
 rtsCommander:{target:[['nearest','Le plus proche'],['buildings','Les bâtiments d’abord'],['units','Les unités d’abord']]},
 rtsMinimap:{corner:[['bottomRight','Bas droite'],['bottomLeft','Bas gauche'],['topRight','Haut droite'],['topLeft','Haut gauche']]}
});

// Teams follow the convention of the existing RTS code: aiFaction, else team,
// else « enemy » for AI-driven objects and « player » for the rest.
export const rtsTeamOf=o=>String(o?.aiFaction||(o?.team??(o?.ai?.enabled?'enemy':'player')));
export const rtsKey=(team,resource)=>'rts_'+clean(team)+'_'+clean(resource);
export const rtsStock=(globals,team,resource)=>Math.max(0,n(globals?.[rtsKey(team,resource)]));
export function rtsGain(globals,team,resource,amount){const key=rtsKey(team,resource);globals[key]=Math.max(0,Math.round((n(globals[key])+n(amount))*100)/100);return globals[key]}
export function rtsPay(globals,team,resource,cost){cost=Math.max(0,n(cost));if(rtsStock(globals,team,resource)<cost)return false;rtsGain(globals,team,resource,-cost);return true}
export function parseRtsResources(text){
 return String(text??'').split(';').slice(0,12).map(part=>part.split(':').map(v=>v.trim())).filter(p=>p.length===2&&p[0]&&Number.isFinite(Number(p[1]))&&Number(p[1])>=0).map(([resource,amount])=>({resource:clean(resource),amount:Math.min(1e9,Number(amount))}));
}
// A building under construction (component « RTS · Chantier », progress below 1) does not work yet.
export const rtsBuilt=o=>{const c=o?.rtsConstruction;return !c||typeof c!=='object'||c.enabled===false||n(c.progress)>=1};
// Technologies: one Blueprint variable per team and per technology, 1 once researched.
export const rtsTechKey=name=>clean(name).toLowerCase();
export const rtsTechVariable=(team,name)=>'rts_'+clean(team)+'_tech_'+rtsTechKey(name);
export const rtsHasTech=(globals,team,name)=>!String(name??'').trim()||n(globals?.[rtsTechVariable(team,name)])>0;
export const rtsAlive=o=>!!o&&o.enabled!==false&&o.sequenceEnabled!==false&&!o._sequenceDestroyed&&healthOf(o)>0;
// A building placed in game keeps its « Chantier » component: it stays a building whatever else it carries.
export const isRtsBuilding=o=>on(o?.rtsHeadquarters)||on(o?.rtsProduction)||on(o?.rtsDepot)||on(o?.rtsConstruction);
// Team of the player: the one of the playable character when there is one, else « player ».
export const rtsPlayerTeamOf=entities=>{const player=entities.find(o=>o.playable3d||o.type==='player');return player?rtsTeamOf(player):'player'};
// Orders of the player go to his own units. A scene without headquarters has no declared
// teams: every selected unit obeys, as before the extension.
export function rtsOrderableIds(entities,ids){
 if(!entities.some(o=>on(o.rtsHeadquarters)))return ids;
 const team=rtsPlayerTeamOf(entities);return ids.filter(id=>{const o=entities.find(t=>t.id===id);return !!o&&rtsTeamOf(o)===team});
}
const matches=(wanted,resource)=>!wanted||wanted==='any'||clean(wanted)===clean(resource);
const distance=(a,b,mode)=>{const p=heroCenter(a,mode),q=heroCenter(b,mode);return Math.hypot(p.x-q.x,p.y-q.y)};
const nearest=(from,list,mode)=>{let best=null,bestDistance=Infinity;for(const item of list){const d=distance(from,item,mode);if(d<bestDistance){best=item;bestDistance=d}}return best};
// Close enough to work on a target: just outside the « follow » stop distance of the orders.
// For a large solid building that is its half diagonal, so a unit stopped at a corner still counts.
export const rtsReach=(unit,target)=>Math.max(n(unit.tacticalUnit?.followDistance,95)+14,(n(unit.w,32)+Math.hypot(n(target.w,32),n(target.depth3d??target.h,32)))/2+26);

// Runtime state, kept off the objects.
let harvesters=new WeakMap(),factories=new WeakMap(),commanders=new WeakMap(),fallen=new WeakSet();
export function resetRtsEconomy(){harvesters=new WeakMap();factories=new WeakMap();commanders=new WeakMap();fallen=new WeakSet()}
export const rtsProductionProgress=o=>{const state=factories.get(o),c=o?.rtsProduction;return state&&c&&state.paid?clamp(state.progress/Math.max(.05,n(c.buildTime,5)),0,1):0};
export const rtsHarvesterState=o=>harvesters.get(o)?.state||'idle';

// Population: living units of a team against the cap brought by its headquarters.
export function rtsSupply(entities,team){
 let used=0,cap=0;
 for(const o of entities){if(!rtsAlive(o)||rtsTeamOf(o)!==team)continue;if(isRtsUnit(o))used++;if(on(o.rtsHeadquarters)&&rtsBuilt(o))cap+=Math.max(0,n(o.rtsHeadquarters.supplyCap,20))}
 return {used,cap};
}
// Asks a production building for more units. Returns how many were added to the queue.
export function rtsQueueUnits(building,count=1){
 const c=building?.rtsProduction;if(!on(c))return 0;
 const max=Math.round(clamp(c.maxQueue??5,1,50)),before=Math.round(clamp(c.queue,0,max)),after=Math.min(max,before+Math.max(0,Math.round(n(count,1))));
 c.queue=after;return after-before;
}
export function rtsCancelUnits(building,globals=null){
 const c=building?.rtsProduction;if(!c)return 0;const state=factories.get(building),cancelled=Math.max(0,Math.round(n(c.queue)));
 // The unit being built was already paid for: its cost comes back.
 if(state?.paid&&globals)rtsGain(globals,rtsTeamOf(building),c.costResource||'gold',Math.max(0,n(c.cost)));
 if(state){state.paid=false;state.progress=0}c.queue=0;c.progress=0;return cancelled;
}

export function rtsCopyOf(template,entities,ctx){
 const copy=structuredClone(template);
 for(const key of Object.keys(copy))if(key.startsWith('_'))delete copy[key];
 for(const key of ['rtsOrder','rtsQueue','sequenceLocal','sequenceLocalTypes','parentId','prefabSourceId','prefabNodeKey','prefabInstanceRootId','prefabLinks','prefabOverrides'])delete copy[key];
 copy.id=ctx?.allocateId?ctx.allocateId():Math.max(0,...entities.map(o=>o.id))+1;
 return copy;
}
function spawnUnit(building,template,entities,ctx,mode){
 if(entities.length>=10000)return null;
 const c=building.rtsProduction,copy=rtsCopyOf(template,entities,ctx),centre=heroCenter(building,mode);
 copy.name=String(c.unitName||template.name||'Unité').slice(0,80)+' '+copy.id;
 copy.enabled=true;copy.visible=true;copy.playable3d=false;
 if(building.team!==undefined)copy.team=building.team;if(building.aiFaction!==undefined)copy.aiFaction=building.aiFaction;
 copy.x=centre.x+n(c.spawnOffsetX)-n(copy.w,32)/2;copy.y=centre.y+n(c.spawnOffsetY,80)-n(mode==='3d'?copy.depth3d??copy.h:copy.h,32)/2;
 if(copy.rtsHarvester){copy.rtsHarvester.carrying=0;copy.rtsHarvester.carryingResource=''}
 if(n(c.rallyX)||n(c.rallyY))copy.rtsOrder={type:'move',x:centre.x+n(c.rallyX),y:centre.y+n(c.rallyY,160)};
 entities.push(copy);return copy;
}

function tickHarvester(o,entities,dt,mode,globals){
 const c=o.rtsHarvester;let state=harvesters.get(o);if(!state){state={state:'idle',targetId:null,timer:0,order:null};harvesters.set(o,state)}
 // A worker assigned to a building site (RTS · Bâtisseur) builds first; harvesting resumes afterwards.
 if(Math.trunc(n(o.rtsBuilder?.siteId))>0&&on(o.rtsBuilder)){state.state='idle';state.order=null;return}
 // An order given by the player (or a Blueprint) wins: automation resumes when it is done.
 if(o.rtsOrder&&o.rtsOrder!==state.order){state.state='idle';state.order=null;return}
 const team=rtsTeamOf(o),capacity=Math.max(1,n(c.capacity,10)),carrying=Math.max(0,n(c.carrying));
 const go=(target,next)=>{state.state=next;state.targetId=target.id;state.timer=0;state.order={type:'follow',targetId:target.id};o.rtsOrder=state.order;delete o._rtsPath};
 const stop=()=>{if(o.rtsOrder===state.order)delete o.rtsOrder;state.order=null};
 const depotFor=()=>nearest(o,entities.filter(t=>t!==o&&rtsAlive(t)&&rtsTeamOf(t)===team&&rtsBuilt(t)&&(on(t.rtsHeadquarters)||on(t.rtsDepot)&&matches(t.rtsDepot.accepts,c.carryingResource))),mode);
 const nodeFor=()=>nearest(o,entities.filter(t=>on(t.rtsResource)&&rtsAlive(t)&&n(t.rtsResource.amount)>0&&matches(c.resource,t.rtsResource.resource)&&distance(o,t,mode)<=Math.max(64,n(c.searchRadius,1600))),mode);
 const target=state.targetId===null?null:entities.find(t=>t.id===state.targetId);
 if(state.state==='idle'){
  if(carrying>=capacity||carrying>0&&!nodeFor()){const depot=depotFor();if(depot)go(depot,'toDepot');return}
  const node=nodeFor();if(node)go(node,'toNode');
  return;
 }
 if(state.state==='toNode'||state.state==='gathering'){
  if(!target||!on(target.rtsResource)||!rtsAlive(target)||n(target.rtsResource.amount)<=0){stop();state.state='idle';return}
  if(state.state==='toNode'){if(distance(o,target,mode)<=rtsReach(o,target)){stop();state.state='gathering';state.timer=0}return}
  state.timer+=dt;if(o.animation==='walk')o.animation='idle';
  if(state.timer<Math.max(.05,n(target.rtsResource.gatherTime,1.5)))return;
  const node=target.rtsResource,take=Math.min(Math.max(0,n(node.gatherAmount,10)),capacity-carrying,n(node.amount));
  node.amount=Math.max(0,Math.round((n(node.amount)-take)*100)/100);c.carrying=carrying+take;c.carryingResource=clean(node.resource);state.timer=0;
  if(node.amount<=0){if(node.whenEmpty==='destroy')target._sequenceDestroyed=true;else if(node.whenEmpty!=='keep')target.enabled=false}
  if(c.carrying>=capacity||node.amount<=0||take<=0){state.state='idle'}
  return;
 }
 if(state.state==='toDepot'){
  if(!target||!rtsAlive(target)||rtsTeamOf(target)!==team){stop();state.state='idle';return}
  if(distance(o,target,mode)>rtsReach(o,target))return;
  stop();if(carrying>0)rtsGain(globals,team,c.carryingResource||'gold',carrying);c.carrying=0;state.state='idle';
 }
}

function tickProduction(o,entities,dt,mode,globals,ctx,emitSignal){
 const c=o.rtsProduction,team=rtsTeamOf(o);let state=factories.get(o);if(!state){state={progress:0,paid:false};factories.set(o,state)}
 if(!rtsBuilt(o))return;
 c.queue=Math.round(clamp(c.queue,0,clamp(c.maxQueue??5,1,50)));
 const template=entities.find(t=>t.id===Math.trunc(n(c.unitSourceId)));if(!template||template===o)return;
 if(c.autoTrain&&c.queue===0)c.queue=1;
 if(c.queue<=0){state.progress=0;c.progress=0;return}
 if(!state.paid){
  // Waits for room in the population and for the price; nothing is taken before both are there.
  if(!rtsHasTech(globals,team,c.requires))return;
  const supply=rtsSupply(entities,team);if(supply.cap>0&&supply.used>=supply.cap)return;
  if(!rtsPay(globals,team,c.costResource||'gold',c.cost))return;
  state.paid=true;state.progress=0;
 }
 state.progress+=dt;c.progress=Math.round(clamp(state.progress/Math.max(.05,n(c.buildTime,5)),0,1)*1000)/1000;if(state.progress<Math.max(.05,n(c.buildTime,5)))return;
 const unit=spawnUnit(o,template,entities,ctx,mode);
 if(!unit)return;
 state.paid=false;state.progress=0;c.progress=0;c.queue=Math.max(0,c.queue-1);
 if(c.eventName)try{emitSignal(String(c.eventName),o.id)}catch{}
}

// A commander that also builds or researches stops training for a while to afford it, once
// its army is twice a wave. The construction and technology modules say when (no import cycle).
export const rtsCommanderSaving=[];
// What a commander may attack: anything alive that belongs to another team.
const hostileAssets=(entities,team)=>entities.filter(t=>rtsAlive(t)&&rtsTeamOf(t)!==team&&(isRtsBuilding(t)||isRtsUnit(t)));
function tickCommander(o,entities,dt,mode,globals){
 const c=o.rtsCommander,team=rtsTeamOf(o);let state=commanders.get(o);if(!state){state={timer:Math.max(0,n(c.firstAttack,30)),think:0,wave:new Set()};commanders.set(o,state)}
 state.timer-=dt;state.think-=dt;
 if(state.think>0&&state.timer>0)return;state.think=1;
 const enemies=hostileAssets(entities,team),army=entities.filter(t=>rtsAlive(t)&&rtsTeamOf(t)===team&&isRtsUnit(t)&&!on(t.rtsHarvester));
 const saving=army.length>=Math.max(2,Math.round(n(c.waveSize,3))*2)&&rtsCommanderSaving.some(wants=>{try{return wants(o,entities,globals,mode)}catch{return false}});
 if(c.train!==false&&!saving)for(const factory of entities)if(on(factory.rtsProduction)&&rtsAlive(factory)&&rtsTeamOf(factory)===team&&rtsBuilt(factory)&&rtsHasTech(globals,team,factory.rtsProduction.requires)&&n(factory.rtsProduction.queue)<=0&&rtsStock(globals,team,factory.rtsProduction.costResource||'gold')>=n(factory.rtsProduction.cost))rtsQueueUnits(factory,1);
 const pick=unit=>{const pool=c.target==='buildings'?enemies.filter(isRtsBuilding):c.target==='units'?enemies.filter(t=>!isRtsBuilding(t)):enemies;return nearest(unit,pool.length?pool:enemies,mode)};
 const send=unit=>{const target=pick(unit);if(!target)return false;unit.rtsOrder={type:'attack',targetId:target.id};delete unit._rtsPath;return true};
 // Units of a running wave move on to the next target when theirs is gone.
 for(const id of [...state.wave]){const unit=army.find(t=>t.id===id);if(!unit){state.wave.delete(id);continue}if(!unit.rtsOrder&&!send(unit))state.wave.delete(id)}
 if(state.timer>0||!enemies.length)return;
 state.timer=Math.max(1,n(c.attackInterval,25));
 const free=army.filter(t=>!state.wave.has(t.id)&&!t.rtsOrder).slice(0,Math.max(1,Math.round(n(c.waveSize,3))));
 for(const unit of free)if(send(unit))state.wave.add(unit.id);
}

function tickHeadquarters(o,entities,globals,playerTeam,setPhase){
 const c=o.rtsHeadquarters,team=rtsTeamOf(o);
 if(!rtsBuilt(o))return;
 // Destroyed = no health left or removed by a Blueprint; a deactivated object is not a defeat.
 if(!o._sequenceDestroyed&&healthOf(o)>0)return;
 if(fallen.has(o))return;fallen.add(o);
 const mode=c.whenDestroyed||'auto';
 if(mode==='none')return;
 if(mode==='lose'||mode==='auto'&&team===playerTeam){setPhase('lost','Quartier général détruit');return}
 if(mode==='win'){setPhase('won','Victoire !');return}
 // auto, enemy headquarters: victory when no other enemy headquarters stands.
 if(!entities.some(t=>t!==o&&on(t.rtsHeadquarters)&&rtsAlive(t)&&rtsBuilt(t)&&rtsTeamOf(t)!==playerTeam))setPhase('won','Victoire · quartiers généraux ennemis détruits');
}

// One frame of the extension. Does nothing in a scene without RTS components.
export function updateRtsEconomy(dt,ctx,{globals={},emitSignal=()=>{},setPhase=()=>{}}={}){
 const entities=ctx?.entities;if(!ctx?.playing||!Array.isArray(entities))return false;
 let any=false;for(const o of entities)if(o.rtsHeadquarters||o.rtsHarvester||o.rtsProduction||o.rtsCommander||o.rtsResource||o.rtsDepot||o.rtsBuilder||o.rtsConstruction||o.rtsTech){any=true;break}
 if(!any)return false;
 const mode=ctx.mode==='3d'?'3d':'2d',playerTeam=ctx.player?rtsTeamOf(ctx.player):'player',frame=clamp(dt,0,.1);
 // Starting stock, once per team and per game.
 for(const o of entities){if(!on(o.rtsHeadquarters)||!rtsBuilt(o))continue;const team=rtsTeamOf(o),marker=rtsKey(team,'ready');if(globals[marker])continue;globals[marker]=1;for(const {resource,amount} of parseRtsResources(o.rtsHeadquarters.startResources))rtsGain(globals,team,resource,amount)}
 // Headquarters first, on every frame, so a destroyed one ends the game even while paused orders run.
 for(const o of entities)if(o.rtsHeadquarters&&o.rtsHeadquarters.enabled!==false)tickHeadquarters(o,entities,globals,playerTeam,setPhase);
 if(!(frame>0))return true;
 // The list can grow while units are produced: iterate over a snapshot.
 for(const o of [...entities]){
  if(!rtsAlive(o))continue;
  if(on(o.rtsHarvester))tickHarvester(o,entities,frame,mode,globals);
  if(on(o.rtsProduction))tickProduction(o,entities,frame,mode,globals,ctx,emitSignal);
  if(on(o.rtsCommander))tickCommander(o,entities,frame,mode,globals);
 }
 // Population, readable by UI texts and Blueprints.
 const teams=new Set(entities.filter(o=>on(o.rtsHeadquarters)).map(rtsTeamOf));
 for(const team of teams){const supply=rtsSupply(entities,team);globals[rtsKey(team,'supply')]=supply.used;globals[rtsKey(team,'supplyCap')]=supply.cap}
 return true;
}

// Minimap: what to draw, in minimap pixels. Player team in green, others in red,
// resources in yellow; buildings are squares, units are dots.
export function rtsWorldBounds(entities,component={}){
 const width=n(component.worldWidth),height=n(component.worldHeight);
 if(width>0&&height>0)return {x:0,y:0,width,height};
 let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;
 for(const o of entities){if(o.enabled===false||!Number.isFinite(o.x)||!Number.isFinite(o.y))continue;const d=n(o.depth3d??o.h,32);x0=Math.min(x0,o.x);y0=Math.min(y0,o.y);x1=Math.max(x1,o.x+n(o.w,32));y1=Math.max(y1,o.y+d)}
 if(!Number.isFinite(x0))return {x:0,y:0,width:1024,height:1024};
 const pad=64;return {x:x0-pad,y:y0-pad,width:Math.max(256,x1-x0+pad*2),height:Math.max(256,y1-y0+pad*2)};
}
export function rtsMinimapDots(entities,bounds,size,playerTeam='player'){
 const scale=size/Math.max(bounds.width,bounds.height),dots=[];
 for(const o of entities){
  if(!rtsAlive(o)||o._fogHidden)continue;
  const resource=on(o.rtsResource)&&n(o.rtsResource.amount)>0,building=isRtsBuilding(o),unit=isRtsUnit(o);
  if(!resource&&!building&&!unit)continue;
  const cx=o.x+n(o.w,32)/2,cy=o.y+n(o.depth3d??o.h,32)/2;
  dots.push({x:(cx-bounds.x)*scale,y:(cy-bounds.y)*scale,shape:building?'square':'dot',radius:building?4:resource?3:2.5,color:resource&&!building&&!unit?'#f2c94c':rtsTeamOf(o)===playerTeam?'#4ade80':'#f87171',id:o.id});
 }
 return dots;
}
