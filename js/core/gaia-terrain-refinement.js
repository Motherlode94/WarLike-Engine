// EXC.02a — lossless-at-original-samples editor-side heightfield refinement.
// Preserves v1 schema and its 257-sample maximum, never silently coarsens a tile.
import {validTerrainHeightfield} from './gaia-terrain-physics.js';
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export function terrainResolutionDiagnostics(entity){
 const t=entity?.terrainHeightfield;if(!validTerrainHeightfield(t))throw Error('Gaia terrain required');
 return {resolution:t.resolution,spacing:t.size/(t.resolution-1),maxResolution:257,maxRefinementFactor:Math.floor(256/(t.resolution-1))};
}
export function previewTerrainRefinement(entity,factor=2){
 const t=entity?.terrainHeightfield;
 if(!validTerrainHeightfield(t)||!Number.isSafeInteger(entity.id))throw Error('Gaia terrain required');
 const n=t.resolution,next=(n-1)*factor+1;
 if(!Number.isInteger(factor)||factor<2||next>257)throw Error('Refinement exceeds Gaia v1 resolution limit');
 const before=structuredClone(t),after=structuredClone(t);after.resolution=next;after.heights=[];
 const hasPaint=Array.isArray(t.paint)&&t.paint.length===n*n;
 if(t.paint!==undefined&&!hasPaint)throw Error('Invalid terrain paint data');
 if(hasPaint)after.paint=[];
 for(let iz=0;iz<next;iz++)for(let ix=0;ix<next;ix++){
  const u=ix/factor,v=iz/factor,a=Math.min(n-2,Math.floor(u)),b=Math.min(n-2,Math.floor(v)),fx=u-a,fz=v-b,k=b*n+a;
  const h=t.heights;
  const value=ix%factor===0&&iz%factor===0?h[Math.round(v)*n+Math.round(u)]:
   (h[k]*(1-fx)+h[k+1]*fx)*(1-fz)+(h[k+n]*(1-fx)+h[k+n+1]*fx)*fz;
  after.heights.push(Math.max(0,Math.min(1,value)));
  if(hasPaint)after.paint.push(t.paint[Math.round(v)*n+Math.round(u)]);
 }
 if(!validTerrainHeightfield(after))throw Error('Refined heightfield invalid');
 return {schema:'warlike.terrain.refinement.plan.v1',terrainId:entity.id,before,after};
}
export function applyTerrainRefinement(entity,plan,{reverse=false}={}){
 if(plan?.schema!=='warlike.terrain.refinement.plan.v1'||entity?.id!==plan.terrainId)throw Error('Invalid terrain refinement plan');
 const from=reverse?plan.after:plan.before,to=reverse?plan.before:plan.after;
 if(!validTerrainHeightfield(from)||!validTerrainHeightfield(to)||!same(entity.terrainHeightfield,from))throw Error('Stale Gaia refinement preview');
 // Recompute the expected target to reject modified or fabricated plans.
 const factor=(plan.after.resolution-1)/(plan.before.resolution-1);
 const expected=previewTerrainRefinement({id:entity.id,terrainHeightfield:plan.before},factor);
 if(!same(expected.after,plan.after))throw Error('Invalid terrain refinement target');
 entity.terrainHeightfield=structuredClone(to);
 entity.terrainRevision3d=(Number(entity.terrainRevision3d)||0)+1;
 return entity.terrainHeightfield;
}
