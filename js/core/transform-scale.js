// Unity-style Transform Scale shown on top of the stored sizes (w, h, depth3d).
// Scale = size / reference size. Nothing is migrated: the reference comes from
// an explicit `scaleBase` (set only on newly created objects that need one),
// otherwise from the asset's native size, otherwise 1 m (64 px) per axis.
import {get3dAsset,dimensions3d} from '../assets/catalog-3d.js';
import {getAsset} from '../assets/catalog.js';

export const UNIT=64;
const positive=v=>Number.isFinite(v)&&v>0;

export function scaleBase(o,mode){
 const keys=mode==='3d'?['w','h','depth3d']:['w','h'];
 const explicit=o?.scaleBase;
 if(explicit&&keys.every(k=>positive(explicit[k])))return Object.fromEntries(keys.map(k=>[k,explicit[k]]));
 if(mode==='3d'){
  const asset=o?.assetId&&!String(o.assetId).startsWith('primitive-')?get3dAsset(o.assetId):null;
  if(asset){const d=dimensions3d(asset);if(positive(d.w)&&positive(d.h)&&positive(d.d))return {w:d.w,h:d.h,depth3d:d.d}}
  return {w:UNIT,h:UNIT,depth3d:UNIT};
 }
 const asset=o?.assetId?getAsset(o.assetId):null;
 if(asset&&positive(asset.width)&&positive(asset.height))return {w:asset.width,h:asset.height};
 return {w:UNIT,h:UNIT};
}

export const sizeOf=(o,key)=>positive(o?.[key])?o[key]:key==='depth3d'&&positive(o?.w)?o.w:UNIT;

export function scaleOf(o,mode){
 const base=scaleBase(o,mode);
 return Object.fromEntries(Object.entries(base).map(([k,b])=>[k,Math.round(sizeOf(o,k)/b*1000)/1000]));
}

// Returns the stored size for a Scale value, or throws on invalid input.
export function sizeForScale(o,mode,key,scale){
 if(!Number.isFinite(scale)||scale<=0)throw Error('L’échelle doit être positive.');
 return scale*scaleBase(o,mode)[key];
}
