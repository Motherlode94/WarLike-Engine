import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
test('AN.14 animation Inspector exposes rest-pose diagnostics and batch transfer',()=>{
 const source=readFileSync(new URL('../js/ui/inspector.js',import.meta.url),'utf8');
 assert.match(source,/Diagnostiquer la pose de repos/);
 assert.match(source,/inspectHumanoidRestPose\(geometry.rig/);
 assert.match(source,/batchSelect.multiple=true/);
 assert.match(source,/retargetImportedHumanoidBatch\(staged,requests\)/);
 assert.match(source,/object.animationRig=staged.animationRig/);
});
