// War Military Collection · lot MIL.02: tanks and armoured vehicles. Fourteen fictional vehicles built from the
// same parts (tracked or wheeled running gear, hull, turret, gun), each with its own proportions and equipment.
// Moving parts are separate nodes: Turret, Barrel, Wheel_L1…, Sprocket_L, Idler_L, Track_L, Hatch_*, Ramp, Blade…
import {V,PI,TAU,spin,swing,slide} from './kit.mjs';
const SIDES=[['L',1],['R',-1]];

// ---------------------------------------------------------------- Running gear
// Tracks: belt, road wheels, sprocket (front) and idler (rear) on each side. Returns the height of the track top.
function tracks(v,{L,W,tw=.55,wheels=6,wr=.33,skirts=true}){const tt=wr*2+.14,names=[];
 for(const [s,x] of SIDES){const cx=x*(W/2-tw/2),x0=cx-tw/2,x1=cx+tw/2,thrown=v.damaged&&s==='L';v.node('Track_'+s,'Hull',[cx,tt/2,0]);
  if(thrown)v.prism('Track_'+s,'Track',[[-L/2-.9,.0],[L/2-1.2,.0],[L/2-1.2,.07],[-L/2-.9,.07]],x0+x*.5,x1+x*.5,{nx:1,cell:9});
  else v.prism('Track_'+s,'Track',[[-L/2+.12,tt],[L/2-.14,tt],[L/2+.12,tt-.26],[L/2-.42,0],[-L/2+.5,0],[-L/2-.08,tt-.34]],x0,x1,{nx:1,cell:9});
  const span=L-1.7,ww=tw+.05;for(let i=0;i<wheels;i++){const z=-span/2+span*i/(wheels-1);names.push(v.wheel('Wheel_'+s+(i+1),'Hull',[cx,wr+.02,z],wr,ww,{kind:'road'}))}
  names.push(v.wheel('Sprocket_'+s,'Hull',[cx,tt-.3,L/2-.16],.27,ww,{kind:'road'}),v.wheel('Idler_'+s,'Hull',[cx,tt-.36,-L/2+.2],.25,ww,{kind:'road'}));
  v.fine(()=>{for(let i=0;i<10;i++){const a=i/10*TAU;v.box('Sprocket_'+s,'DarkMetal',[cx+x*(ww/2),tt-.3+Math.sin(a)*.27,L/2-.16+Math.cos(a)*.27],[.03,.06,.06],{bevel:.3})}});
  v.mid(()=>{for(let i=0;i<Math.ceil(wheels/2);i++)v.wheel('Roller_'+s+(i+1),'Hull',[cx,tt-.1,-span/3+span*.66*i/Math.max(1,Math.ceil(wheels/2)-1)],.09,ww*.5,{kind:'road'})});
  // Fender over the track and side skirts in sections (a wreck has lost some).
  v.box('Hull','paint',[cx,tt+.045,0],[tw+.1,.05,L-.1],{bevel:.2});
  if(skirts){const n=Math.max(3,Math.round(L/1.2));for(let i=0;i<n;i++){if(v.lost('skirt'+s+i,.6))continue;const z=-L/2+.35+(L-.9)*(i+.5)/n;v.box('Hull','paint',[x*(W/2+.02),tt-.2,z],[.04,.5,(L-.9)/n-.03],{bevel:.15})}}}
 return {tt,names}}
// Wheels on axles. Returns the wheel node names.
function axles(v,{W,zs,wr=.55,ww=.42}){const names=[];for(const [s,x] of SIDES)zs.forEach((z,i)=>{names.push(v.wheel('Wheel_'+s+(i+1),'Hull',[x*(W/2-ww/2),wr,z],wr,ww));
  v.mid(()=>v.tube('Hull','DarkMetal',[x*(W/2-ww),wr,z],[0,wr,z],.07,.07,{sides:6,capEnd:false}))});return names}

// ---------------------------------------------------------------- Hulls
// Tracked hull: a tub between the tracks and a deck over them, sloped at the front.
function trackedHull(v,{L,W,H,tw=.55,tt,belly=.42,nose=1.5,rearDrop=.12,casemate=false}){const inner=W/2-tw-.05;
 v.prism('Hull','paint',[[-L/2+.05,tt],[-L/2+.3,belly],[L/2-1.0,belly],[L/2-.12,tt*.8],[L/2-.12,tt]],-inner,inner,{nx:2});
 v.prism('Hull','paint',[[-L/2,tt+.04],[L/2-.05,tt+.04],[L/2-.3,tt+.2],[L/2-nose,H],[-L/2+.25,H],[-L/2,H-rearDrop]],-W/2+.02,W/2-.02,{nx:Math.max(3,Math.round(W/.9))});
 // Lights, tow hooks, exhaust, engine deck.
 for(const [s,x] of SIDES){v.box('Hull','DarkMetal',[x*(W/2-.5),tt+.34,L/2-.42],[.24,.16,.14],{bevel:.3,rotate:[-30,0,0]});v.box('Hull','Light',[x*(W/2-.5),tt+.36,L/2-.37],[.16,.1,.06],{bevel:.4,rotate:[-30,0,0]});
  v.box('Hull','TailLight',[x*(W/2-.4),H-.3,-L/2-.005],[.18,.08,.03],{bevel:.3});v.mid(()=>{v.box('Hull','DarkMetal',[x*.6,tt*.75,L/2-.1],[.12,.16,.1],{bevel:.3});v.box('Hull','DarkMetal',[x*.6,tt*.8,-L/2+.02],[.12,.16,.1],{bevel:.3})})}
 if(!casemate){v.box('Hull','DarkMetal',[0,H+.02,-L/2+1.0],[W*.62,.05,1.2],{bevel:.2});v.fine(()=>{for(let i=0;i<5;i++)v.box('Hull','Metal',[0,H+.05,-L/2+.5+i*.25],[W*.58,.02,.06],{bevel:.2})})}
 v.box('Hull','DarkMetal',[W/2-.28,H-.12,-L/2+.2],[.3,.24,.5],{bevel:.25});v.tube('Hull','DarkMetal',[W/2-.28,H-.1,-L/2-.02],[W/2-.28,H-.1,-L/2-.18],.07,.08,{sides:8});v.socket('Socket_Exhaust','Hull',[W/2-.28,H-.1,-L/2-.2]);
 v.fine(()=>{// Tow cable along the side, tools, a stowage box.
  v.tube('Hull','Metal',[-W/2+.12,H+.03,-L/2+.6],[-W/2+.12,H+.03,L/2-nose-.2],.02,.02,{sides:5});v.box('Hull','Wood',[W/2-.16,H+.04,.2],[.05,.05,1.1],{bevel:.3});v.box('Hull','Metal',[W/2-.16,H+.05,.86],[.2,.03,.24],{bevel:.2});
  v.box('Hull','paint',[-W/2+.3,H+.1,-L/2+.5],[.42,.2,.6],{bevel:.15})})}
// Driver's hatch on the glacis (hinged at the rear edge), with periscopes.
function driverHatch(v,{x=0,y,z,size=.62}){v.node('Hatch_Driver','Hull',[x,y+.03,z-size/2]);v.box('Hatch_Driver','paint',[x,y+.03,z],[size,.05,size],{bevel:.25});v.fine(()=>v.box('Hatch_Driver','DarkMetal',[x+size*.3,y+.07,z],[.06,.03,.2],{bevel:.3}));
 v.mid(()=>{for(const dx of [-.2,0,.2])v.box('Hull','Glass',[x+dx,y+.07,z+size/2+.08],[.14,.07,.06],{bevel:.3})});v.socket('Socket_Driver','Hull',[x,y-.5,z])}
// Wheeled hull: a boat-shaped box above the axles with a sloped nose and a windscreen.
function wheeledHull(v,{L,W,H,floor=.62,nose=1.4,glass=true,wr=.55}){const wb=W-.46;
 v.prism('Hull','paint',[[-L/2,floor+.3],[-L/2+.25,floor],[L/2-.8,floor],[L/2,floor+.5],[L/2-.15,H-.55],[L/2-nose,H],[-L/2+.12,H],[-L/2,H-.2]],-wb/2,wb/2,{nx:Math.max(3,Math.round(wb/.8))});
 v.box('Hull','paint',[0,floor+.5,-.1],[W-.06,.06,L-1.0],{bevel:.2});
 if(glass)for(const [s,x] of SIDES){const a=[x*.12,H-.5,L/2-.2],b=[x*(wb/2-.12),H-.5,L/2-.2],c=[x*(wb/2-.12),H-.08,L/2-nose+.08],d=[x*.12,H-.08,L/2-nose+.08],n=[0,.2,.06];v.quad('Hull','Glass',...[a,b,c,d].map(p=>V.add(p,n)),[0,H-1,0]);
  v.mid(()=>v.box('Hull','Glass',[x*(wb/2+.005),H-.3,L/2-nose-.5],[.03,.26,.6],{bevel:.2}))}
 for(const [s,x] of SIDES){v.box('Hull','Light',[x*(wb/2-.3),floor+.62,L/2-.06],[.2,.12,.06],{bevel:.4});v.box('Hull','TailLight',[x*(wb/2-.25),H-.5,-L/2-.005],[.16,.1,.03],{bevel:.3});
  v.fine(()=>{v.tube('Hull','DarkMetal',[x*(wb/2),H-.2,L/2-nose-.1],[x*(wb/2+.22),H-.05,L/2-nose+.05],.015,.015,{sides:5});v.box('Hull','DarkMetal',[x*(wb/2+.24),H-.02,L/2-nose+.06],[.04,.2,.12],{bevel:.3})})}
 v.box('Hull','DarkMetal',[wb/2-.02,H-.3,-L/2+.9],[.1,.2,.7],{bevel:.3});v.socket('Socket_Exhaust','Hull',[wb/2+.05,H-.3,-L/2+.5]);v.socket('Socket_Driver','Hull',[.5,H-.7,L/2-nose-.4]);void wr}
// Rear ramp on its own node, hinged at the bottom edge.
function ramp(v,{W,L,y0,y1}){v.node('Ramp','Hull',[0,y0,-L/2-.02]);v.box('Ramp','paint',[0,(y0+y1)/2,-L/2-.04],[W,y1-y0,.08],{bevel:.12});v.mid(()=>{v.box('Ramp','paint',[0,(y0+y1)/2,-L/2-.09],[W*.5,(y1-y0)*.6,.04],{bevel:.2});v.box('Ramp','Glass',[W*.25,y1-.25,-L/2-.085],[.16,.1,.02],{bevel:.3})});
 v.socket('Socket_Passengers','Hull',[0,y0+.4,-L/2+1.2])}

// ---------------------------------------------------------------- Turrets and guns
// A turret on its own node (it turns about Y), its gun on a child node (it elevates about X).
function turret(v,{z,y,l,w,h,top=.72,gun,bustle=0,style='cast',roofGun=false,smoke=true,era=false,hatch=true}){const T='Turret';v.node(T,'Hull',[0,y,z],v.damaged?[.03,.3,.05,.95]:null);
 const O=(style==='wedge'?[[-w/2,-l/2],[w/2,-l/2],[w/2*1.05,l*.05],[w*.2,l/2],[-w*.2,l/2],[-w/2*1.05,l*.05]]:style==='box'?[[-w/2,-l/2],[w/2,-l/2],[w/2,l/2-.25],[w*.3,l/2],[-w*.3,l/2],[-w/2,l/2-.25]]
  :[[-w*.3,-l/2],[w*.3,-l/2],[w/2,-l*.2],[w/2,l*.18],[w*.24,l/2],[-w*.24,l/2],[-w/2,l*.18],[-w/2,-l*.2]]).map(([x,dz])=>[x,z+dz]);
 v.tube(T,'DarkMetal',[0,y-.02,z],[0,y+.06,z],Math.min(w,l)*.44,Math.min(w,l)*.44,{sides:14});v.frustum(T,'paint',O,y+.05,y+h,{top,shift:[0,-l*.03]});
 if(bustle){v.box(T,'paint',[0,y+h*.5,z-l/2-bustle/2+.05],[w*.8,h*.62,bustle],{bevel:.15});v.fine(()=>{for(const x of [-1,1])v.tube(T,'Metal',[x*w*.42,y+h*.25,z-l/2],[x*w*.42,y+h*.25,z-l/2-bustle-.1],.015,.015,{sides:4})})}
 if(era)v.fine(()=>{for(const x of [-1,1])for(let i=0;i<3;i++)for(let j=0;j<2;j++)v.box(T,'paint',[x*(w*.3+i*.06),y+.18+j*.2,z+l*.38-i*.3],[.2,.17,.24],{bevel:.15,rotate:[0,x*-38,0]})});
 // Gun: mantlet, barrel, bore evacuator or muzzle brake; recoil and elevation happen on the Barrel node.
 const gy=y+h*.46,gz=z+l/2-.05,B='Barrel',g=gun;v.node(B,T,[0,gy,gz],v.damaged?[.14,0,0,.99]:null);v.box(B,'paint',[0,gy,gz+.1],[g.r*7,g.r*6,.36],{bevel:.3});
 const twin=g.twin?[-g.twin/2,g.twin/2]:[0];for(const dx of twin){v.tube(B,'DarkMetal',[dx,gy,gz+.2],[dx,gy,gz+g.len],g.r,g.r*.92,{sides:10});
  if(g.sleeve)v.tube(B,'paint',[dx,gy,gz+.2],[dx,gy,gz+g.len*.45],g.r*1.5,g.r*1.3,{sides:10});if(g.evac)v.tube(B,'paint',[dx,gy,gz+g.len*.55],[dx,gy,gz+g.len*.7],g.r*1.6,g.r*1.6,{sides:10});
  if(g.brake)v.box(B,'DarkMetal',[dx,gy,gz+g.len-.12],[g.r*4.2,g.r*2.4,.3],{bevel:.25});else v.tube(B,'DarkMetal',[dx,gy,gz+g.len-.14],[dx,gy,gz+g.len],g.r*1.25,g.r*1.25,{sides:10})}
 v.mid(()=>v.tube(B,'DarkMetal',[g.r*5,gy+.02,gz+.15],[g.r*5,gy+.02,gz+.75],.022,.022,{sides:6}));v.socket('Socket_Muzzle',B,[0,gy,gz+g.len+.05]);
 if(g.pod)v.mid(()=>{v.box(T,'paint',[-w/2-.16,y+h*.6,z+.05],[.3,.34,.9],{bevel:.15});for(const dy of [-.08,.08])v.tube(T,'DarkMetal',[-w/2-.16,y+h*.6+dy,z+.4],[-w/2-.16,y+h*.6+dy,z+.52],.06,.06,{sides:8})});
 // Hatch, cupola, sights, smoke dischargers, aerial, roof gun.
 const ty=y+h,hx=w*.2,hz=z-l*.16;if(hatch){v.node('Hatch_Commander',T,[hx,ty+.03,hz-.28]);v.tube('Hatch_Commander','paint',[hx,ty+.0,hz],[hx,ty+.06,hz],.3,.28,{sides:10});v.mid(()=>v.tube(T,'DarkMetal',[hx,ty-.02,hz],[hx,ty+.1,hz],.36,.34,{sides:10,capEnd:false}));
  v.fine(()=>{for(let i=0;i<5;i++){const a=-.9+i*.45;v.box(T,'Glass',[hx+Math.sin(a)*.36,ty+.06,hz+Math.cos(a)*.36],[.12,.07,.05],{bevel:.3,rotate:[0,a*180/PI,0]})}})}
 v.socket('Socket_Commander',T,[hx,ty-.5,hz]);v.socket('Socket_Gunner',T,[-w*.2,ty-.6,z+l*.1]);
 v.mid(()=>{v.box(T,'DarkMetal',[-w*.22,ty+.12,z+l*.18],[.26,.24,.3],{bevel:.2});v.box(T,'Glass',[-w*.22,ty+.14,z+l*.18+.155],[.18,.14,.02],{bevel:.3})});
 if(smoke)v.mid(()=>{for(const x of [-1,1])for(let i=0;i<3;i++){if(v.lost('smoke'+x+i,.4))continue;const p=[x*(w/2*.98),y+h*.55,z+l*.1-i*.16];v.tube(T,'DarkMetal',p,V.add(p,[x*.16,.1,.08]),.045,.045,{sides:6})}});
 v.fine(()=>{if(!v.lost('aerial',.7))v.tube(T,'DarkMetal',[w*.4,ty,z-l*.4],[w*.42,ty+1.5,z-l*.46],.012,.005,{sides:4});v.box(T,'DarkMetal',[w*.4,ty+.04,z-l*.4],[.08,.08,.08],{bevel:.3})});
 v.socket('Socket_Smoke',T,[0,y+h*.55,z+l*.2]);
 if(roofGun){v.node('RoofGun',T,[-w*.18,ty+.2,z-l*.05]);const p=[-w*.18,ty+.2,z-l*.05];v.tube(T,'DarkMetal',[p[0],ty,p[2]],p,.05,.05,{sides:6});v.box('RoofGun','DarkMetal',V.add(p,[0,.06,.02]),[.12,.14,.36],{bevel:.25});v.tube('RoofGun','DarkMetal',V.add(p,[0,.08,.2]),V.add(p,[0,.08,.95]),.018,.016,{sides:6});
  v.mid(()=>v.box('RoofGun','paint',V.add(p,[.12,.04,-.02]),[.14,.16,.24],{bevel:.25}))}
 return {T,B,gy,gz}}
// A low commander's cupola with a machine gun, for carriers: it turns on its own node.
function cupola(v,{x=0,y,z}){v.node('Cupola','Hull',[x,y,z]);v.tube('Cupola','paint',[x,y,z],[x,y+.22,z],.42,.36,{sides:10});v.node('Hatch_Commander','Cupola',[x,y+.24,z-.3]);v.tube('Hatch_Commander','paint',[x,y+.22,z],[x,y+.27,z],.3,.28,{sides:10});
 v.node('Barrel','Cupola',[x,y+.4,z+.2]);v.tube('Cupola','DarkMetal',[x,y+.2,z+.3],[x,y+.4,z+.3],.04,.04,{sides:6});v.box('Barrel','DarkMetal',[x,y+.42,z+.34],[.1,.12,.4],{bevel:.25});v.tube('Barrel','DarkMetal',[x,y+.44,z+.5],[x,y+.44,z+1.25],.02,.018,{sides:6});
 v.mid(()=>{v.box('Barrel','paint',[x+.13,y+.4,z+.32],[.14,.16,.22],{bevel:.25});v.box('Cupola','paint',[x,y+.42,z+.02],[.7,.34,.04],{bevel:.2})});v.socket('Socket_Muzzle','Barrel',[x,y+.44,z+1.3]);v.socket('Socket_Commander','Cupola',[x,y-.4,z])}
const aerials=(v,pts,len=1.6)=>v.spec.noAerials||v.mid(()=>{for(const [i,p] of pts.entries()){if(v.lost('aerial'+i,.6))continue;v.box('Hull','DarkMetal',V.add(p,[0,.05,0]),[.09,.1,.09],{bevel:.3});v.tube('Hull','DarkMetal',p,V.add(p,[0,len+.3*(i%2),-.12]),.013,.005,{sides:4})}});

// ---------------------------------------------------------------- Clips
const drive=(names,o)=>[{name:'Drive',duration:1.2,loop:true,tracks:spin(names,o)},{name:'Reverse',duration:1.6,loop:true,tracks:spin(names,{...o,dir:-1})}];
const turretClips=(gunLen,{node='Turret',elev=[-6,18]}={})=>[{name:'TurretSweep',duration:6,loop:true,tracks:[swing(node,'y',[[0,0],[.25,50],[.5,0],[.75,-50],[1,0]])]},
 {name:'GunElevate',duration:3,loop:true,tracks:[swing('Barrel','x',[[0,0],[.3,-elev[1]],[.6,-elev[0]],[1,0]])]},
 {name:'Fire',duration:.8,loop:false,tracks:[slide('Barrel',[[0,[0,0,0]],[.08,[0,0,-Math.min(.45,gunLen*.09)]],[.5,[0,0,-.04]],[1,[0,0,0]]])]}];
const hatchClip=(nodes,angle=-100)=>({name:'HatchOpen',duration:1,loop:false,tracks:nodes.map(n=>swing(n,'x',[[0,0],[1,angle]]))});
const rampClip=()=>({name:'RampOpen',duration:1.6,loop:false,tracks:[swing('Ramp','x',[[0,0],[1,-112]])]});

// ---------------------------------------------------------------- The fourteen vehicles
const tank=p=>v=>{const {L,W,H}=p,{tt,names}=tracks(v,p);trackedHull(v,{...p,tt});driverHatch(v,{x:p.driverX??0,y:H,z:L/2-(p.nose??1.5)-.45});turret(v,{y:H,...p.turret});
 return [...drive(names),...turretClips(p.turret.gun.len),hatchClip(['Hatch_Commander','Hatch_Driver'])]};
const carrier=(p,extra)=>v=>{const {L,W,H}=p;let names;if(p.wheelZ){names=axles(v,{W,zs:p.wheelZ,wr:p.wr,ww:p.ww});wheeledHull(v,p)}else{const t=tracks(v,p);names=t.names;trackedHull(v,{...p,tt:t.tt,nose:p.nose??1.2});driverHatch(v,{x:W*.22,y:H,z:L/2-(p.nose??1.2)-.4})}
 const clips=[...drive(names)];if(p.ramp!==false){ramp(v,{W:W*.56,L,y0:p.wheelZ?p.floor+.34:.75,y1:H-.14});clips.push(rampClip())}
 if(p.turret){turret(v,{y:H,...p.turret});clips.push(...turretClips(p.turret.gun.len),hatchClip(['Hatch_Commander']))}else if(p.cupola){cupola(v,{y:H,...p.cupola});clips.push(...turretClips(1.2,{node:'Cupola',elev:[-8,40]}),hatchClip(['Hatch_Commander']))}
 // Roof hatches over the troop compartment.
 if(p.roofHatches)v.mid(()=>{for(const x of [-1,1])v.box('Hull','paint',[x*W*.2,H+.03,-L/2+1.1],[W*.3,.05,1.0],{bevel:.2})});
 return [...clips,...(extra?extra(v,p)||[]:[])]};

export const ARMOR=[
 {id:'light-tank',name:'Char léger',role:'light-tank',crew:3,build:tank({L:5.4,W:3.0,H:1.28,wheels:5,wr:.3,tw:.45,nose:1.3,skirts:false,turret:{z:.15,l:2.2,w:1.9,h:.72,top:.8,gun:{len:3.0,r:.055,evac:true},bustle:.45}}),
  silhouette:'bas et court, cinq galets, tourelle arrondie, canon fin à évacuateur'},
 {id:'medium-tank',name:'Char moyen',role:'medium-tank',crew:4,build:tank({L:6.2,W:3.3,H:1.36,wheels:6,wr:.32,tw:.52,turret:{z:.2,l:2.7,w:2.3,h:.85,top:.8,gun:{len:3.9,r:.066,sleeve:true,evac:true},bustle:.6,roofGun:true}}),
  silhouette:'six galets, jupes latérales, tourelle moulée à panier arrière, mitrailleuse de toit'},
 {id:'heavy-tank',name:'Char lourd',role:'heavy-tank',crew:4,build:tank({L:7.4,W:3.9,H:1.6,wheels:7,wr:.37,tw:.72,nose:1.7,turret:{z:.3,l:3.3,w:2.9,h:.95,top:.82,style:'box',gun:{len:4.7,r:.088,brake:true,sleeve:true},bustle:.9,roofGun:true}}),
  silhouette:'massif, sept gros galets, chenilles larges, tourelle carrée haute, canon épais à frein de bouche'},
 {id:'main-battle-tank',name:'Char de combat principal',role:'mbt',crew:3,build:tank({L:7.0,W:3.7,H:1.34,wheels:7,wr:.33,tw:.6,nose:1.8,turret:{z:.1,l:3.6,w:2.9,h:.82,top:.84,style:'wedge',era:true,gun:{len:5.3,r:.07,sleeve:true,evac:true},bustle:1.1,roofGun:true}}),
  silhouette:'long et bas, tourelle en coin à briques réactives, long canon lisse, grand panier arrière'},
 {id:'tank-destroyer',name:'Chasseur de chars',role:'tank-destroyer',crew:4,silhouette:'sans tourelle : casemate basse inclinée, très long canon dans la caisse',
  build:v=>{const p={L:6.4,W:3.3,H:1.3,wheels:6,wr:.32,tw:.52,nose:1.2},{L,W,H}=p,{tt,names}=tracks(v,p);trackedHull(v,{...p,tt,casemate:true});
   // Fixed casemate; the gun mount turns a little on its own node, the barrel elevates on a child node.
   v.frustum('Hull','paint',[[-W/2+.25,-1.9],[W/2-.25,-1.9],[W/2-.2,.9],[W*.25,1.9],[-W*.25,1.9],[-W/2+.2,.9]],H,H+.85,{top:.74,shift:[0,-.25],nv:1});
   v.node('Mount','Hull',[0,H+.42,1.7]);v.ball('Mount','paint',[0,H+.42,1.7],[.42,.36,.36],{segments:10,rings:6});v.node('Barrel','Mount',[0,H+.42,1.9],v.damaged?[.12,0,0,.99]:null);
   v.tube('Barrel','DarkMetal',[0,H+.42,1.9],[0,H+.42,7.2],.075,.068,{sides:10});v.tube('Barrel','paint',[0,H+.42,1.9],[0,H+.42,3.8],.12,.1,{sides:10});v.box('Barrel','DarkMetal',[0,H+.42,7.05],[.32,.18,.34],{bevel:.25});v.socket('Socket_Muzzle','Barrel',[0,H+.42,7.3]);
   v.node('Hatch_Commander','Hull',[.6,H+.88,-1.0]);v.tube('Hatch_Commander','paint',[.6,H+.85,-.7],[.6,H+.91,-.7],.3,.28,{sides:10});v.mid(()=>{v.box('Hull','DarkMetal',[-.6,H+.95,.2],[.28,.22,.3],{bevel:.2});v.box('Hull','Glass',[-.6,H+.97,.355],[.2,.12,.02],{bevel:.3})});
   driverHatch(v,{x:-W*.24,y:H,z:L/2-1.55,size:.5});v.socket('Socket_Commander','Hull',[.6,H+.3,-.7]);v.socket('Socket_Gunner','Hull',[-.5,H+.3,.6]);aerials(v,[[W/2-.5,H+.85,-1.6]]);
   return [...drive(names),{name:'GunTraverse',duration:5,loop:true,tracks:[swing('Mount','y',[[0,0],[.25,12],[.5,0],[.75,-12],[1,0]])]},{name:'GunElevate',duration:3,loop:true,tracks:[swing('Barrel','x',[[0,0],[.3,-12],[.6,5],[1,0]])]},
    {name:'Fire',duration:.8,loop:false,tracks:[slide('Barrel',[[0,[0,0,0]],[.08,[0,0,-.45]],[.5,[0,0,-.04]],[1,[0,0,0]]])]},hatchClip(['Hatch_Commander','Hatch_Driver'])]}},
 {id:'ifv-tracked',name:'Véhicule de combat d\'infanterie chenillé',role:'ifv',crew:3,passengers:7,build:carrier({L:6.6,W:3.3,H:1.82,wheels:6,wr:.32,tw:.5,nose:1.9,roofHatches:true,turret:{z:.5,l:1.9,w:1.7,h:.6,style:'box',top:.8,gun:{len:2.6,r:.036,brake:false,pod:true},smoke:true}}),
  silhouette:'caisse haute à nez plongeant, petite tourelle à canon automatique et pod de missiles, rampe arrière'},
 {id:'ifv-wheeled',name:'Véhicule de combat d\'infanterie à roues',role:'ifv',crew:3,passengers:8,build:carrier({L:7.6,W:3.0,H:2.05,floor:.7,nose:1.7,wheelZ:[2.7,1.3,-.9,-2.4],wr:.58,ww:.44,roofHatches:true,turret:{z:.2,l:1.9,w:1.7,h:.6,style:'box',top:.8,gun:{len:2.6,r:.036,pod:true}}}),
  silhouette:'huit roues, caisse longue en coin, tourelle à canon automatique, rampe arrière'},
 {id:'apc-tracked',name:'Transport de troupes chenillé',role:'apc',crew:2,passengers:11,build:carrier({L:5.5,W:2.9,H:1.85,wheels:5,wr:.3,tw:.42,nose:.9,skirts:false,roofHatches:true,cupola:{x:-.45,z:.9}}),
  silhouette:'boîte chenillée à cinq galets, face avant presque droite, tourelleau à mitrailleuse, rampe arrière'},
 {id:'apc-wheeled',name:'Transport de troupes à roues',role:'apc',crew:2,passengers:10,build:carrier({L:6.4,W:2.8,H:1.95,floor:.7,nose:1.5,wheelZ:[2.1,.2,-1.9],wr:.58,ww:.44,roofHatches:true,cupola:{x:0,z:.6}}),
  silhouette:'six roues, caisse en coin, tourelleau à mitrailleuse, rampe arrière'},
 {id:'amphibious-armor',name:'Blindé amphibie',role:'amphibious',crew:3,passengers:8,silhouette:'caisse en forme de coque à étrave relevée, volet brise-lames, hydrojets à l\'arrière, petite tourelle',
  build:carrier({L:7.4,W:3.3,H:1.95,wheels:6,wr:.3,tw:.46,nose:2.3,skirts:false,belly:.36,roofHatches:true,turret:{z:.3,l:1.8,w:1.6,h:.55,style:'cast',gun:{len:2.2,r:.034},smoke:false}},(v,p)=>{const {L,W,H}=p;
   // Boat bow under the nose, trim vane hinged on the bow (raised before swimming), two water jets, a snorkel.
   v.prism('Hull','paint',[[L/2-.2,.5],[L/2+.75,1.05],[L/2+.6,1.25],[L/2-.2,1.0]],-W/2+.1,W/2-.1,{nx:3});v.node('TrimVane','Hull',[0,1.22,L/2+.6]);v.box('TrimVane','paint',[0,1.26,L/2+.2],[W*.8,.05,.85],{bevel:.15,rotate:[-24,0,0]});
   for(const x of [-1,1]){v.tube('Hull','DarkMetal',[x*.75,.72,-L/2-.02],[x*.75,.72,-L/2-.32],.2,.17,{sides:10});v.socket('Socket_Jet'+(x>0?'L':'R'),'Hull',[x*.75,.72,-L/2-.36])}
   v.mid(()=>v.tube('Hull','DarkMetal',[-W/2+.4,H,-L/2+.7],[-W/2+.4,H+.9,-L/2+.7],.07,.07,{sides:8}));return [{name:'TrimVaneRaise',duration:1.4,loop:false,tracks:[swing('TrimVane','x',[[0,0],[1,-70]])]}]})},
 {id:'recon-armor',name:'Blindé de reconnaissance',role:'recon',crew:3,silhouette:'six roues, court et bas, tourelle légère, mât d\'observation télescopique',
  build:carrier({L:5.4,W:2.6,H:1.62,floor:.62,nose:1.5,wheelZ:[1.75,.1,-1.6],wr:.52,ww:.38,ramp:false,turret:{z:-.1,l:1.7,w:1.5,h:.5,style:'cast',gun:{len:2.3,r:.034},smoke:true}},(v,p)=>{const {L,H}=p,m=[.5,H,-L/2+.6];
   // Telescopic sensor mast: the upper section slides up, the sensor head turns.
   v.tube('Hull','DarkMetal',m,V.add(m,[0,.5,0]),.07,.07,{sides:8});v.node('Mast','Hull',V.add(m,[0,.5,0]));v.tube('Mast','Metal',V.add(m,[0,.1,0]),V.add(m,[0,.8,0]),.045,.045,{sides:8});v.node('Sensor','Mast',V.add(m,[0,.8,0]));
   v.box('Sensor','DarkMetal',V.add(m,[0,.95,0]),[.34,.26,.26],{bevel:.25});v.box('Sensor','Glass',V.add(m,[0,.95,.135]),[.24,.16,.02],{bevel:.3});v.socket('Socket_Sensor','Sensor',V.add(m,[0,.95,.2]));
   return [{name:'MastRaise',duration:2,loop:false,tracks:[slide('Mast',[[0,[0,0,0]],[1,[0,1.5,0]]])]},{name:'SensorScan',duration:6,loop:true,tracks:[swing('Sensor','y',[[0,0],[.25,90],[.5,0],[.75,-90],[1,0]])]}]})},
 {id:'command-armor',name:'Blindé de commandement',role:'command',crew:2,passengers:6,silhouette:'caisse chenillée surélevée, forêt d\'antennes, mât télescopique, groupe électrogène sur le toit',
  build:carrier({L:5.9,W:3.0,H:2.2,wheels:5,wr:.3,tw:.44,nose:.9,skirts:false},(v,p)=>{const {L,W,H}=p;aerials(v,[[W/2-.3,H,-L/2+.4],[-W/2+.3,H,-L/2+.4],[W/2-.3,H,.6],[-W/2+.3,H,.2]],2.2);
   v.box('Hull','paint',[W*.2,H+.2,-.6],[1.0,.4,1.3],{bevel:.15});v.mid(()=>{v.box('Hull','DarkMetal',[W*.2,H+.42,-.6],[.8,.04,1.0],{bevel:.2});v.box('Hull','paint',[-W*.25,H+.14,1.2],[.7,.28,.9],{bevel:.2})});
   const m=[-W*.25,H,-L/2+.9];v.tube('Hull','DarkMetal',m,V.add(m,[0,.6,0]),.09,.09,{sides:8});v.node('Mast','Hull',V.add(m,[0,.6,0]));v.tube('Mast','Metal',V.add(m,[0,.1,0]),V.add(m,[0,1.3,0]),.05,.05,{sides:8});
   v.node('Dish','Mast',V.add(m,[0,1.3,0]));v.tube('Dish','paint',V.add(m,[0,1.45,.02]),V.add(m,[0,1.45,.14]),.42,.1,{sides:12});v.tube('Dish','DarkMetal',V.add(m,[0,1.45,.02]),V.add(m,[0,1.45,-.25]),.02,.02,{sides:5});v.box('Dish','DarkMetal',V.add(m,[0,1.35,.1]),[.1,.2,.1],{bevel:.3});
   v.node('Hatch_Commander','Hull',[.5,H+.03,.5]);v.tube('Hatch_Commander','paint',[.5,H,.8],[.5,H+.06,.8],.3,.28,{sides:10});v.socket('Socket_Commander','Hull',[.5,H-.5,.8]);v.socket('Socket_Antenna','Dish',V.add(m,[0,1.45,0]));
   return [{name:'MastRaise',duration:2.4,loop:false,tracks:[slide('Mast',[[0,[0,0,0]],[1,[0,2.2,0]]])]},{name:'DishScan',duration:8,loop:true,tracks:[swing('Dish','y',[[0,0],[.5,180],[1,360]])]},hatchClip(['Hatch_Commander'])]})},
 {id:'recovery-armor',name:'Blindé de dépannage',role:'recovery',crew:3,silhouette:'châssis de char sans tourelle, grue repliée le long du flanc, treuil, bêche d\'ancrage à l\'arrière',
  build:v=>{const p={L:6.8,W:3.5,H:1.5,wheels:6,wr:.33,tw:.56,nose:1.3},{L,W,H}=p,{tt,names}=tracks(v,p);trackedHull(v,{...p,tt,casemate:true});driverHatch(v,{x:-W*.2,y:H,z:L/2-1.75,size:.5});
   v.frustum('Hull','paint',[[-W/2+.3,-.2],[.2,-.2],[.2,1.9],[-W/2+.3,1.9]],H,H+.75,{top:.86,shift:[0,-.1]});v.socket('Socket_Commander','Hull',[-.6,H+.2,.8]);
   // Crane: the base turns (CraneBase), the boom lifts (CraneBoom), the hook hangs from the boom tip.
   const b=[W/2-.75,H,.9];v.node('CraneBase','Hull',b);v.tube('CraneBase','paint',b,V.add(b,[0,.5,0]),.34,.3,{sides:10});v.node('CraneBoom','CraneBase',V.add(b,[0,.45,0]));
   v.box('CraneBoom','paint',V.add(b,[0,.5,-2.1]),[.32,.34,4.4],{bevel:.12});v.mid(()=>{v.box('CraneBoom','DarkMetal',V.add(b,[0,.72,-1.2]),[.14,.12,1.8],{bevel:.3});v.tube('CraneBoom','Metal',V.add(b,[0,.34,-4.2]),V.add(b,[0,.0,-4.2]),.012,.012,{sides:4});v.box('CraneBoom','DarkMetal',V.add(b,[0,-.06,-4.2]),[.12,.16,.08],{bevel:.3})});
   v.socket('Socket_Hook','CraneBoom',V.add(b,[0,-.14,-4.2]));v.tube('Hull','DarkMetal',[-.2,H+.2,-L/2+.9],[.5,H+.2,-L/2+.9],.26,.26,{sides:10});v.mid(()=>v.tube('Hull','Metal',[-.22,H+.2,-L/2+.9],[.52,H+.2,-L/2+.9],.3,.3,{sides:10,capStart:false,capEnd:false}));
   v.node('Spade','Hull',[0,.9,-L/2-.05]);v.box('Spade','paint',[0,.75,-L/2-.35],[W*.82,.5,.1],{bevel:.15,rotate:[20,0,0]});for(const x of [-1,1])v.box('Spade','DarkMetal',[x*W*.3,.85,-L/2-.2],[.1,.12,.4],{bevel:.25});
   v.node('Hatch_Commander','Hull',[-.6,H+.78,.5]);v.tube('Hatch_Commander','paint',[-.6,H+.75,.8],[-.6,H+.81,.8],.3,.28,{sides:10});aerials(v,[[-W/2+.5,H+.75,0]]);v.fine(()=>{v.box('Hull','paint',[-W/2+.45,H+.14,-1.6],[.6,.28,1.4],{bevel:.15})});
   return [...drive(names),{name:'CraneTurn',duration:6,loop:true,tracks:[swing('CraneBase','y',[[0,0],[.5,-120],[1,0]])]},{name:'CraneLift',duration:3,loop:false,tracks:[swing('CraneBoom','x',[[0,0],[1,48]])]},{name:'SpadeLower',duration:1.5,loop:false,tracks:[swing('Spade','x',[[0,0],[1,58]])]},hatchClip(['Hatch_Commander','Hatch_Driver'])]}},
 {id:'engineer-armor',name:'Blindé du génie',role:'engineer',crew:3,silhouette:'lame de bulldozer large à l\'avant, bras d\'excavatrice articulé sur le toit, châssis de char',
  build:v=>{const p={L:6.6,W:3.5,H:1.5,wheels:6,wr:.33,tw:.56,nose:1.2},{L,W,H}=p,{tt,names}=tracks(v,p);trackedHull(v,{...p,tt,casemate:true});driverHatch(v,{x:W*.2,y:H,z:L/2-1.65,size:.5});
   v.frustum('Hull','paint',[[-.3,-1.7],[W/2-.3,-1.7],[W/2-.3,1.5],[-.3,1.5]],H,H+.7,{top:.86});v.socket('Socket_Commander','Hull',[.7,H+.2,.2]);
   // Dozer blade on two push arms (Blade node, hinged on the hull sides).
   v.node('Blade','Hull',[0,.75,L/2-.5]);for(const x of [-1,1])v.box('Blade','DarkMetal',[x*(W/2-.5),.62,L/2+.2],[.16,.18,1.5],{bevel:.2});v.prism('Blade','paint',[[L/2+.95,.05],[L/2+1.2,.3],[L/2+1.15,1.1],[L/2+.9,1.2],[L/2+.82,.6]],-W/2-.25,W/2+.25,{nx:4});
   v.mid(()=>v.box('Blade','Metal',[0,.07,L/2+1.02],[W+.5,.08,.16],{bevel:.2}));
   // Excavator arm: slewing base, two boom sections, bucket.
   const b=[-W/2+.85,H,.3];v.node('ArmBase','Hull',b);v.tube('ArmBase','paint',b,V.add(b,[0,.4,0]),.4,.36,{sides:10});v.node('Arm1','ArmBase',V.add(b,[0,.35,.1]));v.box('Arm1','paint',V.add(b,[0,1.05,.7]),[.26,.3,2.3],{bevel:.12,rotate:[-38,0,0]});
   const e=V.add(b,[0,1.75,1.6]);v.node('Arm2','Arm1',e);v.box('Arm2','paint',V.add(e,[0,-.45,.75]),[.22,.24,1.9],{bevel:.12,rotate:[32,0,0]});const k=V.add(e,[0,-.95,1.55]);v.node('Bucket','Arm2',k);
   v.prism('Bucket','DarkMetal',[[k[2]-.1,k[1]+.1],[k[2]+.45,k[1]],[k[2]+.5,k[1]-.45],[k[2]+.05,k[1]-.4]],b[0]-.35,b[0]+.35,{nx:1});v.mid(()=>{for(const [n,a,c] of [['Arm1',V.add(b,[0,.6,.5]),V.add(b,[0,1.2,1.2])],['Arm2',V.add(e,[0,.1,.2]),V.add(e,[0,-.3,.9])]])v.tube(n,'Metal',a,c,.05,.05,{sides:6})});
   v.node('Hatch_Commander','Hull',[.7,H+.73,-.1]);v.tube('Hatch_Commander','paint',[.7,H+.7,.2],[.7,H+.76,.2],.3,.28,{sides:10});aerials(v,[[W/2-.5,H+.7,-1.4]]);
   return [...drive(names),{name:'BladeLower',duration:1.4,loop:false,tracks:[swing('Blade','x',[[0,-14],[1,6]])]},{name:'ArmTurn',duration:6,loop:true,tracks:[swing('ArmBase','y',[[0,0],[.5,90],[1,0]])]},
    {name:'ArmDig',duration:4,loop:true,tracks:[swing('Arm1','x',[[0,0],[.5,24],[1,0]]),swing('Arm2','x',[[0,0],[.5,-30],[1,0]]),swing('Bucket','x',[[0,0],[.4,50],[.7,-20],[1,0]])]},hatchClip(['Hatch_Commander','Hatch_Driver'])]}},
];
void PI;
// Shared with the other families (land.mjs).
export {SIDES,cupola,aerials,drive,turretClips,hatchClip};
export {tracks,axles,trackedHull,driverHatch,turret};
