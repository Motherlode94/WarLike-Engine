// GPU instancing for the 3D renderer (Unity: GPU Instancing on a material).
// Collects draws that share a mesh and material so the renderer can issue one
// instanced draw call for all of them. Pure data: no WebGL here.
// Per instance: position (3) · scale (3) · rotation quaternion (4) · colour (4).
export const instanceStride3d=14;
export function createInstanceBatches3d(){
 const byMesh=new Map(),order=[];
 return {
  // `single` draws this one object the ordinary way; used when its batch stays alone.
  add(mesh,roughness,metallic,castShadows,shadowOnly,position,scale,rotation,color,single,unshadowed=false,vertices=null){
   let poses=byMesh.get(mesh);if(!poses){poses=new Map();byMesh.set(mesh,poses)}
   let variants=poses.get(vertices);if(!variants){variants=new Map();poses.set(vertices,variants)}
   const key=roughness+'|'+metallic+'|'+(castShadows?1:0)+(shadowOnly?1:0)+(unshadowed?1:0);
   let batch=variants.get(key);
   if(!batch){
    const values=[],singles=[];
    batch={mesh,vertices,roughness,metallic,castShadows:!!castShadows,shadowOnly:!!shadowOnly,unshadowed:!!unshadowed,count:0,singles,values,data:()=>new Float32Array(values)};
    variants.set(key,batch);order.push(batch);
   }
   batch.values.push(position[0],position[1],position[2],scale[0],scale[1],scale[2],rotation[0],rotation[1],rotation[2],rotation[3],color[0],color[1],color[2],color[3]??1);
   batch.singles.push(single);batch.count++;
   return batch;
  },
  list:()=>order
 };
}

// Merge opaque GLB primitives that share one node and one material signature
// into a single part (Godot-style import contract: fewer submissions, same
// triangles). Different nodes never merge, so turrets, wheels and other
// articulated pieces keep their own motion; skinned parts and MASK/BLEND
// materials are excluded. Material name is part of the key so per-material
// colour overrides keep working.
export function mergeOpaqueParts3d(parts){
 const out=[],byKey=new Map(),textureIds=new WeakMap();let nextTextureId=1;
 const textureId=t=>{if(!t||typeof t!=='object')return 0;let id=textureIds.get(t);if(!id){id=nextTextureId++;textureIds.set(t,id)}return id};
 const sameArray=(a,b)=>Array.isArray(a)&&Array.isArray(b)&&a.length===b.length&&a.every((v,i)=>v===b[i]);
 const concat=(a,b)=>{const r=new Float32Array(a.length+b.length);r.set(a);r.set(b,a.length);return r};
 for(const part of parts||[]){
  const motion=part.motion;
  const mergeable=part.alphaMode==='OPAQUE'&&!motion?.joints&&part.vertices instanceof Float32Array;
  if(!mergeable){out.push(part);continue}
  const maps=part.materialMaps||{};
  const key=[motion?motion.nodeIndex:'static',motion?motion.skinIndex??'':'',part.materialName??'',part.roughness,part.metallic,part.exportDefaultMetal?1:0,part.unlit?1:0,part.normalScale,part.occlusionStrength,part.alphaCutoff,part.doubleSided?1:0,part.windingFlipped?1:0,(part.color||[]).join(','),(part.emissive||[]).join(','),part.vertexColors?1:0,part.texcoords?1:0,Object.keys(maps).sort().join(','),textureId(part.texture),Object.keys(maps).sort().map(k=>textureId(maps[k]?.texture)).join(',')].join('|');
  let target=byKey.get(key);
  if(target&&(target.texture!==part.texture||Object.keys(maps).some(k=>target.materialMaps?.[k]?.texture!==maps[k]?.texture||!!target.materialMaps?.[k]?.texcoords!==!!maps[k]?.texcoords)||!!target.motion?.normals!==!!motion?.normals))target=null;
  if(!target){target={...part,materialMaps:{...maps}};byKey.set(key,target);out.push(target);continue}
  target.vertices=concat(target.vertices,part.vertices);
  if(part.vertexColors)target.vertexColors=concat(target.vertexColors,part.vertexColors);
  if(part.texcoords)target.texcoords=concat(target.texcoords,part.texcoords);
  for(const k of Object.keys(maps))if(maps[k]?.texcoords)target.materialMaps[k]={...target.materialMaps[k],texcoords:concat(target.materialMaps[k].texcoords,maps[k].texcoords)};
  if(motion){
   const offset=target.motion.positions.length/3;
   const indices=new Uint32Array(target.motion.indices.length+motion.indices.length);
   indices.set(target.motion.indices);for(let i=0;i<motion.indices.length;i++)indices[target.motion.indices.length+i]=motion.indices[i]+offset;
   target.motion={...target.motion,indices,vertexIds:new Uint32Array([...new Set(indices)]),positions:concat(target.motion.positions,motion.positions),normals:target.motion.normals?concat(target.motion.normals,motion.normals):null};
  }
 }
 return out;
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
 const parents=p=>Array.isArray(p)||p instanceof Int32Array;
 if(!parents(a.parents)||!parents(b.parents)||a.parents.length!==b.parents.length||
    !a.parents.every((parent,i)=>parent===b.parents[i]))return false;
 // Exact normalized model space and rest skeleton, including inverse bind data.
 const same=(x,y)=>JSON.stringify(x)===JSON.stringify(y);
 if(!same(master.normalizationCenter,lod.normalizationCenter)||master.normalizationScale!==lod.normalizationScale||!same(master.normalizedSize,lod.normalizedSize))return false;
 if(!same(a.nodes,b.nodes)||!same(a.skins,b.skins))return false;
 return Number(lod.triangleCount)>0&&Number(lod.triangleCount)<Number(master.triangleCount);
}

// Only catalog variants with source-space motion on every part can be
// re-normalized. Decimation may remove extrema, changing the derived box.
// Reuse the master transform during deformation, never mutate the shared LOD.
export function catalogPoseGeometry3d(master,lod){
 if(!master?.rig||!lod?.rig||!lod.parts?.length||
    !lod.parts.every(p=>p.motion)||!(master.normalizationScale>0)||
    !master.normalizationCenter?.every(Number.isFinite))return null;
 const geometry={...lod,normalizationCenter:master.normalizationCenter,
  normalizationScale:master.normalizationScale,normalizedSize:master.normalizedSize};
 return compatibleAnimatedLod3d(master,geometry)?geometry:null;
}

// Catalog LODs (299 models, LOD1 59% / LOD2 27% of master triangles) carry
// entry distances in metres. Same +/-10% hysteresis as the animated LOD
// selector so a unit sitting on a threshold does not pop every frame.
export function chooseCatalogLod3d(lods,distance,previous=0){
 if(!Array.isArray(lods)||!Number.isFinite(distance)||distance<0)return 0;
 const levels=lods.filter(l=>l&&Number.isFinite(l.level)&&Number.isFinite(l.distance)&&l.distance>0).sort((a,b)=>a.distance-b.distance);
 let level=0;for(const l of levels)if(distance>=l.distance)level=l.level;
 const prev=levels.find(l=>l.level===previous);
 if(prev&&level<previous&&distance>=prev.distance*.9)return previous;
 if(level>previous){const next=levels.find(l=>l.level===level);if(next&&distance<next.distance*1.1)return previous}
 return level;
}
// Static/rigid LOD swap guard: same normalized space (tight tolerance, the
// catalog tests allow 12% which would visibly jump) and fewer triangles.
export function compatibleStaticLod3d(master,lod){
 if(!master||!lod||!(Number(lod.triangleCount)>0)||!(Number(lod.triangleCount)<Number(master.triangleCount)))return false;
 const close=(a,b)=>Array.isArray(a)&&Array.isArray(b)&&a.length===b.length&&a.every((v,i)=>Math.abs(v-b[i])<=.02);
 return close(master.normalizedSize,lod.normalizedSize)&&Math.abs((master.normalizationScale||0)-(lod.normalizationScale||0))<=Math.max(.02,(master.normalizationScale||0)*.02);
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

// Lossless indexing for static GLBs: compare the *bits* of every uploaded
// vertex attribute, not just position. Preserve face normals/UV seams/colours
// and triangle order. The hash table stores integers rather than giant keys.
export function indexedStaticCorners3d(part,{uint32=false}={}){
 const count=part.vertices?.length/6;
 if(!Number.isInteger(count)||count<3||count%3!==0||part.motion)return null;
 const streams=[[part.vertices,6],[part.vertexColors,4],[part.texcoords,2],...Object.values(part.materialMaps||{}).map(m=>[m?.texcoords,2])].filter(([a])=>a);
 if(streams.some(([a,n])=>!(a instanceof Float32Array)||a.length!==count*n))return null;
 const bits=streams.map(([a,n])=>[new Uint32Array(a.buffer,a.byteOffset,a.length),n]);
 const max=uint32?count:Math.min(count,65536),heads=new Map(),next=new Int32Array(max),corners=[],indices=new Uint32Array(count);
 for(let i=0;i<count;i++){
  let h=2166136261;
  for(const [a,n] of bits)for(let k=0;k<n;k++){const word=a[i*n+k];if((word&0x7f800000)===0x7f800000)return null;h=Math.imul(h^word,16777619)>>>0;}
  let index=heads.get(h)??-1;
  for(;index>=0;index=next[index]){
   const j=corners[index];let equal=true;
   for(const [a,n] of bits){for(let k=0;k<n;k++)if(a[i*n+k]!==a[j*n+k]){equal=false;break}if(!equal)break}
   if(equal)break;
  }
  if(index<0){
   if(corners.length===max)return null;
   index=corners.length;corners.push(i);next[index]=heads.get(h)??-1;heads.set(h,index);
  }
  indices[i]=index;
 }
 const indexBytes=corners.length>65536?4:2;
 // Count the streams actually allocated by the renderer (secondary map UVs
 // are packed in two vec4 buffers; one is allocated if either map is present).
 const stride=24+(part.vertexColors?16:0)+(part.texture?8:0)+(['metallicRoughness','normal'].some(k=>part.materialMaps?.[k])?16:0)+(['occlusion','emissive'].some(k=>part.materialMaps?.[k])?16:0);
 const expandedBytes=count*stride,indexedBytes=corners.length*stride+count*indexBytes;
 if(indexedBytes>=expandedBytes)return null;
 return {corners,indices:indexBytes===4?indices:new Uint16Array(indices),expandedBytes,indexedBytes};
}

// Both the colour and shadow/ghost passes must use the same index type/count.
// Keep the original non-indexed path for procedural meshes and WebGL1 fallback.
export function drawMeshTriangles3d(gl,mesh,extension=null,instances=1){
 if(mesh.indexBuffer){
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,mesh.indexBuffer);
  const type=mesh.indexType??gl.UNSIGNED_SHORT;
  if(extension)extension.drawElementsInstancedANGLE(gl.TRIANGLES,mesh.indexCount,type,0,instances);
  else gl.drawElements(gl.TRIANGLES,mesh.indexCount,type,0);
 }else if(extension)extension.drawArraysInstancedANGLE(gl.TRIANGLES,0,mesh.count,instances);
 else gl.drawArrays(gl.TRIANGLES,0,mesh.count);
}

// A grouping parent is harmless when the world-space reference pose already
// matches the renderer's transform. Real affine transforms/shear stay separate.
export function identityAffineForInstancing3d(matrix){
 return matrix==null||((Array.isArray(matrix)||ArrayBuffer.isView(matrix))&&matrix.length===16&&Array.from(matrix).every((v,i)=>Number.isFinite(v)&&Math.abs(v-(i%5===0?1:0))<=1e-10));
}

// Reclaim only models no longer referenced by the scene or touched by a
// renderer/preview within the grace period. Active assets (including hidden
// and LODs) and in-use shared textures are never evicted by this policy.
export function unusedModelBuffers3d(cache,entities,frame,grace=300){
 const active=new Set();
 for(const o of entities||[]){
  if(!o)continue;
  if(o.model3dId)active.add(o.model3dId);
  if(o.assetId)active.add(o.assetId);
  for(const level of Array.isArray(o.lodGroup?.animatedLevels)?o.lodGroup.animatedLevels:[])if(level?.modelId)active.add(level.modelId);
  for(const level of Array.isArray(o.lodGroup?.staticLevels)?o.lodGroup.staticLevels:[])if(level?.modelId)active.add(level.modelId);
  // Catalog LOD buffers of a referenced master stay resident with it.
  for(const id of [o.model3dId,o.assetId])if(id){active.add(id+'-lod1');active.add(id+'-lod2')}
 }
 return [...cache].filter(([id,e])=>!active.has(id)&&Number.isFinite(e.lastUsedFrame)&&frame-e.lastUsedFrame>grace).map(([id])=>id);
}

// The frame-local exact cache may also serve an ordinary Animator graph or
// editor rest pose. Do not share if a mask, blend, rig override, mirror or
// world-dependent IK can make two instances differ.
export function simpleSharedPoseSample3d(owner,options){
 if(owner?.animationRig||owner?.animationPreview||owner?.animatorPreview||!options||options.previous||options.layers?.length||options.footIK||options.mirror||options.mirrorPairs)return null;
 const samples=options.samples;
 if(!Array.isArray(samples)||samples.length!==1)return null;
 const s=samples[0];
 return s?.clip&&!s.rest&&!s.mirror&&s.weight===1&&Number.isFinite(s.time)&&typeof s.loop==='boolean'?s:null;
}

// Still poses with held objects: only local, single-clip poses are eligible.
// The caller excludes previews, playback and adaptive motion. Custom rigs
// are deliberately excluded by simpleSharedPoseSample3d (world/script IK).
// The clip object and geometry are identities; socket settings are values,
// so independent copies can share the result without sharing scene IDs.
export function createHeldRestPoseCache3d(limit=16){
 const geometries=new WeakMap();
 return {
  get(geometry,owner,options,held,build){
   const sample=simpleSharedPoseSample3d(owner,options);
   if(!sample||!held.length)return null;
   const key=JSON.stringify([sample.time,sample.loop,!!owner.animationSet,held.map(o=>{
    const {bone,offset,rotationOffset,carry,secondHand}=o.socket3d;
    return [bone,offset,rotationOffset,carry,secondHand];
   })]);
   let entries=geometries.get(geometry);
   if(!entries){entries=[];geometries.set(geometry,entries)}
   const index=entries.findIndex(e=>e.clip===sample.clip&&e.key===key);
   if(index>=0){const [entry]=entries.splice(index,1);entries.push(entry);return entry.value}
   const value=build();
   entries.push({clip:sample.clip,key,value});
   if(entries.length>limit)entries.shift();
   return value;
  }
 };
}

// Plan once per geometry. After posing, skinning no longer matters: every
// opaque/MASK part with the same full material signature (texture and maps
// by identity, colour, PBR factors, alpha, winding) packs into one draw.
// This is the main submission lever for units: dozens of primitives become
// a handful of draws in colour AND in every shadow pass that replays them.
// BLEND stays separate (sorting), material-name overrides are excluded by
// the caller, sockets/picking keep the original per-part pose.
export function planPosedDraws3d(parts){
 const draws=[],groups=new Map(),ids=new WeakMap();let nextId=1;
 const idOf=value=>{if(!value||typeof value!=='object')return 0;let id=ids.get(value);if(!id){id=nextId++;ids.set(value,id)}return id};
 for(const [index,p] of parts.entries()){
  let group;
  if((p.alphaMode==='OPAQUE'||p.alphaMode==='MASK')&&p.vertices instanceof Float32Array){
   const maps=p.materialMaps||{};
   const key=JSON.stringify([p.alphaMode,p.alphaCutoff,p.color,p.roughness,p.metallic,p.exportDefaultMetal,p.unlit,p.emissive,
    p.normalScale,p.occlusionStrength,p.doubleSided?1:0,p.windingFlipped?1:0,idOf(p.texture),p.texcoords?1:0,p.vertexColors?1:0,
    Object.keys(maps).sort().map(k=>[k,idOf(maps[k]?.texture),maps[k]?.texcoords?1:0])]);
   group=groups.get(key);
   if(!group){group={index,indices:[],length:0};groups.set(key,group);draws.push(group)}
  }else{group={index,indices:[],length:0};draws.push(group)}
  group.indices.push(index);
  group.length+=p.vertices.length;
 }
 return draws.length<parts.length?draws:null;
}

// Targets belong to one object and one geometry, never to the shared GLB.
export function packPose3d(group,pose,buffers){
 const out=buffers[group.index]??=new Float32Array(group.length);
 let offset=0;
 for(const i of group.indices){out.set(pose[i],offset);offset+=pose[i].length}
 return out;
}

// Bound the actual scaled vertex positions before the shader rotates them.
// A sphere about the pivot remains valid for any unit quaternion, including
// a rotating wheel outside the rest box. Invalid bounds disable face culling.
export function posedSphere3d(pose,position,scale){
 let max=0;
 for(const v of pose){
  for(let i=0;i<v.length;i+=6){
   const x=v[i]*scale[0],y=v[i+1]*scale[1],z=v[i+2]*scale[2];
   max=Math.max(max,x*x+y*y+z*z);
  }
 }
 return Number.isFinite(max)?{c:position,r:Math.sqrt(max)*1.0001+.001}:null;
}

// Opt-in distant LOD. Bake opaque base colours once, keep animated positions separate.
export function palettePlan3d(parts){
 if(parts.length<2||!parts.every(p=>p.alphaMode==='OPAQUE'&&p.vertices instanceof Float32Array&&
    p.color?.length===4&&p.color[3]===1&&!p.texture&&!p.texcoords&&!p.vertexColors&&!p.unlit&&
    !p.emissive?.some(Boolean)&&!Object.keys(p.materialMaps||{}).length))return null;
 const length=parts.reduce((sum,p)=>sum+p.vertices.length,0);
 const colors=new Float32Array(length/6*4);
 let at=0;
 for(const part of parts)for(let i=0;i<part.vertices.length;i+=6){colors.set(part.color,at);at+=4}
 return {index:0,indices:parts.map((_,i)=>i),length,colors};
}

// A shared skeleton is sufficient to animate a lower mesh and attach sockets.
// Defer master vertices until a full-detail draw, ghost or precise pick needs them.
export function deferredSharedPose3d(geometry,pose,deform,sharedParts){
 let parts;
 return ()=>{
  if(!parts){
   parts=deform(geometry,pose);
   for(const part of parts)if(part)sharedParts.add(part);
  }
  return parts;
 };
}
