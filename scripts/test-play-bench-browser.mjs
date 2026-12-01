// Real-browser check of the showcases as hosted games and of the in-game benchmark of the player page.
//   · play.html?game=vitrine-2d : the 2D showcase starts from its menu and runs; its first images were drawn
//     without the atmosphere, which is there afterwards;
//   · play.html?game=vitrine-2d&bench=1 : the game starts by itself as for a player; the whole atmosphere, the
//     scene alone, the layers of the page with and without three parts, the canvas path; the report is shown
//     and can be copied; the scene and the engine get their settings back;
//   · …&bench=1&start=clean : the atmosphere switched off before the first image, each part alone followed by
//     the scene alone, then the whole atmosphere and the canvas path with one part taken away at a time;
//   · …&bench=1&start=matrix : six ways of starting the game, each on a page loaded afresh, the lines carried in
//     the address; one report at the end;
//   · play.html?game=vitrine-3d&bench=1 : the 3D showcase, measured as it is.
// Usage: node scripts/test-play-bench-browser.mjs [2d] [clean] [matrix] [3d]   (all four without argument ; WARLIKE_CHROMIUM=/path/to/chrome ; WARLIKE_SHOTS=/folder).
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,writeFile,stat} from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright';
// (a page that reloads itself destroys the context of a reading in progress: that reading is simply made again)
const until=async(page,predicate,arg,{timeout=30000}={})=>{const end=Date.now()+timeout;for(;;){try{if(await page.evaluate(predicate,arg))return}catch(error){if(!/context|navigat|closed/i.test(String(error?.message)))throw error}if(Date.now()>end)throw Error('Attente dépassée : '+String(predicate).slice(0,160));await page.waitForTimeout(100)}};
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
 // What a finished benchmark left: its report, and the state of the game.
 const finished=async(page,name)=>{
  await page.bringToFront();await until(page,()=>!!globalThis.__WARLIKE_BENCH__,null,{timeout:200000});
  const out=await page.evaluate(async()=>({...globalThis.__WARLIKE_BENCH__,shown:document.getElementById('warlikeBenchReport')?.querySelector('textarea')?.value||'',chip:!!document.getElementById('warlikeBench'),path:(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/atmosphere-2d.js'):import('/js/core/atmosphere-2d.js'))).post2dPath(),playing:(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'))).state.playing,air:(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'))).state.entities.filter(o=>o.sky||o.weather||o.volume).map(o=>(o.sky||o.weather||o.volume).enabled),layers:[...document.querySelectorAll('[data-warlike-post-layer]')].length}));
  if(process.env.WARLIKE_SHOTS)await writeFile(path.join(process.env.WARLIKE_SHOTS,'bench-'+name+'.png'),await page.screenshot());
  console.log(out.text);
  assert.ok(!out.lines.some(l=>l.startsWith('Erreur')),'no error in the report: '+out.lines.join(' | '));assert.equal(out.shown,out.text,'the report is shown, ready to be copied');assert.equal(out.chip,false,'the progress note is removed');
  assert.match(out.lines.at(-1),/^Onglet : affiché du début à la fin$/);
  assert.ok(out.playing&&out.air.every(v=>v===true),'the game still runs, its atmosphere switched on again: '+JSON.stringify(out.air));assert.equal(out.path,out.results.auto.kept,'and the engine has its own choice back');
  return out};
 const good=(key,r)=>assert.ok(r&&r.images>8&&r.fps>3&&r.script>0,'measured « '+key+' » : '+JSON.stringify(r));
 const PACE='\\d+ images\\/s · script du rendu [\\d.]+ ms';
 if(part('2d')){
  // The showcase as a hosted game: its menu, then the game.
  {const {context,page,outside}=await open('/play.html?game=vitrine-2d');
   await until(page,()=>!!globalThis.__WARLIKE_PLAYER__,null,{timeout:60000});
   const started=await page.evaluate(()=>globalThis.__WARLIKE_PLAYER__);assert.deepEqual([started.game,started.entities],['vitrine-2d',125],'the 2D showcase is loaded: '+JSON.stringify(started));
   assert.equal(await page.evaluate(()=>document.title),'Vitrine 2D · Plateforme');assert.equal(await page.evaluate(()=>!!globalThis.__WARLIKE_BENCH__||!!document.getElementById('warlikeBench')),false,'no benchmark unless the address asks for it');
   await page.getByRole('button',{name:'Jouer',exact:true}).click();await until(page,async()=>(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'))).state.playing);
   // The first images of a built game go without the atmosphere, then it is there.
   await until(page,async()=>(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/atmosphere-hold.js'):import('/js/core/atmosphere-hold.js'))).atmosphereHold2d().done,null,{timeout:60000});await page.waitForTimeout(2000);
   const game=await page.evaluate(async()=>{const {state}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js')),g=(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/logic-sequences.js'):import('/js/core/logic-sequences.js'))).sequenceRuntime.globals,c=document.getElementById('canvas'),{atmosphereHold2d}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/atmosphere-hold.js'):import('/js/core/atmosphere-hold.js')),top=c.getContext('2d').getImageData(Math.round(c.width/2),6,1,1).data;return {playing:state.playing,objects:state.entities.length,hour:g.sky_hour,size:[c.width,c.height],hold:atmosphereHold2d(),sky:[...top]}});
   assert.ok(game.playing&&game.objects>=125&&game.hour>15&&game.size[0]===1280,'the game runs, its Sky has its hour: '+JSON.stringify(game));
   assert.ok(game.hold.done&&game.hold.frames>=45&&game.hold.frames<=360,'its first images were held back: '+JSON.stringify(game.hold));assert.ok(game.sky[3]===255,'and the sky is drawn afterwards (opaque at the top of the picture): '+game.sky);
   if(process.env.WARLIKE_SHOTS)await writeFile(path.join(process.env.WARLIKE_SHOTS,'bench-vitrine-2d-game.png'),await page.screenshot());
   assert.deepEqual(outside,[],'the hosted showcase asks nothing outside the site');checks.push('play.html?game=vitrine-2d: menu, the first '+game.hold.frames+' images without the atmosphere, then the game with it');await context.close()}
  // The benchmark, as a player gets the game.
  {const {context,page}=await open('/play.html?game=vitrine-2d&bench=1'),out=await finished(page,'vitrine-2d-report');
   assert.match(out.lines[0],/^Jeu : vitrine-2d · 2D · \d+ objets · canvas de 1280 × 720 \(densité 1\) · héros immobile$/);
   assert.match(out.lines[1],/^Atmosphère de la scène : 1 Sky · 1 Weather · 1 Volume, dessinés comme pour un joueur \(le moteur les a retenus pendant les \d+ premières images\)$/);
   for(const key of ['auto','plain','layers','layersNoSky','layersNoFog','layersNoBloom','layersNoGrade','layersNoVignette','canvas','last'])good(key,out.results[key]);
   assert.ok(['canvas','layers'].includes(out.results.auto.kept),'left to itself the engine keeps a path: '+out.results.auto.kept);assert.match(out.lines[2],/^Toute l’atmosphère, moteur laissé à lui-même : \d+ images par seconde .* · chemin gardé : (canvas|calques de la page)$/);
   assert.match(out.lines[3],new RegExp('^Scène seule \\(atmosphère coupée\\) : '+PACE+'$'));
   assert.equal(out.results.layers.layersShown,true,'the forced layers are really shown');assert.match(out.lines[4],new RegExp('^Calques de la page : tout '+PACE+' · sans le ciel '+PACE+' · sans le brouillard '+PACE+' · sans le bloom '+PACE+' · sans l’étalonnage '+PACE+' · sans la vignette '+PACE+'$'));
   assert.match(out.lines[5],new RegExp('^Chemin canvas, toute l’atmosphère : '+PACE+'$'));assert.match(out.lines[6],new RegExp('^Scène seule, à la fin : '+PACE+'$'));assert.equal(out.lines.length,8);
   // On this machine the glow of the layers goes through a software WebGL: without bloom that path is cheaper.
   assert.ok(out.results.layersNoBloom.script<out.results.layers.script,'the layers without bloom cost less: '+out.results.layers.script+' / '+out.results.layersNoBloom.script);
   assert.ok(out.results.last.script<=out.results.plain.script*1.6+1,'the scene alone at the end costs what it cost before: '+out.results.plain.script+' / '+out.results.last.script);assert.equal(out.layers>0,true);
   await page.getByRole('button',{name:'Fermer et jouer'}).click();await until(page,()=>!!globalThis.__WARLIKE_PLAYER__&&!new URLSearchParams(location.search).has('bench'),null,{timeout:60000});
   assert.equal(await page.evaluate(()=>!!globalThis.__WARLIKE_BENCH__),false,'the button reloads the plain game');
   report['2d']=Object.fromEntries(Object.entries(out.results).map(([k,r])=>[k,[Math.round(r.fps),r.script]]));checks.push('benchmark of the 2D showcase as a player gets it: kept path « '+out.results.auto.kept+' », layers with and without three parts, canvas path, report shown');await context.close()}
 }
 if(part('clean')){
  const {context,page}=await open('/play.html?game=vitrine-2d&bench=1&start=clean'),out=await finished(page,'vitrine-2d-clean-report');
  assert.match(out.lines[1],/^Atmosphère de la scène : 1 Sky · 1 Weather · 1 Volume, coupés avant la première image$/);
  good('first',out.results.first);good('last',out.results.last);good('auto',out.results.auto);good('layers',out.results.layers);good('canvas',out.results.canvas);
  for(const key of ['sky','clouds','fog','vignette','grade','bloom']){good(key,out.results[key]);good(key+' then alone',out.results[key+'After'])}
  for(const key of ['noSky','noFog','noBloom','noGrade','noVignette'])good(key,out.results[key]);
  assert.match(out.lines[2],new RegExp('^Scène seule, canvas où l’atmosphère n’a jamais été dessinée : '+PACE+'$'));
  for(const [i,name] of ['Ciel seul','Voile des nuages seul','Brouillard seul','Vignette seule (chemin canvas)','Étalonnage seul (chemin canvas)','Bloom seul (chemin canvas)'].entries())assert.ok(out.lines[3+i].startsWith(name+' : ')&&new RegExp(' → puis scène seule : '+PACE+'$').test(out.lines[3+i]),out.lines[3+i]);
  assert.match(out.lines[9],/^Toute l’atmosphère, moteur laissé à lui-même : \d+ images par seconde .* · chemin gardé : (canvas|calques de la page)$/);assert.match(out.lines[10],/^Toute l’atmosphère, calques de la page : /);
  assert.match(out.lines[11],new RegExp('^Toute l’atmosphère, chemin canvas : '+PACE+'$'));
  assert.match(out.lines[12],new RegExp('^Toute l’atmosphère moins une partie \\(chemin canvas\\) : sans le ciel '+PACE+' · sans le brouillard .* · sans le bloom .* · sans l’étalonnage .* · sans la vignette '+PACE+'$'));
  assert.match(out.lines[13],/^Scène seule, à la fin : /);assert.equal(out.lines.length,15);
  // On this machine every part is drawn on the processor: the filters cost more than the scene alone, taking one away makes the image cheaper.
  assert.ok(out.results.grade.script>out.results.first.script&&out.results.bloom.script>out.results.first.script,'the filters cost more than the scene alone: '+JSON.stringify([out.results.first.script,out.results.grade.script,out.results.bloom.script]));
  assert.ok(out.results.noBloom.script<out.results.canvas.script&&out.results.noGrade.script<out.results.canvas.script,'taking a filter away makes the image cheaper: '+JSON.stringify([out.results.canvas.script,out.results.noBloom.script,out.results.noGrade.script]));
  report.clean=Object.fromEntries(Object.entries(out.results).map(([k,r])=>[k,[Math.round(r.fps),r.script]]));checks.push('benchmark with a clean start: the scene alone, six parts each followed by the scene alone, the whole atmosphere, one part taken away at a time');await context.close();
 }
 if(part('matrix')){
  const {context,page}=await open('/play.html?game=vitrine-2d&bench=1&start=matrix'),loads=[];page.on('framenavigated',frame=>{if(frame===page.mainFrame())loads.push(new URL(frame.url()).searchParams.get('step'))});
  await page.bringToFront();await until(page,()=>!!globalThis.__WARLIKE_BENCH__&&new URLSearchParams(location.search).get('step')==='5',null,{timeout:420000});
  const out=await page.evaluate(()=>({...globalThis.__WARLIKE_BENCH__,shown:document.getElementById('warlikeBenchReport')?.querySelector('textarea')?.value||''}));console.log(out.text);
  if(process.env.WARLIKE_SHOTS)await writeFile(path.join(process.env.WARLIKE_SHOTS,'bench-vitrine-2d-matrix-report.png'),await page.screenshot());
  assert.deepEqual(loads,['1','2','3','4','5'],'one page load for each start after the first');assert.equal(out.shown,out.text);
  assert.ok(!out.lines.some(l=>l.startsWith('Erreur')),'no error in the report: '+out.lines.join(' | '));assert.equal(out.lines.length,8,'the game, six starts, the tab: '+out.lines.join(' | '));
  assert.match(out.lines[0],/^Jeu : vitrine-2d · 2D · \d+ objets · canvas de 1280 × 720/);
  const names=['Retenue de 45 images','Retenue de 300 images','Retenue de 300 images, le ciel seul deux secondes, puis tout','Retenue de 45 images, calques de la page dès la première image','Retenue de 45 images, ciel et brouillard sans post-traitement','Retenue de 45 images, de nouveau'];
  names.forEach((name,i)=>assert.ok(out.lines[1+i].startsWith(name+' : toute l’atmosphère ')&&new RegExp('^.* : toute l’atmosphère '+PACE+' · chemin (gardé|forcé) : (canvas|calques de la page|aucun) → scène seule '+PACE+'$').test(out.lines[1+i]),out.lines[1+i]));
  assert.match(out.lines[4],/ · chemin forcé : calques de la page → /);assert.match(out.lines[5],/ · chemin gardé : aucun → /,'nothing to post-process on that start');
  assert.match(out.lines[7],/^Onglet : affiché du début à la fin \(chaque démarrage sur une page rechargée\)$/);
  checks.push('matrix of starts: six page loads, one report');await context.close();
 }
 if(part('3d')){
  const {context,page}=await open('/play.html?game=vitrine-3d&bench=1');await page.bringToFront();
  // The tab is hidden for a moment during the measurement (as the page sees it): that measurement is made again.
  await until(page,()=>/mesure du jeu/.test(document.getElementById('warlikeBench')?.textContent||''),null,{timeout:120000});await page.waitForTimeout(1500);
  await page.evaluate(()=>{let state='hidden';Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>state});document.dispatchEvent(new Event('visibilitychange'));setTimeout(()=>{state='visible';document.dispatchEvent(new Event('visibilitychange'))},600)});
  await until(page,()=>!!globalThis.__WARLIKE_BENCH__,null,{timeout:200000});
  const out=await page.evaluate(()=>globalThis.__WARLIKE_BENCH__);console.log(out.text);
  assert.deepEqual(out.tab,{redone:1,spoiled:0},'one measurement made again');assert.match(out.lines.at(-1),/^Onglet : masqué par moments — les 1 mesure\(s\) touchées ont été refaites, onglet affiché$/);
  assert.ok(!out.lines.some(l=>l.startsWith('Erreur')),'no error in the report: '+out.lines.join(' | '));assert.match(out.lines[0],/^Jeu : vitrine-3d · 3D · 131 objets · canvas de \d+ × \d+ /);
  assert.ok(out.results.auto.images>5&&out.results.auto.fps>1,'the 3D game is measured: '+JSON.stringify(out.results.auto));assert.equal(out.lines.length,3);
  report['3d']=[Math.round(out.results.auto.fps)];checks.push('benchmark of the 3D showcase: measured, report shown');await context.close();
 }
 assert.deepEqual(errors,[]);
 console.log(JSON.stringify({result:'PASS',checks,report}));
}catch(error){console.error(JSON.stringify({result:'FAIL',error:String(error?.stack||error).slice(0,1800),errors,checks,report}));process.exitCode=1}
finally{await browser?.close();server.close()}
