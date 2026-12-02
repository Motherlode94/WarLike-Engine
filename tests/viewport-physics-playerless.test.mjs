import test from 'node:test';
import assert from 'node:assert/strict';
import {viewport3dSource} from './viewport-3d-source.mjs';
const source=viewport3dSource();
test('3D Play always updates physics and cloth, with or without a playable actor',()=>{
 const start=source.indexOf('const update3dPlay=dt=>{'),body=source.slice(start,source.indexOf('\n };',start));
 assert.ok(body.includes('stepPhysics3d(state.entities,dt)'));
 assert.ok(body.includes('stepRapierScene(vp.physicsSession,fixed)'));
 assert.ok(body.includes('stepCloth3d(state.entities,dt)'));
 assert.ok(!/playableActor/.test(body),'no player object is required to simulate the scene');
 assert.equal((body.match(/return/g)||[]).length,1,'only the paused-game guard returns early');
});
