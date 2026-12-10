import test from 'node:test';
import assert from 'node:assert/strict';
import {onRequestPost} from '../functions/api/engine/session.js';
const origin='https://warlike-engine.pages.dev';
function context(env={}){
 return {env,request:new Request(origin+'/api/engine/session',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({code:'A'.repeat(43),verifier:'B'.repeat(43)})})};
}
test('missing binding returns actionable 503 without session cookie',async()=>{
 const r=await onRequestPost(context());
 assert.equal(r.status,503);
 assert.match((await r.json()).error,/WARLIKE_APP/);
 assert.equal(r.headers.get('set-cookie'),null);
});
test('rejected authorization does not create a session',async()=>{
 const r=await onRequestPost(context({WARLIKE_APP:{fetch:async()=>Response.json({}, {status:401})}}));
 assert.equal(r.status,401);
 assert.match((await r.json()).error,/refusée/);
 assert.equal(r.headers.get('set-cookie'),null);
});
test('successful pairing retains host-only secure HttpOnly cookie',async()=>{
 const r=await onRequestPost(context({WARLIKE_APP:{fetch:async()=>Response.json({token:'C'.repeat(43),expiresAt:Date.now()+3600000})}}));
 assert.equal(r.status,200);
 assert.deepEqual(await r.json(),{connected:true});
 const cookie=r.headers.get('set-cookie');
 assert.match(cookie,/^__Host-warlike-engine=/);
 assert.match(cookie,/Secure; HttpOnly; SameSite=Strict/);
 assert.doesNotMatch(cookie,/Domain=/i);
});
