// Application.Quit() and Application.builtInPause, in a real browser (Chromium): Play in the editor.
import {waitForBrowserCondition} from './browser-condition.mjs';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {launch} from './ws-export-browser.mjs';
const root='/home/claude/warlike-engine';
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.wasm':'application/wasm','.svg':'image/svg+xml','.glb':'model/gltf-binary','.webp':'image/webp'};
const server=createServer(async(req,res)=>{const p=decodeURIComponent(new URL(req.url,'http://l').pathname),f=path.resolve(root,'.'+p);try{const t=path.extname(f)?f:path.join(f,'index.html');const b=await readFile(t);res.writeHead(200,{'Content-Type':mime[path.extname(t)]||'application/octet-stream'});res.end(b)}catch{res.writeHead(404).end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await launch(),page=await (await browser.newContext({viewport:{width:1440,height:900}})).newPage();
page.on('pageerror',e=>console.log('pageerror',e.message));
await page.goto('http://127.0.0.1:'+server.address().port,{waitUntil:'load'});await page.locator('body.reference-engine').waitFor();
if(await page.locator('#hubOverlay').isVisible())await page.locator('#hubClose').click().catch(()=>{});

const SRC=`using UnityEngine;
public class EscProbe : MonoBehaviour {
    public int escapes; public bool pauseFlag = true; public int quitAsked;
    public bool handle;
    void Update() {
        if (Input.GetKeyDown(KeyCode.Escape)) escapes++;
        if (Input.GetKeyDown(KeyCode.F2)) { Application.builtInPause = false; handle = true; }
        pauseFlag = Application.builtInPause;
        if (Input.GetKeyDown(KeyCode.F4)) { quitAsked++; Application.Quit(); }
    }
}`;
const checks=[];const ok=(c,m)=>{checks.push((c?'OK   ':'FAIL ')+m);if(!c)process.exitCode=1};
await page.evaluate(async src=>{const [{createProject},{state,notify},{gameProject}]=await Promise.all([import('/js/core/project-hub.js'),import('/js/core/state.js'),import('/js/core/game-project.js')]);
 createProject('Esc','2d');gameProject.scripts=[{id:'esc',name:'EscProbe.wls',language:'warscript',source:src}];
 state.entities.splice(0,state.entities.length,{id:2,name:'Caisse',type:'object',x:100,y:100,w:48,h:48,color:'#ff00ff',warScripts:[{scriptId:'esc',name:'EscProbe.wls',enabled:true,values:{},unityAxes:true}]});state.nextId=3;notify()},SRC);
if(await page.locator('#hubOverlay').isVisible())await page.locator('#hubClose').click().catch(()=>{});
const start=async()=>{await page.locator('#play').click();const allow=page.locator('#scriptTrustAllow');if(await allow.isVisible({timeout:800}).catch(()=>false))await allow.click();
 await waitForBrowserCondition(page,async()=>(await import('/js/core/state.js')).state.playing===true,null,{timeout:120000});await page.waitForTimeout(600)};
const info=()=>page.evaluate(async()=>{const {state}=await import('/js/core/state.js'),{gameSession}=await import('/js/core/game-session.js');const f=state.entities.find(o=>o.id===2)?.warScripts?.[0]?.runtime?.fields||{};return {playing:state.playing,phase:gameSession.phase,escapes:f.escapes,pauseFlag:f.pauseFlag}});
const press=async k=>{await page.keyboard.down(k);await page.waitForTimeout(250);await page.keyboard.up(k);await page.waitForTimeout(250)};
// 1. Default: the built-in pause answers Escape, as before.
await start();await page.locator('body').click({position:{x:5,y:5}}).catch(()=>{});
let i=await info();ok(i.pauseFlag===true,'default: Application.builtInPause is true');
await press('Escape');i=await info();ok(i.phase==='paused','default: Escape pauses the game (unchanged behaviour), phase='+i.phase);
await press('Escape');i=await info();ok(i.phase==='playing','default: Escape again resumes, phase='+i.phase);
// 2. The script turns the built-in pause off: Escape reaches it, the game does not pause.
await press('F2');await press('Escape');await press('Escape');i=await info();
ok(i.pauseFlag===false,'script set Application.builtInPause=false');ok(i.phase==='playing','Escape no longer pauses the game, phase='+i.phase);ok(i.escapes>=2,'the script saw Escape ('+i.escapes+' times)');
// 3. Application.Quit() ends Play.
await press('F4');await waitForBrowserCondition(page,async()=>(await import('/js/core/state.js')).state.playing===false,null,{timeout:10000}).then(()=>ok(true,'Application.Quit() ended Play')).catch(()=>ok(false,'Application.Quit() ended Play'));
// 4. The setting does not leak into the next Play.
await start();i=await info();ok(i.pauseFlag===true,'next Play: Application.builtInPause back to true');
await page.keyboard.press('Escape').catch(()=>{});
console.log(checks.join('\n'));
await browser.close();server.close();
