import test from 'node:test';
import assert from 'node:assert/strict';
import {drawCameraBackground2d,defaultSceneCamera2d} from '../js/core/scene-camera-2d.js';
test('legacy cameras retain transparent clear',()=>{assert.equal(drawCameraBackground2d(null,{camera2d:{}},800,600),false);assert.equal(defaultSceneCamera2d().backgroundMode,'legacy')});
test('solid background uses requested color and viewport',()=>{const calls=[],ctx={save(){},restore(){},fillRect(...a){calls.push([this.fillStyle,...a])}};assert.equal(drawCameraBackground2d(ctx,{camera2d:{backgroundMode:'solid',backgroundColor:'#123456'}},800,600),true);assert.deepEqual(calls,[['#123456',0,0,800,600]])});
test('gradient uses top and bottom colors',()=>{const stops=[],g={addColorStop(...a){stops.push(a)}},ctx={save(){},restore(){},fillRect(){},createLinearGradient(...a){assert.deepEqual(a,[0,0,0,600]);return g}};assert.equal(drawCameraBackground2d(ctx,{camera2d:{backgroundMode:'gradient',backgroundColor:'#112233',backgroundBottomColor:'#abcdef'}},800,600),true);assert.deepEqual(stops,[[0,'#112233'],[1,'#abcdef']])});
