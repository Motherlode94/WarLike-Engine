// WAR VEHICLES COLLECTION · lot VEH.06 — Agricole (15). Original, fictional farm machines, implements and trailers:
// no brand, no real model.
// Convention: metres, +Y up, +Z forward, origin on the ground at the centre of the machine.
// A tractor carries Socket_Drawbar and Socket_ThreePoint (on its Linkage node, which lifts); an implement or a
// trailer carries Socket_Hitch: the engine couples them, no clip moves Hull.
// Materials: Paint1 (machine), Paint2 (rims, accents), Paint3 (frames), Insignia (plates).
import {PI,spin,swing,slide} from './kit.mjs';
import {SIDES} from './armor.mjs';
import {P,metal,setup,T,G} from './logistics.mjs';
import {tyre,booth,beam,ram,furniture,rubberTracks,bed,roll,loop,once} from './construction.mjs';
export const AGRICULTURE_MATERIALS={Rim:{color:'#b9bcc0',metallic:.8,roughness:.35},Interior:{color:'#2a2a2c',roughness:.9},Steel:{color:'#8d9298',metallic:.9,roughness:.35},Alu:{color:'#c3c7cb',metallic:.8,roughness:.4},Deck:{color:'#6b4a2a',roughness:.85},Hazard:{color:'#e0b020',roughness:.6},Chrome:{color:'#d4d7da',metallic:.95,roughness:.15},Straw:{color:'#c9a84a',roughness:.95}};
const lerp=(a,b,t)=>a+(b-a)*t,deg=r=>r*180/PI;
/**
 * Box of the machine at the end of a clip (folded booms, folded wings): the bounds are measured with every node
 * turned and moved as the last key of the clip leaves it. Stored on the spec for the catalogue (colliderStates).
 */
function stateCollider(v,name,clip){if(v.lod||v.damaged||v.light)return;const qrot=(q,p)=>{const [x,y,z,w]=q,u=[x,y,z],c=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],t=c(u,p).map(k=>2*k),t2=c(u,t);return p.map((k,i)=>k+w*t[i]+t2[i])};
 const end=new Map();for(const t of clip.tracks){const e=end.get(t.node)||{};if(t.rotation)e.q=t.rotation.at(-1)[1];if(t.translation)e.t=t.translation.at(-1)[1];end.set(t.node,e)}
 const place=(node,p)=>{for(let n=v.nodes.get(node);n;n=n.parent?v.nodes.get(n.parent):null){const e=end.get(n.name);if(e?.q)p=qrot(e.q,p.map((k,i)=>k-n.pivot[i])).map((k,i)=>k+n.pivot[i]);if(e?.t)p=p.map((k,i)=>k+e.t[i])}return p};
 const lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];for(const g of v.m.groups.values())if(g.indices.length)for(const q of g.positions){const p=place(g.garment,q);for(let a=0;a<3;a++){lo[a]=Math.min(lo[a],p[a]);hi[a]=Math.max(hi[a],p[a])}}
 (v.spec.colliderStates??={})[name]={clip:clip.name,at:'end',shape:'box',size:hi.map((h,i)=>+(h-lo[i]).toFixed(2)),center:[+((lo[0]+hi[0])/2).toFixed(2),+((hi[1]-lo[1])/2).toFixed(2),+((lo[2]+hi[2])/2).toFixed(2)]}}
const steerClip=(lock=30,extra=[])=>({name:'Steer',duration:3,loop:true,tracks:[...['Steer_L','Steer_R'].map(n=>swing(n,'y',[[0,0],[.25,lock],[.5,0],[.75,-lock],[1,0]])),...extra]});
/** A drawbar with its eye, and the hitch socket of an implement or a trailer. */
function drawbar(v,{z0,z1,y=.55,w=.5}){for(const k of [-1,1])beam(v,'Hull',metal(v,'DarkMetal'),[k*w,y+.05,z0],[0,y,z1],.08,.1,{x:k*w/2});T(v,'Hull',metal(v,'Steel'),[0,y-.04,z1+.06],[0,y+.04,z1+.06],.07,8);v.mid(()=>{T(v,'Hull',metal(v,'Steel'),[.2,y,z0+.3],[.2,.04,z0+.3],.03,6);v.box('Hull',metal(v,'Steel'),[.2,.03,z0+.3],[.16,.04,.16],{plain:true})});v.socket('Socket_Hitch','Hull',[0,y,z1+.06])}
/** Two wheels (or a tandem) of a trailer or an implement. */
function axle(v,names,{W,z,r,w=.36,i=1,rim='Paint2',lugs=false}){T(v,'Hull',metal(v,'DarkMetal'),[-W/2+w,r,z],[W/2-w,r,z],.05,6);for(const [s,k] of SIDES)names.push(tyre(v,'Wheel_'+s+i,'Hull',[k*(W/2-w/2),r,z],r,w,{rim,lugs}))}
function lamps(v,{W,y,z}){v.mid(()=>{for(const k of [-1,1])v.box('Hull','TailLight',[k*(W/2-.2),y,z],[.24,.1,.04],{bevel:.3});v.box('Hull','Insignia',[0,y,z-.012],[.4,.11,.012],{plain:true})})}
// ---------------------------------------------------------------- Tractors
function tractor(v,o){setup(v);const {rr,rf,wb,W}=o,body=P(v,1),za=wb/2+.2,zr=-wb/2+.2,names=[],hy=rr+.55,hz=za+.35,cz=zr+.25,ww=o.ww??rr*.62;
 // Bonnet from its side profile, chassis, cab or roll bar.
 v.prism('Hull',body,[[cz+.55,hy-.5],[hz,hy-.5],[hz+.06,hy-.1],[hz-.1,hy+.38],[cz+.55,hy+.5]],-.36*o.k,.36*o.k,{nx:1,cell:9});v.box('Hull',metal(v,'DarkMetal'),[0,rr*.95,(hz+zr)/2-.1],[.5,.5,hz-zr],{bevel:.15});
 v.mid(()=>{v.box('Hull','DarkMetal',[0,hy,hz+.04],[.56*o.k,.6,.03],{plain:true});for(let i=0;i<5;i++)v.box('Hull',metal(v,'Steel'),[0,hy-.22+i*.11,hz+.058],[.5*o.k,.02,.012],{plain:true});for(const k of [-1,1])for(let i=0;i<3;i++)v.box('Hull','DarkMetal',[k*.365*o.k,hy-.1+i*.13,(cz+hz)/2+.4],[.012,.05,(hz-cz)*.4],{plain:true})});
 const top=o.rops?booth(v,'Hull',[0,rr+.5+.75,cz],[1.2*o.k,1.5,1.2],{rops:true}):booth(v,'Hull',[0,rr+.5+.85*o.k,cz],[1.45*o.k,1.7*o.k,1.5*o.k]);
 furniture(v,'Hull',{stack:[.3*o.k,hy+.45,cz+.9],beacon:[0,top,cz-.2],lamps:[[.24*o.k,hy+.2,hz+.05],[-.24*o.k,hy+.2,hz+.05]],plate:[0,rr+.3,zr-rr*.6]});
 v.node('SteeringWheel','Hull',[0,rr+1.05,cz+.42]);v.tube('SteeringWheel','Interior',[0,rr+1.05,cz+.42],[0,rr+1.07,cz+.44],.17,.17,{sides:10});
 // Wheels: small steering fronts, tall rears (twin when asked), mudguards over the rears.
 for(const [s,k] of SIDES){const pf=[k*(W/2-ww*.45),rf,za];v.node('Steer_'+s,'Hull',pf);names.push(tyre(v,'Wheel_'+s+'1','Steer_'+s,pf,rf,ww*.72,{rim:'Paint2'}));const xr=k*(W/2-ww/2);names.push(tyre(v,'Wheel_'+s+'2','Hull',[xr,rr,zr],rr,ww,{rim:'Paint2'}));
  if(o.dual)names.push(tyre(v,'Wheel_'+s+'3','Hull',[xr+k*ww*1.1,rr,zr],rr,ww,{rim:'Paint2'}));v.box('Hull',body,[xr,rr*2+.1,zr],[ww+.14,.06,rr*1.5],{bevel:.25});v.mid(()=>{v.box('Hull',body,[xr,rr*1.75,zr+rr*.85],[ww+.14,.06,rr*.7],{plain:true,rotate:[38,0,0]});for(let i=0;i<2;i++)v.box('Hull',metal(v,'Steel'),[k*.55*o.k,rr*.7+i*.3,cz+.75],[.3,.03,.22],{plain:true})})}
 T(v,'Hull',metal(v,'DarkMetal'),[-W/2+ww,rf,za],[W/2-ww,rf,za],.06,6);if(o.weights)v.mid(()=>{for(let i=0;i<6;i++)v.box('Hull',P(v,3),[lerp(-.3,.3,i/5),rf+.25,hz+.22],[.1,.4,.26],{bevel:.25})});
 // Three-point linkage on its own node (it lifts the implement), drawbar, PTO.
 const lz=zr-rr*.55;v.node('Linkage','Hull',[0,rr*.95,lz+.2]);if(!v.lost('linkage',.3)){for(const k of [-1,1]){beam(v,'Linkage',metal(v,'DarkMetal'),[k*.42,rr*.95,lz+.2],[k*.42,rr*.55,lz-.7],.06,.08,{x:k*.42});v.mid(()=>T(v,'Linkage',metal(v,'Steel'),[k*.42,rr*1.5,lz+.1],[k*.42,rr*.7,lz-.4],.02,5))}beam(v,'Linkage',metal(v,'DarkMetal'),[0,rr*1.35,lz+.2],[0,rr*1.2,lz-.6],.05,.06)}
 v.mid(()=>{v.box('Hull',metal(v,'DarkMetal'),[0,rr*.5,lz-.15],[.12,.06,.7],{plain:true});T(v,'Hull',metal(v,'Steel'),[0,rr*.8,lz+.2],[0,rr*.8,lz-.1],.04,8)});
 v.socket('Socket_ThreePoint','Linkage',[0,rr*.55,lz-.7]);v.socket('Socket_Drawbar','Hull',[0,rr*.5,lz-.5]);v.socket('Socket_PTO','Hull',[0,rr*.8,lz-.1]);v.socket('Socket_Driver','Hull',[0,rr+.75,cz-.15]);v.socket('Socket_Camera_Cockpit','Hull',[0,rr+1.5,cz]);v.socket('Socket_Tow','Hull',[0,rr*.5,lz-.5]);
 return [...roll(names,1.6),steerClip(32,[swing('SteeringWheel','z',[[0,0],[.25,-90],[.5,0],[.75,90],[1,0]])]),once('LinkageRaise',1.2,[swing('Linkage','x',[[0,0],[1,28]])])]}
function articulatedTractor(v){setup(v);const body=P(v,1),names=[],r=.95,ww=.5,W=3.6;
 v.node('FrontFrame','Hull',[0,1.3,0]);v.prism('FrontFrame',body,[[.3,1.2],[3.4,1.2],[3.46,1.7],[3.3,2.3],[.3,2.45]],-.6,.6,{nx:1,cell:9});v.mid(()=>{v.box('FrontFrame','DarkMetal',[0,1.8,3.44],[.9,.8,.03],{plain:true});for(let i=0;i<6;i++)v.box('FrontFrame',metal(v,'Steel'),[0,1.5+i*.12,3.46],[.8,.02,.012],{plain:true})});
 v.box('Hull',body,[0,1.75,-1.9],[1.5,1.0,2.6],{bevel:.12});v.box('Hull',metal(v,'DarkMetal'),[0,1.1,-.2],[.8,.5,6.4],{bevel:.15});const top=booth(v,'Hull',[0,2.3+.9,-.9],[1.7,1.8,1.7]);
 furniture(v,'Hull',{beacon:[0,top,-1.1],plate:[0,1.2,-3.22]});furniture(v,'FrontFrame',{stack:[.45,2.4,1.2],lamps:[[.4,2.05,3.46],[-.4,2.05,3.46]]});
 for(const [s,k] of SIDES)for(const [i,z,parent] of [[1,2.0,'FrontFrame'],[2,-2.0,'Hull']]){for(const d of [0,1])names.push(tyre(v,'Wheel_'+s+i+(d?'b':''),parent,[k*(W/2-ww/2-d*ww*1.08),r,z],r,ww,{rim:'Paint2'}));v.box(parent,body,[k*(W/2-ww*1.04),r*2+.1,z],[ww*2.2,.06,r*1.6],{bevel:.25})}
 v.node('Linkage','Hull',[0,1.0,-3.1]);if(!v.lost('linkage',.3))for(const k of [-1,1])beam(v,'Linkage',metal(v,'DarkMetal'),[k*.5,1.0,-3.1],[k*.5,.6,-4.0],.08,.1,{x:k*.5});
 v.socket('Socket_ThreePoint','Linkage',[0,.6,-4.0]);v.socket('Socket_Drawbar','Hull',[0,.6,-3.6]);v.socket('Socket_Driver','Hull',[0,2.9,-1.0]);v.socket('Socket_Camera_Cockpit','Hull',[0,3.6,-.9]);v.socket('Socket_Tow','Hull',[0,.6,-3.6]);
 return [...roll(names,2),loop('Steer',4,[swing('FrontFrame','y',[[0,0],[.25,36],[.5,0],[.75,-36],[1,0]])]),once('LinkageRaise',1.2,[swing('Linkage','x',[[0,0],[1,26]])])]}
function trackedTractor(v){setup(v);const body=P(v,1),{tt,names}=rubberTracks(v,{L:3.6,W:2.5,tw:.55,h:1.0}),y=tt;
 v.prism('Hull',body,[[-.2,y-.3],[2.3,y-.3],[2.36,y+.15],[2.2,y+.7],[-.2,y+.85]],-.5,.5,{nx:1,cell:9});v.box('Hull',metal(v,'DarkMetal'),[0,y-.3,0],[1.2,.5,3.4],{bevel:.15});v.mid(()=>{v.box('Hull','DarkMetal',[0,y+.25,2.34],[.8,.6,.03],{plain:true});for(let i=0;i<5;i++)v.box('Hull',metal(v,'Steel'),[0,y+.02+i*.11,2.36],[.7,.02,.012],{plain:true})});
 const top=booth(v,'Hull',[0,y+.35+.9,-.9],[1.6,1.8,1.7]);furniture(v,'Hull',{stack:[.4,y+.8,.9],beacon:[0,top,-1.0],lamps:[[.36,y+.5,2.36],[-.36,y+.5,2.36]],plate:[0,y,-1.82]});v.mid(()=>{for(let i=0;i<8;i++)v.box('Hull',P(v,3),[lerp(-.42,.42,i/7),y-.05,2.56],[.1,.5,.3],{bevel:.25})});
 v.node('Linkage','Hull',[0,y*.9,-1.8]);if(!v.lost('linkage',.3))for(const k of [-1,1])beam(v,'Linkage',metal(v,'DarkMetal'),[k*.45,y*.9,-1.8],[k*.45,.55,-2.6],.07,.09,{x:k*.45});
 v.socket('Socket_ThreePoint','Linkage',[0,.55,-2.6]);v.socket('Socket_Drawbar','Hull',[0,.55,-2.2]);v.socket('Socket_Driver','Hull',[0,y+.9,-1.0]);v.socket('Socket_Camera_Cockpit','Hull',[0,y+1.7,-.9]);v.socket('Socket_Tow','Hull',[0,.55,-2.2]);
 return [...roll(names,2),once('LinkageRaise',1.2,[swing('Linkage','x',[[0,0],[1,26]])])]}
// ---------------------------------------------------------------- Self-propelled machines
function combine(v){setup(v);const body=P(v,1),names=[],rf=.95,rr=.6,W=3.4;
 v.box('Hull',body,[0,2.3,-1.0],[2.9,2.0,5.4],{bevel:.08});v.box('Hull',P(v,2),[0,3.5,-.6],[2.7,.5,2.8],{bevel:.15});v.box('Hull',metal(v,'DarkMetal'),[0,1.2,-.6],[1.6,.5,5.6],{bevel:.15});
 v.mid(()=>{for(const k of [-1,1]){for(let i=0;i<5;i++)v.box('Hull','DarkMetal',[k*1.456,1.8+i*.2,-2.6],[.012,.08,1.6],{plain:true});v.box('Hull','Insignia',[k*1.456,2.6,-.4],[.012,.5,1.4],{plain:true})}v.box('Hull',metal(v,'DarkMetal'),[0,1.6,-3.9],[2.2,1.0,.6],{bevel:.2,rotate:[20,0,0]})});
 const top=booth(v,'Hull',[0,2.4+.85,2.5],[2.0,1.7,1.6]);furniture(v,'Hull',{stack:[1.0,3.75,-2.6],beacon:[.6,top,2.2],lamps:[[.8,top-.3,3.3],[-.8,top-.3,3.3]],plate:[0,1.5,-3.72]});
 v.mid(()=>{for(const k of [-1])for(let i=0;i<6;i++)T(v,'Hull',metal(v,'Steel'),[k*1.5,.6+i*.34,1.5],[k*1.5,.6+i*.34,2.0],.016,4);for(const z of [1.5,2.0])T(v,'Hull',metal(v,'Steel'),[-1.5,.5,z],[-1.5,2.5,z],.02,5)});
 for(const [s,k] of SIDES){names.push(tyre(v,'Wheel_'+s+'1','Hull',[k*(W/2-.35),rf,1.4],rf,.7,{rim:'Paint2'}));const q=[k*(W/2-.5),rr,-3.0];v.node('Steer_'+s,'Hull',q);names.push(tyre(v,'Wheel_'+s+'2','Steer_'+s,q,rr,.4,{rim:'Paint2'}))}
 // Feeder house and header on a node that lifts; the reel turns on its own node; the unloading auger swings out.
 v.node('Header','Hull',[0,1.9,2.0]);v.node('Reel','Header',[0,1.25,5.0]);if(!v.lost('header',.2)){beam(v,'Header',body,[0,1.9,2.0],[0,.8,4.2],1.3,.7);v.prism('Header',P(v,2),[[4.0,.15],[5.3,.12],[5.34,.3],[4.3,.5],[4.1,1.3],[4.0,1.3]],-3.2,3.2,{nx:1,cell:9});for(const k of [-1,1])v.prism('Header',P(v,2),[[4.0,.15],[5.9,.1],[5.5,.7],[4.6,1.4],[4.0,1.3]],k*3.2-.04,k*3.2+.04,{nx:1,cell:9});v.mid(()=>T(v,'Header',metal(v,'Steel'),[-3.1,.5,4.5],[3.1,.5,4.5],.26,10))}
 if(!v.lost('reel',.3)){T(v,'Reel',metal(v,'DarkMetal'),[-3.1,1.25,5.0],[3.1,1.25,5.0],.05,6);for(let i=0;i<6;i++){const a=i/6*PI*2,py=1.25+Math.sin(a)*.6,pz=5.0+Math.cos(a)*.6;T(v,'Reel',P(v,2),[-3.1,py,pz],[3.1,py,pz],.03,5);v.mid(()=>{for(const x of [-3.05,0,3.05])v.box('Reel',metal(v,'DarkMetal'),[x,(1.25+py)/2,(5.0+pz)/2],[.04,.04,.62],{plain:true,rotate:[-deg(a),0,0]})})}}
 v.node('Auger','Hull',[1.3,3.6,-1.8]);if(!v.lost('auger',.3)){T(v,'Auger',body,[1.3,3.6,-1.8],[1.3,3.9,2.6],.17,10);T(v,'Auger',metal(v,'DarkMetal'),[1.3,3.9,2.6],[1.3,3.6,2.9],.17,8)}
 v.socket('Socket_Driver','Hull',[0,2.9,2.4]);v.socket('Socket_Camera_Cockpit','Hull',[0,3.7,2.5]);v.socket('Socket_Cargo','Hull',[0,3.8,-.6]);v.socket('Socket_Unload','Auger',[1.3,3.5,2.9]);v.socket('Socket_Tow','Hull',[0,1.0,-3.7]);
 return [...roll(names,2.2),steerClip(30),once('HeaderRaise',1.5,[swing('Header','x',[[0,0],[1,-12]])]),{name:'ReelSpin',duration:1.6,loop:true,tracks:spin(['Reel'])},once('AugerSwing',2,[swing('Auger','y',[[0,0],[1,-88]])])]}
function sprayer(v){setup(v);const body=P(v,1),names=[],r=.85,W=2.6;v.box('Hull',metal(v,'DarkMetal'),[0,1.75,0],[1.0,.3,6.0],{bevel:.15});T(v,'Hull',P(v,2),[0,2.5,-.2],[0,2.5,-2.4],.95,14);v.mid(()=>{for(const z of [-.6,-2.0])T(v,'Hull',metal(v,'DarkMetal'),[0,2.5,z-.04],[0,2.5,z+.04],.97,14);T(v,'Hull',metal(v,'DarkMetal'),[0,3.4,-1.3],[0,3.55,-1.3],.25,10)});
 v.box('Hull',body,[0,2.3,2.4],[1.6,.9,1.4],{bevel:.15});const top=booth(v,'Hull',[0,2.0+.85,1.0],[1.6,1.7,1.5]);furniture(v,'Hull',{stack:[.6,2.8,2.6],beacon:[0,top,.8],lamps:[[.5,2.4,3.12],[-.5,2.4,3.12]],plate:[0,1.8,-3.02]});
 for(const [s,k] of SIDES){const pf=[k*(W/2-.14),r,2.2];v.node('Steer_'+s,'Hull',pf);names.push(tyre(v,'Wheel_'+s+'1','Steer_'+s,pf,r,.28,{rim:'Paint2'}),tyre(v,'Wheel_'+s+'2','Hull',[k*(W/2-.14),r,-2.2],r,.28,{rim:'Paint2'}));for(const z of [2.2,-2.2])T(v,z>0?'Steer_'+s:'Hull',metal(v,'DarkMetal'),[k*(W/2-.4),1.7,z],[k*(W/2-.4),r,z],.07,6)}
 // Spray booms: each wing folds forward along the machine.
 v.box('Hull',metal(v,'DarkMetal'),[0,1.5,-3.0],[2.4,.5,.16],{bevel:.2});for(const [s,k] of SIDES){const n='Boom_'+s;v.node(n,'Hull',[k*1.2,1.5,-3.0]);if(v.lost(n,.3))continue;T(v,n,metal(v,'DarkMetal'),[k*1.2,1.7,-3.0],[k*9.0,1.55,-3.0],.04,5);T(v,n,metal(v,'DarkMetal'),[k*1.2,1.3,-3.0],[k*9.0,1.45,-3.0],.04,5);v.mid(()=>{for(let i=0;i<8;i++){const x=k*lerp(1.4,8.8,i/7);T(v,n,metal(v,'Steel'),[x,1.68-i*.018,-3.0],[x+k*.5,1.32+i*.018,-3.0],.016,4);T(v,n,'Hazard',[x,1.3,-3.0],[x,1.16,-3.0],.02,4)}})}
 v.socket('Socket_Driver','Hull',[0,2.5,.9]);v.socket('Socket_Camera_Cockpit','Hull',[0,3.3,1.0]);v.socket('Socket_Tow','Hull',[0,1.6,-3.0]);
 const fold=once('BoomsFold',3,[swing('Boom_L','y',[[0,0],[1,-88]]),swing('Boom_R','y',[[0,0],[1,88]])]);stateCollider(v,'boomsFolded',fold);
 return [...roll(names,2),steerClip(28),fold]}
function utv(v){setup(v);const body=P(v,1),names=[],r=.33,W=1.5;v.box('Hull',metal(v,'DarkMetal'),[0,.5,0],[.9,.2,2.7],{bevel:.15});v.prism('Hull',body,[[.5,.45],[1.5,.45],[1.56,.7],[1.3,.95],[.5,1.05]],-.6,.6,{nx:1,cell:9});
 booth(v,'Hull',[0,.6+.65,-.05],[1.3,1.3,1.2],{rops:true});v.node('SteeringWheel','Hull',[.3,1.2,.42]);v.tube('SteeringWheel','Interior',[.3,1.2,.42],[.3,1.22,.44],.15,.15,{sides:10});
 for(const [s,k] of SIDES){const pf=[k*(W/2-.12),r,1.0];v.node('Steer_'+s,'Hull',pf);names.push(tyre(v,'Wheel_'+s+'1','Steer_'+s,pf,r,.24,{rim:'Paint2'}),tyre(v,'Wheel_'+s+'2','Hull',[k*(W/2-.12),r,-.95],r,.26,{rim:'Paint2'}));for(const z of [1.0,-.95])v.box('Hull',body,[k*(W/2-.12),r*2+.08,z],[.3,.05,r*2.2],{plain:true})}
 v.node('Bed','Hull',[0,.72,-1.5]);if(!v.lost('bed',.2)){v.box('Bed',P(v,2),[0,.74,-1.05],[1.3,.05,1.0],{plain:true});for(const k of [-1,1])v.box('Bed',P(v,2),[k*.65,.95,-1.05],[.04,.4,1.0],{plain:true});for(const z of [-.56,-1.54])v.box('Bed',P(v,2),[0,.95,z],[1.3,.4,.04],{plain:true})}
 furniture(v,'Hull',{lamps:[[.4,.82,1.5],[-.4,.82,1.5]],plate:[0,.62,-1.58]});v.mid(()=>v.box('Hull',P(v,3),[0,.6,1.6],[1.2,.14,.1],{bevel:.25}));
 v.socket('Socket_Driver','Hull',[.3,.9,-.1]);v.socket('Socket_Passenger','Hull',[-.3,.9,-.1]);v.socket('Socket_Camera_Cockpit','Hull',[.3,1.6,-.05]);v.socket('Socket_Cargo','Bed',[0,.78,-1.05]);v.socket('Socket_Drawbar','Hull',[0,.45,-1.6]);v.socket('Socket_Tow','Hull',[0,.45,-1.6]);
 return [...roll(names,1),steerClip(30,[swing('SteeringWheel','z',[[0,0],[.25,-90],[.5,0],[.75,90],[1,0]])]),once('BedRaise',1.5,[swing('Bed','x',[[0,0],[1,-45]])])]}
// ---------------------------------------------------------------- Implements
function plough(v){setup(v);const body=P(v,1);beam(v,'Hull',body,[0,1.0,1.3],[0,1.0,-2.6],.18,.18);v.box('Hull',body,[0,1.0,1.4],[1.2,.14,.14],{bevel:.2});for(const k of [-1,1])T(v,'Hull',metal(v,'DarkMetal'),[k*.45,.95,1.4],[k*.45,.5,1.5],.035,6);T(v,'Hull',metal(v,'DarkMetal'),[0,1.05,1.4],[0,1.45,1.5],.035,6);
 for(let i=0;i<4;i++){const z=.7-i*1.0,x=-.5+i*.34;if(v.lost('share'+i,.3))continue;beam(v,'Hull',metal(v,'DarkMetal'),[x,1.0,z],[x,.3,z-.3],.08,.1,{x});v.prism('Hull',metal(v,'Steel'),[[z-.9,.0],[z-.2,.0],[z,.25],[z-.3,.62],[z-.8,.5]],x-.02,x+.3,{nx:1,cell:9})}
 const names=[];v.node('DepthWheel','Hull',[.9,.36,-2.4]);names.push(tyre(v,'Wheel_L1','DepthWheel',[.9,.36,-2.4],.36,.2,{rim:'Paint2',lugs:false}));beam(v,'Hull',metal(v,'DarkMetal'),[.5,1.0,-2.4],[.9,.36,-2.4],.06,.08,{x:.7});
 v.socket('Socket_Hitch','Hull',[0,.5,1.5]);v.socket('Socket_Tow','Hull',[0,1.0,-2.6]);return [...roll(names,1.2)]}
function seedDrill(v){setup(v);const body=P(v,1),names=[],W=3.4;v.box('Hull',body,[0,1.45,-.2],[W-.2,.8,1.0],{bevel:.1});v.node('Lid','Hull',[0,1.86,-.7]);if(!v.lost('lid',.3))v.box('Lid',P(v,2),[0,1.88,-.2],[W-.16,.05,1.04],{bevel:.2});
 v.box('Hull',metal(v,'DarkMetal'),[0,.85,-.2],[W,.14,.14],{bevel:.2});v.mid(()=>{const n=14;for(let i=0;i<n;i++){const x=lerp(-W/2+.15,W/2-.15,i/(n-1));T(v,'Hull',metal(v,'DarkMetal'),[x,1.05,-.4],[x,.3,-.75],.02,4);T(v,'Hull',metal(v,'Steel'),[x-.01,.2,-.8],[x+.01,.2,-.8],.2,8)}v.box('Hull',metal(v,'Alu'),[0,1.0,-1.15],[W-.4,.04,.4],{plain:true});for(const k of [-1,1])T(v,'Hull',metal(v,'Steel'),[k*(W/2-.3),1.0,-1.3],[k*(W/2-.3),1.6,-1.3],.02,5);T(v,'Hull',metal(v,'Steel'),[-W/2+.3,1.6,-1.3],[W/2-.3,1.6,-1.3],.02,5)});
 axle(v,names,{W:W+.5,z:-.2,r:.5,w:.26});drawbar(v,{z0:.3,z1:2.2,y:.6});lamps(v,{W,y:1.2,z:-.72});v.socket('Socket_Cargo','Hull',[0,1.5,-.2]);v.socket('Socket_Tow','Hull',[0,.85,-1.35]);
 return [...roll(names,1.4),once('LidOpen',1,[swing('Lid','x',[[0,0],[1,-70]])])]}
function cultivator(v){setup(v);const body=P(v,1),names=[],tines=(node,x0,x1)=>{const n=Math.round(Math.abs(x1-x0)/.3);for(let i=0;i<=n;i++)for(const [z,d] of [[.4,0],[-.3,.15]]){const x=lerp(x0,x1,i/n)+d;T(v,node,metal(v,'DarkMetal'),[x,.8,z],[x,.42,z-.14],.025,4);T(v,node,metal(v,'Steel'),[x,.42,z-.14],[x,.05,z+.06],.02,4)}};
 for(const z of [.4,-.3])v.box('Hull',body,[0,.85,z],[2.6,.12,.12],{bevel:.2});for(const x of [-1.2,0,1.2])v.box('Hull',body,[x,.85,.05],[.12,.12,.8],{bevel:.2});if(!v.lost('tines',.2))tines('Hull',-1.2,1.2);
 for(const [s,k] of SIDES){const n='Wing_'+s;v.node(n,'Hull',[k*1.3,.85,.05]);if(v.lost(n,.3))continue;for(const z of [.4,-.3])v.box(n,body,[k*2.4,.85,z],[2.1,.12,.12],{bevel:.2});v.box(n,body,[k*3.4,.85,.05],[.12,.12,.8],{bevel:.2});tines(n,k*1.5,k*3.4)}
 v.node('Roller','Hull',[0,.3,-1.2]);names.push('Roller');if(!v.lost('roller',.3)){T(v,'Roller',metal(v,'DarkMetal'),[-1.25,.3,-1.2],[1.25,.3,-1.2],.04,5);for(let i=0;i<8;i++){const a=i/8*PI*2;T(v,'Roller',metal(v,'Steel'),[-1.25,.3+Math.sin(a)*.28,-1.2+Math.cos(a)*.28],[1.25,.3+Math.sin(a)*.28,-1.2+Math.cos(a)*.28],.016,4)}for(const x of [-1.25,1.25])T(v,'Roller',metal(v,'Steel'),[x-.01,.3,-1.2],[x+.01,.3,-1.2],.3,10)}
 for(const k of [-1,1])beam(v,'Hull',metal(v,'DarkMetal'),[k*1.25,.85,-.3],[k*1.25,.3,-1.2],.06,.08,{x:k*1.25});for(const k of [-1,1])T(v,'Hull',metal(v,'DarkMetal'),[k*.45,.85,.4],[k*.45,.5,1.0],.035,6);T(v,'Hull',metal(v,'DarkMetal'),[0,.9,.4],[0,1.4,.9],.035,6);
 v.socket('Socket_Hitch','Hull',[0,.5,1.0]);v.socket('Socket_Tow','Hull',[0,.6,-1.4]);const fold=once('WingsFold',2,[swing('Wing_L','z',[[0,0],[1,88]]),swing('Wing_R','z',[[0,0],[1,-88]])]);stateCollider(v,'wingsFolded',fold);return [...roll(names,1.2),fold]}
function baler(v){setup(v);const body=P(v,1),names=[],W=2.5;v.tube('Hull',body,[-W/2+.2,1.35,.0],[W/2-.2,1.35,.0],.95,.95,{sides:14});v.box('Hull',body,[0,1.2,.9],[W-.4,1.2,1.0],{bevel:.15});v.mid(()=>{for(const k of [-1,1]){v.box('Hull','Insignia',[k*(W/2-.19),1.5,.2],[.012,.4,.8],{plain:true});T(v,'Hull',metal(v,'DarkMetal'),[k*(W/2-.19),1.35,0],[k*(W/2-.17),1.35,0],.3,10)}});
 v.node('Pickup','Hull',[0,.45,1.5]);names.push('Pickup');if(!v.lost('pickup',.3)){T(v,'Pickup',metal(v,'DarkMetal'),[-1.0,.45,1.5],[1.0,.45,1.5],.2,10);v.mid(()=>{for(let i=0;i<10;i++)for(const a of [0,2.1,4.2])T(v,'Pickup',metal(v,'Steel'),[lerp(-.95,.95,i/9),.45,1.5],[lerp(-.95,.95,i/9),.45+Math.sin(a)*.32,1.5+Math.cos(a)*.32],.008,3)})}
 v.node('Tailgate','Hull',[0,2.3,-.1]);if(!v.lost('tailgate',.2)){v.tube('Tailgate',P(v,2),[-W/2+.22,1.35,-.3],[W/2-.22,1.35,-.3],.93,.93,{sides:14});v.mid(()=>{for(const k of [-1,1])v.box('Tailgate',metal(v,'DarkMetal'),[k*(W/2-.2),1.35,-.7],[.03,1.4,.6],{plain:true})})}
 v.node('Bale','Hull',[0,1.35,-.15]);if(!v.lost('bale',.5)){v.tube('Bale','Straw',[-.6,1.35,-.15],[.6,1.35,-.15],.75,.75,{sides:14});v.mid(()=>{for(const x of [-.3,.3])v.tube('Bale','Canvas',[x-.01,1.35,-.15],[x+.01,1.35,-.15],.76,.76,{sides:14,capStart:false,capEnd:false})})}
 axle(v,names,{W:W+.4,z:-.1,r:.5,w:.34});drawbar(v,{z0:1.3,z1:3.0,y:.6});lamps(v,{W,y:.8,z:-1.25});v.socket('Socket_Cargo','Bale',[0,1.35,-.15]);v.socket('Socket_Tow','Hull',[0,.6,-1.3]);
 return [...roll(names,1.2),once('BaleEject',3,[swing('Tailgate','x',[[0,0],[.35,62],[.85,62],[1,0]]),slide('Bale',[[0,[0,0,0]],[.35,[0,0,0]],[.7,[0,-.6,-2.4]],[1,[0,-.6,-2.4]]])])]}
/** A two-axle farm trailer chassis with its drawbar and lamps; returns the wheel names. */
function trailerBase(v,{W=2.5,L,y=1.1,r=.55,tandem=true}){const names=[],zr=-L/2;v.box('Hull',metal(v,'DarkMetal'),[0,y-.1,0],[.9,.2,L-.2],{bevel:.15});const zs=tandem?[zr+1.9,zr+.8]:[zr+1.4];zs.forEach((z,i)=>axle(v,names,{W:W+.1,z,r,w:.4,i:i+1}));drawbar(v,{z0:L/2-.1,z1:L/2+1.7,y:.6});lamps(v,{W,y:y-.2,z:zr-.02});v.socket('Socket_Tow','Hull',[0,.6,zr]);return names}
function tippingTrailer(v){setup(v);const L=6.0,names=trailerBase(v,{L});v.box('Hull',P(v,1),[0,1.07,0],[2.3,.1,L-.3],{plain:true});for(const k of [-1,1])v.box('Hull',P(v,1),[k*1.2,.9,-L/2+1.35],[.06,.3,2.6],{plain:true});bed(v,'Bed','Hull',{W:2.5,z0:L/2-.5,z1:-L/2+.05,y:1.15,h:1.3,hinge:[0,1.15,-L/2+.3]});ram(v,'Hull',[0,1.0,1.0],[0,1.5,1.9],.09);v.socket('Socket_Cargo','Bed',[0,1.4,0]);return [...roll(names,1.4),once('BedRaise',3,[swing('Bed','x',[[0,0],[1,-50]])])]}
function livestockTrailer(v){setup(v);const L=6.4,W=2.4,y=1.0,H=3.0,names=trailerBase(v,{L,W,y});v.box('Hull',metal(v,'Alu'),[0,y+.04,0],[W,.08,L],{plain:true});
 // Slatted sides: boards with gaps, a solid lower half, a roof, a rear ramp on its hinge.
 for(const k of [-1,1]){v.panel('Hull',P(v,1),[k*W/2,y+.6,0],[.05,1.1,L]);v.mid(()=>{for(let i=0;i<4;i++)v.box('Hull',metal(v,'Alu'),[k*W/2,y+1.3+i*.2,0],[.04,.12,L],{plain:true})});for(let i=0;i<5;i++)v.box('Hull',metal(v,'Alu'),[k*W/2,(y+H)/2+.04,lerp(L/2-.05,-L/2+.05,i/4)],[.07,H-y,.07],{plain:true})}
 v.panel('Hull',P(v,1),[0,(y+H)/2+.04,L/2-.03],[W,H-y,.05]);v.box('Hull',P(v,2),[0,H+.06,0],[W+.1,.08,L+.1],{bevel:.2});
 v.node('Ramp','Hull',[0,y,-L/2]);if(!v.lost('ramp',.3)){v.panel('Ramp',metal(v,'Alu'),[0,(y+H)/2,-L/2-.03],[W-.06,H-y-.06,.06]);v.mid(()=>{for(let i=0;i<6;i++)v.box('Ramp',metal(v,'DarkMetal'),[0,lerp(y+.2,H-.2,i/5),-L/2+.01],[W-.3,.03,.03],{plain:true})})}
 v.socket('Socket_Cargo','Hull',[0,y+.1,0]);return [...roll(names,1.4),once('RampDown',1.5,[swing('Ramp','x',[[0,0],[1,-112]])])]}
function hayTrailer(v){setup(v);const L=7.4,W=2.5,y=1.15,names=trailerBase(v,{L,W,y});v.box('Hull',v.damaged?'Burnt':'Deck',[0,y+.05,0],[W,.1,L],{plain:true});v.box('Hull',P(v,1),[0,y-.02,0],[W+.06,.08,L+.06],{plain:true});
 for(const z of [L/2-.05,-L/2+.05]){for(const k of [-1,0,1])T(v,'Hull',P(v,1),[k*(W/2-.08),y,z],[k*(W/2-.08),y+2.4,z],.04,6);for(const h of [.8,1.6,2.4])T(v,'Hull',P(v,1),[-W/2+.08,y+h,z],[W/2-.08,y+h,z],.035,5)}
 // Round bales across the deck, two layers; a wreck has lost some.
 const R=.62;for(let layer=0;layer<2;layer++)for(let i=0;i<(layer?4:5);i++){if(v.lost('bale'+layer+i,.45))continue;const z=lerp(L/2-.9,-L/2+.9,(i+(layer?.5:0))/4),py=y+.1+R+layer*R*1.72;v.tube('Hull','Straw',[-W/2+.1,py,z],[W/2-.1,py,z],R,R,{sides:12});v.mid(()=>{for(const x of [-.5,.5])v.tube('Hull','Canvas',[x-.01,py,z],[x+.01,py,z],R+.008,R+.008,{sides:12,capStart:false,capEnd:false})})}
 v.socket('Socket_Cargo','Hull',[0,y+.1,0]);return [...roll(names,1.4)]}

const green=['#2f7f3f','#e0b020','#2a2c2e'],red=['#c2261e','#e8e6df','#2a2c2e'],blue=['#1f5f9f','#e8e6df','#2a2c2e'],orange=['#d9661f','#3a3d42','#2a2c2e'];
export const AGRICULTURE=[
 G('farm-tractor','Tracteur agricole','tractor','cabine vitrée, grandes roues arrière, petites roues avant directrices, capot plongeant, relevage trois points',v=>tractor(v,{rr:.85,rf:.55,wb:2.6,W:2.3,k:1,weights:true}),green,1,['tracteur']),
 G('compact-tractor','Micro-tracteur','compact-tractor','petit tracteur à arceau, sans cabine, capot court, pneus gazon',v=>tractor(v,{rr:.55,rf:.34,wb:1.7,W:1.4,k:.72,rops:true}),orange,1,['tracteur','compact']),
 G('row-crop-tractor','Tracteur de grande culture','tractor','gros tracteur à roues arrière jumelées, masses avant, cabine haute',v=>tractor(v,{rr:1.0,rf:.72,wb:3.1,W:2.6,k:1.15,dual:true,weights:true,ww:.52}),red,1,['tracteur','grande culture']),
 G('articulated-tractor','Tracteur articulé','articulated-tractor','châssis articulé, huit roues égales jumelées, long capot, cabine centrale',articulatedTractor,blue,1,['tracteur','articulé']),
 G('tracked-tractor','Tracteur à chenilles','tracked-tractor','deux longues chenilles caoutchouc, capot à masses, cabine arrière',trackedTractor,['#e0a020','#2a2c2e','#3a3d42'],1,['tracteur','chenilles']),
 G('combine-harvester','Moissonneuse-batteuse','combine','grande caisse à trémie, cabine avancée, barre de coupe large à rabatteur, vis de vidange',combine,green,1,['récolte']),
 G('sprayer','Pulvérisateur automoteur','sprayer','châssis enjambeur à roues étroites, cuve cylindrique, deux rampes repliables',sprayer,red,1,['traitement']),
 G('utility-vehicle','Véhicule utilitaire tout-terrain','utv','petit quatre roues biplace à arceau, benne arrière basculante',utv,green,2,['utilitaire','compact']),
 G('plough','Charrue portée','plough','poutre oblique à quatre corps, attelage trois points, roue de jauge',plough,blue,0,['outil','travail du sol']),
 G('seed-drill','Semoir','seed-drill','trémie large à couvercle, rangée de disques, passerelle arrière, timon',seedDrill,red,0,['outil','semis']),
 G('cultivator','Déchaumeur','cultivator','châssis à dents sur deux rangées, deux extensions repliables, rouleau cage',cultivator,orange,0,['outil','travail du sol']),
 G('round-baler','Presse à balles rondes','baler','chambre cylindrique, ramasseur avant à dents, porte arrière relevable, balle',baler,green,0,['outil','récolte']),
 G('tipping-trailer','Benne agricole','trailer','benne basculante à ridelles hautes sur tandem, timon',tippingTrailer,red,0,['remorque','benne']),
 G('livestock-trailer','Bétaillère','trailer','caisse à parois ajourées, toit, rampe arrière',livestockTrailer,blue,0,['remorque','élevage']),
 G('hay-trailer','Plateau à paille','trailer','plateau bois à échelles avant et arrière, chargé de balles rondes sur deux rangs',hayTrailer,green,0,['remorque','fourrage']),
];
