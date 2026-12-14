import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRefreshCoalescer,captureInspectorFocus,restoreInspectorFocus} from '../js/core/ui-refresh.js';

test('requests made in the same task run once, on the scheduler tick',()=>{
 const queue=[];let runs=0;
 const c=createRefreshCoalescer(()=>runs++,fn=>queue.push(fn));
 for(let i=0;i<60;i++)c.request();
 assert.equal(runs,0,'nothing runs synchronously');assert.equal(queue.length,1,'one scheduled tick for 60 requests');assert.ok(c.pending);
 queue.shift()();
 assert.equal(runs,1);assert.equal(c.requests,60);assert.equal(c.runs,1);assert.ok(!c.pending);
 c.request();assert.equal(queue.length,1,'a new burst schedules again');queue.shift()();assert.equal(runs,2);
});

test('flush runs a pending refresh now, once; cancel drops it',()=>{
 const queue=[];let runs=0;const c=createRefreshCoalescer(()=>runs++,fn=>queue.push(fn));
 c.request();c.flush();assert.equal(runs,1);queue.shift()();assert.equal(runs,1,'the late tick does nothing');
 c.flush();assert.equal(runs,1,'nothing pending: flush is a no-op');
 c.request();c.cancel();queue.shift()();assert.equal(runs,1,'cancelled');
});

test('a request raised while running is not lost',()=>{
 const queue=[];let runs=0;let c;c=createRefreshCoalescer(()=>{runs++;if(runs===1)c.request()},fn=>queue.push(fn));
 c.request();queue.shift()();assert.equal(runs,1);assert.equal(queue.length,1);queue.shift()();assert.equal(runs,2);
});

// A tiny DOM stand-in: enough for the capture / restore contract.
function field(tag,type,name,value=''){
 const f={tagName:tag,type,name,value,dataset:{},disabled:false,readOnly:false,selectionStart:0,selectionEnd:0,selectionDirection:'none',scrollLeft:0,focused:false,
  matches:s=>s.split(',').includes(tag.toLowerCase()),focus(){this.focused=true;doc.activeElement=this},setSelectionRange(a,b,d){this.selectionStart=a;this.selectionEnd=b;this.selectionDirection=d}};
 return f;
}
const doc={activeElement:null};
function panel(fields){return {scrollTop:0,scrollLeft:0,ownerDocument:doc,fields,contains:n=>fields.includes(n),querySelectorAll:()=>fields}}

test('focus, caret and scroll survive a rebuild of the same fields',()=>{
 const a=[field('INPUT','text','x','12'),field('INPUT','text','y','34'),field('SELECT','select-one','mode')];
 const before=panel(a);before.scrollTop=180;
 a[1].selectionStart=1;a[1].selectionEnd=2;doc.activeElement=a[1];
 const saved=captureInspectorFocus(before);
 assert.equal(saved.field.index,1);assert.equal(saved.scrollTop,180);
 const b=[field('INPUT','text','x','12'),field('INPUT','text','y','34'),field('SELECT','select-one','mode')];
 const after=panel(b);
 assert.ok(restoreInspectorFocus(after,saved));
 assert.ok(b[1].focused);assert.deepEqual([b[1].selectionStart,b[1].selectionEnd],[1,2]);assert.equal(after.scrollTop,180);
});

test('restore falls back to the same named field when the layout shifted, and never focuses a different kind',()=>{
 doc.activeElement=null;
 const a=[field('INPUT','text','x'),field('INPUT','text','y')];doc.activeElement=a[1];
 const saved=captureInspectorFocus(panel(a));
 const shifted=[field('INPUT','checkbox','flag'),field('INPUT','text','x'),field('INPUT','text','y')];
 assert.ok(restoreInspectorFocus(panel(shifted),saved));assert.ok(shifted[2].focused&&!shifted[0].focused);
 const gone=[field('INPUT','text','z')];assert.equal(restoreInspectorFocus(panel(gone),saved),false);assert.ok(!gone[0].focused);
 const disabled=[field('INPUT','text','x'),field('INPUT','text','y')];disabled[1].disabled=true;assert.equal(restoreInspectorFocus(panel(disabled),saved),false);
});

test('focus outside the panel or on a button is not captured; the caret is clamped to the new value',()=>{
 const outside=field('INPUT','text','o');doc.activeElement=outside;
 assert.equal(captureInspectorFocus(panel([field('INPUT','text','x')])).field,null);
 const a=[field('INPUT','text','x','123456')];a[0].selectionStart=5;a[0].selectionEnd=6;doc.activeElement=a[0];
 const saved=captureInspectorFocus(panel(a));
 const b=[field('INPUT','text','x','12')];restoreInspectorFocus(panel(b),saved);
 assert.deepEqual([b[0].selectionStart,b[0].selectionEnd],[2,2]);
});

test('the Inspector refreshes through the coalescer and keeps its public renderUI',()=>{
 const src=readFileSync(new URL('../js/ui/inspector.js',import.meta.url),'utf8');
 assert.match(src,/document\.addEventListener\('warlike:change',\(\)=>uiRefresh\.request\(\)\)/);
 assert.match(src,/export function renderUI\(\)\{uiRefresh\.cancel\(\);renderHierarchy\(\);renderInspector\(\)\}/,'explicit renderUI stays immediate');
 assert.match(src,/export const flushEditorUi=/);
 assert.match(src,/if\(root\.dataset\.inspection===before\)restoreInspectorFocus/,'focus is restored only for the same inspected objects');
});
