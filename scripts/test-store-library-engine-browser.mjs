// LIB.P05e: actual Store card -> Library popup -> Prefab Studio -> Engine popup -> offline Web player.
// Route official HTTPS origins to pinned checkout files. Browser origin isolation, popup and postMessage
// are real; no production request, synthetic transfer packet, injected message or shared storage.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile,writeFile,mkdir,stat} from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {exportScene,serve,launch,play,until} from './ws-export-browser.mjs';

const root=path.resolve(import.meta.dirname,'..');
const output=path.join(root,'.validation-tools/store-library-engine');
const storeRoot=path.resolve(process.env.WARLIKE_STORE_CHECKOUT||'.validation-tools/p05e-store');
const libraryRoot=path.resolve(process.env.WARLIKE_LIBRARY_CHECKOUT||'.validation-tools/p05e-library');
const STORE='https://warlike-asset-stores.pages.dev',LIBRARY='https://warlike-library.pages.dev',ENGINE='https://warlike-engine.pages.dev';
const roots=new Map([[STORE,storeRoot],[LIBRARY,libraryRoot],[ENGINE,root]]);
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.svg':'image/svg+xml','.glb':'model/gltf-binary','.wasm':'application/wasm','.woff2':'font/woff2'};
const sha=b=>createHash('sha256').update(b).digest('hex');
const checks=[],errors=[],report={test:'LIB.P05e',result:'FAIL',checks,errors};
await mkdir(output,{recursive:true});
const load=m=>`(globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/${m}'):import('/js/${m}'))`;
const evaluate=(page,body,arg=null)=>page.evaluate(new Function('arg',`return (async()=>{${body}})()`),arg);
const snapshot=page=>evaluate(page,`const {state}=await ${load('core/state.js')};const o=state.entities.find(e=>e.spriteAnimation2d?.clips);return o?{id:o.id,name:o.name,x:o.x,y:o.y,w:o.w,h:o.h,animation:o.spriteAnimation2d,metadata:o.librarySpriteMetadata,png:o.spriteDataUrl}:null`);
const sample=async page=>{
 const values=new Set();
 for(let i=0;i<32;i++){
  const hash=await evaluate(page,`const {state}=await ${load('core/state.js')};const o=state.entities.find(e=>e.spriteAnimation2d?.clips),canvas=document.getElementById('canvas'),c=state.camera,dpr=canvas.width/canvas.clientWidth;
   const x=Math.round((o.x*c.zoom+c.x)*dpr),y=Math.round((o.y*c.zoom+c.y)*dpr),w=Math.round(o.w*c.zoom*dpr),h=Math.round(o.h*c.zoom*dpr);
   if(x<0||y<0||w<1||h<1||x+w>canvas.width||y+h>canvas.height)throw Error('Sprite outside rendered canvas');
   const data=canvas.getContext('2d').getImageData(x,y,w,h).data;let hash=2166136261;for(const byte of data)hash=Math.imul(hash^byte,16777619);return hash>>>0;`);
  values.add(hash);await page.waitForTimeout(70);
 }
 assert.ok(values.size>=2,'actual rendered sprite region must animate');return values.size;
};
let browser,game,context,storePage,libraryPage,enginePage,gamePage,storeOffline=false;
try{
 const {generatePrototypeAssets}=await import(pathToFileURL(path.join(storeRoot,'scripts/generate-prototype-assets.mjs')).href);
 const {sprites}=await generatePrototypeAssets();
 const asset=sprites.find(a=>a.id==='free-warlike-prototype-mannequin-rig-a-anim-side');
 assert.ok(asset&&Object.keys(asset.frames).length>=6,'original animated Store mannequin required');
 const refs=Object.entries(asset.frames).map(([name,urls])=>[name,urls.map(url=>new URL(url,STORE+'/').href)]);
 const unique=[...new Set(refs.flatMap(([,urls])=>urls))],sourceFrames=[];
 for(const url of unique){const raw=await readFile(path.join(storeRoot,new URL(url).pathname.slice(1)));sourceFrames.push({url,sha256:sha(raw),bytes:raw.length,data:raw.toString('base64')});}
 browser=await launch();context=await browser.newContext({viewport:{width:1440,height:960},serviceWorkers:'block'});
 context.on('page',p=>{p.setDefaultTimeout(90000);p.on('pageerror',e=>errors.push(p.url()+': '+e.message));p.on('dialog',d=>d.dismiss());});
 await context.route('**/*',async route=>{
  const u=new URL(route.request().url()),base=roots.get(u.origin);
  // Offline acceptance fixture: exercise the real client identity verification, never production auth.
  if(u.origin===ENGINE&&u.pathname==='/api/engine/me')return route.fulfill({status:200,json:{userId:'WL-P05E-ACCEPTANCE',displayName:'P05e Acceptance',engineAccess:true}});
  if(!base||(storeOffline&&u.origin===STORE))return route.abort();
  let file=path.resolve(base,'.'+decodeURIComponent(u.pathname));
  if(file!==base&&!file.startsWith(base+path.sep))return route.fulfill({status:403,body:'Forbidden'});
  try{if((await stat(file)).isDirectory())file=path.join(file,'index.html');
   await route.fulfill({status:200,contentType:mime[path.extname(file)]||'application/octet-stream',body:await readFile(file)});
  }catch{return route.fulfill({status:404,body:'Not found'});}
 });
 // Real catalog card + real Store sender, not a harness calling transfer internals.
 storePage=await context.newPage();await storePage.goto(STORE+'/2d.html?q='+encodeURIComponent(asset.name));
 const card=storePage.locator('article.s2d-card').filter({has:storePage.getByRole('heading',{name:asset.name,exact:true})});
 const [libraryPopup]=await Promise.all([storePage.waitForEvent('popup'),card.getByRole('button',{name:'Ajouter à Library',exact:true}).click()]);
 libraryPage=libraryPopup;
 await libraryPage.locator('#prefab').waitFor({state:'visible'});
 await storePage.locator('#status').getByText(/ajouté à Library/).waitFor();
 assert.equal(new URL(libraryPage.url()).origin,LIBRARY);
 const incoming=new URL(await libraryPage.locator('#prefab').getAttribute('href'),libraryPage.url());
 const resourceId=incoming.searchParams.get('asset'),prefabId=incoming.searchParams.get('prefab');
 assert.ok(resourceId&&prefabId,'Store receipt must create a Library preset');
 const stored=await libraryPage.evaluate(async id=>{
  const {openStore,readAll}=await import('/js/storage.js');await openStore();const a=(await readAll()).find(x=>x.id===id);
  if(!a)return null;return {storeAssetId:a.storeAssetId,sha256:a.sha256,bundleSha256:a.bundleSha256,sourceFrames:a.sourceFrames,metadata:a.storeMetadata,files:await Promise.all(a.animationFiles.map(async f=>({url:f.url,bytes:f.blob.size,sha256:Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await f.blob.arrayBuffer())),b=>b.toString(16).padStart(2,'0')).join('')})))};
 },resourceId);
 assert.ok(stored?.bundleSha256);assert.equal(stored.storeAssetId,asset.id);assert.equal(stored.sha256,asset.sha256);
 assert.deepEqual(stored.sourceFrames,Object.fromEntries(refs));assert.deepEqual(stored.metadata.pivot,asset.pivot);assert.equal(stored.metadata.pixelsPerMeter,asset.pixelsPerMeter);assert.deepEqual(stored.metadata.clipFps,asset.clipFps);
 assert.deepEqual(stored.files,sourceFrames.map(({url,sha256,bytes})=>({url,sha256,bytes})));
 checks.push({storeToLibrary:'real popup receipt and persisted original frame hashes',resourceId,prefabId,frames:unique.length});
 await storePage.screenshot({path:path.join(output,'store.png')});await libraryPage.screenshot({path:path.join(output,'library-import.png')});
 // Store is unreachable from here on: Library must read IndexedDB and compose the atlas itself.
 storeOffline=true;await storePage.close();await libraryPage.locator('#prefab').click();
 await libraryPage.waitForURL(/prefab-studio\.html/);await libraryPage.locator('#status').getByText('Prefab chargé.',{exact:true}).waitFor();
 assert.equal(await libraryPage.locator('#source').inputValue(),resourceId);assert.equal(await libraryPage.locator('#existing').inputValue(),prefabId);
 const [enginePopup]=await Promise.all([libraryPage.waitForEvent('popup'),libraryPage.locator('#directInstall').click()]);
 enginePage=enginePopup;
 await enginePage.locator('#result').getByText(/prefab installé/).waitFor();
 await libraryPage.locator('#status').getByText(/Prefab installé dans Engine/).waitFor();
 assert.equal(new URL(enginePage.url()).origin,ENGINE);
 const installed=await enginePage.evaluate(id=>JSON.parse(localStorage.getItem('warlike.prefabs.library.v1')||'[]').find(p=>p.origin?.sourcePrefabId===id),prefabId);
 assert.ok(installed,'same persisted prefab, not a duplicate');const comp=installed.components,anim=comp.spriteAnimation2d;
 assert.deepEqual(comp.librarySpriteMetadata,{pivot:asset.pivot,pixelsPerMeter:asset.pixelsPerMeter});
 assert.deepEqual(anim.clips.map(c=>[c.name,c.grid.sequence,c.fps]),refs.map(([name,urls])=>[name,urls.map(u=>unique.indexOf(u)),asset.clipFps[name]]));
 assert.equal(comp.w,asset.width);assert.equal(comp.h,asset.height);
 const atlasBytes=Buffer.from(comp.spriteDataUrl.split(',')[1],'base64');assert.equal(sha(atlasBytes),installed.origin.sha256);
 // Compare every decoded source cell with the atlas cell, using browser Canvas on both.
 const atlasMatches=await enginePage.evaluate(async ({png,frames,grid,w,h})=>{
  const decode=async data=>createImageBitmap(await(await fetch('data:image/png;base64,'+data)).blob());
  const atlas=await decode(png),a=document.createElement('canvas'),b=document.createElement('canvas');a.width=b.width=w;a.height=b.height=h;
  const ac=a.getContext('2d'),bc=b.getContext('2d');let count=0;
  if(atlas.width!==grid.columns*w||atlas.height!==grid.rows*h)throw Error('Atlas dimensions differ');
  for(const [i,data] of frames.entries()){
   const source=await decode(data);ac.clearRect(0,0,w,h);bc.clearRect(0,0,w,h);
   ac.drawImage(atlas,i%grid.columns*w,Math.floor(i/grid.columns)*h,w,h,0,0,w,h);bc.drawImage(source,0,0);
   const lhs=ac.getImageData(0,0,w,h).data,rhs=bc.getImageData(0,0,w,h).data;
   if(lhs.some((v,j)=>Math.abs(v-rhs[j])>1))throw Error('Atlas cell differs: '+i);source.close();count++;
  }atlas.close();return count;
 },{png:atlasBytes.toString('base64'),frames:sourceFrames.map(x=>x.data),grid:anim.grid,w:asset.width,h:asset.height});
 assert.equal(atlasMatches,unique.length);checks.push({libraryToEngine:'actual offline atlas builder, direct popup, all cells and clips verified',atlasMatches,clips:anim.clips.map(c=>c.name)});
 await libraryPage.screenshot({path:path.join(output,'prefab-studio.png')});await enginePage.screenshot({path:path.join(output,'engine-import.png')});
 await libraryPage.close();
 // Same Engine origin and persistent storage, then native prefab instantiation.
 await enginePage.goto(ENGINE+'/');await enginePage.locator('body.reference-engine').waitFor();
  await until(enginePage,new Function(`return ${load('core/project-hub.js')}.then(m=>m.hasHubIdentity())`));
 await evaluate(enginePage,`const {createProject}=await ${load('core/project-hub.js')};createProject('P05e Acceptance','2d');const {state,notify}=await ${load('core/state.js')},{readPrefabs,instantiatePrefab}=await ${load('core/prefab-library.js')};
  state.entities.splice(0);state.selected=[];state.nextId=1;state.camera.zoom=1;state.camera.x=0;state.camera.y=0;
  const p=readPrefabs().find(p=>p.id===arg);if(!p)throw Error('Installed prefab missing');const o=instantiatePrefab(p,state.nextId++,240,160);state.entities.push(o);state.selected=[o.id];notify();`,installed.id);
 if(await enginePage.locator('#hubOverlay').isVisible())await enginePage.locator('#hubClose').click();
 assert.match(await enginePage.locator('#inspectorPanel').textContent(),/Sprite Animation 2D/);
 await enginePage.locator('#spriteFramesTab').click();
 const labels=(await enginePage.locator('#spriteFramesContent, .sf-current').allTextContents()).join(' ');
 assert.ok(labels.includes('idle')&&labels.includes('walk'),'Inspector animation clips');
 await evaluate(enginePage,`const {state,notify}=await ${load('core/state.js')},{switchSpriteClip2d}=await ${load('core/sprite-animation-2d.js')};const o=state.entities.find(e=>e.spriteAnimation2d?.clips);if(!switchSpriteClip2d(o.spriteAnimation2d,'walk'))throw Error('walk missing');notify();`);
 const before=await snapshot(enginePage);assert.equal(before.animation.activeClip,'walk');
 await enginePage.locator('#play').click();await until(enginePage,new Function(`return ${load('core/state.js')}.then(m=>m.state.playing)`));
 const editorSamples=await sample(enginePage);
 await enginePage.locator('#play').click();await until(enginePage,new Function(`return ${load('core/state.js')}.then(m=>!m.state.playing)`));
 assert.deepEqual(await snapshot(enginePage),before);await enginePage.screenshot({path:path.join(output,'editor.png')});
 await evaluate(enginePage,`return (await ${load('core/project-hub.js')}).saveProject()`);
 await enginePage.reload({waitUntil:'load'});await enginePage.locator('body.reference-engine').waitFor();
  await until(enginePage,new Function(`return ${load('core/project-hub.js')}.then(m=>m.hasHubIdentity())`));
 await evaluate(enginePage,`const {listProjects,openProject}=await ${load('core/project-hub.js')};openProject(listProjects().find(p=>p.name==='P05e Acceptance').id)`);
 if(await enginePage.locator('#hubOverlay').isVisible())await enginePage.locator('#hubClose').click();
 const reopened=await snapshot(enginePage);assert.deepEqual(reopened,before);
 checks.push({editor:'native prefab, Inspector, walk pixel changes, Play/Stop, save/reopen',editorSamples});
 const entities=await evaluate(enginePage,`return JSON.parse(JSON.stringify((await ${load('core/state.js')}).state.entities))`);
 const folder=await exportScene({entities,mode:'2d',id:'lib-p05e',title:'P05e Acceptance',camera:{x:0,y:0,zoom:1}});
 game=await serve(folder);const gameErrors=[];
 gamePage=await play(context,game.origin,{errors:gameErrors});const exported=await snapshot(gamePage);
 assert.ok(exported);assert.deepEqual(exported.animation.clips,before.animation.clips);assert.equal(exported.animation.activeClip,'walk');assert.equal(exported.png,before.png);
 const gameSamples=await sample(gamePage);await gamePage.screenshot({path:path.join(output,'exported-game.png')});
 assert.deepEqual(gameErrors,[]);assert.deepEqual(errors,[]);
 checks.push({export:'standalone offline Web player retains atlas and clips, rendered walk changes',gameSamples});report.result='PASS';
}catch(error){
 report.failure=String(error.stack||error);
 for(const [name,p] of Object.entries({storePage,libraryPage,enginePage,gamePage}))if(p&&!p.isClosed())await p.screenshot({path:path.join(output,'failure-'+name+'.png'),timeout:5000}).catch(()=>{});
 throw error;
}finally{
 await writeFile(path.join(output,'report.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
 await browser?.close();game?.server.closeAllConnections();game?.server.close();
}
