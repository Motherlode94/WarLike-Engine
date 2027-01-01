// WB 2.1 — Create actual city buildings from existing WarLike 3D assets.
// Roads and Gaia heightfields remain authoritative; this module never
// creates another terrain or moves the source road.
import {sampleRoadSpline,validRoadSpline,ROAD_SPLINE_SCHEMA} from './gaia-road-spline.js';
import {heightfieldAt3d,validTerrainHeightfield} from './gaia-terrain-physics.js';
import {seededRandom} from './gaia-terrain-look.js';
import {validLake,validRiver} from './gaia-water.js';
import {prefab3d} from '../assets/catalog-3d.js';

const length=(a,b)=>Math.hypot(b.x-a.x,b.z-a.z);
const finite=n=>Number.isFinite(n);
const tilesAt=(tiles,x,z)=>{
 let h=null;
 for(const tile of tiles){
  if(tile.enabled===false||!validTerrainHeightfield(tile.terrainHeightfield))continue;
  const y=heightfieldAt3d(tile.terrainHeightfield,x,z);
  if(y!==null)h=h===null?y:Math.max(h,y);
 }
 return h;
};
function sampleAtDistance(samples,target){
 let distance=0;
 for(let i=1;i<samples.length;i++){
  const a=samples[i-1],b=samples[i],seg=length(a,b);
  if(seg<1e-7)continue;
  if(distance+seg>=target){
   const t=(target-distance)/seg;
   return {x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t,tangent:{x:(b.x-a.x)/seg,z:(b.z-a.z)/seg}};
  }
  distance+=seg;
 }
 return null;
}
const overlaps=(a,b,margin=0)=>a.x<b.x+b.w+margin&&a.x+a.w+margin>b.x&&a.y<b.y+(b.depth3d??b.h)+margin&&a.y+(a.depth3d??a.h)+margin>b.y;
/**
 * Reject a building footprint that crosses another authored road corridor.
 * Conservative segment-vs-expanded-footprint clipping preserves space for
 * vehicles and future sidewalks at perpendicular or oblique intersections.
 * The spline and all geometry are measured in Gaia metres.
 */
const segmentHitsBox=(a,b,minX,maxX,minZ,maxZ)=>{
 let enter=0,exit=1;
 const dX=b.x-a.x,dZ=b.z-a.z;
 for(const [p,q] of [[-dX,a.x-minX],[dX,maxX-a.x],[-dZ,a.z-minZ],[dZ,maxZ-a.z]]){
  if(Math.abs(p)<1e-12){if(q<0)return false;continue}
  const r=q/p;
  if(p<0)enter=Math.max(enter,r);
  else exit=Math.min(exit,r);
  if(enter>exit)return false;
 }
 return true;
};
export function cityFootprintCrossesRoad(building,road,{shoulder=1.5}={}){
 if(!validRoadSpline(road)||!Number.isFinite(shoulder)||shoulder<0||shoulder>20)
  throw Error('Invalid road corridor clearance');
 const depth=building?.depth3d??building?.h;
 if(!Number.isFinite(building?.x)||!Number.isFinite(building?.y)||!Number.isFinite(building?.w)||!Number.isFinite(depth)||building.w<=0||depth<=0)
  throw Error('Invalid city building footprint');
 const buffer=road.width/2+shoulder;
 const minX=building.x/64-buffer,maxX=(building.x+building.w)/64+buffer;
 const minZ=building.y/64-buffer,maxZ=(building.y+depth)/64+buffer;
 const points=sampleRoadSpline(road,{segmentsPerSpan:12});
 for(let i=1;i<points.length;i++)if(segmentHitsBox(points[i-1],points[i],minX,maxX,minZ,maxZ))return true;
 return false;
}

export function cityBuildingsAlongRoad(roadEntity,terrainEntities,existingEntities,{firstId=1,spacing=18,setback=4,maxBuildings=40,assets=['building-house','building-garage','building-hangar']}={}){
 const road=roadEntity?.roadSpline;
 if(!validRoadSpline(road))throw Error('City Builder needs a valid Gaia road');
 if(!Array.isArray(terrainEntities)||!Array.isArray(existingEntities))throw Error('City Builder needs Gaia terrain and scene entities');
 if(!Number.isSafeInteger(firstId)||firstId<1||!finite(spacing)||spacing<6||spacing>100||!finite(setback)||setback<1||setback>50||!Number.isInteger(maxBuildings)||maxBuildings<1||maxBuildings>200||!Array.isArray(assets)||!assets.length)
  throw Error('Invalid City Builder settings');
 const samples=sampleRoadSpline(road,{segmentsPerSpan:12});
 let total=0;for(let i=1;i<samples.length;i++)total+=length(samples[i-1],samples[i]);
 const added=[],occupied=[...existingEntities].filter(o=>Number.isFinite(o.x)&&Number.isFinite(o.y)&&Number.isFinite(o.w)&&o.w>0&&!o.roadSpline&&!o.terrainHeightfield);
 const crossRoads=existingEntities.filter(o=>o.id!==roadEntity.id&&o.enabled!==false&&validRoadSpline(o.roadSpline)).map(o=>o.roadSpline);
 for(let distance=spacing/2;distance<total-spacing/3&&added.length<maxBuildings;distance+=spacing){
  const p=sampleAtDistance(samples,distance);if(!p)break;
  for(const side of [-1,1]){
   if(added.length>=maxBuildings)break;
   const assetId=assets[(added.length+Math.floor(distance/spacing))%assets.length];
   const building=prefab3d(assetId,firstId+added.length);
   if(!building||!building.w||!building.depth3d||building.collision3d===false)continue;
   const normal={x:-p.tangent.z,z:p.tangent.x};
   const lateral=road.width/2+setback+Math.max(building.w,building.depth3d)/128;
   const cx=p.x+normal.x*lateral*side,cz=p.z+normal.z*lateral*side;
   const halfX=building.w/128,halfZ=building.depth3d/128;
   const corners=[[cx-halfX,cz-halfZ],[cx+halfX,cz-halfZ],[cx-halfX,cz+halfZ],[cx+halfX,cz+halfZ]];
   const heights=corners.map(([x,z])=>tilesAt(terrainEntities,x,z));
   if(heights.some(h=>h===null)||Math.max(...heights)-Math.min(...heights)>.75)continue;
   const center=tilesAt(terrainEntities,cx,cz);
   if(center===null)continue;
   building.x=Math.round(cx*64-building.w/2);
   building.y=Math.round(cz*64-building.depth3d/2);
   building.elevation3d=Math.max(...heights);
   building.rotation=Math.atan2(p.tangent.x,p.tangent.z)*180/Math.PI;
   building.citySourceRoadId=roadEntity.id;
   building.cityGenerator='warlike.city.roads.v1';
   if(occupied.some(o=>overlaps(building,o,64))||crossRoads.some(other=>cityFootprintCrossesRoad(building,other)))continue;
   occupied.push(building);added.push(building);
  }
 }
 return added;
}

// Layout presets use the same editable, collision-enabled catalogue as + Quartier.
// A settlement creates scenery only. Never write roads or gameplay into the scene.
export const settlementProfiles=Object.freeze({
 village:{label:'Village',spacing:14,assets:['house','house','garage','house']},
 city:{label:'Ville',spacing:7,assets:['house','garage','house','house','tower']},
 industry:{label:'Zone industrielle',spacing:11,assets:['hangar','garage','hangar']},
 base:{label:'Base militaire',spacing:10,assets:['tower','hangar','garage','hangar']}
});
// Bounding circles also cover the corners when the prefab rotates.
const footprint=o=>{
 const w=o.w/64,d=(o.depth3d??o.h??o.w)/64;
 return {x:o.x/64+w/2,z:o.y/64+d/2,r:Math.hypot(w,d)/2};
};
function hitsCorridor(points,x,z,r){
 for(let i=1;i<points.length;i++){
  if(segmentHitsBox(points[i-1],points[i],x-r,x+r,z-r,z+r))return true;
 }
 return false;
}
// Walk a sampled road once. Keep the same spacing even where the path leaves the tile.
function* roadsideLots({points,padding,id},spacing,t,rand){
 let next=spacing*(.3+.4*rand());
 for(let i=1;i<points.length;i++){
  const a=points[i-1],b=points[i],len=length(a,b);
  if(!finite(len)||len<1e-6)continue;
  const dx=(b.x-a.x)/len,dz=(b.z-a.z)/len;
  const radius=t.size/2+padding+5;
  if(segmentHitsBox(a,b,t.offsetX-radius,t.offsetX+radius,t.offsetZ-radius,t.offsetZ+radius)){
   const mid=(t.offsetX-a.x)*dx+(t.offsetZ-a.z)*dz;
   const start=Math.max(0,Math.ceil((mid-radius*2-next)/spacing));
   const end=Math.min(Math.ceil((len-next)/spacing),start+Math.ceil(radius*4/spacing)+1);
   for(let j=start;j<end;j++){
    const s=next+j*spacing;
    for(const side of [-1,1]){
     const shift=side*(padding+4);
     yield {x:a.x+dx*s-dz*shift,z:a.z+dz*s+dx*shift,rotation:Math.atan2(dx,dz)*180/Math.PI,id};
    }
   }
  }
  next=((next-len)%spacing+spacing)%spacing;
 }
}
// Without a local road, expand out from a seeded centre. Do not create a hidden road.
function* blockLots(t,profile,rand){
 const {spacing}=settlementProfiles[profile],jitter=profile==='village' ? .18 : 0;
 const x=t.offsetX+(rand()-.5)*t.size*.22,z=t.offsetZ+(rand()-.5)*t.size*.22;
 const rings=Math.min(20,Math.ceil(t.size/spacing));
 for(let k=0;k<=rings;k++)for(let i=-k;i<=k;i++)for(let j=-k;j<=k;j++){
  if(Math.max(Math.abs(i),Math.abs(j))!==k)continue;
  yield {x:x+(i+jitter*(rand()*2-1))*spacing,z:z+(j+jitter*(rand()*2-1))*spacing,rotation:j<0?0:180};
 }
}
export function planGaiaBuildings(tile,entities,{profile,seed,limit=20,firstId=1}){
 firstId=entities.reduce((n,o)=>Number.isSafeInteger(o.id)?Math.max(n,o.id+1):n,firstId);
 if(!Object.hasOwn(settlementProfiles,profile)||!validTerrainHeightfield(tile?.terrainHeightfield)
  ||!Number.isInteger(limit)||limit<1||limit>40||!Number.isSafeInteger(firstId)||firstId<1||!Number.isSafeInteger(firstId+limit))
  throw Error('Vérifier le profil et le nombre de bâtiments (1 à 40)');
 const t=tile.terrainHeightfield,rand=seededRandom(seed),{assets,spacing}=settlementProfiles[profile];
 const roads=[],corridors=[],lakes=[],occupied=[],added=[];
 for(const o of entities){
  if(o.enabled===false||o.terrainHeightfield||o.lightType||o.sceneCamera3d||o.uiCanvas)continue;
  if(validRoadSpline(o.roadSpline)){
   const points=sampleRoadSpline(o.roadSpline,{segmentsPerSpan:16});
   const padding=o.roadSpline.width/2+(Number(o.roadStreetscape3d?.sidewalkWidth)||1.8)+1;
   const path={points,padding,id:o.id};
   corridors.push(path);
   if(hitsCorridor(points,t.offsetX,t.offsetZ,t.size/2))roads.push(path);
  }else if(validRiver(o.gaiaRiver3d)){
   const river=o.gaiaRiver3d;
   const points=sampleRoadSpline({schema:ROAD_SPLINE_SCHEMA,points:river.points,width:1,elevationOffset:0},{segmentsPerSpan:16});
   corridors.push({points,padding:river.width*.6+2});
  }else if(validLake(o.gaiaLake3d))lakes.push(o.gaiaLake3d);
  else if(finite(o.x)&&finite(o.y)&&o.w>0)occupied.push(footprint(o));
 }
 function* lots(){
  if(roads.length)for(const road of roads)yield* roadsideLots(road,spacing,t,rand);
  else yield* blockLots(t,profile,rand);
 }
 // Test conservative bounds even for rotated buildings. Sample the centre and
 // edges of each foundation against the same triangles as the road surface.
 let taken=0,b=null;
 for(const lot of lots()){
  b??=prefab3d('building-'+assets[taken%assets.length],firstId+added.length);
  if(!b?.collision3d)throw Error('Bâtiment du catalogue indisponible');
  b.x=Math.round(lot.x*64-b.w/2);b.y=Math.round(lot.z*64-b.depth3d/2);
  const {x,z,r}=footprint(b);
  if(Math.max(Math.abs(x-t.offsetX),Math.abs(z-t.offsetZ))+r>t.size/2)continue;
  if(lakes.some(l=>Math.hypot(l.x-x,l.z-z)<=l.radius+r+1)
   ||corridors.some(c=>hitsCorridor(c.points,x,z,r+c.padding)))continue;
  const heights=[];
  for(const dx of [-r,0,r])for(const dz of [-r,0,r])heights.push(heightfieldAt3d(t,x+dx,z+dz,true));
  if(heights.includes(null)||Math.max(...heights)-Math.min(...heights)>.6)continue;
  const obstacle=occupied.find(p=>Math.hypot(p.x-x,p.z-z)<p.r+r+1);
  if(!obstacle){
   b.rotation=lot.rotation;
   b.elevation3d=(Number(tile.elevation3d)||0)+Math.max(...heights);
   if(lot.id!=null)b.citySourceRoadId=lot.id;
   b.cityGenerator='warlike.city.procedural.v1';
   added.push(b);occupied.push({x,z,r});
  }
  // An unchanged lot already built by the previous Apply consumes its slot.
  if(!obstacle||Math.hypot(obstacle.x-x,obstacle.z-z)<.02){taken++;b=null}
  if(taken>=limit)break;
 }
 return added;
}
