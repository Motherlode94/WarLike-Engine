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
 // A box keeps its chamfer when the chamfer is big enough to be seen; below that it stays a box, editable by its size.
 const CHAMFER=.02;
 // The second ring of a loft is turned until each of its points faces the nearest point of the first.
 const same=(p,q)=>Math.abs(p[0]-q[0])<1e-6&&Math.abs(p[1]-q[1])<1e-6&&Math.abs(p[2]-q[2])<1e-6;
 const apart=(a,b)=>a.every(p=>!b.some(q=>same(p,q)));
 // Of the six faces, the two that share no corner are the ends of the solid: those are the loft's sections.
 const ends=f=>{for(let i=0;i<f.length;i++)for(let j=i+1;j<f.length;j++)if(apart(f[i],f[j]))return [f[i],f[j]];return null};
 const span=(a,r)=>r.reduce((s,p,i)=>s+len(sub(a[i],p)),0);
 const align=(a,b)=>{const u=turn(a,b),v=turn(a,[...b].reverse());return span(a,u)<=span(a,v)?u:v};
 // Both rings are flipped together when the first one winds inwards, so the loft keeps its faces outside.
 const mid=p=>mul(p.reduce((s,x)=>add(s,x),[0,0,0]),1/p.length);
 const facing=rings=>{let n=[0,0,0];const a=rings[0];for(let i=0;i<a.length;i++)n=add(n,cross(a[i],a[(i+1)%a.length]));
  return dot(n,sub(mid(a),mid(rings.flat())))<0?rings:rings.map(r=>[...r].reverse())};
 const outward=(a,b)=>facing([a,b]);
 const turn=(a,b)=>{let k=0,score=Infinity;for(let r=0;r<b.length;r++){let d=0;for(let i=0;i<a.length;i++)d+=len(sub(a[i],b[(i+r)%b.length]));if(d<score){score=d;k=r}}return b.map((_,i)=>b[(i+k)%b.length])};
 // A rotation that sends each local axis onto a world axis keeps the fit exact: the part carries it as `scale`,
 // because the editor scales in the part's own axes and then rotates. Any other rotation gets the closest scale.
 const permuted=M=>{const out=[0,0,0];for(let i=0;i<3;i++){const col=[M[0][i],M[1][i],M[2][i]],k=col.findIndex(v=>Math.abs(Math.abs(v)-1)<1e-6);if(k<0||col.some((v,j)=>j!==k&&Math.abs(v)>1e-6))return null;out[i]=S[k]}return out};
 const scaleOf=M=>permuted(M)||null;
 // The fit a part carries is written against the parameters, so widening the model widens its parts too.
 const axesOf=M=>{const out=[0,0,0];for(let i=0;i<3;i++){const c=[M[0][i],M[1][i],M[2][i]],k=c.findIndex(v=>Math.abs(Math.abs(v)-1)<1e-6);if(k<0)return null;out[i]=k}return out};
 const liveScale=(k,M)=>{const ax=axesOf(M);return ax?k.map((v,i)=>E(v,ax[i])):k.map(r5)};
 // Jacobi eigenvectors of TᵀT, so a turned ellipsoid under an uneven fit keeps its exact axes.
 const svd=T=>{const A=[0,1,2].map(i=>[0,1,2].map(j=>T[0][i]*T[0][j]+T[1][i]*T[1][j]+T[2][i]*T[2][j]));
  let V=[[1,0,0],[0,1,0],[0,0,1]];
  for(let sweep=0;sweep<24;sweep++){let off=0;for(let i=0;i<3;i++)for(let j=i+1;j<3;j++)off+=A[i][j]*A[i][j];
   if(off<1e-20)break;
   for(let i=0;i<3;i++)for(let j=i+1;j<3;j++){if(Math.abs(A[i][j])<1e-18)continue;
    const th=(A[j][j]-A[i][i])/(2*A[i][j]),t=Math.sign(th||1)/(Math.abs(th)+Math.sqrt(th*th+1)),c=1/Math.sqrt(t*t+1),sn=t*c;
    for(let k=0;k<3;k++){const ak=A[k][i],al=A[k][j];A[k][i]=c*ak-sn*al;A[k][j]=sn*ak+c*al}
    for(let k=0;k<3;k++){const ak=A[i][k],al=A[j][k];A[i][k]=c*ak-sn*al;A[j][k]=sn*ak+c*al}
    for(let k=0;k<3;k++){const vk=V[k][i],vl=V[k][j];V[k][i]=c*vk-sn*vl;V[k][j]=sn*vk+c*vl}}}
  const sig=[0,1,2].map(i=>Math.sqrt(Math.max(0,A[i][i])));
  if(sig.some(v=>v<1e-9))return null;
  const U=[0,1,2].map(r=>[0,1,2].map(i=>(T[r][0]*V[0][i]+T[r][1]*V[1][i]+T[r][2]*V[2][i])/sig[i]));
  const det=U[0][0]*(U[1][1]*U[2][2]-U[1][2]*U[2][1])-U[0][1]*(U[1][0]*U[2][2]-U[1][2]*U[2][0])+U[0][2]*(U[1][0]*U[2][1]-U[1][1]*U[2][0]);
  if(det<0)for(let r=0;r<3;r++)U[r][2]=-U[r][2];
  return {rot:U,axes:sig}};
 // A box turned under an uneven fit is no longer a box: its eight corners are kept as a loft.
 // The kit's box is itself a loft of four rings: the same four rings are kept, so the bevel survives the fit.
 const boxLoft=(c,M,size,bevel)=>{const [sx,sy,sz]=size.map(v=>v/2),b=Math.min(sx,sy,sz)*bevel*2;
  const put=q=>add(c,[0,1,2].map(i=>S[i]*(M[i][0]*q[0]+M[i][1]*q[1]+M[i][2]*q[2])));
  const oct=(z,ix,iy)=>[[sx-ix-b,sy-iy],[sx-ix,sy-iy-b],[sx-ix,-sy+iy+b],[sx-ix-b,-sy+iy],[-sx+ix+b,-sy+iy],[-sx+ix,-sy+iy+b],[-sx+ix,sy-iy-b],[-sx+ix+b,sy-iy]].map(([x,y])=>put([x,y,z]));
  const rings=b>1e-9?[oct(-sz,b,b),oct(-sz+b,0,0),oct(sz-b,0,0),oct(sz,b,b)]
   :[[put([sx,sy,-sz]),put([sx,-sy,-sz]),put([-sx,-sy,-sz]),put([-sx,sy,-sz])],[put([sx,sy,sz]),put([sx,-sy,sz]),put([-sx,-sy,sz]),put([-sx,sy,sz])]];
  return {type:'loft',sections:facing(rings).map(r=>r.map(P3)),caps:true}};
 for(const rec of trace){
  const {M:RM}=poseOf(rec.node),col=colour(rec.material);
  if(rec.kind==='box'){const own=rec.rotate?basis(rec.rotate):ID,M=mat(RM,own),c=place(rec.node,rec.center),k=permuted(M);
   // A box whose axes still land on the world axes keeps the fit in `scale`; any other one is kept corner by corner,
   // because the fit turns it into a parallelepiped and its bevel would otherwise widen the silhouette.
   const chamfer=Math.min(...rec.size)/2*(rec.bevel??0)*2*Math.min(...S);
   if(k&&chamfer<CHAMFER)parts.push({type:'box',size:rec.size.map(r5),scale:liveScale(k,M),at:P3(c),...(isId(M)?{}:{rotate:eulerOf(M)}),color:col});
   else parts.push({...boxLoft(c,M,rec.size,rec.bevel??0),color:col});
   continue}
  if(rec.kind==='tube'){const a=place(rec.node,rec.a),b=place(rec.node,rec.b),d=sub(b,a),h=len(d);
   if(h<1e-6){skipped.push(rec.kind);continue}
   const localR=towards(norm(sub(rec.b,rec.a))),k=isId(RM)?scaleOf(localR):null,common={type:'cylinder',segments:rec.sides,caps:rec.caps[0]&&rec.caps[1],color:col};
   if(k)parts.push({...common,radius:r5(rec.r0),radiusTop:r5(rec.r1),height:r5(len(sub(rec.b,rec.a))),scale:liveScale(k,localR),at:P3(a),rotate:eulerOf(localR)});
   else{// The kit's tube is two rings: they are kept as they are, so an uneven fit keeps the exact section.
    const ax=norm(sub(rec.b,rec.a)),ref=Math.abs(ax[1])>.9?[1,0,0]:[0,1,0],ux=norm(cross(ax,ref)),vx=cross(ux,ax);
    const ring=(ctr,r)=>Array.from({length:rec.sides},(_,j)=>{const t=j/rec.sides*Math.PI*2;
     return place(rec.node,add(ctr,add(mul(ux,Math.cos(t)*r),mul(vx,Math.sin(t)*r))))});
    parts.push({type:'loft',sections:facing([ring(rec.a,rec.r0),ring(rec.b,rec.r1)]).map(r=>r.map(P3)),caps:rec.caps[0]&&rec.caps[1],color:col})}
   continue}
  if(rec.kind==='ball'){const own=rec.rotate?basis(rec.rotate):ID,M=mat(RM,own),c=place(rec.node,rec.center),k=isId(RM)?scaleOf(own):null;
   // The kit's ellipsoid is a stack of rings without its poles: those very rings are kept, so the shape is the same one.
   if(!k||!isId(own)){const rings=[];
    for(let i=1;i<rec.rings;i++){const a=i/rec.rings*Math.PI,row=[];
     for(let j=0;j<rec.segments;j++){const t=j/rec.segments*Math.PI*2;
      row.push(place(rec.node,add(rec.center,applyM(own,[Math.sin(a)*Math.cos(t)*rec.radii[0],-Math.cos(a)*rec.radii[1],Math.sin(a)*Math.sin(t)*rec.radii[2]]))))}
     rings.push(row)}
    parts.push({type:'loft',sections:facing(rings).map(r=>r.map(P3)),caps:true,color:col});continue}
   // The kit's ellipsoid is capped at its first ring, so it is flatter than a sphere: the height is matched here.
   const flat=Math.cos(Math.PI/rec.rings),radii=rec.radii.map((v,i)=>i===1?v*flat:v);
   if(k){const R=Math.max(...radii);parts.push({type:'sphere',radius:r5(R),squash:radii.map(v=>r5(v/R)),scale:liveScale(k,own),segments:rec.segments,rings:rec.rings,...(isId(own)?{}:{rotate:eulerOf(own)}),at:P3(c),color:col})}
   else{const T=[0,1,2].map(i=>[0,1,2].map(j=>S[i]*M[i][j]*radii[j])),ex=svd(T);
    const {rot,axes}=ex||{rot:scaled(M,S).rot,axes:radii.map((v,i)=>v*scaled(M,S).factors[i])};
    const R=Math.max(...axes);
    parts.push({type:'sphere',radius:E(R,0),squash:axes.map(v=>r5(v/R)),segments:rec.segments,rings:rec.rings,rotate:eulerOf(rot),at:P3(c),color:col})}
   continue}
  if(rec.kind==='hull'){// Six faces of four points: a box whose corners have moved. Two opposite faces are enough to describe it.
   const f=rec.faces.map(face=>face.map(p=>place(rec.node,p)));
   const cap=f.length===6&&f.every(x=>x.length===4)?ends(f):null;
   if(cap){const [a,b]=outward(cap[0],align(cap[0],cap[1]));
    parts.push({type:'loft',sections:[a.map(P3),b.map(P3)],caps:true,color:col});continue}
   skipped.push('hull.'+rec.faces.length+'faces');continue}
  if(rec.kind==='tri'){const [a,b,c]=rec.points.map(q=>place(rec.node,q));
   const n=cross(sub(b,a),sub(c,a)),L=len(n);if(L<1e-9){skipped.push('tri');continue}
   const off=mul(n,0.0002/L),ring=t=>[add(a,t),add(b,t),add(c,t)];
   parts.push({type:'loft',sections:facing([ring(mul(off,-1)),ring(off)]).map(r=>r.map(P3)),caps:true,color:col});continue}
  if(rec.kind==='rings'){const R=rec.rings.map(r=>r.map(q=>place(rec.node,q)));
   // A ring stack keeps its own rings; a band that changes material is cut out, odd faces are laid over it.
   const band=rec.mats.map(row=>{const c={};for(const m of row)c[m]=(c[m]||0)+1;return Object.entries(c).sort((x,y)=>y[1]-x[1])[0][0]});
   const caps=rec.caps[0]&&rec.caps[1];
   for(let i=0;i<band.length;){let j=i;while(j+1<band.length&&band[j+1]===band[i])j++;
    parts.push({type:'loft',sections:facing(R.slice(i,j+2)).map(r=>r.map(P3)),caps,color:colour(band[i])});i=j+1}
   let extra=0;
   for(let a=0;a<rec.mats.length&&extra<48;a++)for(let b=0;b<rec.mats[a].length&&extra<48;b++){
    if(rec.mats[a][b]===band[a])continue;
    const k=(b+1)%R[a].length,quad=[R[a][b],R[a][k],R[a+1][k],R[a+1][b]],c0=mul(add(mid(R[a]),mid(R[a+1])),.5);
    let out=sub(mid(quad),c0);const L=len(out);if(L<1e-9)continue;out=mul(out,.0005/L);
    parts.push({type:'loft',sections:facing([quad.map(q=>add(q,out)),quad.map(q=>add(q,mul(out,2)))]).map(r=>r.map(P3)),caps:true,color:colour(rec.mats[a][b])});extra++}
   continue}
  if(rec.kind==='quad'){const pts=rec.points.map(q=>place(rec.node,q));
   // A panel is kept corner by corner: a box would widen it as soon as the quad is not a rectangle.
   const nrm=cross(sub(pts[2],pts[0]),sub(pts[3],pts[1])),L=len(nrm);
   if(L<1e-9){skipped.push(rec.kind);continue}
   const T=.004,dir=mul(nrm,1/L);
   const back=rec.inside?(dot(dir,sub(place(rec.node,rec.inside),mid(pts)))>0?1:-1):-1;
   parts.push({type:'loft',sections:facing([pts,pts.map(q=>add(q,mul(dir,back*T)))]).map(r=>r.map(P3)),caps:true,color:col});continue}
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
