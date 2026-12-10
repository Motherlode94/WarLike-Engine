import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile, readdir, mkdtemp, rm, writeFile, access} from 'node:fs/promises';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {planChanges} from '../scripts/ci-plan.mjs';
import {runSuites, runCommand, expandSuites} from '../scripts/ci-suites.mjs';

const root = new URL('../', import.meta.url);
const read = file => readFile(new URL(file, root), 'utf8');

test('PRs have exactly three automatic checks in one workflow', async () => {
  const automatic = [];
  for (const file of await readdir(new URL('.github/workflows/', root))) {
    const text = await read('.github/workflows/' + file);
    const triggers = text.match(/^on:\n([\s\S]*?)(?=^\S)/m)?.[1] || '';
    if (/^  pull_request:/m.test(triggers)) automatic.push(file);
  }
  assert.deepEqual(automatic, ['quality.yml']);
  const text = await read('.github/workflows/quality.yml');
  assert.deepEqual([...text.matchAll(/^  (\w+):\n(?=    name:)/gm)].map(m => m[1]), ['verify', 'browser', 'native']);
  assert.match(text, /cancel-in-progress: true/);
  assert.match(text, /cache: npm/);
  assert.equal((text.match(/run: npm run build:runtime/g) || []).length, 1);
  assert.equal((text.match(/playwright install chromium/g) || []).length, 1);
  assert.equal((text.match(/uses: actions\/download-artifact@v4/g) || []).length, 2);
  assert.match(text, /run: \/usr\/bin\/python3 -m unittest discover -s tests -p '\*_test\.py' -v/,
    'sandbox tests must launch an interpreter inside the read-only /usr mount, not the /opt tool cache');
  assert.match(text, /CI_BROWSER_WORKERS: '3'/);
  for (const repo of ['WarLike-Asset-Stores', 'WarLike-Library']) {
    assert.ok(text.includes(`repository: Motherlode94/${repo}`), `missing integration fixture: ${repo}`);
  }
});

test('every former automatic browser command is covered, with its environment', async () => {
  const suites = JSON.parse(await read('.github/ci-suites.json'));
  const key = (command, env = {}) => JSON.stringify([command, env]);
  const commands = new Set(suites.map(s => key(s.command, s.env)));
  assert.equal(commands.size, suites.length, 'duplicate acceptance command');
  for (const file of await readdir(new URL('.github/workflows/', root))) {
    if (['quality.yml', 'native-wasm.yml', 'bundle-free-models.yml', 'p6-stability.yml', 'optional-toolchain.yml', 'player-bundle.yml'].includes(file)) continue;
    const text = await read('.github/workflows/' + file);
    for (const match of text.matchAll(/\b(node scripts\/[\w./-]+\.mjs(?: --strict)?|npm run test:[\w:]+)\s*(?:$|\n)/gm)) {
      const command = match[1];
      if (/node scripts\/(build-|check-runtime-module-closure)/.test(command) || command === 'npm run test:export') continue;
      const env = command === 'npm run test:export:browser' ? {WARLIKE_EXPORT_BROWSER_OUTPUT_DIR: '.validation-tools/export-browser'} : {};
      assert.ok(commands.has(key(command, env)), `${file}: lost ${command}`);
    }
    // All targeted Node test files remain in the full npm test glob.
    for (const match of text.matchAll(/\btests\/[^\s]+\.test\.mjs/g)) assert.ok(!match[0].slice(6).includes('/'), match[0]);
  }
  for (const suite of suites) {
    assert.ok(['browser', 'native'].includes(suite.group));
    const file = suite.command.match(/^node (scripts\/[^ ]+)/)?.[1];
    if (file) await read(file);
  }
  assert.match(await read('package.json'), /node --test tests\/\*\.test\.mjs/);
  const workflow = await read('.github/workflows/quality.yml');
  for (const command of ['npm test', 'npm run typecheck', 'npm run test:export', 'tests/csharp-bridge-live.mjs', 'python3 -m unittest', 'cargo test', 'python python/warlike.py audit-glb']) assert.ok(workflow.includes(command), command);
});

test('change detection never skips integration for shared or unfamiliar modules', () => {
  assert.equal(planChanges(['docs/ci.md', 'README.md']).browser, false);
  for (const file of ['js/core/render-3d.js', 'assets/model.glb', 'scripts/test-x.mjs', '.github/workflows/quality.yml', 'future-format.bin', 'AGENTS.md', 'docs/page.js', 'package-lock.json']) {
    const plan = planChanges([file]);
    assert.equal(plan.browser, true, file);
  }
  assert.equal(planChanges(['rust/geometry-kernel/src/lib.rs']).rust, true);
  assert.equal(planChanges(['python/asset_audit.py']).audit, true);
  assert.equal(planChanges(['docs/ci.md'], true).native, true);
});

test('a failed suite stays failed while later suites still run and receive their environment', async () => {
  const results = await runSuites([
    {name: 'fail', command: 'exit 7'},
    {name: 'next', command: 'test "$CI_FIXTURE_VALUE" = yes', env: {CI_FIXTURE_VALUE: 'yes'}},
    {name: 'last', command: 'exit 0'},
  ], {quiet: true, concurrency: 2});
  assert.deepEqual(results.map(r => r.code), [7, 0, 0]);
});

test('a timeout kills a suite process group and allows the next suite to run', async () => {
  const results = await runSuites([
    {name: 'blocked', command: 'sleep 30 & wait', timeoutMs: 100},
    {name: 'next', command: 'exit 0'},
  ], {graceMs: 20, quiet: true, concurrency: 2});
  assert.equal(results[0].timedOut, true);
  assert.notEqual(results[0].code, 0);
  assert.equal(results[1].code, 0);
});

test('successful suites terminate leftover child processes', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'ci-runner-'));
  try {
    const result = await runCommand(`sleep 30 & echo $! > '${dir}/pid'`);
    assert.equal(result.code, 0);
    const pid = Number(await readFile(path.join(dir, 'pid'), 'utf8'));
    // kill() queues a signal; even SIGKILL need not have completed when it
    // returns. Wait for observed termination, not an arbitrary fixed sleep.
    // A zombie has exited and cannot serve requests, but its parent/init may
    // not have reaped it yet. A live child must still fail within this bound.
    const deadline = Date.now() + 2_000;
    let stat;
    do {
      stat = await readFile(`/proc/${pid}/stat`, 'utf8').catch(error => {
        if (error.code === 'ENOENT' || error.code === 'ESRCH') return '';
        throw error;
      });
      if (!stat || /\) [ZX] /.test(stat)) break;
      await delay(10);
    } while (Date.now() < deadline);
    assert.ok(!stat || /\) [ZX] /.test(stat), `Child still active after SIGKILL: ${stat}`);
  } finally { await rm(dir, {recursive: true, force: true}); }
});

const quote = value => "'" + String(value).replaceAll("'", "'\\''") + "'";
const exists = file => access(file).then(() => true, () => false);
async function waitForFile(file) {
  const deadline = Date.now() + 8_000;
  while (!(await exists(file))) {
    assert.ok(Date.now() < deadline, `No progress: ${file}`);
    await delay(10);
  }
}
const fixtureCode = `
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const [dir,id] = process.argv.slice(2);
const server = http.createServer((req,res) => res.end(id));
server.listen(0,'127.0.0.1',() => {
 fs.writeFileSync(path.join(dir,'start-'+id), JSON.stringify({port:server.address().port,pid:process.pid}));
 const deadline=Date.now()+10000;
 const timer=setInterval(() => {
  if(fs.existsSync(path.join(dir,'release-'+id))){clearInterval(timer);console.log('suite-'+id);server.close();}
  else if(Date.now()>deadline){clearInterval(timer);server.close();process.exitCode=1;}
 },10);
});
`;
async function makePoolFixture(dir) {
  const fixture = path.join(dir,'suite.cjs');
  await writeFile(fixture, fixtureCode);
  return Array.from({length:4}, (_,i) => ({name:'fixture-'+i, command:[process.execPath,fixture,dir,i].map(quote).join(' ')}));
}

test('two real HTTP suites overlap, preserve separate ports/logs and never exceed the worker limit', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'ci-pool-'));
  const suites = await makePoolFixture(dir);
  const report = path.join(dir,'report.json');
  const pending = runSuites(suites, {quiet:true, concurrency:2, report, logDir:path.join(dir,'logs')});
  try {
    await Promise.all([0,1].map(i=>waitForFile(path.join(dir,'start-'+i))));
    const first = await Promise.all([0,1].map(async i=>JSON.parse(await readFile(path.join(dir,'start-'+i),'utf8'))));
    assert.notEqual(first[0].port,first[1].port);
    assert.equal(await exists(path.join(dir,'start-2')),false,'a third suite exceeded the limit');
    await writeFile(path.join(dir,'release-0'),'');
    await waitForFile(path.join(dir,'start-2'));
    assert.equal(await exists(path.join(dir,'start-3')),false,'worker limit exceeded while second suite still active');
    await Promise.all([1,2,3].map(i=>writeFile(path.join(dir,'release-'+i),'')));
    const results=await pending;
    assert.deepEqual(results.map(r=>r.code),[0,0,0,0]);
    assert.equal(JSON.parse(await readFile(report,'utf8')).length,4);
    for(let i=0;i<results.length;i++) assert.equal((await readFile(results[i].logPath,'utf8')).trim(),'suite-'+i);
  } finally {
    await Promise.all([0,1,2,3].map(i=>writeFile(path.join(dir,'release-'+i),'')));
    await pending;
    await rm(dir,{recursive:true,force:true});
  }
});

test('cancellation stops active workers and marks every unstarted suite as failed', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'ci-cancel-'));
  const suites = await makePoolFixture(dir), wrapper = path.join(dir,'runner.mjs'), report=path.join(dir,'report.json');
  await writeFile(wrapper, `import {runSuites} from ${JSON.stringify(new URL('../scripts/ci-suites.mjs',import.meta.url).href)};\n` +
    `const results=await runSuites(${JSON.stringify(suites)},{quiet:true,concurrency:2,report:${JSON.stringify(report)}});\nprocess.exitCode=results.some(r=>r.code||r.cancelled)?1:0;\n`);
  const child=spawn(process.execPath,[wrapper],{stdio:'ignore'});
  const exited=once(child,'exit');
  try {
    await Promise.all([0,1].map(i=>waitForFile(path.join(dir,'start-'+i))));
    child.kill('SIGTERM');
    const [code]=await exited;
    assert.notEqual(code,0);
    const results=JSON.parse(await readFile(report,'utf8'));
    assert.equal(results.length,4);
    assert.ok(results.slice(0,2).every(r=>r.cancelled&&r.code));
    assert.ok(results.slice(2).every(r=>r.notStarted&&r.code===130));
    assert.equal(await exists(path.join(dir,'start-2')),false);
  } finally {
    child.kill('SIGKILL');
    await exited;
    await rm(dir,{recursive:true,force:true});
  }
});

test('every WarScript browser test joins the same pool exactly once', async () => {
  const manifest=JSON.parse(await read('.github/ci-suites.json'));
  const files=await readdir(new URL('scripts/',root));
  const suites=expandSuites(manifest,files);
  assert.ok(!suites.some(s=>s.command==='npm run test:ws:browser'));
  const commands=suites.filter(s=>s.parentCommand==='npm run test:ws:browser').map(s=>s.command);
  assert.deepEqual(commands,[
    'node scripts/test-ws22-save-browser.mjs',
    'node scripts/test-ws23-prefab-browser.mjs',
    'node scripts/test-ws24-events-browser.mjs',
    'node scripts/test-ws25-oop-browser.mjs',
    'node scripts/test-ws26-collections-browser.mjs',
  ]);
  assert.equal(new Set(suites.map(s=>s.command)).size,suites.length);
  assert.throws(()=>expandSuites(manifest,[]),/inventory is empty/);
});

test('parallel browser suites and their server helpers only bind dynamically allocated ports', async () => {
  const manifest=JSON.parse(await read('.github/ci-suites.json'));
  const suites=expandSuites(manifest.filter(s=>s.group==='browser'),await readdir(new URL('scripts/',root)));
  const queue=suites.map(s=>s.command.match(/^node (scripts\/[^ ]+)/)?.[1]).filter(Boolean);
  queue.push('scripts/test-exported-game-browser.mjs');
  const seen=new Set();
  while(queue.length){
    const file=queue.pop();if(seen.has(file))continue;seen.add(file);
    const source=await read(file);
    for(const match of source.matchAll(/\.listen\(\s*([^,)\n]+)/g)) assert.equal(match[1].trim(),'0',file+' binds a fixed port');
    for(const match of source.matchAll(/from\s*['"]\.\/([^'"]+\.mjs)['"]/g)) queue.push('scripts/'+match[1]);
  }
});
