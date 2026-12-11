// Animator.cullingMode in a real browser (Chromium), 3D and 2D, during Play: the renderers mark what they really draw
// (render-visibility.js); a CullCompletely Animator out of the view stops, one in the view goes on, an AlwaysAnimate
// one out of the view goes on. Stop gives back the authored scene.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import {launch} from './ws-export-browser.mjs';
const root=path.resolve(import.meta.dirname,'..'),output=path.join(root,'.validation-tools/animator-culling');
await mkdir(output,{recursive:true});
const checks=[],errors=[],report={test:'animator-culling-browser',result:'FAIL',checks,errors};
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.wasm':'application/wasm','.svg':'image/svg+xml','.glb':'model/gltf-binary','.webp':'image/webp'};
const server=createServer(async(req,res)=>{
 const pathname=decodeURIComponent(new URL(req.url,'http://local').pathname),file=path.resolve(root,'.'+pathname);
 if(file!==root&&!file.startsWith(root+path.sep)){res.writeHead(403).end();return}
 const target=path.extname(file)?file:path.join(file,'index.html');
 let body;try{body=await readFile(target)}catch(error){res.writeHead(404).end();return}
 res.writeHead(200,{'Content-Type':mime[path.extname(target)]||'application/octet-stream'});res.end(body);
});
await new Promise(done=>server.listen(0,'127.0.0.1',done));
const PRELUDE="const L=p=>globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/'+p):import('/js/'+p);";
const run=(page,body,arg=null)=>page.evaluate(new Function('arg',`return (async()=>{${PRELUDE}${body}})()`),arg);
async function until(page,body,arg=null,timeout=60000){const end=Date.now()+timeout;for(;;){const v=await run(page,body,arg);if(v)return v;if(Date.now()>end)throw Error('Attente dépassée : '+body.slice(0,160));await page.waitForTimeout(80)}}
async function startPlay(page){
 await page.locator('#play').click();
 const allow=page.locator('#scriptTrustAllow');if(await allow.isVisible({timeout:800}).catch(()=>false))await allow.click();
 await until(page,`const {state}=await L('core/state.js');return state.playing===true`,null,150000);
}
async function stopPlay(page){await page.locator('#play').click();await until(page,`const {state}=await L('core/state.js');return state.playing===false`)}
const snapshot=page=>run(page,`const {state}=await L('core/state.js');return JSON.stringify(state.entities.map(o=>[o.id,o.name,o.x,o.y,o.elevation3d??0,o.animatorGraph?.cullingMode??null]))`);
const graph=mode=>({enabled:true,entry:'idle',parameters:[],transitions:[],states:[{id:'idle',name:'Idle',clip:'idle',duration:1,loop:true}],...(mode?{cullingMode:mode}:{})});
/** Time each Animator advanced over about one second of Play, and whether the renderer drew it in the last frame. */
const measure=(page,ids)=>run(page,`const [{state},{renderedRecently}]=await Promise.all([L('core/state.js'),L('core/render-visibility.js')]);
 const total=new Map(),last=new Map();
 const tick=()=>{for(const id of arg){const o=state.entities.find(e=>e.id===id),t=o?._animatorFrame?.stateTime??0,p=last.get(id);if(p!==undefined){let d=t-p;if(d<-0.5)d+=1;total.set(id,(total.get(id)||0)+Math.max(0,d))}last.set(id,t)}};
 for(let i=0;i<40;i++){tick();await new Promise(r=>requestAnimationFrame(r))}tick();
 return Object.fromEntries(arg.map(id=>[id,{advanced:+(total.get(id)||0).toFixed(3),drawn:renderedRecently(state.entities.find(e=>e.id===id))}]))`,ids);

let browser;
try{
 browser=await launch();
 const context=await browser.newContext({viewport:{width:1280,height:800}}),page=await context.newPage();page.setDefaultTimeout(120000);
 page.on('pageerror',e=>errors.push('editor: '+e.message));page.on('dialog',d=>d.accept());
 page.on('console',m=>{if(m.type()==='error')errors.push('editor console: '+m.text().slice(0,300))});
 page.on('response',r=>{if(r.status()>=400)errors.push('HTTP '+r.status()+': '+r.url().slice(0,300))});
 await page.goto('http://127.0.0.1:'+server.address().port,{waitUntil:'load'});
 await page.locator('body.reference-engine').waitFor();

 // ---- 3D ------------------------------------------------------------------------------------------------------------
 await run(page,`const [{createProject},{state,notify},{createCleanStarterScene3d}]=await Promise.all([L('core/project-hub.js'),L('core/state.js'),L('core/clean-starter-scene.js')]);
  createProject('Culling 3D','3d');state.entities=createCleanStarterScene3d();
  const box=(id,name,x,mode)=>({id,name,type:'mesh3d',shape:'cube',x,y:0,elevation3d:0,w:64,h:64,depth3d:64,color:'#ff3030',visible:true,animatorGraph:arg[mode]});
  state.entities.push(box(50,'Visible cull',0,'cull'),box(51,'Hidden cull',90000,'cull'),box(52,'Hidden always',90000,'always'));
  state.nextId=53;notify()`,{cull:graph('CullCompletely'),always:graph(null)});
 if(await page.locator('#hubOverlay').isVisible())await page.locator('#hubClose').click();
 await until(page,`const {view3d}=await L('core/viewport-3d.js');return view3d.enabled&&!!view3d.lastCamera`);
 const authored3d=await snapshot(page);
 await startPlay(page);
 await page.waitForTimeout(600);
 const m3=await measure(page,[50,51,52]);
 assert.equal(m3[50].drawn,true,'3D: the cube in view is marked drawn '+JSON.stringify(m3));
 assert.equal(m3[51].drawn,false,'3D: the cube far out of view is not '+JSON.stringify(m3));
 assert.ok(m3[50].advanced>.1,'3D: CullCompletely in view animates '+JSON.stringify(m3));
 assert.equal(m3[51].advanced,0,'3D: CullCompletely out of view is stopped '+JSON.stringify(m3));
 assert.ok(m3[52].advanced>.1,'3D: AlwaysAnimate out of view animates '+JSON.stringify(m3));
 await page.screenshot({path:path.join(output,'culling-3d.png')});
 await stopPlay(page);
 assert.equal(await snapshot(page),authored3d,'Stop gives back the authored 3D scene');
 checks.push('3D: the renderer marks what passed frustum culling; CullCompletely stops out of view ('+m3[51].advanced+' s), animates in view ('+m3[50].advanced+' s); AlwaysAnimate out of view goes on ('+m3[52].advanced+' s)');

 // ---- 2D ------------------------------------------------------------------------------------------------------------
 await run(page,`const [{createProject},{state,notify}]=await Promise.all([L('core/project-hub.js'),L('core/state.js')]);
  createProject('Culling 2D','2d');
  const sprite=(id,name,x,mode)=>({id,name,type:'object',x,y:100,w:48,h:48,color:'#ff00ff',animatorGraph:arg[mode]});
  state.entities.splice(0,state.entities.length,sprite(60,'Visible cull',100,'cull'),sprite(61,'Hidden cull',90000,'cull'),sprite(62,'Hidden always',90000,'always'));
  state.nextId=63;Object.assign(state.camera,{x:40,y:30,zoom:1});notify()`,{cull:graph('CullCompletely'),always:graph(null)});
 if(await page.locator('#hubOverlay').isVisible())await page.locator('#hubClose').click();
 const authored2d=await snapshot(page);
 await startPlay(page);
 await page.waitForTimeout(600);
 const m2=await measure(page,[60,61,62]);
 assert.equal(m2[60].drawn,true,'2D: the sprite in view is marked drawn '+JSON.stringify(m2));
 assert.equal(m2[61].drawn,false,'2D: the sprite far out of view is not '+JSON.stringify(m2));
 assert.ok(m2[60].advanced>.1,'2D: CullCompletely in view animates '+JSON.stringify(m2));
 assert.equal(m2[61].advanced,0,'2D: CullCompletely out of view is stopped '+JSON.stringify(m2));
 assert.ok(m2[62].advanced>.1,'2D: AlwaysAnimate out of view animates '+JSON.stringify(m2));
 await page.screenshot({path:path.join(output,'culling-2d.png')});
 await stopPlay(page);
 assert.equal(await snapshot(page),authored2d,'Stop gives back the authored 2D scene');
 checks.push('2D: sprites meeting the camera view are marked; CullCompletely stops out of view ('+m2[61].advanced+' s), animates in view ('+m2[60].advanced+' s); AlwaysAnimate goes on ('+m2[62].advanced+' s)');

 assert.deepEqual(errors,[]);
 report.result='PASS';
}catch(error){report.failure=String(error?.stack||error).slice(0,1500);process.exitCode=1}
finally{await browser?.close();server.close();await writeFile(path.join(output,'report.json'),JSON.stringify(report,null,1));console.log(JSON.stringify(report,null,1))}
