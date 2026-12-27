// MESHY.AN.01 — build a light, fully animated GLB from a rigged Meshy character, without touching the master.
//
//   node scripts/assets/meshy-animated/build-animated-character.mjs <master_rigged.glb> <decimated_dir> <clip_source.glb> <output.glb>
//
// <decimated_dir> comes from decimate-rigged-character.py. The output keeps the master's skeleton, joint order,
// inverse bind matrices, material and embedded texture bytes (copied verbatim, never re-encoded). It replaces:
//   - the mesh, by the decimated one (four influences per vertex);
//   - the rest pose of the joints, by the bind pose (T-pose) read from the inverse bind matrices, so that the
//     static mesh, the rest pose and the engine's humanoid Avatar agree;
//   - the single master clip, by the WarLike clips of <clip_source.glb>, retargeted with the engine's own
//     retargetHumanoidClip (rest-world deltas, hips translation scaled by leg length).
// It adds six attachment nodes (extras.warlikeSocket) at the origin of their bone.
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import path from 'node:path';
const root=path.resolve(import.meta.dirname,'../../..');
const {parseGlb}=await import(path.join(root,'js/assets/real-models-3d.js'));
const {createHumanoidAvatar,inspectHumanoidRestPose,retargetHumanoidClip}=await import(path.join(root,'js/core/humanoid-avatar.js'));
const {sampleRigPose,deformGlbParts}=await import(path.join(root,'js/core/gltf-animation.js'));
const [masterFile,dir,sourceFile,outFile,rifleFile]=process.argv.slice(2);
if(!outFile)throw Error('usage: build-animated-character.mjs <master_rigged.glb> <decimated_dir> <clip_source.glb> <output.glb> [rifle_clip_source.glb]');
// With a rifle source: its Aim and Attack (shooting) replace the bare-handed ones, four more clips hold the weapon and
// Socket_Weapon is placed in the right hand so that a weapon (grip at its origin, barrel +Z, top +Y) aims straight ahead.
const RIFLE=[['Aim','Aim'],['Attack','Attack'],['Idle','Idle_Rifle'],['Walk','Walk_Rifle'],['Run','Run_Rifle'],['Crouch','Crouch_Rifle']];
export const CLIPS=['Idle','Walk','Run','Sprint','Jump','Crouch','Sit','Attack','Aim','Carry','Interact','Death'];
const SOCKETS=[['Socket_RightHand','RightHand'],['Socket_LeftHand','LeftHand'],['Socket_Back','Spine2'],['Socket_Head','Head'],['Socket_RightHip','RightUpLeg'],['Socket_LeftHip','LeftUpLeg']];
const AIRBORNE=['Run','Sprint','Jump'];
const FPS=30;
const readGlb=file=>{const b=readFileSync(file);if(b.toString('ascii',0,4)!=='glTF')throw Error('not a GLB: '+file);const n=b.readUInt32LE(12);return {json:JSON.parse(b.toString('utf8',20,20+n)),bin:b.subarray(20+n+8,20+n+8+b.readUInt32LE(20+n)),bytes:b}};
const arrayBuffer=b=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);
const master=readGlb(masterFile),doc=master.json,meta=JSON.parse(readFileSync(path.join(dir,'meta.json'),'utf8'));
if(doc.skins?.length!==1||doc.materials?.length!==1||!doc.images?.length)throw Error('expected one skin, one material and its images');
const skin=doc.skins[0],skinned=doc.nodes.findIndex(n=>n.skin===0);
// ---- 4x4 helpers (column-major) -------------------------------------------------------------
const mul=(a,b)=>{const o=new Float64Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++)o[c*4+r]=a[r]*b[c*4]+a[4+r]*b[c*4+1]+a[8+r]*b[c*4+2]+a[12+r]*b[c*4+3];return o};
const inv=m=>{const a=Array.from(m),n=4,o=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];const A=(r,c)=>c*4+r;
 for(let i=0;i<n;i++){let p=i;for(let r=i+1;r<n;r++)if(Math.abs(a[A(r,i)])>Math.abs(a[A(p,i)]))p=r;if(Math.abs(a[A(p,i)])<1e-12)throw Error('singular matrix');
  if(p!==i)for(let c=0;c<n;c++){[a[A(i,c)],a[A(p,c)]]=[a[A(p,c)],a[A(i,c)]];[o[A(i,c)],o[A(p,c)]]=[o[A(p,c)],o[A(i,c)]]}
  const d=a[A(i,i)];for(let c=0;c<n;c++){a[A(i,c)]/=d;o[A(i,c)]/=d}
  for(let r=0;r<n;r++)if(r!==i){const f=a[A(r,i)];for(let c=0;c<n;c++){a[A(r,c)]-=f*a[A(i,c)];o[A(r,c)]-=f*o[A(i,c)]}}}
 return Float64Array.from(o)};
const decompose=m=>{const s=[0,1,2].map(c=>Math.hypot(m[c*4],m[c*4+1],m[c*4+2]));const r=[0,1,2].map(c=>[m[c*4]/s[c],m[c*4+1]/s[c],m[c*4+2]/s[c]]);
 const m00=r[0][0],m11=r[1][1],m22=r[2][2],t=m00+m11+m22;let q;
 if(t>0){const S=Math.sqrt(t+1)*2;q=[(r[1][2]-r[2][1])/S,(r[2][0]-r[0][2])/S,(r[0][1]-r[1][0])/S,S/4]}
 else if(m00>m11&&m00>m22){const S=Math.sqrt(1+m00-m11-m22)*2;q=[S/4,(r[0][1]+r[1][0])/S,(r[2][0]+r[0][2])/S,(r[1][2]-r[2][1])/S]}
 else if(m11>m22){const S=Math.sqrt(1+m11-m00-m22)*2;q=[(r[0][1]+r[1][0])/S,S/4,(r[1][2]+r[2][1])/S,(r[2][0]-r[0][2])/S]}
 else{const S=Math.sqrt(1+m22-m00-m11)*2;q=[(r[2][0]+r[0][2])/S,(r[1][2]+r[2][1])/S,S/4,(r[0][1]-r[1][0])/S]}
 const l=Math.hypot(...q);return {translation:[m[12],m[13],m[14]],rotation:q.map(v=>v/l),scale:s}};
// ---- bind pose from the inverse bind matrices -------------------------------------------------
const ibmAccessor=doc.accessors[skin.inverseBindMatrices],ibmView=doc.bufferViews[ibmAccessor.bufferView];
if(ibmAccessor.componentType!==5126||ibmAccessor.type!=='MAT4'||ibmView.byteStride)throw Error('unexpected inverse bind accessor');
const ibmBytes=master.bin.subarray((ibmView.byteOffset||0)+(ibmAccessor.byteOffset||0),(ibmView.byteOffset||0)+(ibmAccessor.byteOffset||0)+64*ibmAccessor.count);
const ibm=new Float32Array(ibmBytes.buffer.slice(ibmBytes.byteOffset,ibmBytes.byteOffset+ibmBytes.byteLength));
const parents=new Int32Array(doc.nodes.length).fill(-1);doc.nodes.forEach((n,i)=>(n.children||[]).forEach(c=>parents[c]=i));
const jointSet=new Map(skin.joints.map((j,k)=>[j,k])),bind=new Map(skin.joints.map((j,k)=>[j,inv(ibm.subarray(k*16,k*16+16))]));
const nodes=doc.nodes.map(n=>({...n,...(n.children?{children:n.children.slice()}:{})}));let scaleError=0;
// Meshy hangs the legs from « Spine ». WarLike and Mixamo rigs hang them from « Hips »: with the legs under the spine,
// every spine lean of a retargeted clip swings the hip joints and lifts the feet. Bind matrices are unchanged.
const byName=name=>nodes.findIndex(n=>n.name===name),hipsNode=byName('Hips'),reparented=[];
for(const name of ['LeftUpLeg','RightUpLeg']){const leg=byName(name),old=parents[leg];if(leg<0||hipsNode<0)throw Error('missing Hips or '+name);
 if(old!==hipsNode){nodes[old].children=nodes[old].children.filter(c=>c!==leg);nodes[hipsNode].children=[...(nodes[hipsNode].children||[]),leg];parents[leg]=hipsNode;reparented.push(name+': '+nodes[old].name+' → Hips')}}
for(const [j,world] of bind){
 const p=parents[j];let local=world;
 if(p>=0&&jointSet.has(p))local=mul(inv(bind.get(p)),world);
 else if(p>=0&&(doc.nodes[p].translation||doc.nodes[p].rotation||doc.nodes[p].scale||doc.nodes[p].matrix))throw Error('the skeleton root has a transformed parent');
 const trs=decompose(local);scaleError=Math.max(scaleError,...trs.scale.map(v=>Math.abs(v-1)));
 delete nodes[j].matrix;nodes[j].translation=trs.translation;nodes[j].rotation=trs.rotation;delete nodes[j].scale;
}
if(scaleError>1e-3)throw Error('bind pose has non-unit scale: '+scaleError);
for(const key of ['translation','rotation','scale','matrix'])delete nodes[skinned][key];
for(const [name,bone] of SOCKETS){const parent=nodes.findIndex(n=>n.name===bone);if(parent<0)throw Error('missing bone for socket: '+bone);
 nodes[parent].children=[...(nodes[parent].children||[]),nodes.length];nodes.push({name,extras:{warlikeSocket:true}})}
// ---- binary assembly --------------------------------------------------------------------------
const chunks=[],views=[],accessors=[];let length=0;
const view=(bytes,target)=>{const pad=(4-length%4)%4;if(pad){chunks.push(Buffer.alloc(pad));length+=pad}views.push({buffer:0,byteOffset:length,byteLength:bytes.byteLength,...(target?{target}:{})});chunks.push(Buffer.from(bytes.buffer,bytes.byteOffset,bytes.byteLength));length+=bytes.byteLength;return views.length-1};
const accessor=(typed,type,componentType,extra={},target)=>{const size={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16}[type];accessors.push({bufferView:view(typed,target),componentType,count:typed.length/size,type,...extra});return accessors.length-1};
const minmax=(a,size)=>{const min=Array(size).fill(Infinity),max=Array(size).fill(-Infinity);for(let i=0;i<a.length;i++){const k=i%size;if(a[i]<min[k])min[k]=a[i];if(a[i]>max[k])max[k]=a[i]}return {min,max}};
const file=(name,Type)=>{const b=readFileSync(path.join(dir,name));return new Type(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength))};
const positions=file('positions.bin',Float32Array),normals=file('normals.bin',Float32Array),uvs=file('uvs.bin',Float32Array),joints16=file('joints.bin',Uint16Array),weights=file('weights.bin',Float32Array),indices32=file('indices.bin',Uint32Array);
if(positions.length/3!==meta.vertices||indices32.length/3!==meta.triangles)throw Error('decimated arrays do not match meta.json');
if(Math.max(...joints16)>=skin.joints.length)throw Error('joint index out of range');
const joints8=Uint8Array.from(joints16),indices=meta.vertices<65536?Uint16Array.from(indices32):indices32;
const imageBytes=doc.images.map(image=>{const v=doc.bufferViews[image.bufferView];return master.bin.subarray(v.byteOffset||0,(v.byteOffset||0)+v.byteLength)});
const A={ibm:accessor(ibm,'MAT4',5126),position:accessor(positions,'VEC3',5126,minmax(positions,3),34962),normal:accessor(normals,'VEC3',5126,{},34962),uv:accessor(uvs,'VEC2',5126,{},34962),
 joints:accessor(joints8,'VEC4',5121,{},34962),weights:accessor(weights,'VEC4',5126,{},34962),indices:accessor(indices,'SCALAR',indices===indices32?5125:5123,{},34963)};
const imageViews=imageBytes.map(b=>view(b));
const assemble=animations=>{
 const json={asset:{version:'2.0',generator:'WarLike scripts/assets/meshy-animated/build-animated-character.mjs',extras:{warlikeAnimation:info}},scene:0,scenes:doc.scenes,nodes,
  meshes:[{name:doc.meshes[0].name,primitives:[{attributes:{POSITION:A.position,NORMAL:A.normal,TEXCOORD_0:A.uv,JOINTS_0:A.joints,WEIGHTS_0:A.weights},indices:A.indices,material:0}]}],
  skins:[{...skin,inverseBindMatrices:A.ibm}],materials:doc.materials,textures:doc.textures,samplers:doc.samplers,images:doc.images.map((image,i)=>({...image,bufferView:imageViews[i]})),
  accessors,bufferViews:views,buffers:[{byteLength:length}],...(animations.length?{animations}:{})};
 let text=Buffer.from(JSON.stringify(json));text=Buffer.concat([text,Buffer.alloc((4-text.length%4)%4,0x20)]);
 const bin=Buffer.concat([...chunks,Buffer.alloc((4-length%4)%4)]),total=12+8+text.length+8+bin.length,head=Buffer.alloc(12),h1=Buffer.alloc(8),h2=Buffer.alloc(8);
 head.write('glTF',0);head.writeUInt32LE(2,4);head.writeUInt32LE(total,8);h1.writeUInt32LE(text.length,0);h1.writeUInt32LE(0x4e4f534a,4);h2.writeUInt32LE(bin.length,0);h2.writeUInt32LE(0x004e4942,4);
 return Buffer.concat([head,h1,text,h2,bin]);
};
const sha=b=>createHash('sha256').update(b).digest('hex');
const source=readGlb(sourceFile);
const info={schema:'warlike.meshy-animated.v1',master:meta.source||path.basename(masterFile),masterSha256:meta.sourceSha256||sha(master.bytes),clipSource:path.posix.join(...path.relative(root,path.resolve(sourceFile)).split(path.sep)),clipSourceSha256:sha(source.bytes),
 clips:CLIPS,fps:FPS,retarget:'js/core/humanoid-avatar.js retargetHumanoidClip',restPose:'bind pose (T-pose) from the inverse bind matrices',texture:meta.sourceSha256?'master pictures, resized':'master bytes, verbatim',textureSha256:sha(Buffer.concat(imageBytes)),
 mesh:{trianglesBefore:meta.trianglesBefore,triangles:meta.triangles,vertices:meta.vertices,influences:4,weightDroppedMean:+meta.weightDroppedMean.toFixed(5),weightDroppedMax:+meta.weightDroppedMax.toFixed(5),tool:meta.tool||'Blender '+meta.blender+' Decimate (collapse)'},
 sockets:SOCKETS.map(([name])=>name),hierarchy:reparented,groundContact:{grounded:CLIPS.filter(c=>!AIRBORNE.includes(c)),airborne:AIRBORNE,rule:'hips height corrected per key from the skinned mesh'},tool:'scripts/assets/meshy-animated/build-animated-character.mjs'};
// ---- retarget with the engine -----------------------------------------------------------------
const target=await parseGlb(arrayBuffer(assemble([]))),from=await parseGlb(arrayBuffer(source.bytes));
const targetAvatar=createHumanoidAvatar(target.rig),sourceAvatar=createHumanoidAvatar(from.rig),rest=inspectHumanoidRestPose(target.rig,targetAvatar);
if(rest.errors.length||rest.pose!=='t-pose')throw Error('target rest pose is not a clean T-pose: '+JSON.stringify({pose:rest.pose,errors:rest.errors,warnings:rest.warnings}));
// Ground contact: the engine transfers rotations and a scaled hips translation, but the two bodies differ (no toe
// bones here, thicker limbs and gear) and the source clips themselves leave the body a few centimetres above or
// below the ground. Each key of the hips height is corrected from the skinned mesh: in a grounded clip the lowest
// vertex of the body sits exactly on the ground; in a clip with a flight phase it keeps the (scaled, never negative)
// height of the source character's lowest vertex.
const lowest=(geometry,clip,time)=>{let min=Infinity;for(const v of deformGlbParts(geometry,sampleRigPose(geometry.rig,clip,time,{loop:false})))for(let i=1;i<v.length;i+=6)if(v[i]<min)min=v[i];return min*geometry.normalizationScale+geometry.normalizationCenter[1]};
const hipHeight=(geometry,avatar)=>{const pose=sampleRigPose(geometry.rig,null,0),i=geometry.rig.nodes.findIndex(n=>n.name===avatar.bones.hips);return pose.world[i][13]-lowest(geometry,null,0)};
const targetGround=lowest(target,null,0),grounds=s=>({...s,ground:lowest(s.from,null,0),ratio:hipHeight(target,targetAvatar)/hipHeight(s.from,s.avatar)}),main=grounds({from,avatar:sourceAvatar}),heightRatio=main.ratio;
const rifleRig=rifleFile?await parseGlb(arrayBuffer(readGlb(rifleFile).bytes)):null,rifle=rifleRig?grounds({from:rifleRig,avatar:createHumanoidAvatar(rifleRig.rig)}):null;
const jobs=[...CLIPS.filter(name=>!rifle||!RIFLE.some(([,out])=>out===name)).map(name=>({name,out:name,...main})),...(rifle?RIFLE.map(([name,out])=>({name,out,...rifle})):[])];
const engineClip=out=>({name:out.name,duration:out.duration,channels:out.channels.map(c=>{const size=c.path==='rotation'?4:3,values=new Float32Array(c.keys.length*size);c.keys.forEach((k,i)=>values.set(k.value,i*size));
 return {node:target.rig.nodes.findIndex(n=>n.name===c.bone),path:c.path,times:Float32Array.from(c.keys.map(k=>k.time)),values,components:size,interpolation:'LINEAR'}})});
const kept=new Map(),engineClipOf=name=>kept.get(name);
const grounding={};
const animations=[];
for(const {name,out:outName,from,avatar:clipAvatar,ground:sourceGround,ratio:heightRatio} of jobs){
 const clip=from.rig.animations.find(c=>c.name===name);if(!clip)throw Error('clip missing in source: '+name);
 const out=retargetHumanoidClip(from.rig,target.rig,clip,clipAvatar,targetAvatar,{name:outName,fps:FPS,translateHips:true});
 {const hips=out.channels.find(c=>c.path==='translation'),before=engineClip(out);let worst=0;
  hips.keys.forEach((key,i)=>{const wanted=AIRBORNE.includes(name)?Math.max(0,lowest(from,clip,key.time)-sourceGround)*heightRatio:0,correction=(lowest(target,before,key.time)-targetGround)-wanted;key.value=[key.value[0],key.value[1]-correction,key.value[2]];worst=Math.max(worst,Math.abs(correction))});
  grounding[outName]=+worst.toFixed(4)}
 kept.set(outName,engineClip(out));
 const samplers=[],channels=[];let input=-1;
 for(const channel of out.channels){
  const node=nodes.findIndex(n=>n.name===channel.bone);if(node<0)throw Error('unknown bone '+channel.bone);
  const times=Float32Array.from(channel.keys.map(k=>k.time));
  if(input<0)input=accessor(times,'SCALAR',5126,{min:[times[0]],max:[times.at(-1)]});
  else if(times.length!==accessors[input].count)throw Error('uneven key count in '+name);
  const size=channel.path==='rotation'?4:3,values=new Float32Array(times.length*size);let previous=null;
  channel.keys.forEach((k,i)=>{let v=k.value;if(size===4){const l=Math.hypot(...v);v=v.map(x=>x/l);if(previous&&previous.reduce((s,x,j)=>s+x*v[j],0)<0)v=v.map(x=>-x);previous=v}values.set(v,i*size)});
  samplers.push({input,output:accessor(values,size===4?'VEC4':'VEC3',5126),interpolation:'LINEAR'});channels.push({sampler:samplers.length-1,target:{node,path:channel.path}});
 }
 animations.push({name:outName,samplers,channels});
}
if(rifle){
 const pose=sampleRigPose(target.rig,engineClipOf('Aim'),.5),hand=target.rig.nodes.findIndex(n=>n.name===targetAvatar.bones.rightHand),w=pose.world[hand],q=decompose(Float64Array.from(w)).rotation,local=[-q[0],-q[1],-q[2],q[3]];
 const parent=nodes.findIndex(n=>n.name===targetAvatar.bones.rightHand);nodes[parent].children.push(nodes.length);nodes.push({name:'Socket_Weapon',translation:[-.095,-.035,.012],rotation:local,extras:{warlikeSocket:true}});info.sockets=[...info.sockets,'Socket_Weapon'];
 info.clips=animations.map(a=>a.name);info.rifleClipSource=path.posix.join(...path.relative(root,path.resolve(rifleFile)).split(path.sep));info.groundContact.grounded=info.clips.filter(c=>!AIRBORNE.includes(c.replace('_Rifle','')));
}
const glb=assemble(animations);writeFileSync(outFile,glb);
console.log(JSON.stringify({output:outFile,bytes:glb.length,sha256:sha(glb),triangles:meta.triangles,vertices:meta.vertices,clips:animations.map(a=>a.name),avatarBones:Object.values(targetAvatar.bones).filter(Boolean).length,restPose:rest.pose,restWarnings:rest.warnings,scaleError,reparented,heightRatio:+heightRatio.toFixed(4),groundingMaxCorrection:grounding}));
