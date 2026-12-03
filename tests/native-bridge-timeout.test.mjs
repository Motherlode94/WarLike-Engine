import test from 'node:test';
import assert from 'node:assert/strict';
import {nativeBridgeRequest} from '../js/core/native-bridge-client.js';

test('native bridge preserves response errors and names timed out endpoints',async()=>{
 const originalFetch=globalThis.fetch,originalTimer=globalThis.setTimeout,originalClear=globalThis.clearTimeout;
 try{
  let budget;
  globalThis.setTimeout=(fn,ms)=>{budget=ms;fn();return 1};
  globalThis.clearTimeout=()=>{};
  globalThis.fetch=async(_url,options)=>{assert.equal(options.signal.aborted,true);throw new DOMException('aborted','AbortError')};
  await assert.rejects(nativeBridgeRequest('/scripts/compile',{}),/scripts\/compile, 40000 ms/);assert.equal(budget,40000);
  await assert.rejects(nativeBridgeRequest('/frame',{}),/frame, 10000 ms/);assert.equal(budget,10000);
  globalThis.setTimeout=originalTimer;globalThis.clearTimeout=originalClear;
  globalThis.fetch=async()=>({ok:false,status:409,json:async()=>({error:'Stale revision'})});
  await assert.rejects(nativeBridgeRequest('/frame',{}),/Stale revision/);
 }finally{globalThis.fetch=originalFetch;globalThis.setTimeout=originalTimer;globalThis.clearTimeout=originalClear}
});
