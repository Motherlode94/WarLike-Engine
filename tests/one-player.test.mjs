import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
test('WARLIKE ONE starts with the official training scene and city',async()=>{
 globalThis.__WARLIKE_RUNTIME__=true;
 const {oneDefinition}=await import('../js/core/warlike-one-scene.js');
 const data=await oneDefinition();
 const snapshot=JSON.parse(readFileSync(new URL('../examples/warlike-one/warlike-one.scene.json',import.meta.url)));
 const scene=data.project.scenes.find(s=>s.id===data.project.startupSceneId);
 assert.equal(data.mode,'3d');
 assert.equal(scene.entities.length,273);
 assert.deepEqual(scene.entities.map(o=>o.name),snapshot.entities.map(o=>o.name));
 assert.equal(scene.entities.filter(o=>o.tags?.includes('warlike-one-persona')).length,17);
 assert.equal(scene.entities.filter(o=>o.playable3d).length,1);
});
