import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {ENGINE_VERSION} from '../js/core/engine-version.js';

test('the displayed editor version is the package version',async()=>{
  const pkg=JSON.parse(await readFile(new URL('../package.json',import.meta.url),'utf8'));
  const lock=JSON.parse(await readFile(new URL('../package-lock.json',import.meta.url),'utf8'));
  assert.equal(ENGINE_VERSION,pkg.version);
  assert.equal(lock.version,pkg.version);
  assert.equal(lock.packages[''].version,pkg.version);
});
test('the hub no longer hard-codes a version and saves record the editor version',async()=>{
  const hub=await readFile(new URL('../js/ui/simple-hub.js',import.meta.url),'utf8'),core=await readFile(new URL('../js/core/project-hub.js',import.meta.url),'utf8');
  assert.ok(!/3\.0\.0-beta\.7\.3/.test(hub));
  assert.match(hub,/project\.editorVersion\|\|'—'/);
  assert.match(core,/editorVersion:ENGINE_VERSION/);
});
