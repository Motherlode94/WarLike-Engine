// No model of the Library may take a browser down: a ceiling on triangles and texture size, and a decoder that does not
// turn a large model into millions of small objects.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseGlb,TEXTURE_MAX_SIDE} from '../js/assets/real-models-3d.js';
import {warlikeRealisticModels3d as models} from '../js/assets/warlike-realistic-assets.js';

const read=url=>readFileSync(new URL('../'+url.slice(2),import.meta.url)),json=b=>JSON.parse(b.toString('utf8',20,20+b.readUInt32LE(12)));
const triangles=j=>j.meshes.flatMap(m=>m.primitives).reduce((n,p)=>n+j.accessors[p.indices??p.attributes.POSITION].count/3,0);
test('every realistic model stays under 60 000 triangles, and its rig and animations are those of its source',()=>{
 for(const a of models){const light=json(read(a.url));assert.ok(triangles(light)<=60000,a.id+': '+triangles(light));if(!a.sourceUrl)continue;
  const source=json(read(a.sourceUrl));assert.equal((light.skins||[]).length,(source.skins||[]).length,a.id);assert.deepEqual((light.animations||[]).map(x=>x.name),(source.animations||[]).map(x=>x.name),a.id);assert.deepEqual((light.skins||[]).map(s=>s.joints.length),(source.skins||[]).map(s=>s.joints.length),a.id)}
});
test('a grid of 300 000 triangles is decoded in typed arrays',()=>{
 const side=388,position=new Float32Array(side*side*3),index=new Uint32Array((side-1)**2*6);for(let i=0;i<side*side;i++)position.set([i%side,Math.sin(i),Math.floor(i/side)],i*3);let k=0;for(let z=0;z<side-1;z++)for(let x=0;x<side-1;x++){const a=z*side+x;index.set([a,a+side,a+1,a+1,a+side,a+side+1],k);k+=6}
 const data=Buffer.concat([Buffer.from(position.buffer),Buffer.from(index.buffer)]),text=Buffer.from(JSON.stringify({asset:{version:'2.0'},scenes:[{nodes:[0]}],nodes:[{mesh:0}],meshes:[{primitives:[{attributes:{POSITION:0},indices:1}]}],buffers:[{byteLength:data.length}],bufferViews:[{buffer:0,byteLength:position.byteLength},{buffer:0,byteOffset:position.byteLength,byteLength:index.byteLength}],accessors:[{bufferView:0,componentType:5126,count:side*side,type:'VEC3'},{bufferView:1,componentType:5125,count:index.length,type:'SCALAR'}]}));
 const padded=Buffer.concat([text,Buffer.alloc((4-text.length%4)%4,32)]),head=Buffer.alloc(20),middle=Buffer.alloc(8);head.writeUInt32LE(0x46546c67,0);head.writeUInt32LE(2,4);head.writeUInt32LE(28+padded.length+data.length,8);head.writeUInt32LE(padded.length,12);head.writeUInt32LE(0x4e4f534a,16);middle.writeUInt32LE(data.length,0);middle.writeUInt32LE(0x004e4942,4);const glb=Buffer.concat([head,padded,middle,data]);
 const g=parseGlb(glb.buffer.slice(glb.byteOffset,glb.byteOffset+glb.length));assert.equal(g.triangleCount,index.length/3);assert.ok(g.parts[0].vertices instanceof Float32Array);assert.equal(TEXTURE_MAX_SIDE,2048);
});
