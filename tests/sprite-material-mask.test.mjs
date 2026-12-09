import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeSpriteMaterials2d,recolorSpritePixels2d,setSpriteMaterialColor2d} from '../js/core/sprite-animation-2d.js';
const config={encoding:'rgb-slot-weights',slots:[{channel:'r',id:'uniform',default:'#808080'},{channel:'g',id:'helmet',default:'#808080'}]};
test('RGB material slots recolor independently, preserve shadows, alpha and untouched pixels',()=>{
 const pixels=Uint8ClampedArray.from([128,128,128,255,64,64,64,128,128,128,128,255,30,40,50,255]);
 const mask=Uint8ClampedArray.from([255,0,0,255,255,0,0,128,0,255,0,255,0,0,0,0]);
 const original=pixels.slice(),m={...config,colors:{uniform:'#ff0000'}};
 recolorSpritePixels2d(pixels,mask,m);
 assert.deepEqual([...pixels],[255,0,0,255,128,0,0,128,128,128,128,255,30,40,50,255]);
 assert.deepEqual(recolorSpritePixels2d(original.slice(),mask,config),original);
 const other=original.slice();recolorSpritePixels2d(other,mask,{...config,colors:{helmet:'#0000ff'}});
 assert.deepEqual([...other.slice(8,12)],[0,0,255,255]);assert.deepEqual(other.slice(0,8),original.slice(0,8));
});
test('material overrides are independent, invalid channels and IDs rejected',()=>{
 const a={spriteRenderer2d:{materialMask:structuredClone(config)}},b=structuredClone(a);
 assert.equal(setSpriteMaterialColor2d(a,'uniform','#123456'),true);assert.equal(b.spriteRenderer2d.materialMask.colors,undefined);
 assert.equal(setSpriteMaterialColor2d(a,'missing','#000000'),false);
 assert.equal(normalizeSpriteMaterials2d({...config,slots:[...config.slots,{channel:'r',id:'other',default:'#ffffff'}]}),null);
});
