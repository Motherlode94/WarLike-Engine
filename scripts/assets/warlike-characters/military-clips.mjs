// Clips of WarLike Originals · Forces armées: the twelve shared clips, plus Climb, and for armed soldiers
// Sling and Unsling. The weapon rides on its own bone (Prop_Weapon, resting on the right hand):
//  - in the hand for Idle, Walk, Run, Sprint, Jump, Crouch, Sit, Aim, Attack (holds of weapon-holds.mjs);
//  - slung on the back (a pistol: in the thigh holster) for Interact, Carry and Climb, so the hands are free;
//  - released in Death: it falls and stays on the ground next to the body.
// Still only bone motion: a game decides when to play which clip, and may hide the Weapon mesh node
// and spawn the matching weapon prop (weapons/*.glb) when it wants a real pickup.
import {CLIPS,pose,qmul,track,BASE_POSE as base} from './animations.mjs';
import {forward} from './rifle-grip.mjs';
import {holdWeapon} from './weapon-holds.mjs';
import {skeleton} from './skeleton.mjs';
const cyc=(p,shift=0)=>Math.sin((p+shift)*Math.PI*2),smooth=t=>{t=Math.min(1,Math.max(0,t));return t*t*(3-2*t)};
const conj=q=>[-q[0],-q[1],-q[2],q[3]],add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]),lerp=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
const rot=(q,v)=>{const [x,y,z,w]=q,u=[x,y,z],c=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],t=c(u,v).map(k=>2*k),t2=c(u,t);return v.map((k,i)=>k+w*t[i]+t2[i])};
const slerp=(a,b,t)=>{let d=a[0]*b[0]+a[1]*b[1]+a[2]*b[2]+a[3]*b[3];if(d<0){b=b.map(v=>-v);d=-d}if(d>.9995){const q=lerp(a,b,t),l=Math.hypot(...q);return q.map(v=>v/l)}
 const th=Math.acos(d),s=Math.sin(th),wa=Math.sin((1-t)*th)/s,wb=Math.sin(t*th)/s;return a.map((v,i)=>v*wa+b[i]*wb)};
// Quaternion of the rotation whose columns are the images of X, Y and Z.
const fromBasis=(ex,ey,ez)=>{const m=[[ex[0],ey[0],ez[0]],[ex[1],ey[1],ez[1]],[ex[2],ey[2],ez[2]]],tr=m[0][0]+m[1][1]+m[2][2];let q;
 if(tr>0){const s=Math.sqrt(tr+1)*2;q=[(m[2][1]-m[1][2])/s,(m[0][2]-m[2][0])/s,(m[1][0]-m[0][1])/s,s/4]}
 else if(m[0][0]>m[1][1]&&m[0][0]>m[2][2]){const s=Math.sqrt(1+m[0][0]-m[1][1]-m[2][2])*2;q=[s/4,(m[0][1]+m[1][0])/s,(m[0][2]+m[2][0])/s,(m[2][1]-m[1][2])/s]}
 else if(m[1][1]>m[2][2]){const s=Math.sqrt(1+m[1][1]-m[0][0]-m[2][2])*2;q=[(m[0][1]+m[1][0])/s,s/4,(m[1][2]+m[2][1])/s,(m[0][2]-m[2][0])/s]}
 else{const s=Math.sqrt(1+m[2][2]-m[0][0]-m[1][1])*2;q=[(m[0][2]+m[2][0])/s,(m[1][2]+m[2][1])/s,s/4,(m[1][0]-m[0][1])/s]}
 const l=Math.hypot(...q);return q.map(v=>v/l)};
const norm=v=>{const l=Math.hypot(...v);return v.map(x=>x/l)},cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];

// Interact: look at the target, bring the hand up, reach with a bent elbow, press, hold, come back.
const INTERACT={name:'Interact',duration:1.5,loop:false,frames:30,at:p=>track([[0,{...base}],
 [.2,{...base,RarmDown:66,Rswing:30,Relbow:96,RforeRoll:-30,Rgrip:10,lean:3,nod:6,look:-4,twist:4}],
 [.42,{...base,RarmDown:46,Rswing:62,Relbow:44,RforeRoll:-60,Rgrip:8,lean:8,nod:9,look:-6,twist:12,Lleg:6,Rleg:-5,Lknee:10,LarmDown:72,Lswing:-10}],
 [.55,{...base,RarmDown:42,Rswing:68,Relbow:26,RforeRoll:-62,Rwrist:10,Rgrip:40,lean:10,nod:10,look:-6,twist:15,Lleg:6,Rleg:-5,Lknee:10,LarmDown:72,Lswing:-12}],
 [.68,{...base,RarmDown:43,Rswing:66,Relbow:32,RforeRoll:-62,Rwrist:-6,Rgrip:45,lean:9,nod:9,look:-6,twist:14,Lleg:6,Rleg:-5,Lknee:10,LarmDown:72,Lswing:-12}],
 [.86,{...base,RarmDown:66,Rswing:26,Relbow:70,RforeRoll:-20,lean:3,nod:3,twist:4}],[1,{...base}]],p)};
// Climb (ladder): opposite arm and leg go up together, the body stays close to the rungs.
export const CLIMB={name:'Climb',duration:1.2,loop:true,frames:24,at:p=>{const s=cyc(p),c=cyc(p,.25),up=x=>.5+.5*x;
 return {grip:55,lean:5,nod:-14,twist:4*s,hipsRoll:2.5*s,dy:.02*Math.abs(c),
  LarmDown:20-100*up(s),Lswing:62-28*up(s),Lelbow:104-84*up(s),LarmRoll:-90+50*up(s),RarmDown:20-100*up(-s),Rswing:62-28*up(-s),Relbow:104-84*up(-s),RarmRoll:-90+50*up(-s),
  Lleg:18+52*up(-s),Lknee:28+72*up(-s),Lfoot:-12*up(-s),Rleg:18+52*up(s),Rknee:28+72*up(s),Rfoot:-12*up(s)}}};
const side=(o,k)=>o[k]??o[k.replace(/^[LR](?=[a-z])/,'')]??0;
const mixParams=(a,b,t)=>{const out={};for(const k of new Set([...Object.keys(a),...Object.keys(b)]))out[k]=side(a,k)+(side(b,k)-side(a,k))*t;return out};
// Sling: from low ready, lift the rifle across the chest, pass it over the shoulder, let it hang on the back.
const between=(k,p)=>{let i=1;while(i<k.length-1&&k[i][0]<p)i++;return mixParams(k[i-1][1],k[i][1],smooth((p-k[i-1][0])/(k[i][0]-k[i-1][0])))};
const slingClip=(hold,ready)=>({name:'Sling',duration:1.1,loop:false,frames:22,at:p=>between([[0,ready(0)],...(hold==='shoulder'?[]:[[.3,holdWeapon(hold,'Run',{...base},0)]]),[.55,{...base,RarmDown:8,Rswing:38,Relbow:128,RforeRoll:40,grip:50,LarmDown:60,Lswing:20,Lelbow:60,twist:-8,nod:4}],[.8,{...base,RarmDown:40,Rswing:10,Relbow:60,LarmDown:70,grip:25}],[1,{...base}]],p)});
// A pistol goes to the thigh holster instead: the left hand lets go, the right hand lowers it along the hip.
const holsterClip=ready=>({name:'Sling',duration:.8,loop:false,frames:18,at:p=>between([[0,ready(0)],[.45,{...base,RarmDown:66,Rswing:-24,Relbow:62,Rgrip:60,look:-8,nod:8}],[.7,{...base,RarmDown:72,Rswing:-10,Relbow:26,Rgrip:50,nod:5}],[1,{...base}]],p)});

// Weapon on the back: butt up over the right shoulder, muzzle down to the left, flat against the pack.
// A launcher hangs lower, so that the tube clears the helmet.
function backFrame(sk,depth,hold){const s2=sk.pos('Spine2'),ex=norm([-.38,.92,0]),ey=[0,0,-1],ez=cross(ex,ey),q=fromBasis(ex,ey,ez);
 const centre=[-.13,-.035,.08],target=[hold==='shoulder'?.03:0,s2[1]-(hold==='shoulder'?.2:.06),s2[2]-.1-depth];return {q,p:sub(target,rot(q,centre))}}
// Pistol in the holster of the right thigh: muzzle down, grip to the rear.
function holsterFrame(sk){const f=sk.base==='female',ex=[0,1,0],ez=[0,0,1],q=fromBasis(ex,cross(ez,ex),ez);return {q,p:sub(f?[-.182,.7,-.002]:[-.2,.757,-.002],rot(q,[-.13,-.035,.07]))}}
// Weapon on the ground after a death: lying on its side, in front and to the right of where the soldier stood.
const groundFrame=hold=>{const ex=norm([.45,0,-.9]),ey=[0,1,0],ez=cross(ex,ey),q=fromBasis(ex,ey,ez),centre=[-.13,-.035,.08];return {q,p:sub([-.42,hold==='shoulder'?.075:.03,.42],rot(q,centre))}};

export function sampleMilitaryClips({base:body='male',armed=false,depth=.06,hold='rifle',carry='back'}={}){
 const sk=skeleton(body,{weapon:armed}),bone=carry==='holster'?'RightUpLeg':'Spine2',boneRest=sk.pos(bone),stow=carry==='holster'?holsterFrame(sk):backFrame(sk,depth,hold),ground=groundFrame(hold);
 const READY=p=>holdWeapon(hold,'Idle',{...base},p),SLING=carry==='holster'?holsterClip(READY):slingClip(hold,READY);
 const defs=CLIPS.map(c=>c.name==='Interact'?INTERACT:c).concat([CLIMB],armed?[SLING,{...SLING,name:'Unsling',reverse:true}]:[]);
 return defs.map(c=>{const kind=c.reverse?'Sling':c.name,n=c.frames,times=[],tracks={},hips=[],weaponP=[];let last=null;
  const params=ph=>{let o=c.at(ph);if(!armed)return o;
   if(kind==='Death')return mixParams(READY(0),o,smooth(ph/.3));
   return ['Interact','Carry','Climb','Sling'].includes(kind)?o:holdWeapon(hold,kind,o,ph)};
  const mode=!armed?null:kind==='Death'?'drop':kind==='Sling'?'sling':['Interact','Carry','Climb'].includes(kind)?'back':'hand';
  const release=mode==='drop'?forward(params(.16),sk).RightHand:mode==='sling'?forward(params(.42),sk).RightHand:null;
  for(let i=0;i<=n;i++){const p=i/n;times.push(+(p*c.duration).toFixed(5));const ph=c.reverse?1-p:c.loop?p%1:p,o=params(ph),{rotations,offset}=pose(o);
   for(const [b,q] of Object.entries(rotations))(tracks[b]??=[]).push(q);hips.push(offset);
   if(!armed)continue;
   let q=[0,0,0,1],t=[0,0,0];
   if(mode!=='hand'){const fk=forward(o,sk),hand=fk.RightHand,on=fk[bone],slung={q:qmul(on.q,stow.q),p:add(on.p,rot(on.q,sub(stow.p,boneRest)))};let world=slung;
    if(mode==='drop'){const s=Math.min(1,Math.max(0,(ph-.16)/.34));world=ph<=.16?{q:hand.q,p:hand.p}:{q:slerp(release.q,ground.q,smooth(s)),p:[release.p[0]+(ground.p[0]-release.p[0])*s,release.p[1]+(ground.p[1]-release.p[1])*s*s,release.p[2]+(ground.p[2]-release.p[2])*s]}}
    if(mode==='sling'){const s=smooth((ph-.42)/.4);world=ph<=.42?{q:hand.q,p:hand.p}:{q:slerp(release.q,slung.q,s),p:lerp(release.p,slung.p,s)}}
    q=qmul(conj(hand.q),world.q);t=rot(conj(hand.q),sub(world.p,hand.p))}
   if(last&&q[0]*last[0]+q[1]*last[1]+q[2]*last[2]+q[3]*last[3]<0)q=q.map(v=>-v);last=q;
   (tracks.Prop_Weapon??=[]).push(q.map(v=>+v.toFixed(6)));weaponP.push(t.map(v=>+v.toFixed(5)))}
  return {name:c.name,duration:c.duration,loop:c.loop,times,tracks,hips,...(armed?{translations:{Prop_Weapon:weaponP}}:{})}});
}
export const MILITARY_CLIP_NAMES=armed=>[...CLIPS.map(c=>c.name),'Climb',...(armed?['Sling','Unsling']:[])];
// Which clips carry the weapon where (documented in the GLB extras and the catalogue).
export const WEAPON_CLIPS={inHand:['Idle','Walk','Run','Sprint','Jump','Crouch','Sit','Attack','Aim'],slung:['Interact','Carry','Climb'],dropped:['Death'],transitions:['Sling','Unsling']};
