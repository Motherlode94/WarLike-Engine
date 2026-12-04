import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
test('Tactical Pack importer protects existing catalog, paths, binaries and redistribution evidence',()=>{
 const run=spawnSync('python3',[new URL('./test_tactical_pack_import.py',import.meta.url).pathname],{encoding:'utf8'});
 assert.equal(run.status,0,run.stdout+run.stderr);
});
