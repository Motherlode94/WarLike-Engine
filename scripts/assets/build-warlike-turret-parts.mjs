#!/usr/bin/env node
// Splits every armed WarLike Originals model into independent models: base (hull), turret and gun. The source models are
// read, never changed. Each part is a GLB of its own, so in a scene it is a GameObject with its own Transform.
//  - The turret and the gun have their pivot (ring, trunnions) at the centre of their bounds, because the engine turns an
//    object about the centre of its bounds. The base keeps the exact bounds of the full model: swapping one for the other
//    moves nothing. Both are obtained with one zero-area triangle on the corners of the wanted bounds; it draws nothing.
//  - The clips that turned the turret and raised the gun disappear: the Transform does it now. The others follow their part.
// Usage: node scripts/assets/build-warlike-turret-parts.mjs [--check]
import {readFileSync,writeFileSync,mkdirSync,existsSync,readdirSync,rmSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join,dirname} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
const root=join(dirname(fileURLToPath(import.meta.url)),'..','..'),DIR='assets/free/warlike/turret-parts',check=process.argv.includes('--check');
const YAW=/^(TurretSweep|GunTraverse|LauncherTraverse|GunSweep|ChinGunSweep|MortarTraverse)$/,PITCH=/^(GunElevate|LauncherElevate|PodElevate|CanistersElevate|MortarElevate|GunDepress)$/;
const LABEL={base:'châssis',turret:'tourelle',gun:'canon'};
const TYPES={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16},BYTES={5121:1,5123:2,5125:4,5126:4};
export function readGlb(buffer){const n=buffer.readUInt32LE(12);return {json:JSON.parse(buffer.subarray(20,20+n).toString('utf8')),bin:buffer.subarray(28+n)}}
const add=(a,b)=>a.map((v,i)=>v+b[i]),zero=[0,0,0];
/** The nodes that a model turns and raises, from its own clips; null when it has no turret standing on its base. */
export function turretNodes({json}){
 const parent=[];json.nodes.forEach((n,i)=>(n.children||[]).forEach(c=>{parent[c]=i}));
 const moved=re=>[...new Set((json.animations||[]).filter(a=>re.test(a.name)).flatMap(a=>a.channels.map(c=>c.target.node)))];
 const under=(i,top)=>{for(;i!==undefined;i=parent[i])if(i===top)return true;return false};
 const [turret,...more]=moved(YAW);if(turret===undefined||more.length)return null;
 const base=parent[turret];if(json.nodes[base]?.name!=='Hull')return null;
 const gun=moved(PITCH).find(i=>i!==turret&&under(i,turret));
 for(let i=gun??turret;i!==undefined;i=parent[i]){const n=json.nodes[i];if(n.rotation||n.scale||n.matrix)return null}
 return {parent,under,base,turret,gun}}
/** Writes one part: the subtree of `top` without the subtrees of `without`, `top` moved to `at`; bounds [min,max] or symmetric about the origin. */
function writePart({json,bin},{name,top,without=[],at,bounds,extras}){
 const keep=[],visit=i=>{if(without.includes(i))return;keep.push(i);(json.nodes[i].children||[]).forEach(visit)};visit(top);
 const index=new Map(keep.map((n,i)=>[n,i])),chunks=[],views=[],accessors=[],done=new Map();let offset=0;
 const push=(bytes,target)=>{const pad=(4-bytes.length%4)%4;views.push({buffer:0,byteOffset:offset,byteLength:bytes.length,...(target?{target}:{})});chunks.push(bytes,Buffer.alloc(pad));offset+=bytes.length+pad;return views.length-1};
 const bytesOf=id=>{const a=json.accessors[id],v=json.bufferViews[a.bufferView],start=(v.byteOffset||0)+(a.byteOffset||0);if(v.byteStride||a.sparse)throw Error(name+' : accesseur entrelacé non pris en charge');return Buffer.from(bin.subarray(start,start+a.count*TYPES[a.type]*BYTES[a.componentType]))};
 const copy=(id,bytes=null)=>{if(!bytes&&done.has(id))return done.get(id);const {bufferView,byteOffset,...a}=json.accessors[id];void byteOffset;accessors.push({...a,bufferView:push(bytes||bytesOf(id),json.bufferViews[bufferView].target)});if(!bytes)done.set(id,accessors.length-1);return accessors.length-1};
 const floats=(values,type,extra={})=>{accessors.push({bufferView:push(Buffer.from(new Float32Array(values).buffer),34962),componentType:5126,count:values.length/3,type,...extra});return accessors.length-1};
 const materials=[],used=new Map(),material=m=>{if(m===undefined)return m;if(!used.has(m)){used.set(m,materials.length);materials.push(json.materials[m])}return used.get(m)};
 const meshes=[],lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];let triangles=0;
 const place=new Map(),origin=i=>place.get(i);
 for(const i of keep)place.set(i,i===top?at:null);
 const nodes=keep.map(i=>{const {children,mesh,...n}=json.nodes[i],here=origin(i),kids=(children||[]).filter(c=>index.has(c));
  for(const c of kids)place.set(c,add(here,json.nodes[c].translation||zero));
  if(i===top)n.translation=at;if(kids.length)n.children=kids.map(c=>index.get(c));
  if(mesh!==undefined){n.mesh=meshes.length;const m=json.meshes[mesh];meshes.push({...m,primitives:m.primitives.map(p=>{const a=json.accessors[p.attributes.POSITION];triangles+=json.accessors[p.indices].count/3;
    // Nodes turned at rest (a folded mast) are bounded by their longest reach, so that nothing sticks out.
    if(json.nodes[i].rotation){const r=Math.max(...[...a.min,...a.max].map(Math.abs))*Math.sqrt(3);for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],here[k]-r);hi[k]=Math.max(hi[k],here[k]+r)}}
    else for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],here[k]+a.min[k]);hi[k]=Math.max(hi[k],here[k]+a.max[k])}
    return {...p,attributes:Object.fromEntries(Object.entries(p.attributes).map(([k,v])=>[k,copy(v)])),indices:copy(p.indices),material:material(p.material)}})})}
  return n});
 const half=[0,1,2].map(k=>Math.max(Math.abs(lo[k]),Math.abs(hi[k]))),[min,max]=bounds||[half.map(v=>-v),half];
 // The zero-area triangle that sets the bounds, in the most used material so that it adds no draw call.
 const carrier=nodes.findIndex(n=>n.mesh!==undefined),shift=origin(keep[carrier]),first=meshes[nodes[carrier].mesh].primitives[0],corners=[min,max,min].flatMap(p=>p.map((v,k)=>v-shift[k]));
 const position=accessors[first.attributes.POSITION],normal=accessors[first.attributes.NORMAL],indices=accessors[first.indices];
 const written=Buffer.concat(chunks),slice=a=>{const v=views[a.bufferView];return written.subarray(v.byteOffset,v.byteOffset+v.byteLength)},typedOf=(Type,b,count)=>new Type(b.buffer.slice(b.byteOffset,b.byteOffset+count*Type.BYTES_PER_ELEMENT));
 const p0=typedOf(Float32Array,slice(position),position.count*3),n0=typedOf(Float32Array,slice(normal),normal.count*3),wide=indices.componentType===5125;
 const all=[...p0,...corners],low=[1e9,1e9,1e9],high=[-1e9,-1e9,-1e9];new Float32Array(all).forEach((v,i)=>{low[i%3]=Math.min(low[i%3],v);high[i%3]=Math.max(high[i%3],v)});
 const next=position.count,idx=[...typedOf(wide?Uint32Array:Uint16Array,slice(indices),indices.count)];
 first.attributes={...first.attributes,POSITION:floats(all,'VEC3',{min:low,max:high}),NORMAL:floats([...n0,0,1,0,0,1,0,0,1,0],'VEC3')};
 idx.push(next,next+1,next+2);const typed=wide||next+3>65535?new Uint32Array(idx):new Uint16Array(idx);
 accessors.push({bufferView:push(Buffer.from(typed.buffer),34963),componentType:typed instanceof Uint32Array?5125:5123,count:idx.length,type:'SCALAR'});first.indices=accessors.length-1;
 // Clips: the channels of the nodes that stayed; translations of the top node are relative to its new place.
 const move=[0,1,2].map(k=>at[k]-(json.nodes[top].translation||zero)[k]),clips=[],animations=[];
 for(const a of json.animations||[]){if(YAW.test(a.name)||PITCH.test(a.name))continue;const channels=a.channels.filter(c=>index.has(c.target.node));if(!channels.length)continue;
  const samplers=[],out=channels.map(c=>{const s=a.samplers[c.sampler];let output;
    if(c.target.node===top&&c.target.path==='translation'&&move.some(Boolean)){const b=bytesOf(s.output),f=new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.length)).map((v,i)=>v+move[i%3]);output=copy(s.output,Buffer.from(f.buffer))}
    samplers.push({...s,input:copy(s.input),output:output??copy(s.output)});return {sampler:samplers.length-1,target:{...c.target,node:index.get(c.target.node)}}});
  animations.push({name:a.name,samplers,channels:out});clips.push({name:a.name,duration:Math.max(...a.samplers.map(s=>json.accessors[s.input].max?.[0]??0)),still:a.name==='Idle'})}
 // Drop the bytes that only served the primitive rewritten above.
 const live=new Set();for(const m of meshes)for(const p of m.primitives){live.add(p.indices);Object.values(p.attributes).forEach(v=>live.add(v))}for(const a of animations)for(const s of a.samplers){live.add(s.input);live.add(s.output)}
 const data=Buffer.concat(chunks),map=new Map(),outA=[],outV=[],outB=[];let o=0;
 [...live].sort((a,b)=>a-b).forEach(id=>{const a=accessors[id],v=views[a.bufferView],pad=(4-v.byteLength%4)%4;map.set(id,outA.length);outV.push({...v,byteOffset:o});outA.push({...a,bufferView:outV.length-1});outB.push(data.subarray(v.byteOffset,v.byteOffset+v.byteLength),Buffer.alloc(pad));o+=v.byteLength+pad});
 for(const m of meshes)for(const p of m.primitives){p.indices=map.get(p.indices);p.attributes=Object.fromEntries(Object.entries(p.attributes).map(([k,v])=>[k,map.get(v)]))}for(const a of animations)for(const s of a.samplers){s.input=map.get(s.input);s.output=map.get(s.output)}
 const body=Buffer.concat(outB),doc={asset:{version:'2.0',generator:'WarLike Originals',extras:{warlikePart:extras}},scene:0,scenes:[{nodes:[0]}],nodes,meshes,materials,accessors:outA,bufferViews:outV,buffers:[{byteLength:body.length}],...(animations.length?{animations}:{})};
 let text=Buffer.from(JSON.stringify(doc));text=Buffer.concat([text,Buffer.alloc((4-text.length%4)%4,32)]);
 const head=Buffer.alloc(20),tail=Buffer.alloc(8);head.write('glTF',0);head.writeUInt32LE(2,4);head.writeUInt32LE(28+text.length+body.length,8);head.writeUInt32LE(text.length,12);head.write('JSON',16);tail.writeUInt32LE(body.length,0);tail.write('BIN\0',4);
 return {glb:Buffer.concat([head,text,tail,body]),size:[0,1,2].map(k=>max[k]-min[k]),clips,triangles,materials:materials.map(m=>m.name),nodes:nodes.map(n=>n.name)}}
/** Bounds of a whole model at rest, as the engine measures them. */
async function measured(buffer){const {parseGlb}=await import('../../js/assets/real-models-3d.js');const g=await parseGlb(buffer.buffer.slice(buffer.byteOffset,buffer.byteOffset+buffer.length));const h=g.sourceSize.map(v=>v/2),c=g.normalizationCenter;return {min:c.map((v,k)=>v-h[k]),max:c.map((v,k)=>v+h[k]),center:c}}
/** The parts of one model, with where each hangs: offset, in metres, from the pivot of its parent. */
export async function splitModel(entry,buffer){const glb=readGlb(buffer),t=turretNodes(glb);if(!t)return null;
 const full=await measured(buffer),{json}=glb,pos=i=>{let p=zero;for(;i!==undefined;i=t.parent[i])p=add(p,json.nodes[i].translation||zero);return p};
 const ring=pos(t.turret),trunnion=t.gun===undefined?null:pos(t.gun),sub=(a,b)=>a.map((v,k)=>+(v-b[k]).toFixed(5)),top=json.scenes[json.scene||0].nodes[0];
 const make=(role,o)=>({role,...writePart(glb,{name:entry.id+'-'+role,...o,extras:{schema:'warlike.part.v1',id:entry.id+'-'+role,partOf:entry.id,role,units:'metres',facing:'+Z',license:'CC0-1.0',author:'WarLike Originals'}})});
 const parts=[{...make('base',{top,without:[t.turret],at:json.nodes[top].translation||zero,bounds:[full.min,full.max]}),parent:null,offset:zero},
  {...make('turret',{top:t.turret,without:t.gun===undefined?[]:[t.gun],at:zero}),parent:'base',offset:sub(ring,full.center)}];
 if(trunnion)parts.push({...make('gun',{top:t.gun,at:zero}),parent:'turret',offset:sub(trunnion,ring)});
 return parts}
const sha=b=>createHash('sha256').update(b).digest('hex');
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 const modules=readdirSync(join(root,'js/assets')).filter(f=>/^warlike-.*\.js$/.test(f)&&!/-2d\.js$|collection-index|turret-parts|realistic/.test(f)).sort(),stale=[],entries=[],palettes=[],files=new Set();
 const write=(path,content)=>{const file=join(root,path);if(check){if(!existsSync(file)||Buffer.compare(readFileSync(file),Buffer.from(content)))stale.push(path)}else{mkdirSync(dirname(file),{recursive:true});writeFileSync(file,content)}};
 for(const m of modules){const source=await import(pathToFileURL(join(root,'js/assets',m)));
  for(const e of Object.entries(source).filter(([k])=>/Models3d$/.test(k)).flatMap(([,v])=>v)){
   if(e.shape!=='glb'||e.variantOf||!e.animationClips?.some(c=>YAW.test(c)))continue;
   const buffer=readFileSync(join(root,e.url)),parts=await splitModel(e,buffer);if(!parts)continue;
   for(const p of parts){const id=e.id+'-'+p.role,key=e.materialPalettes?JSON.stringify(e.materialPalettes):null,palette=key?palettes.includes(key)?palettes.indexOf(key):palettes.push(key)-1:-1,url='./'+DIR+'/'+id+'.glb',longest=Math.max(...p.size),name=e.name+' · '+LABEL[p.role];files.add(id+'.glb');write(DIR+'/'+id+'.glb',p.glb);
    entries.push({id,name,category:'Vehicles',shape:'glb',url,license:'CC0-1.0',author:'WarLike Originals',collection:'WarLike Originals',pack:'warlike-turret-parts',packName:'WarLike Originals · Tourelles séparées',theme:e.theme,sourceUrl:'https://github.com/Motherlode94/WarLike-Engine/tree/main/scripts/assets/build-warlike-turret-parts.mjs',
     normalizedSize:p.size.map(v=>+(v/longest).toFixed(4)),placeSize:p.size.map(v=>Math.max(1,Math.round(v*64))),triangles:p.triangles,...(e.thumbnailUrl?{thumbnailUrl:e.thumbnailUrl}:{}),animationClips:p.clips.map(c=>c.name),textureFiles:[],...(palette<0?{}:{materialPalettes:palette}),bytes:p.glb.length,sha256:sha(p.glb),
     // How the parts of a model fit together: pivot of the parent → pivot of the part, metres, model at its natural size.
     articulation:{of:e.id,role:p.role,label:LABEL[p.role][0].toUpperCase()+LABEL[p.role].slice(1),parent:p.parent,offset:p.offset,size:p.size.map(v=>+v.toFixed(5)),axis:{base:null,turret:'y',gun:'x'}[p.role]}})}}}
 const dir=join(root,DIR);for(const f of existsSync(dir)?readdirSync(dir):[])if(f.endsWith('.glb')&&!files.has(f)){if(check)stale.push(DIR+'/'+f+' (en trop)');else rmSync(join(dir,f))}
 write('js/assets/warlike-turret-parts.js','// Generated by scripts/assets/build-warlike-turret-parts.mjs: do not edit by hand.\n// Base, turret and gun of the armed WarLike Originals as independent models. articulation tells how they fit together.\nconst palettes=[\n'+palettes.join(',\n')+'\n];\nexport const warlikeTurretPartModels3d=[\n'+entries.map(e=>JSON.stringify(e)).join(',\n')+'\n];\n// The camouflages of the full model, so that a base, a turret and a gun can be repainted together.\nfor(const e of warlikeTurretPartModels3d)if(Number.isInteger(e.materialPalettes))e.materialPalettes=palettes[e.materialPalettes];\n');
 console.log(new Set(entries.map(e=>e.articulation.of)).size+' modèles, '+entries.length+' pièces, '+(entries.reduce((s,e)=>s+e.bytes,0)/1e6).toFixed(1)+' Mo');
 if(stale.length){console.error('À régénérer : '+stale.join(', '));process.exit(1)}}
