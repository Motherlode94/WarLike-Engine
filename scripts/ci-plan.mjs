import {execFileSync} from 'node:child_process';
import {appendFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';

// Only documentation is safe to omit from integration tests. An unfamiliar path
// deliberately selects everything: renderer, export and asset dependencies overlap.
export function planChanges(files, full = false) {
  const relevant = full || files.some(file => !(
    /^docs\/.*\.(md|txt|rst|adoc|png|jpe?g|webp)$/.test(file) ||
    /^\.github\/ISSUE_TEMPLATE\/.*\.(md|ya?ml)$/.test(file) ||
    /^(README|CONTRIBUTING|CHANGELOG|LICENSE)(\.[^/]*)?$/.test(file)
  ));
  return {
    browser: relevant,
    native: relevant,
    rust: full || files.some(file => /^(rust\/|native\/build-rust-wasm\.sh|js\/core\/rust-gizmo-acceleration\.js|tests\/rust-gizmo-fallback\.test\.mjs|\.github\/|scripts\/ci-)/.test(file)),
    audit: full || files.some(file => /^(python\/|\.github\/|scripts\/ci-)/.test(file)),
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  let files = [], full = process.env.GITHUB_EVENT_NAME === 'workflow_dispatch';
  try {
    const base = process.env.CI_BASE_SHA, head = process.env.CI_HEAD_SHA;
    if (!/^[a-f0-9]{40}$/.test(base || '') || !/^[a-f0-9]{40}$/.test(head || '')) throw Error('No usable comparison');
    const range = process.env.GITHUB_EVENT_NAME === 'pull_request' ? `${base}...${head}` : `${base}..${head}`;
    files = execFileSync('git', ['diff', '--name-only', '-z', range], {encoding: 'utf8'}).split('\0').filter(Boolean);
    if (!files.length) full = true;
  } catch (error) {
    console.log(`Full coverage: ${error.message}`);
    full = true;
  }
  const plan = planChanges(files, full);
  console.log(JSON.stringify({files, ...plan}, null, 2));
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, Object.entries(plan).map(([k,v]) => `${k}=${v}\n`).join(''));
}
