// TMP.03 — the Text Pro renderer: size buckets, cache behaviour, 3D quad and pivot, 2D drawing. No browser: fake canvas.
// What reaches a real screen is certified by scripts/test-tmp03-render-browser.mjs and scripts/test-tmp03-export-browser.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createTextProRenderer,drawTextPro2d,textProScaleBucket,textProQuad,textProPivot,TEXT_PRO_RENDER_LIMITS} from '../js/core/text-pro-render.js';
import {defaultTextMeshPro} from '../js/core/text-pro-component.js';
import {fakeCanvasFactory} from './text-pro-fake-canvas.mjs';
const base=fakeCanvasFactory();
const createCanvas=(w,h)=>{const c=base(w,h),ctx=c.getContext('2d');ctx.putImageData=()=>{};return c};
const make=()=>createTextProRenderer({createCanvas});
const label=(text,extra={})=>({id:1,type:'object',x:10,y:20,w:100,h:40,textMeshPro:{...defaultTextMeshPro(),text,fontSize:32,...extra}});
test('size buckets: powers of two, bounded, stable under small zoom changes',()=>{
 assert.equal(textProScaleBucket(1),1);assert.equal(textProScaleBucket(1.01),2);assert.equal(textProScaleBucket(.7),1);assert.equal(textProScaleBucket(.5),.5);
 assert.equal(textProScaleBucket(0),1);assert.equal(textProScaleBucket(NaN),1);assert.equal(textProScaleBucket(100),8);assert.equal(textProScaleBucket(.001),.125);
});
test('a text is shaded once per look and per size bucket',()=>{
 const r=make(),o=label('Bonjour');
 const first=r.render(o,1);assert.ok(first&&first.canvas&&first.width>0&&first.height>0);
 assert.equal(r.render(o,1),first,'same object, same size: same entry');
 assert.equal(r.render(label('Bonjour'),.9),first,'another object with the same look shares the entry');
 assert.equal(r.stats().builds,1);
 r.render(o,2);assert.equal(r.stats().builds,2,'a new size bucket is a new build');
 r.render(label('Autre'),1);assert.equal(r.stats().builds,3,'another text is another build');
 r.render(label('Bonjour',{material:{outline:{enabled:true,width:.3}}}),1);assert.equal(r.stats().builds,4,'another material is another build');
});
test('inactive or empty text renders nothing and breaks nothing',()=>{
 const r=make();
 assert.equal(r.render({id:1},1),null);assert.equal(r.render(label('x',{enabled:false}),1),null);assert.equal(r.render({...label('x'),enabled:false},1),null);assert.equal(r.render(label(''),1),null);
 assert.equal(r.layout({id:1}),null);assert.equal(r.stats().builds,0);
});
test('layout and the drawn rectangle agree: the origin is the top-left corner, effects get room',()=>{
 const r=make(),o=label('Texte',{material:{glow:{enabled:true,outer:.5}}}),e=r.render(o,1),l=r.layout(o);
 assert.ok(e.x<0&&e.y<0,'room around the layout origin');
 assert.ok(e.x+e.unitsWidth>l.bounds.x+l.bounds.width&&e.y+e.unitsHeight>l.bounds.y+l.bounds.height);
 assert.ok(Math.abs(e.width-Math.ceil(e.unitsWidth*e.scale))<=1);
});
test('canvas size is bounded for very large texts and high zoom',()=>{
 const r=make(),e=r.render(label('X'.repeat(200),{fontSize:900,wrapping:false}),8),L=TEXT_PRO_RENDER_LIMITS;
 assert.ok(e.width<=L.maxSide&&e.height<=L.maxSide&&e.width*e.height<=L.maxPixels,e.width+'x'+e.height);
 assert.ok(e.scale<8,'the scale was lowered to fit');
});
test('the look cache is bounded and idle looks are dropped',()=>{
 const r=make();
 for(let i=0;i<TEXT_PRO_RENDER_LIMITS.maxEntries+30;i++)r.render(label('Score '+i),1);
 assert.ok(r.stats().entries<=TEXT_PRO_RENDER_LIMITS.maxEntries);
 for(let i=0;i<TEXT_PRO_RENDER_LIMITS.idleFrames+2;i++)r.beginFrame();
 r.sweep();assert.equal(r.stats().entries,0);
});
test('3D quad: pivot at fraction (px, py) from the left and from the top; the object centre maps to the box centre',()=>{
 const q=textProQuad(.25,.5),xs=[...q.vertices].filter((_,i)=>i%6===0),ys=[...q.vertices].filter((_,i)=>i%6===1);
 assert.equal(Math.min(...xs),-.25);assert.equal(Math.max(...xs),.75);assert.equal(Math.max(...ys),.5);assert.equal(Math.min(...ys),-.5);
 assert.equal(q.uvs.length,12);
 // A canvas that starts 10 units left of and above the layout origin, 200 x 100 units: the origin is at 10/200 and 10/100.
 const entry={x:-10,y:-10,unitsWidth:200,unitsHeight:100},[px,py]=textProPivot(entry,32,32);
 assert.ok(Math.abs(px-(16+10)/200)<1e-9&&Math.abs(py-(16+10)/100)<1e-9);
});
test('2D drawing: turned with the object, centred on its box, skipping hidden objects',()=>{
 const r=make(),calls=[],ctx=new Proxy({},{get:(_,k)=>k==='drawImage'?(...a)=>calls.push(['drawImage',a.slice(1)]):(...a)=>calls.push([String(k),a]),set:()=>true});
 drawTextPro2d(ctx,[{...label('Salut'),rotation:90},{...label('Caché'),id:2,visible:false},{id:3,type:'object'}],{zoom:1,renderer:r});
 assert.equal(calls.filter(c=>c[0]==='drawImage').length,1);
 const names=calls.map(c=>c[0]);assert.deepEqual(names.slice(0,4),['save','translate','rotate','translate']);assert.equal(names.at(-1),'restore');
 assert.deepEqual(calls[1][1],[60,40],'centre of the 100 x 40 box at (10, 20)');
});
