// WAR VEHICLES COLLECTION · lot VEH.05 — Chantier (15). Original, fictional construction machines: no brand, no
// real model, no company name.
// Convention: metres, +Y up, +Z forward, origin on the ground at the centre of the machine.
// Every working part is a node on its own pivot: slewing upper structure, boom, stick, bucket, blade, lift arm,
// dump bed, mixer drum, crane boom and its extension, outriggers, roller drums. No clip moves Hull.
// Materials: Paint1 (machine body and arms), Paint2 (counterweights, engine covers, beds), Paint3 (frames), Insignia.
import {PI,spin,swing,slide,quat} from './kit.mjs';
import {SIDES,tracks} from './armor.mjs';
import {P,metal,cube,setup,T,wheels,cab,chassis,drive,steer,open,G} from './logistics.mjs';
export const CONSTRUCTION_MATERIALS={Rim:{color:'#b9bcc0',metallic:.8,roughness:.35},Interior:{color:'#2a2a2c',roughness:.9},Steel:{color:'#8d9298',metallic:.9,roughness:.35},Alu:{color:'#c3c7cb',metallic:.8,roughness:.4},Deck:{color:'#6b4a2a',roughness:.85},Hazard:{color:'#e0b020',roughness:.6},Chrome:{color:'#d4d7da',metallic:.95,roughness:.15}};
const rad=d=>d*PI/180,deg=r=>r*180/PI,lerp=(a,b,t)=>a+(b-a)*t;
// ---------------------------------------------------------------- Parts
/** A beam between two points of the Y-Z plane (x is its lateral position): booms, sticks, lift arms, push arms. */
function beam(v,node,mat,a,b,w,h,{x=a[0],bevel=.18}={}){const dy=b[1]-a[1],dz=b[2]-a[2],L=Math.hypot(dy,dz);v.box(node,mat,[x,(a[1]+b[1])/2,(a[2]+b[2])/2],[w,h,L+h*.4],{bevel,rotate:[-deg(Math.atan2(dy,dz)),0,0]})}
/** A hydraulic cylinder: dark barrel, bright rod. */
function ram(v,node,a,b,r=.06){const m=[lerp(a[0],b[0],.58),lerp(a[1],b[1],.58),lerp(a[2],b[2],.58)];T(v,node,metal(v,'DarkMetal'),a,m,r,8);T(v,node,metal(v,'Chrome'),m,b,r*.55,6);v.mid(()=>{for(const p of [a,b])v.tube(node,metal(v,'Steel'),[p[0]-r*1.4,p[1],p[2]],[p[0]+r*1.4,p[1],p[2]],r*.7,r*.7,{sides:6})})}
/** A big earth-mover tyre on its own node (axle along X), with lugs on the master. */
function tyre(v,name,parent,p,r,w,{rim='Paint1',lugs=true}={}){v.node(name,parent,p);if(v.lost(name,.2))return name;const k=p[0]>=0?1:-1,S=v.lod===2?10:v.lod===1?14:20;v.tube(name,'Rubber',[p[0]-w/2,p[1],p[2]],[p[0]+w/2,p[1],p[2]],r,r,{sides:S});
 const f=p[0]+k*(w/2+.004);v.tube(name,metal(v,rim),[p[0]+k*w*.15,p[1],p[2]],[f,p[1],p[2]],r*.56,r*.5,{sides:12});v.mid(()=>v.tube(name,metal(v,'Steel'),[f,p[1],p[2]],[f+k*.04,p[1],p[2]],r*.2,r*.16,{sides:8}));
 if(lugs)v.fine(()=>{const n=14;for(let i=0;i<n;i++){const a=i/n*PI*2;cube(v,name,'Rubber',[p[0]+(i%2?1:-1)*w*.22,p[1]+Math.sin(a)*r,p[2]+Math.cos(a)*r],[w*.5,.05,.07],[-deg(a),0,0])}});return name}
/** An operator cab on any node: lower panels, glass, roof, seat, levers. Returns the roof height. */
function booth(v,node,c,[w,h,l],{mat,open=false,rops=false}={}){const m=mat||P(v,1),[x,y,z]=c,y0=y-h/2;
 if(open||rops){for(const sx of [-1,1])for(const sz of [-1,1])T(v,node,metal(v,'DarkMetal'),[x+sx*w/2,y0,z+sz*l/2],[x+sx*w/2*.94,y0+h,z+sz*l/2*.9],.035,6);v.box(node,m,[x,y0+h+.03,z],[w+.1,.06,l+.1],{bevel:.2});if(!open)v.mid(()=>{for(const sx of [-1,1])v.panel(node,'DarkMetal',[x+sx*w/2,y0+h*.5,z],[.012,.03,l])})}
 else{v.box(node,m,[x,y0+h*.22,z],[w,h*.44,l],{bevel:.1});v.panel(node,'Glass',[x,y0+h*.7,z],[w-.05,h*.54,l-.05]);v.box(node,m,[x,y0+h+.02,z],[w+.06,.08,l+.08],{bevel:.2});v.mid(()=>{for(const sx of [-1,1])for(const sz of [-1,1])v.box(node,m,[x+sx*(w/2-.03),y0+h*.7,z+sz*(l/2-.03)],[.07,h*.56,.07],{plain:true});v.fine(()=>v.box(node,metal(v,'DarkMetal'),[x+w/2+.01,y0+h*.4,z-l*.1],[.02,.04,.14],{plain:true}))})}
 v.box(node,'Interior',[x,y0+h*.3,z-l*.12],[w*.5,.1,l*.36],{plain:true});v.box(node,'Interior',[x,y0+h*.56,z-l*.32],[w*.5,h*.42,.08],{plain:true});v.mid(()=>{for(const sx of [-1,1])T(v,node,metal(v,'Steel'),[x+sx*w*.3,y0+h*.3,z+l*.1],[x+sx*w*.3,y0+h*.52,z+l*.18],.012,4)});return y0+h+.06}
/** A digging or loading bucket from its side profile ([z, y] relative to the pivot), with teeth. */
function bucket(v,node,p,prof,w,{teeth=true,mat='DarkMetal',x=p[0]}={}){v.prism(node,metal(v,mat),prof.map(([z,y])=>[p[2]+z,p[1]+y]),x-w/2,x+w/2,{nx:1,cell:9});if(teeth)v.mid(()=>{const [tz,ty]=prof.reduce((a,b)=>b[1]<a[1]||b[1]===a[1]&&b[0]>a[0]?b:a),n=Math.max(3,Math.round(w/.25));for(let i=0;i<n;i++)v.box(node,metal(v,'Steel'),[x+lerp(-w/2+.06,w/2-.06,i/(n-1)),p[1]+ty+.01,p[2]+tz+.07],[.06,.04,.16],{plain:true})})}
/** Engine cover, exhaust stack, handrails, lamps, beacon: the furniture of a machine. */
function furniture(v,node,{stack,beacon,lamps=[],plate}){if(stack){T(v,node,metal(v,'DarkMetal'),stack,[stack[0],stack[1]+.5,stack[2]],.05,8);v.socket('Socket_Exhaust',node,[stack[0],stack[1]+.55,stack[2]])}
 if(beacon)v.mid(()=>{T(v,node,'Hazard',beacon,[beacon[0],beacon[1]+.12,beacon[2]],.06,8)});lamps.forEach((p,i)=>{v.mid(()=>v.box(node,'Light',p,[.14,.1,.07],{bevel:.3}));if(i<2)v.socket('Socket_Light_'+(i?'R':'L'),node,[p[0],p[1],p[2]+.08])});if(plate)v.mid(()=>v.box(node,'Insignia',plate,[.4,.11,.012],{plain:true}))}
const loop=(name,duration,tracks)=>({name,duration,loop:true,tracks}),once=(name,duration,tracks)=>({name,duration,loop:false,tracks});
const roll=(names,t=1.4)=>[{name:'Drive',duration:t,loop:true,tracks:spin(names)},{name:'Reverse',duration:t*1.4,loop:true,tracks:spin(names,{dir:-1})}];
// ---------------------------------------------------------------- Excavators
/** Rubber tracks of a compact machine: a belt round four rollers on each side (the armoured tracks do not scale that small). */
function rubberTracks(v,{L,W,tw,h}){const names=[];for(const [s,k] of SIDES){const cx=k*(W/2-tw/2),r=h/2;v.node('Track_'+s,'Hull',[cx,r,0]);v.prism('Track_'+s,'Track',[[-L/2+r*.5,h],[L/2-r*.5,h],[L/2,h*.6],[L/2-r*.4,0],[-L/2+r*.4,0],[-L/2,h*.6]],cx-tw/2,cx+tw/2,{nx:1,cell:9});
  for(let i=0;i<4;i++){const z=lerp(-L/2+r*1.1,L/2-r*1.1,i/3),n='Wheel_'+s+(i+1);v.node(n,'Hull',[cx,r,z]);names.push(n);if(!v.lost(n,.2))v.tube(n,metal(v,'DarkMetal'),[cx+k*(tw/2-.01),r,z],[cx+k*(tw/2+.03),r,z],r*.62,r*.56,{sides:10})}}return {tt:h,names}}
function excavator(v,o){setup(v);const mini=!!o.mini,s=o.s??1,L=4.4*s,W=2.9*s,{tt,names}=mini?rubberTracks(v,{L,W,tw:.3,h:.42}):tracks(v,{L,W,tw:.56*s,wheels:6,wr:.3*s,skirts:false}),body=P(v,1);
 v.box('Hull',metal(v,'DarkMetal'),[0,tt*.55,0],[W-1.2*s,tt*.5,L*.7],{bevel:.15});T(v,'Hull',metal(v,'Steel'),[0,tt*.8,0],[0,tt+.12*s,0],.62*s,14);
 const y=tt+.12*s;v.node('Upper','Hull',[0,y,0]);v.box('Upper',body,[0,y+.16*s,-.45*s],[2.75*s,.3*s,3.9*s],{bevel:.1});
 if(!v.lost('cover',.3)){v.box('Upper',P(v,2),[-.2*s,y+.82*s,-1.4*s],[2.3*s,1.0*s,1.7*s],{bevel:.12});v.mid(()=>{for(let i=0;i<5;i++)v.box('Upper','DarkMetal',[-1.36*s,y+.6*s+i*.13*s,-1.4*s],[.012,.05,1.3*s],{plain:true})})}
 v.box('Upper',P(v,2),[0,y+.6*s,-2.3*s],[2.75*s,.95*s,.6*s],{bevel:.3});
 const cx=.85*s;if(mini)booth(v,'Upper',[cx*.2,y+.3*s+.85,.1*s],[1.0,1.7,1.2],{open:true});else booth(v,'Upper',[cx,y+.3*s+.85,.75*s],[1.05*s,1.7,1.6*s]);
 furniture(v,'Upper',{stack:[-1.0*s,y+1.3*s,-1.6*s],beacon:mini?null:[cx,y+.3*s+1.78,.3*s],lamps:[[cx,y+.3*s+1.5,1.56*s],[-.5*s,y+.9*s,.6*s]],plate:[0,y+.6*s,-2.61*s]});
 // Boom (two sections), stick and bucket, each on its pivot, with their rams.
 const bx=-.35*s,B0=[bx,y+.75*s,1.05*s],B1=[bx,y+3.3*s,3.1*s],B2=[bx,y+3.0*s,5.3*s],S1=[bx,y+.75*s,6.3*s];
 v.node('Boom','Upper',B0);v.node('Stick','Boom',B2);v.node('Bucket','Stick',S1);
 if(!v.lost('boom',.2)){beam(v,'Boom',body,B0,B1,.36*s,.5*s);beam(v,'Boom',body,B1,B2,.34*s,.44*s);ram(v,'Boom',[bx,y+3.45*s,3.6*s],[bx,y+3.5*s,5.5*s],.07*s);v.mid(()=>T(v,'Boom','Rubber',[bx+.2*s,y+1.0*s,1.3*s],[bx+.2*s,y+3.2*s,3.2*s],.025,5))}
 for(const k of [-1,1])ram(v,'Upper',[bx+k*.3*s,y+.4*s,1.6*s],[bx+k*.3*s,y+2.1*s,2.3*s],.075*s);
 if(!v.lost('stick',.2)){beam(v,'Stick',body,[bx,y+3.7*s,4.9*s],S1,.3*s,.36*s);ram(v,'Stick',[bx,y+2.6*s,5.85*s],[bx,y+1.2*s,6.7*s],.06*s)}
 if(!v.lost('bucket',.2))bucket(v,'Bucket',S1,[[-.1,.1],[.55*s,.2*s],[.75*s,-.35*s],[.4*s,-.85*s],[-.3*s,-.75*s],[-.45*s,-.2*s]],(mini?.5:1.15)*s);
 const clips=[...roll(names),loop('Slew',8,[swing('Upper','y',[[0,0],[.25,70],[.5,0],[.75,-70],[1,0]])]),loop('Dig',6,[swing('Boom','x',[[0,0],[.3,12],[.65,-12],[1,0]]),swing('Stick','x',[[0,0],[.3,-22],[.65,28],[1,0]]),swing('Bucket','x',[[0,0],[.3,-35],[.65,70],[1,0]])])];
 if(mini){v.node('Blade','Hull',[0,tt*.5,L/2-.5]);if(!v.lost('blade',.3)){v.prism('Blade',body,[[L/2+.1,.02],[L/2+.22,.3],[L/2+.12,.55],[L/2+.04,.5],[L/2+.06,.1]],-W/2,W/2,{nx:1,cell:9});for(const k of [-1,1])beam(v,'Blade',body,[k*.5,tt*.5,L/2-.5],[k*.5,.3,L/2+.06],.08,.1,{x:k*.5})}clips.push(once('BladeRaise',1,[swing('Blade','x',[[0,0],[1,-22]])]))}
 v.socket('Socket_Driver','Upper',[mini?cx*.2:cx,y+.3*s+.5,mini?.0:.6*s]);v.socket('Socket_Camera_Cockpit','Upper',[mini?cx*.2:cx,y+.3*s+1.3,mini?.1:.7*s]);v.socket('Socket_Tool','Bucket',[bx,S1[1]-.5*s,S1[2]+.3*s]);v.socket('Socket_Tow','Hull',[0,tt*.5,-L/2]);return clips}
function bulldozer(v){setup(v);const L=4.6,W=3.0,{tt,names}=tracks(v,{L,W,tw:.6,wheels:6,wr:.34,skirts:false}),body=P(v,1),y=tt;
 v.box('Hull',metal(v,'DarkMetal'),[0,tt*.55,0],[W-1.3,tt*.6,L*.8],{bevel:.15});v.box('Hull',body,[0,y+.5,.9],[1.7,1.0,2.3],{bevel:.12});v.box('Hull',body,[0,y+.25,-1.2],[2.3,.5,1.9],{bevel:.1});
 v.mid(()=>{v.box('Hull','DarkMetal',[0,y+.5,2.06],[1.3,.7,.03],{plain:true});for(let i=0;i<6;i++)v.box('Hull',metal(v,'Steel'),[0,y+.22+i*.1,2.08],[1.2,.02,.02],{plain:true});for(const k of [-1,1])for(let i=0;i<4;i++)v.box('Hull','DarkMetal',[k*.856,y+.3+i*.14,.9],[.012,.05,1.7],{plain:true})});
 const top=booth(v,'Hull',[0,y+.5+.85,-1.0],[1.5,1.7,1.6]);void top;furniture(v,'Hull',{stack:[.55,y+1.0,1.3],beacon:[0,y+2.25,-1.0],lamps:[[.5,y+2.0,-.18],[-.5,y+2.0,-.18]],plate:[0,y+.3,-2.16]});T(v,'Hull',metal(v,'DarkMetal'),[-.55,y+1.0,1.5],[-.55,y+1.5,1.5],.09,8);
 // Blade on push arms, ripper at the rear.
 v.node('Blade','Hull',[0,tt*.55,.2]);if(!v.lost('blade',.25)){v.prism('Blade',body,[[L/2+.5,.0],[L/2+.72,.5],[L/2+.6,1.3],[L/2+.42,1.25],[L/2+.5,.2]],-W/2-.2,W/2+.2,{nx:1,cell:9});v.mid(()=>v.box('Blade',metal(v,'Steel'),[0,.06,L/2+.62],[W+.4,.12,.06],{plain:true}));for(const k of [-1,1]){beam(v,'Blade',body,[k*(W/2+.06),tt*.55,.2],[k*(W/2+.06),.45,L/2+.5],.14,.22,{x:k*(W/2+.06)});v.mid(()=>v.box('Blade',body,[k*(W/2+.1),.7,L/2+.44],[.08,.9,.1],{plain:true}))}}
 for(const k of [-1,1])ram(v,'Hull',[k*.75,y+.9,1.7],[k*.75,.9,L/2+.4],.06);
 v.node('Ripper','Hull',[0,y*.8,-L/2]);if(!v.lost('ripper',.3)){v.box('Ripper',metal(v,'DarkMetal'),[0,y*.8,-L/2-.3],[1.6,.24,.5],{bevel:.2});for(const x of [-.5,0,.5])v.prism('Ripper',metal(v,'Steel'),[[-L/2-.4,y*.8],[-L/2-.62,y*.8],[-L/2-.74,.14],[-L/2-.5,.02],[-L/2-.56,.3]],x-.04,x+.04,{nx:1,cell:9})}
 v.socket('Socket_Driver','Hull',[0,y+1.0,-1.1]);v.socket('Socket_Camera_Cockpit','Hull',[0,y+1.8,-1.0]);v.socket('Socket_Tow','Hull',[0,tt*.5,-L/2-.5]);
 return [...roll(names),once('BladeRaise',1.2,[swing('Blade','x',[[0,0],[1,-14]])]),once('RipperLower',1.2,[swing('Ripper','x',[[0,-18],[1,0]])])]}
// ---------------------------------------------------------------- Loaders
function wheelLoader(v){setup(v);const r=.78,ww=.6,W=2.8,zf=1.55,zr=-1.55,body=P(v,1),names=[];
 // Rear frame: engine, cab. Front frame: axle, lift arm and bucket; it swings on the articulation to steer.
 v.box('Hull',body,[0,1.55,-1.9],[2.2,1.1,2.3],{bevel:.12});v.box('Hull',P(v,2),[0,1.2,-3.15],[2.3,1.2,.4],{bevel:.3});v.box('Hull',metal(v,'DarkMetal'),[0,.95,-1.2],[1.2,.5,3.2],{bevel:.15});v.mid(()=>{for(const k of [-1,1])for(let i=0;i<5;i++)v.box('Hull','DarkMetal',[k*1.106,1.3+i*.14,-2.1],[.012,.05,1.6],{plain:true})});
 booth(v,'Hull',[0,2.0+.85,-.6],[1.5,1.7,1.5]);furniture(v,'Hull',{stack:[.6,2.1,-2.3],beacon:[0,3.75,-.6],lamps:[[.6,3.55,.18],[-.6,3.55,.18]],plate:[0,1.2,-3.36]});
 for(const [s,k] of SIDES){names.push(tyre(v,'Wheel_'+s+'2','Hull',[k*(W/2-ww/2),r,zr],r,ww));v.box('Hull',body,[k*(W/2-ww/2),r*2+.14,zr],[ww+.1,.06,r*2.2],{plain:true});v.mid(()=>{for(let i=0;i<3;i++)v.box('Hull',metal(v,'Steel'),[k*1.0,.5+i*.32,-.55],[.3,.03,.24],{plain:true})})}
 v.node('FrontFrame','Hull',[0,1.0,0]);v.box('FrontFrame',body,[0,1.2,1.3],[1.5,.9,1.9],{bevel:.15});for(const [s,k] of SIDES){names.push(tyre(v,'Wheel_'+s+'1','FrontFrame',[k*(W/2-ww/2),r,zf],r,ww));v.box('FrontFrame',body,[k*(W/2-ww/2),r*2+.14,zf-.2],[ww+.1,.06,r*1.8],{plain:true})}
 const A0=[0,1.85,.9],A1=[0,.75,3.5];v.node('Arm','FrontFrame',A0);v.node('Bucket','Arm',A1);if(!v.lost('arm',.2)){for(const k of [-1,1])beam(v,'Arm',body,[k*.62,A0[1],A0[2]],[k*.62,A1[1],A1[2]],.16,.34,{x:k*.62});v.box('Arm',body,[0,1.2,2.5],[1.3,.2,.2],{bevel:.2});ram(v,'Arm',[0,1.55,2.0],[0,1.25,3.3],.07)}
 for(const k of [-1,1])ram(v,'FrontFrame',[k*.62,.9,1.5],[k*.62,1.3,2.4],.08);
 if(!v.lost('bucket',.2))bucket(v,'Bucket',A1,[[-.1,.75],[.25,.85],[1.3,-.55],[1.1,-.7],[-.2,-.7],[-.35,.0]],3.0);
 v.socket('Socket_Driver','Hull',[0,2.5,-.7]);v.socket('Socket_Camera_Cockpit','Hull',[0,3.3,-.6]);v.socket('Socket_Tool','Bucket',[0,.4,4.2]);v.socket('Socket_Tow','Hull',[0,.9,-3.4]);
 return [...roll(names,1.8),loop('Steer',4,[swing('FrontFrame','y',[[0,0],[.25,35],[.5,0],[.75,-35],[1,0]])]),once('ArmRaise',2.5,[swing('Arm','x',[[0,0],[1,-48]]),swing('Bucket','x',[[0,0],[.5,-30],[1,-30]])]),once('BucketDump',1,[swing('Bucket','x',[[0,0],[1,48]])])]}
function backhoe(v){setup(v);const body=P(v,1),names=[],rf=.42,rr=.7;
 v.box('Hull',body,[0,1.2,1.15],[1.3,.8,1.9],{bevel:.12});v.box('Hull',metal(v,'DarkMetal'),[0,.85,-.2],[1.0,.4,4.2],{bevel:.15});v.mid(()=>{v.box('Hull','DarkMetal',[0,1.2,2.11],[1.0,.55,.03],{plain:true});for(const k of [-1,1])v.box('Hull',body,[k*1.0,rr*2+.1,-1.2],[.5,.06,1.6],{plain:true})});
 booth(v,'Hull',[0,1.3+.9,-.75],[1.5,1.8,1.7]);furniture(v,'Hull',{stack:[.45,1.6,1.4],beacon:[0,3.2,-.75],lamps:[[.6,3.0,.12],[-.6,3.0,.12]],plate:[0,1.0,-2.31]});
 for(const [s,k] of SIDES){const pf=[k*.85,rf,1.7];v.node('Steer_'+s,'Hull',pf);names.push(tyre(v,'Wheel_'+s+'1','Steer_'+s,pf,rf,.3,{lugs:false}),tyre(v,'Wheel_'+s+'2','Hull',[k*.95,rr,-1.2],rr,.48))}
 // Front loader.
 const A0=[0,1.7,.5],A1=[0,.6,3.2];v.node('Arm','Hull',A0);v.node('Bucket','Arm',A1);if(!v.lost('arm',.2)){for(const k of [-1,1])beam(v,'Arm',body,[k*.78,A0[1],A0[2]],[k*.78,A1[1],A1[2]],.12,.26,{x:k*.78});v.box('Arm',body,[0,.95,2.4],[1.6,.14,.14],{bevel:.2})}for(const k of [-1,1])ram(v,'Hull',[k*.78,1.0,1.2],[k*.78,1.25,2.0],.06);
 if(!v.lost('bucket',.2))bucket(v,'Bucket',A1,[[-.1,.55],[.2,.65],[.95,-.42],[.8,-.55],[-.15,-.55],[-.25,.0]],2.3);
 // Rear backhoe on a swing post, with stabilisers.
 const R0=[0,1.1,-2.4],R1=[0,3.5,-3.4],R2=[0,1.4,-5.0];v.node('BackBoom','Hull',R0);v.node('BackStick','BackBoom',R1);v.node('BackBucket','BackStick',R2);
 if(!v.lost('bboom',.2)){beam(v,'BackBoom',body,R0,R1,.26,.36);ram(v,'BackBoom',[0,2.2,-2.5],[0,3.7,-3.2],.06)}if(!v.lost('bstick',.2)){beam(v,'BackStick',body,[0,3.9,-3.0],R2,.22,.28);ram(v,'BackStick',[0,3.2,-3.9],[0,1.9,-4.9],.05)}
 if(!v.lost('bbucket',.2))bucket(v,'BackBucket',R2,[[.1,.1],[-.4,.15],[-.55,-.25],[-.3,-.65],[.25,-.55],[.35,-.15]],.6);
 for(const [s,k] of SIDES){const n='Stabiliser_'+s;v.node(n,'Hull',[k*.8,1.0,-2.2]);if(!v.lost(n,.3)){beam(v,n,metal(v,'DarkMetal'),[k*.8,1.0,-2.2],[k*1.3,.12,-2.2],.14,.14,{x:k*1.05});v.box(n,metal(v,'Steel'),[k*1.35,.04,-2.2],[.4,.06,.4],{plain:true})}}
 v.socket('Socket_Driver','Hull',[0,1.8,-.8]);v.socket('Socket_Camera_Cockpit','Hull',[0,2.7,-.75]);v.socket('Socket_Tool','BackBucket',[0,1.0,-5.2]);v.socket('Socket_Tow','Hull',[0,.8,-2.4]);
 return [...roll(names,1.6),{name:'Steer',duration:3,loop:true,tracks:['Steer_L','Steer_R'].map(n=>swing(n,'y',[[0,0],[.25,30],[.5,0],[.75,-30],[1,0]]))},once('ArmRaise',2,[swing('Arm','x',[[0,0],[1,-50]])]),loop('BackhoeDig',6,[swing('BackBoom','x',[[0,0],[.3,-14],[.65,12],[1,0]]),swing('BackStick','x',[[0,0],[.3,24],[.65,-26],[1,0]]),swing('BackBucket','x',[[0,0],[.3,35],[.65,-70],[1,0]])]),loop('BackhoeSwing',6,[swing('BackBoom','y',[[0,0],[.25,50],[.5,0],[.75,-50],[1,0]])]),once('StabilisersUp',1.2,[swing('Stabiliser_L','z',[[0,0],[1,70]]),swing('Stabiliser_R','z',[[0,0],[1,-70]])])]}
function skidSteer(v){setup(v);const body=P(v,1),names=[],r=.4,W=1.8;v.box('Hull',body,[0,.75,-.2],[1.15,.8,2.5],{bevel:.12});v.box('Hull',P(v,2),[0,.95,-1.3],[1.15,.9,.5],{bevel:.25});booth(v,'Hull',[0,1.15+.65,-.2],[1.1,1.3,1.3],{rops:true});
 for(const [s,k] of SIDES)for(const [i,z] of [.55,-.75].entries())names.push(tyre(v,'Wheel_'+s+(i+1),'Hull',[k*(W/2-.17),r,z],r,.34));furniture(v,'Hull',{stack:[.4,1.4,-1.3],beacon:[0,2.52,-.2],lamps:[[.45,2.35,.48],[-.45,2.35,.48]],plate:[0,.8,-1.56]});
 const A0=[0,1.75,-1.2],A1=[0,.35,1.55];v.node('Arm','Hull',A0);v.node('Bucket','Arm',A1);if(!v.lost('arm',.2)){for(const k of [-1,1]){beam(v,'Arm',body,[k*.72,A0[1],A0[2]],[k*.72,1.5,.6],.12,.2,{x:k*.72});beam(v,'Arm',body,[k*.72,1.5,.6],[k*.72,A1[1],A1[2]],.12,.2,{x:k*.72})}v.box('Arm',body,[0,.5,1.45],[1.5,.14,.14],{bevel:.2})}for(const k of [-1,1])ram(v,'Hull',[k*.72,.7,-.9],[k*.72,1.45,.2],.05);
 if(!v.lost('bucket',.2))bucket(v,'Bucket',A1,[[-.05,.45],[.15,.5],[.8,-.3],[.7,-.36],[-.1,-.36],[-.15,.0]],1.85);
 v.socket('Socket_Driver','Hull',[0,1.3,-.3]);v.socket('Socket_Camera_Cockpit','Hull',[0,2.1,-.2]);v.socket('Socket_Tool','Bucket',[0,.2,2.1]);v.socket('Socket_Tow','Hull',[0,.6,-1.6]);
 return [...roll(names,1.2),once('ArmRaise',2,[swing('Arm','x',[[0,0],[1,-42]]),swing('Bucket','x',[[0,0],[.5,-25],[1,-25]])]),once('BucketDump',1,[swing('Bucket','x',[[0,0],[1,45]])])]}
function telehandler(v){setup(v);const body=P(v,1),names=[],r=.6,W=2.3;v.box('Hull',metal(v,'DarkMetal'),[0,.9,0],[1.3,.5,4.4],{bevel:.15});v.box('Hull',body,[-.5,1.4,-.6],[1.1,.9,2.6],{bevel:.12});booth(v,'Hull',[.6,1.2+.85,.1],[.95,1.7,1.5]);
 for(const [s,k] of SIDES){const pf=[k*(W/2-.2),r,1.55],pr=[k*(W/2-.2),r,-1.55];v.node('Steer_'+s,'Hull',pf);names.push(tyre(v,'Wheel_'+s+'1','Steer_'+s,pf,r,.4),tyre(v,'Wheel_'+s+'2','Hull',pr,r,.4));for(const p of [pf,pr])v.box('Hull',body,[p[0],r*2+.12,p[2]],[.5,.05,r*2],{plain:true})}
 furniture(v,'Hull',{stack:[-.9,1.9,-1.2],beacon:[.6,2.96,.1],lamps:[[.6,2.75,.88],[-.6,1.75,.72]],plate:[0,1.0,-2.21]});
 const B0=[-.25,2.05,-2.0];v.node('Boom','Hull',B0);v.node('BoomExt','Boom',[-.25,2.05,2.6]);v.node('Forks','BoomExt',[-.25,.95,4.3]);
 if(!v.lost('boom',.2)){v.box('Boom',body,[-.25,2.05,.3],[.42,.5,4.8],{bevel:.12});ram(v,'Hull',[-.25,1.2,-.2],[-.25,1.85,1.2],.08)}
 if(!v.lost('ext',.2)){v.box('BoomExt',body,[-.25,2.05,2.3],[.32,.38,4.6],{bevel:.12});beam(v,'BoomExt',body,[-.25,2.05,4.4],[-.25,.95,4.4],.3,.3)}
 if(!v.lost('forks',.2)){v.box('Forks',metal(v,'DarkMetal'),[-.25,1.2,4.56],[1.3,.8,.06],{plain:true});for(const k of [-1,1]){v.box('Forks',metal(v,'Steel'),[-.25+k*.4,.82,5.2],[.12,.05,1.2],{plain:true});v.box('Forks',metal(v,'Steel'),[-.25+k*.4,1.1,4.62],[.12,.6,.05],{plain:true})}}
 v.socket('Socket_Driver','Hull',[.6,1.7,.0]);v.socket('Socket_Camera_Cockpit','Hull',[.6,2.5,.1]);v.socket('Socket_Cargo','Forks',[-.25,.9,5.2]);v.socket('Socket_Tow','Hull',[0,.8,-2.25]);
 return [...roll(names,1.6),{name:'Steer',duration:3,loop:true,tracks:['Steer_L','Steer_R'].map(n=>swing(n,'y',[[0,0],[.25,32],[.5,0],[.75,-32],[1,0]]))},once('BoomRaise',3,[swing('Boom','x',[[0,0],[1,-55]]),swing('Forks','x',[[0,0],[1,55]])]),once('BoomExtend',2.5,[slide('BoomExt',[[0,[0,0,0]],[1,[0,0,2.6]]])])]}
// ---------------------------------------------------------------- Trucks and haulers
/** A tipping bed from its side profile, on a node hinged at the rear. */
function bed(v,name,parent,{W,z0,z1,y,h=1.2,hinge}){v.node(name,parent,hinge||[0,y,z1+.3]);if(v.lost(name,.2))return;const hw=W/2,m=P(v,2);v.box(name,m,[0,y+.06,(z0+z1)/2],[W,.12,z0-z1],{plain:true});for(const k of [-1,1])v.prism(name,m,[[z1,y],[z0+.3,y],[z0+.3,y+h],[z1-.25,y+h*.8]],k*hw-.05,k*hw+.05,{nx:1,cell:9});
 v.box(name,m,[0,y+h/2,z0+.25],[W,h,.1],{plain:true});v.box(name,m,[0,y+h+.04,z0+.75],[W,.08,1.1],{plain:true});v.mid(()=>{const n=Math.round((z0-z1)/.9);for(const k of [-1,1])for(let i=1;i<n;i++)v.box(name,m,[k*(hw+.06),y+h*.5,lerp(z0,z1,i/n)],[.05,h*.9,.08],{plain:true});v.box(name,metal(v,'DarkMetal'),[0,y+h*.45,z1-.12],[W-.1,h*.8,.06],{plain:true,rotate:[-12,0,0]})})}
function dumpTruck(v){setup(v);const W=2.5,L=8.2,zf=L/2,zr=-zf,y=1.2,c=cab(v,{kind:'cabover',W,zf,zb:zf-2.1,f:1.0,H:3.0,stack:1}),zs=[zf-1.4,zr+2.6,zr+1.3],names=wheels(v,{W,zs,r:.52,ww:.3,dual:[1,2]});chassis(v,{W,z0:zf-.4,z1:zr,y,tank:1});
 bed(v,'Bed','Hull',{W:W+.05,z0:zf-2.5,z1:zr+.1,y:y+.1,h:1.3});ram(v,'Hull',[0,y-.1,zf-3.6],[0,y+.5,zf-2.9],.1);v.socket('Socket_Cargo','Bed',[0,y+.3,-.6]);
 return [...drive(names),steer(30),open('DoorsOpen',c.doors),once('BedRaise',3,[swing('Bed','x',[[0,0],[1,-48]])])]}
function hauler(v){setup(v);const body=P(v,1),names=[],r=.82,ww=.62,W=3.0;
 // Front unit (engine, cab, one axle) and rear unit (two axles, dump body) joined by an articulation.
 v.node('FrontFrame','Hull',[0,1.3,1.6]);v.box('FrontFrame',body,[0,1.7,3.6],[2.3,1.2,2.3],{bevel:.14});v.box('FrontFrame',metal(v,'DarkMetal'),[0,1.15,3.1],[1.3,.5,3.4],{bevel:.15});v.mid(()=>{v.box('FrontFrame','DarkMetal',[0,1.7,4.76],[1.7,.8,.03],{plain:true});for(let i=0;i<6;i++)v.box('FrontFrame',metal(v,'Steel'),[0,1.4+i*.12,4.78],[1.6,.02,.02],{plain:true})});
 booth(v,'FrontFrame',[0,2.3+.85,2.5],[1.6,1.7,1.5]);furniture(v,'FrontFrame',{stack:[.9,2.4,3.4],beacon:[0,4.06,2.5],lamps:[[.8,1.5,4.78],[-.8,1.5,4.78]]});
 for(const [s,k] of SIDES){names.push(tyre(v,'Wheel_'+s+'1','FrontFrame',[k*(W/2-ww/2),r,3.2],r,ww));v.box('FrontFrame',body,[k*(W/2-ww/2),r*2+.14,3.2],[ww+.1,.06,r*2.3],{plain:true});for(const [i,z] of [-1.4,-3.2].entries())names.push(tyre(v,'Wheel_'+s+(i+2),'Hull',[k*(W/2-ww/2),r,z],r,ww))}
 v.box('Hull',metal(v,'DarkMetal'),[0,1.15,-1.6],[1.2,.5,5.4],{bevel:.15});T(v,'Hull',metal(v,'Steel'),[0,1.2,1.2],[0,1.2,1.9],.3,10);
 v.node('Bed','Hull',[0,1.6,-3.9]);if(!v.lost('bed',.2)){v.prism('Bed',P(v,2),[[-4.3,2.4],[-3.8,1.55],[.6,1.55],[1.5,2.9],[1.6,3.25],[1.2,3.25],[.5,1.9],[-3.7,1.9],[-4.0,2.5]],-W/2,W/2,{nx:1,cell:9});v.mid(()=>{for(const k of [-1,1])for(let i=0;i<4;i++)v.box('Bed',P(v,2),[k*(W/2+.03),2.3,-3.2+i*1.1],[.06,1.2,.1],{plain:true})});for(const k of [-1,1])v.prism('Bed',P(v,2),[[-3.8,1.55],[.6,1.55],[1.5,2.9],[-4.3,2.9],[-4.3,2.4]],k*W/2-.05,k*W/2+.05,{nx:1,cell:9})}
 for(const k of [-1,1])ram(v,'Hull',[k*.9,1.3,-.3],[k*.9,2.2,.2],.09);furniture(v,'Hull',{plate:[0,1.2,-4.32]});
 v.socket('Socket_Driver','FrontFrame',[0,2.8,2.4]);v.socket('Socket_Camera_Cockpit','FrontFrame',[0,3.6,2.5]);v.socket('Socket_Cargo','Bed',[0,2.2,-1.6]);v.socket('Socket_Tow','Hull',[0,1.0,-4.4]);
 return [...roll(names,2),loop('Steer',4,[swing('FrontFrame','y',[[0,0],[.25,38],[.5,0],[.75,-38],[1,0]])]),once('BedRaise',3.5,[swing('Bed','x',[[0,0],[1,-58]])])]}
function mixer(v){setup(v);const W=2.5,L=8.6,zf=L/2,zr=-zf,y=1.2,c=cab(v,{kind:'cabover',W,zf,zb:zf-2.1,f:1.0,H:3.0,stack:1}),zs=[zf-1.4,zr+2.9,zr+1.6],names=wheels(v,{W,zs,r:.52,ww:.3,dual:[1,2]});chassis(v,{W,z0:zf-.4,z1:zr,y,tank:1});
 // The drum turns on its own tilted axis: the node carries the tilt, the clip turns about that axis.
 const D=[0,y+1.55,-.9],tilt=-13;v.node('Drum','Hull',D,quat('x',tilt));if(!v.lost('drum',.15)){const Z=d=>[0,D[1],D[2]+d],m=P(v,2);v.tube('Drum',m,Z(2.4),Z(1.2),.75,1.25,{sides:16});v.tube('Drum',m,Z(1.2),Z(-.9),1.25,1.25,{sides:16,capStart:false,capEnd:false});v.tube('Drum',m,Z(-.9),Z(-2.5),1.25,.6,{sides:16,capStart:false});
  v.mid(()=>{for(const d of [1.2,-.9])v.tube('Drum',metal(v,'Steel'),Z(d+.04),Z(d-.04),1.27,1.27,{sides:16,capStart:false,capEnd:false});for(let i=0;i<4;i++){const a=i/4*PI*2;v.box('Drum','Insignia',[Math.cos(a)*1.255,D[1]+Math.sin(a)*1.255,D[2]+.15],[.3,.012,1.6],{plain:true,rotate:[0,0,deg(a)+90]})}})}
 v.mid(()=>{v.box('Hull',metal(v,'DarkMetal'),[0,y+.5,1.3],[1.6,1.0,.3],{bevel:.2});v.box('Hull',metal(v,'DarkMetal'),[0,y+.9,zr+.9],[1.9,1.8,.3],{bevel:.2});T(v,'Hull',metal(v,'Alu'),[0,y+.9,2.0],[0,y+.9,1.5],.4,12)});
 v.node('Chute','Hull',[0,y+1.5,zr+.6]);if(!v.lost('chute',.3)){v.prism('Chute',metal(v,'Steel'),[[zr+.6,y+1.5],[zr+.7,y+1.25],[zr-1.2,y+.3],[zr-1.3,y+.5]],-.26,.26,{nx:1,cell:9});v.mid(()=>v.prism('Chute',metal(v,'DarkMetal'),[[zr+1.0,y+2.9],[zr+1.0,y+2.3],[zr+.4,y+1.9],[zr+.2,y+2.6]],-.5,.5,{nx:1,cell:9}))}
 v.mid(()=>{for(const k of [-1,1])T(v,'Hull',metal(v,'Steel'),[k*.6,y,zr+.2],[k*.6,y+2.4,zr+.5],.02,5);for(let i=0;i<6;i++)T(v,'Hull',metal(v,'Steel'),[-.6,y+.3+i*.36,zr+.22+i*.045],[.6,y+.3+i*.36,zr+.22+i*.045],.014,4)});v.socket('Socket_Cargo','Hull',[0,y+.6,zr-1.2]);
 return [...drive(names),steer(30),open('DoorsOpen',c.doors),loop('DrumSpin',5,[{node:'Drum',rotation:Array.from({length:9},(_,i)=>[i/8,qm(quat('x',tilt),quat('z',i*45))])}]),once('ChuteSwing',1.5,[swing('Chute','y',[[0,0],[1,60]])])]}
const qm=(a,b)=>[a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]].map(x=>+x.toFixed(6));
function crane(v){setup(v);const W=2.6,L=11.0,zf=L/2,zr=-zf,y=1.25,body=P(v,1),zs=[zf-1.6,zf-3.1,zr+2.9,zr+1.5],c=cab(v,{kind:'cabover',W,zf,zb:zf-1.9,f:.95,H:2.6}),names=wheels(v,{W,zs,r:.56,ww:.36});
 v.box('Hull',body,[0,y-.05,-.9],[W,.5,L-2.1],{bevel:.08});v.mid(()=>{v.box('Hull',metal(v,'DarkMetal'),[0,y-.5,zr+.02],[W*.96,.14,.1],{plain:true});for(const k of [-1,1])v.box('Hull','TailLight',[k*W*.38,y-.1,zr+.01],[.36,.14,.05],{bevel:.3});v.box('Hull','Insignia',[0,y-.1,zr-.012],[.5,.11,.012],{plain:true})});
 // Outriggers slide out sideways; the upper structure slews; the boom rises and telescopes.
 for(const [s,k] of SIDES)for(const [i,z] of [zf-2.4,zr+.7].entries()){const n='Outrigger_'+s+(i+1);v.node(n,'Hull',[k*W/2,y-.3,z]);if(!v.lost(n,.3)){v.box(n,metal(v,'DarkMetal'),[k*(W/2-.5),y-.3,z],[1.2,.22,.3],{plain:true});T(v,n,metal(v,'Chrome'),[k*(W/2-.02),y-.3,z],[k*(W/2-.02),.1,z],.06,8);v.box(n,metal(v,'Steel'),[k*(W/2-.02),.04,z],[.5,.06,.5],{plain:true})}}
 const U=[0,y+.2,-1.6];v.node('Upper','Hull',U);T(v,'Hull',metal(v,'Steel'),[0,y+.1,-1.6],[0,y+.32,-1.6],.9,14);v.box('Upper',body,[0,y+.6,-2.6],[2.5,.6,3.6],{bevel:.1});v.box('Upper',P(v,2),[0,y+1.0,-4.2],[2.5,1.1,.9],{bevel:.25});booth(v,'Upper',[.85,y+.9+.75,-1.3],[.9,1.5,1.5]);
 const B0=[-.2,y+1.5,-3.6];v.node('Boom','Upper',B0);v.node('BoomExt','Boom',[-.2,y+1.5,4.6]);v.node('Hook','BoomExt',[-.2,y+1.5,5.2]);
 if(!v.lost('boom',.15)){v.box('Boom',body,[-.2,y+1.5,.5],[.8,.9,8.4],{bevel:.1});v.mid(()=>{for(let i=0;i<4;i++)v.box('Boom','Insignia',[.205,y+1.5,-1.5+i*1.6],[.012,.3,.6],{plain:true})})}for(const k of [-1,1])ram(v,'Upper',[-.2+k*.5,y+.7,-1.2],[-.2+k*.5,y+1.2,.8],.1);
 if(!v.lost('ext',.15)){v.box('BoomExt',body,[-.2,y+1.5,1.8],[.62,.7,7.0],{bevel:.1});v.box('BoomExt',metal(v,'DarkMetal'),[-.2,y+1.45,5.3],[.7,.8,.4],{bevel:.2})}
 if(!v.lost('hook',.3)){for(const k of [-1,1])T(v,'Hook',metal(v,'Steel'),[-.2+k*.1,y+1.2,5.35],[-.2+k*.1,y+.4,5.35],.01,4);v.box('Hook','Hazard',[-.2,y+.2,5.35],[.3,.44,.3],{bevel:.25});T(v,'Hook',metal(v,'DarkMetal'),[-.2,y-.02,5.35],[-.2,y-.22,5.35],.05,6)}
 furniture(v,'Upper',{stack:[-1.0,y+1.5,-4.0],beacon:[.85,y+2.5,-1.3]});v.socket('Socket_Driver','Hull',[W*.24,1.55,zf-.9]);v.socket('Socket_Operator','Upper',[.85,y+1.3,-1.4]);v.socket('Socket_Hook','Hook',[-.2,y-.26,5.35]);v.socket('Socket_Tow','Hull',[0,y-.5,zr-.1]);
 return [...drive(names),steer(26),open('DoorsOpen',c.doors),once('OutriggersDeploy',2,['L','R'].flatMap(s=>[1,2].map(i=>slide('Outrigger_'+s+i,[[0,[0,0,0]],[1,[(s==='L'?1:-1)*1.3,0,0]]])))),loop('Slew',10,[swing('Upper','y',[[0,0],[.25,90],[.5,0],[.75,-90],[1,0]])]),once('BoomRaise',4,[swing('Boom','x',[[0,0],[1,-62]]),swing('Hook','x',[[0,0],[1,62]])]),once('BoomExtend',4,[slide('BoomExt',[[0,[0,0,0]],[1,[0,0,6.2]]])])]}
// ---------------------------------------------------------------- Road machines
function roller(v){setup(v);const body=P(v,1),W=1.9,r=.62,names=[];v.box('Hull',body,[0,1.35,-.2],[1.7,.8,2.6],{bevel:.14});v.box('Hull',P(v,2),[0,1.25,-1.2],[1.7,.6,1.0],{bevel:.2});booth(v,'Hull',[0,1.75+.8,-.1],[1.5,1.6,1.5],{rops:true});
 v.node('FrontFrame','Hull',[0,1.2,.5]);for(const [n,parent,z] of [['Drum_F','FrontFrame',1.75],['Drum_R','Hull',-1.75]]){v.node(n,parent,[0,r,z]);names.push(n);if(!v.lost(n,.15)){v.tube(n,metal(v,'Steel'),[-W/2+.1,r,z],[W/2-.1,r,z],r,r,{sides:20});v.mid(()=>{for(const k of [-1,1])v.tube(n,metal(v,'DarkMetal'),[k*(W/2-.1),r,z],[k*(W/2-.08),r,z],r*.5,r*.5,{sides:10})})}
  for(const k of [-1,1]){v.box(parent,body,[k*(W/2-.03),r+.3,z],[.08,.9,.5],{bevel:.2});v.mid(()=>v.box(parent,metal(v,'DarkMetal'),[0,r*2+.06,z+(z>0?-.1:.1)],[W-.2,.03,.5],{plain:true}))}v.box(parent,body,[0,r*2+.22,z],[W,.16,.6],{bevel:.2})}
 v.box('FrontFrame',body,[0,1.3,1.1],[.7,.4,1.2],{bevel:.2});furniture(v,'Hull',{stack:[.6,1.75,-1.3],beacon:[0,3.44,-.1],lamps:[[.6,1.6,1.12],[-.6,1.6,1.12]],plate:[0,1.2,-1.71]});v.mid(()=>T(v,'Hull',metal(v,'Alu'),[0,1.85,-1.2],[0,2.1,-1.2],.25,10));
 v.socket('Socket_Driver','Hull',[0,2.1,-.2]);v.socket('Socket_Camera_Cockpit','Hull',[0,2.9,-.1]);v.socket('Socket_Tow','Hull',[0,1.0,-2.4]);
 return [...roll(names,2.4),loop('Steer',4,[swing('FrontFrame','y',[[0,0],[.25,30],[.5,0],[.75,-30],[1,0]])])]}
function grader(v){setup(v);const body=P(v,1),names=[],r=.6,W=2.5;
 v.box('Hull',body,[0,1.6,-2.6],[2.2,1.0,2.6],{bevel:.12});booth(v,'Hull',[0,2.15+.85,-.9],[1.5,1.7,1.5]);beam(v,'Hull',body,[0,2.0,-.4],[0,1.75,4.4],.4,.44);beam(v,'Hull',body,[0,1.75,4.4],[0,.9,4.9],.4,.4);
 for(const [s,k] of SIDES){const pf=[k*(W/2-.2),r,4.9];v.node('Steer_'+s,'Hull',pf);names.push(tyre(v,'Wheel_'+s+'1','Steer_'+s,pf,r,.36));for(const [i,z] of [-1.9,-3.3].entries())names.push(tyre(v,'Wheel_'+s+(i+2),'Hull',[k*(W/2-.2),r,z],r,.42));v.box('Hull',metal(v,'DarkMetal'),[k*(W/2-.5),r,-2.6],[.2,.5,1.9],{bevel:.2})}T(v,'Hull',metal(v,'DarkMetal'),[-W/2+.3,r,4.9],[W/2-.3,r,4.9],.08,6);
 // The circle and its blade hang under the frame: the blade turns and lifts.
 v.node('Circle','Hull',[0,1.0,1.9]);v.node('Blade','Circle',[0,.5,1.9]);beam(v,'Hull',metal(v,'DarkMetal'),[0,1.0,4.5],[0,1.0,1.9],.2,.16);if(!v.lost('circle',.2)){T(v,'Circle',metal(v,'DarkMetal'),[0,.95,1.9],[0,1.05,1.9],.8,14);for(const k of [-1,1])beam(v,'Circle',metal(v,'DarkMetal'),[k*.5,1.0,1.9],[k*.5,.6,1.95],.1,.12,{x:k*.5})}
 if(!v.lost('blade',.2)){v.prism('Blade',body,[[1.85,.02],[2.02,.3],[1.96,.66],[1.86,.64],[1.9,.2]],-1.85,1.85,{nx:1,cell:9});v.mid(()=>v.box('Blade',metal(v,'Steel'),[0,.05,1.9],[3.7,.1,.04],{plain:true}))}for(const k of [-1,1])ram(v,'Hull',[k*.5,1.95,2.2],[k*.5,1.1,2.1],.06);
 furniture(v,'Hull',{stack:[.7,2.1,-3.0],beacon:[0,3.92,-.9],lamps:[[.6,3.7,-.12],[-.6,3.7,-.12]],plate:[0,1.4,-3.91]});v.socket('Socket_Driver','Hull',[0,2.6,-1.0]);v.socket('Socket_Camera_Cockpit','Hull',[0,3.4,-.9]);v.socket('Socket_Tow','Hull',[0,1.0,-3.95]);
 return [...roll(names,1.6),{name:'Steer',duration:3,loop:true,tracks:['Steer_L','Steer_R'].map(n=>swing(n,'y',[[0,0],[.25,30],[.5,0],[.75,-30],[1,0]]))},loop('BladeTurn',6,[swing('Circle','y',[[0,0],[.25,35],[.5,0],[.75,-35],[1,0]])]),once('BladeRaise',1.2,[slide('Blade',[[0,[0,0,0]],[1,[0,.4,0]]])])]}
function paver(v){setup(v);const L=4.0,W=2.5,{tt,names}=tracks(v,{L,W,tw:.4,wheels:5,wr:.24,skirts:false}),body=P(v,1),y=tt;v.box('Hull',body,[0,y+.5,-.3],[2.4,1.0,3.0],{bevel:.1});booth(v,'Hull',[0,y+1.0+.8,-.6],[2.2,1.6,1.4],{open:true});
 // Hopper wings fold up at the front; the screed floats at the rear.
 v.box('Hull',metal(v,'DarkMetal'),[0,y+.1,2.1],[2.0,.1,1.8],{plain:true});for(const [s,k] of SIDES){const n='Hopper_'+s;v.node(n,'Hull',[k*1.0,y+.1,2.1]);if(!v.lost(n,.3)){v.box(n,body,[k*1.5,y+.3,2.1],[1.0,.08,1.8],{plain:true,rotate:[0,0,k*22]});v.box(n,body,[k*1.98,y+.62,2.1],[.06,.5,1.8],{plain:true})}}
 v.box('Hull',body,[0,y+.5,1.18],[2.4,.9,.08],{plain:true});v.node('Screed','Hull',[0,.5,-1.6]);if(!v.lost('screed',.2)){v.box('Screed',metal(v,'DarkMetal'),[0,.22,-2.3],[3.2,.3,.7],{bevel:.15});v.box('Screed',metal(v,'Steel'),[0,.05,-2.3],[3.2,.05,.75],{plain:true});for(const k of [-1,1])beam(v,'Screed',metal(v,'DarkMetal'),[k*1.3,.6,-.6],[k*1.3,.35,-2.1],.08,.12,{x:k*1.3});v.mid(()=>{v.box('Screed',metal(v,'Alu'),[0,.7,-2.55],[3.0,.04,.4],{plain:true});for(const k of [-1,1])T(v,'Screed',metal(v,'Steel'),[k*1.4,.4,-2.7],[k*1.4,1.5,-2.7],.02,5);T(v,'Screed',metal(v,'Steel'),[-1.4,1.5,-2.7],[1.4,1.5,-2.7],.02,5)})}
 furniture(v,'Hull',{stack:[.9,y+1.0,.6],beacon:[0,y+2.7,-.6],lamps:[[.9,y+1.1,1.24],[-.9,y+1.1,1.24]],plate:[0,y+.5,-1.81]});v.socket('Socket_Driver','Hull',[.5,y+1.5,-.7]);v.socket('Socket_Camera_Cockpit','Hull',[.5,y+2.2,-.6]);v.socket('Socket_Cargo','Hull',[0,y+.3,2.1]);v.socket('Socket_Tow','Hull',[0,tt*.5,L/2]);
 return [...roll(names,3),once('HopperFold',1.5,[swing('Hopper_L','z',[[0,0],[1,48]]),swing('Hopper_R','z',[[0,0],[1,-48]])]),once('ScreedRaise',1.2,[swing('Screed','x',[[0,0],[1,14]])])]}
function siteDumper(v){setup(v);const body=P(v,1),names=[],r=.44,W=1.9;v.box('Hull',body,[0,.95,-1.2],[1.3,.7,1.5],{bevel:.14});v.box('Hull',metal(v,'DarkMetal'),[0,.7,0],[.9,.36,3.0],{bevel:.15});
 // It steers with its rear wheels, like most site dumpers.
 for(const [s,k] of SIDES){names.push(tyre(v,'Wheel_'+s+'1','Hull',[k*(W/2-.2),r,1.0],r,.36));const q=[k*(W/2-.2),r,-1.1];v.node('Steer_'+s,'Hull',q);names.push(tyre(v,'Wheel_'+s+'2','Steer_'+s,q,r,.36))}
 v.box('Hull','Interior',[0,1.36,-1.0],[.6,.12,.5],{plain:true});v.box('Hull','Interior',[0,1.66,-1.3],[.6,.5,.1],{plain:true});v.node('SteeringWheel','Hull',[0,1.55,-.55]);v.tube('SteeringWheel','Interior',[0,1.55,-.55],[0,1.57,-.53],.17,.17,{sides:10});T(v,'Hull','Interior',[0,1.3,-.4],[0,1.55,-.55],.025,5);
 for(const k of [-1,1]){T(v,'Hull',metal(v,'DarkMetal'),[k*.6,1.3,-1.7],[k*.58,2.5,-1.7],.035,6)}T(v,'Hull',metal(v,'DarkMetal'),[-.58,2.5,-1.7],[.58,2.5,-1.7],.035,6);
 v.node('Skip','Hull',[0,.9,1.7]);if(!v.lost('skip',.2)){v.prism('Skip',P(v,2),[[-.3,.9],[1.75,.95],[2.3,1.75],[2.2,1.85],[-.35,1.85]],-W/2+.1,W/2-.1,{nx:1,cell:9});v.mid(()=>v.box('Skip',P(v,2),[0,1.88,.95],[W-.1,.06,2.6],{plain:true}))}ram(v,'Hull',[0,.8,.3],[0,1.2,1.0],.06);
 furniture(v,'Hull',{stack:[.5,1.3,-1.8],beacon:[0,2.55,-1.7],lamps:[[.5,1.25,-.44],[-.5,1.25,-.44]],plate:[0,.9,-1.96]});v.socket('Socket_Driver','Hull',[0,1.5,-1.05]);v.socket('Socket_Camera_Cockpit','Hull',[0,2.2,-1.0]);v.socket('Socket_Cargo','Skip',[0,1.3,1.0]);v.socket('Socket_Tow','Hull',[0,.7,-1.96]);
 return [...roll(names,1.3),{name:'Steer',duration:3,loop:true,tracks:[...['Steer_L','Steer_R'].map(n=>swing(n,'y',[[0,0],[.25,32],[.5,0],[.75,-32],[1,0]])),swing('SteeringWheel','z',[[0,0],[.25,-90],[.5,0],[.75,90],[1,0]])]},once('SkipTip',2,[swing('Skip','x',[[0,0],[1,62]])])]}

const yellow=['#e0a020','#2a2c2e','#3a3d42'],orange=['#d9661f','#2a2c2e','#3a3d42'],green=['#3f7f4f','#2a2c2e','#3a3d42'];
export const CONSTRUCTION=[
 G('excavator','Pelle sur chenilles','excavator','tourelle sur chenilles, cabine à gauche, flèche coudée, balancier, godet à dents, contrepoids arrière',v=>excavator(v,{}),yellow,1,['terrassement','chenilles']),
 G('mini-excavator','Mini-pelle','mini-excavator','petite pelle à canopy, lame de remblayage à l\'avant, godet étroit',v=>excavator(v,{mini:true,s:.5}),orange,1,['terrassement','compact']),
 G('bulldozer','Bouteur','bulldozer','tracteur à chenilles, grande lame sur bras de poussée, ripper à trois dents à l\'arrière',bulldozer,yellow,1,['terrassement','chenilles']),
 G('wheel-loader','Chargeuse sur pneus','wheel-loader','châssis articulé, quatre gros pneus, bras de levage, grand godet, cabine haute',wheelLoader,yellow,1,['chargement','articulé']),
 G('backhoe-loader','Tractopelle','backhoe-loader','tracteur à chargeur avant et pelle rétro arrière, stabilisateurs, grandes roues arrière',backhoe,yellow,1,['terrassement','polyvalent']),
 G('skid-steer','Chargeuse compacte','skid-steer','petite chargeuse rigide à quatre roues, arceau cage, bras latéraux, godet',skidSteer,orange,1,['chargement','compact']),
 G('telehandler','Chariot télescopique','telehandler','châssis long à quatre roues égales, cabine latérale, flèche télescopique à fourches',telehandler,['#c2261e','#2a2c2e','#3a3d42'],1,['manutention','télescopique']),
 G('dump-truck','Camion benne','dump-truck','porteur trois essieux à benne basculante renforcée, casquette au-dessus de la cabine',dumpTruck,['#e8e6df','#d9661f','#2a2c2e'],1,['transport','benne']),
 G('articulated-hauler','Tombereau articulé','hauler','tracteur à un essieu et benne sur deux essieux, six gros pneus, articulation centrale',hauler,yellow,1,['transport','articulé']),
 G('cement-mixer','Camion toupie','mixer-truck','porteur à cuve rotative inclinée, goulotte arrière, échelle',mixer,['#e8e6df','#c2261e','#2a2c2e'],1,['béton','toupie']),
 G('mobile-crane','Grue mobile','mobile-crane','porteur quatre essieux, tourelle à cabine, flèche télescopique, moufle, quatre stabilisateurs',crane,yellow,2,['levage','grue']),
 G('road-roller','Compacteur tandem','roller','deux cylindres lisses, châssis articulé, arceau, réservoir d\'eau',roller,yellow,1,['route','compactage']),
 G('motor-grader','Niveleuse','grader','long cou avant, lame centrale sur couronne, tandem arrière à quatre roues',grader,yellow,1,['route','nivellement']),
 G('asphalt-paver','Finisseur','paver','chenilles, trémie avant à volets, table lissante arrière, poste de conduite ouvert',paver,green,1,['route','enrobé']),
 G('site-dumper','Dumper de chantier','site-dumper','petit engin à benne avant basculante, poste ouvert, arceau',siteDumper,orange,1,['transport','compact']),
];
// Shared with the lots that use the same tyres, booths, beams and rams (agriculture…): they take an identical copy
// of this file, without registering this collection.
export {tyre,booth,beam,ram,bucket,furniture,rubberTracks,bed,roll,loop,once};
