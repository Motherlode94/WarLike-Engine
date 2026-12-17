// 3D rendering fixes for the « Bas », « Élevé » and « Ultra » levels; « Classique » stays the old renderer.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseGlb} from '../js/assets/real-models-3d.js';
import {GRAPHICS_LEVELS_3D} from '../js/core/render-quality.js';
const glb=file=>{const b=readFileSync(new URL('../assets/free/kenney/'+file,import.meta.url));return b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)};

test('a fully rough, fully metallic material without a map is flagged as an export default',()=>{
 const tree=parseGlb(glb('nature-kit/tree-pinetalla.glb'));
 assert.ok(tree.parts.length>0);
 for(const part of tree.parts){assert.equal(part.metallic,1);assert.equal(part.roughness,1);assert.equal(part.exportDefaultMetal,true)}
 const truck=parseGlb(glb('car-kit/garbage-truck.glb'));
 assert.ok(truck.parts.every(p=>p.exportDefaultMetal!==true),'a real material choice (metallic 0) is not flagged');
});

test('the levels draw those materials as non-metal, except « Classique » (historical renderer)',()=>{
 for(const level of ['low','high','ultra'])assert.equal(GRAPHICS_LEVELS_3D[level].exportMetalAsPlastic,true,level);
 assert.equal(GRAPHICS_LEVELS_3D.legacy.exportMetalAsPlastic,undefined);
 const src=readFileSync(new URL('../js/core/viewport-3d-renderer.js',import.meta.url),'utf8');
 assert.match(src,/const exportMetalAsPlastic=graphicsProfile3d\(\)\.exportMetalAsPlastic;/);
 assert.match(src,/metallic:o\.materialMetallic\?\?\(part\.exportDefaultMetal&&exportMetalAsPlastic\?0:part\.metallic\)\?\?0/);
 assert.match(src,/exportDefaultMetal:part\.exportDefaultMetal===true/,'the flag survives the GPU mesh cache');
});

test('neutral sky light on shaded faces at « Élevé » / « Ultra » only',()=>{
 for(const level of ['high','ultra']){const p=GRAPHICS_LEVELS_3D[level];assert.ok(p.ambientNeutral>0&&p.ambientNeutral<1);assert.ok(p.ambientBoost>=1&&p.ambientBoost<1.5)}
 for(const level of ['low','legacy']){const p=GRAPHICS_LEVELS_3D[level];assert.equal(p.ambientNeutral,undefined);assert.equal(p.ambientBoost,undefined)}
 const src=readFileSync(new URL('../js/core/viewport-3d-renderer.js',import.meta.url),'utf8');
 assert.match(src,/gl\.uniform1f\(u\.ambientNeutral,level\.ambientNeutral\|\|0\);gl\.uniform1f\(u\.ambientBoost,level\.ambientBoost\|\|1\)/,'absent = 0 and 1: the historical light');
});
