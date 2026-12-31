// Local projects without an account, on the hosted origin, in a real browser (Chromium).
//  https://warlike-engine.pages.dev is routed to this checkout; only /api/engine/* is answered by the test:
//  401 (no session), a verified account, or a cut connection (offline).
//   1. no session: the Hub opens on « Mes projets », can be closed; a 2D project is created, edited, saved; after a
//      reload it is listed and reopens with its object; the Cloud actions stay locked;
//   2. a session appears: the open project stays open (no reload), is still listed; a 3D project created now
//      belongs to the account;
//   3. the session expires: both projects stay listed, the open one stays open, saving still works and does not
//      change who owns it;
//   4. offline: create, save and reopen still work; checking the session fails without hiding anything;
//   5. isolation kept: another account does not list the first account's project, and still lists unassigned ones.
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir,stat} from 'node:fs/promises';
import path from 'node:path';
import {launch,until} from './ws-export-browser.mjs';

const root=path.resolve(import.meta.dirname,'..'),output=path.join(root,'.validation-tools/local-projects-without-account');await mkdir(output,{recursive:true});
const ENGINE='https://warlike-engine.pages.dev';
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.svg':'image/svg+xml','.glb':'model/gltf-binary','.wasm':'application/wasm','.woff2':'font/woff2'};
const checks=[],errors=[],outside=[],report={test:'local-projects-without-account-browser',result:'FAIL',checks,errors};
let session=null,offline=false,apiCalls=0;   // session: null → 401, or {userId,displayName}
const L=m=>`import('/js/${m}')`;
const inPage=(page,body,arg=null)=>page.evaluate(new Function('arg',`return (async()=>{${body}})()`),arg);
const projects=page=>inPage(page,`const {listProjects,hub}=await ${L('core/project-hub.js')};return {open:hub.projectId,list:listProjects().map(p=>({name:p.name,type:p.type,owner:p.ownerId??null}))}`);
const names=state=>state.list.map(p=>p.name).sort().join(' | ');
const entities=page=>inPage(page,`return (await ${L('core/state.js')}).state.entities.map(e=>e.name)`);
const checkSession=async page=>{const before=apiCalls;await page.locator('button[data-hub-tab="cloud"]').click();await page.locator('[data-account-check]').click();await until(page,()=>!document.querySelector('[data-account-check]').disabled&&document.querySelector('[data-account-error]').textContent.length>0);await page.waitForTimeout(150);return apiCalls>before||offline};
let browser;
try{
 browser=await launch();
 const context=await browser.newContext({viewport:{width:1440,height:900},serviceWorkers:'block'}),page=await context.newPage();page.setDefaultTimeout(60000);
 page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
 await context.route('**/*',async route=>{
  const u=new URL(route.request().url());
  if(u.origin!==ENGINE){if(!['data:','blob:'].includes(u.protocol))outside.push(u.origin);return route.abort()}
  if(u.pathname.startsWith('/api/engine/')){apiCalls++;if(offline)return route.abort('internetdisconnected');
   if(u.pathname==='/api/engine/me')return session?route.fulfill({status:200,json:{...session,engineAccess:true}}):route.fulfill({status:401,json:{error:'Session absente'}});
   return route.fulfill({status:session?200:401,json:session?{projects:[]}:{error:'Session absente'}})}
  if(offline&&route.request().isNavigationRequest())return route.abort('internetdisconnected');
  let file=path.resolve(root,'.'+decodeURIComponent(u.pathname));
  if(file!==root&&!file.startsWith(root+path.sep))return route.fulfill({status:403,body:'Forbidden'});
  try{if((await stat(file)).isDirectory())file=path.join(file,'index.html');return route.fulfill({status:200,contentType:mime[path.extname(file)]||'application/octet-stream',body:await readFile(file)})}catch{return route.fulfill({status:404,body:'Not found'})}
 });
 const open=async()=>{await page.goto(ENGINE+'/',{waitUntil:'load'});await page.locator('body.reference-engine').waitFor();await until(page,()=>!!document.querySelector('[data-account-check]')&&!document.querySelector('[data-account-check]').disabled);await page.waitForTimeout(300)};
 // ---- 1. no session ------------------------------------------------------------------------------------------
 await open();
 assert.equal(await inPage(page,`const m=await ${L('core/project-hub.js')};return [m.requiresHubIdentity(),m.hasHubIdentity()]`).then(v=>v.join()),'true,false','hosted origin, signed out');
 
 assert.equal(await page.evaluate(()=>document.querySelector('button[data-hub-tab="projects"]').classList.contains('active')),true,'the Hub opens on « Mes projets », not on Cloud');
 assert.equal(await page.locator('#hubClose').isVisible(),true,'the Hub can be closed without an account');
 await page.screenshot({path:path.join(output,'hub-signed-out.png')});
 await inPage(page,`const {createProject,saveProject}=await ${L('core/project-hub.js')},{state,notify}=await ${L('core/state.js')};createProject('Local 2D','2d');
  state.entities.push({id:state.nextId++,name:'Caisse locale',type:'object',x:120,y:120,w:48,h:48,color:'#c78a3a'});notify();if(!saveProject())throw Error('local save refused')`);
 let now=await projects(page);assert.equal(names(now),'Local 2D');assert.equal(now.list[0].owner,null,'created without an account: unassigned');
 await open();now=await projects(page);assert.equal(names(now),'Local 2D','still listed after a reload, still signed out');
 await page.locator('button[data-hub-tab="projects"]').click();
 assert.ok(await page.getByText('Local 2D',{exact:false}).first().isVisible(),'the project row is visible in the Hub');
 await inPage(page,`const {openProject,listProjects}=await ${L('core/project-hub.js')};openProject(listProjects().find(p=>p.name==='Local 2D').id)`);
 assert.ok((await entities(page)).includes('Caisse locale'),'the reopened project has its object');
 await page.locator('button[data-hub-tab="cloud"]').click();
 assert.match(await page.locator('[data-account-status]').innerText(),/Cloud verrouillé, projets locaux disponibles/);
 assert.equal(await page.locator('[data-account-save]').isDisabled(),true);assert.equal(await page.locator('[data-account-refresh]').isDisabled(),true);
 checks.push('no session: Hub on « Mes projets » and closable; 2D project created, saved, listed after reload, reopened with its object; cloud actions locked');
 // ---- 2. a session appears -----------------------------------------------------------------------------------
 const opened=(await projects(page)).open,loads=[];page.on('load',()=>loads.push(Date.now()));
 session={userId:'WL-ALICE',displayName:'Alice'};await checkSession(page);
 await until(page,new Function(`return ${L('core/project-hub.js')}.then(m=>m.hasHubIdentity())`));
 now=await projects(page);assert.equal(now.open,opened,'signing in keeps the open project');assert.equal(loads.length,0,'no reload');assert.equal(names(now),'Local 2D');
 await inPage(page,`const {createProject,saveProject}=await ${L('core/project-hub.js')};createProject('Alice 3D','3d');if(!saveProject())throw Error('save')`);
 now=await projects(page);assert.equal(names(now),'Alice 3D | Local 2D');assert.equal(now.list.find(p=>p.name==='Alice 3D').owner,'WL-ALICE');assert.equal(now.list.find(p=>p.name==='Local 2D').owner,null,'signing in does not claim an unassigned project');
 assert.equal(await page.locator('[data-account-save]').isDisabled(),false,'cloud save available with a verified session');
 checks.push('session opened: the open project stays, no reload; a new 3D project belongs to the account; the unassigned one is not claimed');
 // ---- 3. the session expires ---------------------------------------------------------------------------------
 const alice=(await projects(page)).open;session=null;await checkSession(page);
 await until(page,new Function(`return ${L('core/project-hub.js')}.then(m=>!m.hasHubIdentity())`));
 now=await projects(page);assert.equal(names(now),'Alice 3D | Local 2D','an expired session hides nothing');assert.equal(now.open,alice,'the open project stays open');assert.equal(loads.length,0);
 assert.match(await page.locator('[data-account-error]').innerText(),/Session Engine absente ou expirée/);
 assert.equal(await inPage(page,`return (await ${L('core/project-hub.js')}).saveProject()`),true,'saving works after the session expired');
 assert.equal((await projects(page)).list.find(p=>p.name==='Alice 3D').owner,'WL-ALICE','saving signed out does not change the owner');
 assert.equal(await page.locator('[data-account-save]').isDisabled(),true,'cloud save locked again');
 await page.locator('button[data-hub-tab="projects"]').click();await page.screenshot({path:path.join(output,'hub-session-expired.png')});
 checks.push('session expired: both projects listed, open project kept, local save works, owner unchanged, cloud locked');
 // ---- 4. offline ---------------------------------------------------------------------------------------------
 offline=true;
 await inPage(page,`const {createProject,saveProject}=await ${L('core/project-hub.js')},{state,notify}=await ${L('core/state.js')};createProject('Hors ligne','2d');
  state.entities.push({id:state.nextId++,name:'Objet hors ligne',type:'object',x:60,y:60,w:32,h:32,color:'#3a7bc7'});notify();if(!saveProject())throw Error('offline save refused')`);
 await checkSession(page);
 now=await projects(page);assert.equal(names(now),'Alice 3D | Hors ligne | Local 2D','a failed session check hides nothing');
 await inPage(page,`const {openProject,listProjects}=await ${L('core/project-hub.js')};openProject(listProjects().find(p=>p.name==='Local 2D').id)`);
 assert.ok((await entities(page)).includes('Caisse locale'));
 await inPage(page,`const {openProject,listProjects}=await ${L('core/project-hub.js')};openProject(listProjects().find(p=>p.name==='Hors ligne').id)`);
 assert.ok((await entities(page)).includes('Objet hors ligne'),'a project made offline reopens offline');
 offline=false;checks.push('offline: project created, saved and reopened; the failed session check hides nothing');
 // ---- 5. another account: isolation kept ---------------------------------------------------------------------
 session={userId:'WL-BOB',displayName:'Bob'};await checkSession(page);
 await until(page,new Function(`return ${L('core/project-hub.js')}.then(m=>m.hasHubIdentity())`));
 now=await projects(page);assert.equal(names(now),'Hors ligne | Local 2D','another account does not list the first account’s project');
 await assert.rejects(inPage(page,`const {openProject}=await ${L('core/project-hub.js')};const all=JSON.parse(localStorage.getItem('warlike.hub.projects.v1')||'[]');openProject(all.find(p=>p.name==='Alice 3D').id)`),/introuvable dans ce compte/);
 checks.push('another account: its list has the unassigned projects only; the first account’s project cannot be opened');
 assert.deepEqual([...new Set(outside)],[],'no request leaves the Engine origin');assert.deepEqual(errors,[]);
 report.result='PASS';
}catch(error){report.failure=String(error.stack||error);throw error}
finally{await writeFile(path.join(output,'report.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,1));await browser?.close()}
