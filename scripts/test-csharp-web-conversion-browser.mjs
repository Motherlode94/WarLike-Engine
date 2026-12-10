// Priority 5 — native C# in the Web game, in a real browser (Chromium).
//  A 2D project with two Unity-style C# scripts: one that the WarScript compiler accepts (Mover) and one that
//  writes a file (System.IO). Play Web is refused; the Console says, for each object, that the first converts
//  (and where: Inspector › Script C#) and which line prevents the second. The Console line selects the object,
//  the Inspector button creates the WarScript copy (C# original kept, disabled) and Play Web runs it.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import {launch,until} from './ws-export-browser.mjs';

const root=path.resolve(import.meta.dirname,'..'),output=path.join(root,'.validation-tools/csharp-web-conversion');
await mkdir(output,{recursive:true});
const checks=[],errors=[],dialogs=[],report={test:'csharp-web-conversion-browser',result:'FAIL',checks,errors};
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

const MOVER=`using UnityEngine;
using System.Collections.Generic;
public class Mover : MonoBehaviour {
    public float speed = 120f;
    void Update() {
        transform.Translate(speed * Time.deltaTime, 0f, 0f);
    }
}`;
const BLOCKED=MOVER.replace('transform.Translate(speed * Time.deltaTime, 0f, 0f);','System.IO.File.WriteAllText("save.txt", "x");');
let browser;
try{
 browser=await launch();
 const context=await browser.newContext({viewport:{width:1440,height:900}}),page=await context.newPage();page.setDefaultTimeout(60000);
 page.on('pageerror',e=>errors.push('editor: '+e.message));page.on('dialog',d=>{dialogs.push(d.message());d.accept()});
 await page.goto('http://127.0.0.1:'+server.address().port,{waitUntil:'load'});await page.locator('body.reference-engine').waitFor();
 const ids=await inPage(page,`const {createProject,saveProject}=await ${L('core/project-hub.js')};createProject('C# vers Web','2d');
  const {state,notify}=await ${L('core/state.js')};state.entities.splice(0);state.selected=[];state.nextId=1;
  const ids={};for(const [key,name,source] of [['mover','Caisse',arg.mover],['blocked','Sauvegarde',arg.blocked]]){const id=state.nextId++;ids[key]=id;
   state.entities.push({id,name,type:'object',x:100*id,y:120,w:48,h:48,color:'#6a8cc7',csharpScript:{name:key==='mover'?'Mover':'Saver',source,enabled:true}})}
  notify();if(!saveProject())throw Error('save');return ids`,{mover:MOVER,blocked:BLOCKED});
 await page.locator('#hubClose').click().catch(()=>{});await page.locator('#hubOverlay').waitFor({state:'hidden'});
 const selected=()=>inPage(page,`const {state}=await ${L('core/state.js')};return [...state.selected]`);
 const entityX=id=>inPage(page,`const {state}=await ${L('core/state.js')};return state.entities.find(e=>e.id===arg).x`,id);
 // ---- 1. Play refused: each C# script says whether it converts, or which line prevents it ----------------------
 await page.locator('#play').click();await page.waitForTimeout(400);
 assert.equal(await inPage(page,`return (await ${L('core/state.js')}).state.playing`),false,'Play Web refuses the C# scripts');
 await page.locator('#consoleContent').waitFor({state:'visible'});
 const mover=await page.locator(`#consoleEntries .console-line.error[data-entity-id="${ids.mover}"]`).first().textContent();
 const blocked=await page.locator(`#consoleEntries .console-line.error[data-entity-id="${ids.blocked}"]`).first().textContent();
 assert.match(mover,/Caisse · script Mover : le C# \(\.NET\) ne s’exécute pas dans le jeu Web.*Conversion possible : Inspector › Script C# › « Convertir et utiliser WarScript Web »/);
 assert.match(blocked,/Sauvegarde · script Saver : .*Conversion impossible telle quelle — 6:9 · API \.NET non disponible dans le jeu Web : System/);
 checks.push('Play refused; Console: '+mover.replace(/^\[[^\]]+\] /,'')+' | '+blocked.replace(/^\[[^\]]+\] /,''));
 // ---- 2. The Console line leads to the object, the Inspector converts it -----------------------------------------
 await page.locator(`#consoleEntries .console-line[data-entity-id="${ids.mover}"]`).first().click();
 assert.deepEqual(await selected(),[ids.mover]);
 const convert=page.locator('button',{hasText:/^Convertir et utiliser WarScript Web$/});
 await page.locator('details.inspector-component[data-component-title="Script C#"] > summary').click();
 await convert.scrollIntoViewIfNeeded();await page.screenshot({path:path.join(output,'inspector-before-conversion.png')});
 await convert.click();
 const after=await inPage(page,`const {state}=await ${L('core/state.js')};const {gameProject}=await ${L('core/game-project.js')};const e=state.entities.find(e=>e.id===arg);
  return {csharpEnabled:e.csharpScript.enabled,original:e.csharpScript.source,warScripts:(e.warScripts||[]).map(w=>({name:w.name,enabled:w.enabled})),backend:gameProject.runtimeBackend,saved:gameProject.scripts.filter(s=>s.convertedFrom?.language==='csharp').length}`,ids.mover);
 assert.deepEqual(dialogs,[],'conversion without error dialog');assert.equal(after.csharpEnabled,false,'the C# original is kept, disabled');assert.equal(after.original,MOVER,'the C# original is unchanged');
 assert.deepEqual(after.warScripts,[{name:'Mover · Web',enabled:true}]);assert.equal(after.saved,1);
 checks.push('Inspector conversion: WarScript copy « Mover · Web » active, C# original kept and disabled');
 // ---- 3. The remaining script still blocks; once removed, Play runs the converted copy -------------------------
 await inPage(page,`const {state,notify}=await ${L('core/state.js')};state.entities.find(e=>e.id===arg).csharpScript.enabled=false;notify()`,ids.blocked);
 const x0=await entityX(ids.mover);
 await page.locator('#play').click();await until(page,new Function(`return ${L('core/state.js')}.then(m=>m.state.playing)`));
 const allow=page.locator('#scriptTrustAllow');if(await allow.isVisible().catch(()=>false))await allow.click();
 await until(page,new Function('arg',`return ${L('core/state.js')}.then(m=>m.state.entities.find(e=>e.id===arg.id).x>arg.x+30)`),{id:ids.mover,x:x0}).catch(async()=>{throw Error('the converted script did not move the object: x='+await entityX(ids.mover))});
 const moved=await entityX(ids.mover);checks.push('Play Web runs the converted script: x '+x0+' → '+Math.round(moved));
 await page.screenshot({path:path.join(output,'play-converted.png')});
 await page.locator('#play').click();await until(page,new Function(`return ${L('core/state.js')}.then(m=>!m.state.playing)`));
 assert.equal(await entityX(ids.mover),x0,'Stop restores the position');
 assert.deepEqual(dialogs,[]);assert.deepEqual(errors,[]);
 report.result='PASS';
}catch(error){report.failure=String(error.stack||error);throw error}
finally{
 await writeFile(path.join(output,'report.json'),JSON.stringify(report,null,2));
 console.log(JSON.stringify(report,null,1));
 await browser?.close();server.closeAllConnections();server.close();
}
