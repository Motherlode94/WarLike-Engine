// Skinned low-poly mesh builder for the WarLike Originals characters.
// Every vertex carries up to four bone influences. Bodies are lofted from key rings (anatomical
// cross-sections) so clothes, bands and hair can be sampled from the very same surface.
export const V={
 add:(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]],sub:(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],mul:(a,s)=>[a[0]*s,a[1]*s,a[2]*s],
 dot:(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross:(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],
 len:a=>Math.hypot(a[0],a[1],a[2]),norm:a=>{const l=Math.hypot(a[0],a[1],a[2])||1;return [a[0]/l,a[1]/l,a[2]/l]},
 lerp:(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t]};
const lerp=(a,b,t)=>a+(b-a)*t;
export const mixWeights=(a,b,t)=>{const out={};for(const [k,w] of Object.entries(a))out[k]=(out[k]||0)+w*(1-t);for(const [k,w] of Object.entries(b))out[k]=(out[k]||0)+w*t;return out};

// Rotation matrix (rows) from Euler degrees, applied as Ry·Rx·Rz like the procedural recipes.
export function basis([x=0,y=0,z=0]=[]){
 const r=d=>d*Math.PI/180,[cx,sx,cy,sy,cz,sz]=[Math.cos(r(x)),Math.sin(r(x)),Math.cos(r(y)),Math.sin(r(y)),Math.cos(r(z)),Math.sin(r(z))];
 const Rz=[[cz,-sz,0],[sz,cz,0],[0,0,1]],Rx=[[1,0,0],[0,cx,-sx],[0,sx,cx]],Ry=[[cy,0,sy],[0,1,0],[-sy,0,cy]];
 const m=(A,B)=>A.map(row=>[0,1,2].map(j=>row[0]*B[0][j]+row[1]*B[1][j]+row[2]*B[2][j]));
 return m(Ry,m(Rx,Rz));
}
export const apply=(M,v)=>[M[0][0]*v[0]+M[0][1]*v[1]+M[0][2]*v[2],M[1][0]*v[0]+M[1][1]*v[1]+M[1][2]*v[2],M[2][0]*v[0]+M[2][1]*v[1]+M[2][2]*v[2]];

export class SkinnedMesh{
 constructor(){this.groups=new Map();this.materials=new Map()}
 material(name,color,{metallic=0,roughness=.82}={}){if(!this.materials.has(name))this.materials.set(name,{name,color,metallic,roughness});return name}
 // A group is one primitive: garment (mesh node) × material.
 group(garment,material){const key=garment+'|'+material;if(!this.groups.has(key))this.groups.set(key,{garment,material,positions:[],normals:[],weights:[],indices:[],lookup:new Map()});return this.groups.get(key)}
 vertex(g,p,n,w,share=null){
  if(share!=null&&g.lookup.has(share))return g.lookup.get(share);
  const i=g.positions.length;g.positions.push(p);g.normals.push(V.norm(n));g.weights.push(w);if(share!=null)g.lookup.set(share,i);return i;
 }
 // Flat-shaded triangle (hard surfaces: armour plates, tools, soles).
 tri(garment,material,a,b,c,w){const g=this.group(garment,material),n=V.cross(V.sub(b,a),V.sub(c,a));if(V.len(n)<1e-12)return;
  g.indices.push(this.vertex(g,a,n,w),this.vertex(g,b,n,w),this.vertex(g,c,n,w))}
 // Lofts a grid of rings (rings[i][j] = {p, w}). Normals are smooth across the whole loft; each quad
 // goes to the group returned by pick(i) so a sleeve and a glove share one continuous surface.
 loft(rings,{pick,capStart=false,capEnd=false,smooth=true,open=false,capLift=0,id=Math.random()}){
  const R=rings.length,N=rings[0].length,normals=rings.map(r=>r.map(()=>[0,0,0]));
  const centers=rings.map((r,i)=>r.center||V.mul(r.reduce((s,q)=>V.add(s,q.p),[0,0,0]),1/N));
  const faces=[];
  for(let i=0;i<R-1;i++)for(let j=0;j<(open?N-1:N);j++){
   const k=(j+1)%N,a=[i,j],b=[i,k],c=[i+1,k],d=[i+1,j];
   const P=([x,y])=>rings[x][y].p,mid=V.mul(V.add(V.add(P(a),P(b)),V.add(P(c),P(d))),.25);
   let quad=[a,b,c,d];const n=V.cross(V.sub(P(c),P(a)),V.sub(P(d),P(b)));
   const out=V.sub(mid,V.lerp(centers[i],centers[i+1],.5));if(V.dot(n,out)<0)quad=[a,d,c,b];
   faces.push({i,quad,j,mid});
   const fn=V.cross(V.sub(P(quad[2]),P(quad[0])),V.sub(P(quad[3]),P(quad[1])));for(const q of quad)normals[q[0]][q[1]]=V.add(normals[q[0]][q[1]],fn);
  }
  for(const {i,quad,j,mid} of faces){
   // pick(i) chooses by ring; j and the quad centre let an outfit vary across a ring (camouflage patches).
   const [garment,material]=pick(i,j,mid);const g=this.group(garment,material);
   const idx=quad.map(([x,y])=>{const r=rings[x][y];const n=smooth?normals[x][y]:V.cross(V.sub(rings[quad[2][0]][quad[2][1]].p,rings[quad[0][0]][quad[0][1]].p),V.sub(rings[quad[3][0]][quad[3][1]].p,rings[quad[1][0]][quad[1][1]].p));
    return this.vertex(g,r.p,n,r.w,smooth?id+':'+x+':'+y:null)});
   g.indices.push(idx[0],idx[1],idx[2],idx[0],idx[2],idx[3]);
  }
  const cap=(ri,end)=>{const ring=rings[ri],c=centers[ri],other=centers[end?ri-1:ri+1]||c,axis=V.norm(V.sub(c,other));
   const tip=V.add(c,V.mul(axis,capLift));const [garment,material]=pick(end?R-2:0);const g=this.group(garment,material);
   const w=ring[0].w,ci=this.vertex(g,tip,axis,w);
   for(let j=0;j<N;j++){const k=(j+1)%N;let a=ring[j].p,b=ring[k].p;const n=V.cross(V.sub(a,tip),V.sub(b,tip));
    const ia=this.vertex(g,a,smooth?V.add(normals[ri][j],V.mul(axis,.5*V.len(normals[ri][j]))):axis,ring[j].w),ib=this.vertex(g,b,smooth?V.add(normals[ri][k],V.mul(axis,.5*V.len(normals[ri][k]))):axis,ring[k].w);
    if(V.dot(n,axis)>=0)g.indices.push(ci,ia,ib);else g.indices.push(ci,ib,ia)}};
  if(capStart)cap(0,false);if(capEnd)cap(R-1,true);
 }
 // Closed convex hull helpers for rigid accessories (all weighted to one bone map).
 ellipsoid(garment,material,center,radii,w,{segments=8,rings=5,rotate=null,smooth=true}={}){
  const M=rotate?basis(rotate):null,grid=[];
  for(let i=0;i<=rings;i++){const a=i/rings*Math.PI,row=[];for(let j=0;j<segments;j++){const t=j/segments*Math.PI*2;let p=[Math.sin(a)*Math.cos(t)*radii[0],-Math.cos(a)*radii[1],Math.sin(a)*Math.sin(t)*radii[2]];if(M)p=apply(M,p);row.push({p:V.add(center,p),w})}grid.push(row)}
  this.loft(grid.slice(1,-1),{pick:()=>[garment,material],capStart:true,capEnd:true,smooth});
 }
 // A tube between two points (or a cone), n sides; caps closed.
 tube(garment,material,from,to,r0,r1,w,{sides=8,capStart=true,capEnd=true,smooth=true,squash=1}={}){
  const axis=V.norm(V.sub(to,from)),ref=Math.abs(axis[1])>.9?[1,0,0]:[0,1,0],u=V.norm(V.cross(axis,ref)),v=V.cross(u,axis);
  const ring=(c,r,wt)=>Array.from({length:sides},(_,j)=>{const t=j/sides*Math.PI*2;return {p:V.add(c,V.add(V.mul(u,Math.cos(t)*r),V.mul(v,Math.sin(t)*r*squash))),w:wt}});
  const w0=Array.isArray(w)?w[0]:w,w1=Array.isArray(w)?w[1]:w;
  this.loft([ring(from,r0,w0),ring(to,r1,w1)],{pick:()=>[garment,material],capStart,capEnd,smooth});
 }
 // Chamfered box: flat faces with bevelled edges (an octagonal prism with inset end rings).
 bevelBox(garment,material,center,size,w,{bevel=.15,rotate=null}={}){
  const M=rotate?basis(rotate):null,[sx,sy,sz]=size.map(v=>v/2),b=Math.min(sx,sy,sz)*bevel*2;
  const oct=(z,ix,iy)=>[[sx-ix-b,sy-iy],[sx-ix,sy-iy-b],[sx-ix,-sy+iy+b],[sx-ix-b,-sy+iy],[-sx+ix+b,-sy+iy],[-sx+ix,-sy+iy+b],[-sx+ix,sy-iy-b],[-sx+ix+b,sy-iy]].map(([x,y])=>{let p=[x,y,z];if(M)p=apply(M,p);return {p:V.add(center,p),w}});
  this.loft([oct(-sz,b,b),oct(-sz+b,0,0),oct(sz-b,0,0),oct(sz,b,b)],{pick:()=>[garment,material],capStart:true,capEnd:true,smooth:false});
 }
 // Free polyhedron: faces as point lists (convex, any winding is fixed outward from the centroid).
 hull(garment,material,faces,w){const all=faces.flat(),c=V.mul(all.reduce((s,p)=>V.add(s,p),[0,0,0]),1/all.length);
  for(const f of faces)for(let i=1;i<f.length-1;i++){let [a,b,d]=[f[0],f[i],f[i+1]];const n=V.cross(V.sub(b,a),V.sub(d,a));if(V.dot(n,V.sub(a,c))<0)[b,d]=[d,b];this.tri(garment,material,a,b,d,w)}}
 stats(){let triangles=0,vertices=0;for(const g of this.groups.values()){triangles+=g.indices.length/3;vertices+=g.positions.length}return {triangles,vertices}}
}

// A body part = key rings along an axis. Each key: {t, w (half width on u), f (front, +v), b (back, -v),
// du, dv (centre offset), weights:{bone:w}, bust?}. ring(t,{grow, n}) interpolates the shape at t.
export class Part{
 constructor({origin,dir,u,v,keys,sides=10,tag}){Object.assign(this,{origin,dir:V.norm(dir),u,v,keys,sides,tag})}
 key(t){const k=this.keys;if(t<=k[0].t)return k[0];if(t>=k.at(-1).t)return k.at(-1);let i=1;while(k[i].t<t)i++;const a=k[i-1],b=k[i],s=(t-a.t)/(b.t-a.t);
  return {t,w:lerp(a.w,b.w,s),f:lerp(a.f,b.f,s),b:lerp(a.b,b.b,s),du:lerp(a.du||0,b.du||0,s),dv:lerp(a.dv||0,b.dv||0,s),bust:lerp(a.bust||0,b.bust||0,s),weights:mixWeights(a.weights,b.weights,s)}}
 // grow: thickness added on every side; clamp(theta)->t lets hair follow a hairline.
 // arc=[a0,a1] (radians, 0 = +u, PI/2 = front): an open strip instead of a closed ring.
 ring(t,{grow=0,scale=1,sides=this.sides,clamp=null,shape=null,arc=null}={}){
  const out=Array.from({length:arc?sides+1:sides},(_,j)=>{const th=arc?arc[0]+(arc[1]-arc[0])*j/sides:j/sides*Math.PI*2;const tt=clamp?clamp(th,t):t;const k=this.key(tt);
   const c=Math.cos(th),s=Math.sin(th);let ru=(k.w+grow)*scale,rv=((s>=0?k.f:k.b)+grow)*scale;
   let x=c*ru,y=s*rv;
   // Bust: two soft lobes on the front, left and right of the centre line.
   if(k.bust){for(const side of [-1,1]){const d=Math.atan2(Math.sin(th-(Math.PI/2-side*.55)),Math.cos(th-(Math.PI/2-side*.55)));const lobe=Math.max(0,Math.cos(Math.min(Math.PI/2,Math.abs(d)*1.6)));y+=s*k.bust*lobe*lobe*scale;x+=c*k.bust*.25*lobe*lobe*scale}}
   if(shape){const o=shape(th,x,y,k);x=o[0];y=o[1]}
   const p=V.add(V.add(V.add(this.origin,V.mul(this.dir,tt)),V.mul(this.u,x+k.du)),V.mul(this.v,y+k.dv));
   return {p,w:this.weightFn?this.weightFn(p,k.weights):k.weights}});
  const k=this.key(t);out.center=V.add(V.add(V.add(this.origin,V.mul(this.dir,t)),V.mul(this.u,k.du)),V.mul(this.v,k.dv));return out;
 }
 point(t,th,grow=0){return this.ring(t,{grow,sides:1,arc:[th,th]})[0].p}
 // Rings at every key between t0 and t1 (plus the two ends): the surface of the part on that range.
 rings(t0,t1,options={}){const ts=[t0,...this.keys.map(k=>k.t).filter(t=>t>t0+1e-6&&t<t1-1e-6),t1];return {ts,rings:ts.map(t=>this.ring(t,options))}}
}
