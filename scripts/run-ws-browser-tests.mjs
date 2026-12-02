// Runs every WarScript API browser test (scripts/test-ws*-browser.mjs) one after another.
import {readdir} from 'node:fs/promises';
import {spawnSync} from 'node:child_process';
import path from 'node:path';
const dir=import.meta.dirname,tests=(await readdir(dir)).filter(f=>/^test-ws\d+-[a-z0-9-]+-browser\.mjs$/.test(f)).sort();
let failed=0;
for(const file of tests){const run=spawnSync(process.execPath,[path.join(dir,file)],{stdio:'inherit',timeout:600000});if(run.status!==0){failed++;console.error('FAIL',file)}}
console.log(tests.length+' WarScript API browser test(s), '+failed+' failed.');process.exitCode=failed?1:0;
