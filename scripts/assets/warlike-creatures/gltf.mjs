// Writes a WarLike Originals creature as a binary glTF (GLB 2.0): any bone tree (identity rest rotations),
// named materials with optional emission, transparency and an embedded texture, and clips that may move,
// turn and scale bones (squash and stretch).
import {texture} from './texture.mjs';
const srgbToLinear=c=>c<=.04045?c/12.92:Math.pow((c+.055)/1.055,2.4);
const hex=h=>{if(!/^#[0-9a-f]{6}$/i.test(h))throw Error('Couleur invalide : '+h);return [1,3,5].map(i=>srgbToLinear(parseInt(h.slice(i,i+2),16)/255))};
const round=(v,d=5)=>+v.toFixed(d),same=(list,rest)=>list.every(v=>v.every((x,i)=>Math.abs(x-rest[i])<1e-6));
// bones = null writes a static prop (no skin, no clips); origin moves the model's origin.
// shade(p, normal, material, weights) → [r,g,b] multiplies the material colour per vertex (COLOR_0): contact
// shadows, lighter bellies, darker hands… without one more material. uv:'world' maps textures in metres
// (uvScale tiles per metre) instead of wrapping them once around the creature: even detail on limbs.
export function writeCreatureGlb({name,mesh,bones,materials,clips=[],extras,origin=[0,0,0],shade=null,uv:uvMode='wrap',uvScale=2.2}){const rigged=!!bones;bones=bones||[];
 const chunks=[],views=[],accessors=[];let offset=0;
 const push=(bytes,target)=>{const pad=(4-bytes.length%4)%4;chunks.push(bytes,new Uint8Array(pad));views.push({buffer:0,byteOffset:offset,byteLength:bytes.length,...(target?{target}:{})});offset+=bytes.length+pad;return views.length-1};
 const accessor=(typed,type,componentType,target,extra={})=>{const view=push(new Uint8Array(typed.buffer,typed.byteOffset,typed.byteLength),target),size={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16}[type];accessors.push({bufferView:view,componentType,count:typed.length/size,type,...extra});return accessors.length-1};
 // Bones.
 const index=new Map(bones.map((b,i)=>[b.name,i])),nodes=bones.map(b=>{const parent=b.parent?bones[index.get(b.parent)]:null;if(b.parent&&!parent)throw Error('Os parent inconnu : '+b.parent);
  return {name:b.name,translation:(parent?b.world.map((v,i)=>v-parent.world[i]):b.world).map(v=>round(v)),rotation:[0,0,0,1],scale:[1,1,1]}});
 bones.forEach((b,i)=>{if(b.parent)(nodes[index.get(b.parent)].children??=[]).push(i)});
 const ibm=new Float32Array(bones.length*16);bones.forEach((b,i)=>ibm.set([1,0,0,0,0,1,0,0,0,0,1,0,-b.world[0],-b.world[1],-b.world[2],1],i*16));
 const skin=rigged?{name:name+' skin',joints:bones.map((_,i)=>i),inverseBindMatrices:accessor(ibm,'MAT4',5126),skeleton:0}:null;
 // Materials, textures.
 const images=[],textures=[],textureOf=new Map(),gltfMaterials=[],materialIndex=new Map();
 for(const [key,m] of Object.entries(materials)){
  if(m.texture&&!textureOf.has(m.texture)){images.push({name:m.texture,mimeType:'image/png',bufferView:push(texture(m.texture))});textures.push({source:images.length-1,sampler:0});textureOf.set(m.texture,textures.length-1)}
  materialIndex.set(key,gltfMaterials.length);
  gltfMaterials.push({name:key,pbrMetallicRoughness:{baseColorFactor:[...hex(m.color).map(v=>round(v,6)),m.alpha??1],metallicFactor:m.metallic??0,roughnessFactor:m.roughness??.7,...(m.texture?{baseColorTexture:{index:textureOf.get(m.texture)}}:{})},
   ...(m.emissive?{emissiveFactor:hex(m.emissive).map(v=>round(v,6)),...(m.glow&&m.glow!==1?{extensions:{KHR_materials_emissive_strength:{emissiveStrength:m.glow}}}:{})}:{}),...((m.alpha??1)<1?{alphaMode:'BLEND'}:{}),...(m.doubleSided?{doubleSided:true}:{})})}
 // Bounds of the whole creature: UVs wrap around the vertical axis (mirrored, so there is no seam) and run top to bottom.
 if(!rigged)for(const g of mesh.groups.values())g.positions=g.positions.map(p=>p.map((v,i)=>v-origin[i]));
 const all=[...mesh.groups.values()].flatMap(g=>g.positions),lo=[0,1,2].map(a=>Math.min(...all.map(p=>p[a]))),hi=[0,1,2].map(a=>Math.max(...all.map(p=>p[a]))),cx=(lo[0]+hi[0])/2,cz=(lo[2]+hi[2])/2;
 const parts=new Map();for(const g of mesh.groups.values())if(g.indices.length)(parts.get(g.garment)??parts.set(g.garment,[]).get(g.garment)).push(g);
 const meshes=[],meshNodes=[];let triangles=0,vertices=0;
 for(const [part,groups] of parts){
  const primitives=groups.map(g=>{const n=g.positions.length,pos=new Float32Array(n*3),nor=new Float32Array(n*3),uv=new Float32Array(n*2),col=shade?new Float32Array(n*3):null,jo=new Uint16Array(n*4),we=new Float32Array(n*4),min=[1e9,1e9,1e9],max=[-1e9,-1e9,-1e9];
   if(!materialIndex.has(g.material))throw Error(name+' : matériau non déclaré '+g.material);
   g.positions.forEach((p,i)=>{pos.set(p,i*3);nor.set(g.normals[i],i*3);for(let a=0;a<3;a++){min[a]=Math.min(min[a],p[a]);max[a]=Math.max(max[a],p[a])}
    if(uvMode==='world'){uv[i*2]=(p[0]+.62*p[2])*uvScale;uv[i*2+1]=-(p[1]+.37*p[2])*uvScale}else{uv[i*2]=Math.abs(Math.atan2(p[0]-cx,p[2]-cz))/Math.PI;uv[i*2+1]=1-(p[1]-lo[1])/((hi[1]-lo[1])||1)}
    if(col)col.set(shade(p,g.normals[i],g.material,g.weights[i]).map(v=>Math.max(0,Math.min(1.6,v))),i*3);
    const top=Object.entries(g.weights[i]).filter(([,w])=>w>1e-4).sort((a,b)=>b[1]-a[1]).slice(0,4),sum=top.reduce((s,[,w])=>s+w,0);
    if(rigged)top.forEach(([bone,w],k)=>{if(!index.has(bone))throw Error(name+' : os inconnu '+bone);jo[i*4+k]=index.get(bone);we[i*4+k]=w/sum})});
   triangles+=g.indices.length/3;vertices+=n;
   return {attributes:{POSITION:accessor(pos,'VEC3',5126,34962,{min,max}),NORMAL:accessor(nor,'VEC3',5126,34962),...(materials[g.material].texture?{TEXCOORD_0:accessor(uv,'VEC2',5126,34962)}:{}),...(col?{COLOR_0:accessor(col,'VEC3',5126,34962)}:{}),...(rigged?{JOINTS_0:accessor(jo,'VEC4',5123,34962),WEIGHTS_0:accessor(we,'VEC4',5126,34962)}:{})},
    indices:accessor(n>65535?new Uint32Array(g.indices):new Uint16Array(g.indices),'SCALAR',n>65535?5125:5123,34963),material:materialIndex.get(g.material)}});
  meshes.push({name:part,primitives});nodes.push({name:part,mesh:meshes.length-1,...(rigged?{skin:0}:{})});meshNodes.push(nodes.length-1)}
 // Clips. A channel that never leaves the rest value is not written.
 const REST={rotation:[0,0,0,1],scale:[1,1,1],translation:[0,0,0]},TYPE={rotation:'VEC4',scale:'VEC3',translation:'VEC3'};
 const animations=clips.map(c=>{const input=accessor(new Float32Array(c.times),'SCALAR',5126,undefined,{min:[c.times[0]],max:[c.times.at(-1)]}),samplers=[],channels=[];
  for(const path of ['rotation','translation','scale'])for(const [bone,values] of Object.entries(c[path]||{})){const node=index.get(bone);if(node==null)throw Error(name+' : clip '+c.name+', os inconnu '+bone);if(same(values,REST[path]))continue;
   const out=path==='translation'?values.flatMap(v=>v.map((x,i)=>x+nodes[node].translation[i])):values.flat();
   samplers.push({input,output:accessor(new Float32Array(out),TYPE[path],5126),interpolation:'LINEAR'});channels.push({sampler:samplers.length-1,target:{node,path}})}
  return {name:c.name,samplers,channels,extras:{loop:c.loop}}});
 nodes.push({name:'WarLike_'+name,children:rigged?[0,...meshNodes]:meshNodes});
 const json={asset:{version:'2.0',generator:'WarLike Originals creature builder',extras},scene:0,scenes:[{name,nodes:[nodes.length-1]}],nodes,meshes,materials:gltfMaterials,
  ...(images.length?{images,textures,samplers:[{magFilter:9729,minFilter:9729,wrapS:10497,wrapT:uvMode==='world'?10497:33071}]}:{}),...(gltfMaterials.some(m=>m.extensions)?{extensionsUsed:['KHR_materials_emissive_strength']}:{}),
  ...(rigged?{skins:[skin],animations}:{}),accessors,bufferViews:views,buffers:[{byteLength:offset}]};
 const bin=new Uint8Array(offset);let o=0;for(const c of chunks){bin.set(c,o);o+=c.length}
 let text=JSON.stringify(json);while(text.length%4)text+=' ';const jsonBytes=new TextEncoder().encode(text);
 const total=28+jsonBytes.length+bin.length,out=new Uint8Array(total),dv=new DataView(out.buffer);
 dv.setUint32(0,0x46546C67,true);dv.setUint32(4,2,true);dv.setUint32(8,total,true);dv.setUint32(12,jsonBytes.length,true);dv.setUint32(16,0x4E4F534A,true);out.set(jsonBytes,20);
 dv.setUint32(20+jsonBytes.length,bin.length,true);dv.setUint32(24+jsonBytes.length,0x004E4942,true);out.set(bin,28+jsonBytes.length);
 return {glb:out,triangles,vertices,json,size:hi.map((v,i)=>v-lo[i]),primitives:meshes.reduce((n,m)=>n+m.primitives.length,0)};
}
