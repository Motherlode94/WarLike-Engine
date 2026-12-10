// Model thumbnails of the asset panels, in a real browser (Chromium):
//  - a card in view gets its preview (computed from the GLB geometry when there is no packed image);
//  - cards far from the view are not computed until they are scrolled to;
//  - opening a project from the Hub no longer waits for thumbnails nobody sees.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import {launch} from './ws-export-browser.mjs';

const root=path.resolve(import.meta.dirname,'..'),output=path.join(root,'.validation-tools/model-thumbnails');
await mkdir(output,{recursive:true});
const checks=[],errors=[],report={test:'model-thumbnails-browser',result:'FAIL',checks,errors};
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.wasm':'application/wasm','.svg':'image/svg+xml','.glb':'model/gltf-binary','.jpg':'image/jpeg','.webp':'image/webp'};
const server=createServer(async(req,res)=>{
 const pathname=decodeURIComponent(new URL(req.url,'http://local').pathname),file=path.resolve(root,'.'+pathname);
 if(file!==root&&!file.startsWith(root+path.sep)){res.writeHead(403).end();return}
 const target=path.extname(file)?file:path.join(file,'index.html');
 let fileBody;try{fileBody=await readFile(target)}catch{res.writeHead(404).end();return}res.writeHead(200,{'Content-Type':mime[path.extname(target)]||'application/octet-stream'});res.end(fileBody)
});
await new Promise(done=>server.listen(0,'127.0.0.1',done));
const L=module=>`(globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/${module}'):import('/js/${module}'))`;
const inPage=(page,body,arg=null)=>page.evaluate(new Function('arg',`return (async()=>{${body}})()`),arg);
let browser;
try{
 browser=await launch();
 const page=await (await browser.newContext({viewport:{width:1440,height:900}})).newPage();page.setDefaultTimeout(60000);
 page.on('pageerror',e=>errors.push(e.message));
 const glbReads=[];page.on('request',r=>{if(/\.glb(\?|$)/.test(r.url()))glbReads.push(r.url().replace(/.*\/assets\//,''))});
 const origin='http://127.0.0.1:'+server.address().port;
 await page.goto(origin,{waitUntil:'load'});await page.locator('#hubOverlay').waitFor();
 // ---- Opening a project from the Hub ---------------------------------------------------------------------------
 await inPage(page,`const {createProject,saveProject}=await ${L('core/project-hub.js')};createProject('Vignettes','3d');saveProject()`);
 await page.locator('#hubClose').click();
 await page.reload();
 let started=Date.now();await page.getByRole('button',{name:'Vignettes',exact:true}).click();await page.locator('#hubOverlay').waitFor({state:'hidden'});
 const openMs=Date.now()-started;
 checks.push(`project opened from the Hub right after a reload in ${openMs} ms (software GPU); GLB files read for thumbnails meanwhile: ${glbReads.length}`);
 // ---- Cards in view, far from the view, replaced --------------------------------------------------------------
 glbReads.length=0;
 const ids=await inPage(page,`const {warlikeOriginalModels3d}=await ${L('assets/warlike-original-models.js')};
  const {assignModelThumbnail}=await ${L('ui/real-model-thumbnail.js')};
  const models=warlikeOriginalModels3d.filter(m=>!m.thumbnailUrl).slice(0,8).map(m=>m.id);
  const host=document.createElement('div');host.id='thumbProbe';host.style.cssText='position:fixed;left:0;top:0;width:400px;height:300px;overflow:auto;z-index:99999;background:#111';
  const inner=document.createElement('div');inner.style.height='6000px';host.append(inner);document.body.append(host);
  models.forEach((id,i)=>{const img=document.createElement('img');img.width=img.height=80;img.dataset.probe=id;img.style.cssText='position:absolute;left:'+(i%4)*90+'px;top:'+(i<2?10:i<4?4000+i*90:5000+i*90)+'px';inner.append(img);assignModelThumbnail(img,id)});
  return models`);
 assert.ok(ids.length>=6,'WarLike models without packed thumbnail: '+ids.length);
 const status=()=>page.evaluate(()=>[...document.querySelectorAll('#thumbProbe img[data-probe]')].map(i=>i.dataset.modelStatus));
 await page.waitForFunction(()=>[...document.querySelectorAll('#thumbProbe img[data-probe]')].slice(0,2).every(i=>i.dataset.modelStatus==='ready'),null,{timeout:60000});
 await page.waitForTimeout(1500);
 let now=await status();
 assert.deepEqual(now.slice(0,2),['ready','ready'],'cards in view get their geometry preview');
 assert.ok(now.slice(2).every(s=>s==='loading'),'cards far from the view are not computed: '+JSON.stringify(now));
 checks.push('2 cards in view: previews computed from the GLB geometry; 6 cards far below: still waiting (not computed)');
 await page.screenshot({path:path.join(output,'in-view.png'),clip:{x:0,y:0,width:400,height:300}});
 // ---- Scrolled into view -----------------------------------------------------------------------------------------
 await page.evaluate(()=>{document.getElementById('thumbProbe').scrollTop=4120});
 await page.waitForFunction(()=>[...document.querySelectorAll('#thumbProbe img[data-probe]')].slice(2,4).every(i=>i.dataset.modelStatus==='ready'),null,{timeout:60000});
 now=await status();
 assert.ok(now.slice(4).every(s=>s==='loading'),'still nothing further down: '+JSON.stringify(now));
 checks.push('scrolled to the next two cards: their previews are computed, the cards further down still wait');
 await page.screenshot({path:path.join(output,'scrolled.png'),clip:{x:0,y:0,width:400,height:300}});
 // The image itself is a real preview (not the placeholder): opaque pixels drawn.
 const drawn=await page.evaluate(async()=>{const img=document.querySelector('#thumbProbe img[data-probe]');await img.decode().catch(()=>{});const c=document.createElement('canvas');c.width=c.height=80;const x=c.getContext('2d');x.drawImage(img,0,0,80,80);const d=x.getImageData(0,0,80,80).data;let n=0;for(let i=3;i<d.length;i+=4)if(d[i]>200)n++;return {src:img.src.slice(0,20),opaque:n}});
 assert.ok(!drawn.src.startsWith('data:image/svg')&&drawn.opaque>300,'a real preview image: '+JSON.stringify(drawn));
 checks.push(`preview image: ${drawn.opaque} opaque pixels drawn from the model`);
 assert.deepEqual(errors,[]);
 report.openMs=openMs;report.result='PASS';
}catch(error){report.failure=String(error.stack||error);throw error}
finally{
 await writeFile(path.join(output,'report.json'),JSON.stringify(report,null,2));
 console.log(JSON.stringify(report,null,1));
 await browser?.close();server.closeAllConnections();server.close();
}
