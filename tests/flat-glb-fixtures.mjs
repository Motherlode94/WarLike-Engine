import {materialProbeGlb,encodeGlb} from './material-probe-fixture.mjs';
export function flatGlbFixture({axis=1,invalid=null,zeroNormals=false,node={},animated=false}={}){
 const template=materialProbeGlb(),v=new DataView(template),n=v.getUint32(12,true),original=JSON.parse(new TextDecoder().decode(new Uint8Array(template,20,n)));
 const axes=[0,1,2].filter(a=>a!==axis),points=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,w])=>{const p=[0,0,0];p[axes[0]]=u;p[axes[1]]=w;return p});
 if(invalid==='point')points.forEach(p=>p.fill(0));
 if(invalid==='line')points.forEach((p,i)=>p.fill(i));
 if(invalid==='nan')points[0][0]=NaN;
 const chunks=[],views=[],accessors=[];
 const add=(values,Type,type,componentType)=>{const a=new Type(values.flat()),bytes=Buffer.from(a.buffer),offset=chunks.reduce((n,b)=>n+b.length,0);views.push({buffer:0,byteOffset:offset,byteLength:bytes.length});chunks.push(bytes,Buffer.alloc((4-bytes.length%4)%4));accessors.push({bufferView:views.length-1,componentType,type,count:a.length/({VEC2:2,VEC3:3,VEC4:4,SCALAR:1}[type])});return accessors.length-1};
 const normal=[0,0,0];if(!zeroNormals)normal[axis]=1;
 const pos=add(points,Float32Array,'VEC3',5126),nor=add([normal,normal,normal,normal],Float32Array,'VEC3',5126),uv=add([[0,0],[1,0],[1,1],[0,1]],Float32Array,'VEC2',5126),idx=add(invalid==='indices'?[0,0,0,1,1,1]:[0,2,1,0,3,2],Uint16Array,'SCALAR',5123);
 const json={asset:{version:'2.0',generator:'WarLike native flat-GLB regression fixture'},scene:0,scenes:[{nodes:[0]}],nodes:[{name:'Surface',mesh:0,...node}],meshes:[{primitives:[{attributes:{POSITION:pos,NORMAL:nor,TEXCOORD_0:uv,TEXCOORD_1:uv},indices:idx,material:0}]}],materials:original.materials,images:original.images,textures:original.textures,bufferViews:views,accessors};
 json.materials[0].doubleSided=true;
 if(animated){const times=add([0,1],Float32Array,'SCALAR',5126),rot=add([[0,0,0,1],[Math.sin(.12),0,0,Math.cos(.12)]],Float32Array,'VEC4',5126);json.animations=[{name:'Sway',samplers:[{input:times,output:rot,interpolation:'LINEAR'}],channels:[{sampler:0,target:{node:0,path:'rotation'}}]}]}
 const binary=Buffer.concat(chunks);json.buffers=[{byteLength:binary.length}];
 return encodeGlb(json,binary);
}
