import {spawn} from 'node:child_process';
import {openSync, closeSync} from 'node:fs';
import {readFile, readdir, mkdir, writeFile, appendFile, rename} from 'node:fs/promises';
import {availableParallelism} from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

// A process group confines timeout/cancellation cleanup to this suite's servers
// and browsers. Per-suite logs keep concurrent output separate.
export function runCommand(command, {env = {}, timeoutMs = 600_000, graceMs = 5_000, logPath} = {}) {
  return new Promise(resolve => {
    const log = logPath ? openSync(logPath, 'w') : undefined;
    const child = spawn('bash', ['-e', '-o', 'pipefail', '-c', command], {
      detached: true, stdio: log === undefined ? 'inherit' : ['ignore', log, log],
      env: {...process.env, ...env},
    });
    if (log !== undefined) closeSync(log);
    let timedOut = false, cancelled = false, killTimer, finished = false;
    const kill = signal => {if (!child.pid) return; try { process.kill(-child.pid, signal); } catch (e) { if(e.code !== 'ESRCH') throw e; }};
    const stop = () => { kill('SIGTERM'); clearTimeout(killTimer); killTimer = setTimeout(() => kill('SIGKILL'), graceMs); };
    const timer = setTimeout(() => { timedOut = true; stop(); }, timeoutMs);
    const cancel = () => { cancelled = true; stop(); };
    process.once('SIGTERM', cancel);
    process.once('SIGINT', cancel);
    const finish = result => {
      if (finished) return;
      finished = true;
      clearTimeout(timer); clearTimeout(killTimer);
      process.removeListener('SIGTERM', cancel); process.removeListener('SIGINT', cancel);
      kill('SIGKILL');
      resolve({...result, timedOut, cancelled});
    };
    child.once('error', error => finish({code: 1, error: error.message}));
    child.once('exit', (code, signal) => finish({code: code ?? 1, signal}));
  });
}

// The legacy wrapper remains available for manual diagnosis. In the shared pool,
// each WS script gets its own slot instead of holding one slot for the whole lot.
export function expandSuites(suites, scriptFiles) {
  return suites.flatMap(suite => {
    if (suite.command !== 'npm run test:ws:browser') return [suite];
    const files = scriptFiles.filter(file => /^test-ws\d+-[a-z0-9-]+-browser\.mjs$/.test(file)).sort();
    if (!files.length) throw Error('WarScript browser test inventory is empty');
    return files.map(file => ({
        ...suite, name: file, command: `node scripts/${file}`, parentCommand: suite.command, timeoutMs: 600_000,
      }));
  });
}

export async function runSuites(suites, options = {}) {
  const concurrency = options.concurrency ?? 1;
  if (!Number.isInteger(concurrency) || concurrency < 1 || concurrency > 4) throw Error('Expected 1–4 suite workers');
  const results = new Array(suites.length), running = new Set();
  let cursor = 0, stopped = false, reportWrites = Promise.resolve();
  const cancel = () => { stopped = true; };
  process.once('SIGTERM', cancel); process.once('SIGINT', cancel);
  if (options.logDir) await mkdir(options.logDir, {recursive: true});
  const save = () => {
    if (!options.report) return Promise.resolve();
    const snapshot = JSON.stringify(results.filter(Boolean), null, 2) + '\n';
    reportWrites = reportWrites.then(async () => {
      await writeFile(options.report + '.tmp', snapshot);
      await rename(options.report + '.tmp', options.report);
    });
    return reportWrites;
  };
  const progress = () => {
    if (!options.quiet) console.log(`[progress] ${results.filter(Boolean).length}/${suites.length} finished; running: ${[...running].join(', ') || 'none'}`);
  };
  const heartbeat = options.quiet ? undefined : setInterval(progress, 30_000);
  const worker = async () => {
    while (!stopped && cursor < suites.length) {
      const index = cursor++, suite = suites[index], start = Date.now();
      const logPath = options.logDir ? path.join(options.logDir, `${String(index + 1).padStart(3, '0')}.log`) : undefined;
      running.add(suite.command);
      if (!options.quiet) console.log(`[START ${index + 1}/${suites.length}] ${suite.command}`);
      let result;
      try {
        result = await runCommand(suite.command, {...options, env: suite.env, timeoutMs: suite.timeoutMs ?? options.timeoutMs, logPath});
      } catch (error) { result = {code: 1, error: error.message}; }
      results[index] = {...suite, ...result, durationMs: Date.now() - start, ...(logPath ? {logPath} : {})};
      running.delete(suite.command);
      if (result.cancelled) stopped = true;
      if (!options.quiet) {
        console.log(`[${result.code ? 'FAIL' : 'PASS'} ${index + 1}/${suites.length}] ${suite.command} (${(results[index].durationMs/1000).toFixed(1)}s)`);
        if (result.code) {
          console.error(`::error::${suite.command}: ${result.timedOut ? 'timeout' : result.error || `exit ${result.code}`}`);
          if (logPath) console.error((await readFile(logPath, 'utf8').catch(() => '')).slice(-16_000));
        }
      }
      await save();
    }
  };
  try {
    const workers = await Promise.allSettled(Array.from({length: Math.min(concurrency, suites.length)}, worker));
    const errors = workers.filter(r => r.status === 'rejected').map(r => r.reason);
    if (errors.length) throw new AggregateError(errors, 'Suite worker failed');
    // Cancellation must never turn unexecuted tests into a successful result.
    for (let i=0; i<suites.length; i++) if (!results[i]) results[i] = {...suites[i], code: 130, cancelled: true, notStarted: true, durationMs: 0};
    await save();
    progress();
    return results;
  } finally {
    clearInterval(heartbeat);
    process.removeListener('SIGTERM', cancel); process.removeListener('SIGINT', cancel);
    await reportWrites;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const group = process.argv[2];
  if (!['browser', 'native'].includes(group)) throw Error('Expected browser or native');
  const manifest = JSON.parse(await readFile(new URL('../.github/ci-suites.json', import.meta.url), 'utf8')).filter(s => s.group === group);
  const suites = expandSuites(manifest, await readdir(new URL('./', import.meta.url)));
  if (!suites.length) throw Error(`Empty suite group: ${group}`);
  const requested = Number(process.env.CI_BROWSER_WORKERS || 3);
  if (!Number.isInteger(requested) || requested < 1 || requested > 4) throw Error('CI_BROWSER_WORKERS must be between 1 and 4');
  const concurrency = group === 'browser' ? Math.min(requested, availableParallelism()) : 1;
  const folder = '.validation-tools/ci';
  await mkdir(folder, {recursive: true});
  console.log(`Running ${suites.length} ${group} suites with ${concurrency} concurrent workers`);
  const started = Date.now();
  const results = await runSuites(suites, {concurrency, report: `${folder}/${group}.json`, logDir: `${folder}/logs/${group}`});
  const elapsed = Date.now() - started, work = results.reduce((sum, r) => sum + r.durationMs, 0);
  console.log(`Completed in ${(elapsed/1000).toFixed(1)}s; sum of suite durations ${(work/1000).toFixed(1)}s`);
  if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY,
    `${concurrency} concurrent workers; elapsed ${(elapsed/1000).toFixed(1)}s; sum of suite durations ${(work/1000).toFixed(1)}s.\n\n` +
    `| Suite | Result | Seconds |\n|---|---|---|\n` + results.map(r => `| ${r.command} | ${r.code ? 'FAIL' : 'PASS'} | ${(r.durationMs/1000).toFixed(1)} |`).join('\n') + '\n');
  process.exitCode = results.some(r => r.code || r.cancelled) ? 1 : 0;
}
