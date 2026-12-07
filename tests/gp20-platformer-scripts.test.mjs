import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {compileWarScript} from '../script-editor/warscript.js';
for(const name of ["PlatformerMovingPlatform.wls","PlatformerTimedTrap.wls","PlatformerSwitch.wls"])test('GP.20 compiles '+name,()=>{const result=compileWarScript(readFileSync(new URL('../examples/gameplay/2d/'+name,import.meta.url),'utf8'));assert.equal(result.ok,true,JSON.stringify(result.diagnostics));});
