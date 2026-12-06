import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {animationScriptExamples,importAnimationScriptExample} from '../js/ui/project-create-browser.js';

test('AN.27 bundled editor sources match the tested animation examples',()=>{
 assert.equal(animationScriptExamples.length,3);
 for(const example of animationScriptExamples){
  assert.equal(example.source,readFileSync(new URL('../examples/animation/'+example.name,import.meta.url),'utf8'));
 }
});
test('AN.27 imports project-local scripts without overwriting existing records',()=>{
 const project={scripts:[]};
 for(const example of animationScriptExamples){
  const script=importAnimationScriptExample(project,example.name);
  assert.equal(script.folder,'Animation');assert.equal(script.language,'warscript');assert.equal(script.revision,1);
 }
 const before=structuredClone(project);
 assert.throws(()=>importAnimationScriptExample(project,animationScriptExamples[0].name),/existe déjà/);
 assert.throws(()=>importAnimationScriptExample(project,'unknown.wls'),/inconnu/);
 assert.deepEqual(project,before);
 const other={scripts:[]};importAnimationScriptExample(other,animationScriptExamples[0].name);
 assert.notEqual(other.scripts[0].id,project.scripts[0].id);
});
