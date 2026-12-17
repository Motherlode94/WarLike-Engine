import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {viewport3dSource} from './viewport-3d-source.mjs';
const source=viewport3dSource();
test('Play mouse rotation has an unlocked pointer path and play-only guard',()=>{
 assert.match(source,/canvas\.addEventListener\('pointermove',e=>\{if\(document\.pointerLockElement!==canvas\)applyMouseLook\(e\)/);
 assert.match(source,/const shouldMouseLook=\(\)=>implicitPlayerBehaviors\(\)&&state\.playing/);
 assert.match(source,/!!playableActor\(state\.entities\)&&!activeSceneCamera\(state\.entities\)/);
 assert.match(source,/view3d\.yaw-=dx\*sensitivity/);
});
test('a click captures the pointer for mouse look, and free-look is not tied to a click',()=>{
 assert.doesNotMatch(source,/fpsMouseDown/);
 assert.match(source,/canvas\.requestPointerLock\(\)/);
 assert.match(source,/\(e\.button===0\|\|e\.button===2\)\&\&shouldMouseLook\(\)/);
 assert.match(source,/pending\?\.catch\?\.\(\(\)=>\{\}\)/);
 assert.match(source,/document\.pointerLockElement===canvas\)document\.exitPointerLock/);
});
