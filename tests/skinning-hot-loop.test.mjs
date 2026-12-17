// CPU skinning: the optimised loop must give exactly the reference result.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {parseGlb} from '../js/assets/real-models-3d.js';
import {sampleRigPose,deformGlbParts,normalMatrix3,transformNormal} from '../js/core/gltf-animation.js';

// Reference formula, kept here as the specification (the pre-optimisation code).
function reference(geometry,pose){
 const center=geometry.normalizationCenter,scale=geometry.normalizationScale;
 return geometry.parts.map(part=>{
  const source=part.motion;if(!source)return part.vertices;
  const out=new Float32Array(part.vertices.length),unique=new Float32Array(source.positions.length*2),matrices=source.skinIndex===undefined?null:pose.joints[source.skinIndex],normals=(matrices||[pose.world[source.nodeIndex]]).map(normalMatrix3);
  for(const index of source.vertexIds){
   const p=index*3,x=source.positions[p],y=source.positions[p+1],z=source.positions[p+2],nx=source.normals?.[p]??0,ny=source.normals?.[p+1]??1,nz=source.normals?.[p+2]??0;
   let px=0,py=0,pz=0,ax=0,ay=0,az=0,total=0;
   const apply=(m,weight,normal)=>{px+=(m[0]*x+m[4]*y+m[8]*z+m[12])*weight;py+=(m[1]*x+m[5]*y+m[9]*z+m[13])*weight;pz+=(m[2]*x+m[6]*y+m[10]*z+m[14])*weight;const t=transformNormal(normal,nx,ny,nz);ax+=t[0]*weight;ay+=t[1]*weight;az+=t[2]*weight;total+=weight};
   if(matrices&&source.joints&&source.weights){for(let j=0;j<source.influences;j++){const offset=index*source.influences+j,weight=source.weights[offset],matrix=matrices[source.joints[offset]];if(weight>0&&matrix)apply(matrix,weight,normals[source.joints[offset]])}}
   if(total<1e-8)apply(pose.world[source.nodeIndex],1,normalMatrix3(pose.world[source.nodeIndex]));
   const length=Math.hypot(ax,ay,az)||1,offset=index*6;unique[offset]=(px/total-center[0])/scale;unique[offset+1]=(py/total-center[1])/scale;unique[offset+2]=(pz/total-center[2])/scale;unique[offset+3]=ax/length;unique[offset+4]=ay/length;unique[offset+5]=az/length;
  }
  for(let v=0;v<source.indices.length;v++){const start=source.indices[v]*6;out.set(unique.subarray(start,start+6),v*6)}
  return out;
 });
}
async function load(path){const b=await readFile(new URL('../'+path,import.meta.url));return parseGlb(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength))}

for(const path of ['assets/free/quaternius/universal-animation-library/ual1-standard.glb','assets/free/quaternius/ultimatedanimatedcharacter/soldier-male.glb'])
 test('skinning is bit-identical to the reference · '+path.split('/').pop(),async()=>{
  const g=await load(path),buffers=[];let compared=0;
  for(const clip of g.rig.animations.slice(0,3))for(const time of [0,.21,.5,1.3]){
   const pose=sampleRigPose(g.rig,clip,time),expected=reference(g,pose),actual=deformGlbParts(g,pose,{buffers});
   assert.equal(actual.length,expected.length);
   expected.forEach((part,i)=>{assert.equal(actual[i].length,part.length);for(let k=0;k<part.length;k++)if(!Object.is(actual[i][k],part[k]))assert.fail('part '+i+' value '+k+' differs: '+actual[i][k]+' vs '+part[k]);compared+=part.length});
  }
  assert.ok(compared>100000,'real vertices were compared');
 });

test('a part without skin weights follows its node, and reused buffers are returned',async()=>{
 const g=await load('assets/free/quaternius/ultimatedanimatedcharacter/soldier-male.glb'),pose=sampleRigPose(g.rig,g.rig.animations[0],.4),buffers=[];
 const first=deformGlbParts(g,pose,{buffers}),second=deformGlbParts(g,pose,{buffers});
 first.forEach((part,i)=>{if(g.parts[i].motion)assert.equal(second[i],part,'same buffer reused, no allocation per frame')});
 // Strip the weights of one part: every vertex takes the rigid node path.
 const index=g.parts.findIndex(p=>p.motion?.weights);assert.ok(index>=0);
 const rigid=structuredClone({center:g.normalizationCenter,scale:g.normalizationScale}),copy={...g,parts:g.parts.map((p,i)=>i===index?{...p,motion:{...p.motion,weights:null,joints:null}}:p)};
 assert.deepEqual(deformGlbParts(copy,pose)[index],reference(copy,pose)[index]);assert.ok(rigid.scale>0);
});

test('material primitives share a skeleton without sharing mutable output or stale normals',async()=>{
 const original=await load('assets/free/quaternius/ultimatedanimatedcharacter/soldier-male.glb');
 const part=original.parts.find(p=>p.motion?.weights&&p.motion.skinIndex!==undefined);
 assert.ok(part);
 const g={...original,parts:[part,{...part},{...part,motion:{...part.motion,weights:null,joints:null}}]};
 const buffers=[];
 for(const time of [0,.21,.73]){
  const pose=sampleRigPose(g.rig,g.rig.animations[0],time),expected=reference(g,pose),actual=deformGlbParts(g,pose,{buffers});
  assert.notEqual(actual[0],actual[1]);
  assert.deepEqual(actual,expected);
 }
});
