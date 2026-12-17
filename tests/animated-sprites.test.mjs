import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {storedZipFiles,animatedSpriteComponent,animatedSpriteObject,animatedSpriteCell} from '../js/core/animated-sprites.js';
import {spriteSheetFrame2d} from '../js/core/sprite-animation-2d.js';

// tests/fixtures/warlike-animated-sprites.zip was written by WarLike ANIMATED (WA.10): a 16 × 16 PNG of 4 cells and
// its .sprites.json with two animations, « idle » (cells 0 held 2, 1 held 1) and « walk » (cells 2, 3).
const fixture=async()=>{const files=storedZipFiles(await readFile(new URL('./fixtures/warlike-animated-sprites.zip',import.meta.url)));
 return {files,json:JSON.parse(new TextDecoder().decode(files.get('heros.sprites.json')))}};

test('WarLike ANIMATED sprite sheet: zip read, component checked, object ready for the scene', async () => {
 const {files,json}=await fixture();assert.deepEqual([...files.keys()],['heros.png','heros.sprites.json']);assert.deepEqual([...files.get('heros.png').subarray(1,4)],[80,78,71]);
 const c=animatedSpriteComponent(json);
 assert.deepEqual(c.clips.map(k=>[k.name,k.grid.sequence,k.grid.durations,k.fps]),[['idle',[0,1],[2,1],8],['walk',[2,3],[1,1],12]]);
 assert.equal(c.activeClip,'idle');assert.equal(c.enabled,true);assert.deepEqual(animatedSpriteCell(json),{w:8,h:8});
 // The Engine's own frame clock plays the durations: idle at 8 images/s = cell 0, 0, 1, then again.
 assert.deepEqual([0,1,2,3].map(f=>c.grid.sequence[spriteSheetFrame2d({...c,frames:2},f/8+1e-6,true).index]),[0,0,1,0]);
 const o=animatedSpriteObject({json,dataUrl:'data:image/png;base64,AAAA',id:7});
 assert.deepEqual([o.id,o.name,o.type,o.w,o.h,o.animation],[7,'heros','object',8,8,'idle']);assert.equal(o.spriteAnimation2d.clips.length,2);
});

test('WarLike ANIMATED sprite sheet: wrong or unsafe data refused or cleaned', async () => {
 const {json}=await fixture();
 assert.throws(()=>animatedSpriteComponent({...json,schema:'x'}),/WarLike ANIMATED/);
 const bad=structuredClone(json);bad.spriteAnimation2d.clips[0].grid.sequence=[0,99];assert.throws(()=>animatedSpriteComponent(bad),/cases invalides/);
 const odd=structuredClone(json);odd.spriteAnimation2d.clips[1].grid.durations=[0,500];odd.spriteAnimation2d.clips[1].name='idle';odd.spriteAnimation2d.clips[0].fps=1e9;odd.spriteAnimation2d.clips[0].extra='x';
 const c=animatedSpriteComponent(odd);assert.equal(c.clips.length,1,'duplicate name dropped');assert.equal(c.clips[0].fps,120);assert.equal('extra' in c.clips[0],false);
 const loose=structuredClone(json);loose.spriteAnimation2d.clips[1].grid.durations=[0,500];assert.deepEqual(animatedSpriteComponent(loose).clips[1].grid.durations,[1,1],'out-of-range durations → 1');
 assert.throws(()=>animatedSpriteObject({json,dataUrl:'javascript:1',id:1}),/PNG/);assert.throws(()=>animatedSpriteCell({cell:{width:0,height:5}}),/case/);
 assert.throws(()=>storedZipFiles(new Uint8Array(30)),/zip/);
});

test('native animated sheet import applies a normalized noncentral pivot, retaining legacy dimensions and placement',async()=>{
 const {json}=await fixture();
 const create=pivot=>animatedSpriteObject({json:{...json,pivot},dataUrl:'data:image/png;base64,AAAA',id:7,x:10,y:20});
 const o=create({x:0,y:.75});
 assert.deepEqual([o.x,o.y,o.w,o.h],[10,20,8,8]);
 assert.equal(o.spriteRenderer2d.enabled,true);
 assert.deepEqual([o.spriteRenderer2d.pivotX,o.spriteRenderer2d.pivotY],[0,.75]);
 for(const pivot of [null,undefined,{x:-.1,y:.5},{x:.5,y:1.1},{x:'0',y:1},{x:NaN,y:0},{x:0}]){
  assert.equal(create(pivot).spriteRenderer2d,undefined,'invalid or absent pivot preserves legacy default');
 }
 assert.deepEqual([create({x:1,y:0}).spriteRenderer2d.pivotX,create({x:1,y:0}).spriteRenderer2d.pivotY],[1,0]);
});

test('source resolution does not change physical size or raw socket coordinates',async()=>{
 const {json}=await fixture();
 const create=source=>animatedSpriteObject({json:source,dataUrl:'data:image/png;base64,AAAA',id:7});
 for(const ppm of [8,16,32,64,256]){
  const source={...json,cell:{width:2*ppm,height:ppm},pivot:{x:.25,y:.75},warlikeOriginals:{pixelsPerMeter:ppm},sockets:{mount:{clips:{idle:[{x:ppm,y:ppm/2},{x:ppm,y:ppm/2}]}}}};
  const o=create(source);
  assert.deepEqual([o.w,o.h],[128,64]);
  assert.deepEqual([o.spriteRenderer2d.pivotX,o.spriteRenderer2d.pivotY],[.25,.75]);
  assert.deepEqual(o.spriteAnimation2d.socketCell,{width:2*ppm,height:ppm});
  assert.equal(o.spriteAnimation2d.sockets.mount.idle[0].x,ppm);
 }
 assert.deepEqual([create({...json,pixelsPerMeter:32}).w,create({...json,pixelsPerMeter:32}).h],[16,16]);
 for(const ppm of [undefined,0,-1,'32',Infinity,1e-300,65537]){
  const o=create({...json,pixelsPerMeter:ppm});assert.deepEqual([o.w,o.h],[8,8]);
 }
});


test('animated sprite import carries an explicitly supplied fourth material slot without changing the pivot',async()=>{
 const {json}=await fixture(),dataUrl='data:image/png;base64,AAAA';
 const slots=['r','g','b','white'].map((channel,i)=>({channel,id:['Paint1','Paint2','Paint3','Insignia'][i],default:'#808080'}));
 const materialMask={encoding:'rgb-white-slot-weights',slots,dataUrl,colors:{Insignia:'#27408B',invalid:'#ff0000'}};
 const obj=animatedSpriteObject({json:{...json,pivot:{x:.25,y:.75}},dataUrl,id:7,materialMask});
 assert.deepEqual([obj.spriteRenderer2d.pivotX,obj.spriteRenderer2d.pivotY],[.25,.75]);
 assert.deepEqual(obj.spriteRenderer2d.materialMask.slots.map(s=>s.channel),['r','g','b','white']);
 assert.deepEqual(obj.spriteRenderer2d.materialMask.colors,{Insignia:'#27408b'});
 assert.throws(()=>animatedSpriteObject({json,dataUrl,id:7,materialMask:{...materialMask,encoding:'rgb-slot-weights'}}),/masque/);
 assert.equal(animatedSpriteObject({json,dataUrl,id:7}).spriteRenderer2d?.materialMask,undefined);
});
