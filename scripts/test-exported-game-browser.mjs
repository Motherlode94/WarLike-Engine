import {waitForBrowserCondition} from './browser-condition.mjs';
// Real ZIP + isolated browser test. Run `npm run test:export:browser` after installing Chromium.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createServer} from 'node:http';
import {readFile,writeFile,mkdir,mkdtemp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {defaultSceneCamera} from '../js/core/scene-camera-3d.js';
import {defaultRigidbody3d} from '../js/core/physics-3d.js';
import {exportGamePackage} from '../js/core/game-build.js';
import {freshGameProject} from '../js/core/game-project.js';
import {registerLocalModel} from '../js/assets/real-models-3d.js';
import {prefab3d} from '../js/assets/catalog-3d.js';
const root=path.resolve(import.meta.dirname,'..');
const output=process.env.WARLIKE_EXPORT_BROWSER_OUTPUT_DIR?path.resolve(process.env.WARLIKE_EXPORT_BROWSER_OUTPUT_DIR):await mkdtemp(path.join(tmpdir(),'warlike-export-'));await mkdir(output,{recursive:true});
const playwright=await import(process.env.WARLIKE_PLAYWRIGHT_MODULE||'playwright');
// A plain scene built from engine components only: the player is the object tagged « Player »,
// its movement is a WarScript, a Rigidbody crate falls under Rapier. No premade gameplay component.
const project=freshGameProject();
Object.assign(project,{id:'export-verification',title:'Atelier du mouvement'});
const bytes=await readFile(path.join(root,'assets/free/kenney/mini-characters/character-male-a.glb'));
const asset=registerLocalModel(new File([bytes],'Imported-Hero.glb'),{id:'library-'+createHash('sha256').update(bytes).digest('hex').slice(0,24)});
const local=registerLocalModel(new File([bytes],'Local-Performer.glb'));
const floor=prefab3d('primitive-platform',1,-640,-640);Object.assign(floor,{name:'Sol',w:1280,h:16,depth3d:1280,elevation3d:-.25,collision3d:true,solid3d:true});
const hero={id:2,name:'Héros',type:'mesh3d',tags:['Player'],assetId:asset.id,model3dId:asset.id,x:500,y:500,w:48,h:96,depth3d:48,elevation3d:0,rotation:0,collision3d:false,
 warScripts:[{scriptId:'export-smoke-wls',name:'Marche.wls',source:'public float speed = 3;\nUpdate() {\n    if (Input.GetKey("w")) { transform.Translate(0, 0, -speed * Time.deltaTime); }\n}\n',values:{}}],
 webScripts:[{scriptId:'export-smoke-js',name:'export-smoke.js',language:'javascript',source:'export function Update(ctx){ctx.Set("jsFrames",ctx.Get("jsFrames")+1);}',values:{}}]};
const performer={id:3,name:'01 · Pose',type:'mesh3d',assetId:local.id,model3dId:local.id,x:700,y:500,w:48,h:96,depth3d:48,elevation3d:0,rotation:0,collision3d:false};
const crate=prefab3d('free-survival-kit-box-open',4,550,850);Object.assign(crate,{name:'Caisse Rigidbody',w:64,h:64,depth3d:64,elevation3d:3,collision3d:true,rigidbody3d:defaultRigidbody3d()});
const camera={id:5,name:'Main Camera',type:'object',x:500,y:1100,w:24,h:24,depth3d:24,elevation3d:6,rotation:180,rotationX3d:25,visible:false,collision3d:false,sceneCamera3d:{...defaultSceneCamera(),mode:'fixed'}};
// Animator API parity in the exported game: a JavaScript script (isolated Worker) and a WarScript read the same
// Animator through the engine's single dispatcher and must agree (state path hash of a sub-machine state).
const animated={id:6,name:'Animator API',type:'object',x:900,y:500,w:24,h:24,depth3d:24,elevation3d:0,visible:false,collision3d:false,
 animatorGraph:{enabled:true,entry:'@groupe',parameters:[],machines:[{id:'groupe',name:'Groupe',entry:'repos'}],states:[{id:'repos',name:'Repos',clip:'idle',duration:1,loop:true,machineId:'groupe'}],transitions:[]},
 warScripts:[{scriptId:'export-animator-wls',name:'AnimatorApi.wls',source:'Update() {\n    Set("wsHash", Animator.StringToHash("Base Layer.Groupe.Repos"));\n    Set("wsPath", Animator.GetCurrentStateInfo(0).fullPathHash);\n}\n',values:{}}],
 webScripts:[{scriptId:'export-animator-js',name:'animator-api.js',language:'javascript',source:'export function Update(ctx){const A=ctx.Animator;ctx.Set("jsHas",A.HasState(0,A.StringToHash("Base Layer.Groupe.Repos"))?1:0);ctx.Set("jsPath",A.GetCurrentStateInfo(0).fullPathHash);}',values:{}}]};
const demo={entities:[floor,hero,performer,crate,camera,animated],camera:{x:0,y:0,zoom:1}};
const fetcher=async url=>{
 const filename=decodeURIComponent(url.pathname);
 try{const data=await readFile(filename);return {ok:true,json:async()=>JSON.parse(data),text:async()=>data.toString(),arrayBuffer:async()=>data.buffer.slice(data.byteOffset,data.byteOffset+data.length)};}catch{return {ok:false};}
};
const build=await exportGamePackage({entities:demo.entities,camera:demo.camera,mode:'3d',project},{fetcher});
const zip=await build.blob.arrayBuffer(),view=new DataView(zip);let offset=0;
while(view.getUint32(offset,true)===0x04034b50){
 const size=view.getUint32(offset+18,true),length=view.getUint16(offset+26,true),extra=view.getUint16(offset+28,true);
 const name=new TextDecoder().decode(new Uint8Array(zip,offset+30,length)),start=offset+30+length+extra;
 assert(!name.includes('..'));const file=path.join(output,name);await mkdir(path.dirname(file),{recursive:true});await writeFile(file,new Uint8Array(zip,start,size));offset=start+size;
}
const mime={'.js':'text/javascript','.mjs':'text/javascript','.html':'text/html','.json':'application/json','.css':'text/css','.svg':'image/svg+xml','.wasm':'application/wasm','.glb':'model/gltf-binary','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp'};
const server=createServer(async(req,res)=>{
 const pathname=decodeURIComponent(new URL(req.url,'http://local').pathname),source=pathname.startsWith('/editor/'),base=source?root:output;
 const file=path.resolve(base,'.'+(source?pathname.slice(7):pathname));
 if(!file.startsWith(base+'/')&&file!==base){res.writeHead(403).end();return;}
 const target=path.extname(file)?file:path.join(file,'index.html');
 try{const data=await readFile(target);res.writeHead(200,{'Content-Type':mime[path.extname(target)]||'application/octet-stream'});res.end(data);}catch{res.writeHead(404).end();}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const origin='http://127.0.0.1:'+server.address().port;
let browser;
try{
 browser=await playwright.chromium.launch({headless:true,...(process.env.WARLIKE_CHROMIUM?{executablePath:process.env.WARLIKE_CHROMIUM}:{}),args:['--no-sandbox','--disable-dev-shm-usage','--no-zygote','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--in-process-gpu']});
 const context=await browser.newContext({viewport:{width:1280,height:800}}),errors=[],failed=[],external=[];
 await context.route('**/*',route=>{const url=new URL(route.request().url());if(url.origin===origin||['blob:','data:'].includes(url.protocol))return route.continue();external.push(url.href);return route.abort();});
 const open=async(url=origin)=>{const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400)failed.push([r.status(),r.url()]);});await page.goto(url,{waitUntil:'domcontentloaded',timeout:60000});return page;};
 let page=await open();
 const snapshot=()=>page.evaluate(async()=>{
  const {state}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js')),{view3d}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/viewport-3d-shared.js'):import('/js/core/viewport-3d-shared.js')),{sequenceRuntime}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/logic-sequences.js'):import('/js/core/logic-sequences.js')),{rapierStatus}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/rapier-physics-3d.js'):import('/js/core/rapier-physics-3d.js'));
  const hero=state.entities.find(o=>o.tags?.includes('Player')),crate=state.entities.find(o=>o.name==='Caisse Rigidbody');
  return {playing:state.playing,hero:{x:hero.x,y:hero.y,assetId:hero.assetId},crate:{elevation:crate.elevation3d},jsFrames:sequenceRuntime.globals.jsFrames,animatorApi:['wsHash','wsPath','jsHas','jsPath'].map(k=>sequenceRuntime.globals[k]),scriptErrors:[...(hero.warScripts||[]),...(hero.webScripts||[])].map(s=>s.runtime?.error).filter(Boolean),glError:view3d.gl?.getError(),renderError:view3d.error,rapier:rapierStatus()};
 });
 await page.getByRole('button',{name:'Jouer',exact:true}).waitFor();
 await page.screenshot({path:path.join(output,'menu.png'),timeout:20000});
 await page.getByRole('button',{name:'Jouer',exact:true}).click();await page.locator('#scriptTrustAllow').click();
 await waitForBrowserCondition(page,async()=>{const {runtimeSession}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/runtime-session.js'):import('/js/core/runtime-session.js'));return runtimeSession.phase==='ready';});
 await page.waitForTimeout(300);const initial=await snapshot();assert(initial.playing);assert(initial.rapier.ready);assert.equal(initial.glError,0);
 await page.keyboard.down('w');await page.waitForTimeout(1400);await page.keyboard.up('w');
 const moved=await snapshot();assert(Math.hypot(moved.hero.x-initial.hero.x,moved.hero.y-initial.hero.y)>1);
 assert(moved.crate.elevation<3,'Rapier makes the Rigidbody crate fall');
 assert(moved.jsFrames>0);assert.deepEqual(moved.scriptErrors,[]);
 {const [wsHash,wsPath,jsHas,jsPath]=moved.animatorApi;assert.equal(jsHas,1,'JS HasState by path hash in the export');assert(wsHash>0);assert.equal(wsPath,wsHash,'WarScript reads the sub-machine path hash');assert.equal(jsPath,wsHash,'JavaScript (Worker) reads the same hash as WarScript');}
 await page.screenshot({path:path.join(output,'playing.png'),timeout:20000});
 await page.keyboard.press('Escape');await page.getByRole('button',{name:'Sauvegarder',exact:true}).click();
 const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('warlike.save.v1:export-verification:quick'))),savedHero=saved.entities.find(o=>o.tags?.includes('Player'));
 assert.equal(savedHero.model3dId,initial.hero.assetId);
 await page.getByRole('button',{name:'Reprendre la partie',exact:true}).click();await page.keyboard.down('s');await page.waitForTimeout(300);await page.keyboard.up('s');
 await page.close();page=await open();
 // Observe the exact restore boundary before physics and AI advance the player.
 // The previous 150 ms sleep made this a frame-rate-dependent assertion.
 await page.evaluate(()=>{
  document.addEventListener('warlike:save-restored',async()=>{
   const {state}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'));
   const hero=state.entities.find(o=>o.tags?.includes('Player'));
   window.__warlikeRestoredHero=hero?{x:hero.x,y:hero.y,assetId:hero.assetId}:null;
  },{once:true});
 });
 await page.getByRole('button',{name:'Continuer la sauvegarde',exact:true}).click();await page.locator('#scriptTrustAllow').click();
 await waitForBrowserCondition(page,()=>window.__warlikeRestoredHero!==undefined);
 const restored=await page.evaluate(()=>window.__warlikeRestoredHero);
 assert(restored,'Restored scene must contain a playable character');
 assert(Math.hypot(restored.x-savedHero.x,restored.y-savedHero.y)<.1,JSON.stringify({saved:{x:savedHero.x,y:savedHero.y},restored}));
 assert.equal(restored.assetId,initial.hero.assetId);
 // A restored scene re-prepares its isolated JS runtime and imported assets.
 // Use the same bounded 60 s startup budget as the other production browser tests,
 // while reporting runtime errors immediately and retaining the readiness assertion.
 const restoredStatus=async()=>{
  const {state}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'));
  const {runtimeSession}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/runtime-session.js'):import('/js/core/runtime-session.js'));
  return {playing:state.playing,phase:runtimeSession.phase,error:runtimeSession.error,busy:runtimeSession.busy,scriptErrors:state.entities.flatMap(o=>[...(o.warScripts||[]),...(o.webScripts||[])].map(s=>s.runtime?.error).filter(Boolean))};
 };
 const restoreDeadline=Date.now()+60000;
 let resume;
 do{
  resume=await page.evaluate(restoredStatus);
  assert(!resume.error&&resume.phase!=='error','Restored runtime error: '+JSON.stringify(resume));
  assert.deepEqual(resume.scriptErrors,[]);
  if(resume.playing&&resume.phase==='ready')break;
  await page.waitForTimeout(100);
 }while(Date.now()<restoreDeadline);
 assert(resume.playing&&resume.phase==='ready','Restored runtime failed to become ready: '+JSON.stringify({resume,errors,failed,external}));
 await page.keyboard.press('Escape');const loaded=await snapshot();
 assert.equal(loaded.hero.assetId,initial.hero.assetId);assert.equal(loaded.glError,0);
 await page.screenshot({path:path.join(output,'restored.png'),timeout:20000});
 assert.deepEqual(errors,[]);assert.deepEqual(failed,[]);assert.deepEqual(external,[]);
 // Verify IndexedDB conservation and project JSON on a fresh editor startup.
 await page.close();page=await open(origin+'/editor/');
 const persisted=await page.evaluate(async()=>{
  const {registerLocalModel}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/editor/js/assets/real-models-3d.js'):import('/editor/js/assets/real-models-3d.js')),{persistLocalModel}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/editor/js/core/local-asset-library.js'):import('/editor/js/core/local-asset-library.js'));
  const response=await fetch('/assets/imported/'+JSON.parse(await (await fetch('/game.json')).text()).importedModels[0].id+'.glb');
  const asset=registerLocalModel(new File([await response.arrayBuffer()],'durable.glb'));await persistLocalModel(asset);return asset.id;
 });
 await page.close();page=await open(origin+'/editor/');
 await waitForBrowserCondition(page,async id=>{const {importedModels3d}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/editor/js/assets/real-models-3d.js'):import('/editor/js/assets/real-models-3d.js'));return importedModels3d.has(id);},persisted);
 assert.deepEqual(errors,[]);
 console.log(JSON.stringify({result:'passed',files:build.files,bytes:build.blob.size,checks:['imported GLB','offline Rapier Rigidbody','WarScript keyboard movement','WarScript and JavaScript','save and reopen','IndexedDB restore'],initial,moved,loaded,output},null,2));
}finally{await browser?.close();await new Promise(resolve=>server.close(resolve));}
