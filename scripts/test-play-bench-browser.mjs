// Real-browser check of the showcases as hosted games and of the in-game benchmark of the player page.
//   · play.html?game=vitrine-2d : the 2D showcase starts from its menu and runs;
//   · play.html?game=vitrine-2d&bench=1 : the game starts by itself, every measurement is made, the report
//     is shown and can be copied; the engine is given back its own choice of path;
//   · play.html?game=vitrine-3d&bench=1 : the same for the 3D showcase.
// Usage: node scripts/test-play-bench-browser.mjs [2d] [3d]   (both without argument ; WARLIKE_CHROMIUM=/path/to/chrome ; WARLIKE_SHOTS=/folder).
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,writeFile,stat} from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright';
const until=async(page,predicate,arg,{timeout=30000}={})=>{const end=Date.now()+timeout;for(;;){if(await page.evaluate(predicate,arg))return;if(Date.now()>end)throw Error('Attente dépassée : '+String(predicate).slice(0,160));await page.waitForTimeout(100)}};
const root=path.resolve(import.meta.dirname,'..'),wanted=process.argv.slice(2),part=name=>!wanted.length||wanted.includes(name);
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.wasm':'application/wasm','.png':'image/png','.svg':'image/svg+xml','.glb':'model/gltf-binary','.jpg':'image/jpeg','.webp':'image/webp'};
const server=createServer(async(req,res)=>{try{let file=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://local').pathname));if(!file.startsWith(root)){res.writeHead(403).end();return}if((await stat(file)).isDirectory())file=path.join(file,'index.html');res.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');res.end(await readFile(file))}catch{res.writeHead(404).end()}});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
let browser;const errors=[],checks=[],report={};
try{
 browser=await chromium.launch({headless:true,...(process.env.WARLIKE_CHROMIUM?{executablePath:process.env.WARLIKE_CHROMIUM}:{}),args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--in-process-gpu']});
 const origin='http://127.0.0.1:'+server.address().port;
 const open=async address=>{const context=await browser.newContext({viewport:{width:1280,height:720}}),page=await context.newPage(),outside=[];
  page.on('pageerror',error=>errors.push(error.message));page.on('console',message=>{const text=message.text();if(message.type()==='error'&&!/404/.test(text))errors.push(text.slice(0,300))});page.on('dialog',dialog=>dialog.accept());page.setDefaultTimeout(60000);
  await context.route('**/*',route=>{const url=new URL(route.request().url());if(url.origin===origin||['blob:','data:'].includes(url.protocol))return route.continue();outside.push(url.href);return route.abort()});
  await page.goto(origin+address,{waitUntil:'load'});return {context,page,outside}};
 if(part('2d')){
  // The showcase as a hosted game: its menu, then the game.
  {const {context,page,outside}=await open('/play.html?game=vitrine-2d');
   await until(page,()=>!!globalThis.__WARLIKE_PLAYER__,null,{timeout:60000});
   const started=await page.evaluate(()=>globalThis.__WARLIKE_PLAYER__);assert.deepEqual([started.game,started.entities],['vitrine-2d',125],'the 2D showcase is loaded: '+JSON.stringify(started));
   assert.equal(await page.evaluate(()=>document.title),'Vitrine 2D · Plateforme');assert.equal(await page.evaluate(()=>!!globalThis.__WARLIKE_BENCH__||!!document.getElementById('warlikeBench')),false,'no benchmark unless the address asks for it');
   await page.getByRole('button',{name:'Jouer',exact:true}).click();await until(page,async()=>(await import('/js/core/state.js')).state.playing);await page.waitForTimeout(2500);
   const game=await page.evaluate(async()=>{const {state}=await import('/js/core/state.js'),g=(await import('/js/core/logic-sequences.js')).sequenceRuntime.globals,c=document.getElementById('canvas');return {playing:state.playing,objects:state.entities.length,hour:g.sky_hour,size:[c.width,c.height]}});
   assert.ok(game.playing&&game.objects>=125&&game.hour>15&&game.size[0]===1280,'the game runs, its Sky has its hour: '+JSON.stringify(game));
   if(process.env.WARLIKE_SHOTS)await writeFile(path.join(process.env.WARLIKE_SHOTS,'bench-vitrine-2d-game.png'),await page.screenshot());
   assert.deepEqual(outside,[],'the hosted showcase asks nothing outside the site');checks.push('play.html?game=vitrine-2d: menu, then the game runs ('+game.objects+' objects)');await context.close()}
  // The benchmark: starts the game itself, measures, shows its report.
  {const {context,page}=await open('/play.html?game=vitrine-2d&bench=1');await page.bringToFront();
   await until(page,()=>!!globalThis.__WARLIKE_BENCH__,null,{timeout:150000});
   const out=await page.evaluate(async()=>({...globalThis.__WARLIKE_BENCH__,shown:document.getElementById('warlikeBenchReport')?.querySelector('textarea')?.value||'',chip:!!document.getElementById('warlikeBench'),path:(await import('/js/core/atmosphere-2d.js')).post2dPath(),playing:(await import('/js/core/state.js')).state.playing,air:(await import('/js/core/state.js')).state.entities.filter(o=>o.sky||o.weather||o.volume).map(o=>(o.sky||o.weather||o.volume).enabled)}));
   if(process.env.WARLIKE_SHOTS)await writeFile(path.join(process.env.WARLIKE_SHOTS,'bench-vitrine-2d-report.png'),await page.screenshot());
   console.log(out.text);
   assert.ok(!out.lines.some(l=>l.startsWith('Erreur')),'no error in the report: '+out.lines.join(' | '));assert.equal(out.shown,out.text,'the report is shown, ready to be copied');assert.equal(out.chip,false,'the progress note is removed');
   assert.match(out.lines[0],/^Jeu : vitrine-2d · 2D · \d+ objets · canvas de 1280 × 720 \(densité 1\) · héros immobile$/);assert.match(out.lines[1],/^Atmosphère de la scène : 1 Sky · 1 Weather · 1 Volume$/);
   for(const key of ['plain','auto','canvas','layers','gpu']){const r=out.results[key];assert.ok(r&&r.images>20&&r.fps>3&&r.median>0&&r.p95>=r.median&&r.worst>=r.p95,'measured « '+key+' » : '+JSON.stringify(r));assert.ok(r.script>0,'with the script time of the render pass: '+key)}
   assert.ok(['canvas','layers'].includes(out.results.auto.kept),'left to itself the engine keeps a path: '+out.results.auto.kept);assert.equal(out.results.layers.layersShown,true,'the forced layers are really shown');assert.equal(out.results.canvas.layersShown,false);
   assert.equal(out.lines.length,8);assert.match(out.lines.at(-1),/^Onglet : affiché du début à la fin$/);assert.ok(out.lines.filter(l=>/images par seconde · entre deux images : [\d.]+ ms le plus souvent/.test(l)).length===5);
   assert.ok(out.playing&&out.air.every(v=>v!==false),'the game still runs, its atmosphere switched on again');assert.equal(out.path,out.results.auto.kept,'and the engine has its own choice back');
   // Without its atmosphere the scene is not slower than with it.
   assert.ok(out.results.plain.script<=out.results.canvas.script+1,'the scene alone costs no more than with its atmosphere: '+out.results.plain.script+' / '+out.results.canvas.script);
   await page.getByRole('button',{name:'Fermer et jouer'}).click();assert.equal(await page.locator('#warlikeBenchReport').count(),0);
   report['2d']=Object.fromEntries(Object.entries(out.results).map(([k,r])=>[k,[Math.round(r.fps),r.script]]));checks.push('benchmark of the 2D showcase: five measurements, kept path « '+out.results.auto.kept+' », report shown');await context.close()}
 }
 if(part('3d')){
  const {context,page}=await open('/play.html?game=vitrine-3d&bench=1');await page.bringToFront();
  await until(page,()=>!!globalThis.__WARLIKE_BENCH__,null,{timeout:150000});
  const out=await page.evaluate(()=>globalThis.__WARLIKE_BENCH__);console.log(out.text);
  assert.ok(!out.lines.some(l=>l.startsWith('Erreur')),'no error in the report: '+out.lines.join(' | '));assert.match(out.lines[0],/^Jeu : vitrine-3d · 3D · 131 objets · canvas de \d+ × \d+ /);
  assert.ok(out.results.auto.images>5&&out.results.auto.fps>1,'the 3D game is measured: '+JSON.stringify(out.results.auto));assert.equal(out.lines.length,3);
  report['3d']=[Math.round(out.results.auto.fps)];checks.push('benchmark of the 3D showcase: measured, report shown');await context.close();
 }
 assert.deepEqual(errors,[]);
 console.log(JSON.stringify({result:'PASS',checks,report}));
}catch(error){console.error(JSON.stringify({result:'FAIL',error:String(error?.stack||error).slice(0,1800),errors,checks,report}));process.exitCode=1}
finally{await browser?.close();server.close()}
