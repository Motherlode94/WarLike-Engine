// MonoBehaviour API lot 1 in a real browser: a NavMeshAgent walks to SetDestination around a wall in 3D Play,
// a click on a 2D object with a Box Collider 2D calls OnMouseDown, and the exported 2D game does the same.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import {exportScene,serve,launch,play,until} from './ws-export-browser.mjs';
const root=path.resolve(import.meta.dirname,'..'),output=path.join(root,'.validation-tools/monobehaviour-api');await mkdir(output,{recursive:true});
const checks=[],errors=[],report={test:'monobehaviour-api-browser',result:'FAIL',checks,errors};
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.wasm':'application/wasm','.svg':'image/svg+xml','.glb':'model/gltf-binary'};
const server=createServer(async(req,res)=>{const p=decodeURIComponent(new URL(req.url,'http://x').pathname),f=path.resolve(root,'.'+p);if(f!==root&&!f.startsWith(root+path.sep)){res.writeHead(403).end();return}const t=path.extname(f)?f:path.join(f,'index.html');let fileBody;try{fileBody=await readFile(t)}catch{res.writeHead(404).end();return}res.writeHead(200,{'Content-Type':mime[path.extname(t)]||'application/octet-stream'});res.end(fileBody)});
await new Promise(d=>server.listen(0,'127.0.0.1',d));
const load=m=>`(globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/${m}'):import('/js/core/${m}'))`;
const GO=`using UnityEngine;
using UnityEngine.AI;
public class Go : MonoBehaviour { NavMeshAgent agent; public bool ok; public float left;
  void Start(){ agent = GetComponent<NavMeshAgent>(); ok = agent.SetDestination(new Vector3(6f, 0f, 0f)); }
  void Update(){ left = agent.remainingDistance; } }`;
const CLICK=`using UnityEngine;
public class Clicky : MonoBehaviour { public int clicks; void OnMouseDown(){ clicks++; } }`;
const attach=id=>({scriptId:id,name:id+'.wls',enabled:true,values:{},unityAxes:true});
let browser;
try{
 browser=await launch();const page=await (await browser.newContext({viewport:{width:1280,height:800}})).newPage();
 page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
 await page.goto('http://127.0.0.1:'+server.address().port,{waitUntil:'load'});await page.locator('body.reference-engine').waitFor();
 const read=(id)=>page.evaluate(new Function('id',`return (async()=>{const {state}=await ${load('state.js')};const o=state.entities.find(e=>e.id===id);return o&&{x:o.x,y:o.y,fields:o.warScripts?.[0]?.runtime?.fields||null}})()`),id);
 const playing=()=>until(page,new Function(`return (async()=>(await ${load('state.js')}).state.playing||null)()`));
 const start=async()=>{await page.locator('#play').click();const allow=page.locator('#scriptTrustAllow');if(await allow.isVisible({timeout:1500}).catch(()=>false))await allow.click();await playing()};
 const stop=async()=>{await page.locator('#play').click();await until(page,new Function(`return (async()=>!(await ${load('state.js')}).state.playing||null)()`))};
 // ---- 3D: NavMeshAgent
 await page.evaluate(new Function('src',`return (async()=>{const [{createProject,saveProject},{state,notify},{gameProject}]=await Promise.all([${load('project-hub.js')},${load('state.js')},${load('game-project.js')}]);
  createProject('Agent 3D','3d');state.entities.push(
   {id:9,name:'Floor',type:'object',assetId:'primitive-platform',x:-640,y:-640,w:1280,h:16,depth3d:1280,elevation3d:-.25,boxCollider:{enabled:true}},
   {id:2,name:'Wall',type:'object',assetId:'primitive-cube',x:160,y:-192,w:64,h:128,depth3d:384,elevation3d:0,boxCollider:{enabled:true}},
   {id:1,name:'Hero',type:'object',assetId:'primitive-capsule',x:-32,y:-32,w:64,h:128,depth3d:64,elevation3d:0,navMeshAgent:{enabled:true,speed:4,angularSpeed:360,acceleration:12,stoppingDistance:.3,autoBraking:true,radius:.5,height:2,baseOffset:0,updateRotation:true},warScripts:[{scriptId:'go',name:'Go.wls',enabled:true,values:{},unityAxes:true}]});
  state.nextId=20;gameProject.scripts=[{id:'go',name:'Go.wls',language:'warscript',source:src,revision:1}];state.selected=[];notify();saveProject();return true})()`),GO);
 await page.locator('#hubClose').click().catch(()=>{});await page.waitForTimeout(500);
 await start();
 const arrived=await until(page,new Function(`return (async()=>{const {state}=await ${load('state.js')};const o=state.entities.find(e=>e.id===1);const c={x:(o.x+32)/64,z:(o.y+32)/64};return Math.hypot(c.x-6,c.z)<.4?c:null})()`),null,{timeout:20000});
 const hero=await read(1);assert.equal(hero.fields.ok,true);
 await page.screenshot({path:path.join(output,'agent-3d.png')});
 checks.push('3D Play: SetDestination(6, 0, 0) returned true; the NavMeshAgent walked around the wall and stopped at ('+arrived.x.toFixed(2)+', '+arrived.z.toFixed(2)+')');
 await stop();
 // ---- 2D: OnMouseDown
 await page.evaluate(new Function('src',`return (async()=>{const [{createProject,saveProject},{state,notify},{gameProject}]=await Promise.all([${load('project-hub.js')},${load('state.js')},${load('game-project.js')}]);
  createProject('Mouse 2D','2d');state.entities.push({id:1,name:'Button',type:'object',x:-48,y:-48,w:96,h:96,color:'#dd4444',boxCollider2d:{enabled:true,sizeX:0,sizeY:0},warScripts:[{scriptId:'clicky',name:'Clicky.wls',enabled:true,values:{},unityAxes:true}]});
  state.nextId=20;gameProject.scripts=[{id:'clicky',name:'Clicky.wls',language:'warscript',source:src,revision:1}];state.selected=[];state.camera={x:400,y:300,zoom:1};notify();saveProject();return true})()`),CLICK);
 await page.locator('#hubClose').click().catch(()=>{});await page.waitForTimeout(500);
 await start();await page.waitForTimeout(600);
 const at=await page.evaluate(new Function(`return (async()=>{const {state}=await ${load('state.js')};const r=document.getElementById('canvas').getBoundingClientRect();return {x:r.x+state.camera.x,y:r.y+state.camera.y}})()`));
 await page.mouse.click(at.x,at.y);await page.waitForTimeout(300);await page.mouse.click(at.x+300,at.y+200);await page.waitForTimeout(300);
 const clicks=(await read(1)).fields.clicks;assert.equal(clicks,1,'one click on the object, one beside it');
 checks.push('2D Play: a click on the object (Box Collider 2D) called OnMouseDown once; a click beside it did not');
 await stop();
 // ---- exported 2D game
 const folder=await exportScene({entities:[{id:1,name:'Button',type:'object',x:-48,y:-48,w:96,h:96,color:'#dd4444',boxCollider2d:{enabled:true,sizeX:0,sizeY:0},warScripts:[{scriptId:'clicky',name:'Clicky.wls',enabled:true,values:{},unityAxes:true}]}],mode:'2d',id:'mouse-2d',title:'Mouse',camera:{x:400,y:300,zoom:1},project:{scripts:[{id:'clicky',name:'Clicky.wls',language:'warscript',source:CLICK,revision:1}]}});
 const {server:s2,origin}=await serve(folder);
 try{const ctx=await browser.newContext({viewport:{width:1280,height:800}}),game=await play(ctx,origin,{errors});await game.waitForTimeout(600);
  const p=await game.evaluate(async()=>{const {state}=await globalThis.__WARLIKE_IMPORT__('js/core/state.js');const c=document.getElementById('canvas').getBoundingClientRect();return {x:c.x+state.camera.x,y:c.y+state.camera.y}});
  await game.mouse.click(p.x,p.y);
  const n=await until(game,async()=>{const {state}=await globalThis.__WARLIKE_IMPORT__('js/core/state.js');return state.entities.find(o=>o.id===1)?.warScripts?.[0]?.runtime?.fields?.clicks||null},null,{timeout:5000});
  assert.equal(n,1);checks.push('Exported 2D game: OnMouseDown on click');await ctx.close()}finally{s2.close()}
 assert.deepEqual(errors,[]);report.result='PASS';console.log(JSON.stringify(report,null,1));
}catch(error){report.error=String(error?.stack||error);console.log(JSON.stringify(report,null,1));process.exitCode=1}
finally{await writeFile(path.join(output,'report.json'),JSON.stringify(report,null,2));await browser?.close();server.closeAllConnections();await new Promise(d=>server.close(d))}
