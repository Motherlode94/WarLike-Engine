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
 // A key pose that sets only one side (RarmDown) blends with the shared value (armDown) of the other key
 // pose, not with zero: otherwise the arm starts and ends the clip stretched out as in the T-pose.
 const get=(o,k)=>o[k]??o[k.replace(/^[LR](?=[a-z])/,'')]??0;
 const out={};for(const k of new Set([...Object.keys(a),...Object.keys(b)]))out[k]=get(a,k)+(get(b,k)-get(a,k))*t;return out};

// A body pose from readable parameters → bone rotations and a hips offset.
export function pose(o){
 const v=k=>o[k]??0,r={};
 r.Hips=Q(['y',v('hipsYaw')],['x',v('hipsPitch')],['z',v('hipsRoll')]);
 r.Spine=Q(['x',v('lean')*.4],['y',v('twist')*.3]);r.Spine1=Q(['x',v('lean')*.3+v('breath')],['y',v('twist')*.35]);r.Spine2=Q(['x',v('lean')*.3],['y',v('twist')*.35]);
 r.Neck=Q(['x',-v('lean')*.3+v('nod')*.4]);r.Head=Q(['y',v('look')],['x',-v('lean')*.3+v('nod')*.6]);
 for(const [s,sg] of [['Left',-1],['Right',1]]){
  const L=k=>o[s[0]+k]??o[k]??0;
  r[s+'Shoulder']=Q(['z',sg*-L('shrug')]);
  r[s+'Arm']=Q(['z',sg*L('armDown')],['y',sg*L('swing')],['x',L('armRoll')]);
  r[s+'ForeArm']=Q(['y',sg*L('elbow')],['x',L('foreRoll')]);
  r[s+'Hand']=Q(['z',sg*L('wrist')],['y',sg*L('wristYaw')]);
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
// Two-handed rifle holds, solved by rifle-grip.mjs (pistol grip in the right fist, stock in the shoulder,
// left hand under the handguard).
// aim: sights at cheek height, barrel straight ahead; ready: muzzle down in front; port: across the chest.
export const RIFLE_POSES={
 aim:{twist:-34,look:20,nod:20,RarmDown:115,Rswing:48,Relbow:65,RarmRoll:54,RwristYaw:-24,RforeRoll:-16,Rwrist:-6,LarmDown:110,Lswing:73,Lelbow:26,LarmRoll:-31,LforeRoll:-41,Lwrist:0,LwristYaw:13},
 ready:{twist:-34,RarmDown:111,Rswing:25,Relbow:64,RarmRoll:36,RwristYaw:-31,Rwrist:6,RforeRoll:0,LarmDown:88,Lswing:50,Lelbow:14,LarmRoll:-51,LforeRoll:-48,Lwrist:30,LwristYaw:0},
 port:{twist:0,RarmDown:65,Rswing:28,Relbow:98,RforeRoll:109,RarmRoll:40,RwristYaw:-27,Rwrist:-17,LarmDown:90,Lswing:36,Lelbow:77,LforeRoll:-90,LwristYaw:-48,Lwrist:-23},
};
// Which hold each clip uses when the character carries a rifle (the legs and body keep the shared motion).
const RIFLE_CLIPS={Idle:'ready',Walk:'ready',Crouch:'ready',Sit:'ready',Jump:'ready',Run:'port',Sprint:'port',Aim:'aim',Attack:'aim'};
const ARM_KEY=/^[LR](arm|swing|elbow|foreRoll|wrist|shrug)/;
function holdRifle(name,o,p){const hold=RIFLE_POSES[RIFLE_CLIPS[name]];if(!hold)return o;
 const out=Object.fromEntries(Object.entries(o).filter(([k])=>!ARM_KEY.test(k)));
 for(const k of ['armDown','swing','elbow'])delete out[k];
 Object.assign(out,hold,{twist:hold.twist+(o.twist||0)*.3,look:(hold.look||0)+(o.look||0),nod:(hold.nod||0)+(o.nod||0),grip:60});
 // Firing: a short recoil kick of the shoulders and head, then back on target.
 if(name==='Attack'){const kick=Math.max(0,Math.sin(Math.min(1,p*3)*Math.PI))*(p<.34?1:0);Object.assign(out,{lean:-4*kick,nod:-3*kick,RarmDown:hold.RarmDown-6*kick,LarmDown:hold.LarmDown-4*kick,dy:0})}
 return out;
}
// Staff or pole held upright in the right fist (solved by solveStaff in rifle-grip.mjs).
export const STAFF_POSE={RarmDown:80,Rswing:-17,Relbow:62,RarmRoll:-10,Rwrist:9,RforeRoll:-9,RwristYaw:42};
const STAFF_CLIPS=new Set(['Idle','Walk','Run','Sprint','Crouch','Jump','Sit']);
function holdStaff(name,o){if(!STAFF_CLIPS.has(name))return o;const out=Object.fromEntries(Object.entries(o).filter(([k])=>!/^R(arm|swing|elbow|foreRoll|wrist)/.test(k)));
 return {...out,armDown:o.armDown,swing:o.swing,elbow:o.elbow,...STAFF_POSE,Rgrip:60}}
// Shambling: arms reaching forward in every movement clip, head and torso hanging forward.
const ZOMBIE_CLIPS=new Set(['Idle','Walk','Run','Sprint','Crouch','Jump']);
function reachForward(name,o,p){if(!ZOMBIE_CLIPS.has(name))return o;const out=Object.fromEntries(Object.entries(o).filter(([k])=>!ARM_KEY.test(k)));
 const sway=Math.sin(p*Math.PI*2);
 return {...out,LarmDown:18+4*sway,Lswing:78,Lelbow:14,RarmDown:24-4*sway,Rswing:74,Relbow:22,grip:20,lean:(o.lean||0)+10,nod:(o.nod||0)+14,look:(o.look||0)+8*sway,hipsRoll:3*sway};
}
// Samples every clip into bone tracks: {name, duration, loop, times, tracks:{Bone:[quats]}, hips:[offsets]}.
// grip='rifle' swaps the arms for the two-handed rifle holds.
export function sampleClips(grip=null){
 return CLIPS.map(c=>{const n=c.frames,times=[],tracks={},hips=[];
  for(let i=0;i<=n;i++){const p=i/n;times.push(+(p*c.duration).toFixed(5));const ph=c.loop?p%1:p;let params=c.at(ph);if(grip==='rifle')params=holdRifle(c.name,params,ph);else if(grip==='zombie')params=reachForward(c.name,params,ph);else if(grip==='staff')params=holdStaff(c.name,params);const {rotations,offset}=pose(params);
   for(const [b,q] of Object.entries(rotations))(tracks[b]??=[]).push(q);hips.push(offset)}
  return {name:c.name,duration:c.duration,loop:c.loop,times,tracks,hips}});
}
export const CLIP_NAMES=CLIPS.map(c=>c.name);
// For collections that add their own clips on the same rig (military-clips.mjs).
export {holdRifle,track,base as BASE_POSE};
