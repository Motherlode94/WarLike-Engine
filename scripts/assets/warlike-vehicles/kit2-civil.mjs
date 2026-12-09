// WarLike Originals · Kit 2: the five civil vehicles that no lot of the collection covers yet, drawn for the Kit 2
// itself: a city bus, a refuse truck, a bicycle, a rowing boat and a log raft. Fictional, no brand, no livery.
// Convention: metres, +Y up, +Z forward, origin on the ground (or on the water line) at the centre of the vehicle.
// Wheels, steering, doors, tailgate, bin lifter, crank, oars, rudder and sail are separate nodes on their pivots.
import {PI,V,spin,swing,quat} from './kit.mjs';
import {P,metal,cube,setup,T,wheels,cab,chassis,drive,steer,open,G,LOGISTICS_MATERIALS} from './logistics.mjs';
export const KIT2_CIVIL_MATERIALS={...LOGISTICS_MATERIALS,Chrome:{color:'#d4d7da',metallic:.95,roughness:.15},Seat:{color:'#232325',roughness:.9},Plank:{color:'#a9814f',roughness:.85},Bark:{color:'#5a4430',roughness:.95},Rope:{color:'#c9b98a',roughness:.95},Sail:{color:'#d8cfb4',roughness:.95}};
const SIDES=[['L',1],['R',-1]],lerp=(a,b,t)=>a+(b-a)*t,rad=d=>d*PI/180;
// ---------------------------------------------------------------- City bus
function cityBus(v){setup(v);const W=2.55,L=11.1,zf=L/2,zr=-zf,f=.36,H=3.0,hw=W/2,r=.5,belt=1.3,body=P(v,1),zs=[zf-2.35,zr+3.0];
 // One-box body: raked nose, flat tail; the lower skirt is Paint3, the waist band Paint2.
 v.prism('Hull',body,[[zr,f],[zf-.1,f],[zf,f+.5],[zf-.04,belt],[zf-.3,H-.12],[zf-.55,H],[zr+.1,H],[zr,H-.2]],-hw,hw,{nx:1,cell:9});
 for(const [,k] of SIDES){v.panel('Hull',P(v,2),[k*(hw+.006),belt-.14,0],[.02,.24,L-.5]);v.panel('Hull',P(v,3),[k*(hw+.006),f+.2,0],[.02,.4,L-.3]);for(const z of zs)v.panel('Hull','Hole',[k*(hw+.004),(f+r*2+.14)/2,z],[.012,r*2+.14-f,r*2.5])}
 // Glazing: windscreen, rear window, a band of side windows split by pillars.
 v.panel('Hull','Glass',[0,(belt+H-.12)/2+.02,zf-.165],[W*.9,.02,1.72],[81,0,0]);v.panel('Hull','Glass',[0,H-.75,zr-.006],[W*.78,.8,.02]);
 const doors=[],dz=[zf-1.25,zr+4.6],bays=9,z0=zf-.75,z1=zr+.5,bw=(z0-z1)/bays;
 for(const [,k] of SIDES)for(let i=0;i<bays;i++){const z=z0-(i+.5)*bw;if(k<0&&dz.some(d=>Math.abs(d-z)<.75))continue;v.panel('Hull','Glass',[k*(hw+.008),(belt+H-.3)/2+.04,z],[.02,H-.42-belt,bw-.1])}
 // Two double doors on the kerb side (the right, -X), each leaf on its own hinge.
 dz.forEach((z,i)=>{for(const [e,s] of [['A',1],['B',-1]]){const n='Door_'+(i+1)+e,hz=z+s*.62;v.node(n,'Hull',[-hw,f,hz]);doors.push([n,s*-82]);if(v.lost(n,.3))continue;
   v.panel(n,body,[-(hw+.014),(f+.1+belt)/2,hz-s*.31],[.026,belt-f-.1,.6]);v.panel(n,'Glass',[-(hw+.016),(belt+H-.5)/2,hz-s*.31],[.022,H-.6-belt,.5]);v.mid(()=>v.box(n,metal(v,'Steel'),[-(hw+.03),belt+.2,hz-s*.56],[.02,.7,.024],{plain:true}))}});
 // Nose and tail: destination sign, grille line, bumpers, lamps, plates, mirrors.
 v.box('Hull','DarkMetal',[0,H-.3,zf-.4],[W*.7,.26,.04],{plain:true,rotate:[-9,0,0]});v.mid(()=>v.box('Hull','Hazard',[0,H-.3,zf-.375],[W*.56,.15,.02],{plain:true,rotate:[-9,0,0]}));
 for(const z of [zf+.02,zr-.04])v.box('Hull','Rubber',[0,f+.12,z],[W*.99,.3,.16],{bevel:.25});v.mid(()=>{v.box('Hull','DarkMetal',[0,f+.52,zf-.02],[W*.6,.12,.03],{plain:true});for(const z of [zf+.105,zr-.125])v.box('Hull','Insignia',[0,f+.12,z],[.5,.11,.012],{plain:true})});
 for(const [s,k] of SIDES){v.box('Hull','Light',[k*W*.37,f+.52,zf-.02],[.34,.16,.06],{bevel:.35});v.box('Hull','TailLight',[k*W*.4,f+.7,zr-.01],[.2,.5,.05],{bevel:.3});v.socket('Socket_Light_'+s,'Hull',[k*W*.37,f+.52,zf+.06]);
  v.mid(()=>{v.box('Hull','Hazard',[k*W*.47,f+.74,zf-.1],[.08,.07,.05],{bevel:.35});T(v,'Hull',metal(v,'DarkMetal'),[k*hw,H-.5,zf-.5],[k*(hw+.3),H-.62,zf-.3],.016,5);v.box('Hull',metal(v,'DarkMetal'),[k*(hw+.32),H-.86,zf-.3],[.05,.44,.2],{bevel:.3})})}
 // Roof: air-conditioning unit and two hatches. Inside: the driver's seat and wheel, rows of seats at full detail.
 v.box('Hull',metal(v,'Alu'),[0,H+.13,-1.2],[1.7,.26,2.9],{bevel:.15});v.mid(()=>{for(const z of [2.6,-3.9])v.box('Hull',P(v,3),[0,H+.03,z],[.8,.06,.8],{bevel:.2});v.fine(()=>{for(let i=0;i<7;i++)v.box('Hull','DarkMetal',[0,H+.265,-2.3+i*.36],[1.4,.014,.2],{plain:true})})});
 const sx=hw*.55,sz=zf-1.35;v.box('Hull','Seat',[sx,f+.55,sz],[.5,.14,.5],{plain:true});v.box('Hull','Seat',[sx,f+1.0,sz-.26],[.5,.8,.12],{plain:true});v.node('SteeringWheel','Hull',[sx,belt-.12,sz+.48]);v.tube('SteeringWheel','Interior',[sx,belt-.12,sz+.48],[sx,belt-.1,sz+.5],.24,.24,{sides:10});
 v.fine(()=>{for(let i=0;i<8;i++)for(const x of [.62,-.62]){const z=zf-2.6-i*.95;if(x<0&&dz.some(d=>Math.abs(d-z)<.9))continue;v.box('Hull','Seat',[x*hw,f+.95,z],[.8,.7,.1],{plain:true})}});
 v.socket('Socket_Driver','Hull',[sx,f+.65,sz]);v.socket('Socket_Camera_Cockpit','Hull',[sx,belt+.45,sz-.05]);v.socket('Socket_Passengers','Hull',[0,f+.05,-.5]);v.socket('Socket_Exhaust','Hull',[hw*.7,f-.02,zr-.05]);v.socket('Socket_Tow','Hull',[0,f,zr-.14]);
 const names=wheels(v,{W:W+.1,zs,r,ww:.3,dual:[1],guards:false});return [...drive(names),steer(32),open('DoorsOpen',doors,1.2)]}
// ---------------------------------------------------------------- Refuse truck
function refuseTruck(v){setup(v);const W=2.5,L=7.6,zf=L/2,zr=-zf,y=1.0,H=3.3,hw=W/2,r=.52,zb=zf-2.0,m=P(v,2);
 const c=cab(v,{kind:'cabover',W,zf,zb,f:.72,H:2.75});chassis(v,{W,z0:zb,z1:zr+1.0,y,tank:1,lamps:false});
 // Compactor body: a ribbed box with a rounded roof edge; ejection ram housing at the front.
 const z0=zb-.2,z1=zr+1.5;v.panel('Hull',m,[0,(y+H)/2,(z0+z1)/2],[W,H-y,z0-z1]);v.box('Hull',metal(v,'Alu'),[0,H+.01,(z0+z1)/2],[W*.9,.06,z0-z1-.1],{plain:true});
 v.mid(()=>{const n=5;for(const [,k] of SIDES){for(let i=0;i<=n;i++)v.box('Hull',P(v,3),[k*(hw+.012),(y+H)/2,lerp(z0-.06,z1+.06,i/n)],[.03,H-y,.08],{plain:true});for(const h of [.3,.55,.8])v.box('Hull','Hazard',[k*(hw+.008),lerp(y,H,h),(z0+z1)/2],[.012,.07,z0-z1-.3],{plain:true})}v.box('Hull','Insignia',[hw+.02,(y+H)/2+.3,(z0+z1)/2],[.012,.7,1.2],{plain:true});v.box('Hull','Insignia',[-hw-.02,(y+H)/2+.3,(z0+z1)/2],[.012,.7,1.2],{plain:true})});
 // Tailgate with the loading hopper: hinged at the top of the body, raised to empty the truck.
 v.node('Tailgate','Hull',[0,H-.05,z1]);if(!v.lost('Tailgate',.2)){v.prism('Tailgate',m,[[z1,y-.25],[zr+.5,y-.25],[zr,y+.35],[zr,H-.9],[zr+.9,H],[z1,H]],-hw,hw,{nx:1,cell:9});
  v.box('Tailgate','Hole',[0,y+.75,zr-.006],[W*.84,1.1,.03],{plain:true});v.box('Tailgate',metal(v,'Steel'),[0,y+.15,zr-.03],[W*.9,.1,.1],{bevel:.25});
  v.mid(()=>{for(const [,k] of SIDES){T(v,'Tailgate',metal(v,'Chrome'),[k*(hw+.05),H-.5,z1-.2],[k*(hw+.05),y+.5,zr+.5],.05,8);v.box('Tailgate','TailLight',[k*(hw-.14),y+1.75,zr-.01],[.16,.3,.04],{bevel:.3});v.box('Tailgate','Hazard',[k*(hw-.14),H-.7,zr+.22],[.12,.1,.1],{bevel:.3})}v.box('Tailgate','Insignia',[0,y+1.75,zr-.012],[.5,.11,.012],{plain:true})})}
 // Bin lifter: a comb on two arms, hinged under the hopper sill.
 v.node('Lifter','Hull',[0,y+.2,zr-.05]);if(!v.lost('Lifter',.3)){for(const [,k] of SIDES)v.box('Lifter',metal(v,'Steel'),[k*.45,y-.15,zr-.12],[.07,.7,.07],{plain:true});v.box('Lifter',metal(v,'Steel'),[0,y-.45,zr-.14],[1.3,.08,.08],{plain:true});v.mid(()=>{for(let i=0;i<6;i++)v.box('Lifter','Hazard',[lerp(-.55,.55,i/5),y-.36,zr-.2],[.05,.14,.04],{plain:true})})}
 v.mid(()=>{for(const [,k] of SIDES){v.box('Hull',metal(v,'Steel'),[k*(hw-.1),y-.55,zr+.75],[.3,.04,.5],{plain:true});T(v,'Hull',metal(v,'Steel'),[k*(hw+.02),y+.4,zr+1.2],[k*(hw+.02),y+1.2,zr+1.2],.016,5)}});
 // Work lamps and beacon bar on the cab roof.
 v.box('Hull','Hazard',[0,2.75+.06,zf-1.0],[1.5,.11,.28],{bevel:.3});v.socket('Socket_Beacon','Hull',[0,2.9,zf-1.0]);v.socket('Socket_Hopper','Hull',[0,y+.6,zr+.5]);v.socket('Socket_Bin','Hull',[0,y-.3,zr-.3]);v.socket('Socket_Exhaust','Hull',[hw*.6,y-.3,zb-.3]);v.socket('Socket_Tow','Hull',[0,y-.4,zr+.4]);
 const names=wheels(v,{W,zs:[zf-1.25,zr+2.75,zr+1.45],r,ww:.3,dual:[1,2]});
 return [...drive(names),steer(30),open('DoorsOpen',c.doors),{name:'TailgateRaise',duration:3,loop:false,tracks:[swing('Tailgate','x',[[0,0],[1,-62]])]},{name:'BinLift',duration:2.4,loop:false,tracks:[swing('Lifter','x',[[0,0],[.6,115],[.8,115],[1,0]])]}]}
// ---------------------------------------------------------------- Bicycle
/** A spoked wheel: the tyre is a ring of short tubes, so the wheel is open like a real one. */
function cycleWheel(v,node,[x,y,z],r){const n=v.lod===2?10:v.lod===1?14:20,pt=i=>{const a=i/n*PI*2;return [x,y+Math.sin(a)*r,z+Math.cos(a)*r]};if(v.lost(node,.25))return;
 for(let i=0;i<n;i++){v.tube(node,'Rubber',pt(i),pt(i+1),.02,.02,{sides:v.lod?4:6,capStart:false,capEnd:false});v.mid(()=>{const k=.93,q=j=>{const p=pt(j);return [x,y+(p[1]-y)*k,z+(p[2]-z)*k]};v.tube(node,metal(v,'Rim'),q(i),q(i+1),.012,.012,{sides:4,capStart:false,capEnd:false})})}
 v.tube(node,metal(v,'Steel'),[x-.04,y,z],[x+.04,y,z],.026,.026,{sides:6});const sp=v.lod===2?4:v.lod===1?6:12;for(let i=0;i<sp;i++){const a=i/sp*PI*2,s=i%2?1:-1;v.tube(node,metal(v,'Steel'),[x+s*.03,y,z],[x,y+Math.sin(a)*r*.93,z+Math.cos(a)*r*.93],.004,.004,{sides:3,capStart:false,capEnd:false})}}
function bicycle(v){setup(v);const r=.34,za=.53,zr=-.52,body=P(v,1),St=metal(v,'Steel'),bb=[0,.29,-.07],seat=[0,.84,-.27],headT=[0,.9,.3],headB=[0,.72,.36],rear=[0,r,zr];
 // Diamond frame: top tube, down tube, seat tube, seat stays and chain stays.
 T(v,'Hull',body,seat,headT,.018,6);T(v,'Hull',body,bb,headB,.021,6);T(v,'Hull',body,bb,[0,.9,-.3],.018,6);T(v,'Hull',body,headB,headT,.024,6);
 for(const s of [-1,1]){T(v,'Hull',body,[s*.03,.82,-.27],[s*.055,r,zr],.01,5);T(v,'Hull',body,[s*.03,.29,-.09],[s*.055,r,zr],.011,5)}
 // Saddle, seat post, rear rack, mudguards, chain guard, stand, rear lamp.
 T(v,'Hull',St,[0,.86,-.29],[0,.97,-.325],.012,5);v.box('Hull','Seat',[0,.99,-.33],[.15,.05,.27],{bevel:.4});
 v.mid(()=>{v.box('Hull',St,[0,.72,-.62],[.14,.012,.36],{plain:true});for(const s of [-1,1])T(v,'Hull',St,[s*.06,.715,-.76],[s*.06,r,zr],.006,4);v.box('Hull','TailLight',[0,.68,-.81],[.05,.04,.02],{plain:true});
  for(const [c,a0,a1] of [[rear,60,200],[[0,r,za],-20,95]]){const n=5;for(let i=0;i<n;i++){const A=rad(lerp(a0,a1,i/n)),B=rad(lerp(a0,a1,(i+1)/n)),R=r+.035,p=a=>[0,c[1]+Math.sin(a)*R,c[2]+Math.cos(a)*R],mid=V.lerp(p(A),p(B),.5);cube(v,c===rear?'Hull':'Steer',P(v,2),mid,[.055,.008,V.len(V.sub(p(B),p(A)))+.004],[-(lerp(a0,a1,(i+.5)/n)-90),0,0])}}
  v.box('Hull',P(v,2),[-.045,.31,-.3],[.012,.09,.5],{plain:true,rotate:[-5,0,0]});T(v,'Hull',St,[.05,.27,-.2],[.2,.02,-.38],.008,4)});
 // Steering: fork, stem, handlebar, grips, bell, front lamp; the front wheel turns with it.
 v.node('Steer','Hull',[0,.81,.33]);for(const s of [-1,1])T(v,'Steer',body,[s*.045,.72,.36],[s*.045,r,za],.012,5);v.box('Steer',body,[0,.71,.365],[.12,.03,.04],{plain:true});
 T(v,'Steer',St,headT,[0,1.0,.27],.014,5);T(v,'Steer',St,[-.26,1.0,.25],[.26,1.0,.25],.011,6);for(const s of [-1,1])T(v,'Steer','Rubber',[s*.19,1.0,.25],[s*.275,1.0,.25],.017,6);
 v.mid(()=>{v.box('Steer','Light',[0,.86,.43],[.06,.06,.05],{bevel:.4});v.tube('Steer',metal(v,'Chrome'),[.12,1.02,.25],[.12,1.045,.25],.022,.016,{sides:6})});
 v.node('Wheel_F','Steer',[0,r,za]);cycleWheel(v,'Wheel_F',[0,r,za],r);v.node('Wheel_R','Hull',rear);cycleWheel(v,'Wheel_R',rear,r);v.mid(()=>v.tube('Wheel_R',St,[-.05,r,zr],[-.04,r,zr],.04,.04,{sides:8}));
 // Crank set on its own node: chainring, two arms, two pedals. The chain is a fixed loop.
 v.node('Crank','Hull',bb);v.tube('Crank',St,[-.05,bb[1],bb[2]],[-.04,bb[1],bb[2]],.09,.09,{sides:10});T(v,'Crank',St,[-.06,bb[1],bb[2]],[.06,bb[1],bb[2]],.014,5);
 for(const s of [-1,1]){const p=[s*.075,bb[1]-s*.165,bb[2]];T(v,'Crank',St,[s*.06,bb[1],bb[2]],[s*.07,p[1],p[2]],.009,4);v.node('Pedal_'+(s>0?'L':'R'),'Crank',[s*.1,p[1],p[2]]);v.box('Pedal_'+(s>0?'L':'R'),'Rubber',[s*.12,p[1],p[2]],[.09,.02,.07],{plain:true})}
 v.mid(()=>{for(const dy of [.085,-.03])T(v,'Hull','DarkMetal',[-.045,bb[1]+dy,bb[2]],[-.045,r+dy*.45,zr],.005,3)});
 v.socket('Socket_Rider','Hull',[0,1.01,-.33]);v.socket('Socket_Hand_L','Steer',[.23,1.0,.25]);v.socket('Socket_Hand_R','Steer',[-.23,1.0,.25]);v.socket('Socket_Foot_L','Pedal_L',[.12,bb[1]-.155,bb[2]]);v.socket('Socket_Foot_R','Pedal_R',[-.12,bb[1]+.175,bb[2]]);v.socket('Socket_Light','Steer',[0,.86,.47]);v.socket('Socket_Cargo','Hull',[0,.73,-.62]);
 // Pedals stay level while the crank turns: they counter-rotate on their own nodes.
 return [{name:'Drive',duration:1,loop:true,tracks:[...spin(['Wheel_F','Wheel_R'],{turns:2}),...spin(['Crank']),...spin(['Pedal_L','Pedal_R'],{dir:-1})]},{name:'Reverse',duration:1.6,loop:true,tracks:spin(['Wheel_F','Wheel_R'],{dir:-1})},
  {name:'Steer',duration:3,loop:true,tracks:[swing('Steer','y',[[0,0],[.25,32],[.5,0],[.75,-32],[1,0]])]}]}
// ---------------------------------------------------------------- Boats
/** A planked skin between stations [z, half-width, sheer height, keel height]: out = 1 outer side, -1 inner side. */
function skin(v,node,mat,st,{out=1,inset=0,chine=.62,lift=.3}={}){const ring=([z,w,h,k])=>{const W=Math.max(.001,w-inset),K=k+inset*.6;return [[W,h,z],[W*chine,K+(h-K)*lift,z],[0,K,z],[-W*chine,K+(h-K)*lift,z],[-W,h,z]]};
 for(let i=0;i<st.length-1;i++){const a=ring(st[i]),b=ring(st[i+1]);for(let j=0;j<4;j++){const mid=V.mul(V.add(V.add(a[j],a[j+1]),V.add(b[j],b[j+1])),.25),c=[0,(st[i][2]+st[i][3])/2,mid[2]],inside=out>0?c:V.add(mid,V.sub(mid,c));v.quad(node,mat,a[j],a[j+1],b[j+1],b[j],inside)}}}
// At rest the oars are shipped: laid along the gunwale, blade aft. Row keys are absolute, so the clip swings them out.
function oar(v,name,k,pivot,len=1.9){v.node(name,'Hull',pivot,quat('y',k*102));if(v.lost(name,.4))return;const inb=[pivot[0]-k*.42,pivot[1]+.07,pivot[2]],tip=[pivot[0]+k*(len-.42),pivot[1]-.1,pivot[2]];
 T(v,name,'Plank',inb,tip,.02,6);const b0=V.lerp(inb,tip,.76);cube(v,name,'Plank',V.lerp(b0,tip,.5),[V.len(V.sub(tip,b0)),.012,.13],[0,0,k*-6]);v.mid(()=>T(v,name,'Rope',V.lerp(inb,tip,.2),V.lerp(inb,tip,.25),.026,6))}
function rowboat(v){setup(v);const hull=P(v,1),h=.5,st=[[1.5,.02,h+.1,h*.5],[1.2,.26,h+.05,.12],[.7,.5,h,.03],[0,.6,h-.02,0],[-.7,.57,h,.02],[-1.15,.48,h+.03,.07],[-1.3,.42,h+.05,.12]];
 skin(v,'Hull',hull,st);skin(v,'Hull','Plank',st,{out:-1,inset:.03});
 // Transom, gunwale, keel, stem post, rubbing strake in the second paint.
 const t=st.at(-1);v.quad('Hull',hull,[t[1],t[2],t[0]],[-t[1],t[2],t[0]],[-t[1]*.62,.3,t[0]],[t[1]*.62,.3,t[0]],[0,.3,0]);v.m.tri('Hull',v.mat(hull,[0,.2,t[0]]),[t[1]*.62,.3,t[0]],[-t[1]*.62,.3,t[0]],[0,t[3],t[0]],{});
 v.quad('Hull','Plank',[t[1],t[2],t[0]+.03],[-t[1],t[2],t[0]+.03],[-t[1]*.62,.3,t[0]+.03],[t[1]*.62,.3,t[0]+.03],[0,.3,-9]);
 for(let i=0;i<st.length-1;i++)for(const k of [1,-1]){const a=[k*st[i][1],st[i][2],st[i][0]],b=[k*st[i+1][1],st[i+1][2],st[i+1][0]];T(v,'Hull',P(v,2),a,b,.022,5);v.mid(()=>T(v,'Hull',P(v,2),[a[0]*1.0,a[1]-.14,a[2]],[b[0]*1.0,b[1]-.14,b[2]],.012,4))}
 v.box('Hull',P(v,2),[0,t[2],t[0]],[t[1]*2,.045,.05],{plain:true});for(let i=0;i<st.length-1;i++)T(v,'Hull','Plank',[0,st[i][3]-.012,st[i][0]],[0,st[i+1][3]-.012,st[i+1][0]],.02,4);T(v,'Hull',P(v,2),[0,h*.5,1.5],[0,h+.16,1.53],.022,5);
 // Thwarts, floor boards, stern sheet; oarlocks and the two oars on their pivots; painter ring.
 for(const [z,w] of [[.45,.44],[-.4,.46]])v.box('Hull','Plank',[0,h-.14,z],[w*2,.03,.22],{plain:true});v.box('Hull','Plank',[0,h-.12,-1.12],[.66,.03,.3],{plain:true});
 v.mid(()=>{for(const x of [-.15,0,.15])v.box('Hull','Plank',[x,.17,-.1],[.13,.016,1.3],{plain:true});v.tube('Hull',metal(v,'Steel'),[0,h+.02,1.42],[0,h+.06,1.42],.03,.03,{sides:6})});
 for(const [s,k] of SIDES){const p=[k*.59,h+.04,.0];v.mid(()=>T(v,'Hull',metal(v,'Steel'),[p[0],h-.02,0],[p[0],h+.06,0],.014,5));oar(v,'Oar_'+s,k,p,1.0);v.socket('Socket_Hand_'+s,'Oar_'+s,[p[0]-k*.4,p[1]+.07,0])}
 v.socket('Socket_Rower','Hull',[0,h-.12,-.4]);v.socket('Socket_Passenger','Hull',[0,h-.12,.45]);v.socket('Socket_Passenger_Stern','Hull',[0,h-.1,-1.1]);v.socket('Socket_Mooring','Hull',[0,h+.06,1.42]);v.socket('Socket_Waterline','Hull',[0,.16,0]);
 // Row: the blades sweep aft in the water and come back feathered above it.
 return [{name:'OarsOut',duration:1,loop:false,tracks:[swing('Oar_L','y',[[0,102],[1,-28]]),swing('Oar_R','y',[[0,-102],[1,28]])]},
  {name:'Row',duration:2,loop:true,tracks:[swing('Oar_L','y',[[0,-28],[.45,30],[.6,30],[1,-28]]),swing('Oar_R','y',[[0,28],[.45,-30],[.6,-30],[1,28]])]}]}
function raft(v){setup(v);const n=7,r=.17,L=2.9,deck=r*2;
 // Seven logs of uneven length, two cross beams, rope lashings where they cross.
 for(let i=0;i<n;i++){const x=(i-(n-1)/2)*.37,d=(v.rnd('log'+i)-.5)*.3,rr=r*(.9+v.rnd('r'+i)*.2);if(v.lost('log'+i,.15))continue;v.tube('Hull',v.damaged?'Burnt':'Bark',[x,r,-L/2+d],[x,r,L/2+d-.1],rr,rr*.92,{sides:8});v.mid(()=>{for(const z of [-L/2+d-.002,L/2+d-.098])v.tube('Hull','Plank',[x,r,z],[x,r,z+.004],rr*.9,rr*.9,{sides:8})})}
 for(const z of [-1.05,1.05]){T(v,'Hull','Bark',[-1.33,deck+.05,z],[1.33,deck+.05,z],.07,6);v.mid(()=>{for(let i=0;i<n;i++){const x=(i-(n-1)/2)*.37;v.tube('Hull','Rope',[x,deck-.02,z-.09],[x,deck+.13,z-.09],.012,.012,{sides:4});v.tube('Hull','Rope',[x-.06,deck+.125,z],[x+.06,deck+.125,z],.085,.085,{sides:6})}})}
 // Plank deck amidships, a crate and a water barrel as fixed cargo.
 v.box('Hull','Plank',[0,deck+.02,-.1],[1.7,.03,1.5],{plain:true});v.box('Hull','Wood',[.68,deck+.26,-.85],[.5,.44,.5],{bevel:.06});v.mid(()=>{for(const d of [-.18,.18])v.box('Hull','Plank',[.68,deck+.26,-.85+d],[.52,.46,.05],{plain:true})});
 v.tube('Hull',P(v,2),[-.7,deck+.02,-.85],[-.7,deck+.46,-.85],.2,.2,{sides:10});v.mid(()=>{for(const h of [.12,.36])v.tube('Hull',metal(v,'Steel'),[-.7,deck+h,-.85],[-.7,deck+h+.03,-.85],.207,.207,{sides:10,capStart:false,capEnd:false})});
 // Mast stepped forward of the centre, stayed by four ropes; the yard and the sail turn on the mast.
 const mz=.25,top=2.9;T(v,'Hull','Plank',[0,deck,mz],[0,top,mz],.055,7,.04);v.mid(()=>{for(const [x,z] of [[1.1,1.05],[-1.1,1.05],[1.1,-1.05],[-1.1,-1.05]])v.tube('Hull','Rope',[0,top-.15,mz],[x,deck+.08,z],.008,.008,{sides:3,capStart:false,capEnd:false})});
 v.node('Sail','Hull',[0,2.7,mz]);if(!v.lost('Sail',.5)){T(v,'Sail','Plank',[-.82,2.7,mz+.07],[.82,2.7,mz+.07],.03,6);T(v,'Sail','Plank',[-.78,1.05,mz+.07],[.78,1.05,mz+.07],.022,5);
  // The sail bellies forward: three vertical strips, the middle one pushed out.
  const xs=[-.76,-.26,.26,.76],bz=[0,.12,.12,0];for(let i=0;i<3;i++)v.quad('Sail',v.damaged?'Burnt':P(v,1),[xs[i],2.68,mz+.075+bz[i]*.3],[xs[i+1],2.68,mz+.075+bz[i+1]*.3],[xs[i+1],1.07,mz+.075+bz[i+1]],[xs[i],1.07,mz+.075+bz[i]],[0,1.9,mz-2],{nv:2});
  for(let i=0;i<3;i++)v.quad('Sail',v.damaged?'Burnt':P(v,1),[xs[i],2.68,mz+.07+bz[i]*.3],[xs[i+1],2.68,mz+.07+bz[i+1]*.3],[xs[i+1],1.07,mz+.07+bz[i+1]],[xs[i],1.07,mz+.07+bz[i]],[0,1.9,mz+3],{nv:2})}
 // Steering oar over the stern, on a forked post.
 T(v,'Hull','Plank',[0,deck,-1.3],[0,deck+.5,-1.3],.035,5);v.node('Rudder','Hull',[0,deck+.5,-1.3]);if(!v.lost('Rudder',.4)){T(v,'Rudder','Plank',[0,deck+.95,-.75],[0,deck-.2,-1.62],.022,5);cube(v,'Rudder','Plank',[0,deck-.08,-1.53],[.02,.24,.3],[-37,0,0])}
 v.socket('Socket_Helm','Hull',[0,deck+.04,-.95]);v.socket('Socket_Hand','Rudder',[0,deck+.95,-.75]);v.socket('Socket_Passenger','Hull',[0,deck+.04,.7]);v.socket('Socket_Cargo','Hull',[0,deck+.04,-.1]);v.socket('Socket_Waterline','Hull',[0,r,0]);v.socket('Socket_Masthead','Hull',[0,top,mz]);
 return [{name:'Idle',duration:3,loop:true,tracks:[swing('Sail','y',[[0,0],[.5,4],[1,0]])]},{name:'Steer',duration:3,loop:true,tracks:[swing('Rudder','y',[[0,0],[.25,24],[.5,0],[.75,-24],[1,0]])]},
  {name:'SailTrim',duration:2,loop:false,tracks:[swing('Sail','y',[[0,0],[1,38]])]}]}
export const KIT2_CIVIL=[
 G('city-bus','Autobus urbain','city-bus','autobus à plancher bas, deux portes doubles côté trottoir, girouette, climatisation de toit',cityBus,['#e8e6df','#1f4f8f','#2a2c2e'],1,['autobus','transport']),
 G('garbage-truck','Camion-benne à ordures','refuse-truck','porteur trois essieux, caisse de compaction nervurée, trémie arrière relevable, lève-conteneur',refuseTruck,['#e8e6df','#2f6b4f','#2a2c2e'],1,['benne','collecte']),
 G('bicycle','Bicyclette','bicycle','vélo de ville à cadre diamant, garde-boue, porte-bagages, roues à rayons',bicycle,['#1f4f8f','#b9bcc0','#2a2c2e'],1,['vélo']),
 G('rowboat','Barque à rames','rowboat','barque à clins, deux bancs, tableau arrière, deux avirons sur dames de nage',rowboat,['#8a5a2b','#5a3a1e','#2a2c2e'],1,['barque','rames']),
 G('survival-raft','Radeau de survie','raft','radeau de sept rondins ligaturés, mât haubané, voile carrée, aviron de gouverne',raft,['#d8cfb4','#3f6a8f','#2a2c2e'],1,['radeau','voile']),
];
