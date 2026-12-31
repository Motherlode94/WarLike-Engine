// Priority 5 — the other local-only functions say so when a project uses them, in a real browser (Chromium).
//  A 2D project holding a Python tool listed by an object, a C++ source and a valid WarScript.
//  1. Play Web starts (nothing is blocked); the Console carries one warning per local-only script, the Python one
//     linked to its object. The scene is untouched after Stop.
//  2. « Projet & export » lists the same warnings; a click on the linked one selects the object.
//  3. C++ / WASM module: when the browser cannot load native/dist, Play still starts and the Console says that the
//     JavaScript path is used. With the module loaded, that line does not exist.
//  4. LAN: the exported Web game is built with the warnings and without error; its « Coop locale » button explains
//     why no room opens instead of doing nothing, and « Jouer » still starts the game.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import {launch,until,exportScene,serve} from './ws-export-browser.mjs';

const root=path.resolve(import.meta.dirname,'..'),output=path.join(root,'.validation-tools/local-only-diagnostics');
await mkdir(output,{recursive:true});
const checks=[],errors=[],dialogs=[],report={test:'local-only-diagnostics-browser',result:'FAIL',checks,errors};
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

const SCRIPTS=[{id:'py',name:'outil.py',language:'python',source:'print("inventaire")\n'},{id:'cc',name:'calcul.cpp',language:'cpp',source:'int main(){return 0;}\n'}];
const FINE=`using UnityEngine;
public class Fine : MonoBehaviour {
    public int value = 0;
    void Update() {
        value = value + 1;
    }
}`;
const sceneEntities=[
 {id:1,name:'Porte',type:'object',x:80,y:120,w:48,h:48,color:'#6a8cc7',scripts:['py']},
 {id:2,name:'Valide',type:'object',x:160,y:120,w:48,h:48,color:'#6a8cc7',warScripts:[{scriptId:'fine',name:'fine.cs',source:FINE}]}];
// Opens the editor on a fresh 2D project that holds the scene above and the two local-only scripts.
async function openEditor(context){
 const page=await context.newPage();page.setDefaultTimeout(60000);
 page.on('pageerror',e=>errors.push('editor: '+e.message));page.on('dialog',d=>{dialogs.push(d.message());d.accept()});
 await page.goto('http://127.0.0.1:'+server.address().port,{waitUntil:'load'});await page.locator('body.reference-engine').waitFor();
 await inPage(page,`const {createProject,saveProject}=await ${L('core/project-hub.js')};createProject('Diagnostics locaux','2d');
  const {state,notify}=await ${L('core/state.js')},{gameProject}=await ${L('core/game-project.js')};
  state.entities.splice(0);state.selected=[];state.nextId=3;state.entities.push(...structuredClone(arg.entities));
  gameProject.scripts=[...(gameProject.scripts||[]).filter(s=>!['py','cc'].includes(s.id)),...structuredClone(arg.scripts)];
  notify();if(!saveProject())throw Error('save')`,{entities:sceneEntities,scripts:SCRIPTS});
 await page.locator('#hubClose').click().catch(()=>{});await page.locator('#hubOverlay').waitFor({state:'hidden'});
 return page;
}
const playing=page=>inPage(page,`return (await ${L('core/state.js')}).state.playing`);
const warnLines=page=>page.locator('#consoleEntries .console-line.warn').evaluateAll(nodes=>nodes.map(n=>({text:n.textContent.replace(/^\[[^\]]+\] /,''),id:n.dataset.entityId||null})));
async function startPlay(page){
 await page.locator('#play').click();await until(page,new Function(`return ${L('core/state.js')}.then(m=>m.state.playing)`));
 const allow=page.locator('#scriptTrustAllow');if(await allow.isVisible().catch(()=>false))await allow.click();
}
const stopPlay=async page=>{await page.locator('#play').click();await until(page,new Function(`return ${L('core/state.js')}.then(m=>!m.state.playing)`))};

let browser,gameServer;
try{
 browser=await launch();
 // ---- 1. Play Web starts; one Console warning per local-only script -------------------------------------------
 const context=await browser.newContext({viewport:{width:1440,height:900}}),page=await openEditor(context);
 const scene=()=>inPage(page,`const {state}=await ${L('core/state.js')};return JSON.parse(JSON.stringify(state.entities))`);
 const selected=()=>inPage(page,`const {state}=await ${L('core/state.js')};return [...state.selected]`);
 const before=await scene();
 await until(page,new Function(`return ${L('core/native-3d.js')}.then(m=>m.nativeStatus()!=='loading'&&m.nativeStatus()!=='idle')`));
 assert.equal(await inPage(page,`return (await ${L('core/native-3d.js')}).nativeStatus()`),'ready','the C++ / WASM module loads in this browser');
 await startPlay(page);
 assert.equal(await playing(page),true,'local-only scripts never block Play');
 await page.locator('#consoleTab').click().catch(()=>{});
 const lines=await warnLines(page);
 const python=lines.find(l=>/outil\.py : Python s’exécute seulement sur ce PC/.test(l.text)),cpp=lines.find(l=>/calcul\.cpp : C\+\+ s’exécute seulement sur ce PC/.test(l.text));
 assert.ok(python&&python.id==='1'&&/^Porte · /.test(python.text),'Python warning linked to its object: '+JSON.stringify(lines));
 assert.ok(cpp&&cpp.id===null&&/Ni Play Web ni le jeu exporté ne le lancent/.test(cpp.text),'C++ warning, not linked: '+JSON.stringify(lines));
 assert.ok(!lines.some(l=>/Module natif C\+\+ \/ WASM non chargé/.test(l.text)),'no WASM line while the module is loaded');
 checks.push('Play Web started; Console warnings: '+python.text+' | '+cpp.text);
 await page.screenshot({path:path.join(output,'console-play-warnings.png')});
 await stopPlay(page);
 assert.deepEqual(await scene(),before,'Stop gives the scene back untouched');
 await page.locator(`#consoleEntries .console-line.warn[data-entity-id="1"]`).first().click();
 assert.deepEqual(await selected(),[1],'a click on the Console warning selects the object');
 checks.push('Stop restores the scene; a click on the Python warning selects « Porte »');
 // ---- 2. « Projet & export »: the same warnings ---------------------------------------------------------------
 await inPage(page,`document.dispatchEvent(new Event('warlike:open-game-project'))`);
 await page.locator('#blueprintDialog').waitFor({state:'visible'});
 const rows=await page.locator('.bp-issue').evaluateAll(nodes=>nodes.map(n=>({text:n.textContent,id:n.dataset.entityId||null,error:n.classList.contains('is-error'),warning:n.classList.contains('is-warning')})));
 const rowPy=rows.find(r=>/Export Web · Porte · outil\.py : Python/.test(r.text)),rowCpp=rows.find(r=>/Export Web · calcul\.cpp : C\+\+/.test(r.text));
 assert.ok(rowPy&&rowPy.warning&&!rowPy.error&&rowPy.id==='1','export panel: Python warning linked: '+JSON.stringify(rows));
 assert.ok(rowCpp&&rowCpp.warning&&!rowCpp.error,'export panel: C++ warning');
 assert.equal(rows.some(r=>r.error),false,'nothing blocks the export');
 await page.locator('.bp-export-card').scrollIntoViewIfNeeded();await page.screenshot({path:path.join(output,'export-panel.png')});
 await inPage(page,`const {state,notify}=await ${L('core/state.js')};state.selected=[];notify()`);
 await page.locator('.bp-issue.bp-issue-link[data-entity-id="1"]').first().click();
 await page.locator('#blueprintDialog').waitFor({state:'hidden'});
 assert.deepEqual(await selected(),[1],'a click on the export warning closes the panel and selects the object');
 checks.push('« Projet & export »: 2 warnings, 0 error; the linked one selects its object');
 await context.close();
 // ---- 3. C++ / WASM module refused by the browser: Play starts, the Console says which path runs ---------------
 const blocked=await browser.newContext({viewport:{width:1440,height:900}});
 await blocked.route('**/native/dist/**',route=>route.abort());
 const page2=await openEditor(blocked);
 await until(page2,new Function(`return ${L('core/native-3d.js')}.then(m=>m.nativeStatus()==='fallback')`));
 await startPlay(page2);assert.equal(await playing(page2),true,'Play starts without the WASM module');
 await page2.locator('#consoleTab').click().catch(()=>{});
 const native=(await warnLines(page2)).find(l=>/Module natif C\+\+ \/ WASM non chargé/.test(l.text));
 assert.ok(native&&/calculés en JavaScript/.test(native.text),'WASM fallback announced in the Console');
 checks.push('WASM module blocked: Play started; Console: '+native.text);
 await page2.screenshot({path:path.join(output,'console-wasm-fallback.png')});
 await stopPlay(page2);await blocked.close();
 // ---- 4. Exported Web game: built with the warnings; the LAN button explains itself -----------------------------
 const {prepareGameDefinition}=await import(root+'/js/core/game-build.js'),{freshGameProject}=await import(root+'/js/core/game-project.js');
 const definition=prepareGameDefinition({entities:sceneEntities,camera:{x:0,y:0,zoom:1},mode:'2d',project:{...freshGameProject(),id:'p5-local',title:'Diagnostics locaux',scripts:SCRIPTS}});
 assert.deepEqual(definition.issues.filter(i=>i.code==='SCRIPT_LOCAL_ONLY').map(i=>[i.severity,i.entityId]),[['warning',1],['warning',null]],'the export keeps both warnings');
 const folder=await exportScene({entities:sceneEntities,mode:'2d',id:'p5-local',title:'Diagnostics locaux',project:{scripts:SCRIPTS}});
 gameServer=await serve(folder);
 const gameContext=await browser.newContext({viewport:{width:1280,height:720}}),game=await gameContext.newPage();game.setDefaultTimeout(45000);
 game.on('pageerror',e=>errors.push('game: '+e.message));
 await game.route('**/*',route=>{const url=new URL(route.request().url());return url.origin===gameServer.origin||['data:','blob:'].includes(url.protocol)?route.continue():route.abort()});
 await game.goto(gameServer.origin+'/',{waitUntil:'domcontentloaded'});
 const lan=game.getByRole('button',{name:'Coop locale · Héberger / Rejoindre',exact:true});await lan.waitFor();
 await lan.click();
 const notice=game.locator('#gameFlowUi small',{hasText:'Coop locale indisponible'});await notice.waitFor();
 const noticeText=await notice.textContent();
 assert.match(noticeText,/ce jeu Web n’embarque pas la fenêtre de salon.*relais lancé sur le PC de l’hôte/);
 await game.screenshot({path:path.join(output,'game-lan-notice.png')});
 await game.getByRole('button',{name:'Jouer',exact:true}).click();
 const allow=game.locator('#scriptTrustAllow');if(await allow.isVisible({timeout:1500}).catch(()=>false))await allow.click();
 await until(game,async()=>(await globalThis.__WARLIKE_IMPORT__('js/core/runtime-session.js')).runtimeSession.phase==='ready');
 checks.push('exported game: « Coop locale » → '+noticeText+' ; « Jouer » still starts the game');
 await gameContext.close();
 assert.deepEqual(dialogs,[]);assert.deepEqual(errors,[]);
 report.result='PASS';
}catch(error){report.failure=String(error.stack||error);throw error}
finally{
 await writeFile(path.join(output,'report.json'),JSON.stringify(report,null,2));
 console.log(JSON.stringify(report,null,1));
 await browser?.close();server.closeAllConnections();server.close();gameServer?.server.closeAllConnections();gameServer?.server.close();
}
