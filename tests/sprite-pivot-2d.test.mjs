import test from 'node:test';
import assert from 'node:assert/strict';
import {spritePivot2d,visiblePivot2d,spriteCenterOffset2d} from '../js/core/sprite-pivot-2d.js';
test('legacy pivot stays centered',()=>assert.deepEqual(spritePivot2d({x:0,y:0,w:100,h:100}),{x:50,y:50}));
test('visible center ignores transparent padding',()=>{const a=new Uint8ClampedArray(64);for(let x=0;x<4;x++)a[(12+x)*4+3]=255;assert.deepEqual(visiblePivot2d(a,4,4),{x:.5,y:.875})});
test('body center offset agrees with rotated sprite',()=>{const d=spriteCenterOffset2d({x:0,y:0,w:100,h:100,rotation:90,spriteRenderer2d:{pivotX:.5,pivotY:1}});assert.ok(Math.abs(d.x-50)<1e-8);assert.ok(Math.abs(d.y-50)<1e-8)});
