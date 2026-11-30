import {moveHero,heroCenter,heroBox,solidHero3d} from './hero-movement.js';
import {solidCollider2d} from './physics-2d.js';
import {findEnginePath} from './native-3d.js';
import {damage} from './gameplay-components.js';
import {healthOf,sameFaction,hasLineOfSight} from './ai-perception.js';
import {awardExperience,progressionDamageScale} from './rpg-progression.js';
import {emitFx} from './fx-runtime.js';
import {FORMATIONS,formationOffsets,facingTowards} from './rts-command.js';
const n=(v,d=0)=>Number.isFinite(Number(v))?Number(v):d;
export const defaultTacticalUnit=()=>({enabled:true,speed:100,attackRange:190,damage:9,attackInterval:.8,followDistance:95,autoAttack:true,passFriendlyUnits:true});
// A Harvester or a Builder (RTS extension) moves with the same orders, with or without a Tactical Unit.
export const isRtsUnit=o=>o?.tacticalUnit?o.tacticalUnit.enabled!==false:o?.rtsHarvester?o.rtsHarvester.enabled!==false:o?.rtsBuilder&&typeof o.rtsBuilder==='object'?o.rtsBuilder.enabled!==false:Array.isArray(o?.tags)&&o.tags.includes('rts-unit');
// What a left click selects in Play: units, and the buildings of the RTS extension
// (their production panel opens when selected). Orders still go to units only.
export const isRtsSelectable=o=>isRtsUnit(o)||!!o&&o.enabled!==false&&[o.rtsProduction,o.rtsHeadquarters,o.rtsDepot,o.rtsConstruction].some(c=>c&&c.enabled!==false);
// Move / attack-move with an oriented formation; `queue` appends a Shift waypoint.
// Without options the call keeps the historical box layout and plain move order.
export function orderRtsMove(entities,ids,target,{type='move',queue=false,formation=null}={}){
 if(!target||![target.x,target.y].every(Number.isFinite)||!['move','attackMove'].includes(type))return 0;const selected=entities.filter(o=>ids.includes(o.id)&&isRtsUnit(o));if(!selected.length)return 0;
 let slots;
 if(formation&&FORMATIONS.includes(formation)){const c={x:selected.reduce((a,o)=>a+heroCenter(o,'2d').x,0)/selected.length,y:selected.reduce((a,o)=>a+heroCenter(o,'2d').y,0)/selected.length};slots=formationOffsets(selected.length,formation,facingTowards(c,target),Math.max(42,...selected.map(o=>Math.max(o.w,o.depth3d??o.h)*1.3)));}
 else{const columns=Math.ceil(Math.sqrt(selected.length));slots=selected.map((o,i)=>[(i%columns-(columns-1)/2)*Math.max(42,o.w*1.3),(Math.floor(i/columns)-(Math.ceil(selected.length/columns)-1)/2)*Math.max(42,(o.depth3d??o.h)*1.3)]);}
 selected.forEach((o,i)=>{const order={type,x:target.x+slots[i][0],y:target.y+slots[i][1]};
  if(queue&&o.rtsOrder){(o.rtsQueue??=[]).push(order);if(o.rtsQueue.length>16)o.rtsQueue.shift();}else{o.rtsOrder=order;delete o.rtsQueue;delete o._rtsPath;}});
 return selected.length;
}
export function orderRtsGroup(entities,ids,type,targetId=null){
 if(!['follow','hold','attack'].includes(type))return 0;const target=entities.find(o=>o.id===targetId);let count=0;
 for(const o of entities){if(!ids.includes(o.id)||!isRtsUnit(o)||healthOf(o)<=0)continue;if(type!=='hold'&&(!target||target===o||healthOf(target)<=0)||type==='attack'&&sameFaction(o,target))continue;o.rtsOrder={type,...(type!=='hold'?{targetId}: {})};delete o._rtsPath;count++}return count;
}
export function updateRtsOrders(entities,dt,playing,{mode='2d',passFriendlyUnits=false}={}){
 if(!playing||!Number.isFinite(dt)||dt<=0)return;const frame=Math.min(dt,.1);
 for(const o of entities){
  // Inactive GameObjects (unit templates, objects switched off) neither move nor fight.
  if(!isRtsUnit(o)||healthOf(o)<=0||o.sequenceEnabled===false||o.enabled===false)continue;const cfg=o.tacticalUnit||o.rtsHarvester||{},origin=heroCenter(o,mode);o._rtsCooldown=Math.max(0,n(o._rtsCooldown)-frame);
  let order=o.rtsOrder,enemy=null,goal=null,stop=3;
  if(order?.type==='attack'){enemy=entities.find(t=>t.id===order.targetId&&healthOf(t)>0&&!sameFaction(o,t));if(!enemy){delete o.rtsOrder;order=null}}
  // Attack-move engages anything hostile met on the way, even with Auto-attack off.
  if(!enemy&&(cfg.autoAttack!==false||order?.type==='attackMove')&&(o.tacticalUnit||order?.type==='attackMove'))enemy=entities.filter(t=>t!==o&&(t.ai?.enabled||t.tags?.includes('enemy')||t.tags?.includes('battlefield-soldier'))&&healthOf(t)>0&&!sameFaction(o,t)&&t.sequenceEnabled!==false&&t.enabled!==false).map(t=>({t,d:Math.hypot(heroCenter(t,mode).x-origin.x,heroCenter(t,mode).y-origin.y)})).filter(t=>t.d<=Math.max(1,n(cfg.attackRange,190))).sort((a,b)=>a.d-b.d)[0]?.t;
  if(enemy){const at=heroCenter(enemy,mode),distance=Math.hypot(at.x-origin.x,at.y-origin.y,at.z-origin.z),range=Math.max(1,n(cfg.attackRange,190));
   if(distance<=range&&hasLineOfSight(o,enemy,entities)){
    if(o._rtsCooldown===0){const before=healthOf(enemy);if(enemy.tags?.includes('battlefield-soldier'))enemy._battlefieldThreat=o.id;damage(enemy,Math.max(0,n(cfg.damage,9))*progressionDamageScale(o)*(o.heroState?.commandTime>0?1.25:1));o._rtsCooldown=Math.max(.1,n(cfg.attackInterval,.8));o.animation='attack';for(let i=0;i<6;i++)emitFx('electric',{x:origin.x+(at.x-origin.x)*i/6,y:origin.y+(at.y-origin.y)*i/6,z:origin.z+(at.z-origin.z)*i/6},{mode,count:1,color:'#ffdb88',speed:0,lifetime:.15});if(before>0&&healthOf(enemy)<=0){awardExperience(o,30);enemy.animation='death'}}
    continue;
   // Ordered to attack: close in to firing range; already in range but the view is
   // blocked (a building, another object) → keep closing in instead of standing idle for ever.
   }if(order?.type==='attack'){goal=at;stop=distance<=range?Math.min(48,range*.8):range*.8}
  }
  if(!goal&&(order?.type==='move'||order?.type==='attackMove'))goal={x:order.x,y:order.y};
  if(!goal&&order?.type==='follow'){const target=entities.find(t=>t.id===order.targetId&&healthOf(t)>0);if(!target){delete o.rtsOrder;continue}goal=heroCenter(target,mode);stop=Math.max(32,n(cfg.followDistance,95))}
  if(!goal){if(o.animation==='walk'||o.animation==='run')o.animation='idle';continue}
  const distance=Math.hypot(goal.x-origin.x,goal.y-origin.y);if(distance<stop){if(order?.type==='move'||order?.type==='attackMove'){delete o.rtsOrder;delete o._rtsPath;
   // Shift-queued waypoints run one after another.
   if(o.rtsQueue?.length){o.rtsOrder=o.rtsQueue.shift();if(!o.rtsQueue.length)delete o.rtsQueue;continue}}o.animation='idle';continue}
  // Company squads can pass allied soldiers, while friendly buildings remain solid.
  // Use the same collision set for pathfinding and movement to avoid deadlocks.
  const passAllies=passFriendlyUnits||cfg.passFriendlyUnits===true;
  // Fallen units do not block the living: a corpse on the way used to stop a whole wave.
  const fallen=t=>t!==o&&healthOf(t)<=0&&(t.tacticalUnit||t.rtsHarvester||t.rtsBuilder||t.companyUnit||t.ai||t.type==='character'||t.tags?.includes?.('rts-unit'));
  const standing=entities.some(fallen)?entities.filter(t=>!fallen(t)):entities;
  const collisionEntities=passAllies?standing.filter(t=>t===o||!sameFaction(o,t)||!(t.companyUnit||isRtsUnit(t)||t.playable3d||t.controller2d||t.type==='player')):standing;
  const actorBox=mode==='3d'?heroBox(o,'3d'):null;
  const obstacles=collisionEntities.filter(t=>{if(t===o||t.id===order?.targetId||!(passAllies||!sameFaction(o,t)))return false;if(mode!=='3d')return solidCollider2d(t);if(!solidHero3d(t))return false;const box=heroBox(t,'3d');return box.z<actorBox.z+actorBox.h-.001&&box.z+box.h>actorBox.z+.001});
  let target=goal;
  if(obstacles.length){o._rtsRepath=n(o._rtsRepath)-frame;if(o._rtsRepath<=0||!Array.isArray(o._rtsPath)){
    const start=passAllies?origin:{x:o.x,y:o.y},end=passAllies?goal:{x:goal.x-o.w/2,y:goal.y-(o.depth3d??o.h)/2};
    o._rtsPath=findEnginePath(start,end,obstacles.map(t=>({...t,h:mode==='3d'?t.depth3d??t.h:t.h})),{cellSize:32,padding:Math.max(o.w,o.depth3d??o.h)*(passAllies?.5:.3)+(passAllies?4:0),maxNodes:1200});o._rtsRepath=.65}
   const at=passAllies?origin:o;
   const hadPath=o._rtsPath?.length>0;
   while(o._rtsPath?.length&&Math.hypot(o._rtsPath[0].x-at.x,o._rtsPath[0].y-at.y)<8)o._rtsPath.shift();if(o._rtsPath?.length){const p=o._rtsPath[0];target=passAllies?p:{x:p.x+o.w/2,y:p.y+(mode==='3d'?o.depth3d??o.h:o.h)/2}}
   // Last waypoint reached, or already inside the goal's cell: finish on the goal
   // itself. Without this the unit stopped a few pixels short and kept its order
   // for ever (queued waypoints never started). No route at all still waits.
   else if(!hadPath&&distance>32)continue;
  }
  // Separation steering (boids): allied RTS units closer than one body width push apart,
  // so groups spread into their formation instead of stacking on one point.
  let sepX=0,sepY=0;const body=Math.max(24,o.w);for(const t of entities){if(t===o||!isRtsUnit(t)||healthOf(t)<=0||!sameFaction(o,t))continue;const tc=heroCenter(t,mode),ox=origin.x-tc.x,oy=origin.y-tc.y,dd=Math.hypot(ox,oy);if(dd>0&&dd<body){const w=(body-dd)/body;sepX+=ox/dd*w;sepY+=oy/dd*w;}}
  const rawX=target.x-origin.x,rawY=target.y-origin.y,rawLength=Math.hypot(rawX,rawY)||1,dx=rawX/rawLength+sepX*.6,dy=rawY/rawLength+sepY*.6,length=Math.hypot(dx,dy)||1,step=Math.min(distance,Math.max(1,n(cfg.speed,n(o.rtsSpeed,n(o.ai?.speed,70))))*frame);moveHero(o,dx/length*step,dy/length*step,0,collisionEntities,mode);o.animation='walk';if(mode==='3d')o.rotation=Math.atan2(-dx,dy)*180/Math.PI;else if(Math.abs(dx)>.01)o.flipX=dx<0;
 }
}
