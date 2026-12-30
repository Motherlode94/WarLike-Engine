// Run after an authorized local import. Checks actual bytes with native engine APIs.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {warlikeOriginalModels3d} from '../js/assets/warlike-original-models.js';
import {parseGlb} from '../js/assets/real-models-3d.js';
import {prefab3d} from '../js/assets/catalog-3d.js';
import {sampleRigPose,deformGlbParts} from '../js/core/gltf-animation.js';
import {inspectAnimatorGraph} from '../js/core/animator-graph.js';
import {savePrefab,readPrefabs,instantiatePrefabHierarchy} from '../js/core/prefab-library.js';
import {gameRuntimeFiles,gameRuntimeModels} from '../js/core/game-build.js';
const root=new URL('../',import.meta.url),models=warlikeOriginalModels3d.filter(a=>a.pack==='tactical-pack');
assert.equal(models.length,28,'Import the real TP09 archive before this check (23 GLBs + 5 composite variants)');
const families={},results=[];let clips=0;
for(const [i,asset] of models.entries()){
 const raw=readFileSync(new URL(asset.url,root));assert.equal(createHash('sha256').update(raw).digest('hex'),asset.sha256,asset.id);
 const g=parseGlb(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.length));
 assert.ok(g.triangleCount>0);assert.ok(g.parts.every(p=>p.vertices.every(Number.isFinite)));
 assert.deepEqual(g.rig?.animations.map(a=>a.name)||[],asset.animationClips);
 for(let k=0;k<3;k++)assert.ok(Math.abs(g.normalizedSize[k]-asset.normalizedSize[k])<1e-5,asset.id+' dimensions');
 const native=JSON.parse(readFileSync(new URL(asset.nativePrefabUrl,root)));
 assert.deepEqual(native,asset.nativePrefab);assert.deepEqual(inspectAnimatorGraph(native.components.animatorGraph),[]);
 const entity=prefab3d(asset.id,100+i,100,200);assert.equal(entity.model3dId,asset.id);assert.equal(entity.collision3d,false);assert.equal(entity.collider3d.enabled,false);
 if(asset.variantOf){const made=instantiatePrefabHierarchy(asset.nativePrefab,900+i*20,100,200);assert.equal(made.entities.length,asset.nativePrefab.nodes.length,asset.id+' hierarchy');assert.ok(made.entities.slice(1).every(e=>e.parentId===made.rootId&&e.socket3d?.targetId===made.rootId&&e.socket3d?.carry?.joint),asset.id+' equipment anchored')}
 for(const c of g.rig.animations){for(const t of [0,.15,.5])assert.ok(deformGlbParts(g,sampleRigPose(g.rig,c,t)).every(p=>p.every(Number.isFinite)),asset.id+' '+c.name);clips++}
 const values=new Map(),storage={getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)};
 const saved=savePrefab(entity,storage,{mode:'3d'}),reopened=readPrefabs(storage).find(p=>p.id===saved.id);
 const instance=instantiatePrefabHierarchy(reopened,500);assert.equal(instance.entities[0].model3dId,asset.id);assert.deepEqual(instance.entities[0].animatorGraph,entity.animatorGraph);
 // Composite variants share the Modern Infantry GLB, so the candidate file list is deduplicated.
 const data={project:{scenes:[{entities:[entity]}]}},files=[...new Set(models.map(a=>a.url.slice(2)))];
 assert.deepEqual(gameRuntimeModels(data).map(a=>a.id),[asset.id]);assert.deepEqual(gameRuntimeFiles(files,data),[asset.url.slice(2)]);
 families[asset.tacticalFamily]=(families[asset.tacticalFamily]||0)+1;
 results.push({id:asset.id,triangles:g.triangleCount,clips:g.rig.animations.length,parts:g.parts.length,materialWarnings:g.materialWarnings});
}
assert.equal(clips,144);assert.deepEqual(families,{Characters:12,Aircraft:7,Ground:8,Mechas:1});
console.log(JSON.stringify({status:'PASS',models:models.length,nativePrefabs:models.length,clips,families,checks:['SHA256','native geometry','dimensions','finite sampled poses','native prefab instantiation','prefab persistence','export dependencies'],visualCertification:false,results},null,2));
