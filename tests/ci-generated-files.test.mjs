// WL-CI-001: the CI never makes two pull requests edit the same place. The player bundle is generated (one
// minified line) and only main stores it; workflows name no feature branch; every job that installs the
// project rebuilds the bundle before testing, so a pull request is tested with the bundle of its own sources.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readdir,readFile} from 'node:fs/promises';

const folder=new URL('../.github/workflows/',import.meta.url);
const workflows=async()=>Promise.all((await readdir(folder)).filter(f=>/\.ya?ml$/.test(f)).map(async f=>[f,await readFile(new URL(f,folder),'utf8')]));

test('WL-CI-001: no workflow lists a feature branch', async () => {
 for(const [file,text] of await workflows()){
  for(const m of text.matchAll(/refs\/heads\/([\w./-]+)/g))assert.equal(m[1],'main',file+' names the branch '+m[1]);
  for(const m of text.matchAll(/^\s*branches:\s*\[([^\]]*)\]/gm))assert.deepEqual(m[1].split(',').map(s=>s.trim()).filter(Boolean),['main'],file+': branches '+m[1]);
  assert.doesNotMatch(text,/^\s*branches:\s*\n\s*-\s*(?!main\b)/m,file+' lists a branch other than main');
  for(const m of text.matchAll(/git push origin ([^\s;]+)/g))assert.equal(m[1],'HEAD:main',file+' pushes to '+m[1]);
 }
});

test('WL-CI-001: every job that installs the project rebuilds the player bundle first', async () => {
 for(const [file,text] of await workflows())if(/npm (install|ci)\b/.test(text))assert.match(text,/npm run build:runtime/,file+' tests without rebuilding the bundle');
});

test('WL-CI-001: a pull request that commits the bundle is stopped with the fix to apply', async () => {
 const text=await readFile(new URL('player-bundle.yml',folder),'utf8');
 assert.match(text,/git diff --quiet "origin\/\$\{\{ github\.base_ref \}\}\.\.\.HEAD" -- js\/runtime\/player\.bundle\.js/);
 assert.match(text,/git checkout origin\/\$\{\{ github\.base_ref \}\} -- js\/runtime\/player\.bundle\.js/);
 assert.match(text,/fetch-depth: 0/);
 const attributes=await readFile(new URL('../.gitattributes',import.meta.url),'utf8');assert.match(attributes,/^js\/runtime\/player\.bundle\.js .*linguist-generated=true/m);
});

// An unquoted value that contains ": " is invalid YAML: GitHub rejects the whole file and the job never starts.
test('workflows: a value on one line that contains ": " is quoted', async () => {
 for(const [file,text] of await workflows())text.split(/\r?\n/).forEach((line,i)=>{
  const value=line.match(/^\s*(?:- )?(?:name|run|if|uses|group|path):\s+(.*)$/)?.[1];
  if(value&&!/^['"|>#]/.test(value))assert.doesNotMatch(value.replace(/\s#.*$/,''),/:\s/,file+':'+(i+1)+' needs quotes around: '+value);
 });
});
