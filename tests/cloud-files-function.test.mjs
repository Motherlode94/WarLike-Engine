import test from 'node:test';
import assert from 'node:assert/strict';
import {onRequest,safeName,SOFTWARE} from '../functions/api/files/[[path]].js';

function fakeR2(){
 const m=new Map();
 return {
  m,
  async put(k,v,o){m.set(k,{body:v,size:v.byteLength,uploaded:'now',ct:o?.httpMetadata?.contentType})},
  async get(k){const o=m.get(k);if(!o)return null;return {body:o.body,httpEtag:'"e"',writeHttpMetadata(h){h.set('Content-Type',o.ct)}}},
  async delete(k){m.delete(k)},
  async list({prefix}){const objects=[...m].filter(([k])=>k.startsWith(prefix)).map(([key,o])=>({key,size:o.size,uploaded:o.uploaded}));return {objects,truncated:false}}
 };
}
const env=()=>({WARLIKE_FILES:fakeR2(),WARLIKE_CLOUD_TOKEN:'secret-token-123'});
const call=(e,method,path,{token='secret-token-123',body}={})=>onRequest({
 request:new Request('https://x.test/api/files/'+path.join('/'),{method,headers:token?{Authorization:'Bearer '+token}:{},body}),
 env:e,params:{path}
});

test('refuse sans jeton valide et sans configuration',async()=>{
 assert.equal((await call(env(),'GET',[],{token:null})).status,401);
 assert.equal((await call(env(),'GET',[],{token:'faux'})).status,401);
 assert.equal((await onRequest({request:new Request('https://x.test'),env:{},params:{}})).status,503);
});
test('liste les dossiers logiciels',async()=>{
 const r=await call(env(),'GET',[]);
 assert.deepEqual((await r.json()).software,SOFTWARE);
});
test('envoi, liste, téléchargement et suppression dans un dossier',async()=>{
 const e=env();
 assert.equal((await call(e,'PUT',['editor','scene.json'],{body:'{"a":1}'})).status,200);
 const list=await (await call(e,'GET',['editor'])).json();
 assert.deepEqual(list.files.map(f=>f.name),['scene.json']);
 assert.equal(await (await call(e,'GET',['editor','scene.json'])).text(),'{"a":1}');
 assert.deepEqual((await (await call(e,'GET',['hub'])).json()).files,[]);
 await call(e,'DELETE',['editor','scene.json']);
 assert.equal((await call(e,'GET',['editor','scene.json'])).status,404);
});
test('logiciel inconnu et noms dangereux refusés',async()=>{
 const e=env();
 assert.equal((await call(e,'GET',['inconnu'])).status,404);
 for(const bad of ['..','.env','a%2Fb','a%5Cb','']) assert.equal(safeName(bad),null,bad);
 assert.equal((await call(e,'PUT',['editor','..'],{body:'x'})).status,400);
 assert.equal((await call(e,'PUT',['editor','a','b'],{body:'x'})).status,400);
 assert.equal(safeName('projet v1.json'),'projet v1.json');
});
