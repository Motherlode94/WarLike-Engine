// GPU instancing for the 3D renderer (Unity: GPU Instancing on a material).
// Collects draws that share a mesh and material so the renderer can issue one
// instanced draw call for all of them. Pure data: no WebGL here.
// Per instance: position (3) · scale (3) · rotation quaternion (4) · colour (4).
export const instanceStride3d=14;
export function createInstanceBatches3d(){
 const byMesh=new Map(),order=[];
 return {
  // `single` draws this one object the ordinary way; used when its batch stays alone.
  add(mesh,roughness,metallic,castShadows,shadowOnly,position,scale,rotation,color,single,unshadowed=false){
   let variants=byMesh.get(mesh);if(!variants){variants=new Map();byMesh.set(mesh,variants)}
   const key=roughness+'|'+metallic+'|'+(castShadows?1:0)+(shadowOnly?1:0)+(unshadowed?1:0);
   let batch=variants.get(key);
   if(!batch){
    const values=[],singles=[];
    batch={mesh,roughness,metallic,castShadows:!!castShadows,shadowOnly:!!shadowOnly,unshadowed:!!unshadowed,count:0,singles,values,data:()=>new Float32Array(values)};
    variants.set(key,batch);order.push(batch);
   }
   batch.values.push(position[0],position[1],position[2],scale[0],scale[1],scale[2],rotation[0],rotation[1],rotation[2],rotation[3],color[0],color[1],color[2],color[3]??1);
   batch.singles.push(single);batch.count++;
   return batch;
  },
  list:()=>order
 };
}

// Lossless indexing of expanded animated GLB corners. Source vertex identity
// guarantees the same deformation; attributes preserve UV seams and materials.
export function indexedAnimatedCorners3d(part){
 const ids=part.motion?.indices,count=part.vertices.length/6;
 if(!ids||ids.length!==count||count<3)return null;
 const streams=[[part.vertices,6],[part.vertexColors,4],[part.texcoords,2],...Object.values(part.materialMaps||{}).map(m=>[m?.texcoords,2])].filter(([a])=>a);
 const seen=new Map(),corners=[],indices=new Uint32Array(count);
 for(let i=0;i<count;i++){
  const key=[ids[i]];
  for(const [a,n] of streams)for(let k=0;k<n;k++)key.push(a[i*n+k]);
  const signature=key.join('|');let index=seen.get(signature);
  if(index===undefined){index=corners.length;seen.set(signature,index);corners.push(i)}
  indices[i]=index;
 }
 // WebGL1 core supports unsigned short indices without an extension.
 if(corners.length>=count||corners.length>65536)return null;
 return {corners,indices:new Uint16Array(indices)};
}
export function compactAnimatedStream3d(source,corners,stride,target=new Float32Array(corners.length*stride)){
 for(let i=0;i<corners.length;i++)for(let k=0;k<stride;k++)target[i*stride+k]=source[corners[i]*stride+k];
 return target;
}

// Authored LODs are opt-in. Hysteresis avoids repeatedly switching near a threshold.
export function chooseAnimatedLod3d(levels,pixels,previous=null){
 if(!Array.isArray(levels)||!Number.isFinite(pixels)||pixels<0)return null;
 const valid=levels.filter(l=>l&&typeof l.modelId==='string'&&l.modelId.trim()&&Number.isFinite(l.maxRadiusPixels)&&l.maxRadiusPixels>0).sort((a,b)=>a.maxRadiusPixels-b.maxRadiusPixels);
 const old=valid.find(l=>l.modelId===previous);
 const next=valid.find(l=>pixels<=l.maxRadiusPixels)||null;
 if(old&&pixels<=old.maxRadiusPixels*1.1&&(!next||next.maxRadiusPixels>=old.maxRadiusPixels||pixels>next.maxRadiusPixels*.9))return old.modelId;
 if(!old&&next&&pixels>next.maxRadiusPixels*.9)return null;
 return next?.modelId??null;
}
// LOD uses the master's evaluated pose, so joint/node indexes must agree.
export function compatibleAnimatedLod3d(master,lod){
 const a=master?.rig,b=lod?.rig;
 if(!a||!b||!Array.isArray(a.nodes)||!Array.isArray(b.nodes)||a.nodes.length!==b.nodes.length)return false;
 if(!Array.isArray(a.parents)||!Array.isArray(b.parents)||a.parents.length!==b.parents.length)return false;
 // Exact normalized model space and rest skeleton, including inverse bind data.
 const same=(x,y)=>JSON.stringify(x)===JSON.stringify(y);
 if(!same(master.normalizationCenter,lod.normalizationCenter)||master.normalizationScale!==lod.normalizationScale||!same(master.normalizedSize,lod.normalizedSize))return false;
 if(!same(a.parents,b.parents)||!same(a.nodes,b.nodes)||!same(a.skins,b.skins))return false;
 return Number(lod.triangleCount)>0&&Number(lod.triangleCount)<Number(master.triangleCount);
}

// Frame-local exact pose cache: geometry and clip identity are part of the key.
// No quantization or cross-frame mutation; callers must treat results as read-only.
export function createExactPoseCache3d(limit=128){
 const geometries=new Map();let entries=0,hits=0,misses=0;
 return {
  get(geometry,clip,time,loop,previous,blend,build){
   if(!geometry||!clip||!Number.isFinite(time)||!Number.isFinite(blend))return build();
   let clips=geometries.get(geometry),times=clips?.get(clip);
   // Clip object identity prevents collisions between same-named external clips.
   const oldClip=blend<1?previous?.clip:null,oldTime=oldClip?previous.time:0;
   const key=JSON.stringify([time,!!loop,oldTime,oldClip?blend:1]);
   let transitions=times?.get(oldClip),value=transitions?.get(key);
   if(value){hits++;return value}
   misses++;value=build();
   if(entries>=limit)return value;
   if(!clips){clips=new Map();geometries.set(geometry,clips)}
   if(!times){times=new Map();clips.set(clip,times)}
   if(!transitions){transitions=new Map();times.set(oldClip,transitions)}
   transitions.set(key,value);entries++;return value;
  },
  stats:()=>({entries,hits,misses})
 };
}
