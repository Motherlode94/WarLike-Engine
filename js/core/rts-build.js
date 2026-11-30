// RTS extension · construction in game.
//   Constructible (on a model building, usually inactive): price, duration, requirement
//   Builder (on a unit): places a copy of a model, walks to it and builds it
//   Building site (on the copy): progress 0 → 1; until then the building does nothing
// The site is a real scene object with plain data, so a saved game keeps it,
// its progress and the workers assigned to it.
import {heroCenter,heroBox,solidHero3d} from './hero-movement.js';
import {solidCollider2d} from './physics-2d.js';
import {isRtsUnit} from './rts-orders.js';
import {rtsTeamOf,rtsStock,rtsGain,rtsPay,rtsAlive,rtsBuilt,rtsHasTech,rtsReach,rtsCopyOf,isRtsBuilding,rtsCommanderSaving} from './rts-economy.js';

const n=(value,fallback=0)=>Number.isFinite(Number(value))?Number(value):fallback;
const clamp=(value,min,max)=>Math.max(min,Math.min(max,n(value,min)));
const on=c=>!!c&&typeof c==='object'&&c.enabled!==false;

export const rtsBuildComponentIds=Object.freeze(['rtsBuildable','rtsBuilder','rtsConstruction']);
export const defaultRtsBuildable=()=>({enabled:true,label:'',costResource:'gold',cost:100,buildTime:12,requires:'',max:0});
export const defaultRtsBuilder=()=>({enabled:true,buildRate:1,builds:'',siteId:0});
export const defaultRtsConstruction=()=>({enabled:true,progress:0,buildTime:12,sourceId:0,costResource:'gold',cost:0,finalColor:'',eventName:''});
export const rtsBuildLabels=Object.freeze({
 rtsBuildable:{enabled:'Actif',label:'Nom affiché dans le menu de construction',costResource:'Coût · ressource',cost:'Coût · quantité',buildTime:'Durée de construction (s, un bâtisseur)',requires:'Technologie requise (nom, vide = aucune)',max:'Nombre maximal par équipe (0 = illimité)'},
 rtsBuilder:{enabled:'Actif',buildRate:'Vitesse de construction (1 = normale)',builds:'Modèles autorisés · IDs « 12 ; 15 » (vide = tous ceux de l’équipe)',siteId:'Chantier en cours · ID (en jeu)'},
 rtsConstruction:{enabled:'Actif',progress:'Avancement (0–1 ; 1 = terminé)',buildTime:'Durée de construction (s, un bâtisseur)',sourceId:'Modèle d’origine · ID',costResource:'Remboursement à l’annulation · ressource',cost:'Remboursement à l’annulation · quantité',finalColor:'Couleur une fois terminé (en jeu)',eventName:'Signal émis quand le bâtiment est terminé'}
});

const idList=text=>String(text??'').split(/[;,\s]+/).map(v=>Math.trunc(Number(v))).filter(v=>Number.isFinite(v)&&v>0).slice(0,64);
const distance=(a,b,mode)=>{const p=heroCenter(a,mode),q=heroCenter(b,mode);return Math.hypot(p.x-q.x,p.y-q.y)};
const depthOf=(o,mode)=>Math.max(1,n(mode==='3d'?o.depth3d??o.h:o.h,64));
const siteColor=color=>{const m=/^#([0-9a-f]{6})$/i.exec(String(color||''));if(!m)return '#8a8f98';const v=parseInt(m[1],16),mix=(a,b)=>Math.round(a*.4+b*.6);return '#'+[mix(v>>16&255,122),mix(v>>8&255,126),mix(v&255,134)].map(c=>c.toString(16).padStart(2,'0')).join('')};

export const isRtsSite=o=>on(o?.rtsConstruction)&&!rtsBuilt(o);
// Models a team can build: objects that carry « Constructible » and are not themselves a copy placed in game.
export const rtsBuildModels=(entities,team)=>entities.filter(o=>on(o.rtsBuildable)&&!o.rtsConstruction&&!o._sequenceDestroyed&&rtsTeamOf(o)===team);
export const rtsBuiltCount=(entities,team,modelId)=>entities.filter(o=>o.rtsConstruction&&Math.trunc(n(o.rtsConstruction.sourceId))===modelId&&rtsAlive(o)&&rtsTeamOf(o)===team).length;
// What a builder can build right now: one entry per model, with the reason when it is locked.
export function rtsBuildOptions(entities,builder,globals={}){
 if(!on(builder?.rtsBuilder))return [];
 const team=rtsTeamOf(builder),allowed=idList(builder.rtsBuilder.builds);
 return rtsBuildModels(entities,team).filter(model=>!allowed.length||allowed.includes(model.id)).map(model=>{
  const c=model.rtsBuildable,resource=String(c.costResource||'gold'),cost=Math.max(0,n(c.cost,100)),max=Math.max(0,Math.round(n(c.max)));
  const locked=!rtsHasTech(globals,team,c.requires)?'Technologie requise : '+String(c.requires).trim():max>0&&rtsBuiltCount(entities,team,model.id)>=max?'Maximum atteint ('+max+')':'';
  return {model,label:String(c.label||model.name||'Bâtiment').slice(0,60),resource,cost,buildTime:Math.max(.05,n(c.buildTime,12)),locked,affordable:rtsStock(globals,team,resource)>=cost};
 });
}
// Ground rectangle the building will occupy, centred on the point (scene units).
export const rtsFootprint=(model,point,mode='2d')=>{const w=Math.max(1,n(model?.w,64)),d=depthOf(model||{},mode);return {x:n(point?.x)-w/2,y:n(point?.y)-d/2,w,h:d}};
const overlaps=(a,b,margin)=>a.x<b.x+b.w+margin&&a.x+a.w>b.x-margin&&a.y<b.y+b.h+margin&&a.y+a.h>b.y-margin;
// Free ground? Buildings, gisements, solid scenery and units block; the ground itself does not.
export function rtsPlacementCheck(entities,model,point,mode='2d'){
 if(!model||!point||![point.x,point.y].every(Number.isFinite))return {ok:false,reason:'Emplacement invalide'};
 const spot=rtsFootprint(model,point,mode),top=Math.max(16,n(model.h,64));
 for(const t of entities){
  if(t===model||t.enabled===false||t.sequenceEnabled===false||t._sequenceDestroyed||!Number.isFinite(t.x)||!Number.isFinite(t.y))continue;
  const box={x:t.x,y:t.y,w:Math.max(1,n(t.w,32)),h:depthOf(t,mode)};
  const unit=isRtsUnit(t)&&rtsAlive(t),asset=isRtsBuilding(t)||on(t.rtsResource)&&n(t.rtsResource.amount)>0;
  let solid=unit||asset;
  if(!solid){
   if(mode==='3d'){if(solidHero3d(t)){const b=heroBox(t,'3d');solid=b.z<top-.001&&b.z+b.h>8}}
   else solid=!!solidCollider2d(t);
  }
  if(solid&&overlaps(spot,box,unit?0:8))return {ok:false,reason:unit?'Une unité occupe l’emplacement':'Emplacement occupé'};
 }
 return {ok:true,reason:''};
}
// Places a building site and sends the builders to it. The price is paid now and
// comes back if the site is cancelled. Returns {ok, site, reason}.
export function rtsPlaceBuilding(entities,model,point,{mode='2d',globals={},ctx=null,builders=[]}={}){
 if(!on(model?.rtsBuildable)||model.rtsConstruction)return {ok:false,site:null,reason:'Ce modèle n’est pas constructible'};
 if(entities.length>=10000)return {ok:false,site:null,reason:'Scène pleine'};
 const team=rtsTeamOf(model),c=model.rtsBuildable,resource=String(c.costResource||'gold'),cost=Math.max(0,n(c.cost,100)),max=Math.max(0,Math.round(n(c.max)));
 if(!rtsHasTech(globals,team,c.requires))return {ok:false,site:null,reason:'Technologie requise : '+String(c.requires).trim()};
 if(max>0&&rtsBuiltCount(entities,team,model.id)>=max)return {ok:false,site:null,reason:'Maximum atteint ('+max+')'};
 const check=rtsPlacementCheck(entities,model,point,mode);if(!check.ok)return {ok:false,site:null,reason:check.reason};
 if(!rtsPay(globals,team,resource,cost))return {ok:false,site:null,reason:'Pas assez de '+resource};
 const site=rtsCopyOf(model,entities,ctx),spot=rtsFootprint(model,point,mode);
 delete site.rtsBuildable;
 site.name=String(c.label||model.name||'Bâtiment').replace(/^Modèle\s*·\s*/,'').slice(0,80)+' '+site.id;
 site.enabled=true;site.visible=true;site.x=spot.x;site.y=spot.y;
 site.rtsConstruction={...defaultRtsConstruction(),buildTime:Math.max(.05,n(c.buildTime,12)),sourceId:model.id,costResource:resource,cost,finalColor:typeof site.color==='string'?site.color:''};
 if(typeof site.color==='string'){site.color=siteColor(site.color);site.colorCustomized=true}
 if(site.rtsProduction){site.rtsProduction.queue=0;site.rtsProduction.progress=0}
 if(site.stats&&n(site.stats.maxHealth)>0)site.stats.health=Math.max(1,Math.round(n(site.stats.maxHealth)*.1));
 entities.push(site);
 for(const builder of builders)rtsAssignBuilder(builder,site);
 return {ok:true,site,reason:''};
}
// Sends a builder to a site of its team (also used to resume an abandoned site).
export function rtsAssignBuilder(builder,site){
 if(!on(builder?.rtsBuilder)||!isRtsSite(site)||!rtsAlive(builder)||!rtsAlive(site)||rtsTeamOf(builder)!==rtsTeamOf(site))return false;
 builder.rtsBuilder.siteId=site.id;builder.rtsOrder={type:'follow',targetId:site.id};delete builder.rtsQueue;delete builder._rtsPath;return true;
}
// Cancels a site: the price comes back, the site leaves the scene.
export function rtsCancelSite(site,globals={}){
 if(!isRtsSite(site))return false;
 const c=site.rtsConstruction;if(n(c.cost)>0)rtsGain(globals,rtsTeamOf(site),c.costResource||'gold',Math.max(0,n(c.cost)));
 site._sequenceDestroyed=true;return true;
}
export const rtsSiteProgress=o=>o?.rtsConstruction?clamp(o.rtsConstruction.progress,0,1):1;

let workers=new WeakMap(),planners=new WeakMap();
export function resetRtsBuild(){workers=new WeakMap();planners=new WeakMap();rtsCancelPlacement()}

function advanceSite(site,amount,emitSignal){
 const c=site.rtsConstruction,before=clamp(c.progress,0,1),after=Math.min(1,before+Math.max(0,amount));
 c.progress=after>=1?1:Math.round(after*1e5)/1e5;
 if(site.stats&&n(site.stats.maxHealth)>0){const max=n(site.stats.maxHealth);site.stats.health=Math.min(max,Math.round((n(site.stats.health)+(after-before)*max*.9)*100)/100);if(after>=1&&n(site.stats.health)>max-1)site.stats.health=max}
 if(after<1)return;
 if(c.finalColor){site.color=c.finalColor;c.finalColor=''}
 if(c.eventName)try{emitSignal(String(c.eventName),site.id)}catch{}
}
function tickBuilder(o,entities,dt,mode,emitSignal){
 const c=o.rtsBuilder,id=Math.trunc(n(c.siteId));if(!(id>0))return;
 let state=workers.get(o);if(!state){state={order:null};workers.set(o,state)}
 const site=entities.find(t=>t.id===id),mine=o.rtsOrder&&(o.rtsOrder===state.order||o.rtsOrder.type==='follow'&&o.rtsOrder.targetId===id);
 const leave=()=>{c.siteId=0;if(mine)delete o.rtsOrder;state.order=null};
 if(!site||!rtsAlive(site)||!isRtsSite(site)||rtsTeamOf(site)!==rtsTeamOf(o)){leave();return}
 // Another order from the player (or a Blueprint) wins: the worker leaves the site.
 if(o.rtsOrder&&!mine){c.siteId=0;state.order=null;return}
 if(distance(o,site,mode)>rtsReach(o,site)){if(!o.rtsOrder){o.rtsOrder={type:'follow',targetId:id};delete o._rtsPath}state.order=o.rtsOrder;return}
 if(o.rtsOrder){delete o.rtsOrder;delete o._rtsPath}state.order=null;
 if(o.animation==='walk'||o.animation==='run')o.animation='idle';
 advanceSite(site,dt*clamp(c.buildRate??1,.05,20)/Math.max(.05,n(site.rtsConstruction.buildTime,12)),emitSignal);
}
// What a commander with « Construire » on still wants: models not locked and not built yet.
const wantedBy=(o,entities,globals)=>{
 const team=rtsTeamOf(o),builder=entities.find(t=>on(t.rtsBuilder)&&rtsAlive(t)&&rtsTeamOf(t)===team);if(!builder)return [];
 // Unlimited models are built once by the commander; a maximum above one is filled.
 return rtsBuildOptions(entities,builder,globals).filter(option=>!option.locked&&rtsBuiltCount(entities,team,option.model.id)<Math.max(1,Math.round(n(option.model.rtsBuildable.max))||1));
};
rtsCommanderSaving.push((o,entities,globals)=>o.rtsCommander?.build===true&&wantedBy(o,entities,globals).some(option=>!option.affordable));
// Commander with « Construire » on: one site at a time, next to its headquarters.
function tickPlanner(o,entities,dt,mode,globals,ctx){
 let state=planners.get(o);if(!state){state={think:1.5};planners.set(o,state)}
 state.think-=dt;if(state.think>0)return;state.think=2;
 const team=rtsTeamOf(o),free=entities.filter(t=>on(t.rtsBuilder)&&rtsAlive(t)&&rtsTeamOf(t)===team&&!(Math.trunc(n(t.rtsBuilder.siteId))>0));
 if(!free.length)return;
 const near=target=>free.slice().sort((a,b)=>distance(a,target,mode)-distance(b,target,mode))[0];
 const sites=entities.filter(t=>isRtsSite(t)&&rtsAlive(t)&&rtsTeamOf(t)===team);
 if(sites.length){const site=sites[0];if(!entities.some(t=>on(t.rtsBuilder)&&rtsAlive(t)&&Math.trunc(n(t.rtsBuilder.siteId))===site.id))rtsAssignBuilder(near(site),site);return}
 const base=entities.find(t=>on(t.rtsHeadquarters)&&rtsAlive(t)&&rtsBuilt(t)&&rtsTeamOf(t)===team)||o,centre=heroCenter(base,mode);
 for(const option of wantedBy(o,entities,globals)){
  if(!option.affordable)continue;
  for(let ring=1;ring<=5;ring++)for(let step=0;step<12;step++){
   const angle=step*Math.PI/6+ring*.4,radius=150+ring*90,point={x:Math.round(centre.x+Math.cos(angle)*radius),y:Math.round(centre.y+Math.sin(angle)*radius)};
   if(!rtsPlacementCheck(entities,option.model,point,mode).ok)continue;
   const builders=free.filter(t=>!idList(t.rtsBuilder.builds).length||idList(t.rtsBuilder.builds).includes(option.model.id));if(!builders.length)break;
   rtsPlaceBuilding(entities,option.model,point,{mode,globals,ctx,builders:[builders.slice().sort((a,b)=>Math.hypot(heroCenter(a,mode).x-point.x,heroCenter(a,mode).y-point.y)-Math.hypot(heroCenter(b,mode).x-point.x,heroCenter(b,mode).y-point.y))[0]]});
   return;
  }
 }
}
// One frame of construction. Called after the economy; does nothing without builders or sites.
export function updateRtsBuild(dt,ctx,{globals={},emitSignal=()=>{}}={}){
 const entities=ctx?.entities;if(!ctx?.playing||!Array.isArray(entities))return false;
 let any=false;for(const o of entities)if(o.rtsBuilder||o.rtsConstruction){any=true;break}
 if(!any)return false;
 const mode=ctx.mode==='3d'?'3d':'2d',frame=clamp(dt,0,.1);if(!(frame>0))return true;
 for(const o of [...entities]){
  if(!rtsAlive(o))continue;
  if(on(o.rtsBuilder))tickBuilder(o,entities,frame,mode,emitSignal);
  if(on(o.rtsCommander)&&o.rtsCommander.build===true)tickPlanner(o,entities,frame,mode,globals,ctx);
 }
 return true;
}

// Placement by the player: the HUD arms it, the pointer moves the ghost, a click confirms.
// View state only, never saved.
export const rtsPlacement={modelId:0,builderIds:[],point:null,ok:false,reason:''};
export function rtsBeginPlacement(model,builders=[]){if(!on(model?.rtsBuildable))return false;Object.assign(rtsPlacement,{modelId:model.id,builderIds:builders.map(o=>o.id),point:null,ok:false,reason:''});return true}
export function rtsCancelPlacement(){const active=rtsPlacement.modelId>0;Object.assign(rtsPlacement,{modelId:0,builderIds:[],point:null,ok:false,reason:''});return active}
export const rtsPlacing=()=>rtsPlacement.modelId>0;
export function rtsHoverPlacement(entities,point,mode='2d'){
 const model=entities.find(o=>o.id===rtsPlacement.modelId);if(!model){rtsCancelPlacement();return false}
 const check=rtsPlacementCheck(entities,model,point,mode);Object.assign(rtsPlacement,{point:{x:n(point?.x),y:n(point?.y)},ok:check.ok,reason:check.reason});return check.ok;
}
// Confirms at the point: returns the result of rtsPlaceBuilding; placement ends on success.
export function rtsConfirmPlacement(entities,point,{mode='2d',globals={},ctx=null}={}){
 const model=entities.find(o=>o.id===rtsPlacement.modelId);if(!model){rtsCancelPlacement();return {ok:false,site:null,reason:'Modèle introuvable'}}
 const builders=entities.filter(o=>rtsPlacement.builderIds.includes(o.id)&&on(o.rtsBuilder)&&rtsAlive(o));
 if(!builders.length){rtsCancelPlacement();return {ok:false,site:null,reason:'Plus de bâtisseur sélectionné'}}
 const result=rtsPlaceBuilding(entities,model,point,{mode,globals,ctx,builders});
 if(result.ok)rtsCancelPlacement();else Object.assign(rtsPlacement,{point:{x:n(point?.x),y:n(point?.y)},ok:false,reason:result.reason});
 return result;
}
