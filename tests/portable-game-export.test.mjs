import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {registerLocalModel,importedModels3d,parseGlb} from '../js/assets/real-models-3d.js';
import {encodeProjectAssets,restoreProjectAssets,portableModelBytes} from '../js/core/portable-assets.js';
import {exportGamePackage} from '../js/core/game-build.js';
import {freshGameProject} from '../js/core/game-project.js';
import {sampleRigPose,normalMatrix3,transformNormal} from '../js/core/gltf-animation.js';
import {stepAnimator,animatorPoseOptions,inspectAnimatorGraph} from '../js/core/animator-graph.js';
const root=new URL('../',import.meta.url);
const fixture=async()=>new File([await readFile(new URL('assets/free/kenney/mini-characters/character-male-a.glb',root))],'character.glb');
function unzip(bytes){
 const files=new Map(),view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),decoder=new TextDecoder();let offset=0;
 while(view.getUint32(offset,true)===0x04034b50){const size=view.getUint32(offset+18,true),length=view.getUint16(offset+26,true),extra=view.getUint16(offset+28,true),start=offset+30+length+extra;files.set(decoder.decode(bytes.subarray(offset+30,offset+30+length)),bytes.slice(start,start+size));offset=start+size}
 return files;
}
function texturedGlb(uri){
 const json={asset:{version:'2.0'},scenes:[{nodes:[0]}],nodes:[{mesh:0}],meshes:[{primitives:[{attributes:{POSITION:0,TEXCOORD_0:1},material:0}]}],materials:[{pbrMetallicRoughness:{baseColorTexture:{index:0}}}],textures:[{source:0}],images:[{uri}],accessors:[{bufferView:0,componentType:5126,count:3,type:'VEC3'},{bufferView:1,componentType:5126,count:3,type:'VEC2'}],bufferViews:[{buffer:0,byteLength:36},{buffer:0,byteOffset:36,byteLength:24}]};
 const text=new TextEncoder().encode(JSON.stringify(json)),size=Math.ceil(text.length/4)*4,buffer=new ArrayBuffer(28+size+60),view=new DataView(buffer);
 [0x46546c67,2,buffer.byteLength,size,0x4e4f534a].forEach((n,i)=>view.setUint32(i*4,n,true));new Uint8Array(buffer,20,size).fill(32);new Uint8Array(buffer,20,text.length).set(text);view.setUint32(20+size,60,true);view.setUint32(24+size,0x004e4942,true);
 [0,0,0,1,0,0,0,1,0,0,0,1,0,0,1].forEach((n,i)=>view.setFloat32(28+size+i*4,n,true));return buffer;
}
test('base64 image data URIs survive rendering, scene transport and the game ZIP',async()=>{
 const png='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aYz8AAAAASUVORK5CYII=',bytes=texturedGlb('data:image/png;base64,'+png),model=registerLocalModel(new File([bytes],'embedded.glb'));
 try{
  const entity={id:1,type:'mesh3d',name:'Embedded',x:0,y:0,w:32,h:64,playable3d:true,model3dId:model.id,assetId:model.id};
  const original=parseGlb(bytes).parts[0].texture;assert.equal(original.mimeType,'image/png');assert.equal(btoa(String.fromCharCode(...original.bytes)),png);
  const assets=await encodeProjectAssets({entities:[entity]});await restoreProjectAssets(assets,{persist:async()=>{}});
  const result=await exportGamePackage({entities:[entity],mode:'3d',project:freshGameProject()},{fetcher:async url=>url.pathname.endsWith('runtime-files.json')?Response.json({files:['index.html']}):new Response(await readFile(url))});
  const zipped=unzip(new Uint8Array(await result.blob.arrayBuffer())).get('assets/imported/'+model.id+'.glb');assert.deepEqual(parseGlb(zipped.buffer).parts[0].texture.bytes,original.bytes);
 }finally{importedModels3d.delete(model.id)}
});
test('external image references and malformed embedded images still fail portability checks',async()=>{
 for(const uri of ['textures/albedo.png','https://example.org/albedo.png','data:image/png;base64,???']){
  const model={id:'local-invalid-image',name:'Invalid image',file:new File([texturedGlb(uri)],'invalid.glb')};await assert.rejects(portableModelBytes(model));
 }
});
test('scene assets travel to a fresh catalogue and invalid imports are atomic',async()=>{
 const model=registerLocalModel(await fixture()),payload={entities:[{model3dId:model.id}]};
 try{
  const assets=await encodeProjectAssets(payload);assert.equal(assets.length,1);importedModels3d.delete(model.id);
  let written=0;await restoreProjectAssets(assets,{persist:async models=>{written=models.length}});
  assert.equal(written,1);assert.deepEqual(new Uint8Array(await importedModels3d.get(model.id).file.arrayBuffer()),new Uint8Array(await model.file.arrayBuffer()));
  let called=false;await assert.rejects(restoreProjectAssets([...assets,{...assets[0],id:'local-invalid',data:btoa('invalid')}],{persist:async()=>{called=true}}));assert.equal(called,false);
 }finally{importedModels3d.delete(model.id)}
});
test('ZIP includes the original imported GLB and a bootable catalogue with no blob URL',async()=>{
 const model=registerLocalModel(await fixture());
 try{
  const entity={id:1,name:'Player',playable3d:true,type:'mesh3d',assetId:model.id,model3dId:model.id,x:0,y:0,w:32,h:64};
  const files=['index.html','js/assets/imported-models-3d.js'];
  const result=await exportGamePackage({entities:[entity],mode:'3d',project:freshGameProject()},{fetcher:async url=>url.pathname.endsWith('runtime-files.json')?Response.json({files}):new Response(await readFile(url))});
  const entries=unzip(new Uint8Array(await result.blob.arrayBuffer())),decode=path=>new TextDecoder().decode(entries.get(path));
  const path='assets/imported/'+model.id+'.glb';assert.ok(entries.has(path));assert.equal(parseGlb(entries.get(path).buffer).rig.animations.length,32);
  assert.match(decode('js/assets/imported-models-3d.js'),new RegExp(model.id));assert.ok(!decode('js/assets/imported-models-3d.js').includes('blob:'));assert.match(decode('index.html'),/player\.bundle\.js/);
 }finally{importedModels3d.delete(model.id)}
});
test('normal inverse transpose respects nonuniform and reflected scales',()=>{
 const m=[2,0,0,0,0,1,0,0,0,0,.5,0,0,0,0,1];assert.deepEqual(transformNormal(normalMatrix3(m),1,1,1),[.5,1,2]);m[0]=-2;assert.deepEqual(transformNormal(normalMatrix3(m),1,1,1),[-.5,1,2]);
});
test('material defaults and optional primitive extensions preserve real GLB surfaces',()=>{
 const json={asset:{version:'2.0'},nodes:[{mesh:0,children:[1]},{translation:[0,1,0]}],meshes:[{primitives:[{attributes:{POSITION:0},material:0,extensions:{KHR_materials_variants:{mappings:[]}}}]}],materials:[{}],accessors:[{bufferView:0,componentType:5126,count:3,type:'VEC3'}],bufferViews:[{buffer:0,byteLength:36}]};
 const encoded=new TextEncoder().encode(JSON.stringify(json)),length=Math.ceil(encoded.length/4)*4,bytes=new ArrayBuffer(28+length+36),view=new DataView(bytes);
 [0x46546c67,2,bytes.byteLength,length,0x4e4f534a].forEach((value,i)=>view.setUint32(i*4,value,true));new Uint8Array(bytes,20,length).fill(32);new Uint8Array(bytes,20,encoded.length).set(encoded);view.setUint32(20+length,36,true);view.setUint32(24+length,0x004e4942,true);[0,0,0,1,0,0,0,1,0].forEach((v,i)=>view.setFloat32(28+length+i*4,v,true));
 const geometry=parseGlb(bytes);assert.equal(geometry.triangleCount,1);assert.equal(geometry.parts[0].metallic,1);assert.equal(geometry.parts[0].roughness,1);
});
test('additive masked layers preserve locomotion and use an independent clock',()=>{
 const rest=name=>({name,translation:[0,0,0],rotation:[0,0,0,1],scale:[1,1,1]});
 const channel=(node,path,values)=>({node,path,times:[0,1],values,components:3});
 const base={name:'walk',duration:1,channels:[channel(0,'translation',[0,0,0,2,0,0])]},upper={name:'recoil',duration:1,channels:[channel(1,'translation',[0,0,0,0,2,0])]};
 const rig={nodes:[rest('root'),rest('spine')],parents:[-1,0],skins:[],animations:[base,upper]};
 const pose=sampleRigPose(rig,base,.5,{layers:[{clip:upper,time:.5,weight:.5,mode:'additive',bones:['spine']}]});assert.deepEqual(pose.nodes[0].translation,[1,0,0]);assert.deepEqual(pose.nodes[1].translation,[0,.5,0]);
 const graph={entry:'a',states:[{id:'a',clip:'walk',duration:1},{id:'b',clip:'walk',duration:1}],transitions:[{from:'a',to:'b',conditions:[],blend:0}],layers:[{clip:'recoil',mode:'additive',weight:.5,speed:2,offset:.25}],parameters:[]},owner={x:0,y:0,animatorGraph:graph};
 assert.deepEqual(inspectAnimatorGraph(graph),[]);const frame=stepAnimator(owner,.1);assert.equal(animatorPoseOptions(frame,rig.animations).layers[0].time,.45);
 graph.layers[0].mode='invalid';assert.ok(inspectAnimatorGraph(graph).length);
});

test('unused GLB with a safe space and parenthesized suffix does not invalidate web export',async()=>{
 const unused='assets/free/warlike/realistic-assets/model (1).glb';
 const fetcher=async url=>url.pathname.endsWith('runtime-files.json')?Response.json({files:['index.html',unused]}):new Response(await readFile(url));
 const result=await exportGamePackage({entities:[],mode:'3d',project:freshGameProject()},{fetcher});
 const entries=unzip(new Uint8Array(await result.blob.arrayBuffer()));assert.ok(entries.has('index.html'));assert.ok(!entries.has(unused));
 for(const invalid of ['../secret','assets/%2e%2e/secret','assets/a?b','assets/a#b','assets//file'])await assert.rejects(exportGamePackage({entities:[],mode:'3d',project:freshGameProject()},{fetcher:async()=>Response.json({files:[invalid]})}),/Manifest du runtime invalide/);
});

test('export does not fetch unreferenced realistic source textures or metadata',async()=>{
 const raw=['assets/free/warlike/realistic-assets/source/albedo.png','assets/free/warlike/realistic-assets/source/model.json','assets/free/warlike/realistic-assets/source/model.glb'];
 const result=await exportGamePackage({entities:[],mode:'3d',project:freshGameProject()},{fetcher:async url=>{if(url.pathname.endsWith('runtime-files.json'))return Response.json({files:['index.html',...raw]});assert.ok(!url.pathname.includes('/realistic-assets/'),'unused raw asset requested');return new Response(await readFile(url))}});
 const entries=unzip(new Uint8Array(await result.blob.arrayBuffer()));for(const name of raw)assert.ok(!entries.has(name));
});
