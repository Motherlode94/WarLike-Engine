// Sky and weather controls in a real browser (Chromium):
//  Inspector   the Sky's « Rayons de lumière », « Brume » (custom) and the Weather's « Température globale »
//              are edited in the Inspector; a Sky created from the menu shows clouds.
//  Rendering   in Play, facing the sun: sun shafts are drawn (the image near the sun is brighter than with the
//              rays off), the clouds are in the sky, the custom haze tints the distance.
//  Scripts     a Blueprint (« Ciel et météo · Régler une valeur ») sets the rays; a WarScript turns the weather
//              to snow (Weather.SetType) and reads the global temperature, which falls below 0 °C.
//  Stop        restores the Sky and the Weather; the exported game draws the same shafts.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import {exportScene,serve,launch,until} from './ws-export-browser.mjs';

const root=path.resolve(import.meta.dirname,'..'),output=path.join(root,'.validation-tools/sky-weather');
await mkdir(output,{recursive:true});
const checks=[],errors=[],report={test:'sky-weather-browser',result:'FAIL',checks,errors};
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.wasm':'application/wasm','.svg':'image/svg+xml','.glb':'model/gltf-binary','.jpg':'image/jpeg','.webp':'image/webp'};
const editorServer=createServer(async(req,res)=>{
 const pathname=decodeURIComponent(new URL(req.url,'http://local').pathname),file=path.resolve(root,'.'+pathname);
 if(file!==root&&!file.startsWith(root+path.sep)){res.writeHead(403).end();return}
 const target=path.extname(file)?file:path.join(file,'index.html');
 try{const data=await readFile(target);if(res.destroyed)return;res.writeHead(200,{'Content-Type':mime[path.extname(target)]||'application/octet-stream'});res.end(data)}catch(error){if(res.destroyed)return;if(res.headersSent){res.destroy(error);return}res.writeHead(['ENOENT','ENOTDIR','EISDIR'].includes(error.code)?404:500).end()}
});
await new Promise(done=>editorServer.listen(0,'127.0.0.1',done));
const load=module=>`(globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/${module}'):import('/js/${module}'))`;
const gameLoad=module=>`globalThis.__WARLIKE_IMPORT__('js/${module}')`;
async function play(context,origin,{errors=[]}={}){
 const page=await context.newPage();page.setDefaultTimeout(150000);
 page.on('pageerror',error=>errors.push(error.message));
 await page.route('**/*',route=>{const url=new URL(route.request().url());return url.origin===origin||['data:','blob:'].includes(url.protocol)?route.continue():route.abort()});
 await page.goto(origin+'/',{waitUntil:'domcontentloaded'});
 await page.getByRole('button',{name:'Jouer',exact:true}).click();
 const allow=page.locator('#scriptTrustAllow');if(await allow.isVisible({timeout:1500}).catch(()=>false))await allow.click();
 await until(page,async()=>(await globalThis.__WARLIKE_IMPORT__('js/core/runtime-session.js')).runtimeSession.phase==='ready',null,{timeout:120000});
 return page;
}
// Mean brightness of the top half of the canvas (where the sun is when the camera faces it).
async function topBrightness(page){
 const box=await page.locator('#canvas3d').boundingBox(),png=await page.screenshot({clip:{x:box.x,y:box.y,width:box.width,height:box.height/2},timeout:180000});
 return page.evaluate(async b64=>{const bitmap=await createImageBitmap(await (await fetch('data:image/png;base64,'+b64)).blob());const c=new OffscreenCanvas(bitmap.width,bitmap.height),g=c.getContext('2d');g.drawImage(bitmap,0,0);
  const d=g.getImageData(0,0,c.width,c.height).data;let sum=0;for(let i=0;i<d.length;i+=4)sum+=d[i]*.299+d[i+1]*.587+d[i+2]*.114;return Math.round(sum/(d.length/4)*10)/10},png.toString('base64'));
}
// Turns the scene camera towards the sun (the direction the renderer used last frame), looking up.
const faceSun=mod=>new Function(`return (async()=>{const [{state},{view3d},{sceneCameraView}]=await Promise.all([${mod('core/state.js')},${mod('core/viewport-3d-shared.js')},${mod('core/scene-camera-3d.js')}]);const sun=view3d.lastSunDirection,cam=state.entities.find(o=>o.sceneCamera3d);if(!sun||!cam)return null;let best=-2,rot=0;for(let r=0;r<360;r+=5){cam.rotation=r;const f=sceneCameraView(cam,state.entities).forward;const d=f[0]*sun[0]+f[2]*sun[2];if(d>best){best=d;rot=r}}cam.rotation=rot;cam.rotationX3d=-25;return rot})()`);
const envScript=`using UnityEngine;
public class Climate : MonoBehaviour {
    public float temperature = 99f; public string kind = "";
    public float startAfter = 0f; bool done;
    // Snow only once the test has measured the clear view (the editor sets the delay).
    void Update() {
        if (!done && Time.time > startAfter) { Weather.SetType("snow", 1f, 0f); Weather.Set("temperature", 3f); done = true; }
        if (done) { temperature = Weather.Temperature(); kind = Weather.GetType(); }
    }
}`;
const raysGraph={version:3,variables:[],nodes:[{id:'event',kind:'event',x:40,y:150,event:'start'},{id:'set',kind:'action',x:340,y:150,action:{type:'environmentSet',key:'rayIntensity',value:1.6}}],links:[{from:'event',to:'set',port:'next'}]};

let browser,game;
try{
 browser=await launch();
 const context=await browser.newContext({viewport:{width:1280,height:860}}),page=await context.newPage();page.setDefaultTimeout(120000);
 page.on('pageerror',e=>errors.push('editor: '+e.message));page.on('dialog',d=>d.accept());
 page.on('console',m=>{if(m.type()==='error'&&!/404|Failed to load resource/.test(m.text()))errors.push('console: '+m.text().slice(0,200))});
 await page.goto('http://127.0.0.1:'+editorServer.address().port,{waitUntil:'load'});
 await page.locator('body.reference-engine').waitFor();
 await page.evaluate(new Function(`return (async()=>{const [{createProject},{state,notify},{createCleanStarterScene3d},{createSceneItem}]=await Promise.all([${load('core/project-hub.js')},${load('core/state.js')},${load('core/clean-starter-scene.js')},${load('core/editor-create-catalog.js')}]);
  createProject('Ciel et météo','3d');state.entities=createCleanStarterScene3d();state.nextId=20;notify();
  for(let i=0;i<10;i++){createSceneItem('cube');const c=state.entities.at(-1);Object.assign(c,{name:'Tronc '+i,x:-300+i*64,y:-200,w:18,h:520,depth3d:18,elevation3d:0,color:'#3a2a20',colorCustomized:true})}
  createSceneItem('weather');const w=state.entities.at(-1);Object.assign(w.weather,{type:'cloudy',intensity:.1});
  createSceneItem('sky');const s=state.entities.at(-1);s.sky.hour=16.8;s.sky.cloudSpeed=0;
  const cam=state.entities.find(o=>o.sceneCamera3d);Object.assign(cam,{x:0,y:600,elevation3d:2.5});cam.sceneCamera3d.mode='fixed';
  state.selected=[s.id];notify()})()`));
 await page.locator('#hubClose').click().catch(()=>{});
 const sky=new Function(`return (async()=>{const {state}=await ${load('core/state.js')};const s=state.entities.find(o=>o.sky),w=state.entities.find(o=>o.weather);return {sky:JSON.parse(JSON.stringify(s.sky)),weather:JSON.parse(JSON.stringify(w.weather))}})()`);
 assert.equal((await page.evaluate(sky)).sky.clouds,true,'a Sky from the menu shows clouds');
 // ---- Inspector: the Sky's rays and custom haze ------------------------------------------------------------------
 const field=label=>page.locator(`[aria-label="${label}"]`);
 await field('Rayons de lumière (à travers les nuages et les arbres)').waitFor({state:'attached'});
 await field('Rayons de lumière (à travers les nuages et les arbres)').evaluate(b=>{b.checked=true;b.dispatchEvent(new Event('change'))});
 await field('Brume').evaluate(s=>{s.value='custom';s.dispatchEvent(new Event('change'))});
 await field('Brume · couleur').evaluate(i=>{i.value='#d0a070';i.dispatchEvent(new Event('change'))});
 let saved=await page.evaluate(sky);
 assert.equal(saved.sky.rays,true);assert.equal(saved.sky.haze,'custom');assert.equal(saved.sky.hazeColor,'#d0a070');
 checks.push('Inspector: Sky › rays on, haze custom #d0a070 stored; a new Sky shows clouds');
 // Weather › global temperature, from the Inspector too.
 await page.evaluate(new Function(`return (async()=>{const {state,notify}=await ${load('core/state.js')};state.selected=[state.entities.find(o=>o.weather).id];notify()})()`));
 await field('Température globale (pilote l’eau Gaia : glace, vapeur)').waitFor({state:'attached'});
 await field('Température globale (pilote l’eau Gaia : glace, vapeur)').evaluate(b=>{b.checked=true;b.dispatchEvent(new Event('change'))});
 saved=await page.evaluate(sky);assert.equal(saved.weather.globalTemperature,true);
 const before=JSON.stringify(saved);
 // ---- Play: rays off (Blueprint sets them later), then on --------------------------------------------------------
 await page.evaluate(new Function(`return (async()=>{const {state,notify}=await ${load('core/state.js')};state.entities.find(o=>o.sky).sky.rayIntensity=0;state.selected=[];notify()})()`));
 const startPlay=async()=>{await page.locator('#play').click();const allow=page.locator('#scriptTrustAllow');if(await allow.isVisible({timeout:1500}).catch(()=>false))await allow.click();
  await until(page,new Function(`return (async()=>{const {state}=await ${load('core/state.js')};return state.playing})()`));await page.waitForTimeout(1200);await page.evaluate(faceSun(load));await page.waitForTimeout(1500)};
 const stopPlay=async()=>{await page.locator('#play').click();await until(page,new Function(`return (async()=>{const {state}=await ${load('core/state.js')};return !state.playing})()`))};
 const frame=new Function(`return (async()=>{const {view3d}=await ${load('core/viewport-3d-shared.js')};return {shafts:view3d.lastShafts,clouds:view3d.lastSkyEffects?.clouds,haze:view3d.lastSkyEffects?.haze,temperature:view3d.globalTemperature}})()`);
 await startPlay();
 const off=await page.evaluate(frame);
 await page.screenshot({path:path.join(output,'rays-off.png'),timeout:180000});
 assert.equal(off.shafts,null,'rays at 0: no shafts');assert.ok(off.clouds&&off.clouds.cover>0,'clouds in the sky');
 assert.deepEqual(off.haze.color.map(v=>Math.round(v*255)),[208,160,112],'custom haze colour used');
 await stopPlay();
 // A Blueprint on the Sky turns the rays up at Start; a WarScript brings snow.
 await page.evaluate(new Function('args',`return (async()=>{const [{state,notify},{applyGraph},{gameProject}]=await Promise.all([${load('core/state.js')},${load('core/blueprint-graph.js')},${load('core/game-project.js')}]);
  const s=state.entities.find(o=>o.sky);const seq={enabled:true,event:'start',graph:args.graph};applyGraph(seq);s.sequence=seq;
  gameProject.scripts=[...(gameProject.scripts||[]).filter(x=>x.id!=='climate'),{id:'climate',name:'Climate.wls',language:'warscript',source:args.source}];
  const w=state.entities.find(o=>o.weather);w.warScripts=[{scriptId:'climate',name:'Climate.wls',enabled:true,values:{startAfter:40},unityAxes:true}];notify()})()`),{graph:raysGraph,source:envScript});
 const authored=JSON.stringify(await page.evaluate(sky));
 await startPlay();
 const on=await until(page,new Function(`return (${frame.toString()})().then(f=>f.shafts?f:null)`),null,{timeout:60000});
 // Same session, same moment (the clouds do not drift: speed 0): with the rays, then without, then back.
 const setRays=new Function('v',`return (async()=>{const [{state},{setEnvironment}]=await Promise.all([${load('core/state.js')},${load('core/environment-controls.js')}]);setEnvironment(state.entities,'rayIntensity',v)})()`);
 const waitRays=async intensity=>{
  await until(page,new Function('v',`return (${frame.toString()})().then(f=>v===0?f.shafts==null:Math.abs((f.shafts?.intensity??-1)-v)<.001)`),intensity,{timeout:60000});
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
 };
 await page.evaluate(setRays,0);await waitRays(0);const offLight=await topBrightness(page);
 await page.evaluate(setRays,1.6);await waitRays(1.6);const onLight=await topBrightness(page);
assert.equal((await page.evaluate(new Function(`return (async()=>(await ${load('core/state.js')}).state.entities.find(o=>o.weather).weather.type)()`))),'cloudy','measured before the snow');

 await page.screenshot({path:path.join(output,'rays-on.png'),timeout:180000});
 assert.equal(on.shafts.intensity,1.6,'set by the Blueprint');assert.ok(onLight>offLight+3,'the shafts light the sky near the sun: '+offLight+' → '+onLight);
 checks.push('Play facing the sun: Blueprint « Régler une valeur » sets the rays → shafts drawn, top of the image '+offLight+' → '+onLight+' brightness; clouds cover '+off.clouds.cover.toFixed(2));
 const cold=await until(page,new Function(`return (async()=>{const [{state},{view3d}]=await Promise.all([${load('core/state.js')},${load('core/viewport-3d-shared.js')}]);const f=state.entities.find(o=>o.weather).warScripts[0].runtime?.fields;return f&&f.kind==='snow'&&f.temperature<0&&view3d.globalTemperature<0?{script:f.temperature,renderer:view3d.globalTemperature}:null})()`),null,{timeout:120000});
 checks.push('WarScript Weather.SetType("snow") + Weather.Set("temperature", 3): global temperature '+cold.renderer+' °C (read by Weather.Temperature(): '+cold.script+')');
 await stopPlay();
 assert.equal(JSON.stringify(await page.evaluate(sky)),authored,'Stop restores the Sky and the Weather');
 checks.push('Stop restores the Sky and the Weather');
 // ---- Export ---------------------------------------------------------------------------------------------------------
 const entities=await page.evaluate(new Function(`return (async()=>{const {state}=await ${load('core/state.js')};return JSON.parse(JSON.stringify(state.entities))})()`));
 for(const o of entities)for(const w of o.warScripts||[]){w.source=envScript;w.values={startAfter:2}}
 game=await serve(await exportScene({entities,mode:'3d',id:'sky-weather',title:'Ciel et météo'}));
 const gameErrors=[],gamePage=await play(context,game.origin,{errors:gameErrors});
 // Face the sun (again until the renderer has a sun direction), then wait for the shafts and the cold.
 const exported=await until(gamePage,new Function(`return (async()=>{await (${faceSun(gameLoad).toString()})();const {view3d}=await ${gameLoad('core/viewport-3d-shared.js')};return view3d.lastShafts&&view3d.globalTemperature<0?{shafts:view3d.lastShafts.intensity,t:view3d.globalTemperature,clouds:!!view3d.lastSkyEffects?.clouds}:null})()`),null,{timeout:150000});
 assert.deepEqual({shafts:exported.shafts,clouds:exported.clouds},{shafts:1.6,clouds:true});
 await gamePage.screenshot({path:path.join(output,'exported-game.png'),timeout:180000});assert.deepEqual(gameErrors,[]);
 checks.push('exported game: shafts, clouds and the global temperature ('+exported.t+' °C)');
 assert.deepEqual(errors,[]);
 report.result='PASS';
}catch(error){report.failure=String(error.stack||error);throw error}
finally{
 await writeFile(path.join(output,'report.json'),JSON.stringify(report,null,2));
 console.log(JSON.stringify(report,null,1));
 await browser?.close();game?.server.close();editorServer.closeAllConnections();editorServer.close();
}
