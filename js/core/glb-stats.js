// ED.UI.08 (statistics part) — what the GLB preview shows about a parsed model: size, geometry, materials,
// animations. Pure: it reads the geometry object returned by getModelGeometry / parseGlb and never mutates it.
// Geometry is stored as a triangle soup (3 vertices × 6 floats per triangle), so `vertexSlots` counts drawn
// vertices (3 per triangle), not the unique vertices of the original file.
const finite=n=>Number.isFinite(n)?n:0;
export function glbStats(geometry){
 const parts=geometry?.parts||[],materials=new Map();
 let triangles=0;
 for(const part of parts){
  const t=Math.floor((part.vertices?.length||0)/18);triangles+=t;
  const name=part.materialName||'(sans nom)',entry=materials.get(name)||{name,triangles:0,unlit:false,roughness:null,metallic:null,color:null};
  entry.triangles+=t;entry.unlit=entry.unlit||part.unlit===true;
  if(entry.color===null&&Array.isArray(part.color))entry.color=part.color.slice(0,4).map(finite);
  if(entry.roughness===null&&Number.isFinite(part.roughness))entry.roughness=part.roughness;
  if(entry.metallic===null&&Number.isFinite(part.metallic))entry.metallic=part.metallic;
  materials.set(name,entry);
 }
 const rig=geometry?.rig,clips=(rig?.animations||[]).map(clip=>({name:clip.name||'(sans nom)',duration:finite(clip.duration),channels:clip.channels?.length||0}));
 const size=(geometry?.sourceSize||[0,0,0]).map(finite);
 return {
  dimensions:{x:size[0],y:size[1],z:size[2],longest:Math.max(...size)},
  parts:parts.length,triangles,vertexSlots:triangles*3,
  materials:[...materials.values()].sort((a,b)=>b.triangles-a.triangles),
  bones:rig?.nodes?.length||0,animations:clips,hasAnimation:clips.some(c=>c.duration>0&&c.channels>0),
  warnings:[...(geometry?.materialWarnings||[])],source:geometry?.source||''
 };
}
/** One-line summary for a status bar or tooltip. */
export const glbSummary=stats=>stats.triangles+' triangles · '+stats.materials.length+' matériau'+(stats.materials.length>1?'x':'')+' · '+stats.dimensions.x.toFixed(2)+' × '+stats.dimensions.y.toFixed(2)+' × '+stats.dimensions.z.toFixed(2)+' m'+(stats.hasAnimation?' · '+stats.animations.length+' animation'+(stats.animations.length>1?'s':''):'');
