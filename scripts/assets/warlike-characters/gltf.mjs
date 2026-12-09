// Writes a skinned, animated character as a binary glTF (GLB 2.0).
import {qmul} from './animations.mjs';
const srgbToLinear=c=>c<=.04045?c/12.92:Math.pow((c+.055)/1.055,2.4);
const hex=h=>{if(!/^#[0-9a-f]{6}$/i.test(h))throw Error('Couleur invalide : '+h);return [1,3,5].map(i=>srgbToLinear(parseInt(h.slice(i,i+2),16)/255))};
export function writeCharacterGlb({name,mesh,sk,clips,extras}){
 const chunks=[],views=[],accessors=[];let offset=0;
 const push=(typed,target)=>{const bytes=new Uint8Array(typed.buffer,typed.byteOffset,typed.byteLength);const pad=(4-bytes.length%4)%4;chunks.push(bytes,new Uint8Array(pad));
  views.push({buffer:0,byteOffset:offset,byteLength:bytes.length,...(target?{target}:{})});offset+=bytes.length+pad;return views.length-1};
 const accessor=(typed,type,componentType,target,extra={})=>{const view=push(typed,target);const size={SCALAR:1,VEC3:3,VEC4:4,MAT4:16}[type];accessors.push({bufferView:view,componentType,count:typed.length/size,type,...extra});return accessors.length-1};
 const nodes=[],jointIndex=new Map();
 // Joint nodes (rest translation relative to the parent, identity rotation).
 for(const b of sk.bones){const parent=b.parent?sk.bones.find(x=>x.name===b.parent):null;const t=parent?b.world.map((v,i)=>v-parent.world[i]):b.world;
  jointIndex.set(b.name,nodes.length);nodes.push({name:b.name,translation:t.map(v=>+v.toFixed(5)),rotation:[0,0,0,1],scale:[1,1,1],children:[]})}
 for(const b of sk.bones)if(b.parent)nodes[jointIndex.get(b.parent)].children.push(jointIndex.get(b.name));
 for(const s of sk.sockets){const parent=sk.bones.find(x=>x.name===s.parent);nodes.push({name:s.name,translation:s.world.map((v,i)=>+(v-parent.world[i]).toFixed(5))});nodes[jointIndex.get(s.parent)].children.push(nodes.length-1)}
 for(const n of nodes)if(n.children&&!n.children.length)delete n.children;
 const joints=sk.bones.map(b=>jointIndex.get(b.name)),boneSlot=new Map(sk.bones.map((b,i)=>[b.name,i]));
 const ibm=new Float32Array(sk.bones.length*16);sk.bones.forEach((b,i)=>{ibm.set([1,0,0,0,0,1,0,0,0,0,1,0,-b.world[0],-b.world[1],-b.world[2],1],i*16)});
 const skin={name:name+' skin',joints,inverseBindMatrices:accessor(ibm,'MAT4',5126),skeleton:joints[0]};
 // Materials and one mesh per garment.
 const materialIndex=new Map(),materials=[];
 for(const m of mesh.materials.values()){materialIndex.set(m.name,materials.length);materials.push({name:m.name,pbrMetallicRoughness:{baseColorFactor:[...hex(m.color),1],metallicFactor:m.metallic,roughnessFactor:m.roughness}})}
 const garments=new Map();for(const g of mesh.groups.values())if(g.indices.length)(garments.get(g.garment)??garments.set(g.garment,[]).get(g.garment)).push(g);
 const meshes=[],meshNodes=[];let triangles=0;
 for(const [garment,groups] of garments){
  const primitives=groups.map(g=>{const n=g.positions.length,pos=new Float32Array(n*3),nor=new Float32Array(n*3),jo=new Uint16Array(n*4),we=new Float32Array(n*4);
   const min=[1e9,1e9,1e9],max=[-1e9,-1e9,-1e9];
   g.positions.forEach((p,i)=>{pos.set(p,i*3);nor.set(g.normals[i],i*3);for(let a=0;a<3;a++){min[a]=Math.min(min[a],p[a]);max[a]=Math.max(max[a],p[a])}
    const top=Object.entries(g.weights[i]).filter(([,w])=>w>1e-4).sort((a,b)=>b[1]-a[1]).slice(0,4),sum=top.reduce((s,[,w])=>s+w,0);
    top.forEach(([bone,w],k)=>{if(!boneSlot.has(bone))throw Error('Os inconnu : '+bone);jo[i*4+k]=boneSlot.get(bone);we[i*4+k]=w/sum})});
   triangles+=g.indices.length/3;
   const idx=n>65535?new Uint32Array(g.indices):new Uint16Array(g.indices);
   return {attributes:{POSITION:accessor(pos,'VEC3',5126,34962,{min,max}),NORMAL:accessor(nor,'VEC3',5126,34962),JOINTS_0:accessor(jo,'VEC4',5123,34962),WEIGHTS_0:accessor(we,'VEC4',5126,34962)},
    indices:accessor(idx,'SCALAR',n>65535?5125:5123,34963),material:materialIndex.get(g.material)}});
  meshes.push({name:garment,primitives});nodes.push({name:garment,mesh:meshes.length-1,skin:0});meshNodes.push(nodes.length-1);
 }
 // Animations: sampled rotations for every bone, translation for the hips.
 const animations=clips.map(c=>{const input=accessor(new Float32Array(c.times),'SCALAR',5126,undefined,{min:[c.times[0]],max:[c.times.at(-1)]});const samplers=[],channels=[];
  for(const [bone,quats] of Object.entries(c.tracks)){const node=jointIndex.get(sk.prefix+bone)??jointIndex.get(bone);if(node==null)continue;
   samplers.push({input,output:accessor(new Float32Array(quats.flat()),'VEC4',5126),interpolation:'LINEAR'});channels.push({sampler:samplers.length-1,target:{node,path:'rotation'}})}
  // Optional translation tracks (a prop bone leaving the hand): offsets from the rest translation.
  for(const [bone,offsets] of Object.entries(c.translations||{})){const node=jointIndex.get(bone),r=nodes[node].translation;
   samplers.push({input,output:accessor(new Float32Array(offsets.flatMap(o=>o.map((v,i)=>v+r[i]))),'VEC3',5126),interpolation:'LINEAR'});channels.push({sampler:samplers.length-1,target:{node,path:'translation'}})}
  // A face-only clip has no hips track: it must not author any body channel.
  if(c.hips){const hips=jointIndex.get(sk.prefix+'Hips'),rest=nodes[hips].translation;
  samplers.push({input,output:accessor(new Float32Array(c.hips.flatMap(o=>o.map((v,i)=>v+rest[i]))),'VEC3',5126),interpolation:'LINEAR'});channels.push({sampler:samplers.length-1,target:{node:hips,path:'translation'}})}
  return {name:c.name,samplers,channels,extras:{loop:c.loop}}});
 const root={name:'WarLike_'+name,children:[jointIndex.get(sk.prefix+'Hips'),...meshNodes]};nodes.push(root);
 const json={asset:{version:'2.0',generator:'WarLike Originals character builder',extras},scene:0,scenes:[{name,nodes:[nodes.length-1]}],nodes,meshes,materials,skins:[skin],animations,accessors,bufferViews:views,buffers:[{byteLength:offset}]};
 const bin=new Uint8Array(offset);let o=0;for(const c of chunks){bin.set(c,o);o+=c.length}
 let text=JSON.stringify(json);while(text.length%4)text+=' ';const jsonBytes=new TextEncoder().encode(text);
 const total=12+8+jsonBytes.length+8+bin.length,out=new Uint8Array(total),dv=new DataView(out.buffer);
 dv.setUint32(0,0x46546C67,true);dv.setUint32(4,2,true);dv.setUint32(8,total,true);dv.setUint32(12,jsonBytes.length,true);dv.setUint32(16,0x4E4F534A,true);out.set(jsonBytes,20);
 dv.setUint32(20+jsonBytes.length,bin.length,true);dv.setUint32(24+jsonBytes.length,0x004E4942,true);out.set(bin,28+jsonBytes.length);
 return {glb:out,triangles,json};
}
// A static prop (no skin): one mesh, one primitive per material. `origin` becomes the model origin.
export function writeStaticGlb({name,mesh,origin=[0,0,0],extras}){
 const chunks=[],views=[],accessors=[];let offset=0,triangles=0;
 const accessor=(typed,type,componentType,target,extra={})=>{const bytes=new Uint8Array(typed.buffer,typed.byteOffset,typed.byteLength),pad=(4-bytes.length%4)%4;chunks.push(bytes,new Uint8Array(pad));
  views.push({buffer:0,byteOffset:offset,byteLength:bytes.length,target});offset+=bytes.length+pad;accessors.push({bufferView:views.length-1,componentType,count:typed.length/(type==='VEC3'?3:1),type,...extra});return accessors.length-1};
 const materials=[...mesh.materials.values()].map(m=>({name:m.name,pbrMetallicRoughness:{baseColorFactor:[...hex(m.color),1],metallicFactor:m.metallic,roughnessFactor:m.roughness}}));
 const primitives=[...mesh.groups.values()].filter(g=>g.indices.length).map(g=>{const n=g.positions.length,pos=new Float32Array(n*3),nor=new Float32Array(n*3),min=[1e9,1e9,1e9],max=[-1e9,-1e9,-1e9];
  g.positions.forEach((p,i)=>{const q=p.map((v,a)=>v-origin[a]);pos.set(q,i*3);nor.set(g.normals[i],i*3);for(let a=0;a<3;a++){min[a]=Math.min(min[a],q[a]);max[a]=Math.max(max[a],q[a])}});triangles+=g.indices.length/3;
  return {attributes:{POSITION:accessor(pos,'VEC3',5126,34962,{min,max}),NORMAL:accessor(nor,'VEC3',5126,34962)},indices:accessor(new Uint16Array(g.indices),'SCALAR',5123,34963),material:materials.findIndex(m=>m.name===g.material)}});
 const json={asset:{version:'2.0',generator:'WarLike Originals prop builder',extras},scene:0,scenes:[{name,nodes:[0]}],nodes:[{name:'WarLike_'+name,mesh:0}],meshes:[{name,primitives}],materials,accessors,bufferViews:views,buffers:[{byteLength:offset}]};
 const bin=new Uint8Array(offset);let o=0;for(const c of chunks){bin.set(c,o);o+=c.length}
 let text=JSON.stringify(json);while(text.length%4)text+=' ';const jsonBytes=new TextEncoder().encode(text);
 const total=28+jsonBytes.length+bin.length,out=new Uint8Array(total),dv=new DataView(out.buffer);
 dv.setUint32(0,0x46546C67,true);dv.setUint32(4,2,true);dv.setUint32(8,total,true);dv.setUint32(12,jsonBytes.length,true);dv.setUint32(16,0x4E4F534A,true);out.set(jsonBytes,20);
 dv.setUint32(20+jsonBytes.length,bin.length,true);dv.setUint32(24+jsonBytes.length,0x004E4942,true);out.set(bin,28+jsonBytes.length);
 return {glb:out,triangles,json};
}
export {qmul};
