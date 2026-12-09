import test from 'node:test';
import assert from 'node:assert/strict';
import {spriteTint2d,tintSpritePixels2d,multiplySpriteColor2d,normalizeSpriteTint2d,tintedSpriteImage2d} from '../js/core/sprite-animation-2d.js';
test('legacy neutral tint without mutating data, invalid values neutral, RGB multiplication preserves alpha',()=>{
 const o={color:'#94aacc',spriteRenderer2d:{opacity:.4}};const snapshot=JSON.stringify(o);
 assert.equal(spriteTint2d(o),'#ffffff');assert.equal(JSON.stringify(o),snapshot);
 assert.equal(normalizeSpriteTint2d('invalid'),'#ffffff');
 assert.equal(multiplySpriteColor2d('#80ff40','#ff8000'),'#808000');
 const source=new Uint8ClampedArray([200,100,50,128,255,255,255,0,12,34,56,255]);
 const pixels=source.slice();tintSpritePixels2d(pixels,'#ff8000');
 assert.deepEqual([...pixels],[200,50,0,128,255,128,0,0,12,17,0,255]);assert.equal(source[1],100);
 assert.deepEqual([...tintSpritePixels2d(source.slice(),'#ffffff')],[...source]);
 const image={complete:true,naturalWidth:16,naturalHeight:16};assert.equal(tintedSpriteImage2d(image,'#ffffff'),image);
});
