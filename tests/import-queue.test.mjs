import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createImportQueue,fileKey} from '../js/core/import-queue.js';

const sleep=ms=>new Promise(r=>setTimeout(r,ms));
test('runs at most `concurrency` jobs at once and finishes all, in order of arrival',async()=>{
 const q=createImportQueue({concurrency:2});let live=0,peak=0;const order=[];
 const job=n=>q.enqueue({key:'f'+n,run:async()=>{live++;peak=Math.max(peak,live);order.push(n);await sleep(10);live--;return n}}).promise;
 const results=await Promise.all([1,2,3,4,5,6].map(job));
 assert.equal(peak,2);assert.deepEqual(results.map(r=>r.value),[1,2,3,4,5,6]);assert.deepEqual(order,[1,2,3,4,5,6]);
 const s=q.snapshot();assert.equal(s.done,6);assert.equal(s.fraction,1);
});

test('a failing job does not stop the batch and keeps its error; retry resumes only that job',async()=>{
 const q=createImportQueue({concurrency:1});let attempts=0;
 const a=q.enqueue({key:'a',run:async()=>'A'}),b=q.enqueue({key:'b',run:async()=>{attempts++;if(attempts===1)throw Error('GLB 2.0 invalide');return 'B'}}),c=q.enqueue({key:'c',run:async()=>'C'});
 await Promise.all([a.promise,b.promise,c.promise]);
 let s=q.snapshot();assert.equal(s.done,2);assert.equal(s.failed,1);assert.equal(s.items.find(i=>i.key==='b').error,'GLB 2.0 invalide');
 assert.ok(q.retry(b.id));const retried=await q.snapshot().items.length&&await (async()=>{await sleep(20);return q.snapshot()})();
 assert.equal(retried.done,3);assert.equal(attempts,2);assert.equal(retried.failed,0);
 assert.equal(q.retry(a.id),false,'a finished job cannot be retried');
});

test('duplicates are refused while queued, running or done, but allowed again after a failure',async()=>{
 const q=createImportQueue({concurrency:1});let runs=0;
 const first=q.enqueue({key:'x',run:async()=>{runs++;await sleep(10);return 1}});
 const dup=q.enqueue({key:'x',run:async()=>{runs++;return 2}});
 assert.ok(dup.duplicate);assert.equal(dup.id,first.id);await first.promise;
 assert.ok(q.enqueue({key:'x',run:async()=>{runs++}}).duplicate,'done jobs are not re-imported');assert.equal(runs,1);
 const bad=q.enqueue({key:'y',run:async()=>{throw Error('x')}});await bad.promise;
 assert.ok(!q.enqueue({key:'y',run:async()=>'ok'}).duplicate,'a failed key may be imported again');
});

test('cancel: queued jobs never start; a running job is aborted through its signal',async()=>{
 const q=createImportQueue({concurrency:1});let started=[];let sawAbort=false;
 const long=q.enqueue({key:'long',run:async({signal})=>{started.push('long');for(let i=0;i<50&&!signal.aborted;i++)await sleep(5);sawAbort=signal.aborted;return 'late'}});
 const waiting=q.enqueue({key:'waiting',run:async()=>{started.push('waiting')}});
 await sleep(15);
 assert.equal(q.cancelAll(),2);
 const [l,w]=await Promise.all([long.promise,waiting.promise]);
 assert.deepEqual(started,['long']);assert.ok(sawAbort);assert.ok(l.canceled&&w.canceled);
 const s=q.snapshot();assert.equal(s.canceled,2);assert.equal(s.done,0,'a result produced after cancel is discarded');
 assert.ok(q.retry(waiting.id));await sleep(15);assert.equal(q.snapshot().items.find(i=>i.key==='waiting').state,'done');
});

test('progress aggregates running fractions and notifies subscribers',async()=>{
 const seen=[];const q=createImportQueue({concurrency:2,onChange:s=>seen.push(Math.round(s.fraction*100))});
 const half=q.enqueue({key:'p',run:async({progress})=>{progress(.5);await sleep(5);progress(1);return 1}});
 await half.promise;
 assert.ok(seen.includes(50)||seen.some(v=>v>0&&v<100),'intermediate progress was published: '+seen);assert.equal(seen.at(-1),100);
 assert.equal(createImportQueue().snapshot().fraction,1,'empty queue reads as complete');
});

test('1000 queued files stay at the concurrency limit and finish',async()=>{
 const q=createImportQueue({concurrency:3});let live=0,peak=0;
 const jobs=Array.from({length:1000},(_,i)=>q.enqueue({key:'f'+i,run:async()=>{live++;peak=Math.max(peak,live);await Promise.resolve();live--}}).promise);
 await Promise.all(jobs);assert.equal(peak,3);assert.equal(q.snapshot().done,1000);
});

test('file keys identify a file by path, size and date',()=>{
 assert.equal(fileKey({name:'a.glb',size:10,lastModified:5}),'a.glb|10|5');
 assert.notEqual(fileKey({name:'a.glb',size:10,lastModified:5}),fileKey({name:'a.glb',size:11,lastModified:5}));
 assert.equal(fileKey({name:'a.glb',webkitRelativePath:'dir/a.glb',size:1,lastModified:2}),'dir/a.glb|1|2');
});

test('the folder import goes through the queue with progress, cancel and duplicate skip',()=>{
 const src=readFileSync(new URL('../js/ui/workspace.js',import.meta.url),'utf8');
 assert.match(src,/createImportQueue\(/);assert.match(src,/importQueue\.enqueue\(\{key:fileKey\(file\)/);
 assert.match(src,/signal\.aborted/);assert.match(src,/Annuler l’import/);
});
