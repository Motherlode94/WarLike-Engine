// WAR VEHICLES COLLECTION · lot VEH.01 — Automobile civile (15). Original, fictional cars for traffic, open worlds and
// city games (2,000 to 4,000 triangles). Bodies are lofted through cross-sections (nose, bonnet, cowl, roof, tail), so
// each car has its own profile and plan taper instead of stacked boxes. Wheels, steering wheel, doors, bonnet and
// boot are separate nodes on their hinges. Materials: Paint1 (body), Paint2 (secondary: roof, mirrors, stripes),
// Paint3 (trim: bumpers, sills), Rim, Glass, Light, TailLight — the Paint, PaintSecondary and Trim of the art direction.
import {V,PI,spin,swing} from './kit.mjs';
import {SIDES} from './armor.mjs';
export const CAR_MATERIALS={Rim:{color:'#b9bcc0',metallic:.8,roughness:.35},Interior:{color:'#2a2a2c',roughness:.9}};
const P=(v,n)=>v.damaged?'paint':'Paint'+n;
// A light road wheel on its own node: tyre, rim, five spokes.
function wheel(v,name,parent,p,r,w){v.node(name,parent,p);if(v.lost(name,.22))return name;const o=p[0]>0?1:-1;v.tube(name,'Rubber',[p[0]-w/2,p[1],p[2]],[p[0]+w/2,p[1],p[2]],r,r,{sides:v.lod===2?8:12});
 v.tube(name,'Rim',[p[0]+o*(w/2-.03),p[1],p[2]],[p[0]+o*(w/2+.008),p[1],p[2]],r*.66,r*.62,{sides:8});v.mid(()=>{v.tube(name,'DarkMetal',[p[0]+o*(w/2),p[1],p[2]],[p[0]+o*(w/2+.02),p[1],p[2]],r*.2,r*.16,{sides:7});v.fine(()=>{for(let i=0;i<5;i++)v.box(name,'DarkMetal',[p[0]+o*(w/2+.012),p[1]+Math.sin(i/5*PI*2)*r*.4,p[2]+Math.cos(i/5*PI*2)*r*.4],[.012,r*.1,r*.42],{bevel:0,rotate:[-i*72,0,0]})})});return name}
/**
 * Lofts a car body through stations from nose to tail. A station: {z, w (half-width at the belt), floor, belt,
 * roof, rw (half-width of the roof), top} — `top` is the material of the span that ends at this station
 * ('glass' for a windscreen or rear window). Where roof equals belt there is no greenhouse (bonnet, boot, bed).
 */
function loft(v,st,body){const c=[0,(st[2].floor+st[2].belt)/2,(st[0].z+st.at(-1).z)/2],G=q=>q.roof-q.belt>.03;
 for(let i=0;i<st.length-1;i++){const a=st[i],b=st[i+1];for(const k of [-1,1]){v.quad('Hull',body,[k*a.w,a.floor,a.z],[k*b.w,b.floor,b.z],[k*b.w,b.belt,b.z],[k*a.w,a.belt,a.z],c);
   if(G(a)||G(b))v.quad('Hull','Glass',[k*a.w,a.belt,a.z],[k*b.w,b.belt,b.z],[k*b.rw,b.roof,b.z],[k*a.rw,a.roof,a.z],c)}
  v.quad('Hull',b.top==='glass'?'Glass':b.top||body,[-a.rw,a.roof,a.z],[a.rw,a.roof,a.z],[b.rw,b.roof,b.z],[-b.rw,b.roof,b.z],[0,a.belt-1,(a.z+b.z)/2]);v.quad('Hull','DarkMetal',[-a.w,a.floor,a.z],[a.w,a.floor,a.z],[b.w,b.floor,b.z],[-b.w,b.floor,b.z],[0,a.floor+1,(a.z+b.z)/2])}
 for(const e of [st[0],st.at(-1)])v.quad('Hull',body,[-e.w,e.floor,e.z],[e.w,e.floor,e.z],[e.rw,e.roof,e.z],[-e.rw,e.roof,e.z],c)}
const lerp=(a,b,t)=>a+(b-a)*t;
/** One car from its proportions. Returns its clips. */
function car(v,o){const {L,W,H,wb,wr,style}=o,hw=W/2,zf=L/2,fo=o.fo??(L-wb)*.46,za=zf-fo,zr=za-wb,gc=o.gc??wr*.62,floor=gc,belt=o.belt??H*.62,hoodH=o.hoodH??belt-.06,cowl=o.cowl??za-wr*1.25,ws=o.ws??(H-belt)*1.1,rk=o.roofK??.78,body=P(v,1);
 const open=style==='cabrio',box=['suv','mpv','estate','hatch','offroad','micro'].includes(style),pickup=style==='pickup',zRoof=cowl-ws,cabEnd=o.cabEnd??(pickup?zr+wr*1.9+(o.doors===4?0:.55):box?-zf+(o.tailRake??.5)+.12:zr+wr*1.7),deck=o.deck??(pickup?belt-.02:belt+.03),rearRun=pickup?.07:box?(o.tailRake??.5):(o.rearRun??(H-belt)*1.05),roofY=open?belt:H,rw=open?hw:hw*rk;
 // Stations: nose, bumper line, cowl, top of the windscreen, end of the roof, base of the rear window, tail.
 const st=[{z:zf,w:hw*(o.noseK??.82),floor:floor+.1,belt:hoodH-.16,top:body},{z:zf-.22,w:hw*.97,floor,belt:hoodH-.05},{z:lerp(zf,cowl,.55),w:hw,floor,belt:lerp(hoodH,belt,.45)},{z:cowl,w:hw,floor,belt},{z:zRoof,w:hw,floor,belt,roof:roofY,rw,top:open?'Interior':'glass'},{z:cabEnd,w:hw,floor,belt,roof:open?belt:H-(o.roofDrop??.03),rw,top:open?'Interior':o.roofMat||body},
  {z:cabEnd-rearRun,w:hw,floor,belt:deck,top:open?body:'glass'},...(pickup||!box||style==='offroad'?[{z:-zf+.2,w:hw*.97,floor,belt:deck-(pickup?0:.02),top:pickup?'Interior':body}]:[]),{z:-zf,w:hw*(o.tailK??.86),floor:floor+.08,belt:deck-(box&&!pickup?.5:.12),top:body}].map(q=>({roof:q.belt,rw:q.w,top:body,...q}));
 loft(v,st,body);
 // Running gear: front wheels hang from steering nodes.
 const names=[],tw=o.tw??wr*.62;for(const [s,k] of SIDES){const pf=[k*(hw-tw/2+.03),wr,za],pr=[k*(hw-tw/2+.03),wr,zr];v.node('Steer_'+s,'Hull',pf);names.push(wheel(v,'Wheel_F'+s,'Steer_'+s,pf,wr,tw),wheel(v,'Wheel_R'+s,'Hull',pr,wr,tw));
  // Wheel arches: a dark opening behind each wheel and a lip above it, never below the ground.
  for(const z of [za,zr]){v.box('Hull','Hole',[k*(hw-.006),(wr*2.26+floor*.5)/2,z],[.024,wr*2.26-floor*.5,wr*2.5],{bevel:.3});v.mid(()=>v.box('Hull',o.cladding?P(v,3):body,[k*(hw+.01),wr*2.3,z],[.05+(o.cladding?.03:0),.05,wr*2.7],{bevel:.3}))}
  v.box('Hull',P(v,3),[k*(hw+.004),floor+.07,(za+zr)/2],[.03,.14,wb-wr*2.6],{bevel:.2})}
 // Bumpers, lamps, grille, plates.
 for(const [z,d,y] of [[zf,1,floor+.2],[-zf,-1,floor+.22]])v.box('Hull',P(v,3),[0,y,z+d*.02],[W*(d>0?o.noseK??.82:o.tailK??.86)+.06,.22,.14],{bevel:.3});
 for(const [,k] of SIDES){v.box('Hull','Light',[k*hw*.62,hoodH-.2,zf-.03],[hw*.36,.1,.1],{bevel:.3,rotate:[0,k*-14,0]});v.box('Hull','TailLight',[k*hw*.66,deck-(box&&!pickup?.34:.14),-zf+.03+(box&&!pickup?.03:0)],[hw*.3,box?.26:.09,.08],{bevel:.3});
  v.mid(()=>{v.box('Hull',P(v,2),[k*(hw+.1),belt+.08,cowl-.12],[.14,.09,.06],{bevel:.3});v.tube('Hull',P(v,2),[k*(hw-.02),belt+.04,cowl-.12],[k*(hw+.06),belt+.07,cowl-.12],.018,.018,{sides:4})})}
 v.box('Hull','DarkMetal',[0,hoodH-.3,zf+.012],[W*.42,(o.grille??.16),.04],{bevel:.2});v.mid(()=>{for(const [z,d] of [[zf,1],[-zf,-1]])v.box('Hull','Insignia',[0,floor+.22,z+d*.094],[.42,.1,.012],{bevel:.1})});
 // Pillars and roof edges in body colour, over the glass.
 if(!open){const pil=(a,b,r=.032)=>v.tube('Hull',body,a,b,r,r,{sides:5});for(const [,k] of SIDES){pil([k*hw,belt,cowl],[k*rw,H,zRoof],.04);pil([k*rw,H-(o.roofDrop??.03),cabEnd],[k*hw,deck,cabEnd-rearRun],.045);pil([k*rw,H,zRoof],[k*rw,H-(o.roofDrop??.03),cabEnd],.03)}
  v.mid(()=>{for(const [,k] of SIDES)for(const z of o.pillars||[]){const t=(zRoof-z)/(zRoof-cabEnd);pil([k*(hw+.004),belt,z],[k*(rw+.004),H-(o.roofDrop??.03)*t,z],.035)}})}
 // Doors on their hinges (front edge), bonnet (hinged at the cowl), boot or tailgate.
 const doors=[],dz=o.doorZ||[[cowl-.04,o.pillars?.[0]??cabEnd+.2],...(o.doors===4?[[o.pillars[0]-.03,Math.max(zr+wr*1.05,cabEnd+.15)]]:[])];
 dz.forEach(([z0,z1],i)=>{for(const [s,k] of SIDES){const name='Door_'+(i?'R':'F')+s;v.node(name,'Hull',[k*hw,floor,z0]);doors.push([name,k>0?-58:58]);if(v.lost(name,.3))continue;const x=k*(hw+.014),c=[0,belt,(z0+z1)/2];v.quad(name,body,[x,floor+.16,z0],[x,floor+.16,z1],[x,belt-.01,z1],[x,belt-.01,z0],c);
   if(!open){const t0=Math.min(1,Math.max(0,(cowl-z0)/ws)),top=z=>z>zRoof?lerp(belt,H,(cowl-z)/ws):H-.02,rx=z=>z>zRoof?lerp(hw,rw,(cowl-z)/ws):rw;void t0;v.quad(name,'Glass',[x,belt+.02,z0-.1],[x,belt+.02,z1+.04],[k*(rx(z1)+.012),top(z1)-.05,z1+.04],[k*(rx(z0-.3)+.012),top(z0-.3)-.05,z0-.3],c)}
   v.mid(()=>v.box(name,P(v,3),[k*(hw+.03),belt-.12,z1+.16],[.03,.03,.16],{bevel:.3}));v.fine(()=>{v.box('Hull','DarkMetal',[k*(hw+.008),(floor+belt)/2+.08,z1],[.012,belt-floor-.18,.012],{bevel:0})})}});
 const hoodZ=[zf-.3,cowl+.06];v.node('Hood','Hull',[0,belt,cowl+.04]);if(!v.lost('Hood',.3))v.quad('Hood',body,[-hw*.86,hoodH-.03+.012,hoodZ[0]],[hw*.86,hoodH-.03+.012,hoodZ[0]],[hw*.92,belt-.005+.012,hoodZ[1]],[-hw*.92,belt-.005+.012,hoodZ[1]],[0,0,0]);
 const tail=cabEnd-rearRun;v.node('Trunk','Hull',box&&!pickup||o.liftback?[0,H-(o.roofDrop??.03),cabEnd]:pickup?[0,deck-.4,-zf]:[0,deck,tail-.04]);
 if(!v.lost('Trunk',.3)){if(pickup)v.box('Trunk',body,[0,deck-.2,-zf-.012],[W*.84,.42,.03],{bevel:.1});else if(box||o.liftback){v.quad('Trunk','Glass',[-rw*.9,H-.08,cabEnd-.03],[rw*.9,H-.08,cabEnd-.03],[hw*.9,belt+.06,tail-.02],[-hw*.9,belt+.06,tail-.02],[0,belt,0]);v.box('Trunk',body,[0,belt-.2,-zf+(st.length>8?.19:.0)-.012],[W*.8,.36,.03],{bevel:.1})}
  else v.quad('Trunk',body,[-hw*.9,deck+.012,tail-.05],[hw*.9,deck+.012,tail-.05],[hw*.84,deck-.01+.012,-zf+.22],[-hw*.84,deck-.01+.012,-zf+.22],[0,0,0])}
 // Cabin: steering wheel on its own node; seats where they show.
 v.node('SteeringWheel','Hull',[hw*.45,belt-.06,cowl-.5]);v.tube('SteeringWheel','Interior',[hw*.45,belt-.05,cowl-.49],[hw*.45,belt-.07,cowl-.51],.17,.17,{sides:10});v.tube('Hull','Interior',[hw*.45,belt-.16,cowl-.2],[hw*.45,belt-.06,cowl-.5],.025,.025,{sides:5});
 if(open||pickup&&false){for(const x of [-1,1]){v.box('Hull','Interior',[x*hw*.45,belt-.22,cowl-.95],[hw*.62,.16,.5],{bevel:.25});v.box('Hull','Interior',[x*hw*.45,belt+.02,cowl-1.22],[hw*.62,.5,.12],{bevel:.25})}v.box('Hull','Interior',[0,belt-.05,cowl-.2],[W*.86,.16,.3],{bevel:.2})}
 if(open){for(const [,k] of SIDES)v.tube('Hull',body,[k*hw*.96,belt,cowl],[k*hw*.84,H,zRoof+.06],.035,.035,{sides:5});v.tube('Hull',body,[-hw*.84,H,zRoof+.06],[hw*.84,H,zRoof+.06],.035,.035,{sides:5});v.quad('Hull','Glass',[-hw*.9,belt+.02,cowl-.01],[hw*.9,belt+.02,cowl-.01],[hw*.8,H-.03,zRoof+.06],[-hw*.8,H-.03,zRoof+.06],[0,belt,cowl-2]);
  v.box('Hull',v.damaged?'Burnt':'Canvas',[0,belt+.07,cabEnd+.12],[W*.84,.16,.5],{bevel:.3});v.mid(()=>{for(const x of [-1,1])v.tube('Hull','Rim',[x*hw*.45,belt,cowl-1.3],[x*hw*.45,belt+.34,cowl-1.34],.03,.03,{sides:5})})}
 if(pickup)v.box('Hull','Interior',[0,deck+.004,(tail-zf+.2)/2-.0+(-zf+.2-tail)/2*0+((tail)+(-zf+.2))/2-(tail-zf+.2)/2],[W*.82,.012,tail-(-zf+.2)-.1],{bevel:.02});
 // Options.
 if(o.rails)v.mid(()=>{for(const [,k] of SIDES){v.tube('Hull','Rim',[k*rw*.92,H+.05,zRoof-.2],[k*rw*.92,H+.05,cabEnd+.25],.02,.02,{sides:5});for(const z of [zRoof-.25,cabEnd+.3])v.tube('Hull','Rim',[k*rw*.92,H-.01,z],[k*rw*.92,H+.05,z],.02,.02,{sides:4})}});
 if(o.spoiler)v.box('Hull',P(v,2),[0,deck+.1,-zf+.2],[W*.8,.03,.24],{bevel:.2}),v.mid(()=>{for(const x of [-1,1])v.box('Hull',P(v,2),[x*hw*.6,deck+.05,-zf+.22],[.04,.1,.12],{bevel:.2})});
 if(o.spare)v.tube('Hull','Rubber',[0,belt-.1,-zf-.02],[0,belt-.1,-zf-.2],wr*.95,wr*.95,{sides:12}),v.mid(()=>v.tube('Hull',P(v,2),[0,belt-.1,-zf-.2],[0,belt-.1,-zf-.23],wr*.6,wr*.6,{sides:10}));
 if(o.bull)v.mid(()=>{for(const x of [-1,1])v.tube('Hull','Rim',[x*hw*.4,floor+.1,zf+.1],[x*hw*.4,hoodH-.05,zf+.12],.025,.025,{sides:5});v.tube('Hull','Rim',[-hw*.4,hoodH-.05,zf+.12],[hw*.4,hoodH-.05,zf+.12],.025,.025,{sides:5})});
 if(o.stripe)v.mid(()=>v.box('Hull',P(v,2),[0,hoodH+.0,lerp(zf,cowl,.5)],[W*.2,.012,(zf-cowl)*.8],{bevel:.02,rotate:[Math.atan2(belt-hoodH,zf-cowl)*-180/PI*0,0,0]}));
 v.fine(()=>{v.tube('Hull','DarkMetal',[hw*.5,floor+.06,-zf+.2],[hw*.5,floor+.06,-zf-.04],.03,.035,{sides:6});for(const x of [-1,1])v.box('Hull','DarkMetal',[x*hw*.3,belt+.03,cowl-.03],[hw*.5,.012,.02],{bevel:0,rotate:[0,0,x*8]});if(!open&&!pickup)v.box('Hull','DarkMetal',[0,H+.03,cabEnd+.3],[.05,.07,.2],{bevel:.3,rotate:[-12,0,0]})});
 v.socket('Socket_Driver','Hull',[hw*.45,floor+.3,cowl-.95]);v.socket('Socket_Passenger','Hull',[-hw*.45,floor+.3,cowl-.95]);if(o.doors===4||style==='mpv')v.socket('Socket_Passengers','Hull',[0,floor+.3,cowl-1.9]);v.socket('Socket_Exhaust','Hull',[hw*.5,floor+.06,-zf-.08]);v.socket('Socket_Cargo','Hull',[0,pickup?deck:floor+.4,-zf+.6]);v.socket('Socket_Tow','Hull',[0,floor+.1,-zf-.1]);
 for(const [s,k] of SIDES)v.socket('Socket_Light_'+s,'Hull',[k*hw*.62,hoodH-.2,zf+.05]);
 return [{name:'Drive',duration:1,loop:true,tracks:spin(names)},{name:'Reverse',duration:1.4,loop:true,tracks:spin(names,{dir:-1})},
  {name:'Steer',duration:3,loop:true,tracks:[...['Steer_L','Steer_R'].map(n=>swing(n,'y',[[0,0],[.25,28],[.5,0],[.75,-28],[1,0]])),swing('SteeringWheel','z',[[0,0],[.25,-80],[.5,0],[.75,80],[1,0]])]},
  {name:'DoorsOpen',duration:1,loop:false,tracks:doors.map(([n,a])=>swing(n,'y',[[0,0],[1,a]]))},{name:'HoodOpen',duration:1.2,loop:false,tracks:[swing('Hood','x',[[0,0],[1,-52]])]},{name:'TrunkOpen',duration:1.2,loop:false,tracks:[swing('Trunk','x',[[0,0],[1,pickup?-88:box||o.liftback?62:58]])]}]}
const C=(id,name,role,silhouette,o,colors,passengers=4)=>({id,name,category:'Vehicles',role,crew:1,passengers,silhouette,materials:{Paint1:{color:colors[0],roughness:.35,metallic:.3},Paint2:{color:colors[1],roughness:.45},Paint3:{color:colors[2]||'#2a2c2e',roughness:.8}},build:v=>car(v,o)});
export const CIVIL_CARS=[
 C('microcar','Microcitadine','microcar','deux places très courte et haute, roues aux quatre coins, hayon vertical',{L:2.7,W:1.5,H:1.56,wb:1.85,wr:.27,style:'micro',doors:2,belt:.98,hoodH:.9,ws:.5,tailRake:.22,fo:.42,noseK:.9,tailK:.92,roofMat:'Paint2'},['#e0b020','#2a2c2e'],1),
 C('city-car','Citadine','city-car','petite cinq portes à capot court et hayon incliné',{L:3.75,W:1.66,H:1.48,wb:2.45,wr:.29,style:'hatch',doors:4,belt:.93,hoodH:.84,ws:.62,tailRake:.42,pillars:[.0]},['#c2462a','#1c1c1e']),
 C('compact-sedan','Berline compacte','sedan','trois volumes compacte, coffre court, ligne de toit tendue',{L:4.4,W:1.76,H:1.44,wb:2.65,wr:.31,style:'sedan',doors:4,belt:.9,hoodH:.8,ws:.66,pillars:[-.25]},['#6f7780','#1c1c1e']),
 C('family-sedan','Berline familiale','sedan','grande trois volumes, long capot, coffre profond',{L:4.82,W:1.83,H:1.46,wb:2.8,wr:.32,style:'sedan',doors:4,belt:.92,hoodH:.82,ws:.7,pillars:[-.3]},['#1f4f8f','#1c1c1e']),
 C('luxury-sedan','Berline de luxe','sedan','limousine longue et basse, calandre haute, porte-à-faux arrière étiré',{L:5.25,W:1.92,H:1.48,wb:3.12,wr:.34,style:'sedan',doors:4,belt:.95,hoodH:.88,ws:.72,pillars:[-.3],rearRun:.7,grille:.3,fo:.92,noseK:.88},['#1c1c1e','#b9bcc0']),
 C('estate','Break','estate','break à long pavillon, barres de toit, hayon presque vertical',{L:4.85,W:1.83,H:1.5,wb:2.8,wr:.32,style:'estate',doors:4,belt:.92,hoodH:.82,ws:.7,tailRake:.38,pillars:[-.3,-1.45],rails:true},['#2f6b4f','#1c1c1e']),
 C('coupe','Coupé','coupe','deux portes basse à pavillon fuyant, becquet, longues portières',{L:4.5,W:1.86,H:1.32,wb:2.66,wr:.33,style:'coupe',doors:2,belt:.86,hoodH:.76,ws:.72,rearRun:1.15,roofK:.72,cabEnd:-.75,spoiler:true,liftback:true,noseK:.78},['#b3261e','#1c1c1e'],3),
 C('convertible','Cabriolet','convertible','découvrable deux places plus deux, pare-brise encadré, capote repliée, arceaux',{L:4.3,W:1.8,H:1.3,wb:2.55,wr:.32,style:'cabrio',doors:2,belt:.88,hoodH:.78,ws:.5,cabEnd:-.95,rearRun:.3,noseK:.8},['#e8e6df','#7a3b22'],3),
 C('minivan','Monospace','minivan','monovolume haut à pare-brise avancé, sept places, hayon vertical',{L:4.7,W:1.86,H:1.72,wb:2.86,wr:.32,style:'mpv',doors:4,belt:1.02,hoodH:.94,ws:.85,cowl:1.55,tailRake:.3,pillars:[.35,-.95],fo:.9},['#8a8d8f','#1c1c1e'],6),
 C('compact-suv','SUV compact','suv','SUV court et haut, protections de passage de roue, barres de toit',{L:4.32,W:1.82,H:1.62,wb:2.62,wr:.35,style:'suv',doors:4,belt:1.04,hoodH:.98,ws:.62,tailRake:.36,pillars:[-.1,-1.2],cladding:true,rails:true,gc:.26},['#c2772a','#1c1c1e']),
 C('family-suv','SUV familial','suv','grand SUV à trois vitres latérales, capot haut, hayon droit',{L:4.78,W:1.92,H:1.72,wb:2.82,wr:.37,style:'suv',doors:4,belt:1.1,hoodH:1.04,ws:.66,tailRake:.3,pillars:[-.15,-1.3],cladding:true,rails:true,gc:.28},['#3a4a5c','#1c1c1e'],6),
 C('luxury-suv','SUV de luxe','suv','SUV imposant à calandre haute, flancs lisses, grandes roues',{L:5.12,W:2.0,H:1.82,wb:3.02,wr:.4,style:'suv',doors:4,belt:1.16,hoodH:1.12,ws:.68,tailRake:.26,pillars:[-.2,-1.45],grille:.34,gc:.3,noseK:.9},['#e8e6df','#1c1c1e'],6),
 C('pickup-single','Pickup simple cabine','pickup','cabine deux portes, longue benne, ridelle arrière',{L:5.25,W:1.86,H:1.75,wb:3.2,wr:.38,style:'pickup',doors:2,belt:1.08,hoodH:1.02,ws:.55,gc:.3,cladding:true},['#e8e6df','#1c1c1e'],1),
 C('pickup-double','Pickup double cabine','pickup','cabine quatre portes, benne courte, arceau et garde au sol haute',{L:5.4,W:1.9,H:1.8,wb:3.25,wr:.38,style:'pickup',doors:4,belt:1.1,hoodH:1.04,ws:.55,gc:.32,pillars:[.05],cladding:true,bull:true},['#4a5240','#1c1c1e']),
 C('off-roader','Tout-terrain civil','off-roader','tout-terrain carré à pare-brise droit, roue de secours sur la porte arrière, pare-buffle, galerie',{L:4.4,W:1.86,H:1.9,wb:2.6,wr:.4,style:'offroad',doors:4,belt:1.16,hoodH:1.12,ws:.3,tailRake:.06,pillars:[-.2,-1.2],roofK:.92,gc:.34,spare:true,bull:true,rails:true,cladding:true,noseK:.94,tailK:.96},['#a39468','#1c1c1e']),
];
void V;
