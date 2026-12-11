// Actual Editor -> Play -> saved project -> exported ZIP, using shipped atlas PNGs.
import assert from 'node:assert/strict';
import {waitForBrowserCondition} from './browser-condition.mjs';
import {createServer} from 'node:http';
import {readFile,writeFile,mkdir,stat} from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright';
import {exportGamePackage} from '../js/core/game-build.js';
const root=path.resolve(import.meta.dirname,'..'),out=path.join(root,'.validation-tools/terr05'),zipRoot=path.join(out,'export');
await mkdir(zipRoot,{recursive:true});
const mime={'.html':'text/html','.js':'text/javascript','.json':'application/json','.css':'text/css','.wasm':'application/wasm','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.glb':'model/gltf-binary'};
const server=createServer(async(req,res)=>{try{
 const name=decodeURIComponent(new URL(req.url,'http://local').pathname),base=name.startsWith('/export/')?zipRoot:root;
 let file=path.resolve(base,'.'+(base===zipRoot?name.slice(7):name));if(file!==base&&!file.startsWith(base+path.sep)){res.writeHead(403).end();return}
 if((await stat(file)).isDirectory())file=path.join(file,'index.html');res.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');res.end(await readFile(file));
}catch{res.writeHead(404).end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port,report={result:'FAIL',checks:[],errors:[],failedTerrainRequests:[]};let browser;
try{
 browser=await chromium.launch({headless:true,executablePath:process.env.WARLIKE_CHROMIUM||'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--in-process-gpu']});
 const context=await browser.newContext({viewport:{width:1440,height:1000}}),page=await context.newPage();
 context.on('page',p=>{p.on('pageerror',e=>report.errors.push(e.message));p.on('response',r=>{if(r.status()>=400&&/ground-atlases/.test(r.url()))report.failedTerrainRequests.push(r.url())})});
 page.on('pageerror',e=>report.errors.push(e.message));page.on('response',r=>{if(r.status()>=400&&/ground-atlases/.test(r.url()))report.failedTerrainRequests.push(r.url())});page.setDefaultTimeout(20000);
 console.log('Opening editor');await page.goto(origin,{waitUntil:'domcontentloaded',timeout:45000});console.log('Editor document ready');await page.locator('#hubOverlay .hub-window[data-simple-hub=\"true\"]').waitFor();
 await page.evaluate(async()=>{
  const load=p=>globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/'+p):import('/js/'+p);
  (await load('core/project-hub.js')).createProject('TERR05 validation','2d');
  const {state,notify}=await load('core/state.js');state.entities=[];state.nextId=1;state.selected=[];Object.assign(state.camera,{x:40,y:40,zoom:1});notify();
 });
 if(await page.locator('#hubOverlay').isVisible())await page.locator('#hubClose').click();
 console.log('Opening Project Assets pack');const folder=page.locator('[data-folder-id=\"warlike-collection-2d-warlike-ground-atlases-top\"]');await folder.evaluate(el=>{for(let p=el.parentElement;p;p=p.parentElement)if(p.tagName==='DETAILS')p.open=true});await folder.click();
 const id='warlike-ground-atlas-temperate-top-32',card=page.locator(`#visualPackItems [data-asset-id="${id}"]`);
 await card.waitFor({state:'visible'});await card.scrollIntoViewIfNeeded();await waitForBrowserCondition(page,id=>{const i=document.querySelector('[data-asset-id=\"'+id+'\"] img');return i?.complete&&i.naturalWidth>0},id);console.log('Preview decoded');
 // Regression: the same packed thumbnail must resolve in every mounted preview surface.
 await card.click();
 await waitForBrowserCondition(page,()=>{const image=document.querySelector('.inspector-asset-preview');return image?.complete&&image.naturalWidth>0});
 const previewState=await page.evaluate(async id=>{
  const load=p=>globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/'+p):import('/js/'+p);
  const {state}=await load('core/state.js'),before=JSON.stringify(state.entities);
  const search=document.querySelector('#assetSearch');search.value=id;search.dispatchEvent(new Event('input',{bubbles:true}));
  const card=document.querySelector('#assetGrid [data-asset-id="'+id+'"]');if(!card)throw Error('Legacy browser card missing');card.click();
  for(const image of document.querySelectorAll('#assetGrid img,#assetPreview img'))image.loading='eager';
  const pin=document.querySelector('.asset-placement-hotbar button');if(!pin||pin.disabled)throw Error('Pin action unavailable');pin.click();
  return {before,after:JSON.stringify(state.entities)};
 },id);
 assert.equal(previewState.after,previewState.before,'preview and favorite selection must not change scene data');
 await waitForBrowserCondition(page,id=>{
  const images=[document.querySelector('#assetGrid [data-asset-id="'+id+'"] img'),document.querySelector('#assetPreview > img'),document.querySelector('.asset-placement-hotbar img')];
  return images.every(i=>i?.complete&&i.naturalWidth>0&&i.src.startsWith('blob:'));
 },id);
 report.checks.push('Packed previews decode in Inspector, legacy grid, detail preview and favorites, without changing scene entities');
 await card.dragTo(page.locator('#canvas'),{targetPosition:{x:200,y:120}});
 await waitForBrowserCondition(page,async()=>{const {state}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'));return state.entities.some(o=>o.tilemap2d)});
 assert.deepEqual(await page.evaluate(async()=>{const {state}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'));return state.entities[0].tilemap2d.cells}),{});
 console.log('Check',report.checks.length+1);report.checks.push('Project Assets: WebP preview and real drag to Scene create an empty TileMap');
 // Put the tool under the camera; paint through the actual toolbar and mouse.
 await page.evaluate(async()=>{const {state,notify}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'));Object.assign(state.entities[0],{x:0,y:0});notify()});
 await page.locator('#tileMapTab').click();const bar=page.locator('#tileMapContent');
 await bar.getByRole('button',{name:'Peindre',exact:true}).click();
 await bar.locator('select[title="Palette de tuiles"]').selectOption('atlas:0');
 const canvas=page.locator('#canvas');
 const pos=await page.evaluate(async()=>{const {state}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js')),r=document.querySelector('#canvas').getBoundingClientRect();return {x:r.x+state.camera.x+16*state.camera.zoom,y:r.y+state.camera.y+16*state.camera.zoom}});
 await page.mouse.click(pos.x,pos.y);
 await waitForBrowserCondition(page,async()=>{const {state}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'));return state.entities[0].tilemap2d.cells['0,0']==='atlas:0'});
 console.log('Check',report.checks.length+1);report.checks.push('Mouse paints a padded atlas frame in Scene View');
 // Gaia uses the same Tilemap2D; top and iso both take the shared atlas draw path.
 await page.evaluate(async()=>{
  const load=p=>globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/'+p):import('/js/'+p);
  const {state,notify}=await load('core/state.js'),{catalog}=await load('assets/catalog.js'),{prefab2dEntity}=await load('core/scene.js');
  const top=state.entities[0];top.tilemap2d.columns=8;top.tilemap2d.rows=6;top.w=256;top.h=192;
  for(let y=0;y<6;y++)for(let x=0;x<8;x++)top.tilemap2d.cells[x+','+y]='atlas:'+(x%4);
  const iso=prefab2dEntity('warlike-ground-atlas-coast-iso-32',state.nextId++);Object.assign(iso,{x:370,y:50});iso.tilemap2d.columns=5;iso.tilemap2d.rows=5;iso.tilemap2d.look2d={enabled:true,view:'iso'};
  for(let y=0;y<5;y++)for(let x=0;x<5;x++)iso.tilemap2d.cells[x+','+y]='atlas:'+(20+x%4);
  state.entities.push(iso);state.selected=[];notify();
 });
 const signature=async p=>p.evaluate(async()=>{
  const load=p=>globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/'+p):import('/js/'+p);
  const {state}=await load('core/state.js'),{renderTilemap2d}=await load('core/tilemap-2d.js'),{tileAtlasImage2d}=await load('core/tile-atlas-2d.js');
  for(const e of state.entities.filter(e=>e.tilemap2d)){const image=tileAtlasImage2d(e.tilemap2d.atlas);if(image)await image.decode()}
  const c=document.createElement('canvas');c.width=800;c.height=450;const g=c.getContext('2d');g.imageSmoothingEnabled=false;
  for(const e of state.entities.filter(e=>e.tilemap2d))renderTilemap2d(g,e,{showGrid:false});
  const bytes=g.getImageData(0,0,800,450).data;let hash=2166136261,opaque=0;for(let i=0;i<bytes.length;i++){hash=Math.imul(hash^bytes[i],16777619)>>>0;if(i%4===3&&bytes[i]===255)opaque++}
  return {hash,opaque};
 });
 const sceneSignature=await signature(page);assert(sceneSignature.opaque>50000);report.sceneSignature=sceneSignature;
 await page.screenshot({path:path.join(out,'scene.png')});
 const input=await page.evaluate(async()=>{const load=p=>globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/'+p):import('/js/'+p);const {state}=await load('core/state.js'),{gameProject}=await load('core/game-project.js');return JSON.parse(JSON.stringify({entities:state.entities,camera:state.camera,mode:'2d',project:gameProject}))});
 await page.locator('#play').click();await waitForBrowserCondition(page,async()=>{const {state}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'));return state.playing});
 assert.deepEqual(await signature(page),sceneSignature);await page.screenshot({path:path.join(out,'play.png')});
 await page.locator('#play').click();
 assert.deepEqual(await page.evaluate(async()=>{const {state}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'));return JSON.parse(JSON.stringify(state.entities))}),input.entities);
 console.log('Check',report.checks.length+1);report.checks.push('Top and Gaia-compatible iso: Scene/Play pixel signatures agree; Stop restores authored scene');
 await page.evaluate(async()=>{(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/project-hub.js'):import('/js/core/project-hub.js'))).saveProject()});
 await page.reload({waitUntil:'load'});await page.getByRole('button',{name:'TERR05 validation',exact:true}).click();await page.locator('#hubOverlay').waitFor({state:'hidden'});
 assert.deepEqual(await signature(page),sceneSignature);report.checks.push('Saved project reopens with identical atlas pixel signatures');
 const fetcher=async url=>{try{const bytes=await readFile(decodeURIComponent(url.pathname));return {ok:true,json:async()=>JSON.parse(bytes),text:async()=>bytes.toString(),arrayBuffer:async()=>bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length)}}catch{return {ok:false}}};
 const build=await exportGamePackage(input,{fetcher}),zip=await build.blob.arrayBuffer(),view=new DataView(zip);let offset=0;const included=[];
 while(view.getUint32(offset,true)===0x04034b50){const size=view.getUint32(offset+18,true),len=view.getUint16(offset+26,true),extra=view.getUint16(offset+28,true),name=new TextDecoder().decode(new Uint8Array(zip,offset+30,len)),start=offset+30+len+extra;assert(!name.includes('..'));const file=path.join(zipRoot,name);await mkdir(path.dirname(file),{recursive:true});await writeFile(file,new Uint8Array(zip,start,size));included.push(name);offset=start+size}
 report.exportBytes=zip.byteLength;report.exportAtlases=included.filter(n=>n.startsWith('assets/free/warlike/ground-atlases/'));assert.equal(report.exportAtlases.length,2);
 const game=await context.newPage();await game.goto(origin+'/export/',{waitUntil:'load'});await game.getByRole('button',{name:'Jouer',exact:true}).click();
 await waitForBrowserCondition(game,async()=>{const {state}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'));return state.playing});
 assert.deepEqual(await signature(game),sceneSignature);await game.screenshot({path:path.join(out,'export.png')});
 console.log('Check',report.checks.length+1);report.checks.push('Actual ZIP runs its player bundle with exactly two PNGs; exported pixel signature agrees');
 assert.deepEqual(report.errors,[]);assert.deepEqual(report.failedTerrainRequests,[]);report.result='PASS';
}catch(error){report.failure=error.stack;try{const pages=browser?.contexts()[0]?.pages();if(pages?.length)await pages[0].screenshot({path:path.join(out,'failure.png')})}catch{}throw error}finally{await writeFile(path.join(out,'browser-report.json'),JSON.stringify(report,null,2)+'\n');await browser?.close();server.closeAllConnections();await new Promise(r=>server.close(r))}
console.log(JSON.stringify(report,null,2));
