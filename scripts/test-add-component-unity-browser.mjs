// Add Component as in Unity 6, in a real browser (2D and 3D): band « Component », categories with ›,
// → / ← navigation, typing goes to the search (band « Search »), New script › Create and Add.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import {launch} from './ws-export-browser.mjs';
const root=path.resolve(import.meta.dirname,'..'),output=path.join(root,'.validation-tools/add-component-unity');await mkdir(output,{recursive:true});
const checks=[],errors=[],report={test:'add-component-unity-browser',result:'FAIL',checks,errors};
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.wasm':'application/wasm','.svg':'image/svg+xml','.glb':'model/gltf-binary'};
const server=createServer(async(req,res)=>{const p=decodeURIComponent(new URL(req.url,'http://x').pathname),f=path.resolve(root,'.'+p);if(f!==root&&!f.startsWith(root+path.sep)){res.writeHead(403).end();return}const t=path.extname(f)?f:path.join(f,'index.html');let fileBody;try{fileBody=await readFile(t)}catch{res.writeHead(404).end();return}res.writeHead(200,{'Content-Type':mime[path.extname(t)]||'application/octet-stream'});res.end(fileBody)});
await new Promise(d=>server.listen(0,'127.0.0.1',d));
const load=m=>`(globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/${m}'):import('/js/core/${m}'))`;
let browser;
try{
 browser=await launch();const page=await (await browser.newContext({viewport:{width:1440,height:900}})).newPage();
 page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
 await page.goto('http://127.0.0.1:'+server.address().port,{waitUntil:'load'});await page.locator('body.reference-engine').waitFor();
 for(const mode of ['3d','2d']){
  await page.evaluate(new Function('mode',`return (async()=>{const [{createProject,saveProject},{state,notify}]=await Promise.all([${load('project-hub.js')},${load('state.js')}]);createProject('Add Component '+mode,mode);state.entities.push({id:5,name:'Hero',type:'object',x:0,y:0,w:64,h:64,depth3d:64,color:'#4060c0'});state.selected=[5];notify();saveProject();return true})()`),mode);
  await page.locator('#hubClose').click().catch(()=>{});await page.waitForTimeout(500);
  const band=()=>page.locator('body>.unity-component-popup:not([hidden]) .component-browser-current').textContent();
  await page.locator('#objectComponentBrowser>summary').click();await page.waitForTimeout(150);
  assert.equal(await band(),'Component');
  const folders=await page.locator('body>.unity-component-popup:not([hidden]) .component-browser-folder .component-browser-folder-name').allTextContents();
  assert.ok(folders.includes(mode==='2d'?'Physics 2D':'Physics')&&folders.includes('Rendering')&&folders.at(-1)==='New script',JSON.stringify(folders));
  // Keyboard: ↓ to the first category, → opens it, ← comes back.
  await page.keyboard.press('ArrowDown');await page.keyboard.press('ArrowRight');await page.waitForTimeout(100);
  const opened=await band();assert.notEqual(opened,'Component');
  await page.keyboard.press('ArrowLeft');await page.waitForTimeout(100);assert.equal(await band(),'Component');
  checks.push(mode+': band « Component », '+folders.length+' entries ending with « New script »; ↓ → opened « '+opened+' », ← back');
  // Typing anywhere goes to the search: band « Search », Enter adds the best match.
  await page.keyboard.type('rigidbody');await page.waitForTimeout(150);assert.equal(await band(),'Search');
  const first=await page.locator('body>.unity-component-popup:not([hidden]) .component-browser-option strong').first().textContent();
  await page.keyboard.press('Enter');await page.waitForTimeout(250);
  const body=await page.evaluate(new Function(`return (async()=>{const {state}=await ${load('state.js')};const o=state.entities.find(e=>e.id===5);return {rb2:!!o.rigidbody2d,rb3:!!o.rigidbody3d}})()`));
  assert.ok(mode==='2d'?body.rb2:body.rb3,JSON.stringify(body));
  checks.push(mode+': typing « rigidbody » switched the band to « Search »; Enter added '+first);
  // New script › Create and Add.
  await page.locator('#objectComponentBrowser>summary').click();await page.waitForTimeout(150);
  await page.locator('body>.unity-component-popup:not([hidden]) .component-browser-new-script').click();
  assert.equal(await band(),'New Script');
  const nameInput=page.locator('body>.unity-component-popup:not([hidden]) .component-browser-new-script-name');
  await nameInput.fill('2 bad');await page.locator('body>.unity-component-popup:not([hidden]) .component-browser-create').click();
  assert.match(await page.locator('body>.unity-component-popup:not([hidden]) .component-browser-error').textContent(),/classe C#/);
  await page.screenshot({path:path.join(output,mode+'-new-script-error.png')});
  await nameInput.fill('HeroController'+mode.toUpperCase());await nameInput.press('Enter');await page.waitForTimeout(300);
  const made=await page.evaluate(new Function(`return (async()=>{const [{state},{gameProject}]=await Promise.all([${load('state.js')},${load('game-project.js')}]);const o=state.entities.find(e=>e.id===5);return {attached:(o.warScripts||[]).map(c=>c.scriptId),scripts:gameProject.scripts.map(s=>({id:s.id,name:s.name,source:s.source}))}})()`));
  const script=made.scripts.find(s=>s.name==='HeroController'+mode.toUpperCase()+'.wls');
  assert.ok(script&&made.attached.includes(script.id)&&/class HeroController\w+ : MonoBehaviour/.test(script.source),JSON.stringify(made));
  assert.equal(await page.locator('body>.unity-component-popup:not([hidden])').count(),0,'popup closed');
  checks.push(mode+': New script refused « 2 bad », then Create and Add made '+script.name+' (MonoBehaviour) and attached it');
  await page.locator('#objectComponentBrowser>summary').click();await page.waitForTimeout(150);
  await page.screenshot({path:path.join(output,mode+'-add-component.png')});
  await page.keyboard.press('Escape');
 }
 assert.deepEqual(errors,[]);report.result='PASS';console.log(JSON.stringify(report,null,1));
}catch(error){report.error=String(error?.stack||error);console.log(JSON.stringify(report,null,1));process.exitCode=1}
finally{await writeFile(path.join(output,'report.json'),JSON.stringify(report,null,2));await browser?.close();server.closeAllConnections();await new Promise(d=>server.close(d))}
