#!/usr/bin/env node
// Writes assets/free/warlike/military/metadata.json (schema warlike.master-models.v1) for the soldiers of
// WarLike Originals · Forces armées: nodes, pivots, sockets, clips, durations, sizes and hashes, read from the GLB
// files that build-warlike-military.mjs produces. It changes no GLB and no catalogue.
// Usage: node scripts/assets/build-warlike-military-metadata.mjs [--check]
import {writeFileSync,readFileSync,existsSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {buildAll} from './build-warlike-military.mjs';
import {sampleMilitaryClips,WEAPON_CLIPS} from './warlike-characters/military-clips.mjs';
const root=join(dirname(fileURLToPath(import.meta.url)),'..','..'),DIR='assets/free/warlike/military',check=process.argv.includes('--check');
const r=(v,d=4)=>+v.toFixed(d),hex=c=>'#'+c.slice(0,3).map(v=>Math.round(255*(v<=.0031308?12.92*v:1.055*v**(1/2.4)-.055)).toString(16).padStart(2,'0')).join('');
const rot=(q,v)=>{const [x,y,z,w]=q,ix=w*v[0]+y*v[2]-z*v[1],iy=w*v[1]+z*v[0]-x*v[2],iz=w*v[2]+x*v[1]-y*v[0],iw=-x*v[0]-y*v[1]-z*v[2];
 return [ix*w-iw*x-iy*z+iz*y,iy*w-iw*y-iz*x+ix*z,iz*w-iw*z-ix*y+iy*x]};
const qmul=(a,b)=>[a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]];
const LOOP={...Object.fromEntries(sampleMilitaryClips({armed:true}).map(c=>[c.name,!!c.loop])),Face_Talk:true};
const kindOf=n=>n.name.startsWith('Socket_')?'socket':n.name.startsWith('Face_')?'face-bone':n.name.startsWith('Prop_')?'prop-bone':n.name.startsWith('mixamorig:')?'bone':n.mesh!==undefined?'mesh':'root';
export function describe({spec,glb,triangles,json},sizes={}){
 const nodes=json.nodes,parent=new Array(nodes.length).fill(-1);nodes.forEach((n,i)=>(n.children||[]).forEach(c=>parent[c]=i));
 // World rest transform of every node (the T-pose): translation and rotation only, the rig has no scale.
 const world=new Array(nodes.length),at=i=>{if(world[i])return world[i];const n=nodes[i],t=n.translation||[0,0,0],q=n.rotation||[0,0,0,1];
  if(parent[i]<0)return world[i]={p:t,q};const P=at(parent[i]),o=rot(P.q,t);return world[i]={p:[P.p[0]+o[0],P.p[1]+o[1],P.p[2]+o[2]],q:qmul(P.q,q)}};
 nodes.forEach((_,i)=>at(i));
 const min=[1e9,1e9,1e9],max=[-1e9,-1e9,-1e9];for(const m of json.meshes)for(const p of m.primitives){const a=json.accessors[p.attributes.POSITION];for(let i=0;i<3;i++){min[i]=Math.min(min[i],a.min[i]);max[i]=Math.max(max[i],a.max[i])}}
 const info=json.asset.extras.warlikeCharacter,m=spec.military,url='./'+DIR+'/'+spec.id+'.glb';
 const list=nodes.map((n,i)=>({name:n.name,parent:parent[i]<0||kindOf(nodes[parent[i]])==='root'?null:nodes[parent[i]].name,pivot:world[i].p.map(v=>r(v)),kind:kindOf(n)})).filter(n=>n.kind!=='root');
 const sprites={};for(const [view,dimension] of [['side','2d'],['iso','2.5d']]){const s=sizes[spec.id]?.[view];if(s)sprites[view]={url:'./'+DIR+'/'+view+'/'+spec.id+'.png',width:s[0],height:s[1],perspective:view,dimension,pose:'Idle'}}
 return {id:'warlike-military-'+spec.id,name:spec.name,category:'Characters',role:m.role,faction:m.army,variant:m.environment,base:spec.base,
  glb:{url,bytes:glb.length,sha256:createHash('sha256').update(glb).digest('hex'),triangles},
  size:{width:r(max[0]-min[0],3),height:r(max[1]-min[1],3),length:r(max[2]-min[2],3)},bounds:{min:min.map(v=>r(v,3)),max:max.map(v=>r(v,3))},bodyHeight:info.height,
  nodes:list,
  sockets:list.filter(n=>n.kind==='socket').map(n=>{const i=nodes.findIndex(x=>x.name===n.name);return {name:n.name,parent:n.parent,position:n.pivot,rotation:world[i].q.map(v=>r(v)),local:(nodes[i].translation||[0,0,0]).map(v=>r(v))}}),
  clips:json.animations.map(a=>{const targets=[...new Set(a.channels.map(c=>nodes[c.target.node].name))];return {name:a.name,duration:r(Math.max(...a.samplers.map(s=>json.accessors[s.input].max[0])),5),loop:!!LOOP[a.name],layer:a.name.startsWith('Face_')?'face':'body',nodes:targets.length}}),
  materials:json.materials.map(x=>({name:x.name,color:hex(x.pbrMetallicRoughness.baseColorFactor)})),
  ...(info.weapon?{weapon:{held:true,prop:info.weapon.prop,bone:info.weapon.bone,mesh:info.weapon.mesh,socket:info.weapon.socket,slingSocket:info.weapon.slingSocket}}:{weapon:{held:false}}),
  collider:{shape:'capsule',radius:spec.base==='female'?.26:.29,height:r(info.height,3),centerY:r(info.height/2,3)},
  pack:'warlike-military-'+m.army,packName:'WarLike Originals · '+m.armyName,author:'WarLike Originals',license:'CC0-1.0',
  taxonomy:{games:['iron-defiance','broken-front'],universe:'modern-military',family:'infantry',faction:m.army,role:m.role,variant:m.environment,lod:0},sprites};
}
export function buildMetadata(){
 const built=buildAll(),sizesFile=join(root,DIR,'sprites.json'),sizes=existsSync(sizesFile)?JSON.parse(readFileSync(sizesFile,'utf8')):{};
 const armies=[...new Map(built.map(b=>[b.spec.military.army,b.spec.military])).values()];
 return {schema:'warlike.master-models.v1',collection:'WarLike Originals',family:'military-infantry',units:'metres',facing:'+Z',up:'+Y',
  origin:'on the ground, between the feet',restPose:'t-pose',rig:'humanoid, Mixamo bone names (mixamorig:*), one skin for every mesh',spritePixelsPerMetre:64,
  bodyMotion:'in place: no clip moves the root; Hips moves inside the clip (crouch, jump, death) and comes back for looping clips',
  pivots:'pivot = world position of the node in the rest pose (T-pose); sockets also give their world rotation (x, y, z, w) and their local offset from the parent bone',
  states:'one state only: soldiers have no damaged-light or damaged geometry; wear is a palette (warlikeMilitaryWear in js/assets/warlike-military.js)',
  recolourable:['Camo1','Camo2','Camo3','Camo4'],
  palettes:Object.fromEntries(armies.map(m=>[m.army,m.palettes])),
  weaponClips:WEAPON_CLIPS,
  counts:{models:built.length,armed:built.filter(b=>b.spec.weaponBone).length},
  models:built.map(b=>describe(b,sizes))};
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const text=JSON.stringify(buildMetadata(),null,1)+'\n',file=join(root,DIR,'metadata.json');
 if(check){if(!existsSync(file)||readFileSync(file,'utf8')!==text){console.error('À régénérer : '+DIR+'/metadata.json');process.exit(1)}}
 else{writeFileSync(file,text);const m=JSON.parse(text);console.log(m.counts.models+' soldats décrits, dont '+m.counts.armed+' armés · '+(text.length/1024).toFixed(0)+' Ko')}
}
