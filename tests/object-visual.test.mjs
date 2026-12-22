import test from 'node:test';
import assert from 'node:assert/strict';
import {hasObjectMesh3d,hasObjectSprite2d} from '../js/core/object-visual.js';
import {haloDiscs,defaultHalo} from '../js/core/effect-renderers.js';
const base=()=>({id:1,type:'object',name:'Object',x:0,y:0,w:64,h:64,depth3d:64,color:'#8195ef',visible:true});
test('standalone components never gain a cube; their scene data and effects are retained',()=>{
 for(const field of ['halo','sceneCamera3d','cameraRig','lightType','audioEnabled','particleSystem','lineRenderer','trailRenderer','textMesh','volume','sky','weather','audioReverbZone','videoPlayer']){
  const object={...base(),[field]:field==='halo'?defaultHalo():field==='audioEnabled'?true:{}},before=structuredClone(object);
  assert.equal(hasObjectMesh3d(object),false,field);assert.deepEqual(object,before);
 }
 const halo={...base(),halo:defaultHalo()};assert.equal(haloDiscs([halo],'3d').length,1);assert.equal(halo.visible,true);
});
test('intentional primitives and models remain visible even when carrying scripts and effects',()=>{
 for(const props of [{assetId:'primitive-cube'},{assetId:'primitive-sphere'},{model3dId:'local-model'}]){const object={...base(),...props,halo:defaultHalo(),scripts:['logic'],warScripts:[{scriptId:'logic',source:'Update(){}'}]};assert.equal(hasObjectMesh3d(object),true)}
});
test('legacy bare boxes retain their Scene and Game geometry without migration',()=>{
 const object={...base(),scripts:['manager'],customUnknown:{keep:true}},before=JSON.stringify(object);assert.equal(hasObjectMesh3d(object),true);assert.equal(JSON.stringify(object),before);
 const hidden={...base(),visible:false,sceneCamera3d:{}};assert.equal(hasObjectMesh3d(hidden),false);assert.equal(hasObjectMesh3d({...base(),assetId:'primitive-cube',visible:false}),true,'Inspector retains material controls for hidden real meshes');
});

test('helper bounds do not intercept a real model or become a placement cube',async()=>{
 const {pickEntity3d}=await import('../js/core/viewport-3d-picking.js'),{sceneCamera3d}=await import('../js/core/viewport-3d-shared.js');const helper={...base(),x:-32,y:100,halo:defaultHalo()},cube={...base(),id:2,type:'mesh3d',x:-32,y:-32,assetId:'primitive-cube'},camera=sceneCamera3d([0,.5,0],0,0,6);assert.equal(pickEntity3d([helper,cube],{x:400,y:300,w:800,h:600},camera)?.id,2);assert.equal(pickEntity3d([helper],{x:400,y:300,w:800,h:600},camera),null);
});

test('standalone 2D effects get no base rectangle; explicit sprites and old coloured objects survive',()=>{
 for(const field of ['halo','lineRenderer','trailRenderer','particleSystem','particleSystemForceField','audioReverbZone','videoPlayer','textMesh'])assert.equal(hasObjectSprite2d({...base(),[field]:{enabled:false}}),false,field);
 for(const props of [{spriteDataUrl:'data:image/png;base64,fixture'},{spriteRenderer2d:{enabled:true,opacity:1}},{assetId:'sprite-fixture'},{water2d:{enabled:true}}])assert.equal(hasObjectSprite2d({...base(),...props,halo:defaultHalo()}),true);
 assert.equal(hasObjectSprite2d(base()),true);
 const defaults={...base(),audioEnabled:false,lightType:null,halo:null};assert.equal(hasObjectMesh3d(defaults),true);assert.equal(hasObjectSprite2d(defaults),true);
});

test('empty transforms stay meshless after renaming or reloading, without hiding explicit models',()=>{
 const empty={...base(),visible:false,collision3d:false,solid2d:false,solid3d:false,name:'Squad',scripts:['manager']};
 assert.equal(hasObjectMesh3d(JSON.parse(JSON.stringify(empty))),false);
 assert.equal(hasObjectSprite2d(empty),false);
 assert.equal(hasObjectMesh3d({...empty,assetId:'primitive-cube'}),true);
 assert.equal(hasObjectMesh3d({...empty,visible:true}),true);
});
