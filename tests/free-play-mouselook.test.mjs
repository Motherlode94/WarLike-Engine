import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {viewport3dSource} from './viewport-3d-source.mjs';
const source=viewport3dSource();
test('FPS/TPS mouse rotation has an unlocked pointer path and play-only guard',()=>{
 assert.match(source,/canvas\.addEventListener\('pointermove',e=>\{if\(document\.pointerLockElement!==canvas\)applyMouseLook\(e\)/);
 assert.match(source,/const shouldMouseLook=\(\)=>state\.playing/);
 assert.match(source,/!companyController\(state\.entities\)/);
 assert.match(source,/view3d\.yaw-=dx\*sensitivity/);
});
test('left click fires, right click aims, and free-look is not tied to a click',()=>{
 assert.match(source,/if\(isFps\(\)\)\{if\(e\.button===0\)\{e\.preventDefault\(\);fpsFiring=true;shootFps\(\)/);
 assert.match(source,/else if\(e\.button===2\)\{e\.preventDefault\(\);fpsAiming=true/);
 assert.match(source,/fpsFiring\|\|input\.has\('f'\)/);
 assert.doesNotMatch(source,/fpsMouseDown/);
 assert.match(source,/canvas\.requestPointerLock\(\)/);
 assert.match(source,/\(e\.button===0\|\|e\.button===2\)\&\&shouldMouseLook\(\)/);
 assert.match(source,/pending\?\.catch\?\.\(\(\)=>\{\}\)/);
 assert.match(source,/document\.pointerLockElement===canvas\)document\.exitPointerLock/);
});
