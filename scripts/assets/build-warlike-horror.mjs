#!/usr/bin/env node
// Builds WarLike Originals · Horreur (lot HOR.01): skinned, animated GLB files from scripts/assets/warlike-characters/horror.mjs,
// with the builder, the skeleton and the GLB writer of the characters, plus four clips of their own.
// Writes assets/free/warlike/horror/<id>.glb, metadata.json (warlike.master-models.v1) and js/assets/warlike-horror.pending.js.
// The catalogue module is written as warlike-horror.pending.js: the suffix keeps it out of the convention-based collection index until the integration renames it.
// Usage: node scripts/assets/build-warlike-horror.mjs [--check]
import {mkdirSync,writeFileSync,readFileSync,existsSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {buildCharacter} from './warlike-characters/builder.mjs';
import {HORROR} from './warlike-characters/horror.mjs';
import {sampleClips,CLIP_NAMES,pose,track,BASE_POSE} from './warlike-characters/animations.mjs';
import {behaviour,BEHAVIOUR_CLIPS,BEHAVIOUR_EVENTS} from './warlike-characters/horror-behaviours.mjs';
import {writeCharacterGlb} from './warlike-characters/gltf.mjs';
import {withFace,faceClips,FACE_CLIP_NAMES} from './warlike-characters/face.mjs';
const root=join(dirname(fileURLToPath(import.meta.url)),'..','..'),DIR='assets/free/warlike/horror',out=join(root,DIR),check=process.argv.includes('--check');
export const TRIANGLE_BUDGET=9000;
// Feed: only for the creatures that eat (the contaminated and the ghoul).
const base=BASE_POSE,cyc=(p,s=0)=>Math.sin((p+s)*Math.PI*2);
const FEED={name:'Feed',duration:2.4,loop:true,frames:24,at:p=>({...base,dy:-.36,leg:80,knee:122,foot:-42,lean:34,nod:18+10*cyc(p,.1),armDown:30,swing:60,elbow:60+16*cyc(p),grip:50,twist:5*cyc(p,.3),look:4*cyc(p)})};
const feeds=spec=>spec.id.startsWith('zombie-')||spec.id==='ghoul',ownClips=spec=>[...behaviour(spec.id).clips,...(feeds(spec)?[FEED]:[])];
export const HORROR_CLIPS=[...BEHAVIOUR_CLIPS,'Feed'];
const sample=c=>{const n=c.frames,times=[],tracks={},hips=[];for(let i=0;i<=n;i++){const p=i/n;times.push(+(p*c.duration).toFixed(5));const {rotations,offset}=pose(c.at(c.loop?p%1:p));for(const [b,q] of Object.entries(rotations))(tracks[b]??=[]).push(q);hips.push(offset)}return {name:c.name,duration:c.duration,loop:c.loop,times,tracks,hips}};
// The voice of each creature: catalogue ids of the sounds of assets/free/warlike/horror/audio (see build-warlike-horror-sounds.py).
const S=n=>'warlike-horror-sound-'+n;
export const VOICES={walker:{idle:[S('groan-low-1'),S('groan-low-2')],alert:[S('snarl-1')],attack:[S('snarl-2'),S('bite')],hurt:[S('grunt-hit')],death:[S('death-rattle')],step:[S('step-drag-1'),S('step-drag-2')]},
 nurse:{idle:[S('groan-high-1'),S('wheeze')],alert:[S('shriek-short')],attack:[S('shriek-short'),S('bite')],hurt:[S('grunt-hit')],death:[S('death-rattle')],step:[S('step-drag-1'),S('step-drag-2')]},
 ghoul:{idle:[S('growl-deep'),S('wheeze')],alert:[S('screech')],attack:[S('screech'),S('claw-swipe')],hurt:[S('grunt-hit')],death:[S('death-rattle')],step:[S('step-bare-1'),S('step-bare-2')]},
 cultist:{idle:[S('chant-drone'),S('whisper')],alert:[S('whisper')],attack:[S('blade-swing')],hurt:[S('grunt-hit')],death:[S('death-rattle')],step:[S('step-bare-1'),S('step-bare-2')]},
 butcher:{idle:[S('breath-heavy'),S('growl-deep')],alert:[S('growl-deep')],attack:[S('blade-swing'),S('cleaver-chop')],hurt:[S('grunt-hit')],death:[S('death-rattle')],step:[S('step-heavy-1'),S('step-heavy-2')]},
 scarecrow:{idle:[S('straw-rustle'),S('creak-wood')],alert:[S('creak-wood')],attack:[S('claw-swipe')],hurt:[S('straw-rustle')],death:[S('creak-wood')],step:[S('straw-rustle')]},
 burned:{idle:[S('ember-crackle'),S('wheeze')],alert:[S('screech')],attack:[S('claw-swipe'),S('ember-crackle')],hurt:[S('grunt-hit')],death:[S('death-rattle')],step:[S('step-bare-1'),S('step-bare-2')]}};
const voiceOf=role=>VOICES[role]||VOICES.walker;
export function buildAll(){const clipsFor=spec=>{const body=[...sampleClips(spec.grip||null),...ownClips(spec).map(sample)];return spec.face!==false?[...withFace(body),...faceClips()]:body};
 return HORROR.map(spec=>{const face=spec.face!==false,clips=clipsFor(spec),names=[...CLIP_NAMES,...ownClips(spec).map(c=>c.name),...(face?FACE_CLIP_NAMES:[])],{sk,mesh}=buildCharacter(spec),garments=[...new Set([...mesh.groups.values()].filter(g=>g.indices.length).map(g=>g.garment))];
  const extras={warlikeCharacter:{schema:'warlike.character.v1',id:spec.id,name:spec.name,base:spec.base,theme:spec.theme,height:sk.height,rig:'humanoid',boneNaming:'mixamo',restPose:'t-pose',facing:'+Z',units:'metres',bones:sk.bones.length,sockets:sk.sockets.map(s=>s.name),
   garments,materials:[...mesh.materials.keys()],clips:names,...(face?{face:{bones:sk.bones.filter(b=>b.name.startsWith('Face_')).map(b=>b.name),expressions:FACE_CLIP_NAMES,layer:'override'}}:{}),fictional:true,recipe:'scripts/assets/warlike-characters/horror.mjs',license:'CC0-1.0',author:'WarLike Originals'}};
  const first=writeCharacterGlb({name:spec.id,mesh,sk,clips,extras});extras.warlikeCharacter.triangles=first.triangles;const again=writeCharacterGlb({name:spec.id,mesh,sk,clips,extras});
  if(again.triangles>TRIANGLE_BUDGET)throw Error(spec.id+' dépasse son budget : '+again.triangles);return {spec,sk,glb:again.glb,triangles:again.triangles,json:again.json,clips,primitives:again.json.meshes.reduce((n,m)=>n+m.primitives.length,0)}})}
const r=(v,d=4)=>+v.toFixed(d),hex=c=>'#'+c.slice(0,3).map(v=>Math.round(255*(v<=.0031308?12.92*v:1.055*v**(1/2.4)-.055)).toString(16).padStart(2,'0')).join('');
const rot=(q,v)=>{const [x,y,z,w]=q,ix=w*v[0]+y*v[2]-z*v[1],iy=w*v[1]+z*v[0]-x*v[2],iz=w*v[2]+x*v[1]-y*v[0],iw=-x*v[0]-y*v[1]-z*v[2];return [ix*w-iw*x-iy*z+iz*y,iy*w-iw*y-iz*x+ix*z,iz*w-iw*z-ix*y+iy*x]};
const qmul=(a,b)=>[a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]];
const kindOf=n=>n.name.startsWith('Socket_')?'socket':n.name.startsWith('Face_')?'face-bone':n.name.startsWith('mixamorig:')?'bone':n.mesh!==undefined?'mesh':'root';
const LOOP={...Object.fromEntries(sampleClips(null).map(c=>[c.name,!!c.loop])),Stance:true,Prowl:true,Alert:false,Strike:false,Recoil:false,Fall:false,Feed:true,Face_Talk:true};
function measure(json){const min=[1e9,1e9,1e9],max=[-1e9,-1e9,-1e9];for(const m of json.meshes)for(const p of m.primitives){const a=json.accessors[p.attributes.POSITION];for(let i=0;i<3;i++){min[i]=Math.min(min[i],a.min[i]);max[i]=Math.max(max[i],a.max[i])}}return {min,max,size:max.map((v,i)=>v-min[i])}}
const idOf=spec=>'warlike-horror-'+spec.id,url=spec=>'./'+DIR+'/'+spec.id+'.glb',collider=(spec,info)=>({shape:'capsule',radius:spec.base==='female'?.26:.3,height:r(info.height,3),centerY:r(info.height/2,3)});
function entry({spec,glb,triangles,json,primitives}){const {size}=measure(json),longest=Math.max(...size),info=json.asset.extras.warlikeCharacter,atlasFile=join(out,'previews/atlas.json'),atlas=existsSync(atlasFile)?JSON.parse(readFileSync(atlasFile,'utf8')).items||{}:{},preview=Object.hasOwn(atlas,spec.id+'.webp')||existsSync(join(out,'previews',spec.id+'.webp'));
 return {id:idOf(spec),name:spec.name,category:'Characters',genres:['horror','survival','action'],tags:['personnage','horreur','créature',spec.role],shape:'glb',url:url(spec),bytes:glb.length,sha256:createHash('sha256').update(glb).digest('hex'),license:'CC0-1.0',author:'WarLike Originals',collection:'WarLike Originals',pack:'warlike-horror',packName:'WarLike Originals · Horreur',theme:'horror',
  sourceUrl:'https://github.com/Motherlode94/WarLike-Engine/tree/main/scripts/assets/warlike-characters',normalizedSize:size.map(v=>+(v/longest).toFixed(4)),placeSize:size.map(v=>Math.round(v*64)),triangles,...(preview?{thumbnailUrl:'./'+DIR+'/previews/'+spec.id+'.webp'}:{}),
  animationClips:info.clips,textureFiles:[],...(info.face?{faceExpressions:info.face.expressions}:{}),taxonomy:{games:['survival-horror'],universe:'horror',family:'horror-creatures',lot:'HOR.01',role:spec.role,lod:0},collider:collider(spec,info),voice:voiceOf(spec.role),behaviour:{temperament:behaviour(spec.id).temperament,events:BEHAVIOUR_EVENTS},
  rig:{humanoid:true,boneNaming:'mixamo',restPose:'t-pose',bones:info.bones,sockets:info.sockets,garments:info.garments,materials:info.materials,base:info.base,height:info.height,primitives}}}
function describe(b){const {spec,glb,triangles,json}=b,nodes=json.nodes,parent=new Array(nodes.length).fill(-1);nodes.forEach((n,i)=>(n.children||[]).forEach(c=>parent[c]=i));const world=new Array(nodes.length),at=i=>{if(world[i])return world[i];const n=nodes[i],t=n.translation||[0,0,0],q=n.rotation||[0,0,0,1];if(parent[i]<0)return world[i]={p:t,q};const P=at(parent[i]),o=rot(P.q,t);return world[i]={p:[P.p[0]+o[0],P.p[1]+o[1],P.p[2]+o[2]],q:qmul(P.q,q)}};nodes.forEach((_,i)=>at(i));
 const {min,max}=measure(json),info=json.asset.extras.warlikeCharacter,list=nodes.map((n,i)=>({name:n.name,parent:parent[i]<0||kindOf(nodes[parent[i]])==='root'?null:nodes[parent[i]].name,pivot:world[i].p.map(v=>r(v)),kind:kindOf(n)})).filter(n=>n.kind!=='root');
 return {id:idOf(spec),name:spec.name,category:'Characters',role:spec.role,base:spec.base,silhouette:spec.silhouette,glb:{url:url(spec),bytes:glb.length,sha256:createHash('sha256').update(glb).digest('hex'),triangles},size:{width:r(max[0]-min[0],3),height:r(max[1]-min[1],3),length:r(max[2]-min[2],3)},bounds:{min:min.map(v=>r(v,3)),max:max.map(v=>r(v,3))},bodyHeight:info.height,nodes:list,
  sockets:list.filter(n=>n.kind==='socket').map(n=>{const i=nodes.findIndex(x=>x.name===n.name);return {name:n.name,parent:n.parent,position:n.pivot,rotation:world[i].q.map(v=>r(v)),local:(nodes[i].translation||[0,0,0]).map(v=>r(v))}}),
  clips:json.animations.map(a=>({name:a.name,duration:r(Math.max(...a.samplers.map(s=>json.accessors[s.input].max[0])),5),loop:!!LOOP[a.name],layer:a.name.startsWith('Face_')?'face':'body',nodes:new Set(a.channels.map(c=>c.target.node)).size})),
  materials:json.materials.map(x=>({name:x.name,color:hex(x.pbrMetallicRoughness.baseColorFactor)})),collider:collider(spec,info),voice:voiceOf(spec.role),behaviour:{temperament:behaviour(spec.id).temperament,events:BEHAVIOUR_EVENTS},pack:'warlike-horror',packName:'WarLike Originals · Horreur',author:'WarLike Originals',license:'CC0-1.0',genres:['horror','survival','action'],tags:['personnage','horreur','créature',spec.role],taxonomy:{games:['survival-horror'],universe:'horror',family:'horror-creatures',lot:'HOR.01',role:spec.role,lod:0}}}
if(process.argv[1]===fileURLToPath(import.meta.url)){mkdirSync(out,{recursive:true});const stale=[],built=buildAll(),put=(file,data,label)=>{const same=existsSync(file)&&Buffer.compare(readFileSync(file),Buffer.from(data))===0;if(check){if(!same)stale.push(label)}else if(!same)writeFileSync(file,data)};
 for(const b of built){put(join(out,b.spec.id+'.glb'),b.glb,b.spec.id);console.log(b.spec.id.padEnd(16),String(b.triangles).padStart(6),'triangles',String(b.primitives).padStart(3),'primitives',b.json.animations.length,'clips',(b.glb.length/1024).toFixed(0)+' Ko')}
 const audioFile=join(out,'audio.json'),audio=existsSync(audioFile)?JSON.parse(readFileSync(audioFile,'utf8')):[];
 const meta={schema:'warlike.master-models.v1',collection:'WarLike Originals',family:'horror-creatures',lot:'HOR.01',units:'metres',facing:'+Z',up:'+Y',origin:'on the ground, between the feet',restPose:'t-pose',rig:'humanoid, Mixamo bone names (mixamorig:*), one skin for every mesh: the rig of the characters collection',
  bodyMotion:'in place: no clip moves the root; Hips moves inside a clip (crouch, lunge, death) and comes back for looping clips',pivots:'pivot = world position of the node in the rest pose (T-pose)',states:'one state: the wounds are part of the model',
  ownClips:HORROR_CLIPS,behaviour:'each model has its own Stance, Prowl, Alert, Strike, Recoil and Fall under the same names: behaviour.events maps a game event to its clip; the asset triggers nothing',audio:{registry:'./'+DIR+'/audio.json',sounds:audio.length,note:'voice lists the sound ids for each event; the assets play nothing by themselves: the game decides when'},counts:{models:built.length},models:built.map(describe)};
 put(join(out,'metadata.json'),JSON.stringify(meta,null,1)+'\n','metadata.json');
 const js='// Generated by scripts/assets/build-warlike-horror.mjs: do not edit by hand.\n// WarLike Originals · Horreur (HOR.01): skinned humanoids on the rig of the characters. voice = sound ids per event (warlikeHorrorSounds).\n// Not wired into the shared registries: the integration decides where this module is listed.\n'+
  'export const warlikeHorrorModels3d=[\n'+built.map(b=>JSON.stringify(entry(b))).join(',\n')+'\n];\nexport const warlikeHorrorSounds='+JSON.stringify(audio)+';\n';
 put(join(root,'js/assets/warlike-horror.pending.js'),js,'js/assets/warlike-horror.pending.js');if(stale.length){console.error('À régénérer : '+stale.join(', '));process.exit(1)}}
