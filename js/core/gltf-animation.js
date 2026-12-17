import {resolveTransformMask} from './animation-mask.js';
// glTF 2.0 skeletal animation: TRS channels, quaternion slerp and inverse binds.
// Data is read from the asset; no generated poses or substitute characters.
export const identityMatrix=()=>[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];
export function multiplyMatrices(a,b){const out=new Float32Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++)out[c*4+r]=a[r]*b[c*4]+a[4+r]*b[c*4+1]+a[8+r]*b[c*4+2]+a[12+r]*b[c*4+3];return out}
// Inverse transpose preserves lighting under nonuniform and mirrored node scales.
export function normalMatrix3(m){
 const [a,d,g,b,e,h,c,f,i]=[m[0],m[1],m[2],m[4],m[5],m[6],m[8],m[9],m[10]];
 const det=a*(e*i-f*h)-b*(d*i-f*g)+c*(d*h-e*g);
 if(Math.abs(det)<1e-12)return [1,0,0,0,1,0,0,0,1];
 return [e*i-f*h,f*g-d*i,d*h-e*g,c*h-b*i,a*i-c*g,b*g-a*h,b*f-c*e,c*d-a*f,a*e-b*d].map(v=>v/det);
}
export const transformNormal=(m,x,y,z)=>[m[0]*x+m[1]*y+m[2]*z,m[3]*x+m[4]*y+m[5]*z,m[6]*x+m[7]*y+m[8]*z];
export function nodeMatrix(node){
 if(node.matrix)return node.matrix;
 const [x,y,z,w]=node.rotation||[0,0,0,1],s=node.scale||[1,1,1],t=node.translation||[0,0,0];
 return [(1-2*(y*y+z*z))*s[0],2*(x*y+z*w)*s[0],2*(x*z-y*w)*s[0],0,2*(x*y-z*w)*s[1],(1-2*(x*x+z*z))*s[1],2*(y*z+x*w)*s[1],0,2*(x*z+y*w)*s[2],2*(y*z-x*w)*s[2],(1-2*(x*x+y*y))*s[2],0,...t,1];
}
export function slerpQuaternion(a,b,t){
 let dot=a.reduce((n,v,i)=>n+v*b[i],0),sign=dot<0?-1:1;dot=Math.min(1,Math.abs(dot));let first=1-t,second=t;
 if(dot<.9995){const angle=Math.acos(dot),sin=Math.sin(angle);first=Math.sin((1-t)*angle)/sin;second=Math.sin(t*angle)/sin}
 const result=a.map((v,i)=>v*first+b[i]*sign*second),length=Math.hypot(...result)||1;return result.map(v=>v/length);
}
export function sampleChannel(channel,time){
 const {times,values,components:count,interpolation}=channel;let left=0,right=times.length-1;
 if(!times.length)return null;
 while(left+1<right){const mid=(left+right)>>1;if(times[mid]<=time)left=mid;else right=mid}
 if(time<=times[0])left=right=0;else if(time>=times.at(-1))left=right=times.length-1;
 const duration=times[right]-times[left],fraction=duration>0?Math.max(0,Math.min(1,(time-times[left])/duration)):0;
 const value=(key,slot=0)=>Array.from({length:count},(_,i)=>values[(key*(interpolation==='CUBICSPLINE'?3:1)+slot)*count+i]);
 if(interpolation==='STEP')return value(left);
 if(interpolation==='CUBICSPLINE'){
  const a=value(left,1),b=value(right,1),out=value(left,2),into=value(right,0),t=fraction,t2=t*t,t3=t2*t;
  let result=a.map((v,i)=>(2*t3-3*t2+1)*v+(t3-2*t2+t)*duration*out[i]+(-2*t3+3*t2)*b[i]+(t3-t2)*duration*into[i]);
  if(channel.path==='rotation'){const length=Math.hypot(...result)||1;result=result.map(v=>v/length)}return result;
 }
 const a=value(left),b=value(right);return channel.path==='rotation'?slerpQuaternion(a,b,fraction):a.map((v,i)=>v+(b[i]-v)*fraction);
}
export function decomposeNodeMatrix(m){
 const scale=[Math.hypot(m[0],m[1],m[2]),Math.hypot(m[4],m[5],m[6]),Math.hypot(m[8],m[9],m[10])];const det=m[0]*(m[5]*m[10]-m[6]*m[9])-m[4]*(m[1]*m[10]-m[2]*m[9])+m[8]*(m[1]*m[6]-m[2]*m[5]);if(det<0)scale[0]*=-1;const a=m[0]/(scale[0]||1),b=m[4]/(scale[1]||1),c=m[8]/(scale[2]||1),d=m[1]/(scale[0]||1),e=m[5]/(scale[1]||1),f=m[9]/(scale[2]||1),g=m[2]/(scale[0]||1),h=m[6]/(scale[1]||1),i=m[10]/(scale[2]||1);let q;
 const trace=a+e+i;if(trace>0){const s=2*Math.sqrt(trace+1);q=[(h-f)/s,(c-g)/s,(d-b)/s,s/4];}else if(a>e&&a>i){const s=2*Math.sqrt(1+a-e-i);q=[s/4,(b+d)/s,(c+g)/s,(h-f)/s];}else if(e>i){const s=2*Math.sqrt(1+e-a-i);q=[(b+d)/s,s/4,(f+h)/s,(c-g)/s];}else{const s=2*Math.sqrt(1+i-a-e);q=[(c+g)/s,(f+h)/s,s/4,(d-b)/s];}const length=Math.hypot(...q)||1;return {translation:Array.from(m.slice(12,15)),rotation:q.map(v=>v/length),scale};
}
export function readAnimationRig(json,accessor,{allowStatic=false}={}){
 if(!json.skins?.length&&!json.animations?.length&&!allowStatic)return null;
 const nodes=(json.nodes||[]).map(n=>({name:n.name||'',...(n.matrix?decomposeNodeMatrix(n.matrix):{translation:n.translation||[0,0,0],rotation:n.rotation||[0,0,0,1],scale:n.scale||[1,1,1]}),...(n.matrix?{matrix:n.matrix}:{}),children:n.children||[]}));
 const parents=new Int32Array(nodes.length).fill(-1);for(let i=0;i<nodes.length;i++)for(const child of nodes[i].children)parents[child]=i;
 const skins=(json.skins||[]).map(s=>({joints:s.joints,inverseBinds:s.inverseBindMatrices===undefined?s.joints.map(identityMatrix):Array.from({length:s.joints.length},(_,i)=>new Float32Array(accessor(s.inverseBindMatrices).data.slice(i*16,i*16+16)))}));
 const animations=(json.animations||[]).map((a,i)=>{
  const channels=[];let duration=0;
  for(const c of a.channels||[]){if(!['translation','rotation','scale'].includes(c.target?.path)||!nodes[c.target.node])continue;const sampler=a.samplers[c.sampler],input=accessor(sampler.input),output=accessor(sampler.output);if(!input.count)continue;const times=new Float32Array(input.data);duration=Math.max(duration,times.at(-1));channels.push({node:c.target.node,path:c.target.path,times,values:new Float32Array(output.data),components:output.components,interpolation:sampler.interpolation||'LINEAR'})}
  return {name:a.name||'Animation '+(i+1),duration,channels};
 });
 // Modeliser exports named attachment nodes with this explicit extras marker.
 const jointSet=new Set(skins.flatMap(s=>s.joints));
 const sockets=[];
 for(let i=0;i<nodes.length;i++){
  if(json.nodes[i].extras?.warlikeSocket!==true||!jointSet.has(parents[i]))continue;
  sockets.push({name:nodes[i].name,node:i,parent:parents[i]});
 }
 return {nodes,parents,skins,animations,...(sockets.length?{sockets}:{})};
}
// ---- Mirror (Animator state · Mirror) ---------------------------------------------
// The pose is reflected left ↔ right across the character's sagittal plane
// (x = 0 in model space). Done on world-space « rest to pose » transforms, so
// it does not depend on how each bone's local axes were authored: bone i takes
// the mirrored motion of its counterpart (LeftArm ↔ RightArm; a centre bone
// mirrors itself) applied to its own rest pose. It expects a rest pose that is
// itself symmetric, which is how characters are rigged.
const sideWords=[['Left','Right'],['left','right'],['LEFT','RIGHT']];
// « LeftArm » → « RightArm », « thigh_l » → « thigh_r », « L_Hand » → « R_Hand », « Arm.L.001 » → « Arm.R.001 ».
export function mirroredBoneName(name){
 const text=String(name??'');
 for(const pair of sideWords)for(const [from,to] of [pair,[pair[1],pair[0]]]){const at=text.indexOf(from);if(at>=0&&!/[a-z]/.test(text[at+from.length]||'')||at>=0&&from!==from.toLowerCase())return text.slice(0,at)+to+text.slice(at+from.length)}
 // A lone L or R set apart by a separator, at either end or in the middle.
 const letter=text.match(/(^|[._\-\s:])([LlRr])(?=$|[._\-\s\d])/);
 if(letter){const at=letter.index+letter[1].length,swap={L:'R',R:'L',l:'r',r:'l'}[letter[2]];return text.slice(0,at)+swap+text.slice(at+1)}
 // « ArmL » / « ArmR ».
 const tail=text.match(/[a-z]([LR])$/);if(tail)return text.slice(0,-1)+(tail[1]==='L'?'R':'L');
 return null;
}
const mirrorData=new WeakMap(),pairMaps=new WeakMap();
const invertAffine=m=>{
 const a=m[0],b=m[4],c=m[8],d=m[1],e=m[5],f=m[9],g=m[2],h=m[6],i=m[10],det=a*(e*i-f*h)-b*(d*i-f*g)+c*(d*h-e*g);
 if(Math.abs(det)<1e-14)return null;
 const r=[(e*i-f*h)/det,(f*g-d*i)/det,(d*h-e*g)/det,0,(c*h-b*i)/det,(a*i-c*g)/det,(b*g-a*h)/det,0,(b*f-c*e)/det,(c*d-a*f)/det,(a*e-b*d)/det,0,0,0,0,1];
 r[12]=-(r[0]*m[12]+r[4]*m[13]+r[8]*m[14]);r[13]=-(r[1]*m[12]+r[5]*m[13]+r[9]*m[14]);r[14]=-(r[2]*m[12]+r[6]*m[13]+r[10]*m[14]);return r;
};
// Reflection across x = 0 applied on both sides: M·A·M with M = diag(-1, 1, 1).
const reflect=m=>{const out=Array.from(m);for(const k of [1,2,4,8,12])out[k]=-out[k];return out};
const worldOf=(rig,nodes)=>{const world=new Array(nodes.length);const visit=(i,depth=0)=>{if(world[i])return world[i];if(depth>nodes.length)throw Error('Squelette glTF cyclique');const parent=rig.parents[i],local=nodeMatrix(nodes[i]);return world[i]=parent<0?local:multiplyMatrices(visit(parent,depth+1),local)};for(let i=0;i<nodes.length;i++)visit(i);return world};
// Counterpart of every bone: by name, or from explicit pairs of names (humanoid avatar).
export function rigMirrorMap(rig,pairs=null){
 const cache=pairs?pairMaps:mirrorData,key=pairs||rig;let entry=cache.get(key);
 if(entry&&entry.rig===rig&&entry.map)return entry.map;
 const index=new Map();rig.nodes.forEach((node,i)=>{if(!index.has(node.name))index.set(node.name,i)});
 const map=Int32Array.from(rig.nodes,(_,i)=>i);
 for(let i=0;i<rig.nodes.length;i++){const other=index.get(mirroredBoneName(rig.nodes[i].name));if(other!==undefined&&other!==i&&rig.nodes[other].name!==rig.nodes[i].name)map[i]=other}
 for(const [a,b] of pairs||[]){const left=index.get(a),right=index.get(b);if(left!==undefined&&right!==undefined&&left!==right){map[left]=right;map[right]=left}}
 // A pairing must go both ways; anything else mirrors itself.
 for(let i=0;i<map.length;i++)if(map[map[i]]!==i)map[i]=i;
 cache.set(key,{...(pairs?{}:entry),rig,map});return map;
}
function mirrorRest(rig){
 let entry=mirrorData.get(rig);
 if(!entry?.rest){const rest=worldOf(rig,rig.nodes),inverse=rest.map(invertAffine);entry={...entry,rig,rest,inverse};mirrorData.set(rig,entry)}
 return entry;
}
// Local nodes of a pose → local nodes of the mirrored pose (a new array).
export function mirrorRigNodes(rig,nodes,pairs=null){
 const map=rigMirrorMap(rig,pairs),{rest,inverse}=mirrorRest(rig),world=worldOf(rig,nodes),mirrored=new Array(nodes.length);
 for(let i=0;i<nodes.length;i++){const other=map[i];mirrored[i]=inverse[other]?multiplyMatrices(reflect(multiplyMatrices(world[other],inverse[other])),rest[i]):world[i]}
 return nodes.map((node,i)=>{
  const parent=rig.parents[i],parentInverse=parent<0?null:invertAffine(mirrored[parent]);
  if(parent>=0&&!parentInverse)return {...node,translation:node.translation.slice(),rotation:node.rotation.slice(),scale:node.scale.slice()};
  const local=decomposeNodeMatrix(parent<0?mirrored[i]:multiplyMatrices(parentInverse,mirrored[i]));
  // Scale is not a left/right matter: the bone keeps the scale its counterpart had.
  const out={...node,translation:local.translation,rotation:local.rotation,scale:nodes[map[i]].scale.slice()};delete out.matrix;return out;
 });
}
export function sampleRigPose(rig,clip,time,{loop=true,previous=null,blend=1,samples=null,layers=[],mirror=false,mirrorPairs=null}={}){
 const sample=(animation,seconds,repeat=loop,mirrored=false)=>{
  const nodes=poseOf(animation,seconds,repeat);return mirrored?mirrorRigNodes(rig,nodes,mirrorPairs):nodes;
 };
 const poseOf=(animation,seconds,repeat)=>{
  const nodes=rig.nodes.map(n=>({...n,translation:n.translation.slice(),rotation:n.rotation.slice(),scale:n.scale.slice()}));
  if(animation){const t=repeat&&animation.duration>0?((seconds%animation.duration)+animation.duration)%animation.duration:Math.min(Math.max(0,seconds),animation.duration);for(const channel of animation.channels){const value=sampleChannel(channel,t);if(value){nodes[channel.node][channel.path]=value;delete nodes[channel.node].matrix}}}
  return nodes;
 };
 const mix=(a,b,weight,mask=null)=>{for(let i=0;i<a.length;i++){if(mask&&!mask.has(i))continue;for(const key of ['translation','scale'])a[i][key]=a[i][key].map((v,k)=>v+(b[i][key][k]-v)*weight);a[i].rotation=slerpQuaternion(a[i].rotation,b[i].rotation,weight);delete a[i].matrix}return a};
 const weighted=list=>{let nodes=null,total=0;for(const item of list||[]){const weight=Math.max(0,Number(item.weight)||0);if((!item.clip&&!item.rest)||!weight)continue;const pose=sample(item.rest?null:item.clip,item.time||0,item.loop!==false,item.mirror===true);nodes=nodes?mix(nodes,pose,weight/(total+weight)):pose;total+=weight}return nodes||sample(null,0)};
 let nodes=samples?.length?weighted(samples):sample(clip,time,loop,mirror===true);
 if(previous&&blend<1){const old=previous.samples?weighted(previous.samples):sample(previous.clip,previous.time,loop,previous.mirror===true);nodes=mix(old,nodes,Math.max(0,Math.min(1,blend)))}
 // Additive layers apply the clip's displacement from the bind pose; override
 // layers affect only authored channels, preserving locomotion on other bones.
 const qmul=(a,b)=>[a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]];
 for(const layer of layers.slice(0,4)){
  if((!layer.clip&&!layer.samples?.length)||layer.enabled===false)continue;
  const roots=new Set((layer.bones||[]).map(name=>rig.nodes.findIndex(n=>n.name===name)).filter(i=>i>=0)),mask=layer.bones?.length?new Set(roots):null;
  if(mask)for(let i=0;i<rig.nodes.length;i++){let parent=rig.parents[i];for(let k=0;parent>=0&&k<rig.nodes.length;k++,parent=rig.parents[parent])if(roots.has(parent)){mask.add(i);break}}
  const live=layer.samples?.length;let target=live?weighted(layer.samples):sample(layer.clip,layer.time||0,layer.loop!==false);
  if(live&&layer.previous?.samples?.length&&layer.blend<1)target=mix(weighted(layer.previous.samples),target,Math.max(0,Math.min(1,layer.blend)));
  const layerWeight=Math.max(0,Math.min(1,Number(layer.weight)||0)),weights=layer.transformMask?resolveTransformMask(layer.transformMask,rig):null,reference=layer.referenceClip?sample(layer.referenceClip,layer.referenceTime||0,false):rig.nodes,seen=new Set();
  if(!layerWeight)continue;
  const liveSamples=live?[...layer.samples,...(layer.blend<1?layer.previous?.samples||[]:[])]:[];
  // Use only channels authored by the active motions, including mirrored counterparts.
  const channels=live?liveSamples.flatMap(item=>{const authored=item.clip?.channels||[];if(!item.mirror)return authored;const map=rigMirrorMap(rig,mirrorPairs);return authored.map(c=>({...c,node:map[c.node]}));}):layer.clip.channels;
  for(const channel of channels){
   const i=channel.node,key=channel.path,id=i+':'+key;if(seen.has(id)||mask&&!mask.has(i))continue;seen.add(id);
   const weight=layerWeight*(weights?.[i]??1);if(!weight)continue;const a=nodes[i],b=target[i],rest=reference[i];
   if(layer.mode==='additive'){
    if(key==='rotation'){const q=rest.rotation,delta=qmul([-q[0],-q[1],-q[2],q[3]],b.rotation);a.rotation=qmul(a.rotation,slerpQuaternion([0,0,0,1],delta,weight));}
    else if(key==='scale')a.scale=a.scale.map((v,k)=>v*(1+(b.scale[k]/(rest.scale[k]||1)-1)*weight));
    else a.translation=a.translation.map((v,k)=>v+(b.translation[k]-rest.translation[k])*weight);
   }else if(key==='rotation')a.rotation=slerpQuaternion(a.rotation,b.rotation,weight);
   else a[key]=a[key].map((v,k)=>v+(b[key][k]-v)*weight);
   delete a.matrix;
  }
 }
 const world=new Array(nodes.length),visiting=new Set();
 const visit=i=>{if(world[i])return world[i];if(visiting.has(i))throw Error('Squelette glTF cyclique');visiting.add(i);const local=nodeMatrix(nodes[i]),parent=rig.parents[i];world[i]=parent<0?local:multiplyMatrices(visit(parent),local);visiting.delete(i);return world[i]};
 for(let i=0;i<nodes.length;i++)visit(i);
 return {nodes,world,joints:rig.skins.map(s=>s.joints.map((joint,i)=>multiplyMatrices(world[joint],s.inverseBinds[i])))};
}
const vertexScratch=new WeakMap();
export function deformGlbParts(geometry,pose,{buffers=[]}={}){
 const center=geometry.normalizationCenter,scale=geometry.normalizationScale;
 // A pose is immutable during this synchronous deformation. Share inverse-transpose
 // matrices across material primitives, but never across separate pose evaluations.
 const skinNormals=new Map(),nodeNormals=new Map();
 const normalsForNode=index=>{let normal=nodeNormals.get(index);if(!normal){normal=normalMatrix3(pose.world[index]);nodeNormals.set(index,normal)}return normal};
 const normalsForSkin=(index,matrices)=>{let normals=skinNormals.get(index);if(!normals){normals=matrices.map(normalMatrix3);skinNormals.set(index,normals)}return normals};
 return geometry.parts.map((part,partIndex)=>{
  const source=part.motion;if(!source)return part.vertices;
  const out=buffers[partIndex]||new Float32Array(part.vertices.length);buffers[partIndex]=out;let unique=vertexScratch.get(source);if(!unique){unique=new Float32Array(source.positions.length*2);vertexScratch.set(source,unique)}const matrices=source.skinIndex===undefined?null:pose.joints[source.skinIndex];const normals=matrices?normalsForSkin(source.skinIndex,matrices):null;
  // Hot loop (every animated character, every frame): no closure, no temporary
  // array. The arithmetic and its order are those of the reference formula, so
  // the result is bit-identical.
  const positions=source.positions,sourceNormals=source.normals,influences=source.influences,joints=source.joints,weights=source.weights,skinned=!!(matrices&&joints&&weights);
  let rootMatrix=null,rootNormal=null;
  for(const index of source.vertexIds){
   const p=index*3,x=positions[p],y=positions[p+1],z=positions[p+2],nx=sourceNormals?.[p]??0,ny=sourceNormals?.[p+1]??1,nz=sourceNormals?.[p+2]??0;
   let px=0,py=0,pz=0,ax=0,ay=0,az=0,total=0;
   if(skinned){
    for(let j=0,offset=index*influences;j<influences;j++,offset++){
     const weight=weights[offset],joint=joints[offset],m=matrices[joint];
     if(weight>0&&m){
      const n=normals[joint];
      px+=(m[0]*x+m[4]*y+m[8]*z+m[12])*weight;py+=(m[1]*x+m[5]*y+m[9]*z+m[13])*weight;pz+=(m[2]*x+m[6]*y+m[10]*z+m[14])*weight;
      ax+=(n[0]*nx+n[1]*ny+n[2]*nz)*weight;ay+=(n[3]*nx+n[4]*ny+n[5]*nz)*weight;az+=(n[6]*nx+n[7]*ny+n[8]*nz)*weight;total+=weight;
     }
    }
   }
   if(total<1e-8){
    rootMatrix??=pose.world[source.nodeIndex];rootNormal??=normalsForNode(source.nodeIndex);const m=rootMatrix,n=rootNormal;
    px+=(m[0]*x+m[4]*y+m[8]*z+m[12])*1;py+=(m[1]*x+m[5]*y+m[9]*z+m[13])*1;pz+=(m[2]*x+m[6]*y+m[10]*z+m[14])*1;
    ax+=(n[0]*nx+n[1]*ny+n[2]*nz)*1;ay+=(n[3]*nx+n[4]*ny+n[5]*nz)*1;az+=(n[6]*nx+n[7]*ny+n[8]*nz)*1;total+=1;
   }
   const length=Math.hypot(ax,ay,az)||1,offset=index*6;unique[offset]=(px/total-center[0])/scale;unique[offset+1]=(py/total-center[1])/scale;unique[offset+2]=(pz/total-center[2])/scale;unique[offset+3]=ax/length;unique[offset+4]=ay/length;unique[offset+5]=az/length;
  }
  const indices=source.indices;
  for(let v=0,o=0;v<indices.length;v++,o+=6){const start=indices[v]*6;out[o]=unique[start];out[o+1]=unique[start+1];out[o+2]=unique[start+2];out[o+3]=unique[start+3];out[o+4]=unique[start+4];out[o+5]=unique[start+5]}
  return out;
 });
}
const clipPatterns={idle:[/^idle_loop$/i,/^idle$/i,/idle/i],walk:[/^walk_loop$/i,/^walk$/i,/walking/i,/walk/i,/flying/i],run:[/^sprint_loop$/i,/sprint/i,/run/i,/jog/i,/walk/i,/fast_flying/i,/flying/i],jump:[/^jump_start$/i,/^jump$/i,/jump/i],fall:[/fall/i,/jump_loop/i],attack:[/sword_attack/i,/attack/i,/punch/i,/shoot/i,/bite/i,/headbutt/i],death:[/death/i,/die/i],fly:[/fly/i,/flying/i,/jump_loop/i],hurt:[/hit_chest/i,/hurt/i,/hit/i],drive:[/driving/i,/drive/i]};
export function resolveAnimationClip(animations,state='idle',mapping={}){
 if(mapping[state]){const selected=animations.find(a=>a.name===mapping[state]);if(selected)return selected}
 const exact=animations.find(a=>a.name===state);if(exact)return exact;
 for(const pattern of clipPatterns[state]||[]){const found=animations.find(a=>pattern.test(a.name));if(found)return found}
 return state==='idle'?null:resolveAnimationClip(animations,'idle',mapping);
}

// Short gameplay signals still finish their attack/hit animation before idling.
export function animationClipForState(animations,state,mapping={},track=null,{automatic=true}={}){
 const desired=resolveAnimationClip(animations,state,mapping);
 if(automatic&&track?.oneShot&&track.time<track.clip.duration&&!['death','dead','jump','fall'].includes(state))return track.clip;
 return desired;
}
