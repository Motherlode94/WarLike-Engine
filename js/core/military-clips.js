import {sampleRigPose} from './gltf-animation.js';
// Local-space keyframes for the Tactical Pack (+Y up, +Z forward).
// Hand targets are fractions of arm reach relative to each shoulder.
// Positive lateral values point outwards on either side.
const ready=[-.32,-.54,.56],guard=[-.3,-.24,.79],high=[-.27,.06,.91];
const rest={},kneel={legs:[-85,89,6,91],drop:.36,bend:17},low={legs:[-35,65,-35,65],drop:.115,bend:17};
const prone={pitch:88,drop:.71,bend:-10,look:-52,left:[-.23,.88,.36],right:[-.26,.8,.42]};
const seat={legs:[-82,72,-82,72],drop:.34,bend:6,left:[-.1,-.17,.82],right:[-.1,-.17,.82]};
const aim={left:high,right:[-.35,.02,.66],bend:8,turn:-10,look:-5};
const step=(side)=>({...low,legs:side?[-52,55,-12,56]:[-12,56,-52,55],turn:side?7:-7,left:guard,right:ready});
const work={...kneel,bend:32,look:22,left:[-.33,-.77,.5],right:[-.32,-.74,.51]};
const press={...work,bend:40,left:[-.42,-.84,.32],right:[-.42,-.84,.32]};
const sight={left:[-.27,.45,.48],right:[-.27,.45,.48],look:4};
const seatedStep={legs:[-78,99,-16,23],drop:.04,left:[.2,.36,.83],right:guard,turn:25};
const mount=[rest,{...rest,turn:18,left:high},seatedStep,{...seat,turn:22,left:high},seat];
const rows=[];
function add(name,label,duration,frames,loop=false){rows.push({name,label,duration,frames,loop})}
const descend={...prone,pitch:55,drop:.52,legs:[-72,111,-65,104],bend:10,look:-33,left:guard,right:guard};
const down=[rest,low,kneel,work,descend,{...descend,pitch:75,legs:[-35,65,-32,64],drop:.61},prone];
add('Prone','Fusilier · se coucher',1.65,down);
add('ProneAim','Tireur · visée couchée',2.8,[prone,{...prone,bend:-12,look:-50},prone],true);
add('ProneFire','Tireur · tir couché',.5,[prone,{...prone,left:[-.23,.79,.36],right:[-.26,.68,.42],look:-47},prone,prone]);
add('StandFromProne','Fusilier · se relever',1.65,[...down].reverse());
add('SignalHalt','Chef · halte',1.6,[rest,{left:[.55,.14,.64]},{left:[.38,.88,.16]},{left:[.38,.88,.16]},rest]);
add('SignalAdvance','Chef · en avant',1.4,[rest,{left:[.51,.74,.1]},{left:[.14,.42,.83]},{left:[-.12,0,.98]},rest]);
add('Radio','Chef · radio',2.5,[rest,{left:[-.22,.27,.25],turn:9},{left:[-.22,.27,.25],turn:14,look:9},{left:[-.22,.27,.25],look:4},rest]);
add('DeployBipod','Appui · déployer le bipied',2,[rest,low,work,{...work,left:[.05,-.56,.79]},...down.slice(4)]);
const kick={...aim,bend:5,right:[-.36,.09,.55],left:[-.25,.12,.83]};
add('SustainedFire','Appui · tir soutenu',.72,[aim,kick,aim,kick,aim,kick,aim],true);
add('Treat','Santé · pansement',3,[rest,kneel,work,{...work,right:[-.62,-.52,.47]},work,{...work,left:[-.62,-.52,.47]},kneel,rest]);
add('Revive','Santé · réanimation',2.4,[work,press,work,press,work,press,work],true);
const carry={left:[.32,.29,.26],right:[.35,.2,.28],bend:14};
add('CarryWalk','Santé · portage en marche',1.35,[{...carry,legs:[-24,18,14,10]},{...carry,legs:[0,0,-13,44],turn:5},{...carry,legs:[14,10,-24,18]},{...carry,legs:[-13,44,0,0],turn:-5},{...carry,legs:[-24,18,14,10]}],true);
add('Build','Génie · construction',1.2,[{left:guard,right:[.12,.54,.42]},{left:guard,right:high,bend:8},{left:guard,right:[-.28,-.45,.82],bend:20},{left:guard,right:[.12,.54,.42]}],true);
add('Repair','Génie · réparation',1.8,[kneel,{...kneel,left:guard,right:high},{...kneel,left:guard,right:[.23,-.27,.81],turn:-12},{...kneel,left:guard,right:high},kneel],true);
add('Disarm','Génie · désamorçage',3.2,[kneel,work,{...work,right:[-.39,-.78,.41],turn:5},work,{...work,right:[-.22,-.48,.61]},kneel]);
const launcher={left:[-.18,.18,.89],right:[.04,.13,.42],bend:3,turn:-11};
add('LauncherShoulder','AT / AA · épauler',.95,[rest,{left:guard,right:[.22,-.22,.48]},launcher]);
add('LauncherAim','AT / AA · visée',2,[launcher,{...launcher,bend:1,look:-4},launcher],true);
add('LauncherReload','AT / AA · rechargement',2.7,[launcher,{...launcher,left:ready},{...launcher,left:[.3,-.56,-.39]},{...launcher,left:[.48,.29,.32]},launcher]);
add('Binoculars','Observation · jumelles',3.6,[rest,sight,{...sight,turn:24},{...sight,turn:-24},sight,rest]);
add('GrenadeThrow','Grenadier · lancer',1.4,[rest,{left:ready,right:[-.45,-.48,.42]},{turn:24,right:[.56,.36,-.44],left:high},{right:[.22,.91,.26]},{turn:-28,bend:21,right:[-.38,.04,.89]},rest]);
add('StealthWalk','Commando · marche furtive',1.6,[step(true),{...low,left:guard},step(false),{...low,left:guard},step(true)],true);
add('PanelInteract','Commando · interaction',1.9,[rest,{...low,left:guard,right:high},{...low,left:guard,right:[-.2,-.12,.93]},{...low,left:guard,right:high},rest]);
add('EnterVehicle','Équipage · monter',1.8,mount);
add('ExitVehicle','Équipage · descendre',1.8,[...mount].reverse());
add('Drive','Équipage · conduite',3.2,[seat,{...seat,left:[-.23,.06,.79],right:[-.17,-.35,.8],turn:-6},seat,{...seat,left:[-.17,-.35,.8],right:[-.23,.06,.79],turn:6},seat],true);
// Narrative clips are independent of health, morale and unit ownership.
// End poses match the idle loops so a script can choose how long they last.
const wounded={pitch:88,drop:.71,bend:-3,look:-12,turn:9,headYaw:56,
 left:[.53,.61,.21],right:[.49,-.54,.18],legs:[0,12,-7,26]};
const collapse=[rest,{...low,bend:28,look:21},kneel,{...work,look:28},descend,
 {...down[5],look:-8,headYaw:32},wounded];
add('FallWounded','Blessé · tomber au sol',1.25,collapse);
add('Downed','Blessé · respiration au sol',3.4,[wounded,
 {...wounded,bend:-5,look:-15,headYaw:52},wounded],true);
add('RecoverWounded','Blessé · se relever avec effort',3.2,
 [wounded,collapse[5],descend,work,kneel,{...kneel,bend:25},low,rest]);
const handsUp={left:[.37,.85,.23],right:[.37,.85,.23],look:9};
const raise=[rest,{left:[.53,.05,.62],right:[.53,.05,.62],look:5},handsUp];
add('RaiseHands','Reddition · lever les mains',1.1,raise);
add('Surrender','Reddition · mains en l’air',2.6,[handsUp,
 {...handsUp,left:[.39,.82,.22],right:[.38,.83,.21],look:12,bend:2},handsUp],true);
add('LowerHands','Reddition · baisser les mains',1.15,[...raise].reverse());
add('GroundWork','Interaction · travail au sol',2.2,[work,
 {...work,turn:7,right:[-.52,-.65,.53]},work,
 {...work,turn:-7,left:[-.47,-.66,.58]},work],true);

// Piggyback pair. Same facing, patient root 0.30 model metres behind the
// carrier at ground height. Both clips share a clock. No object translation.
const support={left:[.23,-.92,-.19],right:[.23,-.92,-.19],bend:19,look:-14};
const passenger={left:[-.13,-.23,.9],right:[-.13,-.23,.9],bend:25,look:23,
 headYaw:-24,legs:[-82,99,-82,99],spread:22,drop:-.18};
const stride=[[-23,13,12,10],[0,0,-13,44],[12,10,-23,13],[-13,44,0,0],[-23,13,12,10]];
for(const moving of [false,true]){
 const period=moving?1.35:3;
 const phases=moving?[0,1,0,-1,0]:[0,1,0];
 const paired=(base,rider)=>phases.map((phase,i)=>({...base,
  legs:!rider&&moving?stride[i]:base.legs,
  drop:(base.drop||0)-(moving ? .022 : .005)*Math.abs(phase),
  turn:phase*(moving?4:1),bend:base.bend+Math.abs(phase)*(moving?1:-1)
 }));
 add(moving?'BackCarryWalk':'BackCarryIdle',moving?'Porteur · marche avec blessé':'Porteur · arrêt avec blessé',period,paired(support,false),true);
 add(moving?'CarriedWalk':'CarriedIdle',moving?'Transporté · sur le dos en marche':'Transporté · sur le dos à l’arrêt',period,paired(passenger,true),true);
}
export const militaryClips=rows.map(({frames,...info})=>info);

const scale=(v,s)=>v.map(x=>x*s),sum=(a,b)=>a.map((x,i)=>x+b[i]);
const unit=v=>scale(v,1/Math.hypot(...v)),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a];
const inverse=([x,y,z,w])=>[-x,-y,-z,w];
function rotate(q,v){
 const t=scale(cross(q,v),2);
 return sum(v,sum(scale(t,q[3]),cross(q,t)));
}
function align(a,b){
 const u=unit(a),v=unit(b);
 if(dot(u,v)<-.99999)return [...unit(cross(u,Math.abs(u[0])<.9?[1,0,0]:[0,1,0])),0];
 return unit([...cross(u,v),1+dot(u,v)]);
}
function axis(index,degrees=0){
 const a=degrees*Math.PI/360,q=[0,0,0,Math.cos(a)];q[index]=Math.sin(a);return q;
}
// Solve both arm segments in shoulder space, keeping the elbow below and outside the wrist.
function arm(nodes,pose,side,target){
 const sign=side==='L'?1:-1,upper=nodes['LowerArm_'+side].translation,lower=nodes['Hand_'+side].translation;
 const a=Math.hypot(...upper),b=Math.hypot(...lower),dir=unit([sign*target[0],target[1],target[2]]);
 const reach=Math.min(a+b-.0001,Math.max(Math.abs(a-b)+.0001,Math.hypot(...target)*(a+b)));
 const along=(a*a-b*b+reach*reach)/(2*reach),pole=[sign*.55,-1,-.38];
 const outward=unit(sum(pole,scale(dir,-dot(pole,dir))));
 const elbow=sum(scale(dir,along),scale(outward,Math.sqrt(Math.max(0,a*a-along*along))));
 const shoulder=align(upper,elbow);
 pose['UpperArm_'+side]=shoulder;
 pose['LowerArm_'+side]=align(lower,rotate(inverse(shoulder),sum(scale(dir,reach),scale(elbow,-1))));
}
// Compose a local pitch with yaw (head) or abduction (thighs).
function coupled(pitch,other,index){
 const [x,,,w]=axis(0,pitch),q=axis(index,other),v=q[index];
 return index===1?[x*q[3],w*v,x*v,w*q[3]]:[x*q[3],-x*v,w*v,w*q[3]];
}
function frame(nodes,p){
 const pose={Hips:axis(0,p.pitch),Spine:axis(0,p.bend),Chest:axis(1,p.turn),Head:coupled(p.look,p.headYaw,1)};
 const legs=p.legs||[0,0,0,0];
 for(const [side,i,target] of [['L',0,p.left],['R',2,p.right]]){
  arm(nodes,pose,side,target||ready);
  pose['UpperLeg_'+side]=coupled(legs[i],side==='L'?p.spread:-(p.spread||0),2);
  pose['LowerLeg_'+side]=axis(0,legs[i+1]);
  pose['Foot_'+side]=axis(0,Math.max(-45,Math.min(45,-legs[i]-legs[i+1])));
 }
 return pose;
}
export function makeMilitaryClip(rig,name){
 const row=rows.find(r=>r.name===name);
 if(!row)throw Error('Animation militaire inconnue.');
 const nodes=Object.fromEntries((rig?.nodes||[]).map(n=>[n.name,n]));
 const required=['Hips','Spine','Chest','Head',...['L','R'].flatMap(s=>['UpperArm','LowerArm','Hand','UpperLeg','LowerLeg','Foot'].map(n=>n+'_'+s))];
 if(!rig?.skins?.length||required.some(k=>!nodes[k]||Math.abs(nodes[k].rotation?.[3]??0)<.9999||!(Math.hypot(...nodes[k].translation)>0)))throw Error('Squelette Tactical Pack requis.');
 const poses=row.frames.map(p=>frame(nodes,p)),duration=row.duration;
 const channel=(bone,path,values)=>({bone,path,interpolation:'LINEAR',keys:values.map((value,i)=>({time:i/(values.length-1)*duration,value}))});
 const channels=Object.keys(poses[0]).map(bone=>channel(bone,'rotation',poses.map(p=>p[bone])));
 const origin=nodes.Hips.translation;
 channels.push(channel('Hips','translation',row.frames.map(p=>sum(origin,[0,-(p.drop||0)*origin[1]/.88,0]))));
 // Bake floor clearance once at authoring time. Interpolation between a bent
 // knee and a straight leg can otherwise put the toes underneath the ground.
 const indices=required.concat(['Toes_L','Toes_R']).map(k=>rig.nodes.indexOf(nodes[k])).filter(i=>i>=0);
 const motion={duration,channels:channels.map(c=>({
  node:rig.nodes.indexOf(nodes[c.bone]),path:c.path,components:c.path==='rotation'?4:3,
  interpolation:'LINEAR',times:c.keys.map(k=>k.time),values:c.keys.flatMap(k=>k.value)
 }))};
 const count=Math.ceil(duration*30),keys=[];
 for(let i=0;i<=count;i++){
  const time=i/count*duration,{world,nodes:pose}=sampleRigPose(rig,motion,time,{loop:false});
  const clearance=Math.min(...indices.map(j=>world[j][13]));
  const value=pose[rig.nodes.indexOf(nodes.Hips)].translation.slice();
  value[1]+=Math.max(0,.04*origin[1]/.88-clearance);
  keys.push({time,value});
 }
 channels.at(-1).keys=keys;
 return {name,duration,channels,loop:row.loop};
}
