import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseGlb,getTextureImage} from '../js/assets/real-models-3d.js';
test('mechanical Tactical Pack parts share one embedded image and decode it once',async()=>{
 const raw=readFileSync(new URL('../assets/free/warlike/tactical-pack/military-combat-bipedal-mecha.glb',import.meta.url));
 const g=parseGlb(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.length));
 const textures=g.parts.map(p=>p.texture).filter(Boolean);assert.ok(textures.length>10);
 assert.equal(new Set(textures).size,1,'multipart model must not copy its multi-megabyte PNG per part');
 const previous=globalThis.createImageBitmap;let decoded=0;
 globalThis.createImageBitmap=async blob=>{decoded++;return {bytes:blob.size}};
 try{const images=await Promise.all(textures.map(getTextureImage));assert.equal(decoded,1);assert.equal(new Set(images).size,1)}
 finally{if(previous===undefined)delete globalThis.createImageBitmap;else globalThis.createImageBitmap=previous}
});
