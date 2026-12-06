import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {compileWarScript} from '../script-editor/warscript.js';
for(const name of ["RTSUnitHealth.wls","RTSMoraleCover.wls"])test('GP.03 compiles '+name,()=>{const result=compileWarScript(readFileSync(new URL('../examples/gameplay/3d/rts/'+name,import.meta.url),'utf8'));assert.equal(result.ok,true,JSON.stringify(result.diagnostics));});
