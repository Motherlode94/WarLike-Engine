import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {compileWarScript} from '../script-editor/warscript.js';
for(const name of ["PlatformerAdvancedMovement.wls","PlatformerFacingAnimator.wls"])test('GP.17 compiles '+name,()=>{const result=compileWarScript(readFileSync(new URL('../examples/gameplay/2d/'+name,import.meta.url),'utf8'));assert.equal(result.ok,true,JSON.stringify(result.diagnostics));});
