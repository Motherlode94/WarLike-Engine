// A browser test must wait for what it says it waits for. page.waitForFunction does not await an async
// predicate: it receives a Promise, which is truthy, and returns at once. Eighteen waits of the acceptance
// scripts were silent no-ops for that reason (one hid a step that could not work: W on a player without
// controller). Asynchronous conditions go through waitForBrowserCondition, or a helper that polls evaluate.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';

const folder=new URL('../scripts/',import.meta.url),scripts=readdirSync(folder).filter(name=>name.endsWith('.mjs'));
test('no browser script waits on an async predicate with waitForFunction',()=>{
 const offenders=scripts.filter(name=>/\.waitForFunction\(\s*async\b/.test(readFileSync(new URL(name,folder),'utf8')));
 assert.deepEqual(offenders,[],'use waitForBrowserCondition(page,async…) from scripts/browser-condition.mjs');
});
test('the scripts that use the shared helper import it, and the helper awaits its predicate',async()=>{
 for(const name of scripts){const text=readFileSync(new URL(name,folder),'utf8');if(/\bwaitForBrowserCondition\(/.test(text)&&name!=='browser-condition.mjs')assert.match(text,/import \{[^}]*waitForBrowserCondition[^}]*\} from '\.\/browser-condition\.mjs'/,name)}
 const {waitForBrowserCondition}=await import('../scripts/browser-condition.mjs');let calls=0;
 // A page whose condition becomes true at the third look; an async predicate is awaited, not taken for true.
 const page={evaluate:async(predicate,arg)=>predicate(arg)};
 assert.equal(await waitForBrowserCondition(page,async wanted=>{await null;return ++calls>=wanted?'ready':false},3,{timeout:5000}),'ready');assert.equal(calls,3);
 await assert.rejects(waitForBrowserCondition(page,async()=>false,null,{timeout:120}),/did not become true/);
});
