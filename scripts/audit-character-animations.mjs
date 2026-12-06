// Audit only: never replace characters, publish private files or mark visual certification.
import {readFile} from 'node:fs/promises';
import {warlikeOriginalModels3d} from '../js/assets/warlike-original-models.js';
import {parseGlb} from '../js/assets/real-models-3d.js';
import {createHumanoidAvatar,inspectHumanoidAvatar} from '../js/core/humanoid-avatar.js';
import {sampleRigPose,deformGlbParts} from '../js/core/gltf-animation.js';
const root=new URL('../',import.meta.url);
const files=process.argv.slice(2);
const models=files.length?files.map((file,i)=>({id:'local-'+(i+1),file})):warlikeOriginalModels3d.filter(a=>a.pack==='tactical-pack'&&a.tacticalFamily==='Characters');
if(!models.length)throw Error('No character models available');
const results=[];
for(const model of models){
 const row={id:model.id,errors:[],clips:[],sockets:[],visualCertified:false};
 try{
  const bytes=await readFile(model.file||new URL(model.url,root));
  const g=parseGlb(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
  if(!g.rig?.skins?.length)throw Error('Skin absent');
  const rig=g.rig,avatar=createHumanoidAvatar(rig);
  row.errors.push(...inspectHumanoidAvatar(avatar,rig));
  row.sockets=(rig.sockets||[]).map(s=>s.name);
  if(!rig.animations.length)row.errors.push('No animation clips');
  for(const clip of rig.animations){
   const c={name:clip.name,duration:clip.duration,finite:true,deforms:false};
   if(!Number.isFinite(clip.duration)||clip.duration<=0||!clip.channels.length){row.errors.push('Invalid clip: '+clip.name);continue;}
   let first;
   for(const f of [0,.25,.5,.75,1]){
    const pose=sampleRigPose(rig,clip,clip.duration*f,{loop:false});
    const parts=deformGlbParts(g,pose);
    if(!pose.world.every(m=>Array.from(m).every(Number.isFinite))||!parts.every(p=>p.every(Number.isFinite)))c.finite=false;
    if(!first)first=parts.map(p=>p.slice());else if(parts.some((p,i)=>p.some((v,j)=>Math.abs(v-first[i][j])>1e-5)))c.deforms=true;
   }
   if(!c.finite)row.errors.push('Non-finite pose: '+clip.name);
   if(!c.deforms)row.errors.push('No sampled deformation: '+clip.name);
   row.clips.push(c);
  }
  row.missingLocomotion=['Idle','Walk','Run'].filter(name=>!row.clips.some(c=>c.name.toLowerCase()===name.toLowerCase()));
  row.animatorMissingClips=(model.nativePrefab?.components?.animatorGraph?.states||[]).filter(s=>!row.clips.some(c=>c.name===s.clip)).map(s=>s.clip);
  if(row.animatorMissingClips.length)row.errors.push('Unresolved Animator clips');
 }catch(e){row.errors.push(String(e.message||e));}
 results.push(row);
}
const passed=results.filter(r=>!r.errors.length).length;
console.log(JSON.stringify({scope:files.length?'local replacement candidates':'legacy tactical character catalog',total:results.length,passed,visualCertified:false,results},null,2));
if(passed!==results.length)process.exitCode=1;
