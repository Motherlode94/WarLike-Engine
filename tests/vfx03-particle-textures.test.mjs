import test from 'node:test';
import assert from 'node:assert/strict';
import {validParticleTexture,particleFlipbookFrame,particleTile,defaultParticleSystem,particleSystemSettings,spawnParticle,updateParticleAppearance} from '../js/core/particle-system.js';
import {activeParticleTextures} from '../js/core/fx-runtime.js';
const png='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLttAAAAABJRU5ErkJggg==';
test('particle textures are embedded bounded PNG only',()=>{
 assert.equal(validParticleTexture(png),png);for(const source of ['https://example.com/a.png','data:image/png;base64,AAAA','data:image/svg+xml;base64,AAAA',png.replace('AAAAEAAAAB','AAQAEAAAAB')])assert.equal(validParticleTexture(source),'');
 assert.equal(validParticleTexture('data:image/png;base64,'+'A'.repeat(1400000)),'');
});
test('flipbook lifetime, FPS and atlas UVs',()=>{
 const cfg=particleSystemSettings({...defaultParticleSystem(),textureDataUrl:png,tilesX:4,tilesY:2,flipbookCycles:2,flipbookStartFrame:1});
 assert.deepEqual([0,.125,.25,.5,1].map(a=>particleFlipbookFrame(cfg,a,1)),[1,3,5,1,0]);
 assert.equal(particleFlipbookFrame({...cfg,flipbookMode:'fps',flipbookFPS:10},.3,1),4);
 assert.deepEqual(particleTile(5,4,2,128,64),{x:32,y:32,w:32,h:32,uv:[32.5/128,32.5/64,31/128,31/64]});
 const p=spawnParticle(cfg,{x:0,y:0,z:100},'3d',()=>.5);assert.equal(p.renderFrame,1);p.age=p.life*.25;updateParticleAppearance(p);assert.equal(p.renderFrame,5);
});
test('texture budget is bounded per mode',()=>{const p=Array.from({length:20},(_,i)=>({mode:'3d',textureDataUrl:'fixture'+i}));assert.equal(activeParticleTextures(p,'3d').size,8);assert.equal(activeParticleTextures(p,'2d').size,0)});
