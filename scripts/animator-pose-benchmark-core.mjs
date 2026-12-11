// Shared Node/Chromium benchmark of the real native GLB pose and skinning path.
// Intentionally outside js/: tooling only, not part of the portable player.
import {parseGlb} from '../js/assets/real-models-3d.js';
import {sampleRigPose,deformGlbParts} from '../js/core/gltf-animation.js';
export const fixture='assets/free/quaternius/universal-animation-library/ual1-standard.glb';
export const profiles=['single','blend','layer'];
const require=(ok,message)=>{if(!ok)throw Error(message);};
const quantile=(a,p)=>a[Math.max(0,Math.ceil(a.length*p)-1)];
const stats=a=>{const sorted=a.slice().sort((x,y)=>x-y);return {mean:a.reduce((x,y)=>x+y,0)/a.length,p50:quantile(sorted,.5),p95:quantile(sorted,.95),max:sorted.at(-1)};};
const finiteParts=parts=>parts.every(part=>part.every(Number.isFinite));
export function preparePoseBenchmark(bytes){
 const geometry=parseGlb(bytes);
 const rig=geometry.rig;
 require(rig?.skins?.length&&rig.animations.length,'The fixture must contain a real animated skin.');
 const clip=name=>{const c=rig.animations.find(a=>a.name===name);require(c?.duration>0&&c.channels.length,'Missing fixture clip: '+name);return c;};
 const walk=clip('Walk_Loop'),formal=clip('Walk_Formal_Loop'),talk=clip('Idle_Talking_Loop');
 require(rig.nodes.some(n=>n.name==='spine_03'),'Missing upper body mask root');
 const rest=deformGlbParts(geometry,sampleRigPose(rig,walk,0)),moved=deformGlbParts(geometry,sampleRigPose(rig,walk,.37*walk.duration));
 require(finiteParts(rest)&&finiteParts(moved),'Nonfinite fixture mesh');
 require(rest.some((p,i)=>p.some((v,j)=>j%6<3&&Math.abs(v-moved[i][j])>.005)),'Fixture did not actually deform');
 return {geometry,rig,walk,formal,talk};
}
export function runPoseBenchmark(asset,{profile='single',count=1,frames=60,warmup=15}={}){
 require(profiles.includes(profile),'Unknown profile');
 require(Number.isInteger(count)&&count>=1&&count<=250,'count must be 1..250');
 require(Number.isInteger(frames)&&frames>=1&&frames<=180,'frames must be 1..180');
 require(Number.isInteger(warmup)&&warmup>=0&&warmup<=60,'warmup must be 0..60');
 const {geometry,rig,walk,formal,talk}=asset;
 const outputBytes=geometry.parts.reduce((n,p)=>n+p.vertices.byteLength,0);
 require(count*outputBytes<=256*1024*1024,'Per-instance output buffer budget exceeded (256 MiB)');
 const slots=Array.from({length:count},()=>({buffers:[],pose:null,parts:null}));
 let checksum=0;
 const poseTimes=[],skinTimes=[],totalTimes=[];
 const frame=(tick,measured)=>{
  const start=performance.now();
  for(let i=0;i<slots.length;i++){
   const t=tick/60+(i%17)/17;
   if(profile==='single')slots[i].pose=sampleRigPose(rig,walk,t);
   else{
    const w=.5+.4*Math.sin(t*2),samples=[{clip:walk,time:t,weight:w},{clip:formal,time:t,weight:1-w}];
    const layers=profile==='layer'?[{clip:talk,time:t,mode:'override',weight:.65,bones:['spine_03']}]:[];
    slots[i].pose=sampleRigPose(rig,null,t,{samples,layers});
   }
  }
  const posed=performance.now();
  for(const slot of slots)slot.parts=deformGlbParts(geometry,slot.pose,{buffers:slot.buffers});
  const end=performance.now();
  if(measured){poseTimes.push(posed-start);skinTimes.push(end-posed);totalTimes.push(end-start);}
  // Touch actual outputs outside the timed interval, not just the pose descriptors.
  for(const slot of slots)for(const p of slot.parts)if(p.length)checksum+=p[0]+p[Math.floor(p.length/2)]+p[p.length-1];
 };
 for(let i=0;i<warmup;i++)frame(i,false);
 checksum=0;
 for(let i=0;i<frames;i++)frame(i+warmup,true);
 require(Number.isFinite(checksum),'Nonfinite output checksum');
 require(slots.every(s=>finiteParts(s.parts)),'Nonfinite final vertices');
 if(slots.length>1)for(let i=0;i<geometry.parts.length;i++)if(geometry.parts[i].motion)require(slots[0].parts[i]!==slots[1].parts[i],'Output buffers must be independent');
 return {profile,count,frames,warmup,triangles:geometry.triangleCount,bones:rig.nodes.length,skins:rig.skins.length,
  poseCalls:count*frames,deformCalls:count*frames,perInstanceBufferBytes:outputBytes,
  allocatedOutputBytes:slots.reduce((n,s)=>n+s.buffers.reduce((m,b)=>m+(b?.byteLength||0),0),0),
  poseMs:stats(poseTimes),skinMs:stats(skinTimes),totalMs:stats(totalTimes),checksum};
}
