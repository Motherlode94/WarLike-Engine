// War Military Collection · lot MIL.03: land vehicles. Twelve fictional soft-skinned and light protected vehicles,
// from the motorbike to the 8×8 supply truck, built from the same parts: axles with steering front wheels, cabs with
// doors on their own hinges, beds with a tailgate, and the body that makes each one a different machine.
// Moving parts are separate nodes: Wheel_L1…, Steer_L/R, Door_L/R, Tailgate, RearDoor_L/R, Mount, Barrel, CraneBoom…
import {V,PI,TAU,swing} from './kit.mjs';
import {SIDES,cupola,aerials,drive,turretClips,hatchClip} from './armor.mjs';

// ---------------------------------------------------------------- Running gear
// Wheels on axles; the first axle steers (each front wheel hangs from a Steer_L/R node that turns about Y).
function running(v,{W,zs,wr,ww=.3,steer=true,frame=true}){const names=[];
 for(const [s,x] of SIDES)zs.forEach((z,i)=>{const p=[x*(W/2-ww/2),wr,z],parent=steer&&i===0?v.node('Steer_'+s,'Hull',p):'Hull';names.push(v.wheel('Wheel_'+s+(i+1),parent,p,wr,ww));
  v.mid(()=>v.tube('Hull','DarkMetal',[x*(W/2-ww),wr,z],[0,wr,z],.055,.055,{sides:6,capEnd:false}))});
 if(frame){const z0=Math.min(...zs)-wr*1.3,z1=Math.max(...zs)+wr*1.2;for(const x of [-1,1])v.box('Hull','DarkMetal',[x*W*.2,wr+.14,(z0+z1)/2],[.1,.16,z1-z0],{bevel:.2});
  v.mid(()=>{for(const z of zs)v.ball('Hull','DarkMetal',[0,wr,z],[.16,.16,.2],{segments:8,rings:5});v.tube('Hull','DarkMetal',[0,wr+.02,zs[0]],[0,wr+.02,zs.at(-1)],.04,.04,{sides:6})});
  if(zs.length<4)v.fine(()=>{for(const [,x] of SIDES)for(const z of zs){v.box('Hull','Metal',[x*(W/2-ww-.12),wr+.1,z],[.05,.05,wr*1.5],{bevel:.3});v.tube('Hull','Metal',[x*(W/2-ww-.2),wr+.02,z+.1],[x*(W/2-ww-.2),wr+.3,z+.1],.035,.035,{sides:6})}})}
 return names}
const steerClip=(nodes=['Steer_L','Steer_R'],angle=26)=>({name:'Steer',duration:3,loop:true,tracks:nodes.map(n=>swing(n,'y',[[0,0],[.25,angle],[.5,0],[.75,-angle],[1,0]]))});
const openClip=(name,pairs,axis='y',duration=1)=>({name,duration,loop:false,tracks:pairs.map(([n,a])=>swing(n,axis,[[0,0],[1,a]]))});
// Mudguard over a wheel, with its flap.
function fender(v,x,z,W,wr,ww,{len=wr*2.5,mat='paint',plain=false}={}){const cx=x*(W/2-ww/2);v.box('Hull',mat,[cx,wr*2+.1,z],[ww+.1,.05,len],{bevel:.2});if(!plain)v.mid(()=>{v.box('Hull',mat,[cx,wr*2-.02,z+len/2-.02],[ww+.1,.26,.05],{bevel:.2});v.box('Hull','Rubber',[cx,wr*1.25,z-len/2+.02],[ww+.04,wr*1.1,.03],{bevel:.2})})}
// Bumpers, tail lights, tow hooks.
function ends(v,{W,zf,zr,y,tail=y+.35}){v.box('Hull','DarkMetal',[0,y,zf+.08],[W,.18,.16],{bevel:.25});v.box('Hull','DarkMetal',[0,y,zr-.06],[W*.96,.14,.12],{bevel:.25});
 for(const [,x] of SIDES){v.box('Hull','TailLight',[x*(W/2-.16),tail,zr-.01],[.16,.1,.04],{bevel:.3});v.mid(()=>{v.box('Hull','Metal',[x*W*.3,y,zf+.19],[.08,.12,.08],{bevel:.3});v.box('Hull','Light',[x*(W/2-.14),y+.01,zf+.165],[.12,.06,.02],{bevel:.3})})}
 v.mid(()=>{v.box('Hull','Metal',[0,y-.02,zr-.14],[.12,.1,.12],{bevel:.3});v.fine(()=>v.tube('Hull','Metal',[0,y-.02,zr-.2],[0,y-.02,zr-.3],.035,.05,{sides:6}))})}

// ---------------------------------------------------------------- Cabs
// A door on its own node, hinged on its front edge (it turns about Y): panel, window, handle, mirror.
function door(v,name,x,{w,y0,belt,H,zh,len,lean=0,slit=false,mirror=true}){v.node(name,'Hull',[x*w,y0,zh]);const zm=zh-len/2;
 v.box(name,'paint',[x*(w+.018),(y0+belt)/2+.03,zm],[.045,belt-y0-.1,len-.04],{bevel:.1});
 v.box(name,'Glass',[x*(w-.02),belt+(H-belt)*(slit?.42:.5),zm-lean*.4],[.035,(H-belt)*(slit?.34:.72),len-lean-.14],{bevel:.15});
 v.mid(()=>{v.box(name,'DarkMetal',[x*(w+.05),belt-.14,zm-len*.3],[.03,.04,.14],{bevel:.3});if(slit)v.box(name,'paint',[x*(w+.045),(y0+belt)/2+.05,zm],[.03,(belt-y0)*.62,len*.72],{bevel:.12})});
 if(mirror)v.fine(()=>{v.tube(name,'DarkMetal',[x*(w+.02),belt+.1,zh-.1],[x*(w+.26),belt+.2,zh-.04],.014,.014,{sides:5});v.box(name,'DarkMetal',[x*(w+.28),belt+.22,zh-.04],[.04,.22,.13],{bevel:.3})})}
// A cab: lower body, greenhouse with a raked windscreen, and (zf > zc) a bonnet with its grille and lamps.
function cab(v,{W,zb,zc,zf=zc,y0,belt,H,bh=belt,ws=.3,doors=1,slit=false,doorLen}){const w=W/2,bonnet=zf>zc+.05,doorNodes=[];
 if(bonnet){v.prism('Hull','paint',[[zc,y0],[zf,y0],[zf,bh-.14],[zf-.16,bh],[zc,bh+.05]],-w*.84,w*.84,{nx:2,cell:.7});
  v.box('Hull','DarkMetal',[0,y0+(bh-y0)*.55,zf+.012],[W*.44,(bh-y0)*.56,.04],{bevel:.15});v.fine(()=>{for(let i=0;i<5;i++)v.box('Hull','Metal',[(i-2)*W*.08,y0+(bh-y0)*.55,zf+.036],[.03,(bh-y0)*.5,.02],{bevel:.2})});
  for(const [,x] of SIDES){v.tube('Hull','Light',[x*w*.62,bh-.26,zf-.02],[x*w*.62,bh-.26,zf+.04],.1,.085,{sides:8});v.mid(()=>v.tube('Hull','DarkMetal',[x*w*.62,bh-.26,zf-.03],[x*w*.62,bh-.26,zf+.02],.125,.125,{sides:8}))}
  v.fine(()=>{for(const [,x] of SIDES){v.box('Hull','DarkMetal',[x*w*.845,bh-.2,(zc+zf)/2],[.02,.12,(zf-zc)*.5],{bevel:.2});v.box('Hull','Metal',[x*w*.5,bh+.045,zc+.12],[.06,.03,.1],{bevel:.3})}})}
 else for(const [,x] of SIDES){v.box('Hull','Light',[x*w*.68,y0+.22,zc+.012],[.24,.14,.04],{bevel:.35});v.mid(()=>v.box('Hull','DarkMetal',[0,y0+.22,zc+.008],[W*.5,.2,.03],{bevel:.2}))}
 v.prism('Hull','paint',[[zb,y0],[zc,y0],[zc,belt],[zb,belt]],-w,w,{nx:2,cell:.7});v.prism('Hull','paint',[[zb,belt],[zc,belt],[zc-ws,H],[zb+.05,H]],-w+.04,w-.04,{nx:2,cell:.7});
 // Windscreen: two panes on the raked face.
 const n=V.mul(V.norm([0,ws,H-belt]),.014),at=(t,x)=>V.add([x,belt+t*(H-belt),zc-t*ws],n),t0=slit?.4:.14,t1=slit?.78:.86;
 for(const [,x] of SIDES)v.quad('Hull','Glass',at(t0,x*.05),at(t0,x*(w-.18)),at(t1,x*(w-.18)),at(t1,x*.05),[0,belt,zb]);
 v.fine(()=>{for(const [,x] of SIDES)v.tube('Hull','DarkMetal',at(t0,x*.2),V.add(at(t0+.3,x*.5),n),.012,.012,{sides:4})});
 const len=doorLen??Math.min(1.15,zc-zb-.12);
 for(let d=0;d<doors;d++)for(const [s,x] of SIDES){const name='Door_'+s+(d?d+1:'');door(v,name,x,{w,y0,belt,H,zh:zc-.05-d*(len+.06),len,lean:d?0:ws*.8,slit,mirror:d===0});doorNodes.push([name,x>0?-62:62])}
 v.mid(()=>{v.box('Hull','Glass',[0,belt+(H-belt)*.5,zb-.012],[W*.5,(H-belt)*.5,.03],{bevel:.15});v.box('Hull','DarkMetal',[0,H+.012,(zb+zc-ws)/2],[W*.5,.03,(zc-ws-zb)*.5],{bevel:.2})});
 v.socket('Socket_Driver','Hull',[w*.5,y0+.5,zc-ws-.45]);v.socket('Socket_Commander','Hull',[-w*.5,y0+.5,zc-ws-.45]);return doorNodes}

// ---------------------------------------------------------------- Bodies
// Cargo bed: floor, sides, headboard, and a tailgate on its own node (hinged at the floor).
function bed(v,{W,z0,z1,y,side=.45,head=side+.35,tailgate=true}){const w=W/2;v.prism('Hull','paint',[[z0,y-.1],[z1,y-.1],[z1,y],[z0,y]],-w,w,{nx:2,cell:1.1});
 for(const [,x] of SIDES){v.prism('Hull','paint',[[z0,y],[z1,y],[z1,y+side],[z0,y+side]],x*w-(x>0?.06:0),x*w+(x>0?0:.06),{nx:1,cell:1.1});
  v.mid(()=>{const n=Math.max(2,Math.round((z1-z0)/1.1));for(let i=0;i<=n;i++)v.box('Hull','DarkMetal',[x*(w+.012),y+side/2,z0+.06+(z1-z0-.12)*i/n],[.03,side+.04,.07],{bevel:.2})});
  v.fine(()=>{const n=Math.round((z1-z0)/1.2);for(let i=0;i<n;i++)v.box('Hull','Metal',[x*(w+.02),y-.04,z0+.3+(z1-z0-.6)*i/Math.max(1,n-1)],[.04,.05,.05],{bevel:.3})})}
 v.box('Hull','paint',[0,y+head/2,z1-.03],[W,head,.06],{bevel:.1});
 if(tailgate){v.node('Tailgate','Hull',[0,y,z0]);if(!v.lost('tailgate',.5)){v.box('Tailgate','paint',[0,y+side/2,z0-.03],[W,side,.06],{bevel:.1});v.mid(()=>{for(const x of [-1,1])v.box('Tailgate','DarkMetal',[x*(w-.1),y+side-.08,z0-.07],[.1,.06,.03],{bevel:.3})})}}
 v.socket('Socket_Cargo','Hull',[0,y+.02,(z0+z1)/2])}
// Canvas tilt on hoops. A wreck keeps the hoops only.
function tilt(v,{W,z0,z1,y,h}){const w=W/2-.02,R=[[-w,z0],[w,z0],[w,z1],[-w,z1]];
 if(!v.damaged){v.frustum('Hull','Canvas',R,y,y+h*.72,{top:1});v.frustum('Hull','Canvas',R,y+h*.72,y+h,{top:.8});v.box('Hull','Hole',[0,y+h*.4,z0-.006],[W*.78,h*.7,.02],{bevel:.1});
  v.mid(()=>{v.tube('Hull','Canvas',[-w*.8,y+h*.78,z0-.03],[w*.8,y+h*.78,z0-.03],.07,.07,{sides:6});for(const [,x] of SIDES)for(let i=0;i<4;i++)v.box('Hull','DarkMetal',[x*(w+.012),y+.06,z0+.3+(z1-z0-.6)*i/3],[.02,.14,.03],{bevel:.2})})}
 else{const n=4;for(let i=0;i<n;i++){const z=z0+.1+(z1-z0-.2)*i/(n-1);for(const [,x] of SIDES)v.tube('Hull','Rust',[x*w,y,z],[x*w*.82,y+h,z],.025,.025,{sides:5});v.tube('Hull','Rust',[-w*.82,y+h,z],[w*.82,y+h,z],.025,.025,{sides:5})}}}
// Box body with two rear doors on their own nodes (hinged on the outer edges).
function boxBody(v,{W,z0,z1,y0,y1,rearDoors=true,top=.95}){const w=W/2;v.prism('Hull','paint',[[z0,y0],[z1,y0],[z1,y1-.18],[z0,y1-.18]],-w,w,{nx:3,cell:.8});v.frustum('Hull','paint',[[-w,z0],[w,z0],[w,z1],[-w,z1]],y1-.18,y1,{top});
 if(rearDoors)for(const [s,x] of SIDES){const name='RearDoor_'+s;v.node(name,'Hull',[x*w,y0,z0]);if(v.lost(name,.4))continue;v.box(name,'paint',[x*w*.5,(y0+y1-.2)/2,z0-.025],[w-.04,y1-y0-.3,.05],{bevel:.08});
  v.mid(()=>{v.box(name,'Glass',[x*w*.5,y1-.6,z0-.055],[w*.5,.28,.02],{bevel:.2});v.box(name,'DarkMetal',[x*.1,(y0+y1)/2-.1,z0-.06],[.04,.3,.03],{bevel:.3})})}
 v.mid(()=>{for(const [,x] of SIDES)v.box('Hull','TailLight',[x*(w-.1),y1-.1,z0-.005],[.12,.06,.03],{bevel:.3})})}
const rearDoors=()=>openClip('RearDoorsOpen',[['RearDoor_L',-105],['RearDoor_R',105]]);
// Exhaust pipe ending in a socket.
function exhaust(v,a,b,r=.045){v.tube('Hull',v.damaged?'Rust':'DarkMetal',a,b,r,r*1.1,{sides:7});v.socket('Socket_Exhaust','Hull',V.add(b,V.mul(V.norm(V.sub(b,a)),.05)))}
// Things a crew straps on: jerrycan, crate, drum, rolled tarpaulin, spare wheel, shovel.
const jerrycan=(v,node,p)=>{if(v.lost('jc'+p,.6))return;v.box(node,'paint',V.add(p,[0,.23,0]),[.16,.46,.34],{bevel:.25});v.fine(()=>{v.box(node,'DarkMetal',V.add(p,[0,.48,-.02]),[.1,.04,.2],{bevel:.3});v.tube(node,'DarkMetal',V.add(p,[0,.46,.12]),V.add(p,[0,.52,.16]),.03,.03,{sides:6})})};
const crate=(v,node,p,s,mat='Wood')=>{if(v.lost('cr'+p,.5))return;v.box(node,v.damaged?'Burnt':mat,V.add(p,[0,s[1]/2,0]),s,{bevel:.06});v.fine(()=>v.box(node,'DarkMetal',V.add(p,[0,s[1]/2,0]),[s[0]+.02,s[1]+.02,.05],{bevel:0}))};
const drum=(v,node,p,r=.29,h=.88)=>{if(v.lost('dr'+p,.5))return;v.tube(node,'paint',p,V.add(p,[0,h,0]),r,r,{sides:10});v.fine(()=>{for(const t of [.33,.66])v.tube(node,'Metal',V.add(p,[0,h*t-.015,0]),V.add(p,[0,h*t+.015,0]),r+.012,r+.012,{sides:10,capStart:false,capEnd:false})})};
const roll=(v,node,a,b,r=.11)=>{if(v.lost('ro'+a,.6))return;v.tube(node,v.damaged?'Burnt':'Canvas',a,b,r,r,{sides:8});v.fine(()=>{for(const t of [.25,.75])v.tube(node,'DarkMetal',V.lerp(a,b,t-.02),V.lerp(a,b,t+.02),r+.01,r+.01,{sides:8})})};
const spare=(v,node,a,b,r)=>{if(v.lost('sp'+a,.4))return;v.tube(node,'Rubber',a,b,r,r,{sides:14});v.mid(()=>v.tube(node,'Metal',V.lerp(a,b,.3),V.lerp(a,b,1.06),r*.55,r*.5,{sides:10}))};
const shovel=(v,node,a,b)=>v.fine(()=>{v.tube(node,'Wood',a,b,.018,.018,{sides:5});v.box(node,'Metal',V.add(b,V.mul(V.norm(V.sub(b,a)),.1)),[.16,.03,.22],{bevel:.3})});
const seat=(v,node,p,w=.48,back=.5)=>{if(v.lost('seat'+p,.4))return;const m=v.damaged?'Burnt':'Canvas';v.box(node,m,V.add(p,[0,.07,0]),[w,.14,.46],{bevel:.25});v.box(node,m,V.add(p,[0,.07+back/2,-.26]),[w,back,.1],{bevel:.25})};
// A machine gun on a pintle: Mount turns about Y, Barrel elevates about X.
function pintle(v,{p,h,len=1.3,shield=true}){const [x,y,z]=p,top=y+h;v.node('Mount','Hull',[x,y,z]);v.tube('Mount','DarkMetal',[x,y,z],[x,top-.06,z],.05,.04,{sides:7});v.mid(()=>v.tube('Mount','DarkMetal',[x,y,z],[x,y+.06,z],.16,.13,{sides:8}));
 v.node('Barrel','Mount',[x,top,z],v.damaged?[.2,0,.1,.97]:null);v.box('Barrel','DarkMetal',[x,top+.03,z+.05],[.11,.14,.5],{bevel:.25});v.tube('Barrel','DarkMetal',[x,top+.05,z+.28],[x,top+.05,z+len],.022,.019,{sides:7});
 v.mid(()=>{v.tube('Barrel','Metal',[x,top+.05,z+.3],[x,top+.05,z+.72],.034,.034,{sides:7});v.box('Barrel','paint',[x+.15,top-.02,z+.02],[.16,.18,.26],{bevel:.2});v.box('Barrel','DarkMetal',[x,top+.02,z-.26],[.2,.05,.06],{bevel:.3})});
 if(shield&&!v.lost('shield',.6))v.box('Barrel','paint',[x,top+.12,z+.34],[.62,.5,.03],{bevel:.15});v.fine(()=>v.box('Barrel','Metal',[x,top+.13,z+len-.04],[.012,.07,.012],{bevel:.2}));
 v.socket('Socket_Muzzle','Barrel',[x,top+.05,z+len+.04]);v.socket('Socket_Gunner','Hull',[x,y,z-.55])}

// ---------------------------------------------------------------- Chassis shared by the trucks
const TRUCK={W:2.5,wr:.55,ww:.36};
// Bonneted 6×6: cab behind the engine. Returns wheel names, door pairs and the deck (y, z0, z1) left for the body.
function bonnetTruck(v,{zs=[2.55,-1.25,-2.55],long=0}={}){const {W,wr,ww}=TRUCK,names=running(v,{W,zs,wr,ww});for(const [,x] of SIDES){fender(v,x,zs[0],W,wr,ww);for(const z of zs.slice(1))fender(v,x,z,W,wr,ww,{mat:'DarkMetal',len:wr*2.3})}
 const doors=cab(v,{W:W-.1,zb:.55,zc:1.9,zf:3.6,y0:.9,belt:1.8,H:2.6,bh:1.78,ws:.28});ends(v,{W,zf:3.6,zr:-3.65-long,y:.8,tail:1.05});
 v.mid(()=>{for(const [,x] of SIDES){v.box('Hull','Metal',[x*(W/2-.1),.62,1.2],[.3,.05,.6],{bevel:.2});v.box('Hull','DarkMetal',[x*(W/2-.12),.75,1.2],[.04,.3,.04],{bevel:.2})}});
 // Fuel tank, tool locker, air tanks under the deck.
 v.tube('Hull','DarkMetal',[W/2-.3,.78,-.25],[W/2-.3,.78,.45],.26,.26,{sides:10});v.mid(()=>{v.box('Hull','paint',[-W/2+.3,.8,.05],[.42,.42,.8],{bevel:.15});v.fine(()=>{v.tube('Hull','Metal',[W/2-.3,1.03,.2],[W/2-.3,1.09,.2],.05,.05,{sides:6});v.tube('Hull','Metal',[-.4,.62,-.3],[.4,.62,-.3],.1,.1,{sides:7})})});
 exhaust(v,[-W/2+.16,.62,.3],[-W/2+.02,.6,-.55]);return {names,doors,deck:{y:1.32,z0:-3.6-long,z1:.42},W}}
// Forward-control cab over the front axle (6×6 or 8×8).
function cabOverTruck(v,{zs,zf,zr}){const {W,wr,ww}=TRUCK,names=running(v,{W,zs,wr,ww});for(const [,x] of SIDES)for(const [i,z] of zs.entries())fender(v,x,z,W,wr,ww,{mat:i?'DarkMetal':'paint',len:wr*2.3,plain:zs.length>3&&i>0});
 const zb=zf-1.75,doors=cab(v,{W:W-.06,zb,zc:zf,y0:1.28,belt:2.05,H:2.9,ws:.2,doorLen:1.2});ends(v,{W,zf,zr,y:.82,tail:1.05});
 v.prism('Hull','paint',[[zb,.7],[zf,.7],[zf,1.28],[zb,1.28]],-W/2+.44,W/2-.44,{nx:2});v.box('Hull','DarkMetal',[0,1.02,zf+.01],[W*.5,.36,.04],{bevel:.15});
 v.mid(()=>{for(const [,x] of SIDES){v.box('Hull','Metal',[x*(W/2-.12),.75,zf-.42],[.26,.05,.34],{bevel:.2});v.box('Hull','Metal',[x*(W/2-.12),1.05,zf-.42],[.26,.05,.3],{bevel:.2});v.tube('Hull','DarkMetal',[x*(W/2+.02),1.5,zf-.1],[x*(W/2+.02),2.5,zf-.1],.02,.02,{sides:5})}
  v.box('Hull','DarkMetal',[0,2.2,zb-.2],[W*.7,1.2,.3],{bevel:.15});v.fine(()=>{for(let i=0;i<5;i++)v.box('Hull','Metal',[0,1.75+i*.2,zb-.36],[W*.6,.04,.03],{bevel:.2})})});
 v.tube('Hull','DarkMetal',[W/2-.3,.8,zb-1.35],[W/2-.3,.8,zb-.55],.27,.27,{sides:10});v.mid(()=>v.box('Hull','paint',[-W/2+.3,.82,zb-.95],[.42,.44,.8],{bevel:.15}));
 v.tube('Hull',v.damaged?'Rust':'DarkMetal',[-W/2+.3,1.4,zb-.2],[-W/2+.3,3.05,zb-.2],.06,.07,{sides:8});v.socket('Socket_Exhaust','Hull',[-W/2+.3,3.12,zb-.2]);return {names,doors,deck:{y:1.36,z0:zr+.05,z1:zb-.42},W}}

// ---------------------------------------------------------------- The twelve vehicles
export const LAND=[
 {id:'military-jeep',name:'Jeep militaire',role:'jeep',crew:2,passengers:2,silhouette:'petite 4×4 découverte, pare-brise rabattable, arceau, roue de secours et jerrican à l\'arrière',
  build:v=>{const W=1.7,wr=.38,ww=.24,zs=[1.12,-1.08],names=running(v,{W,zs,wr,ww});
   v.prism('Hull','paint',[[-1.8,.52],[.55,.52],[.55,1.0],[-1.8,1.0]],-.8,.8,{nx:2,cell:.6});v.prism('Hull','paint',[[.55,.52],[1.82,.52],[1.82,.92],[1.7,1.04],[.55,1.08]],-.6,.6,{nx:2,cell:.5});
   v.box('Hull','DarkMetal',[0,1.004,-.62],[1.44,.02,2.2],{bevel:.05});for(const [,x] of SIDES){v.mid(()=>{v.box('Hull','paint',[x*.77,1.07,-1.3],[.06,.14,.95],{bevel:.2});v.box('Hull','paint',[x*.77,1.07,.36],[.06,.14,.36],{bevel:.2})});v.box('Hull','paint',[x*.73,.86,1.12],[.27,.05,.95],{bevel:.2});v.box('Hull','paint',[x*.73,.86,-1.08],[.2,.05,.9],{bevel:.2});
    v.tube('Hull','Light',[x*.4,.84,1.8],[x*.4,.84,1.86],.09,.08,{sides:8})}
   v.mid(()=>v.box('Hull','paint',[0,1.07,-1.78],[1.6,.14,.06],{bevel:.2}));v.box('Hull','DarkMetal',[0,.76,1.83],[.5,.34,.04],{bevel:.15});v.fine(()=>{for(let i=0;i<7;i++)v.box('Hull','Metal',[(i-3)*.065,.76,1.855],[.025,.3,.02],{bevel:.2})});
   ends(v,{W:1.62,zf:1.84,zr:-1.82,y:.56,tail:.86});
   // Folding windscreen on its own node.
   v.node('Windshield','Hull',[0,1.09,.56]);if(!v.lost('windshield',.5)){for(const [,x] of SIDES)v.box('Windshield','DarkMetal',[x*.72,1.36,.55],[.05,.56,.05],{bevel:.25});v.box('Windshield','DarkMetal',[0,1.64,.55],[1.49,.05,.05],{bevel:.25});v.box('Windshield','Glass',[0,1.36,.55],[1.4,.5,.025],{bevel:.1});v.fine(()=>v.box('Windshield','DarkMetal',[0,1.12,.55],[1.44,.05,.04],{bevel:.25}))}
   seat(v,'Hull',[.38,1.0,-.22]);seat(v,'Hull',[-.38,1.0,-.22]);if(!v.lost('bench',.4))v.box('Hull',v.damaged?'Burnt':'Canvas',[0,1.08,-1.3],[1.3,.14,.42],{bevel:.25});v.mid(()=>v.box('Hull',v.damaged?'Burnt':'Canvas',[0,1.3,-1.54],[1.3,.4,.08],{bevel:.25}));
   v.mid(()=>{v.tube('Hull','DarkMetal',[.38,1.02,.5],[.38,1.3,.2],.02,.02,{sides:5});v.tube('Hull','DarkMetal',[.38,1.29,.21],[.38,1.31,.19],.17,.17,{sides:10});v.box('Hull','DarkMetal',[0,1.1,.47],[1.3,.2,.08],{bevel:.2});v.tube('Hull','DarkMetal',[0,1.02,-.1],[0,1.3,-.02],.016,.016,{sides:5})});
   // Roll bar, spare wheel, jerrycan, tools.
   for(const [,x] of SIDES)v.tube('Hull','DarkMetal',[x*.76,1.1,-.72],[x*.72,1.78,-.72],.03,.03,{sides:6});v.tube('Hull','DarkMetal',[-.72,1.78,-.72],[.72,1.78,-.72],.03,.03,{sides:6});v.mid(()=>{for(const [,x] of SIDES)v.tube('Hull','DarkMetal',[x*.72,1.76,-.72],[x*.76,1.12,-1.7],.025,.025,{sides:5})});
   spare(v,'Hull',[.22,.98,-1.84],[.22,.98,-1.98],.36);v.mid(()=>jerrycan(v,'Hull',[-.5,.72,-1.94]));shovel(v,'Hull',[.82,.95,-.9],[.82,.95,-.1]);roll(v,'Hull',[-.55,1.2,-1.66],[.55,1.2,-1.66],.09);aerials(v,[[-.74,1.14,-1.6]],1.9);
   v.fine(()=>{for(const [,x] of SIDES){v.tube('Hull','DarkMetal',[x*.74,1.2,.56],[x*.94,1.34,.6],.012,.012,{sides:4});v.box('Hull','DarkMetal',[x*.96,1.36,.6],[.03,.14,.1],{bevel:.3});v.box('Hull','Metal',[x*.81,.8,.1],[.03,.03,.5],{bevel:.3})}v.box('Hull','Insignia',[0,1.085,1.1],[.3,.01,.3],{bevel:.1})});
   v.socket('Socket_Driver','Hull',[.38,1.1,-.22]);v.socket('Socket_Commander','Hull',[-.38,1.1,-.22]);v.socket('Socket_Passengers','Hull',[0,1.16,-1.3]);v.socket('Socket_Cargo','Hull',[0,1.02,-.8]);exhaust(v,[-.45,.42,-1.2],[-.5,.42,-1.88],.035);
   return [...drive(names),steerClip(),{name:'WindshieldFold',duration:1,loop:false,tracks:[swing('Windshield','x',[[0,0],[1,84]])]}]}},
 {id:'light-tactical-vehicle',name:'Véhicule tactique léger',role:'tactical',crew:2,passengers:3,silhouette:'4×4 large et bas à quatre portes, capot plat, arrière en pente, galerie et trappe de toit',
  build:v=>{const W=2.25,wr=.47,ww=.32,zs=[1.5,-1.45],names=running(v,{W,zs,wr,ww});for(const [,x] of SIDES)for(const z of zs)fender(v,x,z,W,wr,ww);
   const doors=cab(v,{W:W-.08,zb:-.95,zc:1.1,zf:2.42,y0:.74,belt:1.38,H:1.94,bh:1.36,ws:.34,doors:2,doorLen:.92});ends(v,{W,zf:2.42,zr:-2.42,y:.66,tail:1.05});
   v.prism('Hull','paint',[[-2.4,.74],[-.95,.74],[-.95,1.94],[-1.5,1.9],[-2.4,1.3]],-W/2+.04,W/2-.04,{nx:3,cell:.6});v.mid(()=>{v.box('Hull','DarkMetal',[0,1.64,-1.97],[1.5,.03,.9],{bevel:.1,rotate:[-33.7,0,0]});v.box('Hull','paint',[0,1.0,-2.41],[1.6,.5,.04],{bevel:.1})});
   // Roof hatch on its own node, rack with stowage, winch.
   v.node('Hatch_Commander','Hull',[0,1.96,-.5]);v.tube('Hull','DarkMetal',[0,1.94,-.2],[0,1.99,-.2],.42,.42,{sides:12});v.tube('Hatch_Commander','paint',[0,1.99,-.2],[0,2.03,-.2],.38,.36,{sides:12});
   v.mid(()=>{for(const [,x] of SIDES)v.tube('Hull','DarkMetal',[x*.9,2.06,-.9],[x*.9,2.06,.5],.02,.02,{sides:5});for(const z of [-.9,.5])v.tube('Hull','DarkMetal',[-.9,2.06,z],[.9,2.06,z],.02,.02,{sides:5});for(const [,x] of SIDES)for(const z of [-.9,.5])v.tube('Hull','DarkMetal',[x*.9,1.94,z],[x*.9,2.06,z],.02,.02,{sides:5})});
   roll(v,'Hull',[.6,2.14,-.85],[.6,2.14,-.05],.1);crate(v,'Hull',[-.62,2.07,-.55],[.4,.24,.6],'paint');v.box('Hull','DarkMetal',[0,.72,2.56],[.5,.2,.2],{bevel:.25});v.mid(()=>v.tube('Hull','Metal',[-.2,.72,2.6],[.2,.72,2.6],.08,.08,{sides:8}));
   spare(v,'Hull',[0,1.25,-2.44],[0,1.25,-2.6],.44);jerrycan(v,'Hull',[.8,.85,-2.5]);jerrycan(v,'Hull',[-.8,.85,-2.5]);shovel(v,'Hull',[1.15,1.2,-2.1],[1.15,1.2,-1.2]);aerials(v,[[.95,1.92,-1.3],[-.95,1.92,-1.3]],1.7);
   v.fine(()=>{for(const [,x] of SIDES){v.box('Hull','Metal',[x*(W/2+.02),.62,.05],[.2,.04,1.9],{bevel:.2});v.box('Hull','DarkMetal',[x*.7,1.385,1.75],[.3,.02,.4],{bevel:.1})}v.box('Hull','Insignia',[0,1.39,1.75],[.34,.01,.34],{bevel:.1})});
   v.socket('Socket_Passengers','Hull',[0,1.25,-.5]);v.socket('Socket_Gunner','Hull',[0,1.3,-.2]);v.socket('Socket_Cargo','Hull',[0,1.2,-1.7]);exhaust(v,[W/2-.3,.5,-1.2],[W/2-.2,.5,-2.3]);
   return [...drive(names),steerClip(),openClip('DoorsOpen',doors),hatchClip(['Hatch_Commander'])]}},
 {id:'military-motorbike',name:'Moto militaire',role:'motorbike',crew:1,passengers:1,silhouette:'moto tout-terrain à sacoches, garde-boue haut, jerrican et étui à l\'arrière',
  build:v=>{const r=.33,burnt=v.damaged?'Burnt':'Canvas',pm=n=>v.damaged?(n===2?'Rust':'Burnt'):'Paint'+n;v.node('Fork','Hull',[0,1.0,.5]);v.wheel('Wheel_F','Fork',[0,r,.78],r,.12);v.wheel('Wheel_B','Hull',[0,r,-.7],r,.14);
   for(const n of ['Wheel_F','Wheel_B']){const z=n==='Wheel_F'?.78:-.7;if(!v.lost(n,.25))v.mid(()=>{v.tube(n,'Metal',[.07,r,z],[.085,r,z],r*.56,r*.5,{sides:12});v.fine(()=>{for(let i=0;i<6;i++){const a=i/6*TAU;v.box(n,'Metal',[0,r+Math.sin(a)*r*.5,z+Math.cos(a)*r*.5],[.02,.03,.03],{bevel:.3})}})})}
   // Fork (it steers), handlebar, lamp, front mudguard.
   for(const [,x] of SIDES)v.tube('Fork','Metal',[x*.1,r,.78],[x*.1,1.02,.47],.022,.026,{sides:6});v.tube('Fork','DarkMetal',[-.36,1.08,.44],[.36,1.08,.44],.016,.016,{sides:6});v.tube('Fork','Light',[0,.92,.6],[0,.92,.68],.09,.08,{sides:8});v.box('Fork',pm(2),[0,r*2+.1,.76],[.16,.04,.6],{bevel:.3});
   v.mid(()=>{for(const [,x] of SIDES){v.tube('Fork','Rubber',[x*.26,1.08,.44],[x*.37,1.08,.44],.024,.024,{sides:6});v.tube('Fork','DarkMetal',[x*.3,1.1,.46],[x*.34,1.2,.5],.008,.008,{sides:4});v.box('Fork','DarkMetal',[x*.34,1.22,.5],[.09,.06,.02],{bevel:.3})}v.box('Fork','DarkMetal',[0,1.04,.52],[.2,.1,.08],{bevel:.3});v.box('Fork','paint',[0,.98,.66],[.26,.22,.03],{bevel:.25})});
   // Frame, tank, seat, engine.
   v.ball('Hull',pm(1),[0,.9,.14],[.17,.15,.33],{segments:10,rings:6});v.box('Hull',burnt,[0,.86,-.36],[.3,.1,.62],{bevel:.3});v.box('Hull','DarkMetal',[0,.5,.08],[.3,.36,.44],{bevel:.2});
   v.tube('Hull','DarkMetal',[0,.98,.46],[0,.5,.34],.03,.03,{sides:6});v.tube('Hull','DarkMetal',[0,.78,.3],[0,.76,-.6],.03,.03,{sides:6});for(const [,x] of SIDES)v.tube('Hull','DarkMetal',[x*.09,.42,-.14],[x*.09,r,-.7],.025,.025,{sides:6});
   v.box('Hull',pm(3),[0,r*2+.1,-.72],[.18,.04,.62],{bevel:.3});v.mid(()=>{for(const [,x] of SIDES){v.tube('Hull','Metal',[x*.1,.8,-.42],[x*.1,r+.04,-.66],.02,.02,{sides:5});v.box('Hull','Metal',[x*.2,.36,-.06],[.14,.03,.08],{bevel:.3});v.tube('Hull','DarkMetal',[x*.16,.3,.34],[x*.2,.62,.3],.016,.016,{sides:5})}
    v.fine(()=>{for(let i=0;i<5;i++)v.box('Hull','Metal',[0,.58+i*.05,.2],[.34,.015,.26],{bevel:.2});v.box('Hull','Metal',[0,.26,.06],[.24,.03,.5],{bevel:.2});v.tube('Hull','DarkMetal',[0,.96,.2],[0,1.0,.2],.04,.04,{sides:6});v.tube('Hull','DarkMetal',[-.14,.3,-.2],[-.3,.02,-.1],.012,.012,{sides:4})})});
   // Panniers, rack, jerrycan, scabbard.
   for(const [s,x] of SIDES)if(!v.lost('pannier'+s,.5)){v.box('Hull',burnt,[x*.25,.6,-.68],[.16,.3,.42],{bevel:.2});v.fine(()=>{v.box('Hull','DarkMetal',[x*.335,.62,-.68],[.01,.2,.05],{bevel:.2});v.box('Hull',burnt,[x*.25,.76,-.68],[.17,.04,.44],{bevel:.3})})}
   v.box('Hull','Metal',[0,.84,-.86],[.3,.02,.34],{bevel:.2});v.mid(()=>{jerrycan(v,'Hull',[0,.85,-.86]);v.box('Hull','TailLight',[0,.74,-1.05],[.1,.05,.03],{bevel:.3})});v.fine(()=>{v.box('Hull','DarkMetal',[.2,.84,.02],[.05,.1,.7],{bevel:.3,rotate:[18,0,0]});roll(v,'Hull',[-.16,.96,-.62],[.16,.96,-.62],.07)});
   v.tube('Hull',v.damaged?'Rust':'Metal',[-.17,.36,.2],[-.19,.5,-.9],.035,.045,{sides:7});v.socket('Socket_Exhaust','Hull',[-.19,.51,-.96]);v.socket('Socket_Driver','Hull',[0,.92,-.2]);v.socket('Socket_Passengers','Hull',[0,.92,-.56]);v.socket('Socket_Cargo','Hull',[0,.86,-.86]);
   return [...drive(['Wheel_F','Wheel_B']),steerClip(['Fork'],30)]}},
 {id:'military-quad',name:'Quad militaire',role:'quad',crew:1,passengers:1,silhouette:'quad à quatre gros pneus, porte-bagages avant et arrière chargés, guidon',
  build:v=>{const W=1.25,wr=.3,ww=.26,zs=[.68,-.62],names=running(v,{W,zs,wr,ww,frame:false}),burnt=v.damaged?'Burnt':'Canvas';
   v.prism('Hull',v.damaged?'paint':'Paint1',[[-.92,.5],[.78,.5],[.98,.72],[.62,.96],[.1,.9],[-.2,.8],[-.92,.84]],-.24,.24,{nx:1,cell:.4});v.box('Hull','DarkMetal',[0,.42,.02],[.5,.24,1.3],{bevel:.2});v.box('Hull',burnt,[0,.86,-.45],[.36,.1,.7],{bevel:.3});
   for(const [,x] of SIDES){for(const z of zs){v.box('Hull',v.damaged?(z>0?'Rust':'Burnt'):z>0?'Paint2':'Paint3',[x*.5,.68,z],[.34,.05,.62],{bevel:.25});v.mid(()=>v.box('Hull','paint',[x*.5,.6,z+(z>0?.3:-.3)],[.34,.18,.04],{bevel:.25}))}v.box('Hull','DarkMetal',[x*.36,.36,.03],[.24,.04,.56],{bevel:.2});v.tube('Hull','Light',[x*.2,.74,.94],[x*.2,.74,.99],.06,.055,{sides:8});
    v.mid(()=>{v.tube('Hull','DarkMetal',[x*.3,wr,zs[0]],[x*.2,.6,zs[0]-.05],.02,.02,{sides:5});v.tube('Hull','DarkMetal',[x*.3,wr,zs[1]],[x*.2,.6,zs[1]+.05],.02,.02,{sides:5});v.box('Hull','TailLight',[x*.3,.78,-.93],[.08,.04,.02],{bevel:.3})})}
   v.box('Hull','DarkMetal',[0,.5,1.02],[.7,.2,.06],{bevel:.25});v.mid(()=>{for(const [,x] of SIDES)v.tube('Hull','DarkMetal',[x*.3,.42,1.0],[x*.3,.82,1.06],.018,.018,{sides:5});v.tube('Hull','DarkMetal',[-.3,.82,1.06],[.3,.82,1.06],.018,.018,{sides:5})});
   // Handlebar on its own node, racks and their load.
   v.node('Handlebar','Hull',[0,.94,.36]);v.tube('Handlebar','DarkMetal',[0,.9,.4],[0,1.12,.3],.025,.025,{sides:6});v.tube('Handlebar','DarkMetal',[-.38,1.12,.3],[.38,1.12,.3],.016,.016,{sides:6});v.mid(()=>{for(const [,x] of SIDES)v.tube('Handlebar','Rubber',[x*.28,1.12,.3],[x*.39,1.12,.3],.024,.024,{sides:6});v.box('Handlebar','DarkMetal',[0,1.14,.33],[.16,.08,.06],{bevel:.3})});
   for(const [z0,z1,y] of [[.5,1.0,.98],[-1.02,-.5,.9]]){v.box('Hull','Metal',[0,y,(z0+z1)/2],[.78,.02,z1-z0],{bevel:.2});v.mid(()=>{for(const [,x] of SIDES)v.tube('Hull','Metal',[x*.39,y,z0],[x*.39,y,z1],.014,.014,{sides:4});for(const z of [z0,z1])v.tube('Hull','Metal',[-.39,y+.04,z],[.39,y+.04,z],.014,.014,{sides:4})})}
   if(!v.lost('pack',.5)){v.box('Hull',burnt,[0,1.06,-.76],[.66,.3,.4],{bevel:.3});v.fine(()=>{for(const [,x] of SIDES)v.box('Hull','DarkMetal',[x*.18,1.07,-.76],[.03,.31,.41],{bevel:.2})})}jerrycan(v,'Hull',[.24,.99,.76]);roll(v,'Hull',[-.36,1.07,.62],[.04,1.07,.62],.08);crate(v,'Hull',[-.16,.99,.84],[.34,.16,.22],'paint');
   v.fine(()=>{for(const [,x] of SIDES){v.box('Hull','Metal',[x*.36,.34,.03],[.26,.015,.6],{bevel:.2});v.tube('Hull','DarkMetal',[x*.24,.5,.3],[x*.24,.5,-.3],.03,.03,{sides:6})}v.box('Hull','DarkMetal',[0,.92,.2],[.14,.03,.14],{bevel:.3});v.box('Hull','Insignia',[0,.905,.62],[.14,.01,.14],{bevel:.1})});
   v.tube('Hull',v.damaged?'Rust':'Metal',[-.16,.42,-.3],[-.2,.56,-.98],.035,.045,{sides:7});v.socket('Socket_Exhaust','Hull',[-.2,.57,-1.04]);v.socket('Socket_Driver','Hull',[0,.92,-.3]);v.socket('Socket_Passengers','Hull',[0,.92,-.62]);v.socket('Socket_Cargo','Hull',[0,.92,-.76]);
   return [...drive(names),{name:'Steer',duration:3,loop:true,tracks:['Steer_L','Steer_R','Handlebar'].map(n=>swing(n,'y',[[0,0],[.25,26],[.5,0],[.75,-26],[1,0]]))}]}},
 {id:'transport-truck',name:'Camion de transport',role:'transport',crew:2,passengers:16,silhouette:'6×6 à capot, plateau bâché sur arceaux, ridelle arrière',
  build:v=>{const t=bonnetTruck(v),{y,z0,z1}=t.deck;bed(v,{W:t.W,z0,z1,y,side:.55});tilt(v,{W:t.W,z0:z0+.02,z1:z1-.08,y:y+.55,h:1.5});
   v.mid(()=>{for(const [,x] of SIDES)if(!v.lost('benchT'+x,.5))v.box('Hull','Wood',[x*.95,y+.45,(z0+z1)/2],[.36,.05,z1-z0-.4],{bevel:.15})});spare(v,'Hull',[-t.W/2+.12,.82,-.72],[-t.W/2+.3,.82,-.72],.5);jerrycan(v,'Hull',[t.W/2-.14,1.0,.48]);shovel(v,'Hull',[-t.W/2-.02,1.6,-3.2],[-t.W/2-.02,1.6,-2.3]);aerials(v,[[-1.05,2.62,.7]],1.4);
   v.fine(()=>{v.box('Hull','Insignia',[0,1.84,2.75],[.4,.01,.4],{bevel:.1});for(const [,x] of SIDES)v.box('Hull','Insignia',[x*(t.W/2-.035),1.4,1.2],[.012,.24,.24],{bevel:.1})});v.socket('Socket_Passengers','Hull',[0,y+.5,(z0+z1)/2]);
   return [...drive(t.names),steerClip(),openClip('DoorsOpen',t.doors),openClip('TailgateOpen',[['Tailgate',-92]],'x',1.2)]}},
 {id:'tanker-truck',name:'Camion-citerne',role:'tanker',crew:2,silhouette:'6×6 à cabine avancée, longue citerne cylindrique à passerelle et trous d\'homme, armoire de pompe et dévidoir à l\'arrière',
  build:v=>{const t=cabOverTruck(v,{zs:[2.75,-1.3,-2.6],zf:3.8,zr:-3.85}),{y,z0,z1}=t.deck,R=.98,cy=y+.12+R,a=z0+.75,b=z1-.05,n=5;
   v.box('Hull','DarkMetal',[0,y-.02,(z0+z1)/2],[t.W-.5,.14,z1-z0],{bevel:.1});for(let i=0;i<n;i++)v.tube('Hull','paint',[0,cy,a+(b-a)*i/n],[0,cy,a+(b-a)*(i+1)/n],R,R,{sides:16,capStart:false,capEnd:false});for(const z of [a,b])v.ball('Hull','paint',[0,cy,z],[R,R,.22],{segments:16,rings:5});
   v.mid(()=>{for(let i=0;i<=n;i++)v.tube('Hull','DarkMetal',[0,cy,a+(b-a)*i/n-.03],[0,cy,a+(b-a)*i/n+.03],R+.02,R+.02,{sides:16,capStart:false,capEnd:false});for(const [,x] of SIDES)for(const z of [a+.5,(a+b)/2,b-.5])v.box('Hull','DarkMetal',[x*.6,y+.2,z],[.24,.36,.2],{bevel:.2})});
   // Catwalk, manholes, ladder, side lockers.
   v.box('Hull','Metal',[0,cy+R+.03,(a+b)/2],[.6,.04,b-a-.3],{bevel:.15});for(const [i,z] of [a+.9,(a+b)/2,b-.9].entries()){v.node('Manhole'+(i+1),'Hull',[0,cy+R+.14,z-.24]);v.tube('Hull','DarkMetal',[0,cy+R+.04,z],[0,cy+R+.14,z],.27,.27,{sides:10});v.tube('Manhole'+(i+1),'paint',[0,cy+R+.14,z],[0,cy+R+.18,z],.29,.26,{sides:10})}
   v.mid(()=>{for(const [,x] of SIDES){v.tube('Hull','Metal',[x*.3,cy+R+.3,a+.3],[x*.3,cy+R+.3,b-.3],.016,.016,{sides:4});for(let i=0;i<5;i++){const z=a+.3+(b-a-.6)*i/4;v.tube('Hull','Metal',[x*.3,cy+R+.04,z],[x*.3,cy+R+.3,z],.014,.014,{sides:4})}v.box('Hull','paint',[x*(t.W/2-.24),y-.36,-.1],[.4,.5,1.0],{bevel:.15})}});
   v.fine(()=>{for(const x of [-.2,.2])v.tube('Hull','Metal',[t.W/2-.3+x*.0,y,a+.4+x],[t.W/2-.62,cy+R,a+.4+x],.016,.016,{sides:4});for(let i=0;i<5;i++)v.tube('Hull','Metal',V.lerp([t.W/2-.3,y,a+.2],[t.W/2-.62,cy+R,a+.2],(i+.5)/5),V.lerp([t.W/2-.3,y,a+.6],[t.W/2-.62,cy+R,a+.6],(i+.5)/5),.014,.014,{sides:4});
    for(const [,x] of SIDES)v.box('Hull','Insignia',[x*(R+.004),cy,(a+b)/2],[.012,.3,.8],{bevel:.1})});
   // Pump cabinet, hose reel on its own node, valves.
   v.box('Hull','paint',[0,y+.6,z0+.34],[t.W-.2,1.2,.62],{bevel:.08});v.node('HoseReel','Hull',[.6,y+.62,z0+.02]);v.tube('HoseReel','DarkMetal',[.6,y+.62,z0+.03],[.6,y+.62,z0-.16],.3,.3,{sides:12});v.mid(()=>{v.tube('HoseReel','Rubber',[.6,y+.62,z0-.02],[.6,y+.62,z0-.12],.36,.36,{sides:12});v.box('HoseReel','Metal',[.6,y+.62,z0-.17],[.06,.5,.02],{bevel:.2})});
   v.mid(()=>{for(const [i,x] of [-.75,-.4,-.05].entries()){v.tube('Hull','Metal',[x,y+.4,z0+.03],[x,y+.4,z0-.1],.06,.07,{sides:8});v.fine(()=>{v.tube('Hull','TailLight',[x,y+.62,z0-.02],[x,y+.62,z0-.04],.07,.07,{sides:8});void i})}v.box('Hull','Glass',[-.4,y+.92,z0+.025],[.5,.2,.02],{bevel:.15})});v.socket('Socket_Hose','Hull',[.6,y+.3,z0-.2]);v.socket('Socket_Cargo','Hull',[0,cy,(a+b)/2]);
   return [...drive(t.names),steerClip(),openClip('DoorsOpen',t.doors),{name:'HoseUnreel',duration:2,loop:true,tracks:[{node:'HoseReel',rotation:Array.from({length:9},(_,i)=>[i/8,[0,0,+Math.sin(i*PI/8).toFixed(6),+Math.cos(i*PI/8).toFixed(6)]])}]},openClip('ManholesOpen',[['Manhole1',-95],['Manhole2',-95],['Manhole3',-95]],'x')]}},
 {id:'military-ambulance',name:'Ambulance militaire',role:'ambulance',crew:2,passengers:4,materials:{MedicMark:{color:'#2f8f5b',roughness:.7}},silhouette:'4×4 à capot, cellule sanitaire haute à deux portes arrière, marquage médical, rampe lumineuse',
  build:v=>{const W=2.3,wr=.47,ww=.32,zs=[1.8,-1.55],names=running(v,{W,zs,wr,ww});for(const [,x] of SIDES){fender(v,x,zs[0],W,wr,ww);fender(v,x,zs[1],W,wr,ww,{mat:'DarkMetal'})}
   const doors=cab(v,{W:W-.14,zb:.4,zc:1.55,zf:2.9,y0:.76,belt:1.42,H:2.02,bh:1.4,ws:.3});ends(v,{W,zf:2.9,zr:-2.92,y:.68,tail:.98});boxBody(v,{W,z0:-2.88,z1:.38,y0:.88,y1:2.78});
   // Medical marking: a green cross on a white field, both sides, roof and rear doors.
   const mark=(node,c,axis,s=.62)=>{if(v.damaged)return;const t=.012,flat=d=>axis==='x'?[t+d,s,s]:axis==='y'?[s,t+d,s]:[s,s,t+d],bar=(a,b,d)=>axis==='x'?[t+d,a,b]:axis==='y'?[a,t+d,b]:[a,b,t+d];v.box(node,'Insignia',c,flat(0),{bevel:.05});v.box(node,'MedicMark',c,bar(s*.72,s*.24,.012),{bevel:.05});v.box(node,'MedicMark',c,bar(s*.24,s*.72,.012),{bevel:.05})};
   for(const [,x] of SIDES)mark('Hull',[x*(W/2+.004),1.9,-1.9],'x');mark('Hull',[0,2.785,-1.3],'y',.8);mark('RearDoor_L',[W*.25,1.3,-2.91],'z',.4);mark('RearDoor_R',[-W*.25,1.3,-2.91],'z',.4);
   v.box('Hull','DarkMetal',[0,2.07,.85],[1.2,.1,.24],{bevel:.25});for(const [,x] of SIDES)v.box('Hull','Light',[x*.4,2.08,.85],[.34,.11,.2],{bevel:.3});
   v.mid(()=>{for(const [,x] of SIDES){v.box('Hull','Glass',[x*(W/2+.004),2.1,-.5],[.02,.4,.7],{bevel:.15});v.box('Hull','paint',[x*(W/2-.2),2.84,-1.3],[.3,.1,1.6],{bevel:.25})}v.box('Hull','paint',[W/2+.012,1.6,-.5],[.03,1.3,.8],{bevel:.08});v.box('Hull','Metal',[0,.62,-3.02],[1.5,.05,.3],{bevel:.2});v.tube('Hull','paint',[0,2.78,-2.2],[0,2.9,-2.2],.2,.16,{sides:8})});
   v.fine(()=>{v.box('Hull','DarkMetal',[W/2+.03,1.5,-.8],[.02,.05,.12],{bevel:.3});for(const [,x] of SIDES)v.box('Hull','Light',[x*(W/2-.2),2.7,-2.89],[.2,.08,.03],{bevel:.3});v.box('Hull','Metal',[-W/2-.03,1.3,-1.4],[.05,.06,1.9],{bevel:.3})});aerials(v,[[.9,2.78,.1]],1.2);
   v.socket('Socket_Passengers','Hull',[0,1.2,-1.3]);v.socket('Socket_Stretcher','Hull',[.5,1.1,-1.3]);v.socket('Socket_Cargo','Hull',[0,.94,-1.3]);exhaust(v,[W/2-.3,.5,-.6],[W/2-.02,.5,-1.0]);
   return [...drive(names),steerClip(),openClip('DoorsOpen',doors),rearDoors()]}},
 {id:'armored-jeep',name:'Jeep blindée',role:'armored-jeep',crew:3,passengers:2,silhouette:'4×4 trapue à plaques rapportées, vitres en meurtrières, tourelleau à mitrailleuse, roue de secours à l\'arrière',
  build:v=>{const W=2.25,wr=.5,ww=.34,zs=[1.5,-1.35],names=running(v,{W,zs,wr,ww});for(const [,x] of SIDES)for(const z of zs)fender(v,x,z,W,wr,ww);
   const doors=cab(v,{W:W-.1,zb:-2.05,zc:.95,zf:2.3,y0:.8,belt:1.5,H:2.08,bh:1.42,ws:.36,slit:true,doors:2,doorLen:1.05});ends(v,{W,zf:2.3,zr:-2.12,y:.72,tail:1.2});
   // Bolt-on plates, armoured louvres, wheel-arch plates.
   v.box('Hull','paint',[0,1.14,2.34],[W*.62,.62,.05],{bevel:.12});v.mid(()=>{for(let i=0;i<4;i++)v.box('Hull','DarkMetal',[0,.92+i*.14,2.375],[W*.5,.05,.03],{bevel:.2,rotate:[30,0,0]});for(const [,x] of SIDES){v.box('Hull','paint',[x*(W/2-.02),1.22,-1.6],[.04,.5,.8],{bevel:.12});v.box('Hull','paint',[x*.6,1.47,1.6],[.5,.03,1.0],{bevel:.12})}});
   v.box('Hull','paint',[0,1.3,-2.08],[W*.8,.9,.05],{bevel:.1});spare(v,'Hull',[0,1.4,-2.11],[0,1.4,-2.28],.48);cupola(v,{x:0,y:2.08,z:-.5});
   v.mid(()=>{for(const [,x] of SIDES){v.box('Hull','paint',[x*.62,2.11,-1.5],[.6,.04,.7],{bevel:.2});v.box('Hull','Glass',[x*(W/2-.03),1.78,-1.72],[.03,.2,.4],{bevel:.2})}v.tube('Hull','DarkMetal',[0,1.5,2.2],[0,2.5,1.75],.02,.02,{sides:5})});jerrycan(v,'Hull',[.82,1.0,-2.2]);jerrycan(v,'Hull',[-.82,1.0,-2.2]);shovel(v,'Hull',[1.16,1.3,-1.9],[1.16,1.3,-1.0]);roll(v,'Hull',[-.5,2.2,-1.75],[.5,2.2,-1.75],.09);aerials(v,[[.9,2.08,-1.8],[-.9,2.08,-1.8]],1.8);
   v.fine(()=>{for(const [,x] of SIDES){for(const z of [.6,-.5,-1.6])for(const y of [.95,1.4])v.box('Hull','Metal',[x*(W/2+.0),y,z],[.03,.04,.04],{bevel:.3});v.box('Hull','Metal',[x*(W/2+.02),.66,-.1],[.2,.04,1.7],{bevel:.2})}v.box('Hull','Insignia',[0,1.475,1.6],[.3,.01,.3],{bevel:.1});for(const x of [-.5,.5])v.box('Hull','Metal',[x,1.5,2.36],[.06,.1,.05],{bevel:.3})});
   v.socket('Socket_Passengers','Hull',[0,1.3,-1.4]);v.socket('Socket_Gunner','Hull',[0,1.4,-.5]);exhaust(v,[W/2-.3,.55,-1.0],[W/2-.02,.55,-1.5]);
   return [...drive(names),steerClip(),openClip('DoorsOpen',doors),...turretClips(1.2,{node:'Cupola',elev:[-8,40]}),hatchClip(['Hatch_Commander'])]}},
 {id:'military-pickup',name:'Pickup militaire',role:'pickup',crew:2,passengers:3,silhouette:'pickup double cabine, mitrailleuse lourde sur affût dans la benne, arceau, ridelle arrière',
  build:v=>{const W=1.95,wr=.4,ww=.27,zs=[1.62,-1.55],names=running(v,{W,zs,wr,ww});for(const [,x] of SIDES)fender(v,x,zs[0],W,wr,ww);
   const doors=cab(v,{W:W-.06,zb:-.42,zc:1.42,zf:2.62,y0:.62,belt:1.2,H:1.74,bh:1.18,ws:.42,doors:2,doorLen:.84});ends(v,{W,zf:2.62,zr:-2.66,y:.56,tail:.92});bed(v,{W,z0:-2.62,z1:-.46,y:.84,side:.46,head:.5});
   for(const [,x] of SIDES){v.prism('Hull','paint',[[-2.62,.62],[-.46,.62],[-.46,.84],[-2.62,.84]],x*W/2-(x>0?.2:0),x*W/2+(x>0?0:.2),{nx:1});v.box('Hull','paint',[x*(W/2-.13),wr*2+.07,zs[1]],[.3,.05,1.0],{bevel:.25})}
   // Roll bar with lamps, the gun on its pintle, ammunition, stowage.
   for(const [,x] of SIDES)v.tube('Hull','DarkMetal',[x*(W/2-.08),1.3,-.62],[x*(W/2-.14),1.92,-.62],.035,.035,{sides:6});v.tube('Hull','DarkMetal',[-W/2+.14,1.92,-.62],[W/2-.14,1.92,-.62],.035,.035,{sides:6});v.mid(()=>{for(const x of [-.5,-.17,.17,.5])v.tube('Hull','Light',[x,2.0,-.62],[x,2.0,-.56],.07,.065,{sides:8});for(const [,x] of SIDES)v.tube('Hull','DarkMetal',[x*(W/2-.14),1.9,-.62],[x*(W/2-.08),1.3,-1.3],.028,.028,{sides:5})});
   pintle(v,{p:[0,.85,-1.5],h:1.12,len:1.36});crate(v,'Hull',[.55,.85,-2.2],[.5,.3,.36],'paint');crate(v,'Hull',[-.56,.85,-2.15],[.44,.24,.6]);jerrycan(v,'Hull',[.72,.85,-.8]);roll(v,'Hull',[-.75,.96,-1.3],[-.75,.96,-.6],.1);spare(v,'Hull',[-.3,.9,-.82],[.3,.9,-.82],.2);aerials(v,[[.85,1.72,-.3]],1.6);
   v.fine(()=>{v.box('Hull','Metal',[0,.62,-2.76],[1.2,.04,.2],{bevel:.2});for(const [,x] of SIDES)v.box('Hull','Metal',[x*(W/2+.02),.5,.4],[.16,.04,1.6],{bevel:.2});v.box('Hull','Insignia',[0,1.19,2.0],[.3,.01,.3],{bevel:.1});v.box('Hull','DarkMetal',[0,.66,2.72],[.6,.3,.04],{bevel:.2})});
   v.socket('Socket_Passengers','Hull',[0,1.1,-.1]);exhaust(v,[W/2-.3,.42,-1.6],[W/2-.24,.42,-2.6],.035);
   return [...drive(names),steerClip(),openClip('DoorsOpen',doors),openClip('TailgateOpen',[['Tailgate',-92]],'x'),...turretClips(1.36,{node:'Mount',elev:[-8,30]})]}},
 {id:'mrap',name:'MRAP',role:'mrap',crew:2,passengers:8,silhouette:'haut sur roues, coque en V sous une caisse blindée, petites vitres épaisses, tourelleau, porte arrière à marchepied',
  build:v=>{const W=2.7,wr=.62,ww=.42,zs=[1.95,-1.75],names=running(v,{W,zs,wr,ww}),z0=-3.05,w=1.3;for(const [,x] of SIDES)for(const z of zs)fender(v,x,z,W,wr,ww,{len:wr*2.4});
   // V-shaped belly: narrow at the bottom, the full width at the floor.
   const c=[0,.95,-1],wb=.5,yb=.58,yt=1.3;for(const x of [-1,1])v.quad('Hull','paint',[x*wb,yb,z0],[x*wb,yb,1.2],[x*w,yt,1.2],[x*w,yt,z0],c,{nu:4});v.quad('Hull','DarkMetal',[-wb,yb,z0],[wb,yb,z0],[wb,yb,1.2],[-wb,yb,1.2],c);for(const z of [z0,1.2])v.quad('Hull','paint',[-wb,yb,z],[wb,yb,z],[w,yt,z],[-w,yt,z],c);
   v.prism('Hull','paint',[[z0,1.3],[1.2,1.3],[1.2,2.0],[.72,2.78],[z0+.12,2.78],[z0,2.5]],-w,w,{nx:3,cell:.8});v.prism('Hull','paint',[[1.2,1.2],[3.15,1.2],[3.15,1.78],[2.95,1.95],[1.2,2.02]],-1.05,1.05,{nx:2,cell:.7});
   v.box('Hull','DarkMetal',[0,1.52,3.16],[1.2,.5,.04],{bevel:.15});v.fine(()=>{for(let i=0;i<4;i++)v.box('Hull','Metal',[0,1.34+i*.12,3.185],[1.1,.04,.02],{bevel:.2})});for(const [,x] of SIDES){v.box('Hull','Light',[x*.82,1.6,3.16],[.22,.18,.04],{bevel:.3});v.mid(()=>v.box('Hull','DarkMetal',[x*.82,1.6,3.175],[.26,.03,.03],{bevel:.2}))}
   ends(v,{W,zf:3.15,zr:z0-.02,y:.9,tail:1.6});const n=V.mul(V.norm([0,.48,.78]),.014),at=(t,x)=>V.add([x,2.0+t*.78,1.2-t*.48],n);for(const [,x] of SIDES)v.quad('Hull','Glass',at(.18,x*.06),at(.18,x*(w-.16)),at(.82,x*(w-.16)),at(.82,x*.06),[0,2,0]);
   // Doors, thick side windows with their frames, rear door and its step.
   for(const [s,x] of SIDES){door(v,'Door_'+s,x,{w,y0:1.3,belt:2.02,H:2.7,zh:1.05,len:1.1,lean:.3,slit:true});v.mid(()=>{for(const z of [-.75,-1.6,-2.45]){v.box('Hull','DarkMetal',[x*(w+.01),2.3,z],[.04,.42,.6],{bevel:.15});v.box('Hull','Glass',[x*(w+.025),2.3,z],[.03,.3,.46],{bevel:.15})}v.box('Hull','paint',[x*(w-.15),1.02,.1],[.34,.44,1.5],{bevel:.12});v.box('Hull','Metal',[x*(w+.02),.92,1.0],[.24,.04,.5],{bevel:.2})})}
   v.node('RearDoor','Hull',[.55,1.3,z0]);if(!v.lost('RearDoor',.4)){v.box('RearDoor','paint',[0,1.95,z0-.03],[1.1,1.3,.06],{bevel:.08});v.mid(()=>{v.box('RearDoor','Glass',[0,2.3,z0-.065],[.4,.26,.02],{bevel:.2});v.box('RearDoor','DarkMetal',[-.42,1.9,z0-.07],[.05,.3,.03],{bevel:.3})})}
   v.box('Hull','Metal',[0,.95,z0-.22],[1.2,.05,.36],{bevel:.2});v.mid(()=>{for(const x of [-.55,.55])v.box('Hull','DarkMetal',[x,1.12,z0-.2],[.04,.36,.04],{bevel:.2})});cupola(v,{x:0,y:2.78,z:-.6});
   v.mid(()=>{for(const [,x] of SIDES){v.box('Hull','paint',[x*.62,2.81,-2.0],[.62,.05,.8],{bevel:.2});v.box('Hull','paint',[x*(w-.2),2.9,-1.3],[.34,.22,1.6],{bevel:.2})}v.tube('Hull','DarkMetal',[0,2.0,3.05],[0,3.2,2.45],.022,.022,{sides:5});v.box('Hull','DarkMetal',[0,2.84,.3],[.5,.14,.4],{bevel:.25})});aerials(v,[[1.1,2.78,-2.7],[-1.1,2.78,-2.7]],1.8);
   v.fine(()=>{for(const [,x] of SIDES){for(const z of [.4,-.4,-1.2,-2.0,-2.8])for(const y of [1.45,2.6])v.box('Hull','Metal',[x*(w+.005),y,z],[.03,.04,.04],{bevel:.3});v.box('Hull','Light',[x*1.0,2.74,.9],[.2,.06,.04],{bevel:.3})}v.box('Hull','Insignia',[0,2.025,2.1],[.34,.01,.34],{bevel:.1});for(const x of [-.6,.6])v.box('Hull','Metal',[x,1.0,3.3],[.08,.14,.08],{bevel:.3})});
   v.socket('Socket_Driver','Hull',[.65,1.8,.4]);v.socket('Socket_Commander','Hull',[-.65,1.8,.4]);v.socket('Socket_Passengers','Hull',[0,1.7,-1.6]);v.socket('Socket_Gunner','Hull',[0,2.0,-.6]);
   v.tube('Hull',v.damaged?'Rust':'DarkMetal',[-w-.06,1.4,1.0],[-w-.06,2.95,.85],.06,.07,{sides:8});v.socket('Socket_Exhaust','Hull',[-w-.06,3.0,.85]);
   return [...drive(names),steerClip(),openClip('DoorsOpen',[['Door_L',-62],['Door_R',62],['RearDoor',-100]]),...turretClips(1.2,{node:'Cupola',elev:[-8,40]}),hatchClip(['Hatch_Commander'])]}},
 {id:'supply-truck',name:'Camion de ravitaillement',role:'supply',crew:2,silhouette:'8×8 à cabine avancée, long plateau à ridelles basses chargé de caisses et de fûts, grue de chargement derrière la cabine',
  build:v=>{const t=cabOverTruck(v,{zs:[3.05,1.8,-1.5,-2.75],zf:4.05,zr:-3.95}),{y,z0,z1}=t.deck;bed(v,{W:t.W,z0,z1:z1-.75,y,side:.3,head:.9});const cz=z1-.36;
   // Loading crane: the column turns, the boom lifts.
   v.box('Hull','DarkMetal',[0,y+.08,cz],[1.3,.36,.6],{bevel:.15});v.node('CraneBase','Hull',[0,y+.26,cz]);v.tube('CraneBase','paint',[0,y+.26,cz],[0,y+1.75,cz],.15,.12,{sides:10});v.mid(()=>v.tube('CraneBase','DarkMetal',[0,y+.26,cz],[0,y+.36,cz],.24,.22,{sides:10}));
   v.node('CraneBoom','CraneBase',[0,y+1.7,cz],v.damaged?[-.2,0,0,.98]:null);v.box('CraneBoom','paint',[0,y+1.72,cz-1.6],[.2,.24,3.4],{bevel:.15});v.box('CraneBoom','DarkMetal',[0,y+1.72,cz-3.45],[.14,.18,.5],{bevel:.15});
   v.mid(()=>{v.tube('CraneBoom','Metal',[.14,y+1.0,cz-.1],[.14,y+1.66,cz-1.3],.045,.035,{sides:6});v.tube('CraneBoom','Metal',[0,y+1.6,cz-3.6],[0,y+1.15,cz-3.6],.012,.012,{sides:4});v.box('CraneBoom','Metal',[0,y+1.08,cz-3.6],[.08,.14,.06],{bevel:.3})});v.socket('Socket_Hook','CraneBoom',[0,y+1.0,cz-3.6]);
   // The load: crates, drums, pallets, jerrycans under a net.
   const f=y+.01;crate(v,'Hull',[.6,f,z0+.7],[1.0,.7,1.1]);crate(v,'Hull',[-.62,f,z0+.6],[.9,.5,.9],'paint');crate(v,'Hull',[.55,f,z0+2.0],[1.1,.55,1.2],'paint');crate(v,'Hull',[.5,f+.55,z0+2.0],[.8,.4,.8]);
   for(const [x,z] of [[-.85,z0+1.75],[-.25,z0+1.75],[-.85,z0+2.38]])drum(v,'Hull',[x,f,z]);for(let i=0;i<2;i++)jerrycan(v,'Hull',[-.9+i*.2,f,z0+3.25]);crate(v,'Hull',[.5,f,z0+3.4],[1.2,.6,.9]);
   spare(v,'Hull',[-t.W/2+.1,.85,-.3],[-t.W/2+.3,.85,-.3],.5);aerials(v,[[-1.0,2.92,2.6]],1.4);
   v.fine(()=>{v.box('Hull','Insignia',[0,2.0,4.07],[.36,.36,.012],{bevel:.1});for(const [,x] of SIDES)v.box('Hull','Insignia',[x*(t.W/2-.02),1.7,3.2],[.012,.24,.24],{bevel:.1})});
   return [...drive(t.names),steerClip(),openClip('DoorsOpen',t.doors),openClip('TailgateOpen',[['Tailgate',-92]],'x'),{name:'CraneTurn',duration:6,loop:true,tracks:[swing('CraneBase','y',[[0,0],[.25,70],[.5,0],[.75,-70],[1,0]])]},{name:'CraneLift',duration:3,loop:false,tracks:[swing('CraneBoom','x',[[0,0],[1,34]])]}]}},
 {id:'workshop-truck',name:'Camion-atelier',role:'workshop',crew:3,silhouette:'6×6 à capot portant un atelier en caisson : volets latéraux relevables sur les établis, groupe électrogène et projecteur sur le toit',
  build:v=>{const t=bonnetTruck(v),{y,z0,z1}=t.deck,W=t.W,w=W/2,top=y+1.95,zm=(z0+z1)/2;boxBody(v,{W,z0,z1,y0:y,y1:top,rearDoors:false});
   // Side shutters hinged at the top (they open into awnings) over a bench, shelves and a tool board.
   for(const [s,x] of SIDES){const name='Shutter_'+s;v.box('Hull','Hole',[x*(w+.004),y+1.12,zm],[.012,.95,z1-z0-.8],{bevel:.05});v.node(name,'Hull',[x*(w+.03),y+1.62,zm]);if(!v.lost(name,.5)){v.box(name,'paint',[x*(w+.035),y+1.12,zm],[.04,1.0,z1-z0-.7],{bevel:.06});v.mid(()=>{for(const dz of [-1,1])v.box(name,'DarkMetal',[x*(w+.06),y+.68,zm+dz*1.2],[.03,.06,.2],{bevel:.3})})}
    v.mid(()=>{v.box('Hull','Metal',[x*(w+.02),y+.72,zm],[.05,.04,z1-z0-.9],{bevel:.2});for(let i=0;i<5;i++)v.box('Hull',i%2?'Metal':'DarkMetal',[x*(w+.012),y+1.0+((i*7)%3)*.2,z0+.8+i*.62],[.02,.3,.36],{bevel:.15})});
    v.fine(()=>{for(let i=0;i<6;i++)v.box('Hull','Metal',[x*(w+.014),y+1.45,z0+.7+i*.5],[.016,.18,.04],{bevel:.3});v.box('Hull','Wood',[x*(w+.016),y+.8,zm+.9],[.02,.1,.5],{bevel:.2})})}
   // Rear door on its own node, steps, bottles, vice; generator, lamp mast and ventilator on the roof.
   v.node('RearDoor','Hull',[.5,y,z0]);if(!v.lost('RearDoor',.4)){v.box('RearDoor','paint',[0,y+.95,z0-.025],[1.0,1.7,.05],{bevel:.08});v.mid(()=>{v.box('RearDoor','Glass',[0,y+1.4,z0-.055],[.4,.3,.02],{bevel:.2});v.box('RearDoor','DarkMetal',[-.38,y+.9,z0-.06],[.05,.3,.03],{bevel:.3})})}
   v.mid(()=>{for(let i=0;i<3;i++)v.box('Hull','Metal',[0,y-.25-i*.26,z0-.2-i*.18],[.9,.04,.26],{bevel:.2});for(const x of [-1.0,-.78]){v.tube('Hull','paint',[x,y+.05,z0-.14],[x,y+1.1,z0-.14],.1,.1,{sides:8});v.fine(()=>v.tube('Hull','Metal',[x,y+1.1,z0-.14],[x,y+1.22,z0-.14],.03,.04,{sides:6}))}v.box('Hull','DarkMetal',[.95,y+.2,z0-.14],[.3,.4,.24],{bevel:.2})});
   v.box('Hull','paint',[.3,top+.3,z1-.8],[1.3,.6,1.1],{bevel:.12});v.mid(()=>{v.box('Hull','DarkMetal',[.3,top+.3,z1-.24],[1.1,.4,.03],{bevel:.15});v.tube('Hull','DarkMetal',[.75,top+.6,z1-1.1],[.75,top+.85,z1-1.1],.05,.06,{sides:7});v.tube('Hull','paint',[-.6,top,z0+1.2],[-.6,top+.16,z0+1.2],.3,.26,{sides:10});v.box('Hull','paint',[.4,top+.12,z0+.9],[.8,.24,.7],{bevel:.2})});
   v.node('LampMast','Hull',[-.9,top,z1-.5]);v.tube('LampMast','DarkMetal',[-.9,top,z1-.5],[-.9,top+1.3,z1-.5],.035,.03,{sides:6});if(!v.lost('lamp',.6)){v.box('LampMast','DarkMetal',[-.9,top+1.36,z1-.5],[.5,.2,.14],{bevel:.25});for(const x of [-1.03,-.77])v.box('LampMast','Light',[x,top+1.36,z1-.42],[.2,.15,.03],{bevel:.3})}
   spare(v,'Hull',[-.3,top+.02,z0+2.5],[-.3,top+.2,z0+2.5],.5);jerrycan(v,'Hull',[W/2-.14,1.0,.48]);aerials(v,[[-1.05,2.62,.7]],1.4);v.fine(()=>{v.box('Hull','Insignia',[0,1.84,2.75],[.4,.01,.4],{bevel:.1});for(const [,x] of SIDES)v.tube('Hull','Metal',[x*.9,top+.02,z0+.3],[x*.9,top+.02,z1-1.6],.02,.02,{sides:4})});
   v.socket('Socket_Workbench','Hull',[w+.6,y+.72,zm]);v.socket('Socket_Passengers','Hull',[0,y+.6,zm]);v.socket('Socket_Cargo','Hull',[0,y+.02,zm]);v.socket('Socket_Lamp','LampMast',[-.9,top+1.36,z1-.4]);
   return [...drive(t.names),steerClip(),openClip('DoorsOpen',[...t.doors,['RearDoor',-110]]),{name:'ShuttersOpen',duration:1.4,loop:false,tracks:[swing('Shutter_L','z',[[0,0],[1,96]]),swing('Shutter_R','z',[[0,0],[1,-96]])]},{name:'LampSweep',duration:6,loop:true,tracks:[swing('LampMast','y',[[0,0],[.25,60],[.5,0],[.75,-60],[1,0]])]}]}},
];
// Shared with the structures (structures.mjs).
export {pintle,jerrycan,crate,drum,roll};
export {cabOverTruck,bonnetTruck,running,steerClip,openClip,fender};
