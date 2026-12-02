import test from 'node:test';
import assert from 'node:assert/strict';
import {resizeColliderRect,setColliderRect,opaqueBounds,hitColliderHandle} from '../js/core/collider-editor-2d.js';
import {colliderShape2d} from '../js/core/collider-shapes-2d.js';
test('resize platform collider independently from sprite transform',()=>{const o={x:10,y:20,w:128,h:128,collider2d:{enabled:true,shape:'box',width:0,height:0}};const s=colliderShape2d(o);assert.equal(hitColliderHandle(s,{x:74,y:20},1),'n');setColliderRect(o,'collider2d',resizeColliderRect(s,'n',0,92));assert.deepEqual([o.x,o.y,o.w,o.h],[10,20,128,128]);assert.deepEqual([o.collider2d.width,o.collider2d.height,o.collider2d.offsetY],[128,36,92]);assert.equal(colliderShape2d(o).y,112)});
test('native box collider edits size and offset',()=>{const o={x:0,y:0,w:128,h:128,boxCollider2d:{enabled:true,sizeX:128,sizeY:128}};setColliderRect(o,'boxCollider2d',{x:0,y:92,w:128,h:36});assert.equal(colliderShape2d(o).h,36);assert.equal(colliderShape2d(o).y,92)});
test('alpha fitting excludes transparent padding',()=>{const data=new Uint8ClampedArray(4*4*4);for(let x=0;x<4;x++)data[(12+x)*4+3]=255;assert.deepEqual(opaqueBounds(data,4,4),{x:0,y:.75,w:1,h:.25})});

test('moving an edited collider preserves sprite geometry and serialized offset',()=>{const o={x:10,y:20,w:128,h:128,collider2d:{enabled:true,shape:'box',width:128,height:36,offsetX:0,offsetY:92}};const before=colliderShape2d(o);setColliderRect(o,'collider2d',resizeColliderRect(before,'move',17,-9));assert.deepEqual([o.x,o.y,o.w,o.h],[10,20,128,128]);const saved=colliderShape2d(JSON.parse(JSON.stringify(o)));assert.equal(saved.x,before.x+17);assert.equal(saved.y,before.y-9);assert.equal(saved.w,before.w);assert.equal(saved.h,before.h)});
test('resize cannot invert collider dimensions',()=>{const r=resizeColliderRect({x:0,y:0,w:30,h:20},'nw',100,100);assert.equal(r.w,1);assert.equal(r.h,1)});
test('fully transparent image cannot produce an alpha-fit collider',()=>assert.equal(opaqueBounds(new Uint8ClampedArray(16),2,2),null));
