// Usage: node dump.mjs <glb file> <clip|rest> <phase 0..1> <out prefix>
// Poses a creature with the engine's own GLB reader and skinning (parseGlb, sampleRigPose, deformGlbParts)
// and writes what a renderer needs: positions, normals, UVs, colour, emission, transparency and textures.
import {readFileSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';import {dirname,join} from 'node:path';
const E=join(dirname(fileURLToPath(import.meta.url)),'..','..','..','js');
const {parseGlb}=await import(E+'/assets/real-models-3d.js');
const {sampleRigPose,deformGlbParts}=await import(E+'/core/gltf-animation.js');
const [,,file,clipName,phase,out]=process.argv,buf=readFileSync(file);
const g=await parseGlb(buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.byteLength));
// A static prop (no rig) is written as it is.
const clip=clipName==='rest'||!g.rig?null:g.rig.animations.find(a=>a.name===clipName);if(g.rig&&clipName!=='rest'&&!clip)throw Error('clip '+clipName);
const parts=g.rig?deformGlbParts(g,sampleRigPose(g.rig,clip,clip?Number(phase)*clip.duration:0,{loop:false})):g.parts.map(p=>p.vertices),index=[],chunks=[],textures=[];
parts.forEach((v,i)=>{const p=g.parts[i],n=v.length/6,uv=p.texcoords&&p.texcoords.length===n*2?p.texcoords:new Float32Array(n*2),col=new Float32Array(n*3).fill(1);let tex=-1;
 if(p.vertexColors?.length===n*4)for(let k=0;k<n;k++)col.set(p.vertexColors.subarray(k*4,k*4+3),k*3);
 if(p.texture?.bytes&&p.texcoords?.length===n*2){tex=textures.findIndex(t=>t===p.texture);if(tex<0){tex=textures.length;textures.push(p.texture);writeFileSync(out+'.tex'+tex+'.png',Buffer.from(p.texture.bytes))}}
 index.push({name:p.materialName,count:n,color:[...p.color],emissive:[...(p.emissive||[0,0,0])],alphaMode:p.alphaMode||'OPAQUE',texture:tex,repeatV:p.texture?.wrapT===10497});chunks.push(Buffer.from(new Float32Array(v).buffer),Buffer.from(new Float32Array(uv).buffer),Buffer.from(col.buffer))});
writeFileSync(out+'.bin',Buffer.concat(chunks));writeFileSync(out+'.json',JSON.stringify({index,scale:g.normalizationScale,center:g.normalizationCenter,clips:(g.rig?.animations||[]).map(a=>a.name)}));
