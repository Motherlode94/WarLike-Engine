// Priority 5 — clear diagnostics for what will not work on the Web, in a real browser (Chromium).
//  A 2D project with four objects: a WarScript calling a .NET API (System.IO.File), a WarScript with a syntax
//  error, a WarScript reading a class that no script of the project defines, and a valid WarScript.
//  1. Play is refused WITHOUT a blocking alert: every blocking problem is an error line of the editor Console,
//     opened for the occasion; a click on a line selects the object concerned. The scene is untouched.
//  2. « Projet & export » lists the same problems; a click on one closes the panel and selects the object.
//  3. Once the two blocking scripts are fixed, Play starts and the remaining problem (unknown class) is a
//     warning line of the Console, also linked to its object.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import {launch,until} from './ws-export-browser.mjs';

const root=path.resolve(import.meta.dirname,'..'),output=path.join(root,'.validation-tools/web-diagnostics');
await mkdir(output,{recursive:true});
const checks=[],errors=[],dialogs=[],report={test:'web-diagnostics-browser',result:'FAIL',checks,errors};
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

const script=(name,body)=>`using UnityEngine;
public class ${name} : MonoBehaviour {
    public int value = 0;
    void Update() {
${body}
    }
}`;
const SOURCES={
 disk:script('Disk','        System.IO.File.WriteAllText("save.txt", "x");'),
 typo:script('Typo','        value = value + ;'),
 friend:script('Friend','        value = Missing.count;'),
 fine:script('Fine','        value = value + 1;')
};
const FIXED={disk:script('Disk','        PlayerPrefs.SetInt("saved", 1);'),typo:script('Typo','        value = value + 1;')};

let browser;
try{
 browser=await launch();
 const context=await browser.newContext({viewport:{width:1440,height:900}}),page=await context.newPage();page.setDefaultTimeout(60000);
 page.on('pageerror',e=>errors.push('editor: '+e.message));page.on('dialog',d=>{dialogs.push(d.message());d.accept()});
 await page.goto('http://127.0.0.1:'+server.address().port,{waitUntil:'load'});await page.locator('body.reference-engine').waitFor();
 const ids=await inPage(page,`const {createProject,saveProject}=await ${L('core/project-hub.js')};createProject('Diagnostics Web','2d');
  const {state,notify}=await ${L('core/state.js')};state.entities.splice(0);state.selected=[];state.nextId=1;
  const ids={};for(const [key,name] of [['disk','Disque'],['typo','Faute'],['friend','Ami'],['fine','Valide']]){const id=state.nextId++;ids[key]=id;
   state.entities.push({id,name,type:'object',x:80*id,y:120,w:48,h:48,color:'#6a8cc7',warScripts:[{scriptId:key,name:key+'.cs',source:arg[key]}]})}
  notify();if(!saveProject())throw Error('save');return ids`,SOURCES);
 await page.locator('#hubClose').click().catch(()=>{});await page.locator('#hubOverlay').waitFor({state:'hidden'});
 const scene=()=>inPage(page,`const {state}=await ${L('core/state.js')};return JSON.parse(JSON.stringify(state.entities))`);
 const selected=()=>inPage(page,`const {state}=await ${L('core/state.js')};return [...state.selected]`);
 const before=await scene();
 // ---- 1. Play refused: the Console lists every blocking problem ----------------------------------------------------
 await page.locator('#bottomDock, #consoleTab').first().waitFor();
 await page.locator('#projectTab').click().catch(()=>{});
 await page.locator('#play').click();
 await page.waitForTimeout(400);
 assert.equal(await inPage(page,`return (await ${L('core/state.js')}).state.playing`),false,'Play is refused');
 assert.deepEqual(dialogs,[],'no blocking alert');
 await page.locator('#consoleContent').waitFor({state:'visible'});
 const lines=await page.locator('#consoleEntries .console-line.error').evaluateAll(nodes=>nodes.map(n=>({text:n.textContent,id:n.dataset.entityId||null})));
 const linked=lines.filter(l=>l.id);
 assert.ok(lines.some(l=>/Play impossible : 2 problèmes/.test(l.text)),'summary line: '+JSON.stringify(lines));
 assert.ok(linked.some(l=>l.id===String(ids.disk)&&/5:9 · System\.… : API \.NET non disponible/.test(l.text)),'.NET API with line and column: '+JSON.stringify(linked));
 assert.ok(linked.some(l=>l.id===String(ids.typo)&&/Faute · typo\.cs : 5:\d+/.test(l.text)),'syntax error with line: '+JSON.stringify(linked));
 assert.ok(!linked.some(l=>l.id===String(ids.friend)||l.id===String(ids.fine)),'the warning and the valid script do not block');
 checks.push('Play refused without alert; Console opened with '+linked.length+' linked error lines: '+linked.map(l=>l.text.replace(/^\[[^\]]+\] /,'')).join(' | '));
 await page.locator(`#consoleEntries .console-line[data-entity-id="${ids.typo}"]`).click();
 assert.deepEqual(await selected(),[ids.typo],'a click on the Console line selects the object');
 await page.locator(`#consoleEntries .console-line[data-entity-id="${ids.disk}"]`).focus();await page.keyboard.press('Enter');
 assert.deepEqual(await selected(),[ids.disk],'Enter on a focused Console line selects the object');
 checks.push('click (and Enter) on a Console line selects its object');
 assert.deepEqual(await scene(),before,'a refused Play leaves the scene untouched');
 await page.screenshot({path:path.join(output,'console-play-refused.png')});
 // ---- 2. « Projet & export »: same problems, clickable ---------------------------------------------------------
 await inPage(page,`document.dispatchEvent(new Event('warlike:open-game-project'))`);
 await page.locator('#blueprintDialog').waitFor({state:'visible'});
 const rows=await page.locator('.bp-issue.bp-issue-link').evaluateAll(nodes=>nodes.map(n=>({text:n.textContent,id:n.dataset.entityId,error:n.classList.contains('is-error')})));
 assert.ok(rows.some(r=>r.id===String(ids.disk)&&r.error),'export panel: .NET error linked: '+JSON.stringify(rows));
 assert.ok(rows.some(r=>r.id===String(ids.typo)&&r.error),'export panel: syntax error linked');
 assert.ok(rows.some(r=>r.id===String(ids.friend)&&!r.error&&/Missing : aucun script du projet/.test(r.text)),'export panel: unknown class is a warning');
 await page.locator('.bp-export-card').scrollIntoViewIfNeeded();
 await page.screenshot({path:path.join(output,'export-panel.png')});
 await page.locator(`.bp-issue.bp-issue-link[data-entity-id="${ids.friend}"]`).click();
 await page.locator('#blueprintDialog').waitFor({state:'hidden'});
 assert.deepEqual(await selected(),[ids.friend],'a click on an export problem closes the panel and selects the object');
 checks.push('« Projet & export »: '+rows.length+' linked problems (2 errors, 1 warning); a click closes the panel and selects the object');
 // ---- 3. Fixed: Play starts, the warning stays visible and linked --------------------------------------------------
 await inPage(page,`const {state,notify}=await ${L('core/state.js')};for(const [key,source] of Object.entries(arg))state.entities.find(e=>e.warScripts?.[0]?.scriptId===key).warScripts[0].source=source;notify()`,FIXED);
 await page.locator('#play').click();await until(page,new Function(`return ${L('core/state.js')}.then(m=>m.state.playing)`));
 const allow=page.locator('#scriptTrustAllow');if(await allow.isVisible().catch(()=>false))await allow.click();
 const warn=await page.locator(`#consoleEntries .console-line.warn[data-entity-id="${ids.friend}"]`).first().textContent();
 assert.match(warn,/Ami · friend\.cs : 5:\d+ · Missing : aucun script du projet/);
 checks.push('fixed scripts: Play starts; the unknown class stays a linked Console warning: '+warn.replace(/^\[[^\]]+\] /,''));
 await page.screenshot({path:path.join(output,'console-play-warning.png')});
 await page.locator('#play').click();await until(page,new Function(`return ${L('core/state.js')}.then(m=>!m.state.playing)`));
 // ---- 4. Ids are numbered per scene: a line logged in another project must not select its namesake -------------
 await inPage(page,`const {createProject}=await ${L('core/project-hub.js')};createProject('Autre projet','2d');
  const {state,notify}=await ${L('core/state.js')};state.entities.splice(0);state.selected=[];state.nextId=1;
  for(let n=0;n<4;n++){const id=state.nextId++;state.entities.push({id,name:'Autre '+id,type:'object',x:80*id,y:120,w:48,h:48,color:'#c76a6a'})}notify()`);
 await page.locator('#hubClose').click().catch(()=>{});await page.locator('#hubOverlay').waitFor({state:'hidden'}).catch(()=>{});
 const stale=page.locator(`#consoleEntries .console-line.warn[data-entity-id="${ids.friend}"]`).first();
 assert.equal(await stale.count(),1,'the old Console line is still there');
 await inPage(page,`const {state,notify}=await ${L('core/state.js')};state.selected=[];notify()`);
 await stale.click();
 assert.deepEqual(await selected(),[],'a line from another project does not select an object with the same id');
 checks.push('after opening another project, an old Console line no longer selects the object with the same id');
 assert.deepEqual(dialogs,[]);
 assert.deepEqual(errors,[]);
 report.result='PASS';
}catch(error){report.failure=String(error.stack||error);throw error}
finally{
 await writeFile(path.join(output,'report.json'),JSON.stringify(report,null,2));
 console.log(JSON.stringify(report,null,1));
 await browser?.close();server.closeAllConnections();server.close();
}
