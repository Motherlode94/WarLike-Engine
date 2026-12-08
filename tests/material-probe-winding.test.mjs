import test from 'node:test';
import assert from 'node:assert/strict';
import {materialProbeGlb} from './material-probe-fixture.mjs';

test('material probe triangles face outward consistently with authored normals',()=>{
 const glb=materialProbeGlb(),header=new DataView(glb),jsonLength=header.getUint32(12,true);
 const doc=JSON.parse(new TextDecoder().decode(new Uint8Array(glb,20,jsonLength))),start=28+jsonLength;
 const primitive=doc.meshes[0].primitives[0];
 const read=(id,Type)=>{const a=doc.accessors[id],v=doc.bufferViews[a.bufferView];return new Type(glb,start+(v.byteOffset||0)+(a.byteOffset||0),v.byteLength/Type.BYTES_PER_ELEMENT)};
 const positions=read(primitive.attributes.POSITION,Float32Array),normals=read(primitive.attributes.NORMAL,Float32Array),indices=read(primitive.indices,Uint16Array);
 const point=(data,id)=>Array.from(data.subarray(id*3,id*3+3));
 let checked=0;
 for(let i=0;i<indices.length;i+=3){
  const [a,b,c]=Array.from(indices.subarray(i,i+3)),p=point(positions,a),q=point(positions,b),r=point(positions,c);
  const u=q.map((v,k)=>v-p[k]),v=r.map((x,k)=>x-p[k]),cross=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
  if(Math.hypot(...cross)<1e-8)continue;
  const n=point(normals,a);
  assert.ok(cross.reduce((sum,x,k)=>sum+x*n[k],0)>0,'inward facing triangle '+i/3);
  checked++;
 }
 assert.ok(checked>600,'nondegenerate sphere triangles must be tested');
});
