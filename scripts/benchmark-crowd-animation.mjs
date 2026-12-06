// CPU skeletal sampling benchmark, not a rendered crowd FPS benchmark.
import {readFile} from 'node:fs/promises';
import {performance} from 'node:perf_hooks';
import {parseGlb} from '../js/assets/real-models-3d.js';
import {sampleRigPose} from '../js/core/gltf-animation.js';
const file=await readFile(new URL('../assets/free/quaternius/universal-animation-library/ual1-standard.glb',import.meta.url));
const {rig}=parseGlb(file.buffer.slice(file.byteOffset,file.byteOffset+file.byteLength));
const clip=rig.animations.find(c=>c.name==='Walk_Formal_Loop');
if(!clip||!rig.skins.length)throw Error('Real skinned walking clip required');
const frames=20,results=[];
for(const count of [50,100,256,500]){
 const phases=Array.from({length:count},(_,i)=>i/count*clip.duration);
 let checksum=0;
 const frame=f=>{
  for(const phase of phases){
   const pose=sampleRigPose(rig,clip,(phase+f/60)%clip.duration);
   const v=pose.world.at(-1)[12];
   if(!Number.isFinite(v))throw Error('Non-finite sampled pose');
   checksum+=v;
  }
 };
 for(let i=0;i<3;i++)frame(i);
 const samples=[];
 for(let i=0;i<frames;i++){const start=performance.now();frame(i);samples.push(performance.now()-start)}
 samples.sort((a,b)=>a-b);
 results.push({characters:count,frames,medianMs:samples[Math.floor(samples.length/2)],p95Ms:samples[Math.ceil(samples.length*.95)-1],maxMs:samples.at(-1),checksum});
}
console.log(JSON.stringify({scope:'CPU skeletal pose sampling only; excludes rendering, deformation, Animator graphs, IK and navigation',node:process.version,bones:rig.nodes.length,clip:clip.name,results},null,2));
