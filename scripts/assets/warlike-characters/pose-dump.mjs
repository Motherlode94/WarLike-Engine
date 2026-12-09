// Usage: node pose-dump.mjs <id> <clip|rest> <phase 0..1> <out prefix> [collection folder]
// Poses a character with the engine's own GLB reader and skinning (parseGlb, sampleRigPose, deformGlbParts).
import {readFileSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';import {dirname,join} from 'node:path';
const ROOT=join(dirname(fileURLToPath(import.meta.url)),'..','..','..'),E=ROOT+'/js';
const {parseGlb}=await import(E+'/assets/real-models-3d.js');
const {sampleRigPose,deformGlbParts}=await import(E+'/core/gltf-animation.js');
const [,,id,clipName,timeArg,out,dir='assets/free/warlike/characters']=process.argv;
const buf=readFileSync(join(dir.startsWith('/')?dir:join(ROOT,dir),id+'.glb'));
const g=await parseGlb(buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.byteLength));
const clip=clipName==='rest'||!g.rig?null:g.rig.animations.find(a=>a.name===clipName);
if(clipName!=='rest'&&!clip)throw Error('clip '+clipName);
// A static prop (no rig) is dumped as it is.
const parts=g.rig?deformGlbParts(g,sampleRigPose(g.rig,clip,clip?Number(timeArg)*clip.duration:0,{loop:false})):g.parts.map(p=>p.vertices);
const index=[];const chunks=[];
parts.forEach((v,i)=>{index.push({name:g.parts[i].materialName,color:g.parts[i].color,count:v.length/6});chunks.push(Buffer.from(new Float32Array(v).buffer))});
writeFileSync(out+'.bin',Buffer.concat(chunks));writeFileSync(out+'.json',JSON.stringify({index,scale:g.normalizationScale,center:g.normalizationCenter}));
