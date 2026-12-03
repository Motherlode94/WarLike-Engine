import test from 'node:test';
import assert from 'node:assert/strict';
import {slimeQuestScripts} from '../script-editor/slime-quest-scripts.js';
import {compileWarScript} from '../script-editor/warscript.js';
import {applyScriptSave} from '../script-editor/core.js';
for(const [i,s] of slimeQuestScripts.entries())test('Slime Quest: '+s.name+' compiles and imports',()=>{const p=compileWarScript(s.source);assert.equal(p.ok,true,JSON.stringify(p.diagnostics));const project={scripts:[]};const result=applyScriptSave(project,{script:{id:'qa-'+i,name:s.name,source:s.source},baseRevision:0});assert.equal(result.ok,true);assert.equal(project.scripts[0].source,s.source);assert.equal(project.scripts[0].language,'warscript')});
