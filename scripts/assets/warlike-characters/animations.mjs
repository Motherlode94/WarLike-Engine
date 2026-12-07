// The shared WarLike humanoid clips. They only move bones (no gameplay): a game picks them by name
// (Idle, Walk, Run, Sprint, Jump, Crouch, Sit, Attack, Aim, Carry, Interact, Death) from its Animator.
// Conventions with identity rest rotations (T-pose, facing +Z, left = +X):
//  arm down a°: Left Qz(-a), Right Qz(+a); arm swing forward s°: Left Qy(-s), Right Qy(+s) (applied first);
//  elbow bend e°: Left Qy(-e), Right Qy(+e); leg forward f°: Qx(-f); knee k°: Qx(+k); lean forward: Qx(+).
const DEG=Math.PI/180;
const axisQ=(axis,deg)=>{const h=deg*DEG/2,s=Math.sin(h),c=Math.cos(h);return axis==='x'?[s,0,0,c]:axis==='y'?[0,s,0,c]:[0,0,s,c]};
export const qmul=(a,b)=>[a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]];
// Q(['z',-70],['y',20]): rotations composed left to right (the last one is applied first, in the bone frame).
export const Q=(...rots)=>rots.reduce((q,[axis,deg])=>qmul(q,axisQ(axis,deg)),[0,0,0,1]);
const smooth=t=>t*t*(3-2*t);
// Interpolates numeric key poses: keys=[[phase, {param:value}], ...].
const track=(keys,p)=>{let i=1;while(i<keys.length-1&&keys[i][0]<p)i++;const [p0,a]=keys[i-1],[p1,b]=keys[i],t=smooth(Math.min(1,Math.max(0,(p-p0)/((p1-p0)||1))));
 const out={};for(const k of new Set([...Object.keys(a),...Object.keys(b)]))out[k]=(a[k]??0)+((b[k]??0)-(a[k]??0))*t;return out};

// A body pose from readable parameters → bone rotations and a hips offset.
function pose(o){
 const v=k=>o[k]??0,r={};
 r.Hips=Q(['y',v('hipsYaw')],['x',v('hipsPitch')],['z',v('hipsRoll')]);
 r.Spine=Q(['x',v('lean')*.4],['y',v('twist')*.3]);r.Spine1=Q(['x',v('lean')*.3+v('breath')],['y',v('twist')*.35]);r.Spine2=Q(['x',v('lean')*.3],['y',v('twist')*.35]);
 r.Neck=Q(['x',-v('lean')*.3+v('nod')*.4]);r.Head=Q(['y',v('look')],['x',-v('lean')*.3+v('nod')*.6]);
 for(const [s,sg] of [['Left',-1],['Right',1]]){
  const L=k=>o[s[0]+k]??o[k]??0;
  r[s+'Shoulder']=Q(['z',sg*-L('shrug')]);
  r[s+'Arm']=Q(['z',sg*L('armDown')],['y',sg*L('swing')],['x',L('armRoll')]);
  r[s+'ForeArm']=Q(['y',sg*L('elbow')]);
  r[s+'Hand']=Q(['z',sg*L('wrist')]);
  r[s+'HandIndex1']=Q(['z',sg*L('grip')]);
  r[s+'UpLeg']=Q(['x',-L('leg')],['z',-sg*L('legOut')]);
  r[s+'Leg']=Q(['x',L('knee')]);
  r[s+'Foot']=Q(['x',L('foot')]);
 }
 return {rotations:r,offset:[v('dx'),v('dy'),v('dz')]};
}
const base={armDown:74,elbow:12,grip:35};
const cyc=(p,shift=0)=>Math.sin((p+shift)*Math.PI*2);
const locomotion=({stride,knee,arm,elbow,lean,bob,lift=0})=>p=>{
 const s=cyc(p),c=cyc(p,.25);
 return {...base,elbow,lean,twist:5*s,
  Lleg:stride*s,Rleg:-stride*s,
  Lknee:8+knee*Math.max(0,c)+lift*Math.max(0,-s),Rknee:8+knee*Math.max(0,-c)+lift*Math.max(0,s),
  Lfoot:-.25*stride*Math.max(0,-s),Rfoot:-.25*stride*Math.max(0,s),
  Lswing:-arm*s,Rswing:arm*s,dy:-bob*.5+bob*Math.abs(c)};
};
export const CLIPS=[
 {name:'Idle',duration:2.4,loop:true,frames:24,at:p=>({...base,breath:1.6*cyc(p),armDown:74+1.5*cyc(p),nod:-1+.8*cyc(p,.1),dy:-.004*cyc(p)})},
 {name:'Walk',duration:1.05,loop:true,frames:24,at:locomotion({stride:24,knee:34,arm:16,elbow:16,lean:2,bob:.022})},
 {name:'Run',duration:.72,loop:true,frames:20,at:locomotion({stride:38,knee:70,arm:34,elbow:78,lean:9,bob:.045,lift:20})},
 {name:'Sprint',duration:.56,loop:true,frames:18,at:locomotion({stride:50,knee:95,arm:50,elbow:88,lean:17,bob:.06,lift:30})},
 {name:'Jump',duration:1.1,loop:false,frames:28,at:p=>track([[0,{...base}],[.22,{...base,dy:-.17,leg:38,knee:72,foot:-30,lean:16,swing:-35,elbow:20}],
  [.38,{...base,dy:.32,leg:-4,knee:4,foot:30,lean:-2,swing:55,armDown:40,elbow:15}],[.6,{...base,dy:.48,leg:30,knee:55,foot:10,lean:6,swing:25,armDown:45,elbow:30}],
  [.82,{...base,dy:-.12,leg:30,knee:55,foot:-20,lean:12,swing:-10,elbow:25}],[1,{...base}]],p)},
 {name:'Crouch',duration:2.4,loop:true,frames:20,at:p=>({...base,dy:-.33,leg:76,knee:118,foot:-42,lean:22,armDown:62,swing:20,elbow:42,breath:1.2*cyc(p)})},
 {name:'Sit',duration:3,loop:true,frames:16,at:p=>({...base,dy:-.47,leg:88,knee:88,foot:0,lean:-4,armDown:70,swing:32,elbow:52,breath:1.2*cyc(p)})},
 {name:'Attack',duration:.9,loop:false,frames:24,at:p=>track([[0,{...base}],[.35,{...base,RarmDown:-55,Rswing:-30,Relbow:40,twist:-22,lean:-4,Lswing:25}],
  [.55,{...base,RarmDown:35,Rswing:75,Relbow:8,twist:18,lean:14,Lswing:-20,Lleg:8,Rleg:-6}],[.75,{...base,RarmDown:55,Rswing:45,Relbow:18,twist:10,lean:8}],[1,{...base}]],p)},
 {name:'Aim',duration:2,loop:true,frames:16,at:p=>({...base,RarmDown:86,Rswing:34,Relbow:80,LarmDown:58,Lswing:74,Lelbow:30,twist:-18,look:16,lean:3,breath:.8*cyc(p),Lleg:10,Rleg:-6,grip:55})},
 {name:'Carry',duration:2,loop:true,frames:16,at:p=>({...base,armDown:50,swing:52,elbow:80,grip:55,lean:-4,breath:1*cyc(p)})},
 {name:'Interact',duration:1.3,loop:false,frames:26,at:p=>track([[0,{...base}],[.4,{...base,RarmDown:30,Rswing:65,Relbow:8,lean:10,look:-6}],[.6,{...base,RarmDown:32,Rswing:62,Relbow:14,Rwrist:12,lean:10}],[1,{...base}]],p)},
 {name:'Death',duration:1.6,loop:false,frames:32,at:p=>track([[0,{...base}],[.25,{...base,dy:-.12,knee:45,leg:20,lean:15,armDown:40,nod:15}],
  [.6,{...base,hipsPitch:-55,dy:-.55,dz:-.25,knee:40,leg:30,armDown:30,swing:-20,elbow:30,nod:-15}],[1,{...base,hipsPitch:-88,dy:-.84,dz:-.42,knee:6,leg:4,armDown:12,swing:-15,elbow:20,nod:-20,look:20,RarmRoll:-90,LarmRoll:-90}]],p)},
];
// Samples every clip into bone tracks: {name, duration, loop, times, tracks:{Bone:[quats]}, hips:[offsets]}.
export function sampleClips(){
 return CLIPS.map(c=>{const n=c.frames,times=[],tracks={},hips=[];
  for(let i=0;i<=n;i++){const p=i/n;times.push(+(p*c.duration).toFixed(5));const {rotations,offset}=pose(c.at(c.loop?p%1:p));
   for(const [b,q] of Object.entries(rotations))(tracks[b]??=[]).push(q);hips.push(offset)}
  return {name:c.name,duration:c.duration,loop:c.loop,times,tracks,hips}});
}
export const CLIP_NAMES=CLIPS.map(c=>c.name);
