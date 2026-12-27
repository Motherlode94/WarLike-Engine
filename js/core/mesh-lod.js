// Lighter versions of a static model, computed from its own triangles (no file to provide). The corners of each part are
// gathered in a small grid laid over that part — a thin trunk keeps its own grid and does not vanish — and each cell keeps
// its outermost corner, so the silhouette stays. Faces are lit by their own normal.
const cross=(v,a,b,c)=>{const ux=v[b]-v[a],uy=v[b+1]-v[a+1],uz=v[b+2]-v[a+2],wx=v[c]-v[a],wy=v[c+1]-v[a+1],wz=v[c+2]-v[a+2];return [uy*wz-uz*wy,uz*wx-ux*wz,ux*wy-uy*wx]};
/**
 * The corners kept for one part: three per triangle, as corner numbers of the original.
 * @param {ArrayLike<number>} vertices position + normal, 6 numbers per corner, 3 corners per triangle @param {number} cells
 */
export function clusterCorners3d(vertices,cells){
 const count=Math.floor(vertices.length/6),low=[Infinity,Infinity,Infinity],high=[-Infinity,-Infinity,-Infinity];
 for(let i=0;i<count;i++)for(let k=0;k<3;k++){const v=vertices[i*6+k];if(v<low[k])low[k]=v;if(v>high[k])high[k]=v}
 const mid=low.map((v,k)=>(v+high[k])/2),half=low.map((v,k)=>Math.max(1e-9,(high[k]-v)/2)),at=new Int32Array(count),best=new Map();
 for(let i=0;i<count;i++){let key=0,far=0;for(let k=0;k<3;k++){const v=vertices[i*6+k];key=key*cells+Math.min(cells-1,Math.floor((v-low[k])/(half[k]*2)*cells));far+=((v-mid[k])/half[k])**2}
  at[i]=key;const b=best.get(key);if(!b||far>b.far+1e-9)best.set(key,{far,corner:i})}
 const corners=[],seen=new Set();
 for(let t=0;t+2<count;t+=3){const keys=[at[t],at[t+1],at[t+2]];if(keys[0]===keys[1]||keys[1]===keys[2]||keys[0]===keys[2])continue;
  // The same three cells seen from the same side: one face is enough.
  const turn=keys.indexOf(Math.min(...keys)),id=keys[turn]+','+keys[(turn+1)%3]+','+keys[(turn+2)%3];if(seen.has(id))continue;seen.add(id);corners.push(...keys.map(k=>best.get(k).corner))}
 return corners;
}
/**
 * One lighter mesh for the whole model when its materials are plain colours (one draw instead of one per material).
 * @param {{vertices:ArrayLike<number>,vertexColors?:ArrayLike<number>|null}[]} parts @param {number} cells @param {(part:any)=>number[]} colorOf
 * @returns {{vertices:Float32Array,colors:Float32Array,triangles:number}|null}
 */
export function mergedLod3d(parts,cells,colorOf){
 const out=/** @type {number[]} */([]),colors=/** @type {number[]} */([]);
 for(const part of parts){const v=part.vertices,color=colorOf(part),corners=clusterCorners3d(v,cells);
  for(let t=0;t<corners.length;t+=3){const [a,b,c]=[corners[t]*6,corners[t+1]*6,corners[t+2]*6],n=cross(v,a,b,c),l=Math.hypot(...n);if(l<1e-12)continue;
   for(const at of [a,b,c]){out.push(v[at],v[at+1],v[at+2],n[0]/l,n[1]/l,n[2]/l);const own=part.vertexColors,k=at/6*4;colors.push(color[0]*(own?own[k]:1),color[1]*(own?own[k+1]:1),color[2]*(own?own[k+2]:1),1)}}}
 return out.length?{vertices:new Float32Array(out),colors:new Float32Array(colors),triangles:out.length/18}:null;
}
/** Can the parts be merged by colour alone? Textures, transparency and light sources keep their own material. @param {any[]} parts */
export const plainColours3d=parts=>parts.every(p=>!p.texture&&!Object.values(p.materialMaps||{}).some(Boolean)&&(p.alphaMode||'OPAQUE')==='OPAQUE'&&!p.unlit&&!(p.emissive||[]).some((/** @type {number} */v)=>v>0));
