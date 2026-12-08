// LIGHT.2D.01 browser acceptance (Playwright + Chrome): a Global Light 2D lights only the light layers it
// targets. Default: sprites and décor lit, HUD and « unlit » full colour, camera background excluded;
// opting the background and the HUD in, and a light that targets décor only, are checked by pixels in Play.
// Usage: node scripts/test-light-2d-selective-browser.mjs [engine root] (WARLIKE_CHROMIUM = a Chrome binary).
import {mkdir} from 'node:fs/promises';
import {createServer} from 'node:http';import {readFile,stat} from 'node:fs/promises';import path from 'node:path';import {chromium} from 'playwright';import assert from 'node:assert/strict';
const root=path.resolve(process.argv[2]||'.'),out=path.join(root,'.validation-tools/light-2d');await mkdir(out,{recursive:true});
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.wasm':'application/wasm','.png':'image/png','.svg':'image/svg+xml'};
const server=createServer(async(req,res)=>{try{let f=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://x').pathname));if((await stat(f)).isDirectory())f=path.join(f,'index.html');res.writeHead(200,{'content-type':mime[path.extname(f)]||'application/octet-stream'});res.end(await readFile(f))}catch{res.writeHead(404);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
const b=await chromium.launch({executablePath:process.env.WARLIKE_CHROMIUM||undefined,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader']});const page=await (await b.newContext({viewport:{width:1400,height:900}})).newPage();
const errs=[];page.on('pageerror',e=>errs.push(e.message));page.on('console',m=>{if(m.type()==='error'&&!/404|Failed to load/.test(m.text()))errs.push(m.text())});page.on('dialog',d=>d.accept());
await page.goto(origin+'/',{waitUntil:'load'});await page.locator('#hubOverlay .hub-window').first().waitFor();
const I=p=>`(globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('${p}'):import('${p}'))`;
const st=code=>page.evaluate(`(async()=>{const {state,notify}=await ${I('/js/core/state.js')};${code}})()`);
await page.evaluate(`(async()=>{(await ${I('/js/core/project-hub.js')}).createProject('Light','2d')})()`);if(await page.locator('#hubOverlay').isVisible())await page.locator('#hubClose').click().catch(()=>{});
await page.waitForTimeout(1200);
await st(`const C=await ${I('/js/core/scene-camera-2d.js')};state.entities.length=0;
 const box=(name,x,color,extra={})=>({id:state.nextId++,name,type:'object',x,y:200,w:120,h:120,color,...extra});
 state.entities.push({id:state.nextId++,name:'Camera',type:'object',x:444,y:248,w:32,h:24,visible:false,camera2d:{...C.defaultSceneCamera2d(),backgroundMode:'solid',backgroundColor:'#e0e0e0',priority:10}});
 state.entities.push(box('Sprite',100,'#e04040'),box('Decor',300,'#40e040',{lightLayer2d:'props'}),box('Hud',500,'#4040e0',{lightLayer2d:'hud'}),box('Unlit',700,'#e0e040',{lightLayer2d:'unlit'}));
 state.entities.push({id:state.nextId++,name:'Global',type:'object',x:0,y:0,w:10,h:10,visible:false,light2d:{enabled:true,lightType:'global',color:'#ffffff',intensity:.25}});
 state.selected=[];state.camera.x=0;state.camera.y=0;state.camera.zoom=1;notify()`);
// the 2D canvas pixel at a scene point (centre of each box), in device pixels
const sample=()=>page.evaluate(async I=>{const {state}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__(I):import(I));const c=[...document.querySelectorAll('canvas')].find(c=>c.width>400&&c.offsetParent&&c.getContext('2d'));const d=c.getContext('2d'),r=c.width/c.clientWidth,cam=state.camera;
 const at=(x,y)=>[...d.getImageData(Math.round((x*cam.zoom+cam.x)*r),Math.round((y*cam.zoom+cam.y)*r),1,1).data].slice(0,3);return {sprite:at(160,260),decor:at(360,260),hud:at(560,260),unlit:at(760,260),bg:at(460,120)}},'/js/core/state.js');
await page.waitForTimeout(600);const editor=await sample();
// Inspector, like a user: the Global light's Target Layers, then a sprite's Light Layer.
await st(`state.selected=[state.entities.find(o=>o.name==='Global').id];notify()`);await page.waitForTimeout(300);
const openAll=()=>page.evaluate(()=>{for(const d of document.querySelectorAll('details.inspector-component'))d.open=true});await openAll();
const box=page.locator('input[data-light2d-target="background"]');assert.equal(await box.isChecked(),false,'background off by default');
assert.equal(await page.locator('input[data-light2d-target="hud"]').isChecked(),false,'HUD off by default');
await box.check();assert.deepEqual(await st(`return state.entities.find(o=>o.name==='Global').light2d.targets`),['background','tilemaps','sprites','props']);
await box.uncheck();
await st(`state.selected=[state.entities.find(o=>o.name==='Sprite').id];notify()`);await page.waitForTimeout(300);await openAll();
const layer=page.locator('select[aria-label="Couche d’éclairage 2D"]');await layer.selectOption('props');assert.equal(await st(`return state.entities.find(o=>o.name==='Sprite').lightLayer2d`),'props');
await layer.selectOption('auto');assert.equal(await st(`return state.entities.find(o=>o.name==='Sprite').lightLayer2d`),undefined);
await st(`state.selected=[];notify()`);
await page.locator('#play').click();await page.waitForTimeout(800);const play=await sample();await page.screenshot({path:path.join(out,'light-default.png')});
await st(`const g=state.entities.find(o=>o.name==='Global');g.light2d.targets=['background','tilemaps','sprites','props','hud'];notify()`);await page.waitForTimeout(500);const all=await sample();await page.screenshot({path:path.join(out,'light-all.png')});
await st(`const g=state.entities.find(o=>o.name==='Global');g.light2d.targets=['props'];notify()`);await page.waitForTimeout(500);const decorOnly=await sample();await page.screenshot({path:path.join(out,'light-props.png')});
await page.locator('#play').click();await page.waitForTimeout(300);
console.log(JSON.stringify({editor,play,all,decorOnly,errs}));
const dark=v=>Math.max(...v)<90,full=v=>Math.max(...v)>160;
assert.ok(dark(play.sprite)&&dark(play.decor),'sprites and décor are lit (dimmed) by default');assert.ok(full(play.hud)&&full(play.unlit),'HUD and unlit stay full colour');assert.ok(full(play.bg),'background excluded by default');
assert.ok(dark(all.bg)&&dark(all.hud),'background and HUD opt in');assert.ok(full(all.unlit),'unlit never lit');
assert.ok(full(decorOnly.sprite)&&dark(decorOnly.decor),'a light targeting only décor leaves sprites unlit');
assert.deepEqual(errs,[]);await b.close();server.close();console.log('LIGHT.2D.01 browser check passed');
