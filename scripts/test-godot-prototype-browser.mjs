// GODOT.01 — real-browser proof of the isolated Godot Web prototype (godot/prototype-01).
//  The exported folder is served as plain static files, WITHOUT cross-origin isolation headers: the build has
//  no threads, so it must start on an ordinary static host.
//  For the 2D scene, then the 3D scene:
//   1. the runtime starts and publishes its state to the page (Godot version, renderer, node count);
//   2. the canvas really shows the scene: the expected colours are on screen where the objects are;
//   3. frames advance;
//   4. the page moves a named node with window.warlikeGodotCommand and Godot reports the new position, and the
//      picture changes; a command Godot does not know is refused with a message, not ignored.
//  Nothing leaves the origin: every outside request is blocked and counted.
// Usage: node scripts/test-godot-prototype-browser.mjs <exported folder>   (WARLIKE_CHROMIUM=/path/to/chrome)
import assert from 'node:assert/strict';
import {mkdir,writeFile,stat,readdir} from 'node:fs/promises';
import {gzipSync} from 'node:zlib';
import {readFileSync} from 'node:fs';
import path from 'node:path';
import {launch,serve,until} from './ws-export-browser.mjs';

const root=path.resolve(import.meta.dirname,'..'),folder=path.resolve(process.argv[2]||process.env.GODOT_PROTOTYPE_DIR||'');
if(!process.argv[2]&&!process.env.GODOT_PROTOTYPE_DIR)throw Error('Dossier exporté manquant : voir godot/prototype-01/README.md');
const output=path.join(root,'.validation-tools/godot-prototype');await mkdir(output,{recursive:true});
const checks=[],errors=[],outside=[],report={test:'godot-prototype-browser',result:'FAIL',checks,errors,outside,files:{}};
for(const name of await readdir(folder)){const size=(await stat(path.join(folder,name))).size;report.files[name]={bytes:size,...(size>1e5?{gzip:gzipSync(readFileSync(path.join(folder,name))).length}:{})}}
// A pixel of the screenshot counts as a colour when it is within `tolerance` of it on each channel.
const near=(pixel,[r,g,b],tolerance=40)=>Math.abs(pixel[0]-r)<=tolerance&&Math.abs(pixel[1]-g)<=tolerance&&Math.abs(pixel[2]-b)<=tolerance;
const pixels=(page,points)=>page.evaluate(async points=>{
 // Godot draws without preserveDrawingBuffer: read the canvas through a screenshot-like bitmap of the same frame.
 const canvas=document.querySelector('canvas'),bitmap=await createImageBitmap(canvas),copy=new OffscreenCanvas(bitmap.width,bitmap.height),ctx=copy.getContext('2d');ctx.drawImage(bitmap,0,0);
 return {width:bitmap.width,height:bitmap.height,samples:points.map(([x,y])=>[...ctx.getImageData(Math.round(x*bitmap.width),Math.round(y*bitmap.height),1,1).data])};
},points);
// Share of the canvas whose hue is the one asked for: lit 3D faces keep their hue, not their exact colour.
const share=async(page,hue)=>{const png=await page.locator('canvas').screenshot();return page.evaluate(async({data,hue})=>{
 const bitmap=await createImageBitmap(new Blob([new Uint8Array(data)],{type:'image/png'})),c=new OffscreenCanvas(bitmap.width,bitmap.height),ctx=c.getContext('2d');ctx.drawImage(bitmap,0,0);
 const d=ctx.getImageData(0,0,c.width,c.height).data,is={red:(r,g,b)=>r>80&&r>g*1.7&&r>b*1.7,green:(r,g,b)=>g>90&&g>r*1.25&&g>b*1.25,blue:(r,g,b)=>b>110&&b>r*1.5&&b>g*1.15,yellow:(r,g,b)=>r>180&&g>150&&b<140}[hue];
 let n=0;for(let i=0;i<d.length;i+=4)if(is(d[i],d[i+1],d[i+2]))n++;return n/(d.length/4)},{data:[...png],hue})};
// Centre of the pixels of one hue, as fractions of the canvas (null when there is none).
const centre=async(page,hue)=>{const png=await page.locator('canvas').screenshot();return page.evaluate(async({data,hue})=>{
 const bitmap=await createImageBitmap(new Blob([new Uint8Array(data)],{type:'image/png'})),c=new OffscreenCanvas(bitmap.width,bitmap.height),ctx=c.getContext('2d');ctx.drawImage(bitmap,0,0);
 const d=ctx.getImageData(0,0,c.width,c.height).data,is={blue:(r,g,b)=>b>110&&b>r*1.5&&b>g*1.15}[hue];let n=0,sx=0,sy=0;
 for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++){const i=(y*c.width+x)*4;if(is(d[i],d[i+1],d[i+2])){n++;sx+=x;sy+=y}}
 return n?{x:sx/n/c.width,y:sy/n/c.height,pixels:n}:null},{data:[...png],hue})};
const RED=[226,81,58];

let browser,site;
try{
 site=await serve(folder);browser=await launch();
 for(const mode of ['2d','3d']){
  const context=await browser.newContext({viewport:{width:960,height:540}}),page=await context.newPage();page.setDefaultTimeout(90000);
  page.on('pageerror',e=>errors.push(mode+': '+e.message));page.on('console',m=>{if(m.type()==='error')errors.push(mode+' console: '+m.text().slice(0,200))});
  await page.route('**/*',route=>{const url=new URL(route.request().url());if(url.origin===site.origin||['data:','blob:'].includes(url.protocol))return route.continue();outside.push(url.href);return route.abort()});
  const started=Date.now();
  await page.goto(site.origin+'/index.html?scene='+mode,{waitUntil:'domcontentloaded'});
  const probe=await until(page,()=>globalThis.warlikeGodotProbe?.event&&globalThis.warlikeGodotProbe,null,{timeout:90000}),ms=Date.now()-started;
  assert.equal(probe.mode,mode);assert.match(probe.godot,/^4\.7\.2/,'pinned Godot version: '+probe.godot);assert.equal(probe.renderer,'gl_compatibility');
  assert.equal(await page.evaluate(()=>globalThis.crossOriginIsolated),false,'runs without cross-origin isolation');
  // frames advance
  const first=(await until(page,()=>globalThis.warlikeGodotProbe.frames>=20&&globalThis.warlikeGodotProbe)).frames;
  const later=(await until(page,first=>globalThis.warlikeGodotProbe.frames>=first+40&&globalThis.warlikeGodotProbe,first)).frames;
  assert.ok(later>first,'frames advance');
  // the scene is on screen
  await page.screenshot({path:path.join(output,'scene-'+mode+'.png')});
  const before={red:await share(page,'red'),green:await share(page,'green'),[mode==='2d'?'yellow':'blue']:await share(page,mode==='2d'?'yellow':'blue')},third=Object.values(before)[2];
  assert.ok(before.red>.002,mode+': the red object is drawn ('+before.red+')');assert.ok(before.green>.05,mode+': the ground is drawn ('+before.green+')');assert.ok(third>.002,mode+': the third object is drawn ('+third+')');
  const ballBefore=mode==='3d'?await centre(page,'blue'):null;
  // the page drives a node
  const target=mode==='2d'?{op:'move',name:'Player',x:700,y:120}:{op:'move',name:'Ball',x:0,y:2.4,z:0};
  await page.evaluate(command=>globalThis.warlikeGodotCommand(JSON.stringify(command)),target);
  const moved=await until(page,name=>globalThis.warlikeGodotProbe.event!=='ready'&&globalThis.warlikeGodotProbe.positions?.[name],target.name);
  const state=await page.evaluate(()=>globalThis.warlikeGodotProbe);
  assert.deepEqual(state.positions[target.name].map(v=>Math.round(v*10)/10),mode==='2d'?[700,120]:[0,2.4,0],'Godot reports the commanded position: '+JSON.stringify(moved));
  await page.waitForTimeout(400);
  if(mode==='2d'){const sample=await pixels(page,[[700/960,120/540],[240/960,360/540]]);assert.ok(near(sample.samples[0],RED),'the red square is now at the commanded place: '+JSON.stringify(sample.samples));assert.ok(!near(sample.samples[1],RED),'and no longer at the old one')}
  if(mode==='3d'){const raised=await centre(page,'blue');assert.ok(raised&&ballBefore&&raised.y<ballBefore.y-.08,'the blue ball is drawn higher after the command: '+JSON.stringify([ballBefore,raised]))}
  await page.screenshot({path:path.join(output,'scene-'+mode+'-moved.png')});
  await page.evaluate(()=>globalThis.warlikeGodotCommand(JSON.stringify({op:'explode',name:'Cube'})));
  const refused=await until(page,()=>globalThis.warlikeGodotProbe.event==='error'&&globalThis.warlikeGodotProbe.message);
  assert.match(refused,/commande refusée/);
  const memory=await page.evaluate(()=>Math.round((performance.memory?.usedJSHeapSize||0)/1e6));
  checks.push(mode.toUpperCase()+': started in '+ms+' ms, Godot '+probe.godot+', '+probe.adapter+', '+probe.nodes+' nodes; colours on screen '+JSON.stringify(Object.fromEntries(Object.entries(before).map(([k,v])=>[k,Math.round(v*1000)/10+'%'])))+'; '+target.name+' moved to '+JSON.stringify(state.positions[target.name])+'; unknown command refused; JS heap '+memory+' MB');
  await context.close();
 }
 assert.deepEqual(outside,[],'no request leaves the origin');assert.deepEqual(errors,[]);
 report.result='PASS';
}catch(error){report.failure=String(error.stack||error);throw error}
finally{
 await writeFile(path.join(output,'report.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,1));
 await browser?.close();site?.server.closeAllConnections();site?.server.close();
}
