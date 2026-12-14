import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createThumbnailCache,pickNextJob} from '../js/core/thumbnail-cache.js';

const fakeStore=()=>{const rows=new Map();return {rows,async get(k){return rows.get(k)??null},async put(k,v){rows.set(k,v)},async delete(k){rows.delete(k)},async keys(){return [...rows.keys()]}}};

test('concurrent requests render once; later requests hit the memory cache',async()=>{
 const cache=createThumbnailCache();let renders=0;
 const render=async()=>{renders++;await new Promise(r=>setTimeout(r,5));return 'data:image/png;base64,AAAA'};
 const all=await Promise.all([1,2,3,4,5].map(()=>cache.getOrCreate('m1|u|1|v1',render)));
 assert.equal(renders,1);assert.ok(all.every(v=>v===all[0]));
 await cache.getOrCreate('m1|u|1|v1',render);assert.equal(renders,1);assert.equal(cache.stats.hits,1);assert.equal(cache.stats.misses,1);
});

test('memory is bounded: least recently used pictures are evicted first',async()=>{
 const cache=createThumbnailCache({maxBytes:100*2*3});// room for three 100-char pictures
 const pic=c=>c.repeat(100);
 for(const k of ['a','b','c'])await cache.getOrCreate(k,async()=>pic(k));
 await cache.getOrCreate('a',async()=>assert.fail('a is cached'));// a becomes most recent
 await cache.getOrCreate('d',async()=>pic('d'));// evicts b
 assert.equal(cache.stats.entries,3);assert.ok(cache.stats.bytes<=600);assert.equal(cache.stats.evictions,1);
 let rerendered=false;await cache.getOrCreate('b',async()=>{rerendered=true;return pic('b')});assert.ok(rerendered,'b was evicted');
 let tooBig=0;await cache.getOrCreate('huge',async()=>{tooBig++;return 'x'.repeat(10000)});
 assert.ok(cache.stats.bytes<=600,'a picture larger than the budget is returned but never kept');
});

test('the persistent store survives a reload and a failing store only loses persistence',async()=>{
 const store=fakeStore();const first=createThumbnailCache({store});
 await first.getOrCreate('m|u|1|v1',async()=>'IMG1');await new Promise(r=>setTimeout(r,5));
 assert.equal(store.rows.get('m|u|1|v1'),'IMG1');
 const reloaded=createThumbnailCache({store});let renders=0;
 assert.equal(await reloaded.getOrCreate('m|u|1|v1',async()=>{renders++;return 'NEW'}),'IMG1');assert.equal(renders,0);assert.equal(reloaded.stats.storeHits,1);
 const broken={get:async()=>{throw Error('quota')},put:async()=>{throw Error('quota')},delete:async()=>{throw Error('x')},keys:async()=>{throw Error('x')}};
 const safe=createThumbnailCache({store:broken});
 assert.equal(await safe.getOrCreate('k',async()=>'OK'),'OK');await safe.invalidate('k');
});

test('a changed resource version never serves the old picture, and invalidate drops every version',async()=>{
 const store=fakeStore();const cache=createThumbnailCache({store});
 await cache.getOrCreate('car|u|100|v1',async()=>'OLD');
 assert.equal(await cache.getOrCreate('car|u|180|v2',async()=>'NEW'),'NEW','new size/version = new key');
 await cache.getOrCreate('truck|u|1|v1',async()=>'TRUCK');await new Promise(r=>setTimeout(r,5));
 await cache.invalidate('car');
 assert.deepEqual([...store.rows.keys()],['truck|u|1|v1'],'both car versions removed from the store');
 let renders=0;await cache.getOrCreate('car|u|180|v2',async()=>{renders++;return 'REDONE'});assert.equal(renders,1);
 assert.equal(await cache.getOrCreate('truck|u|1|v1',async()=>assert.fail('truck kept')),'TRUCK');
 await cache.invalidate('tru');// prefix is the whole id + "|": a shorter id never matches another asset
 assert.equal(store.rows.has('truck|u|1|v1'),true);
});

test('a failed render is not cached and can be retried',async()=>{
 const cache=createThumbnailCache();let n=0;
 await assert.rejects(cache.getOrCreate('k',async()=>{n++;throw Error('gl lost')}));
 assert.equal(await cache.getOrCreate('k',async()=>{n++;return 'ok'}),'ok');assert.equal(n,2);assert.equal(cache.stats.pending,0);
});

test('job picking: visible cards first, otherwise first come first served',()=>{
 const q=[{id:1,visible:()=>false},{id:2,visible:()=>false},{id:3,visible:()=>true},{id:4,visible:()=>true}];
 assert.equal(pickNextJob(q),2);
 assert.equal(pickNextJob([{visible:()=>false},{visible:()=>false}]),0);
 assert.equal(pickNextJob([{id:1},{id:2}]),0,'no visibility info: FIFO');
 assert.equal(pickNextJob([]),-1);
 const far=Array.from({length:200},(_,i)=>({visible:()=>i===150}));
 assert.equal(pickNextJob(far,64),0,'scan is capped');
});

test('the thumbnail module uses the cache, the versioned key and visible-first scheduling',()=>{
 const src=readFileSync(new URL('../js/ui/real-model-thumbnail.js',import.meta.url),'utf8');
 assert.match(src,/createThumbnailCache\(\{store:openIndexedDbThumbnailStore\(\)\}\)/);
 assert.match(src,/thumbnails\.getOrCreate\(thumbnailKey\(id\)/);
 assert.match(src,/previewQueue\.splice\(pickNextJob\(previewQueue\),1\)/);
 assert.doesNotMatch(src,/new Map\(\);\s*\nexport async function realModelThumbnail/,'the unbounded Map is gone');
 assert.match(src,/export const invalidateModelThumbnail/);
 assert.match(src,/onModelForgotten\(id=>\{invalidateModelThumbnail\(id\)\}\)/,'a forgotten model leaves no stale picture');
 assert.match(src,/e\?\.file\?\.size/,'imported files are versioned by size and date');
});
