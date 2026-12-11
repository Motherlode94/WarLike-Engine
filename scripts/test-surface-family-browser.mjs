// Actual Editor -> Play -> saved project -> exported ZIP, using shipped atlas PNGs.
import assert from 'node:assert/strict';
import {waitForBrowserCondition} from './browser-condition.mjs';
import {createServer} from 'node:http';
import {readFile,writeFile,mkdir,stat} from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright';
import {exportGamePackage} from '../js/core/game-build.js';
const family=process.argv[2];if(!/^[a-z0-9-]+$/.test(family||''))throw Error('Family argument required');
const root=path.resolve(import.meta.dirname,'..'),out=path.join(root,'.validation-tools',family),zipRoot=path.join(out,'export');
const familyManifest=JSON.parse(await readFile(path.join(root,'assets/free/warlike',family,'manifest.json'),'utf8'));
await mkdir(zipRoot,{recursive:true});
const mime={'.html':'text/html','.js':'text/javascript','.json':'application/json','.css':'text/css','.wasm':'application/wasm','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.glb':'model/gltf-binary'};
const server=createServer(async(req,res)=>{try{
 const name=decodeURIComponent(new URL(req.url,'http://local').pathname),base=name.startsWith('/export/')?zipRoot:root;
 let file=path.resolve(base,'.'+(base===zipRoot?name.slice(7):name));if(file!==base&&!file.startsWith(base+path.sep)){res.writeHead(403).end();return}
 if((await stat(file)).isDirectory())file=path.join(file,'index.html');res.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');res.end(await readFile(file));
}catch{res.writeHead(404).end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port,report={family,result:'FAIL',checks:[],errors:[],failedTerrainRequests:[]};let browser;
try{
 browser=await chromium.launch({headless:true,executablePath:process.env.WARLIKE_CHROMIUM||'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--in-process-gpu']});
 const context=await browser.newContext({viewport:{width:1440,height:1000}}),page=await context.newPage();
 context.on('page',p=>{p.on('pageerror',e=>report.errors.push(e.message));p.on('response',r=>{if(r.status()>=400&&r.url().includes('/'+family+'/'))report.failedTerrainRequests.push(r.url())})});
 page.on('pageerror',e=>report.errors.push(e.message));page.setDefaultTimeout(20000);
 console.log('Opening editor');await page.goto(origin,{waitUntil:'domcontentloaded',timeout:45000});console.log('Editor document ready');await page.locator('#hubOverlay .hub-window[data-simple-hub=\"true\"]').waitFor();
 await page.evaluate(async()=>{
  const load=p=>globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/'+p):import('/js/'+p);
  (await load('core/project-hub.js')).createProject('Surface family validation','2d');
  const {state,notify}=await load('core/state.js');state.entities=[];state.nextId=1;state.selected=[];Object.assign(state.camera,{x:40,y:40,zoom:1});notify();
 });
 if(await page.locator('#hubOverlay').isVisible())await page.locator('#hubClose').click();
 console.log('Opening Project Assets pack');const folder=page.locator('[data-folder-id=\"warlike-collection-2d-warlike-'+family+'-top\"]');await folder.evaluate(el=>{for(let p=el.parentElement;p;p=p.parentElement)if(p.tagName==='DETAILS')p.open=true});await folder.click();
 const id='warlike-'+family+'-atlas-top-32',card=page.locator(`#visualPackItems [data-asset-id="${id}"]`);
 await card.waitFor({state:'visible'});await card.scrollIntoViewIfNeeded();await waitForBrowserCondition(page,id=>{const i=document.querySelector('[data-asset-id=\"'+id+'\"] img');return i?.complete&&i.naturalWidth>0},id);console.log('Preview decoded');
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
 await page.evaluate(async family=>{
  const load=p=>globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/'+p):import('/js/'+p);
  const {state,notify}=await load('core/state.js'),{catalog}=await load('assets/catalog.js'),{prefab2dEntity}=await load('core/scene.js');
  const top=state.entities[0];top.tilemap2d.columns=8;top.tilemap2d.rows=6;top.w=256;top.h=192;
  for(let y=0;y<6;y++)for(let x=0;x<8;x++)top.tilemap2d.cells[x+','+y]='atlas:'+((y%3)*4+x%4);
  const iso=prefab2dEntity('warlike-'+family+'-atlas-iso-32',state.nextId++);Object.assign(iso,{x:370,y:50});iso.tilemap2d.columns=5;iso.tilemap2d.rows=5;iso.tilemap2d.look2d={enabled:true,view:'iso'};
  for(let y=0;y<5;y++)for(let x=0;x<5;x++)iso.tilemap2d.cells[x+','+y]='atlas:'+(20+x%4);
  const {terrainBrush2d,paintTileArea2d,connectTerrains2d}=await load('core/tilemap-2d.js');
  const kind=terrainBrush2d(top.tilemap2d,'terrain:0');paintTileArea2d(top,{col:3,row:1},{col:5,row:4},kind,'rectangle');connectTerrains2d(top.tilemap2d);
  state.entities.push(iso);state.selected=[];notify();
 },family);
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
 await page.reload({waitUntil:'load'});await page.getByRole('button',{name:'Surface family validation',exact:true}).click();await page.locator('#hubOverlay').waitFor({state:'hidden'});
 assert.deepEqual(await signature(page),sceneSignature);report.checks.push('Saved project reopens with identical atlas pixel signatures');
 const fetcher=async url=>{try{const bytes=await readFile(decodeURIComponent(url.pathname));return {ok:true,json:async()=>JSON.parse(bytes),text:async()=>bytes.toString(),arrayBuffer:async()=>bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length)}}catch{return {ok:false}}};
 const build=await exportGamePackage(input,{fetcher}),zip=await build.blob.arrayBuffer(),view=new DataView(zip);let offset=0;const included=[];
 while(view.getUint32(offset,true)===0x04034b50){const size=view.getUint32(offset+18,true),len=view.getUint16(offset+26,true),extra=view.getUint16(offset+28,true),name=new TextDecoder().decode(new Uint8Array(zip,offset+30,len)),start=offset+30+len+extra;assert(!name.includes('..'));const file=path.join(zipRoot,name);await mkdir(path.dirname(file),{recursive:true});await writeFile(file,new Uint8Array(zip,start,size));included.push(name);offset=start+size}
 report.exportBytes=zip.byteLength;report.exportAtlases=included.filter(n=>n.startsWith('assets/free/warlike/'+family+'/'));assert.equal(report.exportAtlases.length,2);
 const game=await context.newPage();await game.goto(origin+'/export/',{waitUntil:'load'});await game.getByRole('button',{name:'Jouer',exact:true}).click();
 await waitForBrowserCondition(game,async()=>{const {state}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'));return state.playing});
 assert.deepEqual(await signature(game),sceneSignature);await game.screenshot({path:path.join(out,'export.png')});
 console.log('Check',report.checks.length+1);report.checks.push('Actual ZIP runs its player bundle with exactly two PNGs; exported pixel signature agrees');
 await page.close();await game.close();
 // Real PBR loading on three representative flat material samples. Heights remain data.
 const p3=await context.newPage();p3.setDefaultTimeout(30000);await p3.setViewportSize({width:1200,height:800});await p3.goto(origin,{waitUntil:'domcontentloaded'});
 await p3.locator('#hubOverlay .hub-window[data-simple-hub="true"]').waitFor();
 const samples=[familyManifest.profiles[0],familyManifest.profiles[2],familyManifest.profiles.at(-1)].map(p=>'warlike-'+family+'-'+p.id+'-256');
 const input3d=await p3.evaluate(async ids=>{
  const load=p=>globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/'+p):import('/js/'+p);
  (await load('core/project-hub.js')).createProject('Surface PBR validation','3d');
  (await load('core/render-quality.js')).setRenderQuality({graphics3d:'legacy',shadows3d:false,exposure3d:1,fog3d:0});
  const {state,notify}=await load('core/state.js'),{prefab3d}=await load('assets/catalog-3d.js'),{defaultSceneCamera}=await load('core/scene-camera-3d.js'),{view3d,focusScene3d}=await load('core/viewport-3d-shared.js'),{gameProject}=await load('core/game-project.js');
  state.entities=ids.map((id,i)=>Object.assign(prefab3d(id,i+1,i*180,0),{w:160,h:.08,depth3d:160,collision3d:false,solid3d:false,elevation3d:0}));
  state.entities.push({id:4,name:'Main Camera',type:'object',x:250,y:590,w:24,h:24,elevation3d:7,rotation:180,rotationX3d:40,visible:false,collision3d:false,sceneCamera3d:{...defaultSceneCamera(),mode:'fixed'}});
  if(ids[0].startsWith('warlike-coastal-surfaces-')){
   const {createLake,lakeEntity}=await load('core/gaia-water.js');
   state.entities.push({id:6,name:'Independent Gaia support',type:'mesh3d',x:-128,y:-320,w:768,h:64,depth3d:768,elevation3d:-.2,visible:true,collision3d:false,terrainHeightfield:{schema:'warlike.terrain.heightfield.v1',resolution:17,size:12,height:1,heights:Array(289).fill(0),paint:Array(289).fill('sand'),offsetX:4,offsetZ:1}});
   state.entities.push(lakeEntity(7,createLake({x:4,z:1,level:.25,radius:3.5,style:'clear'}),{name:'Independent Gaia Water'}));
  }
  state.nextId=8;state.selected=[];focusScene3d();view3d.pitch=.9;view3d.radius=11;notify();
  return JSON.parse(JSON.stringify({entities:state.entities,camera:state.camera,mode:'3d',project:gameProject}));
 },samples);
 if(await p3.locator('#hubOverlay').isVisible())await p3.locator('#hubClose').click();
 const materialStatus=async(p)=>p.evaluate(async ids=>{
  const {view3d}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/viewport-3d-shared.js'):import('/js/core/viewport-3d-shared.js'));
  return {glError:view3d.gl?.getError(),renderError:view3d.error,water:view3d.lastWaterStats||null,models:view3d.modelDiagnostics?.().filter(m=>ids.includes(m.id))||[]};
 },samples);
 const waitMaterials=async p=>waitForBrowserCondition(p,async ids=>{
  const {view3d}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/viewport-3d-shared.js'):import('/js/core/viewport-3d-shared.js'));
  return ids.every(id=>view3d.modelDiagnostics?.().some(m=>m.id===id&&m.textureStatus==='complete'&&m.texturesLoaded===m.texturesTotal));
 },samples,{timeout:60000});
 const measure=async p=>p.evaluate(async()=>{
  const {view3d}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/viewport-3d-shared.js'):import('/js/core/viewport-3d-shared.js'));
  let previous=view3d.lastViewport,frames=0;const start=performance.now();
  for(let i=0;i<60;i++){await new Promise(r=>requestAnimationFrame(r));if(view3d.lastViewport!==previous){frames++;previous=view3d.lastViewport}}
  const elapsedMs=performance.now()-start,memory=performance.memory;
  return {observedViewportFrames:frames,elapsedMs,observedFramesPerSecond:frames*1000/elapsedMs,javascriptHeapEstimate:memory?{usedBytes:memory.usedJSHeapSize,totalBytes:memory.totalJSHeapSize,limitBytes:memory.jsHeapSizeLimit}:null};
 });
 await waitMaterials(p3);report.pbrScene=await materialStatus(p3);report.performance={scene3d:await measure(p3)};
 assert.equal(report.pbrScene.glError,0);assert(report.pbrScene.models.every(m=>m.maps.some(keys=>['normal','metallicRoughness','occlusion'].every(k=>keys.includes(k)))&&!m.warnings.length));
 await p3.screenshot({path:path.join(out,'pbr-scene.png')});
 await p3.locator('#play').click();await waitForBrowserCondition(p3,async()=>{const {state}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'));return state.playing});
 await waitMaterials(p3);report.pbrPlay=await materialStatus(p3);report.performance.play3d=await measure(p3);assert.equal(report.pbrPlay.glError,0);await p3.screenshot({path:path.join(out,'pbr-play.png')});await p3.locator('#play').click();
 await waitForBrowserCondition(p3,async()=>!(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'))).state.playing);
 assert.deepEqual(await p3.evaluate(async()=>JSON.parse(JSON.stringify((await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'))).state.entities))),input3d.entities);await p3.close();
 const build3=await exportGamePackage(input3d,{fetcher}),bytes3=await build3.blob.arrayBuffer(),dv3=new DataView(bytes3);let cursor=0;const included3=[];
 while(dv3.getUint32(cursor,true)===0x04034b50){const size=dv3.getUint32(cursor+18,true),len=dv3.getUint16(cursor+26,true),extra=dv3.getUint16(cursor+28,true),name=new TextDecoder().decode(new Uint8Array(bytes3,cursor+30,len)),start=cursor+30+len+extra;assert(!name.includes('..'));const file=path.join(zipRoot,'3d',name);await mkdir(path.dirname(file),{recursive:true});await writeFile(file,new Uint8Array(bytes3,start,size));included3.push(name);cursor=start+size}
 report.export3dBytes=bytes3.byteLength;report.export3dFamilyFiles=included3.filter(n=>n.startsWith('assets/free/warlike/'+family+'/'));
 assert.equal(report.export3dFamilyFiles.filter(n=>n.endsWith('.glb')).length,3);assert.equal(report.export3dFamilyFiles.filter(n=>n.endsWith('.png')).length,12);
 const g3=await context.newPage();await g3.setViewportSize({width:1200,height:800});await g3.goto(origin+'/export/3d/',{waitUntil:'load'});await g3.evaluate(async()=>{(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/render-quality.js'):import('/js/core/render-quality.js'))).setRenderQuality({graphics3d:'legacy',shadows3d:false,exposure3d:1,fog3d:0})});await g3.getByRole('button',{name:'Jouer',exact:true}).click();
 await waitMaterials(g3);report.pbrExport=await materialStatus(g3);report.performance.export3d=await measure(g3);assert.equal(report.pbrExport.glError,0);assert(report.pbrExport.models.every(m=>!m.warnings.length));
 await g3.screenshot({path:path.join(out,'pbr-export.png')});
 report.pbrQuality={profile:'legacy',shadows:false,viewport:[1200,800]};
 if(family==='coastal-surfaces'){
  for(const phase of [report.pbrScene,report.pbrPlay,report.pbrExport])assert(phase.water?.['7']?.triangles>0,'Independent Gaia Water must produce real water triangles');
  report.checks.push('Independent Gaia Water lake draws real water triangles above separate coastal GLBs in Scene, Play and offline export');
 }
 report.checks.push('Three representative PBR samples load Base/Normal/ORM in Scene, Play and actual 3D ZIP, with no material/WebGL error');
 assert.deepEqual(report.errors,[]);assert.deepEqual(report.failedTerrainRequests,[]);report.result='PASS';
}catch(error){report.failure=error.stack;try{const pages=browser?.contexts()[0]?.pages();if(pages?.length)await pages[0].screenshot({path:path.join(out,'failure.png'),timeout:10000})}catch{}throw error}finally{await writeFile(path.join(out,'browser-report.json'),JSON.stringify(report,null,2)+'\n');await browser?.close();server.closeAllConnections();await new Promise(r=>server.close(r))}
console.log(JSON.stringify(report,null,2));
