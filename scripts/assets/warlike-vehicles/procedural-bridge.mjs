// WarLike Originals · passerelle procédurale (ADV du Kit 2) — converts a kit build into a `warlike.procedural.v1` recipe.
// The Kit 2 models are built by code (scripts/assets/warlike-vehicles/*.mjs); the editor « Modèle procédural 3D » reads a
// declarative recipe. This module turns the primitives recorded by the tracer of kit2.mjs into recipe parts that describe
// the geometry the model really has, so a model can be reopened, changed and regenerated. It never copies an old recipe.
//
// What the schema can hold, and what it cannot (see docs/warlike-kit2-procedural.md):
//  box      <- v.box     (the recipe has no bevel: edges come back sharp)
//  cylinder <- v.tube    (exact, including a cone and both radii)
//  sphere   <- v.ball    (squash gives the ellipsoid; rotation is kept)
//  extrude  <- v.prism, v.frustum  (frustum: the top shrinks about its centre; `shift` is not representable)
//  box      <- v.quad    (a flat panel becomes a very thin box: the schema has no quad or triangle part)
//  (none)   <- v.m.tri   (a loose triangle has no part: the bridge reports them)
// A recipe holds no node, animation, socket or material beyond its colour: it describes the shape at rest.
import {basis} from '../warlike-characters/mesh.mjs';
const r5=v=>+(+v).toFixed(5),DEG=180/Math.PI;
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]],mul=(a,k)=>[a[0]*k,a[1]*k,a[2]*k];
const len=a=>Math.hypot(a[0],a[1],a[2]),norm=a=>{const l=len(a)||1;return mul(a,1/l)},dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const mat=(A,B)=>A.map(row=>[0,1,2].map(j=>row[0]*B[0][j]+row[1]*B[1][j]+row[2]*B[2][j]));
const applyM=(M,v)=>[dot(M[0],v),dot(M[1],v),dot(M[2],v)],ID=[[1,0,0],[0,1,0],[0,0,1]];
const fromQuat=([x,y,z,w])=>[[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]];
const isId=M=>M.every((row,i)=>row.every((v,j)=>Math.abs(v-(i===j?1:0))<1e-9));
/** Euler angles in degrees for the editor's order (R = Ry · Rx · Rz), the same order as the kit's `rotate`. */
export function eulerOf(M){const rx=Math.asin(Math.max(-1,Math.min(1,-M[1][2])));const c=Math.cos(rx);
 if(Math.abs(c)<1e-6)return [r5(rx*DEG),r5(Math.atan2(-M[2][0],M[0][0])*DEG),0];
 return [r5(rx*DEG),r5(Math.atan2(M[0][2],M[2][2])*DEG),r5(Math.atan2(M[1][0],M[1][1])*DEG)]}
/** The rotation that takes +Y onto `dir` (a cylinder is symmetric about its axis, so any twist will do). */
function towards(dir){const up=norm(dir);let side=cross(up,Math.abs(up[1])>.9?[1,0,0]:[0,1,0]);side=norm(side);const fwd=cross(side,up);
 return [[side[0],up[0],fwd[0]],[side[1],up[1],fwd[1]],[side[2],up[2],fwd[2]]]}
/** Columns of M scaled by S, made orthonormal again: the closest rotation plus one length per axis. */
function scaled(M,S){const cols=[0,1,2].map(j=>[M[0][j]*S[0],M[1][j]*S[1],M[2][j]*S[2]]),f=cols.map(len);
 const x=norm(cols[0]);let y=sub(cols[1],mul(x,dot(x,cols[1])));y=len(y)>1e-9?norm(y):norm(cross(cross(x,[0,1,0]),x));const z=cross(x,y);
 return {rot:[[x[0],y[0],z[0]],[x[1],y[1],z[1]],[x[2],y[2],z[2]]],factors:f}}
/**
 * A recipe from one traced build.
 * @param {{trace:any[],fits:any[],nodes:any[],matInfo:Record<string,any>,bounds:any,name:string,category:string,size:number[]}} input
 */
export function recipeFromTrace({trace,fits,nodes,matInfo,bounds,name,category='Props',size}){
 // The fit of kit2.mjs is affine and axis aligned: one scale and one offset per axis.
 const fit=p=>{let q=p;for(const f of fits)q=[(q[0]-f.cx)*f.kx+f.ox,(q[1]-f.lo[1])*f.ky+bounds.min[1],(q[2]-f.lo[2])*f.ks+bounds.min[2]];return q};
 const S=[1,2,3].map(()=>1);for(const f of fits){S[0]*=f.kx;S[1]*=f.ky;S[2]*=f.ks}
 const byName=new Map(nodes.map(n=>[n.name,n]));
 // The pose of a node at rest: its own rotation then its parents', about pivots already fitted.
 const poseOf=name=>{let M=ID,T=[0,0,0];for(let n=byName.get(name);n;n=n.parent?byName.get(n.parent):null){if(!n.rest)continue;
   const R=fromQuat(n.rest),P=n.pivot;M=mat(R,M);T=add(applyM(R,sub(T,P)),P)}return {M,T}};
 const place=(name,p)=>{const {M,T}=poseOf(name),q=fit(p);return add(applyM(M,q),T)};
 const colour=m=>matInfo[m]?.color||'#9a9a94';
 const params=[['largeur',size[0]],['hauteur',size[1]],['profondeur',size[2]]];
 const unit=['largeur','hauteur','profondeur'],base=size.map(v=>v||1);
 // Every length is written against the size of the model, so the three parameters really reshape it.
 const E=(v,axis)=>{const k=v/base[axis];return Math.abs(k)<1e-9?0:r5(k)+'*'+unit[axis]};
 const P3=p=>[E(p[0],0),E(p[1],1),E(p[2],2)];
 const mean=(v,axes)=>axes.map(a=>r5(v/base[a]/axes.length)+'*'+unit[a]).join('+');
 const parts=[],skipped=[];
 // The second ring of a loft is turned until each of its points faces the nearest point of the first.
 const turn=(a,b)=>{let k=0,score=Infinity;for(let r=0;r<b.length;r++){let d=0;for(let i=0;i<a.length;i++)d+=len(sub(a[i],b[(i+r)%b.length]));if(d<score){score=d;k=r}}return b.map((_,i)=>b[(i+k)%b.length])};
 // A rotation that sends each local axis onto a world axis keeps the fit exact: the part carries it as `scale`,
 // because the editor scales in the part's own axes and then rotates. Any other rotation gets the closest scale.
 const permuted=M=>{const out=[0,0,0];for(let i=0;i<3;i++){const col=[M[0][i],M[1][i],M[2][i]],k=col.findIndex(v=>Math.abs(Math.abs(v)-1)<1e-6);if(k<0||col.some((v,j)=>j!==k&&Math.abs(v)>1e-6))return null;out[i]=S[k]}return out};
 const scaleOf=M=>permuted(M)||null;
 for(const rec of trace){
  const {M:RM}=poseOf(rec.node),col=colour(rec.material);
  if(rec.kind==='box'){const own=rec.rotate?basis(rec.rotate):ID,M=mat(RM,own),c=place(rec.node,rec.center),k=isId(RM)?scaleOf(own):null;
   if(k)parts.push({type:'box',size:rec.size.map(r5),scale:k.map(r5),at:P3(c),...(isId(own)?{}:{rotate:eulerOf(own)}),color:col});
   else{const {rot,factors}=scaled(M,S);parts.push({type:'box',size:rec.size.map((v,i)=>E(v*factors[i],i)),at:P3(c),rotate:eulerOf(rot),color:col})}
   continue}
  if(rec.kind==='tube'){const a=place(rec.node,rec.a),b=place(rec.node,rec.b),d=sub(b,a),h=len(d);
   if(h<1e-6){skipped.push(rec.kind);continue}
   const localR=towards(norm(sub(rec.b,rec.a))),k=isId(RM)?scaleOf(localR):null,common={type:'cylinder',segments:rec.sides,caps:rec.caps[0]&&rec.caps[1],color:col};
   if(k)parts.push({...common,radius:r5(rec.r0),radiusTop:r5(rec.r1),height:r5(len(sub(rec.b,rec.a))),scale:k.map(r5),at:P3(a),rotate:eulerOf(localR)});
   else{const u=norm(d),perp=Math.sqrt(((S[0]*S[0])*(1-u[0]*u[0])+(S[1]*S[1])*(1-u[1]*u[1])+(S[2]*S[2])*(1-u[2]*u[2]))/2);
    parts.push({...common,radius:mean(rec.r0*perp,[0,2]),radiusTop:mean(rec.r1*perp,[0,2]),height:E(h,1),at:P3(a),rotate:eulerOf(towards(u))})}
   continue}
  if(rec.kind==='ball'){const own=rec.rotate?basis(rec.rotate):ID,M=mat(RM,own),c=place(rec.node,rec.center),k=isId(RM)?scaleOf(own):null;
   // The kit's ellipsoid is capped at its first ring, so it is flatter than a sphere: the height is matched here.
   const flat=Math.cos(Math.PI/rec.rings),radii=rec.radii.map((v,i)=>i===1?v*flat:v);
   if(k){const R=Math.max(...radii);parts.push({type:'sphere',radius:r5(R),squash:radii.map(v=>r5(v/R)),scale:k.map(r5),segments:rec.segments,rings:rec.rings,...(isId(own)?{}:{rotate:eulerOf(own)}),at:P3(c),color:col})}
   else{const {rot,factors}=scaled(M,S),rr=radii.map((v,i)=>v*factors[i]),R=Math.max(...rr);
    parts.push({type:'sphere',radius:E(R,0),squash:rr.map(v=>r5(v/R)),segments:rec.segments,rings:rec.rings,rotate:eulerOf(rot),at:P3(c),color:col})}
   continue}
  if(rec.kind==='hull'){// Six faces of four points: a box whose corners have moved. Two opposite faces are enough to describe it.
   const f=rec.faces.map(face=>face.map(p=>place(rec.node,p)));
   if(f.length===6&&f.every(x=>x.length===4)){const a=f[0],b=[...f[1]].reverse();
    parts.push({type:'loft',sections:[a.map(P3),turn(a,b).map(P3)],caps:true,color:col});continue}
   skipped.push('hull.'+rec.faces.length+'faces');continue}
  if(rec.kind==='quad'){const [a,b,c,d]=rec.points.map(p=>place(rec.node,p)),centre=mul(add(add(a,b),add(c,d)),.25);
   const u=mul(sub(add(b,c),add(a,d)),.5),w=mul(sub(add(c,d),add(a,b)),.5),lu=len(u),lw=len(w);
   if(lu<1e-6||lw<1e-6){skipped.push(rec.kind);continue}
   const x=norm(u);let z=sub(w,mul(x,dot(x,w)));z=len(z)>1e-9?norm(z):norm(cross(x,[0,1,0]));let y=cross(z,x);
   // The panel keeps its own face: the thin box is pushed behind it, towards the point the kit gives as its inside.
   const T=.004,back=rec.inside?(dot(y,sub(place(rec.node,rec.inside),centre))>0?1:-1):-1;
   parts.push({type:'box',size:[E(lu,0),r5(T),E(len(w),2)],at:P3(add(centre,mul(y,back*T/2))),rotate:eulerOf([[x[0],y[0],z[0]],[x[1],y[1],z[1]],[x[2],y[2],z[2]]]),color:col});continue}
  if(rec.kind==='prism'){const pts=rec.profile.map(([z,y])=>fit([rec.x0,y,z])),a=fit([rec.x0,0,0]),b=fit([rec.x1,0,0]);
   const {M,T}=poseOf(rec.node),moved=p=>add(applyM(M,p),T);
   parts.push({type:'extrude',shape:{points:pts.map(p=>[E(p[2],2),E(p[1],1)])},path:[[E(a[0],0),0,0],[E(b[0],0),0,0]],caps:true,color:col,
    ...(isId(M)?{}:{rotate:eulerOf(M),at:P3(sub(moved([0,0,0]),applyM(M,[0,0,0])))})});continue}
  if(rec.kind==='frustum'){const pts=rec.outline.map(([x,z])=>fit([x,rec.y0,z])),y0=fit([0,rec.y0,0])[1],y1=fit([0,rec.y1,0])[1];
   const cx=pts.reduce((s,p)=>s+p[0],0)/pts.length,cz=pts.reduce((s,p)=>s+p[2],0)/pts.length;
   const {M,T}=poseOf(rec.node);
   if(rec.shift[0]||rec.shift[1])skipped.push('frustum.shift');
   parts.push({type:'extrude',shape:{points:pts.map(p=>[E(-(p[2]-cz),2),E(p[0]-cx,0)])},path:[[E(cx,0),E(y0,1),E(cz,2)],[E(cx,0),E(y1,1),E(cz,2)]],taper:[1,r5(rec.top)],caps:true,color:col,
    ...(isId(M)?{}:{rotate:eulerOf(M),at:P3(T)})});continue}
  skipped.push(rec.kind);
 }
 return {recipe:{schema:'warlike.procedural.v1',name,category,seed:1,params:params.map(([id,value])=>({id,label:id[0].toUpperCase()+id.slice(1)+' (m)',value:r5(value),min:r5(value*.25),max:r5(value*4),step:r5(Math.max(.01,value/40))})),parts},skipped};
}
