// Real-browser check of the FPS weapon model + HUD and the RTS command layer (control
// groups, formation cycle, fog of war). Usage: node scripts/test-fps-rts-browser.mjs
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright';
import {complete3dRoute} from '../tests/complete-3d-route-fixture.mjs';
import {exportGamePackage} from '../js/core/game-build.js';
const root=path.resolve(import.meta.dirname,'..'),output=path.join(root,'.validation-tools/fps-rts');
await mkdir(output,{recursive:true});
const fetcher=async url=>{try{const b=await readFile(url);return {ok:true,json:async()=>JSON.parse(b),text:async()=>b.toString(),arrayBuffer:async()=>b.buffer.slice(b.byteOffset,b.byteOffset+b.length)}}catch{return {ok:false,status:404}}};
async function build(name,input){
 const result=await exportGamePackage(input,{fetcher}),zip=await result.blob.arrayBuffer(),v=new DataView(zip),directory=path.join(output,name);let offset=0;
 while(v.getUint32(offset,true)===0x04034b50){const size=v.getUint32(offset+18,true),len=v.getUint16(offset+26,true),extra=v.getUint16(offset+28,true),file=new TextDecoder().decode(new Uint8Array(zip,offset+30,len)),start=offset+30+len+extra,target=path.join(directory,file);await mkdir(path.dirname(target),{recursive:true});await writeFile(target,new Uint8Array(zip,start,size));offset=start+size;}
}
// FPS: the route fixture, player placed past the door facing the combat target, with an assault rifle.
const fps=complete3dRoute(),player=fps.entities.find(o=>o.playable3d);player.y=-40;player.fpsWeapon={preset:'assaultRifle'};
await build('fps',fps);
// RTS: same map, third-person, four player units + one far hostile; fog of war on.
const rts=complete3dRoute(),rp=rts.entities.find(o=>o.playable3d);rp.cameraRig.mode='thirdPerson';
let nextId=Math.max(...rts.entities.map(o=>o.id))+1;
for(let i=0;i<4;i++)rts.entities.push({id:nextId++,type:'mesh3d',assetId:'primitive-cube',name:'Unité '+(i+1),x:-120+i*60,y:520,w:32,h:48,depth3d:32,elevation3d:0,color:'#4a8',colorCustomized:true,team:1,tags:['rts-unit'],tacticalUnit:{fogOfWar:true,visionRange:260,attackRange:120,damage:4},stats:{health:40,maxHealth:40}});
rts.entities.push({id:nextId++,type:'mesh3d',assetId:'primitive-cube',name:'Ennemi lointain',x:2200,y:-1400,w:32,h:48,depth3d:32,elevation3d:0,color:'#a44',colorCustomized:true,team:2,ai:{enabled:true},stats:{health:40,maxHealth:40}});
await build('rts',rts);
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.glb':'model/gltf-binary','.wasm':'application/wasm','.svg':'image/svg+xml'};
const server=createServer(async(req,res)=>{const file=path.resolve(output,'.'+decodeURIComponent(new URL(req.url,'http://local').pathname));if(file!==output&&!file.startsWith(output+path.sep)){res.writeHead(403).end();return;}try{const target=path.extname(file)?file:path.join(file,'index.html');res.setHeader('Content-Type',mime[path.extname(target)]||'application/octet-stream');res.end(await readFile(target));}catch{res.writeHead(404).end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
let browser,page;const errors=[],report={};
const wait=async(fn,arg=null,timeout=30000)=>{const t=Date.now();while(Date.now()-t<timeout){if(await page.evaluate(fn,arg))return;await new Promise(r=>setTimeout(r,50));}throw Error('timeout: '+fn);};
async function open(name){
 const context=await browser.newContext({viewport:{width:1280,height:800}});page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
 await page.goto(origin+'/'+name+'/',{waitUntil:'domcontentloaded'});await page.getByRole('button',{name:'Jouer',exact:true}).click();
 await wait(async()=>{const {runtimeSession}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('./js/core/runtime-session.js'):import('./js/core/runtime-session.js'));return runtimeSession.phase==='ready';});
 await page.waitForTimeout(600);
}
try{
 browser=await chromium.launch({headless:true,...(process.env.WARLIKE_CHROMIUM?{executablePath:process.env.WARLIKE_CHROMIUM}:{}),args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--in-process-gpu']});
 console.log('FPS weapon');await open('fps');
 await wait(()=>!document.querySelector('.warlike-fps-hud')?.hidden);
 assert.equal(await page.locator('.fps-ammo b').textContent(),'30');
 const fpsMeasure=page.evaluate(()=>new Promise(r=>{let n=0;const t=performance.now();const f=()=>{n++;if(performance.now()-t<900)requestAnimationFrame(f);else r(n/((performance.now()-t)/1000))};requestAnimationFrame(f)}));
 await page.keyboard.down('f');await page.waitForTimeout(900);await page.keyboard.up('f');report.fpsRate=Math.round(await fpsMeasure);
 const fpsState=await page.evaluate(async()=>{const {state}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('./js/core/state.js'):import('./js/core/state.js'));const p=state.entities.find(o=>o.playable3d),t=state.entities.find(o=>o.name==='Cible de combat');return {ammo:p._fpsWeapon.ammo,reserve:p._fpsWeapon.reserve,target:t.stats.health,hud:document.querySelector('.fps-ammo b').textContent};});
 report.fps=fpsState;assert.ok(fpsState.ammo<30,'rifle fired');assert.equal(String(fpsState.ammo),fpsState.hud,'HUD shows live ammo');
 await page.keyboard.press('r');await page.waitForTimeout(150);
 report.fps.reloadVisible=await page.evaluate(()=>!document.querySelector('.fps-reload').hidden);assert.ok(report.fps.reloadVisible,'reload bar shown');
 await page.screenshot({path:path.join(output,'fps.png')});
 console.log('RTS commands');await open('rts');
 const ids=await page.evaluate(async()=>{const {state,notify}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('./js/core/state.js'):import('./js/core/state.js'));const ids=state.entities.filter(o=>o.tags?.includes('rts-unit')).map(o=>o.id);state.selected=ids.slice(0,2);notify();return ids;});
 await page.locator('#viewport').click({position:{x:5,y:5}}).catch(()=>{});
 await page.keyboard.press('Control+1');
 await page.evaluate(async()=>{const {state,notify}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('./js/core/state.js'):import('./js/core/state.js'));state.selected=[];notify();});
 await page.keyboard.press('1');
 const recalled=await page.evaluate(async()=>{const {state}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('./js/core/state.js'):import('./js/core/state.js'));return [...state.selected];});
 report.rts={recalled};assert.deepEqual(recalled.sort(),ids.slice(0,2).sort(),'control group 1 recalled');
 await page.keyboard.press('Alt+f');
 report.rts.formation=await page.evaluate(async()=>(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('./js/core/viewport-3d-shared.js'):import('./js/core/viewport-3d-shared.js'))).view3d.rtsFormation);assert.ok(report.rts.formation);
 await wait(async()=>{const {state}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('./js/core/state.js'):import('./js/core/state.js'));return state.entities.find(o=>o.name==='Ennemi lointain')._fogHidden===true;});
 report.rts.fogHidesFarEnemy=true;
 await page.screenshot({path:path.join(output,'rts.png')});
 assert.deepEqual(errors,[],'page errors');
 console.log(JSON.stringify({result:'PASS',report}));
}catch(e){console.error('FAIL',e.message,JSON.stringify({report,errors}));process.exitCode=1;}
finally{await browser?.close();server.close();}
