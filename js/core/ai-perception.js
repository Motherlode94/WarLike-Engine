import {collisionBox3d,segmentBox3d,activeBody3d,raycastScene3d} from './collision-3d.js';
import {collisionBackend3d} from './collision-backend-3d.js';
import {traceNativeSegments3d} from './native-3d.js';
// Shared 2D/3D perception for AI, combat and Blueprint conditions.
const finite=(value,fallback=0)=>Number.isFinite(Number(value))?Number(value):fallback;
export const spatialActor3d=o=>o?.type==='mesh3d'||o?.playable3d===true||Number.isFinite(o?.depth3d);
const in3d=(a,b,mode)=>mode==='3d'||mode!=='2d'&&(spatialActor3d(a)||spatialActor3d(b));
export const actorDistance=(a,b,{mode}={})=>Math.hypot(finite(a?.x)-finite(b?.x),finite(a?.y)-finite(b?.y),in3d(a,b,mode)?(finite(a?.elevation3d)-finite(b?.elevation3d))*64:0);
export const healthOf=entity=>finite(entity?.stats?.health??entity?.hp,100);
export const factionOf=entity=>String(entity?.aiFaction||(entity?.team??entity?.threatIntel?.faction??'neutral'));
const hasFaction=entity=>!!entity?.aiFaction||entity?.team!=null||!!entity?.threatIntel?.faction;
export function sameFaction(a,b){return !!a&&!!b&&hasFaction(a)&&hasFaction(b)&&factionOf(a)===factionOf(b)}
export function isHostileTo(actor,target,player=target){
 if(!actor||!target||actor===target||sameFaction(actor,target))return false;
 const relation=actor.ai?.relation??actor.threatIntel?.relation;
 if(target===player&&relation)return relation==='hostile'||relation==='suspicious';
 // Legacy enemies remain hostile to the player. NPC-vs-NPC combat requires
 // explicit factions or a Blueprint target and still protects same-faction actors.
 return target===player||actor.aiTargetId===target.id||(hasFaction(actor)&&hasFaction(target)&&factionOf(actor)!=='neutral'&&factionOf(target)!=='neutral');
}
export function isAiObstacle(entity,actor,target){
 return entity!==actor&&entity!==target&&activeBody3d(entity)&&entity.collision3d!==false&&
  entity.sequenceEnabled!==false&&!entity._sequenceDestroyed&&!entity._hiddenInVehicle&&
  !entity.tags?.includes('ai-walkable')&&
  !entity.lightType&&!entity.audioEnabled&&!entity.ai&&!entity.playable3d&&entity.type!=='player'&&entity.type!=='character'&&
  (entity.solid3d===true||entity.type==='object'||entity.type==='mesh3d');
}
export function hasLineOfSight(actor,target,entities,{mode}={}){
 if(!actor||!target)return false;
 if(in3d(actor,target,mode)){
  const center=o=>{const b=collisionBox3d(o);return {x:b.x+b.w/2,y:b.y+b.d/2,z:b.z+b.h*.6}},from=center(actor),to=center(target);
  if(collisionBackend3d()?.owns(actor)){
   const origin=[from.x/64,from.z/64,from.y/64],direction=[(to.x-from.x)/64,(to.z-from.z)/64,(to.y-from.y)/64];
   const obstacles=entities.filter(o=>isAiObstacle(o,actor,target));
   return !raycastScene3d(origin,direction,obstacles,{maxDistance:Math.hypot(...direction)});
  }
  const boxes=entities.filter(o=>isAiObstacle(o,actor,target)).map(collisionBox3d);
  if(!boxes.length)return true;
  const accelerated=traceNativeSegments3d([{from,to}],boxes);
  return accelerated!==null?accelerated[0].index<0:!boxes.some(box=>segmentBox3d(from,to,box)!==null);
 }
 const x0=finite(actor.x)+finite(actor.w)*.5,y0=finite(actor.y)+finite(actor.depth3d,finite(actor.h))*.5;
 const x1=finite(target.x)+finite(target.w)*.5,y1=finite(target.y)+finite(target.depth3d,finite(target.h))*.5;
 return !entities.some(obstacle=>{
  if(!isAiObstacle(obstacle,actor,target))return false;
  let near=0,far=1;
  for(const [start,delta,min,max] of [
   [x0,x1-x0,finite(obstacle.x),finite(obstacle.x)+finite(obstacle.w)],
   [y0,y1-y0,finite(obstacle.y),finite(obstacle.y)+finite(obstacle.depth3d,finite(obstacle.h))]
  ]){
   if(Math.abs(delta)<1e-8){if(start<min||start>max)return false;continue}
   const a=(min-start)/delta,b=(max-start)/delta;
   near=Math.max(near,Math.min(a,b));far=Math.min(far,Math.max(a,b));
   if(near>far)return false;
  }
  return near<1&&far>0;
 });
}
export function perceiveTarget(actor,target,entities,{mode}={}){
 const ai=actor.ai||{},dx=finite(target?.x)-finite(actor.x),dy=finite(target?.y)-finite(actor.y);
 const distance=actorDistance(actor,target,{mode}),inRange=activeBody3d(target)&&distance<=Math.max(0,finite(ai.detection,450));
 const fov=Math.max(0,Math.min(360,finite(ai.fieldOfView,360)));
 // 0 degrees faces +X, 90 degrees faces +Y (ground Z in the 3D workspace).
 const facing=finite(actor.rotation)*Math.PI/180;
 const inView=distance<.001||fov>=360||(dx*Math.cos(facing)+dy*Math.sin(facing))/(Math.hypot(dx,dy)||1)>=Math.cos(fov*Math.PI/360);
 const lineOfSight=inRange&&hasLineOfSight(actor,target,entities,{mode});
 return {distance,visible:inRange&&inView&&lineOfSight,
  detected:inRange&&inView&&(ai.requireLineOfSight!==true||lineOfSight)};
}

export function selectHostileTarget(actor,entities,player,{mode,preferredId=null}={}){
 if(!activeBody3d(actor)||healthOf(actor)<=0)return null;
 const eligible=target=>target!==actor&&activeBody3d(target)&&healthOf(target)>0&&isHostileTo(actor,target,player);
 // Retaining an acquired target avoids a full perception scan on every combat frame.
 const preferred=preferredId!=null?entities.find(target=>target.id===preferredId):null;
 if(eligible(preferred)&&perceiveTarget(actor,preferred,entities,{mode}).detected)return preferred;
 const range=Math.max(0,finite(actor.ai?.detection,450));
 const candidates=entities.filter(eligible).map(target=>({target,distance:actorDistance(actor,target,{mode})}))
  .filter(candidate=>candidate.distance<=range).sort((a,b)=>a.distance-b.distance);
 return candidates.find(({target})=>perceiveTarget(actor,target,entities,{mode}).detected)?.target??null;
}
