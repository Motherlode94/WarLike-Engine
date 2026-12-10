import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile, readdir, mkdtemp, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {planChanges} from '../scripts/ci-plan.mjs';
import {runSuites, runCommand, selectShard, parseShard} from '../scripts/ci-suites.mjs';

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
  assert.deepEqual([...text.matchAll(/^  (\w+):\n(?=    name:)/gm)].map(m => m[1]), ['verify', 'browser_lot', 'browser', 'native']);
  // `browser` stays the single required browser check: it only aggregates the parallel lots.
  assert.match(text, /^  browser:\n    name: Browser acceptance\n    needs: \[verify, browser_lot\]\n/m);
  assert.match(text, /test "\$LOTS" = success/);
  assert.match(text, /fail-fast: false/);
  assert.match(text, /node scripts\/ci-suites\.mjs browser --shard \$\{\{ matrix\.lot \}\}\/\$\{\{ strategy\.job-total \}\}/);
  assert.match(text, /name: browser-acceptance-evidence-\$\{\{ matrix\.lot \}\}/);
  // Suites that read external checkouts must receive them in the lots (store-library-engine).
  for (const [repo, folder] of [['Motherlode94/WarLike-Asset-Stores', 'p05e-store'], ['Motherlode94/WarLike-Library', 'p05e-library']])
    assert.match(text, new RegExp(`repository: ${repo}\\n(?:\\s+#.*\\n)*\\s+ref: [0-9a-f]{40}\\n\\s+path: \\.validation-tools/${folder}`), repo);
  assert.match(text, /cancel-in-progress: true/);
  assert.match(text, /cache: npm/);
  assert.equal((text.match(/run: npm run build:runtime/g) || []).length, 1);
  assert.equal((text.match(/playwright install chromium/g) || []).length, 1);
  assert.equal((text.match(/uses: actions\/download-artifact@v4/g) || []).length, 2);
  assert.match(text, /run: \/usr\/bin\/python3 -m unittest discover -s tests -p '\*_test\.py' -v/,
    'sandbox tests must launch an interpreter inside the read-only /usr mount, not the /opt tool cache');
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
  ], {quiet: true});
  assert.deepEqual(results.map(r => r.code), [7, 0]);
});

test('a timeout kills a suite process group and allows the next suite to run', async () => {
  const results = await runSuites([
    {name: 'blocked', command: 'sleep 30 & wait', timeoutMs: 100},
    {name: 'next', command: 'exit 0'},
  ], {graceMs: 20, quiet: true});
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

test('browser lots partition every suite exactly once', async () => {
  const suites = JSON.parse(await read('.github/ci-suites.json')).filter(s => s.group === 'browser');
  const workflow = await read('.github/workflows/quality.yml');
  const lots = workflow.match(/lot: \[([\d, ]+)\]/)[1].split(',').map(Number);
  assert.deepEqual(lots, lots.map((_, i) => i + 1), 'lots are numbered 1..n');
  const seen = lots.flatMap(lot => selectShard(suites, lot, lots.length));
  assert.equal(seen.length, suites.length, 'no suite lost or duplicated');
  assert.deepEqual(new Set(seen.map(s => s.command + JSON.stringify(s.env || {}))).size, suites.length);
  for (const lot of lots) assert.ok(selectShard(suites, lot, lots.length).length > 0, `lot ${lot} is empty`);
  assert.deepEqual(parseShard('2/6'), {index: 2, total: 6});
  assert.deepEqual(parseShard(undefined), {index: 1, total: 1});
  assert.throws(() => selectShard(suites, 7, 6));
  assert.throws(() => parseShard('6'));
});
