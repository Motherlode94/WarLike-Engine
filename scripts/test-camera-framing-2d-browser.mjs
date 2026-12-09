// Camera 2D follow framing in a real browser (Chromium), editor Play:
//  - world bounds: a hero walking past the left and right edges of a 2000 × 1000 level never shows outside it;
//  - dead zone: small steps inside the zone leave the camera still;
//  - nothing of the framing is written into the saved project (the camera object keeps x, y, zoom).
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright';
import {waitForBrowserCondition} from './browser-condition.mjs';
const root=path.resolve(import.meta.dirname,'..'),output=path.join(root,'.validation-tools/camera-framing-2d');
await mkdir(output,{recursive:true});
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.glb':'model/gltf-binary','.wasm':'application/wasm','.svg':'image/svg+xml','.jpg':'image/jpeg','.webp':'image/webp'};
const server=createServer(async(req,res)=>{
 const file=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://local').pathname));
 if(file!==root&&!file.startsWith(root+path.sep)){res.writeHead(403).end();return}
 const target=path.extname(file)?file:path.join(file,'index.html');let body;
 try{body=await readFile(target)}catch{res.writeHead(404).end();return}
 res.writeHead(200,{'Content-Type':mime[path.extname(target)]||'application/octet-stream'});res.end(body);
});
await new Promise(done=>server.listen(0,'127.0.0.1',done));
const load=module=>`(globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/${module}'):import('/js/core/${module}'))`;
const inPage=(page,body,arg)=>page.evaluate(new Function('arg',`return (async()=>{${body}})()`),arg);
let browser;const report={status:'FAIL',checks:[],errors:[]};
try{
 browser=await chromium.launch({headless:true,...(process.env.WARLIKE_CHROMIUM?{executablePath:process.env.WARLIKE_CHROMIUM}:{}),args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--in-process-gpu']});
 const page=await (await browser.newContext({viewport:{width:1440,height:900}})).newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
 await page.goto('http://127.0.0.1:'+server.address().port,{waitUntil:'load'});await page.locator('body.reference-engine').waitFor();
 await inPage(page,`
  const [{createProject,saveProject},{state,notify},{defaultSceneCamera2d}]=await Promise.all([${load('project-hub.js')},${load('state.js')},${load('scene-camera-2d.js')}]);
  createProject('Cadrage 2D','2d');
  state.entities.push({id:80,name:'Héros',type:'object',x:1000,y:500,w:20,h:20,color:'#e0a040'});
  state.entities.push({id:81,name:'Main Camera 2D',type:'object',x:0,y:0,w:32,h:24,visible:false,collision3d:false,
   camera2d:{...defaultSceneCamera2d(),targetId:80,orthographicSize:200,followSharpness:60,deadZoneWidth:120,boundsEnabled:true,boundsMinX:0,boundsMinY:0,boundsMaxX:2000,boundsMaxY:1000}});
  state.nextId=82;notify();if(!saveProject())throw Error('save');`);
 await page.locator('#hubClose').click().catch(()=>{});await page.locator('#hubOverlay').waitFor({state:'hidden'});
 const savedCamera=await inPage(page,`const {state}=await ${load('state.js')};return structuredClone(state.camera)`);
 await page.locator('#play').click();
 await waitForBrowserCondition(page,new Function(`return (async()=>(await ${load('state.js')}).state.playing)()`));
 // The visible world rectangle of the game camera, from the same layout the renderer uses.
 const view=()=>inPage(page,`const [{state},{gameCamera2d},{cameraLayout2d,activeSceneCamera2d}]=await Promise.all([${load('state.js')},${load('play-view.js')},${load('scene-camera-2d.js')}]);
  const canvas=document.getElementById('canvas');const cam=activeSceneCamera2d(state.entities),g=gameCamera2d(),layout=cameraLayout2d(cam,{width:canvas.clientWidth,height:canvas.clientHeight});
  const r=layout.rect;return {left:(r.x-g.x)/g.zoom,right:(r.x+r.width-g.x)/g.zoom,top:(r.y-g.y)/g.zoom,bottom:(r.y+r.height-g.y)/g.zoom,centerX:(r.x+r.width/2-g.x)/g.zoom}`);
 const moveHero=x=>inPage(page,`const {state}=await ${load('state.js')};const h=state.entities.find(o=>o.id===80);h.x=arg;h.y=500`,x);
 const settle=()=>page.waitForTimeout(350);
 // Dead zone: ±40 around the hero does not move the camera (zone 120 wide).
 await moveHero(1000);await settle();const still=await view();
 await moveHero(1040);await settle();const nudged=await view();
 assert.ok(Math.abs(nudged.centerX-still.centerX)<1,'dead zone keeps the camera still: '+still.centerX+' → '+nudged.centerX);
 report.checks.push('dead zone: a 40-unit step inside the 120-unit zone leaves the camera at x '+still.centerX.toFixed(1));
 // Bounds: far left and far right, the visible rectangle stays inside [0, 2000].
 for(const x of [-300,5,1995,2600]){await moveHero(x);await settle();const v=await view();
  assert.ok(v.left>=-0.5&&v.right<=2000.5,'hero at '+x+': view '+v.left.toFixed(1)+'…'+v.right.toFixed(1));
  assert.ok(v.top>=-0.5&&v.bottom<=1000.5,'vertical bounds at '+x);
  report.checks.push('hero at x '+x+': visible x '+v.left.toFixed(1)+'…'+v.right.toFixed(1)+' inside the 0…2000 level');}
 await page.screenshot({path:path.join(output,'bounds-right.png')});
 await page.locator('#play').click();
 await waitForBrowserCondition(page,new Function(`return (async()=>!(await ${load('state.js')}).state.playing)()`));
 const after=await inPage(page,`const [{state},{saveProject}]=await Promise.all([${load('state.js')},${load('project-hub.js')}]);saveProject();return structuredClone(state.camera)`);
 assert.equal(Object.hasOwn(after,'framing'),false,'the framing state is never saved with the camera');
 assert.deepEqual(Object.keys(after).sort(),Object.keys(savedCamera).sort());
 report.checks.push('the saved editor camera keeps its own fields only');
 assert.deepEqual(errors,[]);report.status='PASS';console.log(JSON.stringify(report,null,2));
}catch(e){report.errors.push({message:e.message,stack:e.stack});throw e}
finally{await writeFile(path.join(output,'report.json'),JSON.stringify(report,null,2));await browser?.close();server.closeAllConnections();await new Promise(done=>server.close(done));}
