// WEAPON.ANIM.01 — the animation database of weapons: one file, one set of clips per kind of weapon, for every humanoid.
//   node scripts/assets/build-weapon-animations.mjs
// Each clip = the body of an existing WarLike clip (legs, hips, breathing) + the arms set by where the weapon is: the
// grip and its direction, then the free hand. The engine brings the clips to any humanoid skeleton (retarget), and the
// second hand of the real weapon does the last centimetres. The file also holds a plain mannequin, to look at the clips.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import path from 'node:path';
const root=path.resolve(import.meta.dirname,'../..'),out='assets/free/warlike/animations',FPS=20;
const {parseGlb}=await import(root+'/js/assets/real-models-3d.js'),{sampleRigPose}=await import(root+'/js/core/gltf-animation.js'),{constrainRigPose,eulerQuaternion,quaternionMultiply:qm}=await import(root+'/js/core/skeletal-animation.js');
const read=f=>{const b=readFileSync(path.join(root,f));return parseGlb(b.buffer.slice(b.byteOffset,b.byteOffset+b.length))};
const {rig}=read('assets/free/warlike/realistic-assets/characters/nations/usa-army-soldier/usa-army-soldier_animated.glb'),at=n=>rig.nodes.findIndex(x=>x.name===n),BONES=rig.nodes.map((n,i)=>i).filter(i=>!/^Socket_|soldier/.test(rig.nodes[i].name));
const add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]),mul=(a,k)=>a.map(v=>v*k),len=a=>Math.hypot(...a),inv=q=>[-q[0],-q[1],-q[2],q[3]];
const turn=(q,v)=>{const [x,y,z,w]=q,t=[2*(y*v[2]-z*v[1]),2*(z*v[0]-x*v[2]),2*(x*v[1]-y*v[0])];return [v[0]+w*t[0]+y*t[2]-z*t[1],v[1]+w*t[1]+z*t[0]-x*t[2],v[2]+w*t[2]+x*t[1]-y*t[0]]};
const pos=(p,n)=>[...p.world[at(n)].slice(12,15)],axis=(x,y,z)=>eulerQuaternion([x,y,z]),aimTo=(pitch,yaw=0,roll=0)=>qm(axis(0,yaw,0),qm(axis(-pitch,0,0),axis(0,0,roll))); // pitch up, yaw to the soldier's left, degrees
const hand=rig.nodes[at('Socket_Weapon')],smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)},mix=(a,b,t)=>Array.isArray(a)?a.map((v,i)=>v+(b[i]-v)*t):a+(b-a)*t;
/** Value at a phase, from [phase,value] keys. */
const keys=list=>u=>{if(u<=list[0][0])return list[0][1];for(let i=1;i<list.length;i++)if(u<=list[i][0]){const [a,x]=list[i-1],[b,y]=list[i];return mix(x,y,smooth((u-a)/(b-a)))}return list.at(-1)[1]};
const val=(v,u)=>typeof v==='function'?v(u):v;
/** One frame. `from`: point the places are measured from ('chest': between the shoulders; 'shoulder': the right one). */
function frame(base,time,o,u){
 let p=sampleRigPose(rig,rig.animations.find(c=>c.name===base),time,{loop:true}),nodes=p.nodes.map(n=>({...n,rotation:[...n.rotation],translation:[...n.translation]}));
 const bend=val(o.body,u);if(bend)for(const n of ['Spine','Spine1','Spine2'])nodes[at(n)].rotation=qm(axis(...mul(bend,1/3)),nodes[at(n)].rotation);
 const look=val(o.head,u);if(look)nodes[at('Head')].rotation=qm(axis(...look),nodes[at('Head')].rotation);
 p=constrainRigPose(rig,{...p,nodes},[]);
 const left=pos(p,'LeftArm'),right=pos(p,'RightArm'),from=o.from==='shoulder'?right:mul(add(left,right),.5);
 const reach=(side,wrist,rotation,elbow)=>{const shoulder=pos(p,side+'Arm'),d=sub(wrist,shoulder),L=len(sub(pos(p,side+'ForeArm'),shoulder))+len(sub(pos(p,side+'Hand'),pos(p,side+'ForeArm')));if(len(d)>L*.985)wrist=add(shoulder,mul(d,L*.985/len(d)));
  p=constrainRigPose(rig,p,[{type:'twoBone',bone:side+'Arm',mid:side+'ForeArm',tip:side+'Hand',weight:1,target:wrist,pole:add(shoulder,elbow)}]);const i=at(side+'Hand');p.nodes[i].rotation=qm(inv(p.rotations[rig.parents[i]]),rotation);p=constrainRigPose(rig,p,[])};
 const grip=val(o.grip,u),aim=val(o.aim,u);let gripAt=null,q=null;
 if(grip){gripAt=add(from,grip);q=aimTo(...aim);const h=qm(q,inv(hand.rotation));reach('Right',sub(gripAt,turn(h,hand.translation)),h,val(o.elbow,u)||[-.35,-.3,-.05])}
 const free=val(o.left,u);if(free){ // {on:[…]} on the weapon, from the grip along the weapon; {to:[…]} free, from the same point as the grip
  const palm=free.on?add(gripAt,turn(q,free.on)):add(from,free.to),shoulder=pos(p,'LeftArm'),elbow=[.32,-.32,0],toward=sub(palm,add(shoulder,mul(elbow,.55))),dir=mul(toward,1/len(toward)),wrist=sub(palm,mul(dir,.09));
  const rest=[1,0,0],axisOf=[rest[1]*dir[2]-rest[2]*dir[1],rest[2]*dir[0]-rest[0]*dir[2],rest[0]*dir[1]-rest[1]*dir[0]],w=1+dir[0],n=Math.hypot(...axisOf,w),point=mul([...axisOf,w],1/n);
  reach('Left',wrist,qm(point,axis(free.roll??70,0,0)),elbow)}
 return p;
}
const mixLeft=list=>u=>{for(let i=1;i<list.length;i++)if(u<=list[i][0]||i===list.length-1){const [a,x]=list[i-1],[b,y]=list[i],t=smooth((u-a)/(b-a));if(!!x.on===!!y.on)return x.on?{on:mix(x.on,y.on,t)}:{to:mix(x.to,y.to,t)};return {blend:[x,y,t]}}};
const FORE={on:[.02,.025,.28]},POUCH={to:[.17,-.52,.1]},MAG={on:[0,-.13,.06]},NOW={idle:['Idle',2.4],walk:['Walk',1.05],run:['Run',.72],crouch:['Crouch',2.4]},R={idle:['Idle_Rifle',2.4],walk:['Walk_Rifle',1.05],run:['Run_Rifle',.72],crouch:['Crouch_Rifle',2.4],aim:['Aim',2],attack:['Attack',.9]};
const reload=mixLeft([[0,FORE],[.12,FORE],[.24,MAG],[.42,POUCH],[.55,POUCH],[.72,MAG],[.8,MAG],[.92,FORE],[1,FORE]]);
const kick=(times,pitch,back,g,a)=>({grip:u=>{const k=Math.max(...times.map(t=>u<t?0:Math.exp(-(u-t)*16)*smooth((u-t)*40)));return add(g,[0,0,-back*k])},aim:u=>{const k=Math.max(...times.map(t=>u<t?0:Math.exp(-(u-t)*14)*smooth((u-t)*40)));return add(a,[pitch*k,0,0])}});
const shouldered=ahead=>{ // the butt against the shoulder, the cheek on the stock; at rest the muzzle goes down and the butt stays
  const low={from:'shoulder',grip:[.05,-.17,.29+ahead],aim:[-32,16,0],left:FORE,elbow:[-.3,-.35,-.05]},eye={from:'shoulder',grip:[.035,.05-ahead*.2,.315+ahead],aim:[0,0,0],left:FORE,elbow:[-.32,-.3,-.05],head:[8,0,9]};return {
  Idle:[R.idle,low],Walk:[R.walk,low],Run:[R.run],Crouch:[R.crouch,eye],Aim:[R.aim,eye],AimWalk:[R.walk,eye],Attack:[['Aim',.9],{...eye,...kick([.02],3.5,.03,eye.grip,eye.aim)}],
  Reload:[['Idle_Rifle',2.4],{...low,grip:[.06,-.1,.27],aim:keys([[0,[-32,16,0]],[.15,[14,16,-18]],[.85,[14,16,-18]],[1,[-32,16,0]]]),left:reload,head:[12,0,0]}]}};
/** name → [[body clip, seconds], places]. A null second part keeps the body clip as it is. */
const SETS={
 Rifle:{label:'Fusil à l’épaule',...shouldered(.018)},
 Precision:{label:'Fusil à lunette',...shouldered(.06)}, // the eye stays behind the scope
 Pistol:{label:'Pistolet',...(()=>{const low={grip:[-.03,-.27,.31],aim:[-38,0,0],left:{on:[.025,-.03,.005]}},eye={grip:[-.02,.13,.41],aim:[0,0,0],left:{on:[.025,-.03,.005]}},L={on:[.025,-.03,.005]},M={on:[0,-.12,.02]};return {
  Idle:[NOW.idle,low],Walk:[NOW.walk,low],Run:[NOW.run,{...low,grip:[-.05,-.12,.28],aim:[38,0,0]}],Crouch:[NOW.crouch,eye],Aim:[['Idle',2],eye],AimWalk:[NOW.walk,eye],Attack:[['Idle',.9],{...eye,...kick([.02],16,.045,eye.grip,eye.aim)}],
  Reload:[['Idle',2],{grip:[-.06,-.1,.32],aim:keys([[0,[-20,0,0]],[.15,[25,8,-20]],[.85,[25,8,-20]],[1,[-20,0,0]]]),left:mixLeft([[0,L],[.12,L],[.22,M],[.42,POUCH],[.56,POUCH],[.74,M],[.82,M],[.94,L],[1,L]]),head:[12,0,0]}]}})()},
 Launcher:{label:'Lanceur à l’épaule',...(()=>{const L={on:[.02,0,.2]},hold={from:'shoulder',grip:[-.06,.035,.22],aim:[0,0,0],left:L,elbow:[-.2,-.4,.05]},eye={...hold,head:[0,0,7]};return {
  Idle:[R.idle,hold],Walk:[R.walk,hold],Run:[R.run,hold],Crouch:[R.crouch,eye],Aim:[['Aim',2],{...eye,body:[3,0,0]}],AimWalk:[R.walk,eye],Attack:[['Aim',.9],{...eye,body:keys([[0,[3,0,0]],[.05,[-7,0,0]],[.45,[0,0,0]],[1,[3,0,0]]])}],
  Reload:[['Idle_Rifle',2.4],{...hold,left:mixLeft([[0,L],[.1,L],[.35,{to:[.3,-.62,.1]}],[.5,{to:[.3,-.62,.1]}],[.72,{on:[.05,.05,.42]}],[.82,{on:[.05,.05,.36]}],[.95,L],[1,L]])}]}})()},
 MachineGun:{label:'Mitrailleuse à la hanche',...(()=>{const L={on:[.03,.05,.27]},hold={grip:[-.15,-.33,.16],aim:[-8,6,0],left:L,elbow:[-.25,-.25,-.35]},fire={...hold,aim:[0,3,0],body:[5,0,0]};return {
  Idle:[R.idle,hold],Walk:[R.walk,hold],Run:[R.run,{...hold,grip:[-.15,-.29,.17],aim:[-8,14,0]}],Crouch:[R.crouch,{...fire,grip:[-.15,-.29,.18]}],Aim:[['Aim',2],fire],AimWalk:[R.walk,fire],
  Attack:[['Aim',.9],{...fire,grip:u=>add(fire.grip,[0,.003*Math.sin(u*70),-.012*Math.abs(Math.sin(u*Math.PI*9))]),aim:u=>[1.2*Math.abs(Math.sin(u*Math.PI*9)),3,0]}],
  Reload:[['Idle_Rifle',2.8],{...hold,left:mixLeft([[0,L],[.1,L],[.24,{on:[.05,.09,.08]}],[.42,POUCH],[.56,POUCH],[.74,{on:[.05,.06,.1]}],[.84,{on:[.05,.1,.05]}],[.95,L],[1,L]]),head:[16,0,0]}]}})()},
 Melee:{label:'Arme blanche',...(()=>{const fist={to:[.12,-.12,.27]},guard={grip:[-.15,-.22,.33],aim:[48,8,0],left:fist,body:[6,0,0]};return {
  Idle:[NOW.idle,guard],Walk:[NOW.walk,guard],Run:[NOW.run,{grip:u=>[-.2,-.22,.12+.12*Math.sin(u*2*Math.PI)],aim:[40,0,0]}],Crouch:[NOW.crouch,guard],Aim:[['Idle',2],{...guard,grip:[-.27,.12,.08],aim:[75,-10,0]}],AimWalk:[NOW.walk,{...guard,grip:[-.27,.12,.08],aim:[75,-10,0]}],
  Attack:[['Idle',.9],{grip:keys([[0,[-.15,-.22,.33]],[.25,[-.3,.17,.02]],[.45,[-.02,.02,.5]],[.6,[.17,-.28,.35]],[1,[-.15,-.22,.33]]]),aim:keys([[0,[48,8,0]],[.25,[95,-15,0]],[.45,[10,15,0]],[.6,[-30,55,0]],[1,[48,8,0]]]),left:fist,body:keys([[0,[6,0,0]],[.25,[0,-22,0]],[.5,[12,20,0]],[.65,[12,24,0]],[1,[6,0,0]]])}]}})()},
 Throw:{label:'Grenade',...(()=>{const hold={grip:[-.17,-.26,.27],aim:[60,0,0]},ready={grip:[-.33,.1,-.12],aim:[80,0,0],left:{to:[.15,.03,.45]},body:[-6,-24,0],elbow:[-.3,.05,-.35]};return {
  Idle:[NOW.idle,hold],Walk:[NOW.walk,hold],Run:[NOW.run,{grip:u=>[-.2,-.24,.12+.12*Math.sin(u*2*Math.PI)],aim:[60,0,0]}],Crouch:[NOW.crouch,hold],Aim:[['Idle',2],ready],AimWalk:[NOW.walk,ready],
  Attack:[['Idle',.9],{grip:keys([[0,[-.17,-.26,.27]],[.3,[-.34,.14,-.16]],[.48,[-.2,.36,.12]],[.6,[-.06,.16,.46]],[.75,[.05,-.25,.36]],[1,[-.17,-.26,.27]]]),aim:keys([[0,[60,0,0]],[.3,[100,0,0]],[.5,[60,0,0]],[.65,[-10,10,0]],[1,[60,0,0]]]),left:u=>({to:keys([[0,[.18,-.3,.25]],[.3,[.15,.05,.46]],[.6,[.3,-.25,.05]],[1,[.18,-.3,.25]]])(u)}),body:keys([[0,[0,0,0]],[.3,[-8,-28,0]],[.6,[16,18,0]],[.78,[16,18,0]],[1,[0,0,0]]]),elbow:[-.35,-.05,-.2]}]}})()},
 Shield:{label:'Bouclier',...(()=>{const hold={grip:[-.03,-.2,.36],aim:[0,0,0],left:{to:[.1,-.18,.3]},body:[5,0,0]};return {Idle:[NOW.idle,hold],Walk:[NOW.walk,hold],Run:[NOW.run,hold],Crouch:[NOW.crouch,hold],Aim:[['Idle',2],hold],AimWalk:[NOW.walk,hold],Attack:[['Idle',.9],{...hold,grip:keys([[0,[-.03,-.2,.36]],[.25,[-.05,-.2,.28]],[.42,[-.02,-.1,.52]],[1,[-.03,-.2,.36]]]),body:keys([[0,[5,0,0]],[.25,[-2,0,0]],[.42,[18,0,0]],[1,[5,0,0]]])}]}})()}
};
// The clips of the soldiers' Animator that each action of a set replaces.
const REPLACES={Idle:'Idle_Rifle',Walk:'Walk_Rifle',Run:'Run_Rifle',Crouch:'Crouch_Rifle',Aim:'Aim',Attack:'Attack',AimWalk:'Aim_Walk',Reload:'Reload'};
const clips=[],sets={};
const bake=(name,[base,duration],o)=>{const source=rig.animations.find(c=>c.name===base),count=Math.round(duration*FPS),frames=[];
 for(let i=0;i<=count;i++){const u=i/count,time=u*source.duration*(duration>=source.duration*.8?1:duration/source.duration);let p;
  if(!o)p=sampleRigPose(rig,source,u*source.duration,{loop:false});
  else if(o.upper){p=sampleRigPose(rig,source,u*source.duration,{loop:false});const top=sampleRigPose(rig,rig.animations.find(c=>c.name===o.upper),u*2,{loop:true});const nodes=p.nodes.map((n,k)=>/Spine|Neck|Head|Shoulder|Arm|Hand/.test(rig.nodes[k].name)&&!/^Socket/.test(rig.nodes[k].name)?{...n,rotation:[...top.nodes[k].rotation]}:n);p=constrainRigPose(rig,{...p,nodes},[])}
  else{const l=val(o.left,u);if(l?.blend){const [a,b,t]=l.blend,x=frame(base,time,{...o,left:a},u),y=frame(base,time,{...o,left:b},u);p={nodes:x.nodes.map((n,k)=>({...n,rotation:nlerp(n.rotation,y.nodes[k].rotation,t)}))}}else p=frame(base,time,o,u)}
  // The soldiers' meshes already have a half grip. Add small, local phalanx
  // rotations without moving either wrist or the weapon attachment.
  for(const b of BONES){
   const finger=/^(Left|Right)Hand(Thumb|Index|Middle|Ring|Little)([123])$/.exec(rig.nodes[b].name);
   if(!finger)continue;
   const [,side,digit,segment]=finger;
   const left=side==='Left',thumb=digit==='Thumb',trigger=!left&&digit==='Index';
   const free=left&&/^(Pistol|Throw|Melee|Shield)_/.test(name);
   const release=left&&name.endsWith('_Reload')?Math.sin(Math.PI*u)**2:0;
   const flex=trigger?(/_Attack$/.test(name)?8*Math.sin(Math.PI*u)**4:1):
    (free?-3:([5,7,5][Number(segment)-1]-11*release));
   const angle=(left?-1:1)*flex;
   p.nodes[b]={...p.nodes[b],rotation:thumb?axis(0,angle*.55,0):axis(0,0,angle)};
  }
  frames.push(p.nodes)}
 clips.push({name,duration,times:frames.map((f,i)=>i/count*duration),frames})};
const nlerp=(a,b,t)=>{const s=a.reduce((x,v,i)=>x+v*b[i],0)<0?-1:1,r=a.map((v,i)=>v*(1-t)+s*b[i]*t),n=Math.hypot(...r);return r.map(v=>v/n)};
for(const [set,actions] of Object.entries(SETS)){sets[set]={label:actions.label,clips:{}};for(const [action,def] of Object.entries(actions)){if(action==='label')continue;const name=set+'_'+action;bake(name,def[0],def[1]);sets[set].clips[REPLACES[action]]=name}}
// Keep each set's hand placement at sprint speed, with the original sprint legs.
for(const [set,group] of Object.entries(sets)){
 const run=clips.find(c=>c.name===group.clips.Run_Rifle);
 if(!run)continue;
 const sprint=rig.animations.find(c=>c.name==='Sprint');
 const name=set+'_Sprint';
 const frames=run.frames.map((frame,i)=>{
  const pose=sampleRigPose(rig,sprint,sprint.duration*i/(run.frames.length-1),{loop:false});
  return frame.map((node,k)=>/^(Hips|(Left|Right)(UpLeg|Leg|Foot|ToeBase))$/.test(rig.nodes[k].name)?pose.nodes[k]:node);
 });
 clips.push({name,frames,duration:sprint.duration,times:frames.map((_,i)=>sprint.duration*i/(frames.length-1))});
 group.clips.Sprint_Rifle=name;
}
bake('Hit',['Idle_Rifle',.5],{body:keys([[0,[0,0,0]],[.2,[-14,-10,0]],[1,[0,0,0]]]),head:keys([[0,[0,0,0]],[.25,[-10,0,0]],[1,[0,0,0]]])});for(const s of Object.values(sets))s.clips.Hit='Hit';
// ---- GLB: skeleton, a mannequin made of one box per bone, clips ----
const data=[];let size=0;const views=[],accessors=[],push=(array,type,extra={})=>{const b=Buffer.from(array.buffer,array.byteOffset,array.byteLength),pad=(4-size%4)%4;if(pad){data.push(Buffer.alloc(pad));size+=pad}views.push({buffer:0,byteOffset:size,byteLength:b.length});data.push(b);size+=b.length;const n={SCALAR:1,VEC3:3,VEC4:4,MAT4:16}[type];accessors.push({bufferView:views.length-1,componentType:array instanceof Float32Array?5126:array instanceof Uint8Array?5121:5123,count:array.length/n,type,...extra});return accessors.length-1};
const rest=sampleRigPose(rig,null,0),joint=n=>pos(rest,n),P=[],N=[],J=[],W=[],I=[];
const box=(bone,a,b,w,d)=>{const y=sub(b,a),L=len(y),v=mul(y,1/L),ref=Math.abs(v[1])>.8?[0,0,1]:[0,1,0],cr=(p,q)=>[p[1]*q[2]-p[2]*q[1],p[2]*q[0]-p[0]*q[2],p[0]*q[1]-p[1]*q[0]],x0=cr(v,ref),x=mul(x0,1/len(x0)),z=cr(x,v),c=(i,j,k)=>add(add(add(a,mul(v,L*j)),mul(x,i*w)),mul(z,k*d));
 for(const [q,n] of [[[[-1,0,-1],[-1,0,1],[-1,1,1],[-1,1,-1]],mul(x,-1)],[[[1,0,1],[1,0,-1],[1,1,-1],[1,1,1]],x],[[[-1,0,1],[1,0,1],[1,1,1],[-1,1,1]],z],[[[1,0,-1],[-1,0,-1],[-1,1,-1],[1,1,-1]],mul(z,-1)],[[[-1,1,1],[1,1,1],[1,1,-1],[-1,1,-1]],v],[[[-1,0,-1],[1,0,-1],[1,0,1],[-1,0,1]],mul(v,-1)]]){const s=P.length/3,pts=q.map(t=>c(...t)),e=cr(sub(pts[1],pts[0]),sub(pts[2],pts[0])),flip=e[0]*n[0]+e[1]*n[1]+e[2]*n[2]<0;for(const t of pts){P.push(...t);N.push(...n);J.push(BONES.indexOf(at(bone)),0,0,0);W.push(1,0,0,0)}I.push(...(flip?[s,s+2,s+1,s,s+3,s+2]:[s,s+1,s+2,s,s+2,s+3]))}};
box('Hips',add(joint('Hips'),[0,-.08,0]),joint('Spine'),.15,.1);box('Spine',joint('Spine'),joint('Spine1'),.13,.09);box('Spine1',joint('Spine1'),joint('Spine2'),.14,.1);box('Spine2',joint('Spine2'),joint('Neck'),.16,.11);box('Neck',joint('Neck'),joint('Head'),.05,.05);box('Head',joint('Head'),add(joint('Head'),[0,.24,.02]),.085,.1);
for(const s of ['Left','Right']){const k=s==='Left'?1:-1;box(s+'Arm',joint(s+'Arm'),joint(s+'ForeArm'),.05,.05);box(s+'ForeArm',joint(s+'ForeArm'),joint(s+'Hand'),.04,.04);box(s+'Hand',joint(s+'Hand'),add(joint(s+'Hand'),[k*.16,0,0]),.045,.02);box(s+'UpLeg',joint(s+'UpLeg'),joint(s+'Leg'),.075,.08);box(s+'Leg',joint(s+'Leg'),joint(s+'Foot'),.055,.06);box(s+'Foot',add(joint(s+'Foot'),[0,-.05,-.06]),add(joint(s+'Foot'),[0,-.05,.18]),.045,.04)}
const lo=[0,1,2].map(k=>Math.min(...P.filter((v,i)=>i%3===k))),hi=[0,1,2].map(k=>Math.max(...P.filter((v,i)=>i%3===k)));
const attributes={POSITION:push(new Float32Array(P),'VEC3',{min:lo,max:hi}),NORMAL:push(new Float32Array(N),'VEC3'),JOINTS_0:push(new Uint8Array(J),'VEC4'),WEIGHTS_0:push(new Float32Array(W),'VEC4')},indices=push(new Uint16Array(I),'SCALAR');
const inverse=push(new Float32Array(BONES.flatMap(i=>{const p=[...rest.world[i].slice(12,15)];return [1,0,0,0,0,1,0,0,0,0,1,0,-p[0],-p[1],-p[2],1]})),'MAT4');
const kept=[...BONES,at('Socket_Weapon')],nodes=kept.map(i=>{const n=rig.nodes[i],children=kept.map((c,k)=>rig.parents[c]===i?k:-1).filter(k=>k>=0);return {name:n.name,translation:n.translation,rotation:n.rotation,...(children.length?{children}:{}),...(/^Socket/.test(n.name)?{extras:{warlikeSocket:true}}:{})}});nodes.push({name:'mannequin',mesh:0,skin:0});
const round=a=>new Float32Array(a.map(v=>+v.toFixed(5))),animations=clips.map(c=>{const input=push(new Float32Array(c.times),'SCALAR',{min:[0],max:[c.duration]}),samplers=[],channels=[],track=(node,pathName,values,type)=>{channels.push({sampler:samplers.length,target:{node,path:pathName}});samplers.push({input,output:push(round(values),type),interpolation:'LINEAR'})};
 BONES.forEach((b,k)=>{let last=null;track(k,'rotation',c.frames.flatMap(f=>{let r=[...f[b].rotation];if(last&&r.reduce((s,v,i)=>s+v*last[i],0)<0)r=r.map(v=>-v);last=r;return r}),'VEC4')});track(BONES.indexOf(at('Hips')),'translation',c.frames.flatMap(f=>[...f[at('Hips')].translation]),'VEC3');return {name:c.name,samplers,channels}});
const bin=Buffer.concat([...data,Buffer.alloc((4-size%4)%4)]),doc={asset:{version:'2.0',generator:'scripts/assets/build-weapon-animations.mjs'},scene:0,scenes:[{nodes:[0,nodes.length-1]}],nodes,meshes:[{name:'mannequin',primitives:[{attributes,indices,material:0}]}],materials:[{name:'mannequin',pbrMetallicRoughness:{baseColorFactor:[.52,.56,.6,1],metallicFactor:0,roughnessFactor:.8}}],skins:[{joints:BONES.map((b,i)=>i),inverseBindMatrices:inverse,skeleton:0}],accessors,bufferViews:views,buffers:[{byteLength:bin.length}],animations};
let text=Buffer.from(JSON.stringify(doc));text=Buffer.concat([text,Buffer.alloc((4-text.length%4)%4,32)]);const head=Buffer.alloc(20),mid=Buffer.alloc(8);head.write('glTF');head.writeUInt32LE(2,4);head.writeUInt32LE(28+text.length+bin.length,8);head.writeUInt32LE(text.length,12);head.write('JSON',16);mid.writeUInt32LE(bin.length,0);mid.write('BIN\0',4);
mkdirSync(path.join(root,out),{recursive:true});writeFileSync(path.join(root,out,'weapon-animations.glb'),Buffer.concat([head,text,mid,bin]));
const extent=sub(hi,lo),max=Math.max(...extent),record={id:'warlike-weapon-animations',name:'Animations d’armes · Mannequin',category:'Characters',shape:'glb',url:'./'+out+'/weapon-animations.glb',thumbnailUrl:'./'+out+'/weapon-animations.webp',license:'CC0-1.0',author:'WarLike',collection:'WarLike Originals',pack:'warlike-animations',packName:'WarLike Originals · Animations',theme:'military',sourceUrl:'https://github.com/Motherlode94/WarLike-Engine/tree/main/scripts/assets',normalizedSize:extent.map(v=>v/max),placeSize:extent.map(v=>+(v/extent[1]*115.2).toFixed(2)),triangles:I.length/3,animationClips:clips.map(c=>c.name),textureFiles:[],rig:{humanoid:true,boneNaming:'mixamo-unprefixed',restPose:'t-pose',bones:BONES.length,sockets:['Socket_Weapon']},animationSets:sets,animationAliases:{Idle_Rifle:'Idle',Walk_Rifle:'Walk',Run_Rifle:'Run',Crouch_Rifle:'Crouch'}};
writeFileSync(path.join(root,'js/assets/warlike-weapon-animations.js'),'// Generated by scripts/assets/build-weapon-animations.mjs: do not edit by hand.\n// The animation database of weapons: one set of clips per kind of weapon, for every humanoid (js/core/animation-sets.js).\nexport const warlikeWeaponAnimationModels3d=[\n'+JSON.stringify(record)+'\n];\n');
console.log(clips.length,'animations',Object.keys(sets).join(', '),Math.round((28+text.length+bin.length)/1024)+' Ko');
