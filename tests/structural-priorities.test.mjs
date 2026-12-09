// ARCHITECTURE.md › Priorités structurelles is the checklist that lifts the genre freeze (WL-SCOPE-001).
// Keep it honest: six checkboxes; every file it cites exists; a checked priority names at least one
// browser test that a workflow runs; an unchecked one says what is missing.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync,existsSync} from 'node:fs';
const root=new URL('../',import.meta.url),read=f=>readFileSync(new URL(f,root),'utf8');
const doc=read('ARCHITECTURE.md'),section=doc.slice(doc.indexOf('## Priorités structurelles'),doc.indexOf('### Gel des nouveaux genres'));
const items=section.split(/\n(?=- \[[ x]\] \*\*)/).slice(1).map(text=>({checked:text.startsWith('- [x]'),number:Number(text.match(/\*\*(\d)\./)?.[1]),text}));
const workflows=readdirSync(new URL('.github/workflows/',root)).map(f=>read('.github/workflows/'+f));

test('six structural priorities, in order, as checkboxes',()=>{
 assert.deepEqual(items.map(i=>i.number),[1,2,3,4,5,6]);
});

test('every cited test, script and workflow exists',()=>{
 for(const {text} of items)for(const [,file] of text.matchAll(/`((?:tests|scripts)\/[\w.-]+\.mjs|js\/[\w/.-]+\.js)`/g))assert.ok(existsSync(new URL(file,root)),file);
 for(const {text} of items)for(const [,yml] of text.matchAll(/`([\w.-]+\.yml)`/g))assert.ok(existsSync(new URL('.github/workflows/'+yml,root)),yml);
});

test('a checked priority is validated by a browser test that CI runs; an open one says what is missing',()=>{
 for(const {checked,number,text} of items){
  if(!checked){assert.match(text,/Manque :/,'priority '+number+' must say what is missing');continue;}
  const browser=[...text.matchAll(/`scripts\/([\w.-]+-browser\.mjs)`/g)].map(m=>m[1]);
  assert.ok(browser.some(f=>workflows.some(w=>w.includes(f))),'priority '+number+' needs a browser test run in CI');
  assert.doesNotMatch(text,/Manque :/);
 }
});

test('the freeze is lifted only when every priority is checked (AGENTS.md › WL-SCOPE-001)',()=>{
 assert.match(read('AGENTS.md'),/Le gel est levé lorsque chaque priorité structurelle est cochée/);
 const open=items.filter(i=>!i.checked).map(i=>i.number);
 if(open.length)assert.match(read('AGENTS.md'),/Règle WL-SCOPE-001 : gel des nouveaux genres/,'freeze still in force while '+open.join(', ')+' are open');
});
