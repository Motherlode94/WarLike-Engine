import {captureBrowserFrame} from './capture-browser-frame.mjs';
// Shared real-editor / isolated-export acceptance harness. Predicates use live synchronous state.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright';
import {exportGamePackage} from '../js/core/game-build.js';
import {freshGameProject} from '../js/core/game-project.js';
import {createCleanStarterScene3d} from '../js/core/clean-starter-scene.js';
import {defaultController,defaultStats,defaultInventory} from '../js/core/gameplay-components.js';
import {defaultUiCanvas,defaultUiRect,defaultUiElement} from '../js/core/ui-canvas-layout.js';
export function nativeFixture(mode){
 const p={id:10,name:'Joueur',type:'player',x:0,y:0,w:24,h:64,depth3d:24,elevation3d:.25,playable3d:mode==='3d',stats:defaultStats(),inventory:defaultInventory(),unknownLegacyComponent:{keep:42}};
 if(mode==='3d')p.controller3d=defaultController();else p.controller2d={mode:'topDown'};
 return {entities:[...(mode==='3d'?createCleanStarterScene3d():[]),p,{id:9000,name:'HUD',type:'object',x:0,y:0,w:1,h:1,visible:false,collision3d:false,uiCanvas:defaultUiCanvas()}],camera:{x:0,y:0,zoom:1},mode,project:{...freshGameProject(),id:'native-acceptance-'+mode}};
}
export function uiNode(id,text,signal='',y=70){return {id,name:text,type:'object',x:0,y:0,w:1,h:1,parentId:9000,visible:false,collision3d:false,uiRect:{...defaultUiRect(),anchorMin:[0,1],anchorMax:[0,1],pivot:[0,1],anchoredPosition:[20,-y],sizeDelta:[250,55]},uiElement:{...defaultUiElement(),kind:signal?'button':'text',text,eventName:signal}};}
async function waitNativeStartup(page){
 for(let attempt=0;attempt<6;attempt++){
  await page.waitForFunction(()=>{const state=window.__nativeState;if(!state)return false;const scripts=state.entities.filter(e=>e.enabled!==false).flatMap(e=>[...(e.warScripts||[]),...(e.webScripts||[])]).filter(c=>c.enabled!==false);return state.playing&&scripts.every(c=>c.runtime?.started)||document.querySelector('#scriptTrustAllow')?.getClientRects().length;});
  if(await page.locator('#scriptTrustAllow').isVisible()){await page.locator('#scriptTrustAllow').click();continue;}return;
 }
 throw Error('Le démarrage des scripts n’a pas abouti après autorisation.');
}
export async function runNativeAcceptance(name,makeFixture,verify){
 const root=path.resolve(import.meta.dirname,'..'),out=path.join(root,'.validation-tools','native-'+name);await mkdir(out,{recursive:true});
 const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.wasm':'application/wasm','.svg':'image/svg+xml','.glb':'model/gltf-binary','.png':'image/png','.webp':'image/webp'};
 const report={name,status:'FAIL',checks:[],errors:[]};let browser,server,page;
 const serve=async base=>{server=createServer(async(req,res)=>{const file=path.resolve(base,'.'+decodeURIComponent(new URL(req.url,'http://local').pathname));if(file!==base&&!file.startsWith(base+path.sep)){res.writeHead(403).end();return}const target=path.extname(file)?file:path.join(file,'index.html');try{res.setHeader('Content-Type',mime[path.extname(target)]||'application/octet-stream');res.end(await readFile(target))}catch{res.writeHead(404).end()}});await new Promise(r=>server.listen(0,'127.0.0.1',r));return 'http://127.0.0.1:'+server.address().port};
 const closeServer=async()=>{server.closeAllConnections();await new Promise(r=>server.close(r))};
 try{
  browser=await chromium.launch({headless:true,...(process.env.WARLIKE_CHROMIUM?{executablePath:process.env.WARLIKE_CHROMIUM}:{}),args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--in-process-gpu']});
  for(const mode of ['2d','3d']){
   const fixture=makeFixture(mode),origin=await serve(root);page=await browser.newPage({viewport:{width:1440,height:900}});page.setDefaultTimeout(20000);page.on('pageerror',e=>report.errors.push(e.message));
   await page.goto(origin);await page.locator('#hubOverlay').waitFor({state:'visible'});
   await page.evaluate(async fixture=>{const [{createProject},{state,notify},{gameProject}]=await Promise.all([(globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/project-hub.js'):import('/js/core/project-hub.js')),(globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js')),(globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/game-project.js'):import('/js/core/game-project.js'))]);createProject('Acceptation native',fixture.mode);if(fixture.requireBlank&&(state.entities.length!==0||state.nextId!==1))throw Error('Un projet neuf doit être vide');state.entities=structuredClone(fixture.entities);state.nextId=10000;state.selected=[];Object.assign(gameProject,fixture.project);window.__nativeState=state;notify()},fixture);
   await page.locator('#hubClose').click();await verify.beforePlay?.(page,mode,false);const before=await page.evaluate(()=>JSON.parse(JSON.stringify(window.__nativeState.entities)));fixture.entities=structuredClone(before);
   await page.locator('#play').click();await waitNativeStartup(page);
   await verify(page,mode,false);await captureBrowserFrame(page,path.join(out,mode+'-play.png'));
   await page.locator('#play').click();await page.waitForFunction(()=>!window.__nativeState.playing);assert.deepEqual(await page.evaluate(()=>JSON.parse(JSON.stringify(window.__nativeState.entities))),before,'Stop restores authored data');
   await page.evaluate(async()=>{const {saveProject}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/project-hub.js'):import('/js/core/project-hub.js'));if(!saveProject())throw Error('Save failed')});
   await page.reload();await page.getByRole('button',{name:'Acceptation native',exact:true}).click();assert.deepEqual(await page.evaluate(async()=>JSON.parse(JSON.stringify((await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'))).state.entities))),before,'Saved project reopens without losing IDs, unknown components or settings');
   report.checks.push(mode+': native Play, Stop restore, save/reload/reopen');await page.close();await closeServer();
   const build=await exportGamePackage(fixture,{fetcher:async url=>{try{const bytes=await readFile(decodeURIComponent(url.pathname));return {ok:true,json:async()=>JSON.parse(bytes),text:async()=>bytes.toString(),arrayBuffer:async()=>bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)}}catch{return {ok:false}}}});
   const base=path.join(out,'export-'+mode);await mkdir(base,{recursive:true});const data=await build.blob.arrayBuffer(),view=new DataView(data);let at=0;
   while(view.getUint32(at,true)===0x04034b50){const size=view.getUint32(at+18,true),len=view.getUint16(at+26,true),extra=view.getUint16(at+28,true),file=new TextDecoder().decode(new Uint8Array(data,at+30,len)),start=at+30+len+extra;assert(!file.includes('..'));const target=path.join(base,file);await mkdir(path.dirname(target),{recursive:true});await writeFile(target,new Uint8Array(data,start,size));at=start+size;}
   const exportedOrigin=await serve(base);page=await browser.newPage({viewport:{width:1280,height:800}});page.setDefaultTimeout(20000);page.on('pageerror',e=>report.errors.push(e.message));
   await page.route('**/*',route=>{const url=new URL(route.request().url());return url.origin===exportedOrigin||['data:','blob:'].includes(url.protocol)?route.continue():route.abort()});
   await page.goto(exportedOrigin);await verify.beforePlay?.(page,mode,true);await page.getByRole('button',{name:'Jouer',exact:true}).click();
   await page.evaluate(async()=>window.__nativeState=(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'))).state);await waitNativeStartup(page);
   await verify(page,mode,true);await captureBrowserFrame(page,path.join(out,mode+'-export.png'));report.checks.push(mode+': isolated Web export without external requests');await page.close();await closeServer();
  }
  assert.deepEqual(report.errors,[]);report.status='PASS';console.log(JSON.stringify(report,null,2));
 }catch(error){report.error=error.message;report.debug=await page?.evaluate(async()=>({keys:[...((await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'))).state.keys)],pressed:[...((await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'))).state.keyPresses)],globals:(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/logic-sequences.js'):import('/js/core/logic-sequences.js'))).sequenceRuntime.globals,runtime:(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/runtime-session.js'):import('/js/core/runtime-session.js'))).runtimeSession,scripts:(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'))).state.entities.flatMap(e=>[...(e.warScripts||[]),...(e.webScripts||[])].map(s=>({id:s.scriptId,runtime:s.runtime})))})).catch(()=>null);console.error(JSON.stringify(report.debug));if(page)await captureBrowserFrame(page,path.join(out,'failure.png')).catch(()=>{});throw error}
 finally{await writeFile(path.join(out,'report.json'),JSON.stringify(report,null,2));await browser?.close();if(server?.listening)await closeServer()}
}
