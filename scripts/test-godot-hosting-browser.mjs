// GODOT.02 — real-browser proof of the hosting pipeline (godot/hosting-proof): a runtime whose WebAssembly binary is
// stored compressed under 25 MiB, downloaded, verified and decompressed by the WarLike loader, then run by Godot.
//  The local server answers like a static host: ETag and 304, « must-revalidate » by default, « immutable » for the
//  content-hashed files of runtime/immutable/ (the rule added to _headers).
//   1. no file of the runtime is above the Cloudflare Pages limit;
//   2. cold start: 2D scene on screen, binary transferred, timings published;
//   3. warm start: 3D scene on screen, binary taken from the browser cache;
//   4. a binary with one byte changed is refused BEFORE the engine script is even loaded;
//   5. a truncated binary, a missing binary, a corrupt archive whose hash matches: each has its own error;
//   6. a network failure on the first try is retried once and the game starts;
//   7. update: a new runtime.json naming a new binary is picked up on the next load, without clearing anything;
//   8. memory: peak resident memory of the page process, loader against the plain 39 MB export.
// Usage: node scripts/test-godot-hosting-browser.mjs <exported folder (plain export, for the memory comparison)>
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import {readFile,readdir,stat,writeFile,mkdir} from 'node:fs/promises';
import {readFileSync,readdirSync} from 'node:fs';
import path from 'node:path';
import {mkdtemp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {chromium} from 'playwright';
import {launch,until} from './ws-export-browser.mjs';

const root=path.resolve(import.meta.dirname,'..'),proof=path.join(root,'godot/hosting-proof'),plain=process.argv[2]?path.resolve(process.argv[2]):null;
const output=path.join(root,'.validation-tools/godot-hosting');await mkdir(output,{recursive:true});
const LIMIT=25*1024*1024,checks=[],errors=[],report={test:'godot-hosting-browser',result:'FAIL',checks,errors,files:{}};
const mime={'.html':'text/html','.js':'text/javascript','.json':'application/json','.wasm':'application/wasm','.pck':'application/octet-stream','.gz':'application/gzip','.png':'image/png'};
const sha=data=>createHash('sha256').update(data).digest('hex');
const manifest=JSON.parse(await readFile(path.join(proof,'runtime/runtime.json'),'utf8')),wasmName=manifest.files.wasm.path,good=await readFile(path.join(proof,'runtime',wasmName));
// Broken or updated copies of the runtime folder, built in memory: /v/<name>/<file>.
const flipped=Buffer.from(good);flipped[flipped.length>>1]^=0xff;
const garbage=Buffer.from(good);garbage.fill(0x55,4096,8192);
const second=gzipSync(readFileSync(plain?path.join(plain,'index.wasm'):path.join(proof,'runtime',wasmName)),{level:6}),secondName='immutable/index.'+sha(second).slice(0,12)+'.wasm.gz';
const withWasm=(extra)=>JSON.stringify({...manifest,files:{...manifest.files,wasm:{...manifest.files.wasm,...extra}}});
const variants={
 flipped:{[wasmName]:flipped},
 truncated:{[wasmName]:good.subarray(0,good.length-1000)},
 missing:{[wasmName]:null},
 garbage:{[wasmName]:garbage,'runtime.json':Buffer.from(withWasm({sha256:sha(garbage)}))},
 flaky:{},
 update:{'runtime.json':Buffer.from(JSON.stringify(manifest))}
};
const hits=new Map();let flakyFailures=1;
const server=createServer(async(req,res)=>{
 const url=new URL(req.url,'http://local'),pathname=decodeURIComponent(url.pathname);hits.set(pathname,(hits.get(pathname)||0)+1);
 let body,name=pathname;
 const variant=pathname.match(/^\/v\/([a-z]+)\/(.+)$/);
 if(variant){
  const [,id,file]=variant;if(id==='flaky'&&file===wasmName&&flakyFailures-->0){res.writeHead(200,{'Content-Type':'application/gzip','Content-Length':good.length});res.write(good.subarray(0,200000));setTimeout(()=>req.socket.destroy(),50);return}
  const override=variants[id]?.[file];if(override===null){res.writeHead(404).end();return}
  body=override??(id==='update'&&file===secondName?second:null);name=file;
  if(!body)try{body=await readFile(path.join(proof,'runtime',file))}catch{res.writeHead(404).end();return}
 }else if(pathname.startsWith('/plain/')&&plain){try{body=await readFile(path.join(plain,pathname.slice(7)||'index.html'))}catch{res.writeHead(404).end();return}}
 else{const file=path.resolve(proof,'.'+(pathname.endsWith('/')?pathname+'index.html':pathname));if(!file.startsWith(proof+path.sep)){res.writeHead(403).end();return}try{body=await readFile(file)}catch{res.writeHead(404).end();return}}
 const etag='"'+sha(body).slice(0,16)+'"',hashed=name.includes('immutable/');
 const headers={'Content-Type':mime[path.extname(name)]||'application/octet-stream',ETag:etag,'Cache-Control':hashed?'public, max-age=31536000, immutable':'public, max-age=0, must-revalidate'};
 if(req.headers['if-none-match']===etag){res.writeHead(304,headers).end();return}
 res.writeHead(200,{...headers,'Content-Length':body.length});res.end(body);
});
await new Promise(done=>server.listen(0,'127.0.0.1',done));const origin='http://127.0.0.1:'+server.address().port;

const share=async(page,hue)=>{const png=await page.locator('canvas').screenshot();return page.evaluate(async({data,hue})=>{
 const bitmap=await createImageBitmap(new Blob([new Uint8Array(data)],{type:'image/png'})),c=new OffscreenCanvas(bitmap.width,bitmap.height),ctx=c.getContext('2d');ctx.drawImage(bitmap,0,0);
 const d=ctx.getImageData(0,0,c.width,c.height).data,is={red:(r,g,b)=>r>80&&r>g*1.7&&r>b*1.7,green:(r,g,b)=>g>90&&g>r*1.25&&g>b*1.25}[hue];
 let n=0;for(let i=0;i<d.length;i+=4)if(is(d[i],d[i+1],d[i+2]))n++;return n/(d.length/4)},{data:[...png],hue})};
const boot=page=>until(page,()=>globalThis.warlikeGodotBoot?.state!=='loading'&&globalThis.warlikeGodotBoot,null,{timeout:120000});
const watch=(page,label)=>{page.on('pageerror',e=>errors.push(label+': '+e.message))};
async function scene(page,mode,label){
 const probe=await until(page,()=>globalThis.warlikeGodotProbe?.frames>=20&&globalThis.warlikeGodotProbe,null,{timeout:90000});
 assert.equal(probe.mode,mode);assert.match(probe.godot,/^4\.7\.2/);
 const red=await share(page,'red'),green=await share(page,'green');assert.ok(red>.002&&green>.05,label+': the scene is drawn (red '+red+', green '+green+')');
 await page.screenshot({path:path.join(output,label+'.png')});return probe;
}
// Renderer processes alive now, with their peak resident memory (VmHWM, kB).
function renderers(){
 const found=new Map();
 for(const entry of readdirSync('/proc')){if(!/^\d+$/.test(entry))continue;
  try{if(!readFileSync('/proc/'+entry+'/cmdline','utf8').includes('--type=renderer'))continue;
   found.set(entry,Number((readFileSync('/proc/'+entry+'/status','utf8').match(/VmHWM:\s+(\d+)/)||[])[1]||0))}catch{/* process gone */}}
 return found;
}
let browser;
try{
 // ---- 1. size limit -------------------------------------------------------------------------------------------
 for(const name of (await readdir(path.join(proof,'runtime'),{recursive:true})).filter(n=>path.extname(n))){const size=(await stat(path.join(proof,'runtime',name))).size;report.files[name]=size;assert.ok(size<=LIMIT,name+' is under 25 MiB ('+size+')')}
 assert.equal(sha(good),manifest.files.wasm.sha256,'the committed binary matches its manifest');
 checks.push('largest file '+Math.max(...Object.values(report.files))+' bytes, limit '+LIMIT+'; WASM '+manifest.files.wasm.rawBytes+' → '+manifest.files.wasm.bytes+' bytes');
 // An ordinary profile, kept on disk: a private window keeps its cache in memory and does not store a 10 MB file,
 // so it downloads the binary again at every load (measured; noted in godot/hosting-proof/README.md).
 const context=await chromium.launchPersistentContext(await mkdtemp(path.join(tmpdir(),'godot-hosting-')),{headless:true,viewport:{width:960,height:540},...(process.env.WARLIKE_CHROMIUM?{executablePath:process.env.WARLIKE_CHROMIUM}:{}),args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--in-process-gpu']});
 browser=context;const page=await context.newPage();page.setDefaultTimeout(120000);watch(page,'main');
 // ---- 2. cold start, 2D ---------------------------------------------------------------------------------------
 await page.goto(origin+'/index.html?scene=2d',{waitUntil:'domcontentloaded'});
 const cold=await boot(page);assert.equal(cold.state,'ready',JSON.stringify(cold));
 assert.equal(cold.fromCache,false);assert.equal(cold.compressedBytes,manifest.files.wasm.bytes);assert.equal(cold.rawBytes,manifest.files.wasm.rawBytes,'every decompressed byte reached Godot');
 await scene(page,'2d','cold-2d');
 assert.equal(await page.evaluate(()=>typeof globalThis.fetch==='function'&&!String(globalThis.fetch).includes('virtual')),true,'the page fetch is restored after start');
 checks.push('cold start 2D: total '+cold.totalMs+' ms (download '+cold.downloadMs+', verify '+cold.verifyMs+', decompress + start '+cold.startMs+'), '+cold.transferBytes+' bytes transferred');
 // ---- 3. warm start, 3D ---------------------------------------------------------------------------------------
 const before=hits.get('/runtime/'+wasmName);
 await page.goto(origin+'/index.html?scene=3d',{waitUntil:'domcontentloaded'});
 const warm=await boot(page);assert.equal(warm.state,'ready',JSON.stringify(warm));assert.equal(warm.fromCache,true,'the binary comes from the browser cache');
 assert.equal(hits.get('/runtime/'+wasmName),before,'no second request for the immutable binary');
 await scene(page,'3d','warm-3d');
 checks.push('warm start 3D: total '+warm.totalMs+' ms (download '+warm.downloadMs+', verify '+warm.verifyMs+', decompress + start '+warm.startMs+'), binary from cache, verified again');
 // ---- 4 and 5. refused binaries -------------------------------------------------------------------------------
 for(const [id,code,pattern] of [['flipped','INTEGRITY',/empreinte ne correspond pas.*pas été exécuté/],['truncated','SIZE',/incomplet/],['missing','DOWNLOAD',/répondu 404/],['garbage','DECOMPRESS',/décompression/]]){
  const p=await context.newPage();p.setDefaultTimeout(120000);const local=[];p.on('pageerror',e=>local.push(e.message));
  await p.goto(origin+'/index.html?scene=2d&runtime=/v/'+id+'/',{waitUntil:'domcontentloaded'});
  const failed=await boot(p);assert.equal(failed.state,'error',id+': '+JSON.stringify(failed));assert.equal(failed.code,code,id+': '+JSON.stringify(failed));assert.match(failed.message,pattern);
  assert.equal(await p.evaluate(()=>globalThis.warlikeGodotProbe===undefined),true,id+': Godot never ran');
  if(code!=='DECOMPRESS')assert.equal(await p.evaluate(()=>typeof globalThis.Engine),'undefined',id+': the engine script was not even loaded');
  assert.equal(await p.locator('#bootRetry').isVisible(),true,id+': a retry button is offered');assert.match(await p.locator('#bootDetail').innerText(),new RegExp('^'+code+' · '));
  if(id==='flipped')await p.screenshot({path:path.join(output,'refused-integrity.png')});
  checks.push(id+': refused with '+code+' — « '+failed.message+' »');await p.close();
 }
 // ---- 6. one network failure, retried -------------------------------------------------------------------------
 {const p=await context.newPage();p.setDefaultTimeout(120000);watch(p,'flaky');await p.goto(origin+'/index.html?scene=2d&runtime=/v/flaky/',{waitUntil:'domcontentloaded'});
  const retried=await boot(p);assert.equal(retried.state,'ready',JSON.stringify(retried));assert.equal(retried.downloadAttempts,2);await scene(p,'2d','retried-2d');checks.push('connection cut while the binary was arriving: retried once, game started');await p.close()}
 // ---- 7. update: a new manifest names a new binary ------------------------------------------------------------
 {const p=await context.newPage();p.setDefaultTimeout(120000);watch(p,'update');const url=origin+'/index.html?scene=2d&runtime=/v/update/';
  await p.goto(url,{waitUntil:'domcontentloaded'});const first=await boot(p);assert.equal(first.state,'ready');assert.equal(first.compressedBytes,good.length);
  await p.goto(url,{waitUntil:'domcontentloaded'});const cached=await boot(p);assert.equal(cached.fromCache,true);
  variants.update['runtime.json']=Buffer.from(withWasm({path:secondName,bytes:second.length,sha256:sha(second)}));
  await p.goto(url,{waitUntil:'domcontentloaded'});const updated=await boot(p);assert.equal(updated.state,'ready',JSON.stringify(updated));
  assert.equal(updated.compressedBytes,second.length,'the new binary is used');assert.equal(updated.fromCache,false,'and it was downloaded');await scene(p,'2d','updated-2d');
  checks.push('update: new runtime.json → new binary ('+secondName+') downloaded on the next load, nothing cleared by hand');await p.close()}
 await context.close();browser=null;
 // ---- 8. memory: loader against the plain export --------------------------------------------------------------
 if(plain){
  const measure=async url=>{const already=renderers(),b=await launch(),c=await b.newContext({viewport:{width:960,height:540}}),p=await c.newPage();p.setDefaultTimeout(120000);
   await p.goto(url,{waitUntil:'domcontentloaded'});await until(p,()=>globalThis.warlikeGodotProbe?.frames>=40,null,{timeout:120000});
   const peak=Math.max(0,...[...renderers()].filter(([pid])=>!already.has(pid)).map(([,kb])=>kb));await b.close();return peak};
  const loaderKb=await measure(origin+'/index.html?scene=3d'),plainKb=await measure(origin+'/plain/index.html?scene=3d');
  report.memory={loaderPeakMb:Math.round(loaderKb/1024),plainPeakMb:Math.round(plainKb/1024)};
  assert.ok(loaderKb>0&&plainKb>0,'peak memory read for both pages');
  assert.ok(loaderKb<plainKb+80*1024,'the loader does not add more than 80 MB of peak memory ('+JSON.stringify(report.memory)+')');
  checks.push('peak memory of the page process, 3D scene: loader '+report.memory.loaderPeakMb+' MB, plain 39 MB export '+report.memory.plainPeakMb+' MB');
 }else checks.push('memory comparison skipped: no plain export given');
 assert.deepEqual(errors,[]);report.result='PASS';
}catch(error){report.failure=String(error.stack||error);throw error}
finally{await writeFile(path.join(output,'report.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,1));await browser?.close();server.closeAllConnections();server.close()}
