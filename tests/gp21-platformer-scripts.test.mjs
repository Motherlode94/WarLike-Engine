import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {compileWarScript} from '../script-editor/warscript.js';
for(const name of ["PlatformerInventory.wls","PlatformerSpecialPickup.wls","PlatformerLockedGate.wls"])test('GP.21 compiles '+name,()=>{const result=compileWarScript(readFileSync(new URL('../examples/gameplay/2d/'+name,import.meta.url),'utf8'));assert.equal(result.ok,true,JSON.stringify(result.diagnostics));});
