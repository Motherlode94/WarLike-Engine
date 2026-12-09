// WarLike Originals · Kit 2 vehicles rebuilt with the vehicle kit, in place: same identifier, same file path,
// same orientation (+Z forward), same origin (on the ground, where the old model had it) and the same footprint
// (length and width of the old model, to the centimetre). What changes is the model itself: independent parts on
// their own pivots, clips, sockets, camouflage paint. The old procedural recipe stays in assets/procedural/warlike/.
import {Vehicle,writeVehicleGlb,posedBounds,V} from './kit.mjs';
import {recipeFromTrace} from './procedural-bridge.mjs';
import {ARMOR} from './armor.mjs';
import {LAND} from './land.mjs';
import {AIRCRAFT,SHIPS} from './airnaval.mjs';
import {ARTILLERY} from './drones.mjs';
import {CIVIL_CARS,CAR_MATERIALS} from './cars.mjs';
import {MOTORCYCLES,MOTO_MATERIALS} from './motorcycles.mjs';
import {LOGISTICS,LOGISTICS_MATERIALS} from './logistics.mjs';
import {CONSTRUCTION,CONSTRUCTION_MATERIALS} from './construction.mjs';
import {AGRICULTURE,AGRICULTURE_MATERIALS} from './agriculture.mjs';
import {EMERGENCY,EMERGENCY_MATERIALS} from './emergency.mjs';
import {KIT2_CIVIL,KIT2_CIVIL_MATERIALS} from './kit2-civil.mjs';
import {KIT2_WORLD,WORLD_MATERIALS} from './kit2-world.mjs';
const of=(list,id)=>{const s=list.find(x=>x.id===id);if(!s)throw Error('Recette absente : '+id);return s};
const car=(a,b='#1c1c1e',c='#2a2c2e')=>({Paint1:{color:a,roughness:.35,metallic:.3},Paint2:{color:b,roughness:.45},Paint3:{color:c,roughness:.8}});
const paint=(a,b=a,c=a)=>({Paint1:{color:a,roughness:.8},Paint2:{color:b,roughness:.8},Paint3:{color:c,roughness:.8}});
// Kit 2 id → the recipe it is rebuilt from, and the paint that keeps the old model's colours.
export const KIT2_UPGRADES={
 'tank':{base:of(ARMOR,'medium-tank'),materials:paint('#5b6337','#424a2a','#6a7242')},
 'apc':{base:of(ARMOR,'apc-wheeled'),materials:paint('#5b6337','#424a2a','#6a7242')},
 'armored-car':{base:of(ARMOR,'recon-armor'),materials:paint('#5b6337','#424a2a','#6a7242')},
 'scout-jeep':{base:of(LAND,'military-jeep'),materials:paint('#5b6337','#424a2a','#6a7242'),noAerials:true},
 'patrol-4x4':{base:of(LAND,'light-tactical-vehicle'),materials:paint('#a39468','#8c7d56','#c2a878'),noAerials:true},
 'military-truck':{base:of(LAND,'transport-truck'),materials:paint('#5b6337','#424a2a','#6a7242'),noAerials:true},
 'fuel-tanker':{base:of(LAND,'tanker-truck'),materials:paint('#5b6337','#424a2a','#6a7242'),noAerials:true},
 'motorbike':{base:of(LAND,'military-motorbike'),materials:paint('#6f7780','#c23b2a','#4c535b')},
 'quad-bike':{base:of(LAND,'military-quad'),materials:paint('#5e6b3c','#5b6337','#c23b2a')},
 'ambulance':{base:of(LAND,'military-ambulance'),materials:{...paint('#e8e6df'),Insignia:{color:'#e8e6df',roughness:.7}},noAerials:true},
 // Second wave: artillery, aircraft, boats, and the civil cars of lot VEH.01 and the scooter of lot VEH.03.
 'artillery-gun':{base:of(ARTILLERY,'towed-howitzer'),materials:paint('#5b6337','#424a2a','#6a7242')},
 'rocket-launcher':{base:of(ARTILLERY,'rocket-launcher-truck'),materials:paint('#5b6337','#424a2a','#6a7242'),noAerials:true},
 'helicopter':{base:of(AIRCRAFT,'transport-helicopter'),materials:paint('#5b6337','#424a2a','#6a7242')},
 'attack-helicopter':{base:of(AIRCRAFT,'attack-helicopter'),materials:paint('#4c535b','#3a4046','#5e666f')},
 'fighter-jet':{base:of(AIRCRAFT,'fighter-jet'),materials:paint('#6f7780','#5a626b','#868e97')},
 'patrol-boat':{base:of(SHIPS,'patrol-boat'),materials:paint('#6f7780','#5a626b','#868e97')},
 'speedboat':{base:of(SHIPS,'assault-rib'),materials:paint('#e8e6df','#c2462a','#2a2c2e')},
 'compact-car':{base:of(CIVIL_CARS,'city-car'),more:CAR_MATERIALS,materials:car('#1f4f8f')},
 'suv':{base:of(CIVIL_CARS,'family-suv'),more:CAR_MATERIALS,materials:car('#2f6b4f')},
 'sports-car':{base:of(CIVIL_CARS,'coupe'),more:CAR_MATERIALS,materials:car('#c2261e')},
 'rusty-pickup':{base:of(CIVIL_CARS,'pickup-single'),more:CAR_MATERIALS,materials:{...car('#8a4b2a','#6b3a22','#4f3222'),Rim:{color:'#6b5a4a',metallic:.4,roughness:.8}}},
 'taxi':{base:of(CIVIL_CARS,'compact-sedan'),more:CAR_MATERIALS,materials:car('#e0b020','#1c1c1e'),extra:(v,y)=>{v.box('Hull','Insignia',[0,y+.07,-.2],[.5,.13,.2],{bevel:.3});v.box('Hull','Paint2',[0,y+.012,-.2],[.56,.03,.26],{bevel:.3})}},
 'police-car':{base:of(CIVIL_CARS,'family-sedan'),more:CAR_MATERIALS,materials:car('#1c1c1e','#e8e6df'),extra:(v,y,x)=>{v.box('Hull','DarkMetal',[0,y+.03,-.2],[1.1,.05,.24],{bevel:.3});v.box('Hull','TailLight',[.32,y+.08,-.2],[.42,.08,.18],{bevel:.35});v.box('Hull','Glass',[-.32,y+.08,-.2],[.42,.08,.18],{bevel:.35});for(const k of [-1,1])v.box('Hull','Paint2',[k*(x+.012),.6,-.35],[.016,.36,1.7],{bevel:.1})}},
 'scooter':{base:of(MOTORCYCLES,'scooter'),more:MOTO_MATERIALS,materials:{}},
 // Third wave: the van, the box truck and the forklift of lot VEH.04.
 'delivery-van':{base:of(LOGISTICS,'delivery-van'),more:LOGISTICS_MATERIALS,materials:{}},
 'box-truck':{base:of(LOGISTICS,'box-truck'),more:LOGISTICS_MATERIALS,materials:{}},
 'forklift':{base:of(LOGISTICS,'forklift'),more:LOGISTICS_MATERIALS,materials:{}},
 // Fourth wave: the excavator and the mixer truck of lot VEH.05.
 'excavator':{base:of(CONSTRUCTION,'excavator'),more:CONSTRUCTION_MATERIALS,materials:{}},
 'cement-mixer':{base:of(CONSTRUCTION,'cement-mixer'),more:CONSTRUCTION_MATERIALS,materials:{}},
 // Fifth wave: the tractor of lot VEH.06.
 'farm-tractor':{base:of(AGRICULTURE,'farm-tractor'),more:AGRICULTURE_MATERIALS,materials:{}},
 // Sixth wave: the fire engine of lot VEH.07.
 'fire-truck':{base:of(EMERGENCY,'fire-engine'),more:EMERGENCY_MATERIALS,materials:{}},
 // Seventh wave: the five civil vehicles drawn for the Kit 2 itself (kit2-civil.mjs).
 'city-bus':{base:of(KIT2_CIVIL,'city-bus'),more:KIT2_CIVIL_MATERIALS,materials:{}},
 'garbage-truck':{base:of(KIT2_CIVIL,'garbage-truck'),more:KIT2_CIVIL_MATERIALS,materials:{}},
 'bicycle':{base:of(KIT2_CIVIL,'bicycle'),more:KIT2_CIVIL_MATERIALS,materials:{}},
 'rowboat':{base:of(KIT2_CIVIL,'rowboat'),more:KIT2_CIVIL_MATERIALS,materials:{}},
 'survival-raft':{base:of(KIT2_CIVIL,'survival-raft'),more:KIT2_CIVIL_MATERIALS,materials:{}},
};
// The elements that are not vehicles, and the last two vehicles: each recipe is written to the size of the model it replaces.
for(const w of KIT2_WORLD)KIT2_UPGRADES[w.id]={base:w,more:WORLD_MATERIALS,materials:{}};
/**
 * Builds the replacement of one Kit 2 vehicle and fits it into the old model's bounds: `bounds` is {min, size} of
 * the old model in metres. Length and width match exactly; height follows the length scale so wheels stay round.
 */
// Tracer for the procedural bridge: records the primitives of the master build in their own units, before the fit.
// Wrappers (prism, frustum) record one part and hide the calls they make; a wheel is not a part of its own, so its
// tube and box calls are recorded as they come. Loose triangles are recorded too, so the bridge can report them.
function tap(v,trace){let depth=0;const at=(kind,rec)=>{const f=v[kind].bind(v);v[kind]=(...a)=>{if(!depth)trace.push({kind,node:a[0],...rec(...a)});depth++;try{return f(...a)}finally{depth--}}};
 at('box',(node,material,center,size,o={})=>({material:v.mat(material,center),center,size,rotate:o.rotate||null,bevel:v.lod===2?0:(o.bevel??.12)}));
 at('tube',(node,material,a,b,r0,r1=r0,o={})=>({material:v.mat(material,[(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2]),a,b,r0,r1,sides:v.n(o.sides??10),caps:[o.capStart??true,o.capEnd??true]}));
 at('ball',(node,material,center,radii,o={})=>({material:v.mat(material,center),center,radii,rotate:o.rotate||null,segments:v.n(o.segments??10),rings:Math.max(3,v.n(o.rings??6)-2)}));
 // A quad is one part of a recipe, where the kit paints it patch by patch: it takes the material of most of its patches.
 at('quad',(node,material,a,b,c,d,inside,{nu=1,nv=1}={})=>{const L=(p,q,t)=>p.map((k,i)=>k+(q[i]-k)*t),P=(u,w)=>L(L(a,b,u),L(d,c,u),w),count=new Map();
  for(let i=0;i<nu;i++)for(let j=0;j<nv;j++){const m=v.mat(material,P((i+.5)/nu,(j+.5)/nv));count.set(m,(count.get(m)||0)+1)}
  return {material:[...count.entries()].sort((x,y)=>y[1]-x[1])[0][0],points:[a,b,c,d],inside}});
 at('prism',(node,material,profile,x0,x1,o={})=>({material:v.mat(material,[(x0+x1)/2,0,0]),profile,x0,x1,capMaterial:v.mat(o.capMaterial||material,[(x0+x1)/2,0,0])}));
 at('frustum',(node,material,outline,y0,y1,o={})=>({material:v.mat(material,[0,(y0+y1)/2,0]),outline,y0,y1,top:o.top??.8,shift:o.shift||[0,0],roof:v.mat(o.roof||material,[0,y1,0])}));
 // Some models reach the mesh straight through: those calls are recorded too, or whole bodies would be missing.
 const mtube=v.m.tube.bind(v.m);
 v.m.tube=(garment,material,from,to,r0,r1,w,o={})=>{if(!depth)trace.push({kind:'tube',node:garment,material,a:from,b:to,r0,r1,sides:o.sides??8,caps:[o.capStart??true,o.capEnd??true]});
  depth++;try{return mtube(garment,material,from,to,r0,r1,w,o)}finally{depth--}};
 const mloft=v.m.loft.bind(v.m);
 v.m.loft=(rings,o={})=>{if(!depth&&o.pick&&rings.length>1){const N=rings[0].length,mats=[];
   for(let i=0;i<rings.length-1;i++){const row=[];for(let j=0;j<N;j++){const k=(j+1)%N;
     const c=[0,1,2].map(a=>(rings[i][j].p[a]+rings[i][k].p[a]+rings[i+1][k].p[a]+rings[i+1][j].p[a])/4);
     row.push(o.pick(i,j,c))}mats.push(row)}
   trace.push({kind:'rings',node:mats[0][0][0],mats:mats.map(r=>r.map(m=>m[1])),rings:rings.map(r=>r.map(q=>q.p)),caps:[o.capStart??false,o.capEnd??false]})}
  depth++;try{return mloft(rings,o)}finally{depth--}};
 const mid=pts=>[0,1,2].map(i=>pts.reduce((s,p)=>s+p[i],0)/pts.length);
 const tri=v.m.tri.bind(v.m);v.m.tri=(garment,material,a,b,c,...rest)=>{if(!depth)trace.push({kind:'tri',node:garment,material:v.mat(material,mid([a,b,c])),points:[a,b,c]});return tri(garment,material,a,b,c,...rest)};
 const hull=v.m.hull.bind(v.m);v.m.hull=(garment,material,faces,...rest)=>{if(!depth)trace.push({kind:'hull',node:garment,material:v.mat(material,mid(faces.flat())),faces});depth++;try{return hull(garment,material,faces,...rest)}finally{depth--}};
}
export function buildKit2Vehicle(id,name,bounds,state=null,trace=null){const up=KIT2_UPGRADES[id];if(!up)return null;
 const own=trace||[];
 const spec={...up.base,id:'kit2-'+id,name,materials:{...(up.more||{}),...(up.base.materials||{}),...up.materials},noAerials:!!up.noAerials,dim:bounds.size};
 // Bounds of the model as it rests: parts on a node with a rest rotation (trails, barrels) are measured where they really are.
 const qrot=(q,p)=>{const [x,y,z,w]=q,u=[x,y,z],c=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],t=c(u,p).map(k=>2*k),t2=c(u,t);return p.map((k,i)=>k+w*t[i]+t2[i])};
 const make=options=>{const v=new Vehicle(spec,{detail:1,...options});if(!options.damaged&&!options.light)tap(v,own);const clips=spec.build(v)||[];
  // Roof equipment (taxi sign, light bar): placed on the highest point of the roof, behind the windscreen.
  if(up.extra){let top=0,side=0;for(const g of v.m.groups.values())for(const p of g.positions){if(Math.abs(p[0])<.25&&Math.abs(p[2]+.2)<.3)top=Math.max(top,p[1]);if(Math.abs(p[2]+.3)<.3&&p[1]>.45&&p[1]<.75)side=Math.max(side,p[0])}up.extra(v,top,side)}return {v,clips}};
 // The fit is measured on the intact model and applied as it is to its damaged states: a state that lost parts keeps the place and the scale of its master.
 const master=make({}),fits=[];let sx=1,s=1,sy=1;
 const apply=(v,f)=>{const fit=p=>[+((p[0]-f.cx)*f.kx+f.ox).toFixed(5),+((p[1]-f.lo[1])*f.ky+bounds.min[1]).toFixed(5),+((p[2]-f.lo[2])*f.ks+bounds.min[2]).toFixed(5)];for(const g of v.m.groups.values()){g.positions=g.positions.map(fit);g.normals=g.normals.map(n=>V.norm([n[0]/f.kx,n[1]/f.ky,n[2]/f.ks]))}for(const n of v.nodes.values())n.pivot=fit(n.pivot)};
 // Fitted in a few passes: a rest rotation and a non-uniform scale do not commute, so the first fit is refined.
 // Props and buildings (fitHeight) also keep the height of the old model; vehicles let it follow the length so wheels stay round.
 {const v=master.v,posed=(name,p)=>{for(let n=v.nodes.get(name);n;n=n.parent?v.nodes.get(n.parent):null)if(n.rest)p=qrot(n.rest,p.map((k,i)=>k-n.pivot[i])).map((k,i)=>k+n.pivot[i]);return p};
  for(let pass=0;pass<4;pass++){const lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];for(const g of v.m.groups.values())if(g.indices.length)for(const q of g.positions){const p=posed(g.garment,q);for(let a=0;a<3;a++){lo[a]=Math.min(lo[a],p[a]);hi[a]=Math.max(hi[a],p[a])}}
   const ks=bounds.size[2]/(hi[2]-lo[2]),kx=bounds.size[0]/(hi[0]-lo[0]),ky=spec.fitHeight?bounds.size[1]/(hi[1]-lo[1]):ks,f={lo,ks,kx,ky,cx:(lo[0]+hi[0])/2,ox:bounds.min[0]+bounds.size[0]/2};sx*=kx;s*=ks;sy*=ky;fits.push(f);apply(v,f)}}
 let v=master.v,clips=master.clips;
 // The damaged-light state must keep every recolourable paint of its master: if a torn-off part carried the only patch of one, the next attempt is taken (as in buildVehicle).
 if(state){const paints=x=>[...new Set([...x.v.m.groups.values()].filter(g=>g.indices.length&&/^Paint[123]$/.test(g.material)).map(g=>g.material))].sort().join();let made;
  if(state==='damaged')made=make({damaged:true});else for(let attempt=1;attempt<=6;attempt++){made=make({light:attempt});if(paints(made)===paints(master))break;if(attempt===6)throw Error(id+' : la variante damaged-light perd un matériau recolorable')}
  for(const f of fits)apply(made.v,f);v=made.v;clips=state==='damaged'?[]:made.clips}
 const scaled=clips.map(c=>({...c,tracks:c.tracks.map(t=>t.translation?{...t,translation:t.translation.map(([time,o])=>[time,[o[0]*sx,o[1]*sy,o[2]*s]])}:t)}));
 const nodes=[...v.nodes.values()],meshNodes=new Set([...v.m.groups.values()].filter(g=>g.indices.length).map(g=>g.garment));
 const info={schema:'warlike.vehicle.v1',id:'warlike-kit2-'+id,name,...(state?{state,variantOf:'warlike-kit2-'+id}:{}),rebuiltFrom:up.base.id,replaces:'assets/procedural/warlike/'+id+'.json',fictional:true,units:'metres',facing:'+Z',
  parts:nodes.filter(n=>meshNodes.has(n.name)).map(n=>n.name),sockets:nodes.filter(n=>n.name.startsWith('Socket_')).map(n=>n.name),clips:scaled.map(c=>c.name),scale:[+sx.toFixed(4),+s.toFixed(4),+s.toFixed(4)],license:'CC0-1.0',author:'WarLike Originals'};
 // A static regeneration of the model is carried with it, so it opens again in the procedural editor.
 let proc=null;
 if(!state)try{const {recipe}=recipeFromTrace({trace:own,fits,nodes:[...master.v.nodes.values()],matInfo:master.v.matInfo,bounds,name,category:up.base.category||'Props',size:posedBounds(v).size});
  proc={schema:'warlike.procedural.v1',kind:'regeneration-statique',of:info.id,
   note:"Régénération statique de la géométrie au repos. Le modèle livré garde ses nœuds, ses animations, ses sockets et ses états ; la recette, elle, n'en produit aucun.",
   recipe,values:{}}}catch{proc=null}
 return {...writeVehicleGlb({name,vehicle:v,clips:scaled,extras:{warlikeVehicle:info,...(proc?{warlikeProcedural:proc}:{})}}),info,recipe:proc&&proc.recipe,...(trace?{fits,nodes:[...master.v.nodes.values()],matInfo:master.v.matInfo,spec}:{})}}
