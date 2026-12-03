import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {viewport3dSource} from './viewport-3d-source.mjs';
const source=viewport3dSource();
test('3D shader handles non-uniform scales correctly',()=>{
 // iScale is uScale, or the per-instance scale when the mesh is drawn instanced.
 assert.match(source,/aNormal\/max\(abs\(iScale\),vec3\(\.0001\)\)/);assert.match(source,/iScale=uScale/);assert.match(source,/iScale=aInstScale/);
});
test('3D shader maps HDR lighting into display output with gamma conversion',()=>{
 // Legacy Reinhard kept for the 'Classique' level; ACES filmic for Élevé/Ultra.
 assert.match(source,/exposed\/\(vec3\(1\.\)\+exposed\)/);
 assert.match(source,/\(aces\*\(2\.51\*aces\+\.03\)\)\/\(aces\*\(2\.43\*aces\+\.59\)\+\.14\)/);
 assert.match(source,/vec3\(1\.\/2\.2\)/);
});
test('3D renderer handles two-sided mesh faces',()=>{
 assert.match(source,/if\(!gl_FrontFacing(&&!uFoliage)?\)normal=-normal/);
 assert.match(source,/gl\.disable\(gl\.CULL_FACE\)/);
});
