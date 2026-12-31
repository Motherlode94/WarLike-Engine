// PROJECT.OPENED.01 — `warlike:project-opened` is really sent, in a real browser.
//  1. Creating a project sends it once, with the new project's id, when that project is already the loaded one.
//  2. Opening another project sends it once, with that project's id and that project's objects already in the scene.
//  3. Saving, selecting and editing send nothing: the signal means « another project is on screen », nothing else.
//  4. A listener that only waits for this signal (as nine editor listeners do) is refreshed by the switch.
//  5. Switching back and forth loses nothing: each project keeps its own objects.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright';
import {waitForBrowserCondition} from './browser-condition.mjs';
const root=path.resolve(import.meta.dirname,'..'),output=path.join(root,'.validation-tools/project-opened-signal');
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
 const context=await browser.newContext({viewport:{width:1440,height:960}}),page=await context.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
 await page.goto('http://127.0.0.1:'+server.address().port,{waitUntil:'load'});await page.locator('body.reference-engine').waitFor();
 const result=await inPage(page,`const [{createProject,openProject,saveProject,hub},{state,notify},{record}]=await Promise.all([${load('project-hub.js')},${load('state.js')},${load('history.js')}]);
  const seen=[];document.addEventListener('warlike:project-opened',e=>seen.push({id:e.detail?.projectId??null,current:hub.projectId,names:state.entities.map(o=>o.name)}));
  const add=(id,name)=>{state.entities.push({id,name,type:'object',shape:'box',x:id*10,y:0,w:32,h:32,color:'#c08040'});state.nextId=id+1;notify();record(name)};
  createProject('Signal A','3d');const a=hub.projectId;const afterCreateA=seen.length;add(11,'Caisse A');if(!saveProject())throw Error('save A');
  createProject('Signal B','2d');const b=hub.projectId;add(21,'Caisse B');add(22,'Tonneau B');if(!saveProject())throw Error('save B');
  const beforeQuiet=seen.length;state.selected=[21];notify();saveProject();record('rien');const afterQuiet=seen.length;
  openProject(a);const namesA=state.entities.map(o=>o.name);
  openProject(b);const namesB=state.entities.map(o=>o.name);
  return {a,b,afterCreateA,beforeQuiet,afterQuiet,seen,namesA,namesB}`);
 const {a,b,seen}=result;
 assert.notEqual(a,b);
 assert.equal(result.afterCreateA,1,'creating a project sends the signal once');
 assert.deepEqual(seen.map(e=>e.id),[a,b,a,b],'one signal per project put on screen, in order: '+JSON.stringify(seen.map(e=>e.id)));
 for(const e of seen)assert.equal(e.current,e.id,'when the signal is heard the announced project is the loaded one');
 report.checks.push('create and open each send the signal once, with the id of the project already loaded');
 assert.equal(result.afterQuiet,result.beforeQuiet,'selecting, saving and recording history send nothing');
 report.checks.push('saving, selecting and editing send nothing');
 assert.deepEqual(seen[2].names.filter(n=>/Caisse|Tonneau/.test(n)),['Caisse A'],'a listener sees the objects of the opened project, not of the previous one');
 assert.deepEqual(seen[3].names.filter(n=>/Caisse|Tonneau/.test(n)),['Caisse B','Tonneau B']);
 report.checks.push('a listener of this signal alone already sees the opened project\'s scene');
 assert.deepEqual(result.namesA.filter(n=>/Caisse|Tonneau/.test(n)),['Caisse A']);assert.deepEqual(result.namesB.filter(n=>/Caisse|Tonneau/.test(n)),['Caisse B','Tonneau B']);
 report.checks.push('switching back and forth loses nothing');
 assert.deepEqual(errors,[],'no JavaScript error');
 await page.screenshot({path:path.join(output,'after-switch.png')});
 report.status='PASS';console.log(JSON.stringify(report,null,2));
}catch(e){report.errors.push({message:e.message,stack:e.stack});throw e}
finally{
 await writeFile(path.join(output,'report.json'),JSON.stringify(report,null,2));
 await browser?.close();server.closeAllConnections();await new Promise(done=>server.close(done));
}
