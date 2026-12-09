// WarLike Originals · Véhicules militaires: the kit every vehicle is built with.
// A vehicle is a tree of rigid nodes (Hull, Turret, Barrel, Wheel_L1, Hatch…): each moving part is its own
// glTF node with its pivot where it turns, so a game or a clip rotates it without touching the rest.
// Geometry is written in vehicle space (metres, +Z forward, +Y up, +X left) and stored relative to its node.
// Paint is three named materials (Paint1..Paint3) laid out as camouflage patches: a palette recolours a faction.
import {SkinnedMesh,V} from '../warlike-characters/mesh.mjs';
export {V};
export const PI=Math.PI,TAU=PI*2;
const hash=(x,y,z,s)=>{let h=Math.imul(x,374761393)^Math.imul(y,668265263)^Math.imul(z,1440662683)^Math.imul(s,1274126177);h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967296};
const noise=(p,f,s)=>{const q=p.map(v=>v*f+100),i0=q.map(Math.floor),t=q.map((v,i)=>{const u=v-i0[i];return u*u*(3-2*u)});let out=0;
 for(let c=0;c<8;c++){const d=[c&1,c>>1&1,c>>2&1];out+=hash(i0[0]+d[0],i0[1]+d[1],i0[2]+d[2],s)*d.reduce((w,b,i)=>w*(b?t[i]:1-t[i]),1)}return out};
export const quat=(axis,deg)=>{const a=deg*PI/360,s=Math.sin(a),q=[0,0,0,Math.cos(a)];q['xyz'.indexOf(axis)]=s;return q.map(v=>+v.toFixed(6))};
export const qmul=(a,b)=>[a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]];

// Materials shared by the whole collection. Paint1..3 and Insignia are the ones a faction palette replaces.
export const MATERIALS={Paint1:{color:'#5a6240',roughness:.8},Paint2:{color:'#3d452c',roughness:.8},Paint3:{color:'#7a7450',roughness:.8},Insignia:{color:'#c9c4b0',roughness:.7},
 Metal:{color:'#4a4d50',metallic:.7,roughness:.5},DarkMetal:{color:'#26282a',metallic:.6,roughness:.55},Track:{color:'#2b2c2c',metallic:.4,roughness:.75},Rubber:{color:'#1c1c1d',roughness:.9},
 Glass:{color:'#2b4a5a',metallic:.3,roughness:.15},Light:{color:'#f2e6b0',roughness:.3,emissive:'#f2e6b0'},TailLight:{color:'#b3261e',roughness:.4,emissive:'#b3261e'},Canvas:{color:'#6a6a4a',roughness:.95},Wood:{color:'#6b4a2a',roughness:.85},
 Burnt:{color:'#1d1b1a',roughness:.95},Rust:{color:'#4f3222',metallic:.3,roughness:.9},Hole:{color:'#070707',roughness:1}};

export class Vehicle{
 // detail: 1 (LOD 0), about .55 (LOD 1), about .3 (LOD 2). damaged: a burnt-out wreck of the same vehicle.
 // light: the same vehicle hit but still in service: impacts in the paint, some glass gone, a few small parts torn off
 // (a subset of those the wreck loses), no fire. Recipes that test `damaged` treat it as intact.
 constructor(spec,{detail=1,damaged=false,light=false}={}){this.spec=spec;this.detail=detail;this.damaged=damaged;this.light=damaged?0:+light||0;this.seen=new Set();this.lod=detail<1?(detail<.45?2:1):0;this.m=new SkinnedMesh();this.nodes=new Map();this.seed=[...spec.id].reduce((s,c)=>s*31+c.charCodeAt(0)|0,7);
  for(const [name,m] of Object.entries({...MATERIALS,...(spec.materials||{})}))this.m.material(name,m.color,m);this.matInfo={...MATERIALS,...(spec.materials||{})};this.node('Hull',null,[0,0,0])}
 n(sides){return Math.max(this.lod===2?5:6,Math.round(sides*(this.lod===2?.45:this.lod===1?.7:1)))}
 // Runs only at LOD 0 (fine) or at LOD 0 and 1 (mid): small parts leave first.
 fine(fn){if(this.lod===0)fn()} mid(fn){if(this.lod<2)fn()}
 rnd(key){return hash(this.seed,[...String(key)].reduce((s,c)=>s*33+c.charCodeAt(0)|0,5),3,11)}
 // A wreck loses some of its small parts.
 // light counts the attempts of the builder (see buildVehicle): from the fifth on, nothing is torn off.
 lost(key,chance=.5){return this.damaged?this.rnd(key)<chance:this.light>0&&this.light<5&&this.rnd(key)<chance*.4}
 node(name,parent,pivot,rest=null){if(!this.nodes.has(name))this.nodes.set(name,{name,parent,pivot,rest});return name}
 // Camouflage: a material for a point of the vehicle. On a wreck the fire has eaten most of the paint.
 paint(p){const f=this.spec.camo??.9,a=noise(p,f,this.seed&255);if(this.damaged){const b=noise(p,.7,91);if(b>.38)return noise(p,2.3,17)>.66?'Rust':'Burnt'}
  return a>.56?'Paint2':a<.36?'Paint3':'Paint1'}
 // An impact: a small patch of bare, scorched or pierced metal where the noise peaks.
 // Small machines (a quadcopter is thirty centimetres) fall between the peaks: among their first painted parts, the
 // third and the eighth are hit whatever their size, so every model shows at least one impact.
 impact(p){const k=this.painted=(this.painted||0)+1,n=noise(p,2.9,(this.seed>>3)+this.light*17&255);return k===3?'Burnt':k===8?'Hole':n>.8?(n>.87?'Hole':'Burnt'):noise(p,1.7,61)>.83?'Rust':null}
 mat(material,p){if(this.damaged&&(material==='Glass'||material==='Light'||material==='TailLight'))return 'Hole';
  if(this.light&&p){if(material==='Glass'||material==='Light'||material==='TailLight'){if(noise(p,1.3,this.seed>>5&255)>.66)return 'Hole'}else if(material==='paint'||/^Paint[123]$/.test(material)){
    // The first part of each paint is never hit, so the variant keeps every recolourable material of the master.
    const paint=material==='paint'?this.paint(p):material;if(!this.seen.has(paint)){this.seen.add(paint);return paint}const hit=this.impact(p);if(hit)return hit}
   // Bare metal is hit too (a machine with hardly any paint still shows its damage): scorched or bent to rust.
   else if(material==='Metal'||material==='DarkMetal'){const k=this.struck=(this.struck||0)+1;if(k===4||k===15||noise(p,2.4,this.seed>>2&255)>.86)return material==='Metal'?'Rust':'Burnt'}}
  return material==='paint'?this.paint(p):material}
 box(node,material,center,size,o={}){this.m.bevelBox(node,this.mat(material,center),center,size,{},{bevel:this.lod===2?0:o.bevel??.12,rotate:o.rotate})}
 tube(node,material,a,b,r0,r1=r0,o={}){this.m.tube(node,this.mat(material,V.lerp(a,b,.5)),a,b,r0,r1,{},{sides:this.n(o.sides??10),capStart:o.capStart??true,capEnd:o.capEnd??true,smooth:o.smooth??true})}
 ball(node,material,center,radii,o={}){this.m.ellipsoid(node,this.mat(material,center),center,radii,{},{segments:this.n(o.segments??10),rings:Math.max(3,this.n(o.rings??6)-2),rotate:o.rotate})}
 // A flat quad, split into a grid so that the camouflage can change from patch to patch. inside: a point behind it.
 quad(node,material,a,b,c,d,inside,{nu=1,nv=1}={}){if(this.lod===2){nu=Math.ceil(nu/2);nv=Math.ceil(nv/2)}const P=(u,v)=>V.lerp(V.lerp(a,b,u),V.lerp(d,c,u),v);
  for(let i=0;i<nu;i++)for(let j=0;j<nv;j++){const p=[P(i/nu,j/nv),P((i+1)/nu,j/nv),P((i+1)/nu,(j+1)/nv),P(i/nu,(j+1)/nv)],mid=V.mul(p.reduce((s,q)=>V.add(s,q),[0,0,0]),.25),m=this.mat(material,mid);
   const flip=V.dot(V.cross(V.sub(p[1],p[0]),V.sub(p[2],p[0])),V.sub(mid,inside))<0,[q0,q1,q2,q3]=flip?[p[0],p[3],p[2],p[1]]:p;this.m.tri(node,m,q0,q1,q2,{});this.m.tri(node,m,q0,q2,q3,{})}}
 // A side profile ([z, y] points, convex) extruded across the width from x0 to x1: hulls, track belts, wedges.
 prism(node,material,profile,x0,x1,{nx=3,cell=.9,capMaterial=material}={}){const c=[(x0+x1)/2,profile.reduce((s,p)=>s+p[1],0)/profile.length,profile.reduce((s,p)=>s+p[0],0)/profile.length],P=(x,[z,y])=>[x,y,z];
  for(let i=0;i<profile.length;i++){const a=profile[i],b=profile[(i+1)%profile.length],len=Math.hypot(b[0]-a[0],b[1]-a[1]);this.quad(node,material,P(x0,a),P(x1,a),P(x1,b),P(x0,b),c,{nu:nx,nv:Math.max(1,Math.round(len/cell))})}
  for(const x of [x0,x1]){const mid=[x,c[1],c[2]];for(let i=0;i<profile.length;i++){const a=P(x,profile[i]),b=P(x,profile[(i+1)%profile.length]),tm=V.mul(V.add(V.add(a,b),mid),1/3),m=this.mat(capMaterial,tm);
    if(V.dot(V.cross(V.sub(b,a),V.sub(mid,a)),V.sub(mid,c))<0)this.m.tri(node,m,a,mid,b,{});else this.m.tri(node,m,a,b,mid,{})}}}
 // A top-view outline ([x, z] points, convex) raised from y0 to y1, the top shrunk towards its centre: turrets, cabs.
 frustum(node,material,outline,y0,y1,{top=.8,shift=[0,0],nv=1,roof=material}={}){const cx=outline.reduce((s,p)=>s+p[0],0)/outline.length,cz=outline.reduce((s,p)=>s+p[1],0)/outline.length,c=[cx,(y0+y1)/2,cz];
  const B=outline.map(([x,z])=>[x,y0,z]),T=outline.map(([x,z])=>[cx+(x-cx)*top+shift[0],y1,cz+(z-cz)*top+shift[1]]),n=outline.length;
  for(let i=0;i<n;i++){const j=(i+1)%n,len=V.len(V.sub(B[j],B[i]));this.quad(node,material,B[i],B[j],T[j],T[i],c,{nu:Math.max(1,Math.round(len/.9)),nv})}
  const tc=[cx+shift[0],y1,cz+shift[1]];for(let i=0;i<n;i++){const j=(i+1)%n,m=this.mat(roof,V.mul(V.add(V.add(T[i],T[j]),tc),1/3));if(V.cross(V.sub(T[j],T[i]),V.sub(tc,T[i]))[1]<0)this.m.tri(node,m,T[i],tc,T[j],{});else this.m.tri(node,m,T[i],T[j],tc,{})}}
 // A wheel on its own node (it spins about X): tyre and hub. kind 'road': a steel road wheel with a rubber rim.
 wheel(name,parent,[x,y,z],r,width,{kind='tyre'}={}){this.node(name,parent,[x,y,z]);if(this.lost(name,.25))return name;const a=[x-width/2,y,z],b=[x+width/2,y,z],out=x>0?1:-1;
  this.tube(name,'Rubber',a,b,r,r,{sides:kind==='tyre'?16:12});const face=[x+out*(width/2+.012),y,z];
  this.tube(name,kind==='tyre'?'Metal':'paint',[x+out*width*.2,y,z],face,r*(kind==='tyre'?.58:.82),r*(kind==='tyre'?.5:.78),{sides:12});
  this.mid(()=>{this.tube(name,'DarkMetal',face,[face[0]+out*.03,y,z],r*.2,r*.16,{sides:8});if(kind==='tyre')this.fine(()=>{for(let i=0;i<6;i++){const t=i/6*TAU;this.box(name,'DarkMetal',[face[0]+out*.008,y+Math.sin(t)*r*.36,z+Math.cos(t)*r*.36],[.02,.045,.045],{bevel:.4})}})});return name}
 // Empty node used as an attachment point.
 socket(name,parent,p){return this.node(name,parent,p)}
 stats(){return this.m.stats()}
}

// ---------------------------------------------------------------- Clips
// A clip is {name, duration, loop, tracks:[{node, rotation?:[[t,q]…], translation?:[[t,[dx,dy,dz]]…]}]}; translations are offsets.
export const spin=(nodes,{turns=1,steps=8,dir=1}={})=>nodes.map(node=>({node,rotation:Array.from({length:steps*turns+1},(_,i)=>[i/(steps*turns),quat('x',dir*i*360/steps)])}));
export const swing=(node,axis,angles)=>({node,rotation:angles.map(([t,a])=>[t,quat(axis,a)])});
export const slide=(node,offsets)=>({node,translation:offsets});

// ---------------------------------------------------------------- GLB
const hex=h=>[1,3,5].map(i=>{const c=parseInt(h.slice(i,i+2),16)/255;return +(c<=.04045?c/12.92:((c+.055)/1.055)**2.4).toFixed(5)});
// Writes the node tree: one mesh per node that has geometry, one primitive per material, clips on the nodes.
// The declared size is measured on the posed model: a node turned at rest (a drum, an oar) must count where it really is.
export const posedOf=(n,nodes)=>{const chain=[];for(let x=n;x;x=x.parent?nodes.get(x.parent):null)chain.unshift(x);
 let R=[[1,0,0],[0,1,0],[0,0,1]],T=[0,0,0];
 for(const x of chain){const up=x.parent?nodes.get(x.parent):null,t=up?V.sub(x.pivot,up.pivot):x.pivot;
  T=V.add(T,[0,1,2].map(i=>R[i][0]*t[0]+R[i][1]*t[1]+R[i][2]*t[2]));
  if(x.rest){const [qx,qy,qz,qw]=x.rest,L=[[1-2*(qy*qy+qz*qz),2*(qx*qy-qz*qw),2*(qx*qz+qy*qw)],[2*(qx*qy+qz*qw),1-2*(qx*qx+qz*qz),2*(qy*qz-qx*qw)],[2*(qx*qz-qy*qw),2*(qy*qz+qx*qw),1-2*(qx*qx+qy*qy)]];
   R=R.map(row=>[0,1,2].map(c=>row[0]*L[0][c]+row[1]*L[1][c]+row[2]*L[2][c]))}}
 return q=>[0,1,2].map(i=>T[i]+R[i][0]*q[0]+R[i][1]*q[1]+R[i][2]*q[2])};
// Bounds of a vehicle as it rests, used both for the declared size and for the procedural recipe.
export function posedBounds({m,nodes}){const min=[1e9,1e9,1e9],max=[-1e9,-1e9,-1e9];
 for(const n of nodes.values()){const place=posedOf(n,nodes),mine=[...m.groups.values()].filter(g=>g.garment===n.name&&g.indices.length);
  for(const g of mine)for(const p of g.positions){const w=place(V.sub(p,n.pivot));for(let a=0;a<3;a++){min[a]=Math.min(min[a],w[a]);max[a]=Math.max(max[a],w[a])}}}
 return {min,max,size:max.map((v,i)=>+(v-min[i]).toFixed(4))}}

export function writeVehicleGlb({name,vehicle,clips=[],extras}){
 const {m:mesh,nodes}=vehicle,chunks=[],views=[],accessors=[];let offset=0,triangles=0;
 const accessor=(typed,type,componentType,target,extra={})=>{const bytes=new Uint8Array(typed.buffer,typed.byteOffset,typed.byteLength),pad=(4-bytes.length%4)%4;chunks.push(bytes,new Uint8Array(pad));
  views.push({buffer:0,byteOffset:offset,byteLength:bytes.length,...(target?{target}:{})});offset+=bytes.length+pad;accessors.push({bufferView:views.length-1,componentType,count:typed.length/({SCALAR:1,VEC3:3,VEC4:4}[type]),type,...extra});return accessors.length-1};
 const groups=[...mesh.groups.values()].filter(g=>g.indices.length),used=[...new Set(groups.map(g=>g.material))],order=[...mesh.materials.keys()].filter(k=>used.includes(k));
 const materials=order.map(k=>{const info=vehicle.matInfo[k];return {name:k,pbrMetallicRoughness:{baseColorFactor:[...hex(info.color),1],metallicFactor:info.metallic??0,roughnessFactor:info.roughness??.8},...(info.emissive?{emissiveFactor:hex(info.emissive)}:{})}});
 const list=[...nodes.values()],index=new Map(list.map((n,i)=>[n.name,i+1])),meshes=[],min=[1e9,1e9,1e9],max=[-1e9,-1e9,-1e9];
 const gltfNodes=[{name,children:list.filter(n=>!n.parent).map(n=>index.get(n.name))},...list.map(n=>{const parent=n.parent?nodes.get(n.parent):null,t=parent?V.sub(n.pivot,parent.pivot):n.pivot,kids=list.filter(c=>c.parent===n.name).map(c=>index.get(c.name));
  const place=posedOf(n,nodes),mine=groups.filter(g=>g.garment===n.name),out={name:n.name,translation:t.map(v=>+v.toFixed(5)),...(n.rest?{rotation:n.rest}:{}),...(kids.length?{children:kids}:{})};
  if(mine.length){out.mesh=meshes.length;meshes.push({name:n.name,primitives:order.filter(k=>mine.some(g=>g.material===k)).map(k=>{const g=mine.find(x=>x.material===k),count=g.positions.length,pos=new Float32Array(count*3),nor=new Float32Array(count*3),lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];
    g.positions.forEach((p,i)=>{const q=V.sub(p,n.pivot),w=place(q);pos.set(q,i*3);nor.set(g.normals[i],i*3);for(let a=0;a<3;a++){lo[a]=Math.min(lo[a],q[a]);hi[a]=Math.max(hi[a],q[a]);min[a]=Math.min(min[a],w[a]);max[a]=Math.max(max[a],w[a])}});triangles+=g.indices.length/3;
    return {attributes:{POSITION:accessor(pos,'VEC3',5126,34962,{min:lo.map(v=>+v.toFixed(5)),max:hi.map(v=>+v.toFixed(5))}),NORMAL:accessor(nor,'VEC3',5126,34962)},indices:accessor(count>65535?new Uint32Array(g.indices):new Uint16Array(g.indices),'SCALAR',count>65535?5125:5123,34963),material:order.indexOf(k)}})})}
  return out})];
 const animations=clips.map(clip=>{const samplers=[],channels=[];for(const tr of clip.tracks){const node=nodes.get(tr.node);if(!node)continue;const parent=node.parent?nodes.get(node.parent):null,rest=parent?V.sub(node.pivot,parent.pivot):node.pivot;
   for(const [path,keys,type] of [['rotation',tr.rotation,'VEC4'],['translation',tr.translation,'VEC3']]){if(!keys)continue;const times=new Float32Array(keys.map(([t])=>+(t*clip.duration).toFixed(5))),values=new Float32Array(keys.flatMap(([,v])=>path==='translation'?V.add(rest,v):v));
    samplers.push({input:accessor(times,'SCALAR',5126,0,{min:[times[0]],max:[times.at(-1)]}),output:accessor(values,type,5126,0),interpolation:'LINEAR'});channels.push({sampler:samplers.length-1,target:{node:index.get(tr.node),path}})}}
  return {name:clip.name,samplers,channels}}).filter(a=>a.channels.length);
 const size=max.map((v,i)=>+(v-min[i]).toFixed(4)),json={asset:{version:'2.0',generator:'WarLike Originals vehicle kit',extras},scene:0,scenes:[{name,nodes:[0]}],nodes:gltfNodes,meshes,materials,accessors,bufferViews:views,buffers:[{byteLength:offset}],...(animations.length?{animations}:{})};
 let text=JSON.stringify(json);text+=' '.repeat((4-Buffer.byteLength(text)%4)%4);const jb=Buffer.from(text),bin=Buffer.concat(chunks.map(c=>Buffer.from(c.buffer,c.byteOffset,c.byteLength))),head=Buffer.alloc(12),jh=Buffer.alloc(8),bh=Buffer.alloc(8);
 head.writeUInt32LE(0x46546c67,0);head.writeUInt32LE(2,4);head.writeUInt32LE(28+jb.length+bin.length,8);jh.writeUInt32LE(jb.length,0);jh.writeUInt32LE(0x4e4f534a,4);bh.writeUInt32LE(bin.length,0);bh.writeUInt32LE(0x004e4942,4);
 return {glb:Buffer.concat([head,jh,jb,bh,bin]),json,triangles,size,min,max,primitives:meshes.reduce((s,x)=>s+x.primitives.length,0)}}
