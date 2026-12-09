import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {compileWarScript} from '../script-editor/warscript.js';
for(const name of ["RTSReserveRoster.wls","RTSReserveCardLabel.wls"])test('GP.09 compiles '+name,()=>{const result=compileWarScript(readFileSync(new URL('../examples/gameplay/3d/rts/'+name,import.meta.url),'utf8'));assert.equal(result.ok,true,JSON.stringify(result.diagnostics));});
