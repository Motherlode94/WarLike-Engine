// « Bas » 3D graphics level: no dynamic shadows, reduced render resolution, no bloom; a per-browser preference
// that never touches project data; other levels unchanged.
import test from 'node:test';
import assert from 'node:assert/strict';
import {GRAPHICS_LEVELS_3D,LOW_RESOLUTIONS_3D,renderQuality,setRenderQuality,loadRenderQuality,saveRenderQuality,resolvedGraphicsLevel3d,graphicsProfile3d,shadows3dEnabled,qualityRenderScale3d,levelPost3d,setSoftwareRenderer3d} from '../js/core/render-quality.js';

const memory=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),keys:()=>[...m.keys()]}};

test('« Bas » level: no 3D shadows, reduced resolution, no bloom; textures and tonemapping kept', () => {
 assert.deepEqual(Object.keys(GRAPHICS_LEVELS_3D),['low','legacy','high','ultra']);
 setRenderQuality({graphics3d:'low',shadows3d:true,lowResolution3d:.5});
 assert.equal(resolvedGraphicsLevel3d(),'low');assert.equal(graphicsProfile3d().post.enabled,false);assert.equal(graphicsProfile3d().toneMapping,1);
 assert.equal(shadows3dEnabled(),false,'no dynamic shadows even with « Ombres du soleil 3D » on');
 assert.equal(qualityRenderScale3d(),.5);
 assert.deepEqual(levelPost3d({enabled:true,bloom:true,bloomIntensity:.6,vignette:.2,contrast:1.1}),{enabled:true,bloom:false,bloomIntensity:0,vignette:.2,contrast:1.1},'volume colour grading kept, bloom dropped');
 setRenderQuality({lowResolution3d:.33});assert.equal(renderQuality.lowResolution3d,.5,'only the offered resolutions');
 assert.deepEqual(LOW_RESOLUTIONS_3D,[.5,.67,.75,1]);
});

test('other levels unchanged: shadows follow the option, full resolution, post untouched', () => {
 for(const level of ['legacy','high','ultra']){setRenderQuality({graphics3d:level,shadows3d:true});
  assert.equal(shadows3dEnabled(),true,level);assert.equal(qualityRenderScale3d(),1,level);const post={enabled:true,bloom:true,bloomIntensity:.5};assert.equal(levelPost3d(post),post,level)}
 setRenderQuality({graphics3d:'high',shadows3d:false});assert.equal(shadows3dEnabled(),false);
 setSoftwareRenderer3d(true);setRenderQuality({graphics3d:'auto'});assert.equal(resolvedGraphicsLevel3d(),'legacy','auto never picks Bas by itself');setSoftwareRenderer3d(false);
});

test('« Bas » is remembered by this browser (render quality key only), changed without reloading', () => {
 const storage=memory();setRenderQuality({graphics3d:'low',lowResolution3d:.67,shadows3d:true});assert.equal(saveRenderQuality(storage),true);
 assert.deepEqual(storage.keys(),['warlike.render.quality.v1'],'no project key written');
 setRenderQuality({graphics3d:'high',lowResolution3d:.75});loadRenderQuality(storage);
 assert.equal(renderQuality.graphics3d,'low');assert.equal(renderQuality.lowResolution3d,.67);assert.equal(qualityRenderScale3d(),.67);
 setRenderQuality({graphics3d:'ultra'});assert.equal(qualityRenderScale3d(),1,'switching back applies immediately');
 const old=memory();old.setItem('warlike.render.quality.v1',JSON.stringify({graphics3d:'high',shadows3d:true}));loadRenderQuality(old);
 assert.equal(renderQuality.graphics3d,'high');assert.equal(renderQuality.lowResolution3d,.67,'an older preference without the new field keeps working');
 setRenderQuality({graphics3d:'auto',shadows3d:true,lowResolution3d:.75});
});
