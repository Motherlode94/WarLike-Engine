import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright';
// Serve the actual module graph at its repository-relative paths.
const jsRoot=new URL('../js/',import.meta.url);
const server=createServer(async(req,res)=>{
 const pathname=new URL(req.url,'http://127.0.0.1').pathname;
 if(pathname==='/'){res.setHeader('Content-Type','text/html');res.end('<canvas width="16" height="16"></canvas>');return;}
 // Restrict requests to JavaScript modules under js/; unknown paths must not return HTML.
 if(!/^\/js\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_.-]+\.js$/.test(pathname)){
  res.writeHead(404);res.end('Not found');return;
 }
 try{
  const source=await readFile(new URL(pathname.slice(4),jsRoot));
  res.setHeader('Content-Type','text/javascript; charset=utf-8');res.end(source);
 }catch(error){
  res.writeHead(error.code==='ENOENT'?404:500);res.end('Module unavailable');
 }
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
let browser;
try{browser=await chromium.launch({headless:true});const page=await browser.newPage();await page.goto('http://127.0.0.1:'+server.address().port);
 const result=await page.evaluate(async()=>{const {drawSpriteSheet2d}=await import('/js/core/sprite-animation-2d.js');const sheet=document.createElement('canvas');sheet.width=48;sheet.height=16;const sc=sheet.getContext('2d');['#ff0000','#00ff00','#0000ff'].forEach((color,i)=>{sc.fillStyle=color;sc.fillRect(i*16,0,16,16);});const image=new Image();image.src=sheet.toDataURL();await image.decode();const ctx=document.querySelector('canvas').getContext('2d');const entity={x:0,y:0,w:16,h:16,spriteAnimation2d:{enabled:true,frames:3,fps:4,loop:true,editorFrame:2,grid:{columns:3,rows:1,sequence:[0,1,2],durations:[1,2,1]}}};return [[0,false],[0,true],[.5,true],[.75,true]].map(([time,playing])=>{if(!drawSpriteSheet2d(ctx,image,entity,time,playing))throw Error('Draw failed');return Array.from(ctx.getImageData(8,8,1,1).data);});});
 assert.deepEqual(result,[[0,0,255,255],[255,0,0,255],[0,255,0,255],[0,0,255,255]]);
 const tint=await page.evaluate(async()=>{
  const {drawSpriteSheet2d,tintedSpriteImage2d}=await import('/js/core/sprite-animation-2d.js');
  const src=document.createElement('canvas');src.width=4;src.height=2;
  const sc=src.getContext('2d');const data=sc.createImageData(4,2);
  for(let i=0;i<8;i++)data.data.set(i%4<2?[200,100,50,128]:[50,200,100,255],i*4);
  sc.putImageData(data,0,0);const image=new Image();image.src=src.toDataURL();await image.decode();
  const ctx=document.querySelector('canvas').getContext('2d');ctx.imageSmoothingEnabled=false;
  const entity={x:0,y:0,w:2,h:2,spriteRenderer2d:{tint:'#ff8000',opacity:.5},spriteAnimation2d:{enabled:true,frames:2,fps:1,loop:true}};
  const sample=(time,color)=>{entity.spriteRenderer2d.tint=color;ctx.clearRect(0,0,16,16);ctx.globalAlpha=.5;if(!drawSpriteSheet2d(ctx,image,entity,time,true))throw Error('Draw failed');return [...ctx.getImageData(0,0,1,1).data]};
  return {first:sample(0,'#ff8000'),second:sample(1,'#00ffff'),white:sample(0,'#ffffff'),neutral:tintedSpriteImage2d(image,'#ffffff')===image,cached:tintedSpriteImage2d(image,'#ff8000')===tintedSpriteImage2d(image,'#ff8000')};
 });
 assert.ok(tint.neutral&&tint.cached);
 const near=(got,want)=>got.forEach((v,i)=>assert.ok(Math.abs(v-want[i])<=5,JSON.stringify({got,want})));
 near(tint.first,[200,50,0,64]);near(tint.second,[0,200,100,128]);near(tint.white,[200,100,50,64]);
 const cache=await page.evaluate(async()=>{
  const {drawSpriteSheet2d}=await import('/js/core/sprite-animation-2d.js');
  const sheet=document.createElement('canvas');sheet.width=2048;sheet.height=2048;
  const sc=sheet.getContext('2d');sc.fillStyle='#ffffff';sc.fillRect(0,0,2048,2048);
  const image=new Image();image.src=sheet.toDataURL();await image.decode();
  const ctx=document.querySelector('canvas').getContext('2d');
  const proto=CanvasRenderingContext2D.prototype,original=proto.getImageData;let reads=0;
  proto.getImageData=function(...args){reads++;return original.apply(this,args)};
  const entities=Array.from({length:16},(_,i)=>({x:0,y:0,w:16,h:16,
   spriteRenderer2d:{tint:'#'+(0x102030+i*0x070707).toString(16).padStart(6,'0')},
   spriteAnimation2d:{enabled:true,frames:2,fps:1,loop:true,grid:{columns:16,rows:16,sequence:[0,1]}}}));
  const render=()=>{for(const t of [0,1])for(const e of entities)if(!drawSpriteSheet2d(ctx,image,e,t,true))throw Error('Draw failed')};
  try{render();const first=reads;render();return {first,second:reads-first}}finally{proto.getImageData=original}
 });
 assert.equal(cache.first,32);assert.equal(cache.second,0,'16 colors, two cells: no repeated readback on warm cache');
 const animated=await page.evaluate(async()=>{
  const {drawSpriteSheet2d,spriteTintCacheStats2d}=await import('/js/core/sprite-animation-2d.js');
  const sheet=document.createElement('canvas'),mask=document.createElement('canvas');
  sheet.width=mask.width=1024;sheet.height=mask.height=1024;
  const sc=sheet.getContext('2d'),mc=mask.getContext('2d');
  for(let i=0;i<16;i++){
   const x=(i%4)*256,y=Math.floor(i/4)*256;
   sc.fillStyle='#808080';sc.fillRect(x,y,256,256);
   mc.fillStyle='#ff0000';mc.fillRect(x,y,128,256);mc.fillStyle='#ffffff';mc.fillRect(x+128,y,128,256);
  }
  const image=new Image();image.src=sheet.toDataURL();await image.decode();
  const dataUrl=mask.toDataURL(),ctx=document.querySelector('canvas').getContext('2d');
  ctx.globalAlpha=1;ctx.imageSmoothingEnabled=false;
  const colors=Array.from({length:16},(_,i)=>'#'+(0x102030+i*0x070707).toString(16).padStart(6,'0'));
  const entities=colors.map(color=>({x:0,y:0,w:16,h:16,
   spriteRenderer2d:{materialMask:{encoding:'rgb-white-slot-weights',slots:[{channel:'r',id:'Paint1',default:'#808080'},{channel:'white',id:'Insignia',default:'#808080'}],colors:{Paint1:color,Insignia:'#ffff00'},dataUrl}},
   spriteAnimation2d:{enabled:true,frames:16,fps:1,loop:true,grid:{columns:4,rows:4,sequence:Array.from({length:16},(_,i)=>i)}}}));
  // Trigger mask image load, then wait for actual recolouring, not a fixed sleep.
  let loaded=false;
  for(let i=0;i<100;i++){drawSpriteSheet2d(ctx,image,entities[0],0,true);const p=ctx.getImageData(12,8,1,1).data;if(p[0]===255&&p[1]===255&&p[2]===0){loaded=true;break}await new Promise(r=>setTimeout(r,20))}
  if(!loaded)throw Error('Material mask not ready');
  const proto=CanvasRenderingContext2D.prototype,original=proto.getImageData;let reads=0;
  proto.getImageData=function(...args){reads++;return original.apply(this,args)};
  const render=()=>{for(let frame=0;frame<16;frame++)for(const e of entities)if(!drawSpriteSheet2d(ctx,image,e,frame,true))throw Error('Draw failed')};
  try{render();const cold=reads;render();return {cold,warm:reads-cold,stats:spriteTintCacheStats2d()}}finally{proto.getImageData=original}
 });
 assert.ok(animated.cold>=500,'real mask + colour readbacks for first animation cycle');
 assert.equal(animated.warm,0,'16 animated material palettes × 16 frames: no repeated readbacks after warmup');
 assert.ok(animated.stats.entries>=256&&animated.stats.entries<=animated.stats.entryLimit);
 assert.ok(animated.stats.pixels<=animated.stats.pixelLimit);
 console.log('SpriteFrames Canvas2D browser acceptance passed (including tint, alpha, cache and frame selection)');
}finally{await browser?.close();await new Promise(resolve=>server.close(resolve));}
