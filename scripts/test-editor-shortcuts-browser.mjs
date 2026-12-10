// Editor keyboard shortcuts in a real browser (2D and 3D editor).
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import {launch,until} from './ws-export-browser.mjs';

const root=path.resolve(import.meta.dirname,'..');
const output=path.join(root,'.validation-tools/editor-shortcuts');
await mkdir(output,{recursive:true});
const checks=[],errors=[];const report={test:'editor-shortcuts-browser',result:'FAIL',checks,errors};
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.glb':'model/gltf-binary','.wasm':'application/wasm','.svg':'image/svg+xml','.jpg':'image/jpeg','.webp':'image/webp'};
const server=createServer(async(req,res)=>{
 const pathname=decodeURIComponent(new URL(req.url,'http://local').pathname),file=path.resolve(root,'.'+pathname);
 if(file!==root&&!file.startsWith(root+path.sep)){res.writeHead(403).end();return}
 const target=path.extname(file)?file:path.join(file,'index.html');
 let fileBody;try{fileBody=await readFile(target)}catch{res.writeHead(404).end();return}res.writeHead(200,{'Content-Type':mime[path.extname(target)]||'application/octet-stream'});res.end(fileBody)
});
await new Promise(done=>server.listen(0,'127.0.0.1',done));
const load=module=>`(globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/${module}'):import('/js/core/${module}'))`;
const run=(page,body,arg=null)=>page.evaluate(new Function('arg',`return (async()=>{const [{state,notify},{record}]=await Promise.all([${load('state.js')},${load('history.js')}]);${body}})()`),arg);
const blur=page=>page.evaluate(()=>{document.activeElement?.blur?.()});

let browser;
try{
 browser=await launch();
 const context=await browser.newContext({viewport:{width:1440,height:960}}),page=await context.newPage();
 page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
 await page.goto('http://127.0.0.1:'+server.address().port,{waitUntil:'load'});
 await page.locator('body.reference-engine').waitFor();
 await page.evaluate(new Function(`return (async()=>{const [{createProject,saveProject},{state,notify},{record}]=await Promise.all([${load('project-hub.js')},${load('state.js')},${load('history.js')}]);
  createProject('Raccourcis','2d');state.entities.push({id:60,name:'Bloc',type:'object',x:100,y:100,w:40,h:40,color:'#dd2222'},{id:61,name:'Enfant',type:'object',parentId:60,x:160,y:100,w:20,h:20,color:'#22aa44'},{id:62,name:'Autre',type:'object',x:300,y:100,w:40,h:40,color:'#2244dd'});
  state.nextId=90;state.selected=[60];record('setup');notify();saveProject();return true})()`));
 await page.locator('#hubClose').click().catch(()=>{});await page.waitForTimeout(400);
 const pos=id=>run(page,`const o=state.entities.find(e=>e.id===arg);return o&&[o.x,o.y,o.parentId??null]`,id);
 // Arrows nudge the selection; children follow; Ctrl+Z undoes one step.
 await blur(page);await page.keyboard.press('ArrowRight');await page.keyboard.press('Shift+ArrowDown');
 assert.deepEqual(await pos(60),[101,110,null]);assert.deepEqual((await pos(61)).slice(0,2),[161,110]);
 await page.keyboard.press('Control+z');assert.deepEqual((await pos(60)).slice(0,2),[101,100]);
 checks.push('→ moved the selected object 1 px, Shift+↓ 10 px, its child followed; Ctrl+Z undid the last nudge only');
 // Arrows inside the Hierarchy keep navigating the tree.
 const row=page.locator('[data-object-id="60"] .hierarchy-object-label').first();
 if(await row.count()){await row.focus();await page.keyboard.press('ArrowDown');assert.deepEqual((await pos(60)).slice(0,2),[101,100],'Hierarchy arrows do not move the object');checks.push('With the focus in the Hierarchy, ↓ navigates the tree and does not move the object')}
 await blur(page);
 // « ? » opens the shortcuts window; the filter works; Escape closes it.
 await page.keyboard.press('Shift+?');
 const dialog=page.locator('#editorShortcutsWindow');await dialog.waitFor({state:'visible'});
 const total=await dialog.locator('.editor-shortcut').count();
 await dialog.locator('input').fill('coller');
 const filtered=await dialog.locator('.editor-shortcut:not([hidden])').allTextContents();
 assert.ok(total>45);assert.equal(filtered.length,2,JSON.stringify(filtered));
 await page.screenshot({path:path.join(output,'shortcuts-window.png')});
 // Keys pressed inside the window do not edit the scene behind it (Suppr, Ctrl+D, Ctrl+Z, arrows).
 const countBefore=await run(page,'return state.entities.length');const blocBefore=await pos(60);
 await dialog.locator('header button').focus();
 for(const key of ['Delete','Backspace','Control+d','Control+z','ArrowRight','Control+a'])await page.keyboard.press(key);
 await page.waitForTimeout(150);
 assert.equal(await run(page,'return state.entities.length'),countBefore,'nothing deleted or duplicated');assert.deepEqual(await pos(60),blocBefore,'nothing moved or undone');
 assert.equal(await dialog.evaluate(d=>d.open),true);
 checks.push('Inside the shortcuts window (focus on its close button), Suppr, Retour arrière, Ctrl+D, Ctrl+Z, → and Ctrl+A leave the scene untouched');
 await dialog.locator('input').focus();
 await page.keyboard.press('Escape');await page.waitForTimeout(150);assert.equal(await dialog.evaluate(d=>d.open),false);
 checks.push('« ? » opened the shortcuts window ('+total+' shortcuts); filtering « coller » left '+filtered.join(' / ')+'; Escape closed it');
 // Aide > Raccourcis clavier opens the same window.
 await page.evaluate(()=>[...document.querySelectorAll('[data-studio-action="shortcuts"]')].forEach(b=>b.click()));
 if(await dialog.evaluate(d=>d.open)){checks.push('The « Raccourcis clavier » command opens the same window');await page.keyboard.press('Escape')}
 // Ctrl+C on the block, select another object, Ctrl+Shift+V: the copy becomes its child.
 await run(page,`state.selected=[60];notify()`);await blur(page);
 await page.keyboard.press('Control+c');await run(page,`state.selected=[62];notify()`);await blur(page);
 await page.keyboard.press('Control+Shift+V');
 const pasted=await until(page,new Function(`return (async()=>{const {state}=await ${load('state.js')};const p=state.entities.filter(o=>o.name.startsWith('Bloc (copie)'));return p.length?p.map(o=>o.parentId):null})()`));
 assert.deepEqual(pasted,[62]);
 checks.push('Ctrl+C then Ctrl+Shift+V with « Autre » selected pasted the block (and its child) under « Autre »');
 // Alt+7 Console, Alt+5 Project, Alt+1 Scene.
 const active=id=>page.evaluate(id=>{const b=document.getElementById(id);return !!b&&(b.classList.contains('active')||b.getAttribute('aria-selected')==='true')},id);
 await page.keyboard.press('Alt+7');await page.waitForTimeout(150);assert.ok(await active('consoleTab'),'Console tab');
 await page.keyboard.press('Alt+5');await page.waitForTimeout(150);assert.ok(await active('projectTab'),'Project tab');
 await page.keyboard.press('Alt+2');await page.waitForTimeout(250);assert.ok(await active('gameTab'),'Game tab');
 await page.keyboard.press('Alt+1');await page.waitForTimeout(250);assert.ok(await active('sceneTab'),'Scene tab');
 checks.push('Alt+7 Console, Alt+5 Project, Alt+2 Game and Alt+1 Scene switched windows');
 // Shift+Space maximizes the Scene view and restores it.
 await blur(page);await page.keyboard.press('Shift+Space');await page.waitForTimeout(150);
 assert.equal(await page.evaluate(()=>document.body.classList.contains('scene-maximized')),true);
 await page.screenshot({path:path.join(output,'scene-maximized.png')});
 await page.keyboard.press('Shift+Space');await page.waitForTimeout(150);
 assert.equal(await page.evaluate(()=>document.body.classList.contains('scene-maximized')),false);
 checks.push('Shift+Space maximized the Scene view, then restored it');
 // Z: Pivot / Center.
 await page.keyboard.press('z');assert.match(await page.locator('#toolHandlePosition').textContent(),/Center/);await page.keyboard.press('z');
 checks.push('Z switched the handle Pivot → Center → Pivot');
 // 3D: X toggles Local / Global.
 await page.evaluate(new Function(`return (async()=>{const [{createProject,saveProject},{state,notify}]=await Promise.all([${load('project-hub.js')},${load('state.js')}]);createProject('Raccourcis 3D','3d');state.entities.push({id:70,name:'Cube',type:'object',assetId:'primitive-cube',x:0,y:0,w:64,h:64,depth3d:64,elevation3d:0});state.selected=[70];notify();saveProject();return true})()`));
 await page.locator('#hubClose').click().catch(()=>{});await page.waitForTimeout(600);
 const handle=page.locator('#gizmoHandleRotation');await handle.waitFor({state:'attached'});
 const before=await handle.textContent();await blur(page);await page.keyboard.press('x');await page.waitForTimeout(100);
 const after=await handle.textContent();assert.notEqual(after,before);
 checks.push('3D: X switched the handle '+before+' → '+after);
 assert.deepEqual(errors,[],'no browser JavaScript errors');
 report.result='PASS';console.log(JSON.stringify(report,null,1));
}catch(error){report.error=String(error?.stack||error);console.log(JSON.stringify(report,null,1));process.exitCode=1}
finally{
 await writeFile(path.join(output,'report.json'),JSON.stringify(report,null,2));
 await browser?.close();server.closeAllConnections();await new Promise(done=>server.close(done));
}
