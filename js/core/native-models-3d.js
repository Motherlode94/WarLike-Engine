// @ts-nocheck
// Native 3D models: the built-in vehicles, buildings, nature and props of the 3D library as real low-poly
// polygon meshes with their own colours (glass, tyres, lights, roofs, bark…), instead of stacks of unit
// cubes and spheres. Each model is one mesh, built once per shape, variant and body colour, then drawn
// with the object's position, size and rotation: the whole model turns as one piece.
// The body takes the object's colour; the other materials keep their own colour.
// Design units are the object's default size (catalog-3d dimensions3d), centred, Y up, front towards −Z
// (vehicles drive towards −Z at rotation 0); buildings open towards +Z. The mesh is normalised to the unit
// cube, so it fills exactly the box the collider and the picking already use.
// Pure module (no DOM, no WebGL): tested in Node.

const V=(x,y,z)=>[x,y,z];
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]],mul=(a,s)=>[a[0]*s,a[1]*s,a[2]*s];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const norm=a=>{const l=Math.hypot(a[0],a[1],a[2])||1;return [a[0]/l,a[1]/l,a[2]/l]};
export const shade=(c,k)=>[Math.min(1,c[0]*k),Math.min(1,c[1]*k),Math.min(1,c[2]*k),c[3]??1];
const C={glass:[.16,.24,.31,1],glassLight:[.42,.58,.68,1],tyre:[.07,.07,.08,1],hub:[.62,.64,.66,1],dark:[.17,.18,.2,1],chrome:[.72,.74,.76,1],
 head:[1,.95,.74,1],tail:[.82,.1,.08,1],red:[.86,.13,.12,1],blue:[.13,.36,.9,1],yellow:[.96,.79,.2,1],white:[.93,.94,.93,1],
 bark:[.42,.29,.18,1],wood:[.62,.46,.3,1],woodLight:[.78,.63,.43,1],roof:[.52,.24,.19,1],steel:[.47,.5,.53,1],concrete:[.66,.66,.63,1],
 orange:[.95,.45,.1,1],lamp:[1,.86,.52,1],track:[.14,.15,.14,1],olive:[.3,.34,.24,1],black:[.05,.05,.06,1]};

// ---- Mesh builder: flat-shaded triangles, each with its outward normal and colour. ----
class Mesh{
 constructor(){this.p=[];this.n=[];this.c=[]}
 tri(a,b,c,color,normal){
  let n=cross(sub(b,a),sub(c,a));if(Math.hypot(...n)<1e-12)return;n=norm(n);
  if(normal&&dot(n,normal)<0){[b,c]=[c,b];n=mul(n,-1)}
  for(const v of [a,b,c]){this.p.push(v);this.n.push(n);this.c.push(color)}
 }
 quad(a,b,c,d,color,normal){this.tri(a,b,c,color,normal);this.tri(a,c,d,color,normal)}
 // Axis-aligned box from its centre and size.
 box(c,s,color){
  const [x,y,z]=c,[hx,hy,hz]=s.map(v=>v/2),p=(i,j,k)=>V(x+i*hx,y+j*hy,z+k*hz);
  for(const [axis,sign] of [[0,1],[0,-1],[1,1],[1,-1],[2,1],[2,-1]]){
   const n=[0,0,0];n[axis]=sign;const f=(u,v)=>{const q=[0,0,0];q[axis]=sign;q[(axis+1)%3]=u;q[(axis+2)%3]=v;return p(...q)};
   this.quad(f(-1,-1),f(1,-1),f(1,1),f(-1,1),color,n);
  }
 }
 // Oriented box (beam) from p0 to p1, section a × b; `up` orients side b.
 beam(p0,p1,a,b,color,up=[0,1,0]){
  const axis=sub(p1,p0),dir=norm(axis);let side=cross(dir,up);if(Math.hypot(...side)<1e-6)side=cross(dir,[1,0,0]);side=norm(side);const top=norm(cross(side,dir));
  const corner=(p,i,j)=>add(add(p,mul(side,i*a/2)),mul(top,j*b/2));const ring=[[-1,-1],[1,-1],[1,1],[-1,1]];
  for(let k=0;k<4;k++){const [i0,j0]=ring[k],[i1,j1]=ring[(k+1)%4],n=norm(add(mul(side,i0+i1),mul(top,j0+j1)));this.quad(corner(p0,i0,j0),corner(p0,i1,j1),corner(p1,i1,j1),corner(p1,i0,j0),color,n)}
  this.quad(...ring.map(([i,j])=>corner(p0,i,j)),color,mul(dir,-1));this.quad(...ring.map(([i,j])=>corner(p1,i,j)),color,dir);
 }
 // Frustum/cylinder between two points (radii r0 → r1), `seg` sides, closed ends.
 tube(p0,p1,r0,r1,seg,color,capColor=color,phase=0){
  const dir=norm(sub(p1,p0));let u=cross(dir,Math.abs(dir[1])<.9?[0,1,0]:[1,0,0]);u=norm(u);const w=cross(dir,u);
  const at=(p,r,k)=>{const a=phase+k/seg*Math.PI*2;return add(p,add(mul(u,Math.cos(a)*r),mul(w,Math.sin(a)*r)))};
  for(let k=0;k<seg;k++){
   const a=at(p0,r0,k),b=at(p0,r0,k+1),c=at(p1,r1,k+1),d=at(p1,r1,k),mid=norm(sub(add(add(a,b),add(c,d)),add(mul(p0,2),mul(p1,2))));
   if(r1>1e-9)this.quad(a,b,c,d,color,mid);else this.tri(a,b,p1,color,mid);
   if(r0>1e-9)this.tri(p0,b,a,capColor,mul(dir,-1));if(r1>1e-9)this.tri(p1,d,c,capColor,dir);
  }
 }
 // Prism: a polygon in the plane of axes (i,j), extruded along axis k from k0 to k1. Any simple polygon.
 prism(points,[i,j,k],k0,k1,color,capColor=color){
  const pts=signedArea(points)<0?[...points].reverse():points,at=(pt,kv)=>{const v=[0,0,0];v[i]=pt[0];v[j]=pt[1];v[k]=kv;return v};
  const kAxis=[0,0,0];kAxis[k]=1;
  for(let m=0;m<pts.length;m++){const a=pts[m],b=pts[(m+1)%pts.length],n=[0,0,0];n[i]=b[1]-a[1];n[j]=-(b[0]-a[0]);this.quad(at(a,k0),at(b,k0),at(b,k1),at(a,k1),color,norm(n))}
  for(const [a,b,c] of earcut(pts)){this.tri(at(a,k0),at(b,k0),at(c,k0),capColor,mul(kAxis,-1));this.tri(at(a,k1),at(b,k1),at(c,k1),capColor,kAxis)}
 }
 // Low-poly ellipsoid (flat facets); `jitter` (0..1) roughens it with a fixed seed, for rocks and foliage.
 blob(c,r,color,{seg=8,rings=6,jitter=0,seed=1}={}){
  let s=seed;const rnd=()=>{s=(s*16807)%2147483647;return s/2147483647};
  const grid=[];for(let a=0;a<=rings;a++){const row=[];for(let b=0;b<seg;b++){const f=a===0||a===rings?1:1+(rnd()-.5)*2*jitter,th=a/rings*Math.PI,ph=b/seg*Math.PI*2;row.push(V(c[0]+r[0]*f*Math.sin(th)*Math.cos(ph),c[1]+r[1]*f*Math.cos(th),c[2]+r[2]*f*Math.sin(th)*Math.sin(ph)))}grid.push(row)}
  for(let a=0;a<rings;a++)for(let b=0;b<seg;b++){const p=grid[a][b],q=grid[a][(b+1)%seg],r2=grid[a+1][(b+1)%seg],t=grid[a+1][b],out=norm(sub(add(add(p,q),add(r2,t)),mul(c,4)));
   if(a===0)this.tri(p,r2,t,color,out);else if(a===rings-1)this.tri(p,q,t,color,out);else this.quad(p,q,r2,t,color,out)}
 }
 wheel(c,r,width,axis='x',{tyre=C.tyre,hub=C.hub,seg=14}={}){
  const d=axis==='x'?[width/2,0,0]:[0,0,width/2];this.tube(sub(c,d),add(c,d),r,r,seg,tyre,tyre);
  const e=axis==='x'?[width/2+.4,0,0]:[0,0,width/2+.4];this.tube(sub(c,e),add(c,e),r*.52,r*.52,seg,hub,hub);
 }
}
const signedArea=pts=>{let s=0;for(let i=0;i<pts.length;i++){const a=pts[i],b=pts[(i+1)%pts.length];s+=a[0]*b[1]-b[0]*a[1]}return s/2};
// Ear clipping for a simple counter-clockwise polygon.
function earcut(pts){
 const idx=pts.map((_,i)=>i),out=[];let guard=0;
 const inside=(p,a,b,c)=>{const s=(u,v,w)=>(v[0]-u[0])*(w[1]-u[1])-(v[1]-u[1])*(w[0]-u[0]);return s(a,b,p)>=0&&s(b,c,p)>=0&&s(c,a,p)>=0};
 while(idx.length>3&&guard++<10000){
  let cut=false;
  for(let m=0;m<idx.length;m++){const a=pts[idx[(m+idx.length-1)%idx.length]],b=pts[idx[m]],c=pts[idx[(m+1)%idx.length]];
   if((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])<=1e-9)continue;
   if(idx.some(o=>{const p=pts[o];return p!==a&&p!==b&&p!==c&&inside(p,a,b,c)}))continue;
   out.push([a,b,c]);idx.splice(m,1);cut=true;break}
  if(!cut)break;
 }
 if(idx.length===3)out.push(idx.map(i=>pts[i]));return out;
}

// ---- Models (design units; y from −H/2 to H/2) ----
const variantOf=id=>String(id||'').replace(/^(vehicle|aircraft|building|nature|prop|environment)-/,'');
const SPORTY=new Set(['sports','supercar','muscle','rally']),BOXY=new Set(['jeep','military-jeep','recon','suv','buggy']);

function car(m,body,v){
 const g=-41,y=t=>g+t;
 if(v==='formula'||v==='kart'){
  const wide=v==='formula';m.prism([[-92,y(10)],[-60,y(22)],[40,y(28)],[88,y(26)],[88,y(10)]],[2,1,0],-16,16,body);
  m.box([0,y(34),8],[30,10,34],C.dark);m.blob([0,y(40),4],[9,9,9],C.white,{seg:8,rings:5});
  if(wide){m.box([0,y(12),-88],[100,4,14],body);m.box([0,y(44),84],[86,4,14],body);m.beam([0,y(26),78],[0,y(42),84],6,6,C.dark)}
  for(const [z,r] of [[-60,wide?17:13],[62,wide?20:14]])for(const s of [-1,1])m.wheel([s*(wide?44:40),y(r),z],r,wide?16:12,'x');
  return;
 }
 const low=SPORTY.has(v),boxy=BOXY.has(v),open=v==='buggy';
 const top=boxy?14:low?6:10,cab=boxy?36:low?28:34;
 m.prism([[-92,y(14)],[92,y(14)],[92,y(top+30)],[80,y(top+36)],[40,y(top+38)],[-34,y(top+38)],[-82,y(top+32)],[-92,y(top+22)]],[2,1,0],-50,50,body);
 if(open){for(const s of [-1,1]){m.beam([s*38,y(top+38),-28],[s*34,y(80),-6],4,4,C.dark);m.beam([s*34,y(80),-6],[s*34,y(80),46],4,4,C.dark);m.beam([s*38,y(top+38),56],[s*34,y(80),46],4,4,C.dark)}m.box([0,y(top+46),24],[40,14,26],C.dark)}
 else{
  const cabin=boxy?[[-22,y(top+38)],[60,y(top+38)],[60,y(cab+40)],[-14,y(cab+40)]]:low?[[-34,y(top+38)],[44,y(top+38)],[26,y(cab+40)],[-6,y(cab+40)]]:[[-30,y(top+38)],[44,y(top+38)],[32,y(cab+40)],[-10,y(cab+40)]];
  m.prism(cabin,[2,1,0],-43,43,C.glass);const roofZ=[cabin[3][0],cabin[2][0]];m.box([0,y(cab+41.5),(roofZ[0]+roofZ[1])/2],[88,3,roofZ[1]-roofZ[0]+4],body);
  for(const s of [-1,1])m.beam([s*42,y(top+38),cabin[0][0]],[s*42,y(cab+40),cabin[3][0]],3,3,shade(body,.8));
 }
 for(const s of [-1,1]){m.box([s*32,y(top+22),-92.5],[18,6,2],C.head);m.box([s*34,y(top+26),92.5],[16,6,2],C.tail)}
 m.box([0,y(16),-93.5],[104,8,4],C.dark);m.box([0,y(16),93.5],[104,8,4],C.dark);m.box([0,y(top+18),-92.6],[34,8,1.5],C.dark);
 if(v==='police'){m.box([-8,y(cab+45),6],[14,5,10],C.red);m.box([8,y(cab+45),6],[14,5,10],C.blue);m.box([0,y(top+30),0],[101,6,60],C.white)}
 if(v==='taxi')m.box([0,y(cab+46),6],[22,7,8],C.yellow);
 if(v==='supercar')m.prism([[78,y(top+42)],[92,y(top+46)],[92,y(top+44)],[80,y(top+38)]],[2,1,0],-46,46,C.dark);
 if(['jeep','military-jeep','recon'].includes(v))m.wheel([0,y(top+28),94.5],14,4,'z');
 if(v==='military-jeep'||v==='recon'){m.box([0,y(cab+45),14],[10,6,10],C.dark);m.tube([0,y(cab+45),9],[0,y(cab+45),-34],2,2,8,C.dark)}
 const r=boxy?19:17;for(const z of [-60,60])for(const s of [-1,1])m.wheel([s*48,y(r),z],r,14,'x');
}
function truck(m,body,v){
 const g=-41,y=t=>g+t,r=15;
 const axles=v==='bus'?[-58,62]:v==='forklift'?[-50,56]:[-62,50,72];
 if(v==='bus'){
  m.box([0,y(42),0],[104,62,186],body);
  for(const s of [-1,1])m.box([s*52.4,y(54),8],[1,18,150],C.glass);m.box([0,y(52),-93.2],[92,26,1],C.glass);m.box([0,y(56),93.2],[80,16,1],C.glass);
  m.box([0,y(34),-93.4],[100,4,1],C.dark);for(const s of [-1,1]){m.box([s*36,y(22),-93.5],[14,6,2],C.head);m.box([s*40,y(24),93.5],[10,8,2],C.tail)}
 }else if(v==='forklift'){
  m.box([0,y(26),20],[76,26,96],body);m.box([0,y(56),30],[64,4,60],C.dark);for(const s of [-1,1]){m.beam([s*30,y(26),6],[s*30,y(56),6],4,4,C.dark);m.beam([s*30,y(26),56],[s*30,y(56),56],4,4,C.dark)}
  for(const s of [-1,1])m.beam([s*22,y(4),-36],[s*22,y(80),-36],6,6,C.steel);m.box([0,y(78),-36],[50,4,4],C.steel);
  for(const s of [-1,1])m.box([s*14,y(6),-62],[8,3,48],C.steel);m.box([0,y(14),-38],[44,20,3],C.steel);
 }else if(v==='tractor'){
  m.box([0,y(30),-40],[50,26,90],body);m.box([0,y(44),34],[64,4,56],C.dark);m.prism([[10,y(30)],[60,y(30)],[56,y(76)],[14,y(76)]],[2,1,0],-30,30,C.glass);m.box([0,y(78),36],[66,4,52],body);
  m.tube([12,y(56),-70],[12,y(70),-70],3,3,8,C.dark);for(const s of [-1,1]){m.wheel([s*40,y(30),46],30,22,'x');m.wheel([s*36,y(16),-60],16,12,'x')}return;
 }else{
  m.box([0,y(30),-66],[100,46,52],body);m.prism([[-92,y(40)],[-40,y(40)],[-40,y(72)],[-82,y(72)]],[2,1,0],-50,50,body);
  m.box([0,y(58),-91.8],[88,20,1],C.glass);for(const s of [-1,1])m.box([s*50.6,y(58),-62],[1,16,26],C.glass);
  m.box([0,y(14),8],[84,8,168],C.dark);
  for(const s of [-1,1])m.box([s*34,y(22),-92.5],[16,6,2],C.head);m.box([0,y(12),-93.5],[104,8,4],C.dark);
  const cargo=v==='ambulance'||v==='rescue'?C.white:v==='firetruck'||v==='garbage'||v==='armored-truck'||v==='van'?body:[.84,.85,.83,1];
  if(v==='pickup'){m.box([0,y(24),40],[104,6,104],body);for(const s of [-1,1])m.box([s*50,y(36),40],[4,20,104],body);m.box([0,y(36),90],[104,20,4],body)}
  else{
   const top=v==='van'?74:v==='garbage'?78:76;m.box([0,y((20+top)/2),28],[104,top-20,128],cargo);
   if(v==='ambulance'||v==='rescue'){for(const s of [-1,1])m.box([s*52.4,y(44),28],[1,8,128],v==='rescue'?C.orange:C.red);m.box([0,y(top+3),-30],[40,5,10],C.red)}
   if(v==='firetruck'){for(const s of [-1,1])m.beam([s*16,y(top+3),-30],[s*16,y(top+3),86],3,4,C.chrome);for(let z=-24;z<=82;z+=12)m.box([0,y(top+3),z],[32,2,2],C.chrome);m.box([0,y(75),-60],[40,5,10],C.red)}
   if(v==='armored-truck')for(const s of [-1,1])m.box([s*52.4,y(56),20],[1,6,30],C.glass);
   for(const s of [-1,1])m.box([s*40,y(30),92.5],[10,8,2],C.tail);
  }
 }
 for(const z of axles)for(const s of [-1,1])m.wheel([s*45,y(r),z],r,16,'x');
}
function tank(m,body,v){
 const g=-41,y=t=>g+t,trackTop=v==='bulldozer'||v==='excavator'?22:26;
 for(const s of [-1,1]){
  m.prism([[-92,y(10)],[-80,y(trackTop)],[80,y(trackTop)],[92,y(10)],[80,y(0)],[-80,y(0)]],[2,1,0],s*35,s*55,C.track);
  for(let z=-64;z<=64;z+=32)m.wheel([s*45,y(11),z],9,21,'x',{tyre:C.dark,hub:C.steel,seg:10});
 }
 if(v==='bulldozer'||v==='excavator'){
  m.box([0,y(trackTop+12),10],[66,24,120],body);
  if(v==='bulldozer'){m.prism([[0,y(trackTop+24)],[50,y(trackTop+24)],[46,y(78)],[4,y(78)]],[2,1,0],-26,26,C.glass);m.box([0,y(80),26],[56,4,52],body);
   m.prism([[-92,y(2)],[-84,y(2)],[-82,y(40)],[-92,y(44)]],[2,1,0],-55,55,shade(body,.85));for(const s of [-1,1])m.beam([s*30,y(18),-80],[s*30,y(22),-40],5,5,C.dark);}
  else{m.box([0,y(trackTop+28),20],[60,16,80],body);m.prism([[-30,y(trackTop+36)],[10,y(trackTop+36)],[10,y(80)],[-24,y(80)]],[2,1,0],-30,0,C.glass);
   m.beam([14,y(trackTop+34),-20],[14,y(78),-60],10,10,body);m.beam([14,y(78),-60],[14,y(30),-86],8,8,body);m.prism([[-92,y(10)],[-80,y(10)],[-76,y(32)],[-90,y(26)]],[2,1,0],4,24,C.dark);}
  return;
 }
 const hullTop=v==='apc'||v==='ifv'?48:40;
 m.prism([[-90,y(22)],[-66,y(hullTop)],[80,y(hullTop)],[90,y(hullTop-8)],[90,y(18)],[-80,y(16)]],[2,1,0],-36,36,body);
 for(const s of [-1,1])m.box([s*45,y(trackTop+1.5),0],[22,3,176],shade(body,.85));
 if(v==='apc'||v==='ifv'){
  m.tube([0,y(hullTop),-10],[0,y(hullTop+12),-10],16,14,8,shade(body,.92));m.tube([0,y(hullTop+6),-24],[0,y(hullTop+6),-80],v==='ifv'?3:2,v==='ifv'?3:2,8,C.dark);
  for(const s of [-1,1])m.box([s*36.4,y(hullTop-10),30],[1,6,18],C.glass);return;
 }
 const tz=v==='artillery'?18:8;m.tube([0,y(hullTop),tz],[0,y(hullTop+18),tz],28,23,8,shade(body,.92));m.box([0,y(hullTop+9),tz-28],[18,14,10],shade(body,.8));
 if(v==='aa')for(const s of [-1,1])m.tube([s*8,y(hullTop+12),tz-30],[s*8,y(hullTop+36),tz-70],2.4,2.4,8,C.dark);
 else if(v==='artillery')m.tube([0,y(hullTop+12),tz-30],[0,y(hullTop+34),-92],5,4,10,shade(body,.75));
 else m.tube([0,y(hullTop+9),tz-32],[0,y(hullTop+9),-92],4,3.4,10,shade(body,.75));
 m.tube([10,y(hullTop+18),tz+8],[10,y(hullTop+22),tz+8],7,7,8,shade(body,.8));
}
function bike(m,body,v){
 const g=-37.5,y=t=>g+t;
 if(v==='quad'){m.box([0,y(30),0],[44,14,60],body);m.box([0,y(42),12],[18,8,30],C.dark);m.beam([-20,y(50),-18],[20,y(50),-18],3,3,C.dark);m.beam([0,y(36),-14],[0,y(50),-18],4,4,C.dark);
  for(const z of [-30,30])for(const s of [-1,1])m.wheel([s*22,y(15),z],15,14,'x');return}
 if(v==='snowmobile'){m.prism([[-48,y(14)],[30,y(14)],[46,y(30)],[30,y(40)],[-30,y(40)],[-48,y(26)]],[2,1,0],-18,18,body);m.prism([[-30,y(40)],[-20,y(40)],[-30,y(58)],[-36,y(56)]],[2,1,0],-16,16,C.glassLight);
  m.box([0,y(44),14],[22,8,30],C.dark);m.box([0,y(8),20],[24,12,56],C.track);for(const s of [-1,1]){m.box([s*22,y(2),-34],[8,3,28],C.steel);m.beam([s*22,y(3),-34],[s*12,y(18),-30],3,3,C.steel)}return}
 const r=Math.min(20,48-30);for(const z of [-30,30])m.wheel([0,y(r),z],r,8,'x');
 m.beam([0,y(r),30],[0,y(44),8],4,4,C.dark);m.beam([0,y(44),8],[0,y(52),-20],4,4,C.dark);m.beam([0,y(52),-20],[0,y(r),-30],3,3,C.chrome);
 m.box([0,y(28),0],[14,14,20],C.steel);m.prism([[-22,y(46)],[2,y(46)],[0,y(56)],[-18,y(56)]],[2,1,0],-9,9,body);m.box([0,y(50),18],[12,5,26],C.dark);
 m.beam([-22,y(58),-22],[22,y(58),-22],2.5,2.5,C.dark);m.box([0,y(50),-26],[8,6,3],C.head);
 if(v==='dirtbike'){m.box([0,y(r*2+2),-30],[10,2,20],body);m.box([0,y(r*2+2),32],[10,2,24],body)}
}
function airplane(m,body,v){
 if(v==='transport'){
  m.tube([0,0,-240],[0,0,250],48,48,10,body);m.tube([0,0,-240],[0,-6,-300],48,14,10,body);m.tube([0,8,250],[0,30,318],46,10,10,body);
  m.prism([[-380,-40],[380,-40],[380,20],[-380,20]],[0,2,1],38,46,body);
  for(const x of [-250,-130,130,250]){m.tube([x,20,-70],[x,20,10],14,12,10,C.steel);m.tube([x,20,-71],[x,20,-72],10,10,10,C.dark)}
  m.prism([[230,46],[300,74],[318,74],[300,46]],[2,1,0],-3,3,body);m.prism([[-110,250],[110,250],[80,300],[-80,300]],[0,2,1],72,75,body);
  m.prism([[-246,0],[-262,10],[-262,34],[-240,40]],[2,1,0],-30,30,C.glass);return;
 }
 m.tube([0,0,-220],[0,0,230],30,26,10,body);m.tube([0,0,-220],[0,-4,-320],30,0,10,shade(body,.9));m.tube([0,0,230],[0,0,262],26,20,10,C.dark);
 m.blob([0,24,-160],[16,16,54],C.glassLight,{seg:10,rings:6});
 m.prism([[-370,110],[-40,-120],[40,-120],[370,110],[40,140],[-40,140]],[0,2,1],-4,4,body);
 m.prism([[-120,250],[-20,190],[20,190],[120,250],[20,262],[-20,262]],[0,2,1],-2,2,body);
 m.prism([[170,22],[250,74],[290,74],[262,22]],[2,1,0],-3,3,body);
 for(const s of [-1,1]){m.box([s*370,-2,112],[6,6,30],C.red);m.tube([s*160,-10,-40],[s*160,-10,40],7,7,8,C.dark)}
}
function helicopter(m,body,v){
 const gun=v==='gunship';
 if(gun){m.tube([0,-8,-220],[0,-8,40],34,30,10,body);m.blob([0,18,-170],[26,24,60],C.glassLight,{seg:10,rings:6});m.prism([[-60,-6],[60,-6],[60,4],[-60,4]],[0,2,1],-60,-30,body);
  for(const s of [-1,1])m.tube([s*56,-14,-90],[s*56,-14,-10],10,10,8,C.dark);m.tube([0,-34,-200],[0,-34,-262],3,3,8,C.dark)}
 else{m.blob([0,-14,-60],[62,58,118],body,{seg:12,rings:8});m.blob([0,-4,-150],[46,40,56],C.glassLight,{seg:10,rings:6})}
 m.tube([0,8,30],[0,14,250],gun?12:15,7,8,body);m.prism([[220,10],[262,64],[278,64],[262,10]],[2,1,0],-3,3,body);
 m.prism([[-30,226],[30,226],[24,246],[-24,246]],[0,2,1],14,17,body);m.tube([-6,30,262],[6,30,262],26,26,12,C.dark);
 m.tube([0,40,-60],[0,60,-60],6,6,8,C.dark);m.box([0,46,-60],[34,10,40],shade(body,.85));
 if(!gun)for(const s of [-1,1]){m.beam([s*58,-82,-170],[s*58,-82,60],5,5,C.dark);for(const z of [-120,20])m.beam([s*40,-62,z],[s*58,-82,z],4,4,C.dark)}
}
// Main rotor: drawn separately so it can turn in Play.
export function rotorMesh(blades=2,phase=0){const m=new Mesh();for(let k=0;k<blades;k++){const a=phase+k/blades*Math.PI;m.beam([-Math.cos(a)*138,62,-60-Math.sin(a)*138],[Math.cos(a)*138,62,-60+Math.sin(a)*138],10,2,C.dark)}m.tube([0,58,-60],[0,66,-60],8,8,8,C.dark);return m}
function house(m,body,v){
 const g=-75,y=t=>g+t;
 if(v==='garage'){m.box([0,y(60),0],[196,120,150],body);m.box([0,y(124),0],[204,8,158],C.dark);m.box([0,y(46),75.6],[130,92,1],C.steel);for(let k=8;k<92;k+=10)m.box([0,y(k),76.4],[130,1.4,.6],C.dark);m.box([0,y(96),76],[136,4,2],shade(body,.8));return}
 m.box([0,y(50),0],[190,100,140],body);m.prism([[-95,y(100)],[95,y(100)],[0,y(146)]],[0,1,2],-70,70,body);
 m.beam([0,y(148),-82],[0,y(148),82],5,4,C.roof);
 for(const s of [-1,1]){const eave=[s*106,y(92),0],ridge=[0,y(147),0];let n=norm(cross(sub(ridge,eave),[0,0,1]));if(n[1]<0)n=mul(n,-1);m.beam(add(eave,mul(n,3)),add(ridge,mul(n,3)),164,6,C.roof,n)}
 m.box([52,y(140),-20],[16,26,16],C.concrete);
 m.box([0,y(30),70.6],[30,60,1.2],C.wood);m.box([10,y(30),71.6],[3,3,1],C.chrome);m.box([0,y(2),76],[46,4,10],C.concrete);
 for(const s of [-1,1])for(const lv of [34,74]){if(s===0)continue;m.box([s*58,y(lv),70.6],[34,26,1.2],C.white);m.box([s*58,y(lv),71.2],[28,20,1],C.glass)}
 for(const s of [-1,1])m.box([s*95.6,y(60),0],[1.2,26,40],C.glass);
}
function hangar(m,body){
 const g=-75,pts=[[-105,g]];for(let k=0;k<=12;k++){const a=Math.PI-k/12*Math.PI;pts.push([Math.cos(a)*105,g+40+Math.sin(a)*108])}pts.push([105,g]);
 m.prism(pts,[0,1,2],-82,82,body,shade(body,.9));m.box([0,g+50,82.6],[150,100,1],C.dark);for(let x=-60;x<=60;x+=30)m.box([x,g+50,83.4],[1.5,100,.6],C.steel);
 for(let z=-60;z<=60;z+=40)m.prism(pts.map(([x,y])=>[x*1.01,y+(y>g?1:0)]),[0,1,2],z-1.5,z+1.5,shade(body,.8));
}
function tower(m,body){
 const g=-112.5,y=t=>g+t;
 for(const sx of [-1,1])for(const sz of [-1,1])m.beam([sx*28,y(0),sz*28],[sx*18,y(150),sz*18],5,5,C.steel);
 for(const lv of [50,100])for(const [a,b] of [[[-1,-1],[1,-1]],[[1,-1],[1,1]],[[1,1],[-1,1]],[[-1,1],[-1,-1]]]){const k=28-lv/150*10;m.beam([a[0]*k,y(lv),a[1]*k],[b[0]*k,y(lv),b[1]*k],3,3,C.steel)}
 m.box([0,y(152),0],[64,6,64],C.dark);m.box([0,y(172),0],[52,34,52],body);for(const s of [-1,1]){m.box([0,y(176),s*26.4],[44,14,1],C.glass);m.box([s*26.4,y(176),0],[1,14,44],C.glass)}
 m.tube([0,y(189),0],[0,y(225),0],44,0,4,C.roof,C.roof,Math.PI/4);
}
function wall(m,body){m.box([0,-6,0],[206,118,24],body);m.box([0,57,0],[210,10,28],shade(body,1.15));for(const x of [-70,0,70])m.box([x,-6,0],[12,118,27],shade(body,.9))}
function fence(m,body){for(let x=-100;x<=100;x+=40){m.box([x,-4,0],[8,122,8],body);m.tube([x,57,0],[x,63,0],4,0,4,body,body,Math.PI/4)}for(const yv of [-20,30])m.box([0,yv,0],[208,10,4],shade(body,1.1))}
function lamp(m,body){const g=-112.5;m.tube([0,g,0],[0,g+14,0],10,7,8,C.dark);m.tube([0,g+14,0],[0,g+200,0],3.5,3,8,body);m.beam([0,g+198,0],[18,g+204,0],3,3,body);m.box([22,g+200,0],[16,6,12],C.dark);m.box([22,g+196.5,0],[12,1.5,9],C.lamp)}
function tree(m,body,v){
 const g=-112.5;m.tube([0,g,0],[0,g+120,0],11,6,7,C.bark);
 if(v==='pine'){for(let k=0;k<4;k++){const base=g+66+k*30,r=56-k*11;m.tube([0,base,0],[0,base+62,0],r,0,8,shade(body,1-k*.06),shade(body,.7),k*.4)}return}
 m.beam([0,g+90,0],[-30,g+126,6],7,7,C.bark);m.beam([0,g+96,0],[28,g+130,-8],6,6,C.bark);
 for(const [c,r,k,s] of [[[0,g+160,0],[52,44,50],1,3],[[-27,g+132,10],[30,28,30],.9,5],[[26,g+136,-12],[30,28,30],1.08,7],[[4,g+190,10],[34,30,32],1.15,9]])m.blob(c,r,shade(body,k),{seg:8,rings:6,jitter:.12,seed:s});
}
function rock(m,body,v){const big=v==='boulder';m.blob([0,-6,0],big?[40,36,36]:[40,30,36],body,{seg:big?9:8,rings:6,jitter:.22,seed:big?11:4});if(!big)m.blob([22,-26,16],[18,14,16],shade(body,.9),{seg:6,rings:4,jitter:.2,seed:13})}
function bush(m,body){for(const [c,r,k,s] of [[[0,-14,0],[36,26,34],1,2],[[-22,-22,10],[24,20,22],.9,4],[[24,-20,-8],[26,22,24],1.08,6],[[4,4,4],[24,20,22],1.12,8]])m.blob(c,r,shade(body,k),{seg:8,rings:5,jitter:.16,seed:s})}
function cactus(m,body){const g=-45;m.tube([0,g,0],[0,g+78,0],12,10,8,body);m.blob([0,g+78,0],[10,7,10],body,{seg:8,rings:4});
 for(const [s,h0,h1,len] of [[-1,30,62,22],[1,22,50,20]]){m.tube([0,g+h0,0],[s*len,g+h0,0],6,6,6,body);m.tube([s*len,g+h0-3,0],[s*len,g+h1,0],6,5,6,body)}
 m.blob([2,g+85,0],[4,3,4],[.94,.42,.58,1],{seg:6,rings:3})}
function log(m,body){m.tube([-42,-14,0],[42,-14,0],30,30,10,body,C.woodLight);m.beam([-10,10,0],[-2,26,0],5,5,body)}
function road(m,body){m.box([0,-.3,0],[460,4.4,360],body);for(let z=-160;z<=160;z+=60)m.box([0,2.1,z],[8,.4,34],C.white);for(const s of [-1,1])m.box([s*214,2.1,0],[4,.4,360],C.white)}
function table(m,body){m.box([0,36,0],[90,6,84],body);for(const sx of [-1,1])for(const sz of [-1,1])m.box([sx*38,-6,sz*34],[6,78,6],shade(body,.8));for(const s of [-1,1])m.box([0,28,s*34],[80,6,3],shade(body,.85))}
function bench(m,body){for(const z of [-24,-8,8])m.box([0,-6,z],[90,4,13],body);for(const yv of [14,28])m.box([0,yv,26],[90,10,3],body);
 for(const s of [-1,1]){m.box([s*38,-26,0],[5,36,60],C.dark);m.beam([s*38,-10,24],[s*38,40,30],4,4,C.dark);m.box([s*38,4,-6],[5,3,46],C.dark)}}
function crate(m,body){m.box([0,0,0],[84,84,80],body);const f=shade(body,.72);for(const s of [-1,1])for(const t of [-1,1]){m.box([s*41.5,0,t*39],[3,86,4],f);m.box([0,s*41.5,t*39],[86,3,4],f);m.box([s*41.5,t*41.5,0],[3,3,82],f)}
 for(const s of [-1,1])m.beam([-38,-38,s*40.6],[38,38,s*40.6],6,1.5,f,[0,0,1])}
function container(m,body){m.box([0,0,0],[86,86,80],body);for(let x=-36;x<=36;x+=8)for(const s of [-1,1])m.box([x,0,s*40.4],[3,80,1],shade(body,.82));for(const s of [-1,1])for(let z=-32;z<=32;z+=8)m.box([s*43.4,0,z],[1,80,3],shade(body,.82));
 for(const x of [-12,12])m.box([x,0,40.9],[2,80,1],C.steel)}
function trafficCone(m){m.box([0,-41,0],[60,6,60],C.dark);m.tube([0,-38,0],[0,44,0],22,3,10,C.orange);m.tube([0,0,0],[0,14,0],13.4,11.2,10,C.white)}
function barrel(m,body){m.tube([0,-44,0],[0,44,0],38,38,14,body,shade(body,.85));for(const yv of [-30,0,30])m.tube([0,yv-2,0],[0,yv+2,0],39,39,14,shade(body,.7))}
function obstacle(m,body){m.prism([[-42,-45],[42,-45],[30,-28],[14,-20],[10,40],[-10,40],[-14,-20],[-30,-28]],[2,1,0],-45,45,body);m.box([0,10,42.6],[60,8,1],C.yellow)}

const BUILDERS={car,truck,tank,bike,airplane,helicopter,house,hangar,tower,wall,fence,lamp,tree,pine:(m,b)=>tree(m,b,'pine'),rock,bush,cactus,log,road,table,bench,box:container};
// Props drawn with a primitive shape keep the primitive for the plain primitive asset and get a model of their own.
const PROP_MODELS={'prop-crate':crate,'prop-barrel':barrel,'prop-cone':(m)=>trafficCone(m),'prop-obstacle':obstacle,'prop-container':container};
// Default box of each shape (the same as catalog-3d dimensions3d), in design units.
export const NATIVE_DESIGN_SIZE={car:[110,82,185],truck:[110,82,185],tank:[110,82,185],bike:[60,75,98],airplane:[760,150,640],helicopter:[300,170,560],
 house:[210,150,165],hangar:[210,150,165],garage:[210,150,165],tower:[65,225,65],lamp:[65,225,65],tree:[120,225,120],pine:[120,225,120],wall:[210,130,28],fence:[210,130,28],
 road:[460,5,360],rock:[90,90,85],bush:[90,90,85],cactus:[90,90,85],log:[90,90,85],table:[90,90,85],bench:[90,90,85],box:[90,90,85]};
export const NATIVE_SHAPES=Object.freeze(Object.keys(BUILDERS));
export const hasNativeModel=(shape,assetId)=>!!(PROP_MODELS[assetId]||BUILDERS[shape]);

/**
 * The native model of a shape, as vertex data in the unit cube: positions+normals interleaved (6 floats)
 * and RGBA colours (4 floats). null when the shape keeps its primitive (cube, sphere, ground…).
 * @param {string} shape @param {string} assetId @param {number[]} body RGBA of the object's colour
 */
export function buildNativeModel(shape,assetId,body=[.8,.8,.8,1]){
 const prop=PROP_MODELS[assetId],builder=prop||BUILDERS[shape];if(!builder)return null;
 const v=variantOf(assetId),m=new Mesh();builder(m,body.length===3?[...body,1]:body,shape==='house'&&v==='garage'?'garage':v==='boulder'?'boulder':v);
 const size=prop?[90,90,85]:NATIVE_DESIGN_SIZE[shape==='house'&&v==='garage'?'garage':shape];return pack(m,size);
}
export function packRotor(blades=2,phase=0){return pack(rotorMesh(blades,phase),NATIVE_DESIGN_SIZE.helicopter)}
function pack(m,size){
 const count=m.p.length,vertices=new Float32Array(count*6),colors=new Float32Array(count*4);
 // Positions are divided by the design size; normals take the inverse-transpose of that (× size), so that the
 // renderer, which divides normals by the object scale, gives back the design normal at the default size.
 for(let k=0;k<count;k++){const p=m.p[k],c=m.c[k],n=norm([m.n[k][0]*size[0],m.n[k][1]*size[1],m.n[k][2]*size[2]]);vertices.set([p[0]/size[0],p[1]/size[1],p[2]/size[2],n[0],n[1],n[2]],k*6);colors.set([c[0],c[1],c[2],c[3]??1],k*4)}
 return {vertices,colors,count,triangles:count/3};
}
