// WarAI in a real browser: the component added from the Inspector, OnThink() in Play, Pause and Stop, then in the exported game.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright';
import {exportGamePackage} from '../js/core/game-build.js';
import {freshGameProject} from '../js/core/game-project.js';
import {defaultSceneCamera} from '../js/core/scene-camera-3d.js';
import {prefab3d} from '../js/assets/catalog-3d.js';
import {defaultWaraiAgent} from '../js/core/warai-runtime.js';
const root=path.resolve(import.meta.dirname,'..'),output=path.join(root,'.validation-tools/warai'),game=path.join(output,'game');await mkdir(game,{recursive:true});
const source=(await readFile(path.join(root,'docs/warai-cognitive-core.md'),'utf8')).match(/```csharp\n([\s\S]*?)```/)[1].replace('void OnThink() {','public int reflexions = 0;\n    void OnThink() {\n        reflexions = reflexions + 1;\n        Set("reflexions", reflexions);');
const script={id:'garde',name:'Garde.wls',language:'warscript',source};
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.wasm':'application/wasm','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.glb':'model/gltf-binary'};
const serve=async base=>{const server=createServer(async(req,res)=>{const p=decodeURIComponent(new URL(req.url,'http://l').pathname),f=path.resolve(base,'.'+(path.extname(p)?p:p+'/index.html'));if(!f.startsWith(base+path.sep)){res.writeHead(403).end();return}
 try{const b=await readFile(f);res.writeHead(200,{'Content-Type':mime[path.extname(f)]||'application/octet-stream'});res.end(b)}catch{res.writeHead(404).end()}});await new Promise(d=>server.listen(0,'127.0.0.1',d));return {server,origin:'http://127.0.0.1:'+server.address().port}};
const report={result:'FAIL',errors:[]};let browser;const servers=[];
try{
 browser=await chromium.launch({headless:true,...(process.env.WARLIKE_CHROMIUM?{executablePath:process.env.WARLIKE_CHROMIUM}:{}),args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--in-process-gpu']});
 const editor=await serve(root);servers.push(editor.server);
 const page=await browser.newPage({viewport:{width:1440,height:900}});page.on('pageerror',e=>report.errors.push(e.message));
 await page.goto(editor.origin,{waitUntil:'load'});await page.locator('body.reference-engine').waitFor();
 const L='const L=p=>(globalThis.__WARLIKE_IMPORT__||(x=>import(x)))("/js/"+p);',run=body=>page.evaluate('(async()=>{'+L+body+'})()');
 await run(`const {createProject}=await L('core/project-hub.js');createProject('WarAI','3d')`);await page.locator('#hubClose').click();await page.locator('#hubOverlay').waitFor({state:'hidden'});
 await run(`const {state,notify}=await L('core/state.js'),{gameProject}=await L('core/game-project.js'),{prefab3d}=await L('assets/catalog-3d.js'),{record}=await L('core/history.js');
  const g=prefab3d('primitive-cube',state.nextId++,0,0),j=prefab3d('primitive-cube',state.nextId++,64*30,0);Object.assign(g,{name:'Garde',warScripts:[{scriptId:'garde',name:'Garde.wls',enabled:true,values:{},unityAxes:true}]});j.name='Joueur';
  (gameProject.scripts??=[]).push(${JSON.stringify(script)});state.entities.push(g,j);state.selected=[g.id];record('t');notify()`);
 // The component is added as a user does: Add Component, search, click.
 await page.locator('#objectComponentBrowser>summary').click();await page.waitForTimeout(150);
 await page.locator('body>.unity-component-popup:not([hidden]) input').first().fill('WarAI');await page.waitForTimeout(200);
 await page.locator('body>.unity-component-popup:not([hidden]) button',{hasText:'WarAI Agent'}).first().click();
 const guard=()=>run(`const {state}=await L('core/state.js');const g=state.entities.find(o=>o.name==='Garde');return {agent:g.waraiAgent||null,x:g.x/64,etat:g.warScripts[0].runtime?.fields?.etat,n:g.warScripts[0].runtime?.fields?.reflexions||0,playing:state.playing,error:g.warScripts[0].runtime?.error||''}`);
 assert.deepEqual((await guard()).agent,defaultWaraiAgent());
 const card=page.locator('#properties').getByText('WarAI Agent').first();await card.waitFor();await card.scrollIntoViewIfNeeded();await page.waitForTimeout(400);await page.screenshot({path:path.join(output,'inspector.png')});
 const before=await guard();
 await page.locator('#play').click();await page.waitForTimeout(3500);const playing=await guard();
 assert.equal(playing.playing,true);assert.equal(playing.error,'');assert.ok(playing.n>=5,'thinks in Play: '+playing.n);assert.equal(playing.etat,'patrouille');assert.ok(Math.abs(playing.x-before.x)>.1,'moves');
 await run(`const {state}=await L('core/state.js');const g=state.entities.find(o=>o.name==='Garde'),j=state.entities.find(o=>o.name==='Joueur');j.x=g.x+64*5;`);await page.waitForTimeout(1500);assert.equal((await guard()).etat,'poursuite');
 // Pause freezes the thoughts, resuming restarts them.
 await page.locator('#editorPause').click();
 await page.waitForTimeout(400);const held=(await guard()).n;await page.waitForTimeout(1200);assert.equal((await guard()).n,held,'no thought while paused');
 await page.locator('#editorPause').click();await page.waitForTimeout(1000);assert.ok((await guard()).n>held,'thinks again');
 await page.locator('#play').click();await page.waitForTimeout(800);const stopped=await guard();assert.equal(stopped.playing,false);assert.ok(Math.abs(stopped.x-before.x)<1e-6,'Stop restores the scene');
 assert.equal(await run(`return (await L('core/warai-runtime.js')).waraiRuntime.snapshot().agents.length`),0,'no agent after Stop');
 report.editor={thoughts:playing.n,paused:held};await page.close();
 // The exported game, served alone.
 const project=freshGameProject();Object.assign(project,{id:'warai-export',title:'WarAI',scripts:[script]});
 const g=prefab3d('primitive-cube',1,0,0),j=prefab3d('primitive-cube',2,64*30,0);Object.assign(g,{name:'Garde',waraiAgent:defaultWaraiAgent(),warScripts:[{scriptId:'garde',name:'Garde.wls',enabled:true,values:{},unityAxes:true}]});j.name='Joueur';
 const camera={id:3,name:'Main Camera',type:'object',x:0,y:640,w:24,h:24,depth3d:24,elevation3d:4,rotation:180,rotationX3d:20,visible:false,collision3d:false,sceneCamera3d:{...defaultSceneCamera(),mode:'fixed'}};
 const fetcher=async url=>{try{const data=await readFile(decodeURIComponent(url.pathname));return {ok:true,json:async()=>JSON.parse(data),text:async()=>data.toString(),arrayBuffer:async()=>data.buffer.slice(data.byteOffset,data.byteOffset+data.length)}}catch{return {ok:false}}};
 const zip=await (await exportGamePackage({entities:[g,j,camera],camera:{x:0,y:0,zoom:1},mode:'3d',project},{fetcher})).blob.arrayBuffer(),view=new DataView(zip);let at=0;
 while(view.getUint32(at,true)===0x04034b50){const size=view.getUint32(at+18,true),n=view.getUint16(at+26,true),extra=view.getUint16(at+28,true),name=new TextDecoder().decode(new Uint8Array(zip,at+30,n)),start=at+30+n+extra;assert(!name.includes('..'));const f=path.join(game,name);await mkdir(path.dirname(f),{recursive:true});await writeFile(f,new Uint8Array(zip,start,size));at=start+size}
 const exported=await serve(game);servers.push(exported.server);const web=await browser.newPage({viewport:{width:1280,height:800}});web.on('pageerror',e=>report.errors.push('export: '+e.message));
 await web.goto(exported.origin,{waitUntil:'load'});await web.getByRole('button',{name:'Jouer',exact:true}).click();await web.waitForTimeout(4000);
 const thoughts=await web.evaluate(async()=>{const m=await (globalThis.__WARLIKE_IMPORT__||(x=>import(x)))('/js/core/logic-sequences.js');return m.sequenceRuntime.globals.reflexions||0});
 await web.screenshot({path:path.join(output,'export.png')});assert.ok(thoughts>=5,'thinks in the exported game: '+thoughts);report.exported={thoughts};
 assert.deepEqual(report.errors,[]);report.result='PASS';
}catch(error){report.failure=String(error?.stack||error);process.exitCode=1}
finally{await browser?.close();for(const s of servers)s.close();await writeFile(path.join(output,'report.json'),JSON.stringify(report,null,1));console.log(JSON.stringify(report,null,1))}
