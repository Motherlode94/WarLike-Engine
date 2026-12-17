// EXC.01 — editor-side generic terrain cut, on the existing Gaia heightfield.
// No separate terrain, no game rules. Preview never mutates the scene.
import {validTerrainHeightfield} from './gaia-terrain-physics.js';
import {createRoadSpline,sampleRoadSpline} from './gaia-road-spline.js';
import {applyRoadGradePlan} from './gaia-road-grading.js';
const finite=v=>typeof v==='number'&&Number.isFinite(v);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const smooth=t=>t*t*(3-2*t);
function projectToSegment(x,z,a,b){
 const dx=b.x-a.x,dz=b.z-a.z,l=dx*dx+dz*dz;
 const u=l>0?clamp(((x-a.x)*dx+(z-a.z)*dz)/l,0,1):0;
 return {distance:Math.hypot(x-a.x-u*dx,z-a.z-u*dz),u};
}
export function previewTerrainCut(entity,{points,width,depth,falloff=1,segmentsPerSpan=12,pathMode='smooth',startRamp=0,endRamp=0,wallProfile='smooth'}={}){
 const t=entity?.terrainHeightfield;
 if(!validTerrainHeightfield(t)||entity.enabled===false||!Number.isSafeInteger(entity.id))throw Error('Editable Gaia terrain required');
 if(!finite(width)||width<=0||width>60||!finite(depth)||depth<=0||depth>t.height||!finite(falloff)||falloff<0||falloff>32)throw Error('Invalid terrain cut dimensions');
 if(!Array.isArray(points)||points.length<2||points.length>64)throw Error('Invalid terrain cut points');
 const curve=createRoadSpline(points,{width:Math.max(1,width),elevationOffset:0});
 if(!['smooth','linear'].includes(pathMode)||!['smooth','linear'].includes(wallProfile))throw Error('Invalid terrain cut profile');
 if(!finite(startRamp)||startRamp<0||!finite(endRamp)||endRamp<0)throw Error('Invalid terrain cut ramp');
 const samples=pathMode==='linear'?curve.points.filter((p,i,a)=>i===0||Math.hypot(p.x-a[i-1].x,p.z-a[i-1].z)>1e-6):sampleRoadSpline(curve,{segmentsPerSpan});
 const lengths=[0];for(let i=1;i<samples.length;i++)lengths.push(lengths[i-1]+Math.hypot(samples[i].x-samples[i-1].x,samples[i].z-samples[i-1].z));
 const total=lengths.at(-1);
 if(startRamp+endRamp>total+1e-9)throw Error('Terrain cut ramps overlap');
 const rampAt=s=>Math.min(startRamp>0?clamp(s/startRamp,0,1):1,endRamp>0?clamp((total-s)/endRamp,0,1):1);
 const n=t.resolution,spacing=t.size/(n-1),half=width/2,limit=half+falloff;
 if(spacing>width/2)throw Error('Terrain resolution insufficient for requested cut');
 const minX=t.offsetX-t.size/2,minZ=t.offsetZ-t.size/2;
 const loX=Math.min(...samples.map(p=>p.x))-limit,hiX=Math.max(...samples.map(p=>p.x))+limit;
 const loZ=Math.min(...samples.map(p=>p.z))-limit,hiZ=Math.max(...samples.map(p=>p.z))+limit;
 if(loX<minX||hiX>minX+t.size||loZ<minZ||hiZ>minZ+t.size)throw Error('Cut crosses Gaia tile boundary; multi-tile cuts not supported');
 const ix0=clamp(Math.floor((loX-minX)/spacing),0,n-1),ix1=clamp(Math.ceil((hiX-minX)/spacing),0,n-1);
 const iz0=clamp(Math.floor((loZ-minZ)/spacing),0,n-1),iz1=clamp(Math.ceil((hiZ-minZ)/spacing),0,n-1);
 if((ix1-ix0+1)*(iz1-iz0+1)*(samples.length-1)>8000000)throw Error('Terrain cut preview exceeds sample budget');
 const changes=[];
 for(let iz=iz0;iz<=iz1;iz++)for(let ix=ix0;ix<=ix1;ix++){
  const x=minX+ix*spacing,z=minZ+iz*spacing;
  let weight=0;
  for(let i=1;i<samples.length;i++){
   const hit=projectToSegment(x,z,samples[i-1],samples[i]);
   if(hit.distance>limit)continue;
   const q=falloff>0?clamp((hit.distance-half)/falloff,0,1):0;
   const lateral=hit.distance<=half?1:falloff>0?1-(wallProfile==='smooth'?smooth(q):q):0;
   const along=lengths[i-1]+hit.u*(lengths[i]-lengths[i-1]);
   weight=Math.max(weight,lateral*rampAt(along));
  }
  if(weight<=0)continue;
  const index=iz*n+ix,before=t.heights[index],after=before-depth*weight/t.height;
  if(after< -1e-9)throw Error('Cut exceeds Gaia heightfield minimum; no changes made');
  if(before-Math.max(0,after)>1e-9)changes.push({index,before,after:Math.max(0,after)});
 }
 return {schema:'warlike.terrain.cut.plan.v1',changedSamples:changes.length,patches:changes.length?[{terrainId:entity.id,resolution:n,size:t.size,height:t.height,offsetX:t.offsetX,offsetZ:t.offsetZ,changes}]:[]};
}
export function applyTerrainCut(plan,entities,{reverse=false}={}){
 if(plan?.schema!=='warlike.terrain.cut.plan.v1'||!Array.isArray(plan.patches)||plan.patches.length>1)throw Error('Invalid terrain cut plan');
 for(const patch of plan.patches){
  if(!Array.isArray(patch.changes))throw Error('Invalid terrain cut samples');
  const indices=new Set();
  for(const c of patch.changes){
   if(!Number.isInteger(c.index)||indices.has(c.index)||!finite(c.before)||!finite(c.after)||c.after<0||c.before>1||c.after>c.before)throw Error('Invalid terrain cut samples');
   indices.add(c.index);
  }
 }
 return applyRoadGradePlan(plan,entities,{reverse});
}
