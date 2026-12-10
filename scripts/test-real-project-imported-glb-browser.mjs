// Priority 4 — a real project with the user's OWN animated GLB, in a real browser (Chromium):
//  1. Import: the file goes through the editor's « Importer modèle 3D GLB » field (Quaternius Universal Animation
//     Library character, 43 clips, 7.6 MB) and is kept in the browser (IndexedDB).
//  2. The character gets the Animator generated from its clips (Idle_Loop, Walk_Loop, Jog, Jump_Start, Jump_Loop,
//     Sword_Attack, Death01), a Rigidbody + capsule, and a WarNode sequence that sets « speed » after 1 s.
//  3. Editor Play: falls (« fall »), lands (« motion »), WarNode drives the Walk_Loop / Jog blend, the mesh animates.
//  4. Stop; save; reload the page: the imported GLB comes back from IndexedDB; reopen; Play again.
//  5. Export with the editor's own button (download of the .zip): the exported game ships the GLB and plays it.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,writeFile,mkdir,mkdtemp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {serve,launch,play,until} from './ws-export-browser.mjs';
import {animationCertificate} from './imported-animation-certificate.mjs';

const root=path.resolve(import.meta.dirname,'..'),output=path.join(root,'.validation-tools/real-project-imported-glb');
await mkdir(output,{recursive:true});
const GLB=path.join(root,'assets/free/quaternius/universal-animation-library/ual1-standard.glb');
const checks=[],errors=[],report={test:'real-project-imported-glb-browser',result:'FAIL',checks,errors};
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.wasm':'application/wasm','.svg':'image/svg+xml','.glb':'model/gltf-binary','.jpg':'image/jpeg','.webp':'image/webp'};
const server=createServer(async(req,res)=>{
 const pathname=decodeURIComponent(new URL(req.url,'http://local').pathname),file=path.resolve(root,'.'+pathname);
 if(file!==root&&!file.startsWith(root+path.sep)){res.writeHead(403).end();return}
 const target=path.extname(file)?file:path.join(file,'index.html');
 let fileBody;try{fileBody=await readFile(target)}catch(error){console.error('[test server] 404 '+pathname+' ('+(error?.code||error)+')');res.writeHead(404).end();return}res.writeHead(200,{'Content-Type':mime[path.extname(target)]||'application/octet-stream'});res.end(fileBody)
});
await new Promise(done=>server.listen(0,'127.0.0.1',done));
const L=module=>`(globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/${module}'):import('/js/${module}'))`;
const inPage=(page,body,arg=null)=>page.evaluate(new Function('arg',`return (async()=>{${body}})()`),arg);
const READ=`const {state}=await ${L('core/state.js')};const h=state.entities.find(e=>e.name==='Mon personnage'),f=h?._animatorFrame;
 return {playing:state.playing,hero:+(+h.elevation3d).toFixed(3),grounded:h.grounded3d===true,state:f?.stateId||null,
  samples:(f?.samples||[]).map(s=>[s.clip,+(+s.weight).toFixed(2)]),speed:f?.parameters?.speed??null,time:+(+(f?.time||0)).toFixed(3)}`;
async function followGame(page,where){
 const seen=[];let last;const deadline=Date.now()+180000;
 while(Date.now()<deadline){
  last=await inPage(page,READ);if(last.state&&seen.at(-1)!==last.state)seen.push(last.state);
  if(last.grounded&&last.state==='motion'&&last.speed===4&&last.samples.some(([clip])=>clip==='Walk_Loop'))break;
  await page.waitForTimeout(250);
 }
 assert.ok(seen.includes('fall')&&!seen.includes('jump'),where+': falls then lands, no « jump »: '+JSON.stringify(seen));
 assert.ok(last.grounded&&last.state==='motion'&&last.hero<.5,where+': landed on the ground in « motion »: '+JSON.stringify(last));
 assert.deepEqual(last.samples.map(([clip])=>clip).sort(),['Jog_Fwd_Loop','Walk_Loop'],where+': WarNode speed 4 blends the imported clips Walk_Loop and Jog_Fwd_Loop: '+JSON.stringify(last.samples));
 const shot=()=>page.locator('#canvas3d').screenshot();
 const a=await inPage(page,READ),imageA=await shot();await page.waitForTimeout(700);const b=await inPage(page,READ),imageB=await shot();
 assert.ok(a.time!==b.time&&!imageA.equals(imageB),where+': the imported skinned mesh animates on screen');
 return {seen,last};
}
// Stored zip (the export does not compress): unpack it into a folder.
async function unzip(bytes,folder){
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);let at=0,count=0;
 while(view.getUint32(at,true)===0x04034b50){
  const size=view.getUint32(at+18,true),length=view.getUint16(at+26,true),extra=view.getUint16(at+28,true),name=new TextDecoder().decode(bytes.subarray(at+30,at+30+length)),start=at+30+length+extra;
  assert.ok(!name.includes('..'));const target=path.join(folder,name);await mkdir(path.dirname(target),{recursive:true});
  if(!name.endsWith('/'))await writeFile(target,bytes.subarray(start,start+size));at=start+size;count++;
 }
 return count;
}

let browser,game;
try{
 browser=await launch();
 const context=await browser.newContext({viewport:{width:1440,height:900},acceptDownloads:true}),page=await context.newPage();page.setDefaultTimeout(90000);
 page.on('pageerror',e=>errors.push('editor: '+e.message));page.on('dialog',d=>d.type()==='prompt'?d.accept('Characters'):d.accept());
 page.on('console',m=>{if(m.type()==='error')errors.push('editor console: '+m.text().slice(0,300))});
 // A console 404 does not name its resource: record the URL of every failed response.
 page.on('response',r=>{if(r.status()>=400)errors.push('editor HTTP '+r.status()+': '+r.url().slice(0,300))});
 await page.goto('http://127.0.0.1:'+server.address().port,{waitUntil:'load'});await page.locator('body.reference-engine').waitFor();
 await inPage(page,`const {createProject}=await ${L('core/project-hub.js')};createProject('Mon GLB importé','3d');const {state,notify}=await ${L('core/state.js')},{createCleanStarterScene3d}=await ${L('core/clean-starter-scene.js')};state.entities=createCleanStarterScene3d();state.nextId=10;notify()`);
 await page.locator('#hubClose').click();await page.locator('#hubOverlay').waitFor({state:'hidden'});
 // ---- 1. Import through the editor's field ---------------------------------------------------------------------------
 await page.locator('input[aria-label="Importer modèle 3D GLB"]').setInputFiles(GLB);
 const imported=await (async()=>{for(let i=0;i<120;i++){const r=await inPage(page,`const {importedModels3d}=await ${L('assets/real-models-3d.js')};return [...importedModels3d.values()].map(m=>({id:m.id,name:m.name,category:m.category}))`);if(r.length)return r[0];await page.waitForTimeout(250)}return null})();
 assert.ok(imported&&imported.name==='ual1-standard'&&imported.category==='Characters','imported through the field: '+JSON.stringify(imported));
 const stored=await (async()=>{for(let i=0;i<60;i++){const ids=await page.evaluate(()=>new Promise(resolve=>{const r=indexedDB.open('warlike-local-assets-v1');r.onsuccess=()=>{try{const q=r.result.transaction('glb').objectStore('glb').getAllKeys();q.onsuccess=()=>resolve(q.result)}catch{resolve([])}};r.onerror=()=>resolve([])}));if(ids.includes(imported.id))return true;await page.waitForTimeout(250)}return false})();
 assert.ok(stored,'the GLB is kept in IndexedDB');
 // ---- 2. The character, its Animator, physics and WarNode ------------------------------------------------------------
 const built=await inPage(page,`const {state,notify}=await ${L('core/state.js')},{saveProject}=await ${L('core/project-hub.js')},{getModelGeometry}=await ${L('assets/real-models-3d.js')},
   {createCharacterAnimatorGraph}=await ${L('core/animator-model-template.js')},{defaultRigidbody3d}=await ${L('core/physics-3d.js')},{defaultCollider3d}=await ${L('core/collider-3d.js')};
  const hero={id:state.nextId++,name:'Mon personnage',type:'mesh3d',shape:'glb',meshShape:'glb',model3dId:arg,assetId:arg,x:-64,y:-64,elevation3d:2,w:128,h:192,depth3d:128,color:'#ffffff',visible:true,
   collision3d:true,rigidbody3d:defaultRigidbody3d(),collider3d:{...defaultCollider3d(),shape:'capsule'}};
  const geometry=await getModelGeometry(arg),{graph,mapping,warnings}=createCharacterAnimatorGraph(geometry.rig.animations);hero.animatorGraph=graph;
  hero.sequences=[{enabled:true,event:'start',instructions:[{type:'wait',value:1},{type:'setAnimatorParameter',key:'speed',value:'4',valueType:'number'}]}];
  state.entities.push(hero);notify();if(!saveProject())throw Error('save');
  return {clips:geometry.rig.animations.length,mapping:Object.fromEntries(Object.entries(mapping).map(([k,v])=>[k,v.name])),warnings}`,imported.id);
 assert.deepEqual(built.mapping,{idle:'Idle_Loop',walk:'Walk_Loop',run:'Jog_Fwd_Loop',jump:'Jump_Start',fall:'Jump_Loop',attack:'Sword_Attack',death:'Death01'});
 checks.push(`import: « ${imported.name} » (${built.clips} clips) through the editor's GLB field, kept in IndexedDB; Animator generated: ${Object.entries(built.mapping).map(([k,v])=>k+' '+v).join(', ')}`);
 const certificate=await page.evaluate(animationCertificate,imported.id);
 assert.equal(certificate.clips.length,43);
 report.animationCertificate=certificate;
 checks.push('All 43 imported clips: finite joint matrices and skinned vertices at start, 37% and end; bind pose preserved; Walk_Loop deforms the actual mesh; source data unchanged');
 const scene=()=>inPage(page,`const {state}=await ${L('core/state.js')};return JSON.parse(JSON.stringify(state.entities))`);
 const before=await scene();
 // ---- 3. Editor Play -----------------------------------------------------------------------------------------------
 await page.locator('#play').click();await until(page,new Function(`return ${L('core/state.js')}.then(m=>m.state.playing)`));
 const editor=await followGame(page,'editor');
 checks.push(`editor Play: Animator ${editor.seen.join(' → ')}; rests at ${editor.last.hero} m; WarNode speed 4 → ${editor.last.samples.map(s=>s.join(' ')).join(', ')}; the imported skinned mesh animates`);
 await page.screenshot({path:path.join(output,'editor-play.png')});
 await page.locator('#play').click();await until(page,new Function(`return ${L('core/state.js')}.then(m=>!m.state.playing)`));
 assert.deepEqual(await scene(),before,'Stop gives the scene back exactly');
 assert.deepEqual(await page.evaluate(animationCertificate,imported.id),certificate,'Play/Stop preserves every imported clip and deterministic pose');
 // ---- 4. Save, reload: the GLB comes back from IndexedDB -------------------------------------------------------------
 assert.equal(await inPage(page,`return (await ${L('core/project-hub.js')}).saveProject()`),true);
 await page.reload({waitUntil:'load'});await page.locator('body.reference-engine').waitFor();
 await page.getByRole('button',{name:'Mon GLB importé',exact:true}).click();await page.locator('#hubOverlay').waitFor({state:'hidden'});
 assert.deepEqual(await scene(),before,'reopened: identical project');
 const back=await inPage(page,`const {importedModels3d,getModelGeometry}=await ${L('assets/real-models-3d.js')};const m=importedModels3d.get(arg);if(!m)return null;const g=await getModelGeometry(arg);return {name:m.name,clips:g.rig.animations.length,triangles:g.triangleCount}`,imported.id);
 assert.ok(back&&back.clips===built.clips&&back.triangles>100,'after a reload the imported GLB is restored from IndexedDB: '+JSON.stringify(back));
 assert.deepEqual(await page.evaluate(animationCertificate,imported.id),certificate,'IndexedDB reload preserves every imported clip and deterministic pose');
 await page.locator('#play').click();await until(page,new Function(`return ${L('core/state.js')}.then(m=>m.state.playing)`));
 const reopened=await followGame(page,'after reload');
 await page.locator('#play').click();await until(page,new Function(`return ${L('core/state.js')}.then(m=>!m.state.playing)`));
 checks.push(`reload: the GLB came back from IndexedDB (${back.clips} clips, ${back.triangles} triangles); reopened project identical; Play again: ${reopened.seen.join(' → ')}, ${reopened.last.samples.map(s=>s.join(' ')).join(', ')}`);
 // ---- 5. Export with the editor's button ------------------------------------------------------------------------------
 await page.locator('#exportGame').evaluate(b=>b.click());
 const exportButton=page.getByRole('button',{name:'↓ Exporter le jeu Web (.zip)'});await exportButton.waitFor();
 const [download]=await Promise.all([page.waitForEvent('download',{timeout:300000}),exportButton.click()]);
 const zip=new Uint8Array(await readFile(await download.path()));
 const folder=await mkdtemp(path.join(tmpdir(),'imported-glb-'));const files=await unzip(zip,folder);
 const glbs=(await import('node:fs')).readdirSync(folder,{recursive:true}).filter(f=>String(f).endsWith('.glb'));
 assert.ok(glbs.length>=1,'the exported game ships the imported GLB: '+JSON.stringify(glbs));
 checks.push(`export: « ${download.suggestedFilename()} » downloaded from the editor (${(zip.length/1048576).toFixed(1)} MB, ${files} files), the imported GLB inside (${glbs.join(', ')})`);
 game=await serve(folder);
 const gameErrors=[],gamePage=await play(context,game.origin,{errors:gameErrors});
 const exported=await followGame(gamePage,'exported game');
 assert.deepEqual(await gamePage.evaluate(animationCertificate,imported.id),certificate,'Offline exported player preserves all 43 clips and 129 sampled mesh poses');
 checks.push('Exact SHA-256 parity of all imported channels, bind geometry and 129 sampled poses across Editor, Play/Stop, IndexedDB reload and the extracted offline Web export');
 assert.deepEqual(gameErrors,[]);
 checks.push(`exported game: ${exported.seen.join(' → ')}; rests at ${exported.last.hero} m; ${exported.last.samples.map(s=>s.join(' ')).join(', ')}; the imported mesh animates`);
 await gamePage.screenshot({path:path.join(output,'exported-game.png')});
 assert.deepEqual(errors,[]);
 report.result='PASS';
}catch(error){report.failure=String(error.stack||error);throw error}
finally{
 await writeFile(path.join(output,'report.json'),JSON.stringify(report,null,2));
 console.log(JSON.stringify(report,null,1));
 await browser?.close();game?.server.close();server.closeAllConnections();server.close();
}
