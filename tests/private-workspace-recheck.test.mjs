import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

// Regression: the account recheck (window focus, visibility, every 2 min) called /api/engine/me over http
// too, where the Engine API does not exist: each focus change logged a 404 in local servers and browser tests.
test('the Engine account is rechecked only where the first check runs (HTTPS)',()=>{
 const source=readFileSync(new URL('../js/ui/private-workspace.js',import.meta.url),'utf8');
 assert.match(source,/if\(location\.protocol==='https:'\)\{\n  try\{await run\(async\(\)=>\{await returnPairing\(\);await restoreIdentity\(\);\}\);\}/,'first check HTTPS only');
 const recheck=source.match(/const recheck=\(\)=>\{([^}]*)\};/)?.[1]||'';
 assert.match(recheck,/^if\(location\.protocol==='https:'&&/,'recheck guarded by the same condition');
 for(const trigger of ["window.addEventListener('focus',recheck)","document.addEventListener('visibilitychange',recheck)","setInterval(recheck,120000)"])assert.ok(source.includes(trigger),trigger);
});
