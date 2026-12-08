// WarLike Originals · OVNI (lot UFO.01): six original flying craft. No film, game or franchise design is reproduced:
// generic saucers, a wedge, a cylinder and a probe. Built with the vehicle kit, so the three visual states, the LODs,
// the pivots and the sockets follow the vehicle collections. Facing +Z, metres, origin on the ground under the centre.
// The hull never moves in a clip. Clips: RotorSpin (the drive ring), GearUp, RampOpen, BeamOpen, BayOpen, SensorScan.
import {quat,slide,swing,TAU} from './kit.mjs';
export const UFO_MATERIALS={Paint1:{color:'#9aa3ad',metallic:.75,roughness:.35},Paint2:{color:'#6f7882',metallic:.75,roughness:.4},Paint3:{color:'#b9c0c7',metallic:.7,roughness:.3},Insignia:{color:'#2f3a44',roughness:.6},
 Glow:{color:'#7ef2d0',roughness:.3,emissive:'#7ef2d0'},Beam:{color:'#c8fff0',roughness:.2,emissive:'#c8fff0'},Glass:{color:'#1d3b46',metallic:.4,roughness:.1}};
const ring=(n,r,y,phase=0)=>Array.from({length:n},(_,i)=>{const a=phase+i*TAU/n;return [Math.sin(a)*r,y,Math.cos(a)*r,a]});
/** Body of revolution around +Y from [radius, height] rings. */
const lathe=(v,node,material,profile,sides=24)=>{for(let i=0;i<profile.length-1;i++){const [r0,y0]=profile[i],[r1,y1]=profile[i+1];v.tube(node,Array.isArray(material)?material[i]:material,[0,y0,0],[0,y1,0],r0,r1,{sides,capStart:i===0,capEnd:i===profile.length-2})}};
const turn=(node,axis='y',steps=8)=>({node,rotation:Array.from({length:steps+1},(_,i)=>[i/steps,quat(axis,i*360/steps)])});
/** A segmented drive ring on its own node: plates around the axis. */
const driveRing=(v,name,r,y,n,size,material='DarkMetal')=>{v.node(name,'Hull',[0,y,0]);if(v.lost(name,.5))return name;for(const [x,yy,z,a] of ring(v.lod===2?Math.ceil(n/2):n,r,y))v.box(name,material,[x,yy,z],size,{bevel:.2,rotate:[0,a*180/Math.PI,0]});
 v.mid(()=>{for(const [x,yy,z] of ring(4,r,y-size[1]*.6,.4))v.box(name,'Glow',[x,yy,z],[size[0]*.4,size[1]*.3,size[0]*.4],{bevel:.3})});return name};
/** Telescopic landing legs: each slides up into the hull (GearUp). Returns the tracks. */
const legs=(v,n,r,top,travel,rad=.09,phase=0)=>ring(n,r,top,phase).map(([x,y,z],i)=>{const name=v.node('Leg_'+(i+1),'Hull',[x,y,z]);if(!v.lost(name,.35)){v.tube(name,'Metal',[x,y,z],[x*1.12,.12,z*1.12],rad,rad*.7,{sides:6});v.tube(name,'DarkMetal',[x*1.12,.12,z*1.12],[x*1.12,0,z*1.12],rad*2.6,rad*3,{sides:8})}
 return slide(name,[[0,[0,0,0]],[1,[-x*.12,travel,-z*.12]]])});
const rimLights=(v,n,r,y,s=.12,material='Light')=>v.mid(()=>{for(const [x,yy,z,a] of ring(v.lod?Math.ceil(n/2):n,r,y))v.box('Hull',material,[x,yy,z],[s,s*.7,s],{bevel:.4,rotate:[0,a*180/Math.PI,0]})});
const hover=(v,height,o={})=>{v.spec.hover={restsOn:'landing gear',cruiseHeight:height,liftPoint:[0,+(height*.5).toFixed(2),0],...o}};
export const UFO_SHIPS=[
 {id:'scout-saucer',name:'Soucoupe éclaireur',role:'scout',crew:2,silhouette:'disque de 8 m, dôme vitré, anneau moteur sous la coque, trois pieds télescopiques',
  build:v=>{lathe(v,'Hull',['Paint2','Paint1','Paint2','Paint1','Paint3'],[[.7,1.25],[2.7,1.35],[3.95,1.72],[4,1.82],[2.7,2.15],[1.45,2.3]]);v.tube('Hull','DarkMetal',[0,1.74,0],[0,1.82,0],4.06,4.06,{sides:24});v.ball('Hull','Glass',[0,2.32,0],[1.3,.85,1.3],{segments:14,rings:7});
   v.tube('Hull','Glow',[0,1.25,0],[0,1.15,0],.62,.5,{sides:12});rimLights(v,12,3.8,1.9);v.fine(()=>{v.box('Hull','Insignia',[0,2.12,2.5],[.5,.04,.7],{bevel:.2,rotate:[14,0,0]});for(const [x,y,z,a] of ring(6,2.1,2.26,.3))v.box('Hull','DarkMetal',[x,y,z],[.3,.05,.5],{bevel:.2,rotate:[0,a*180/Math.PI,0]})});
   driveRing(v,'Ring',3,1.36,10,[.9,.14,.5]);const gear=legs(v,3,1.9,1.3,.95);v.socket('Socket_Pilot','Hull',[0,2.1,.2]);v.socket('Socket_Beam','Hull',[0,1.15,0]);v.socket('Socket_Hatch','Hull',[0,1.3,-1.4]);hover(v,6);
   return [{name:'RotorSpin',duration:2,loop:true,tracks:[turn('Ring')]},{name:'GearUp',duration:1.2,loop:false,tracks:gear}]}},
 {id:'abductor-saucer',name:'Soucoupe d\'enlèvement',role:'abductor',crew:3,passengers:6,silhouette:'disque de 12 m à deux étages, iris d\'émetteur sous le ventre, rampe ventrale, quatre pieds',
  build:v=>{lathe(v,'Hull','paint',[[1.6,1.9],[4.2,2.05],[5.9,2.6],[6,2.78],[4.4,3.3],[2.9,3.5]]);lathe(v,'Hull','Paint2',[[2.9,3.5],[2.7,4.1],[1.9,4.5],[.8,4.62]],18);v.tube('Hull','DarkMetal',[0,2.66,0],[0,2.78,0],6.08,6.08,{sides:28});
   v.mid(()=>{for(const [x,y,z,a] of ring(v.lod?6:12,2.78,3.85))v.box('Hull','Glass',[x,y,z],[.5,.3,.12],{bevel:.3,rotate:[0,a*180/Math.PI,0]})});rimLights(v,16,5.7,2.9,.16);v.tube('Hull','DarkMetal',[0,1.9,0],[0,1.78,0],1.7,1.5,{sides:16});v.tube('Hull','Beam',[0,1.84,0],[0,1.8,0],1.2,1.2,{sides:14});
   // Iris: six petals closing the emitter; they slide outwards (BeamOpen).
   const iris=ring(6,.62,1.76).map(([x,y,z,a],i)=>{const n=v.node('Iris_'+(i+1),'Hull',[x,y,z]);if(!v.lost(n,.4))v.box(n,'Metal',[x,y,z],[1.05,.05,1.25],{bevel:.15,rotate:[0,a*180/Math.PI,0]});return slide(n,[[0,[0,0,0]],[1,[x*1.4,0,z*1.4]]])});
   v.node('Ramp','Hull',[0,2.0,-3.2]);if(!v.lost('Ramp',.4)){v.box('Ramp','Paint2',[0,1.98,-4.3],[1.8,.1,2.2],{bevel:.1});v.fine(()=>{for(const z of [-3.6,-4.2,-4.8])v.box('Ramp','DarkMetal',[0,2.04,z],[1.5,.03,.1],{bevel:.2})})}
   driveRing(v,'Ring',4.9,2.12,14,[1.1,.18,.6]);const gear=legs(v,4,3.6,2.05,1.5,.12,TAU/8);v.socket('Socket_Beam','Hull',[0,1.78,0]);v.socket('Socket_Ramp','Hull',[0,0,-6]);v.socket('Socket_Pilot','Hull',[0,3.9,.6]);v.socket('Socket_Cargo','Hull',[0,2.3,0]);hover(v,10);
   return [{name:'RotorSpin',duration:2.6,loop:true,tracks:[turn('Ring')]},{name:'GearUp',duration:1.4,loop:false,tracks:gear},{name:'BeamOpen',duration:1,loop:false,tracks:iris},{name:'RampOpen',duration:1.6,loop:false,tracks:[swing('Ramp','x',[[0,0],[1,-38]])]}]}},
 {id:'mothership',name:'Vaisseau-mère',role:'mothership',crew:40,passengers:200,budget:16000,silhouette:'disque de 44 m, tour centrale, flèche ventrale, grand anneau tournant, six portes de hangar, huit pieds',
  build:v=>{lathe(v,'Hull','paint',[[5,6.2],[14,6.6],[21.6,8],[22,8.6],[15,10.4],[8,11.2]],32);v.tube('Hull','DarkMetal',[0,8.1,0],[0,8.6,0],22.2,22.2,{sides:32});lathe(v,'Hull','Paint2',[[8,11.2],[7,13.5],[4.6,15],[2,15.6]],20);v.ball('Hull','Glass',[0,15.5,0],[2.4,1.3,2.4],{segments:12,rings:6});
   lathe(v,'Hull','Paint2',[[5,6.2],[3.6,4.4],[1.6,3.4]],16);v.tube('Hull','Beam',[0,3.4,0],[0,3.2,0],1.3,1,{sides:12});rimLights(v,24,21,8.9,.5);
   v.mid(()=>{for(const [x,y,z,a] of ring(v.lod?8:16,7.4,12.4))v.box('Hull','Light',[x,y,z],[.9,.5,.2],{bevel:.3,rotate:[0,a*180/Math.PI,0]});for(const [x,y,z,a] of ring(6,11,10.9,TAU/12))v.box('Hull','Paint3',[x,y,z],[1.6,.5,5],{bevel:.15,rotate:[0,a*180/Math.PI,0]})});
   v.fine(()=>{for(const [x,y,z,a] of ring(12,17.5,9.86))v.box('Hull','Insignia',[x,y,z],[1.2,.12,2.4],{bevel:.2,rotate:[-14,a*180/Math.PI,0]})});
   const doors=ring(6,13.5,6.56).map(([x,y,z,a],i)=>{const n=v.node('HangarDoor_'+(i+1),'Hull',[x,y,z]);if(!v.lost(n,.3)){v.box('Hull','Hole',[x,y+.06,z],[3.4,.1,4.4],{bevel:.05,rotate:[0,a*180/Math.PI,0]});v.box(n,'Metal',[x,y-.04,z],[3.6,.16,4.6],{bevel:.08,rotate:[0,a*180/Math.PI,0]})}return slide(n,[[0,[0,0,0]],[1,[-Math.cos(a)*3.5,0,Math.sin(a)*3.5]]])});
   driveRing(v,'Ring',18.6,6.9,20,[3.2,.5,1.6]);const gear=legs(v,8,9.5,6.4,3.5,.32);v.socket('Socket_Beam','Hull',[0,3.2,0]);v.socket('Socket_Bridge','Hull',[0,15,0]);doors.forEach((_,i)=>{const [x,y,z]=ring(6,13.5,6.4)[i];v.socket('Socket_Hangar_'+(i+1),'Hull',[x,y,z])});hover(v,60);
   return [{name:'RotorSpin',duration:8,loop:true,tracks:[turn('Ring')]},{name:'GearUp',duration:3,loop:false,tracks:gear},{name:'BayOpen',duration:2.4,loop:false,tracks:doors}]}},
 {id:'delta-craft',name:'Aile triangulaire',role:'interceptor',crew:1,silhouette:'triangle sombre de 16 m, trois feux d\'angle et un feu central sous le ventre, deux dérives, trois pieds',
  materials:{Paint1:{color:'#2a2f36',metallic:.6,roughness:.45},Paint2:{color:'#1c2026',metallic:.6,roughness:.5},Paint3:{color:'#3b424b',metallic:.6,roughness:.4},Glow:{color:'#ff8a3c',roughness:.3,emissive:'#ff8a3c'}},
  build:v=>{const tri=[[0,8.6],[7.6,-6.4],[-7.6,-6.4]];v.frustum('Hull','paint',tri,1.5,2.3,{top:.55,shift:[0,-.6],nv:2});v.frustum('Hull','Paint2',tri,1.5,1.2,{top:.7,shift:[0,-.3]});v.ball('Hull','Glass',[0,2.3,1.4],[.9,.5,1.8],{segments:10,rings:5});
   for(const [x,z] of [[0,6.4],[5.6,-5.2],[-5.6,-5.2]]){v.tube('Hull','DarkMetal',[x,1.24,z],[x,1.14,z],.75,.65,{sides:12});v.tube('Hull','Glow',[x,1.14,z],[x,1.1,z],.55,.55,{sides:12})}v.tube('Hull','Beam',[0,1.2,-1],[0,1.12,-1],1.1,1.1,{sides:14});
   for(const x of [-1,1]){v.box('Hull','Paint3',[x*3.2,2.7,-5.2],[.16,1.3,2],{bevel:.15,rotate:[0,0,x*-18]});v.mid(()=>v.box('Hull','TailLight',[x*3.42,3.3,-6.1],[.1,.14,.2],{bevel:.3}))}
   v.fine(()=>{for(const x of [-1,1]){v.box('Hull','Insignia',[x*2.6,2.08,-1.5],[1.4,.05,.5],{bevel:.2,rotate:[0,x*-27,x*-6]});v.box('Hull','DarkMetal',[x*4.4,1.75,-6.3],[2.6,.4,.3],{bevel:.2})}});v.box('Hull','Glow',[0,1.7,-6.42],[3,.3,.12],{bevel:.3});
   const gear=legs(v,3,4.6,1.3,1,.1);v.socket('Socket_Pilot','Hull',[0,2.1,1.4]);v.socket('Socket_Beam','Hull',[0,1.12,-1]);v.socket('Socket_Weapon_L','Hull',[4.6,1.4,1]);v.socket('Socket_Weapon_R','Hull',[-4.6,1.4,1]);hover(v,30);
   return [{name:'GearUp',duration:1.2,loop:false,tracks:gear}]}},
 {id:'cylinder-ship',name:'Vaisseau cylindre',role:'carrier',crew:12,passengers:40,silhouette:'cylindre de 30 m aux bouts arrondis, rangée de hublots, anneau tournant au milieu, trappe ventrale, quatre pieds',
  build:v=>{const R=2.5,y=3.9,seg=[[-15,.4],[-14,1.5],[-12,2.2],[-9,R],[9,R],[12,2.2],[14,1.5],[15,.4]];for(let i=0;i<seg.length-1;i++)v.tube('Hull',i===3?'paint':i%2?'Paint2':'Paint3',[0,y,seg[i][0]],[0,y,seg[i+1][0]],seg[i][1],seg[i+1][1],{sides:20,capStart:i===0,capEnd:i===seg.length-2});
   v.tube('Hull','Glow',[0,y,-15.15],[0,y,-15],.3,.4,{sides:10});v.ball('Hull','Glass',[0,y+.5,13.2],[1.3,.8,1.4],{segments:10,rings:5});v.mid(()=>{for(const x of [-1,1])for(let z=-7.5;z<=7.5;z+=v.lod?3:1.5)if(Math.abs(z)>1.6)v.box('Hull','Light',[x*(R-.02),y+.6,z],[.1,.4,.6],{bevel:.3})});
   v.node('Ring','Hull',[0,y,0]);if(!v.lost('Ring',.4)){v.tube('Ring','DarkMetal',[0,y,-1.1],[0,y,1.1],R+.5,R+.5,{sides:20,capStart:false,capEnd:false});for(let i=0;i<8;i++){const a=i*TAU/8;v.box('Ring',i%2?'Glow':'Metal',[Math.sin(a)*(R+.62),y+Math.cos(a)*(R+.62),0],[.7,.3,1.6],{bevel:.2,rotate:[0,0,-a*180/Math.PI]})}}
   v.node('BayDoor','Hull',[0,y-R,5]);if(!v.lost('BayDoor',.4)){v.box('Hull','Hole',[0,y-R+.08,5],[2.2,.1,3.6],{bevel:.05});v.box('BayDoor','Metal',[0,y-R-.02,5],[2.4,.14,3.8],{bevel:.08})}
   const gear=[];for(const [i,[x,z]] of [[1,9],[-1,9],[1,-9],[-1,-9]].entries()){const n=v.node('Leg_'+(i+1),'Hull',[x*1.2,y-R+.4,z]);if(!v.lost(n,.35)){v.tube(n,'Metal',[x*1.2,y-R+.4,z],[x*1.9,.14,z],.13,.1,{sides:6});v.tube(n,'DarkMetal',[x*1.9,.14,z],[x*1.9,0,z],.36,.42,{sides:8})}gear.push(slide(n,[[0,[0,0,0]],[1,[-x*.7,1.3,0]]]))}
   v.socket('Socket_Bay','Hull',[0,y-R-.2,5]);v.socket('Socket_Bridge','Hull',[0,y+.4,13]);v.socket('Socket_Dock_L','Hull',[R,y,-4]);v.socket('Socket_Dock_R','Hull',[-R,y,-4]);hover(v,40);
   return [{name:'RotorSpin',duration:4,loop:true,tracks:[turn('Ring','z')]},{name:'GearUp',duration:1.6,loop:false,tracks:gear},{name:'BayOpen',duration:1.6,loop:false,tracks:[slide('BayDoor',[[0,[0,0,0]],[1,[0,0,-3.9]]])]}]}},
 {id:'probe-orb',name:'Sonde orbe',role:'probe',crew:0,silhouette:'sphère de 1,4 m en suspension, œil orientable, deux anneaux croisés qui tournent, trois palpes',
  build:v=>{const y=1.5;v.ball('Hull','paint',[0,y,0],[.7,.7,.7],{segments:14,rings:8});v.tube('Hull','DarkMetal',[0,y-.06,0],[0,y+.06,0],.715,.715,{sides:16,capStart:false,capEnd:false});v.tube('Hull','Glow',[0,y-.7,0],[0,y-.78,0],.22,.14,{sides:10});
   v.node('Eye','Hull',[0,y,0]);if(!v.lost('Eye',.4)){v.tube('Eye','DarkMetal',[0,y,.6],[0,y,.74],.3,.26,{sides:12});v.tube('Eye','Beam',[0,y,.74],[0,y,.76],.19,.19,{sides:12})}
   v.node('Ring','Hull',[0,y,0]);if(!v.lost('Ring',.4))for(const [x,yy,z,a] of ring(v.lod===2?6:10,.98,y))v.box('Ring','Paint1',[x,yy,z],[.34,.06,.12],{bevel:.25,rotate:[0,a*180/Math.PI,0]});
   v.node('Ring2','Hull',[0,y,0]);if(!v.lost('Ring2',.4))for(let i=0;i<(v.lod===2?6:10);i++){const a=i*TAU/(v.lod===2?6:10);v.box('Ring2','Paint3',[Math.sin(a)*1.14,y+Math.cos(a)*1.14,0],[.36,.06,.12],{bevel:.25,rotate:[0,0,-a*180/Math.PI]})}
   v.mid(()=>{for(const [x,yy,z] of ring(3,.42,y-.56,.5))v.tube('Hull','Metal',[x,yy,z],[x*1.5,y-1.25,z*1.5],.03,.012,{sides:5})});v.socket('Socket_Sensor','Eye',[0,y,.76]);v.socket('Socket_Beam','Hull',[0,y-.78,0]);v.spec.hover={restsOn:'nothing: it floats',cruiseHeight:y,liftPoint:[0,y,0]};
   return [{name:'RotorSpin',duration:1.6,loop:true,tracks:[turn('Ring'),turn('Ring2','z')]},{name:'SensorScan',duration:4,loop:true,tracks:[swing('Eye','y',[[0,0],[.25,50],[.75,-50],[1,0]])]}]}},
];
