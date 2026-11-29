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
