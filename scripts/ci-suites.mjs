import {spawn} from 'node:child_process';
import {readFile, mkdir, writeFile, appendFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';

// Separate process groups ensure a timed-out browser suite cannot leave its HTTP
// server or Chromium processes behind. SIGTERM is followed by a bounded SIGKILL.
export function runCommand(command, {env = {}, timeoutMs = 600_000, graceMs = 5_000} = {}) {
  return new Promise(resolve => {
    const child = spawn('bash', ['-e', '-o', 'pipefail', '-c', command], {
      detached: true, stdio: 'inherit', env: {...process.env, ...env},
    });
    let timedOut = false, cancelled = false, killTimer;
    const kill = signal => {if (!child.pid) return; try { process.kill(-child.pid, signal); } catch (e) { if(e.code !== 'ESRCH') throw e; }};
    const stop = () => { kill('SIGTERM'); killTimer = setTimeout(() => kill('SIGKILL'), graceMs); };
    const timer = setTimeout(() => { timedOut = true; stop(); }, timeoutMs);
    const cancel = () => { cancelled = true; stop(); };
    process.once('SIGTERM', cancel);
    process.once('SIGINT', cancel);
    const finish = result => {
      clearTimeout(timer); clearTimeout(killTimer);
      process.removeListener('SIGTERM', cancel); process.removeListener('SIGINT', cancel);
      // Reap descendants even if the script exited before its server did.
      kill('SIGKILL');
      resolve({...result, timedOut, cancelled});
    };
    child.once('error', error => finish({code: 1, error: error.message}));
    child.once('exit', (code, signal) => finish({code: code ?? 1, signal}));
  });
}

export async function runSuites(suites, options = {}) {
  const results = [];
  for (const suite of suites) {
    if (!options.quiet) console.log(`::group::${suite.name} (${suite.source || 'local'})`);
    const start = Date.now();
    const result = await runCommand(suite.command, {...options, env: suite.env, timeoutMs: suite.timeoutMs ?? options.timeoutMs});
    results.push({...suite, ...result, durationMs: Date.now() - start});
    if (!options.quiet) console.log('::endgroup::');
    if (result.code && !options.quiet) console.error(`::error::${suite.command}: ${result.timedOut ? 'timeout' : `exit ${result.code}`}`);
    // Keep progress available if the runner is cancelled or reaches its job limit.
    if (options.report) await writeFile(options.report, JSON.stringify(results, null, 2) + '\n');
    if (result.cancelled) break;
  }
  return results;
}

// Deterministic split of a suite group into `total` parallel lots: suite i goes to lot (i % total) + 1.
// Every suite belongs to exactly one lot, so the lots together run the whole group.
export function selectShard(suites, index, total) {
  if (!Number.isInteger(total) || total < 1 || !Number.isInteger(index) || index < 1 || index > total) throw Error(`Invalid shard ${index}/${total}`);
  return suites.filter((_, i) => i % total === index - 1);
}

export function parseShard(value) {
  if (value === undefined) return {index: 1, total: 1};
  const match = /^(\d+)\/(\d+)$/.exec(value);
  if (!match) throw Error(`Expected --shard <index>/<total>, got ${value}`);
  return {index: Number(match[1]), total: Number(match[2])};
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const group = process.argv[2];
  if (!['browser', 'native'].includes(group)) throw Error('Expected browser or native');
  const shardFlag = process.argv.indexOf('--shard');
  const shard = parseShard(shardFlag > 0 ? process.argv[shardFlag + 1] : undefined);
  const all = JSON.parse(await readFile(new URL('../.github/ci-suites.json', import.meta.url), 'utf8')).filter(s => s.group === group);
  if (!all.length) throw Error(`Empty suite group: ${group}`);
  const suites = selectShard(all, shard.index, shard.total);
  if (!suites.length) throw Error(`Empty lot ${shard.index}/${shard.total} for group ${group}`);
  console.log(`Lot ${shard.index}/${shard.total}: ${suites.length} of ${all.length} ${group} suites`);
  const folder = '.validation-tools/ci';
  await mkdir(folder, {recursive: true});
  const report = shard.total > 1 ? `${folder}/${group}-${shard.index}-of-${shard.total}.json` : `${folder}/${group}.json`;
  const results = await runSuites(suites, {report});
  if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY,
    `| Suite | Result | Seconds |\n|---|---|---|\n` + results.map(r => `| ${r.command} | ${r.code ? 'FAIL' : 'PASS'} | ${(r.durationMs/1000).toFixed(1)} |`).join('\n') + '\n');
  process.exitCode = results.some(r => r.code || r.cancelled) ? 1 : 0;
}
