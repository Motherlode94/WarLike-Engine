import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright';
const moduleSource=await readFile(new URL('../js/core/sprite-animation-2d.js',import.meta.url));
const server=createServer((req,res)=>{if(req.url==='/sprite.js'){res.setHeader('Content-Type','text/javascript');res.end(moduleSource);}else{res.setHeader('Content-Type','text/html');res.end('<canvas width="16" height="16"></canvas>');}});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
let browser;
try{browser=await chromium.launch({headless:true});const page=await browser.newPage();await page.goto('http://127.0.0.1:'+server.address().port);
 const result=await page.evaluate(async()=>{const {drawSpriteSheet2d}=await import('/sprite.js');const sheet=document.createElement('canvas');sheet.width=48;sheet.height=16;const sc=sheet.getContext('2d');['#ff0000','#00ff00','#0000ff'].forEach((color,i)=>{sc.fillStyle=color;sc.fillRect(i*16,0,16,16);});const image=new Image();image.src=sheet.toDataURL();await image.decode();const ctx=document.querySelector('canvas').getContext('2d');const entity={x:0,y:0,w:16,h:16,spriteAnimation2d:{enabled:true,frames:3,fps:4,loop:true,editorFrame:2,grid:{columns:3,rows:1,sequence:[0,1,2],durations:[1,2,1]}}};return [[0,false],[0,true],[.5,true],[.75,true]].map(([time,playing])=>{if(!drawSpriteSheet2d(ctx,image,entity,time,playing))throw Error('Draw failed');return Array.from(ctx.getImageData(8,8,1,1).data);});});
 assert.deepEqual(result,[[0,0,255,255],[255,0,0,255],[0,255,0,255],[0,0,255,255]]);
 const tint=await page.evaluate(async()=>{
  const {drawSpriteSheet2d,tintedSpriteImage2d}=await import('/sprite.js');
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
 console.log('SpriteFrames Canvas2D browser acceptance passed (including tint, alpha, cache and frame selection)');
}finally{await browser?.close();await new Promise(resolve=>server.close(resolve));}
