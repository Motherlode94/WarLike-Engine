// Compatibility bridge for archived WB 1.1–1.4 road/Gaia scene entities.
// Serialized schema and authored height samples are never recreated or reset.
import {validRoadSpline,roadSplineEntity} from './gaia-road-spline.js';
import {validTerrainHeightfield} from './gaia-terrain-physics.js';
import {validRoadJunction,roadJunctionEntity} from './gaia-road-junctions.js';
import {validRiver,validLake,refreshWaterFootprint} from './gaia-water.js';

export function portableGaiaSceneEntity(entity,id=entity?.id){
 if(!entity||!Number.isSafeInteger(id)||id<1)throw Error('Invalid Gaia scene entity id');
 if(entity.type==='road-junction'||entity.roadJunction3d){
  if(!validRoadJunction(entity.roadJunction3d))throw Error('Invalid saved Gaia road junction');
  const defaults=roadJunctionEntity(id,entity.roadJunction3d);
  return {...defaults,...structuredClone(entity),id,type:'road-junction',
   x:Number.isFinite(entity.x)?entity.x:defaults.x,
   y:Number.isFinite(entity.y)?entity.y:defaults.y,
   w:Number.isFinite(entity.w)&&entity.w>0?entity.w:defaults.w,
   h:Number.isFinite(entity.h)&&entity.h>0?entity.h:defaults.h,
   color:typeof entity.color==='string'&&/^#[0-9a-f]{6}$/i.test(entity.color)?entity.color:defaults.color,
   roadJunction3d:structuredClone(entity.roadJunction3d)};
 }
 if(entity.type==='road'){
  if(!validRoadSpline(entity.roadSpline))throw Error('Invalid saved Gaia road spline');
  const defaults=roadSplineEntity(id,entity.roadSpline,{name:entity.name||'Gaia Road'});
  return {...defaults,...structuredClone(entity),id,
   x:Number.isFinite(entity.x)?entity.x:defaults.x,
   y:Number.isFinite(entity.y)?entity.y:defaults.y,
   w:Number.isFinite(entity.w)&&entity.w>0?entity.w:defaults.w,
   h:Number.isFinite(entity.h)&&entity.h>0?entity.h:defaults.h,
   color:typeof entity.color==='string'&&/^#[0-9a-f]{6}$/i.test(entity.color)?entity.color:defaults.color,
   roadSpline:structuredClone(entity.roadSpline)};
 }
 // Gaia rivers and lakes; unreadable water data is kept as it is (not drawn, with a warning).
 if(entity.type==='water'||entity.gaiaRiver3d||entity.gaiaLake3d){
  const copy={...structuredClone(entity),id,type:'water',collision3d:false,color:typeof entity.color==='string'&&/^#[0-9a-f]{6}$/i.test(entity.color)?entity.color:'#2c8fbf'};
  if(!['x','y','w','h'].every(k=>Number.isFinite(copy[k]))||copy.w<=0||copy.h<=0){
   if(validRiver(copy.gaiaRiver3d)||validLake(copy.gaiaLake3d))refreshWaterFootprint(copy);else Object.assign(copy,{x:0,y:0,w:64,h:64});
  }
  return copy;
 }
 if(entity.type==='terrain3d'||entity.terrainHeightfield){
  if(!validTerrainHeightfield(entity.terrainHeightfield))throw Error('Invalid saved Gaia terrain heightfield');
  const t=entity.terrainHeightfield;
  const x=(t.offsetX-t.size/2)*64,y=(t.offsetZ-t.size/2)*64;
  return {...structuredClone(entity),id,type:'terrain3d',
   x:Number.isFinite(entity.x)?entity.x:x,
   y:Number.isFinite(entity.y)?entity.y:y,
   w:Number.isFinite(entity.w)&&entity.w>0?entity.w:t.size*64,
   h:Number.isFinite(entity.h)&&entity.h>0?entity.h:t.height*64,
   depth3d:Number.isFinite(entity.depth3d)&&entity.depth3d>0?entity.depth3d:t.size*64,
   color:typeof entity.color==='string'&&/^#[0-9a-f]{6}$/i.test(entity.color)?entity.color:'#52734d',
   terrainHeightfield:structuredClone(t)};
 }
 return null;
}
