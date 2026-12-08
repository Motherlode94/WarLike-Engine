import test from 'node:test';
import assert from 'node:assert/strict';
import {loadRemoteAsset,cacheLifetime,remoteCacheKey,boundedAssetBlob} from '../js/assets/remote-asset-cache.js';
const url='https://example.com/models/a.glb';
const fixture=()=>{
 const records=new Map();let calls=0,time=0;
 const storage={get:async k=>records.get(k),put:async r=>records.set(r.key,r),delete:async k=>records.delete(k)};
 const requests=[];
 const options={kind:'GLB',maxBytes:32,decode:b=>b.text(),storage,now:()=>time,fetcher:async(address,init)=>{calls++;requests.push(init);return new Response('asset-'+calls,{headers:{'cache-control':'public, max-age=1'}})}};
 return {records,options,requests,calls:()=>calls,advance:ms=>time+=ms};
};
test('cache hit, URL versions and HTTP revalidation after expiry',async()=>{
 const f=fixture();
 assert.equal(await loadRemoteAsset(url,f.options),'asset-1');
 assert.equal(await loadRemoteAsset(url,f.options),'asset-1');
 assert.equal(f.calls(),1);
 assert.equal(await loadRemoteAsset(url+'?v=2',f.options),'asset-2');
 f.advance(1001);
 assert.equal(await loadRemoteAsset(url,f.options),'asset-3');
 assert.equal(f.requests.at(-1).cache,'no-cache');
 assert.equal(f.requests.at(-1).credentials,'omit');
});
test('invalid cache data is discarded and invalid downloads never persisted',async()=>{
 const f=fixture(),key=remoteCacheKey(url,'GLB');
 f.records.set(key,{key,blob:new Blob(['broken']),expiresAt:1000});
 const options={...f.options,decode:async b=>{const s=await b.text();if(!s.startsWith('asset-'))throw Error('invalid');return s}};
 assert.equal(await loadRemoteAsset(url,options),'asset-1');
 f.records.clear();
 await assert.rejects(loadRemoteAsset(url,{...options,decode:()=>{throw Error('invalid')}}),/invalid/);
 assert.equal(f.records.size,0);
});
test('cache is optional; no private, no-store or signed resources are persisted',async()=>{
 const f=fixture();
 const storage={get:()=>{throw Error('blocked')},put:()=>{throw Error('quota')},delete:()=>{throw Error('blocked')}};
 assert.equal(await loadRemoteAsset(url,{...f.options,storage}),'asset-1');
 for(const control of ['private, max-age=600','public, no-store','no-cache','max-age=0']){
  await loadRemoteAsset(url,{...f.options,fetcher:async()=>new Response('ok',{headers:{'cache-control':control}})});
  assert.equal(f.records.size,0);
 }
 await loadRemoteAsset(url+'?token=secret',f.options);
 assert.equal(f.records.size,0);
 assert.equal(remoteCacheKey('https://user:pass@example.com/a.glb','GLB'),null);
 assert.notEqual(remoteCacheKey(url,'GLB'),remoteCacheKey(url,'texture'));
 assert.equal(cacheLifetime(new Headers({'cache-control':'max-age=10','age':'9'})),1000);
 assert.equal(cacheLifetime(new Headers({'cache-control':'max-age=10','vary':'Authorization'})),0);
});
test('content length and streamed body are both capped',async()=>{
 await assert.rejects(boundedAssetBlob(new Response('x',{headers:{'content-length':'100'}}),8),/supérieur/);
 await assert.rejects(boundedAssetBlob(new Response('0123456789'),8),/supérieur/);
});
