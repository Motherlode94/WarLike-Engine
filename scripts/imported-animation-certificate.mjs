// Certificate for the UAL1 GLB fixture. This function is serialized into the tested browser.
export async function animationCertificate(modelId){
 const load=name=>globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/'+name):import('/js/'+name);
 const [{getModelGeometry},{sampleRigPose,deformGlbParts}]=await Promise.all([
  load('assets/real-models-3d.js'),load('core/gltf-animation.js')
 ]);
 const geometry=await getModelGeometry(modelId),rig=geometry?.rig;
 if(!rig?.skins.length||!rig.animations.length)throw Error('Imported model has no skinned animation');
 const digest=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
 const hashParts=async parts=>digest(await new Blob(parts.map(p=>Float32Array.from(p))).arrayBuffer());
 const sourceHash=()=>digest(new TextEncoder().encode(JSON.stringify({rig,parts:geometry.parts.map(p=>p.vertices)})));
 const sourceBefore=await sourceHash(),clips=[];
 let bindError=0,walkMotion=0;
 const rest=deformGlbParts(geometry,sampleRigPose(rig,null,0));
 for(let p=0;p<rest.length;p++)for(let i=0;i<rest[p].length;i++){
  // Compare positions; an imported normal may be renormalized by skinning.
  if(i%6<3)bindError=Math.max(bindError,Math.abs(rest[p][i]-geometry.parts[p].vertices[i]));
 }
 for(const clip of rig.animations){
  if(!(clip.duration>0)||!clip.channels.length)throw Error('Empty imported clip: '+clip.name);
  const hashes=[];let first;
  for(const fraction of [0,.37,1]){
   const pose=sampleRigPose(rig,clip,clip.duration*fraction,{loop:false});
   if(pose.world.some(m=>!Array.from(m).every(Number.isFinite)))throw Error('Nonfinite joint matrix: '+clip.name);
   const parts=deformGlbParts(geometry,pose);
   if(parts.some(p=>!Array.from(p).every(Number.isFinite)))throw Error('Nonfinite skinned mesh: '+clip.name);
   if(!first)first=parts.map(p=>p.slice());
   if(clip.name==='Walk_Loop')for(let p=0;p<parts.length;p++)for(let i=0;i<parts[p].length;i++){
    if(i%6<3)walkMotion=Math.max(walkMotion,Math.abs(parts[p][i]-first[p][i]));
   }
   hashes.push(await hashParts(parts));
  }
  clips.push({name:clip.name,duration:clip.duration,channels:clip.channels.length,poses:hashes});
 }
 if(await sourceHash()!==sourceBefore)throw Error('Sampling changed the imported rig or source geometry');
 if(!(bindError<1e-4))throw Error('Bind pose moved imported vertices: '+bindError);
 if(!(walkMotion>.005))throw Error('Walk clip did not deform imported vertices: '+walkMotion);
 return {source:sourceBefore,clips,bindError,walkMotion};
}
