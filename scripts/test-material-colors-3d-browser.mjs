// Acceptance: actual Inspector color controls, WebGL pixel changes, project and exported player state.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import {exportScene,serve,launch,play,until} from './ws-export-browser.mjs';

const root=path.resolve(import.meta.dirname,'..'),output=path.join(root,'.validation-tools/material-colors-3d');
await mkdir(output,{recursive:true});
const checks=[],errors=[],report={test:'material-colors-3d-browser',result:'FAIL',checks,errors};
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

const READ=`const {state}=await ${L('core/state.js')};return {playing:state.playing,objects:state.entities.filter(e=>['Material A','Material B'].includes(e.name)).map(e=>({name:e.name,colors:e.materialColors??null,model:e.model3dId}))}`;
const read=page=>inPage(page,READ);
const testModel='warlike-character-soldier';
const checkColors=(snapshot,colors)=>{assert.deepEqual(snapshot.objects.find(x=>x.name==='Material A')?.colors,colors);assert.equal(snapshot.objects.find(x=>x.name==='Material B')?.colors,null);assert.ok(snapshot.objects.every(x=>x.model===testModel));};
async function pixelCounts(page){
 const png=await page.locator('#canvas3d').screenshot();
 return page.evaluate(async data=>{const img=new Image();img.src='data:image/png;base64,'+data;await img.decode();const c=document.createElement('canvas');c.width=img.width;c.height=img.height;const ctx=c.getContext('2d');ctx.drawImage(img,0,0);const a=ctx.getImageData(0,0,c.width,c.height).data;let red=0,blue=0;for(let i=0;i<a.length;i+=4){if(a[i]>65&&a[i]>a[i+1]*1.6&&a[i]>a[i+2]*1.6)red++;if(a[i+2]>65&&a[i+2]>a[i]*1.6&&a[i+2]>a[i+1]*1.6)blue++;}return {red,blue};},png.toString('base64'));
}
async function changedPixels(page,before,channel){let last;for(let n=0;n<40;n++){last=await pixelCounts(page);if(last[channel]>before[channel]+20)return last;await page.waitForTimeout(150)}throw Error('Material pixels did not change: '+JSON.stringify({before,last,channel}));}
let browser,game,page;
try{
 browser=await launch();const context=await browser.newContext({viewport:{width:1440,height:960}});page=await context.newPage();page.setDefaultTimeout(60000);
 page.on('pageerror',e=>errors.push('editor: '+e.message));page.on('dialog',d=>d.accept());
 await page.goto('http://127.0.0.1:'+server.address().port,{waitUntil:'load'});await page.locator('body.reference-engine').waitFor();
 const defaults=await inPage(page,`const {createProject}=await ${L('core/project-hub.js')};createProject('Material acceptance','3d');const {state,notify}=await ${L('core/state.js')},{createCleanStarterScene3d}=await ${L('core/clean-starter-scene.js')},{prefab3d}=await ${L('assets/catalog-3d.js')},{getModelGeometry}=await ${L('assets/real-models-3d.js')},{modelMaterials}=await ${L('core/model-material-colors.js')};state.entities=createCleanStarterScene3d();state.nextId=10;const a=prefab3d(arg,state.nextId++,0,0),b=prefab3d(arg,state.nextId++,160,0);Object.assign(a,{name:'Material A',animationAuto:false,animationPreview:false});Object.assign(b,{name:'Material B',animationAuto:false,animationPreview:false});state.entities.push(a,b);state.selected=[a.id];notify();return modelMaterials(await getModelGeometry(a.model3dId));`,testModel);
 assert.ok(defaults.some(x=>x.name==='Uniform')&&defaults.some(x=>x.name==='Skin'));
 if(await page.locator('#hubOverlay').isVisible())await page.locator('#hubClose').click();
 const materialSection=page.locator('details[data-component-title="Mesh Renderer · Matériau"]');
 const uniform=materialSection.locator('[data-material-name="Uniform"]'),skin=materialSection.locator('[data-material-name="Skin"]');
 // Components start collapsed and can be rebuilt after a change/notify. Open through the real Inspector UI.
 const openMaterials=async()=>{await materialSection.waitFor();if(!await materialSection.evaluate(el=>el.open))await materialSection.locator('summary').click();await uniform.waitFor({state:'visible'});await skin.waitFor({state:'visible'});};
 await openMaterials();await page.waitForTimeout(800);
 const skinBefore=await skin.inputValue();const baseline=await pixelCounts(page);
 await openMaterials();await uniform.fill('#ff0000');
 const red=await changedPixels(page,baseline,'red');checkColors(await read(page),{Uniform:'#ff0000'});await openMaterials();assert.equal(await skin.inputValue(),skinBefore);
 await page.screenshot({path:path.join(output,'red.png')});
 await openMaterials();await uniform.fill('#0000ff');const blue=await changedPixels(page,red,'blue');checkColors(await read(page),{Uniform:'#0000ff'});await openMaterials();assert.equal(await skin.inputValue(),skinBefore);assert.ok(blue.red<red.red,'the first override is replaced');
 checks.push({inspector:'two overrides change real WebGL pixels, other instance and skin unchanged',baseline,red,blue});
 await openMaterials();await materialSection.locator('[data-material-clear="Uniform"]').click();checkColors(await read(page),null);
 await openMaterials();await uniform.fill('#ff0000');
 const geometry=await inPage(page,`const {getModelGeometry}=await ${L('assets/real-models-3d.js')},{modelMaterials}=await ${L('core/model-material-colors.js')};return modelMaterials(await getModelGeometry(arg));`,testModel);assert.deepEqual(geometry,defaults,'shared geometry remains unchanged');
 const saved=await inPage(page,`return (await ${L('core/project-hub.js')}).saveProject()`);assert.equal(saved,true);
 await page.locator('#play').click();await until(page,new Function(`return ${L('core/state.js')}.then(m=>m.state.playing)`));checkColors(await read(page),{Uniform:'#ff0000'});
 await page.locator('#play').click();await until(page,new Function(`return ${L('core/state.js')}.then(m=>!m.state.playing)`));checkColors(await read(page),{Uniform:'#ff0000'});
 await page.reload({waitUntil:'load'});await page.locator('body.reference-engine').waitFor();await inPage(page,`const {listProjects,openProject}=await ${L('core/project-hub.js')};openProject(listProjects().find(p=>p.name==='Material acceptance').id);`);if(await page.locator('#hubOverlay').isVisible())await page.locator('#hubClose').click();checkColors(await read(page),{Uniform:'#ff0000'});
 checks.push('Play/Stop and saved project preserve instance overrides');
 const entities=await inPage(page,`return JSON.parse(JSON.stringify((await ${L('core/state.js')}).state.entities))`);
 const folder=await exportScene({entities,mode:'3d',id:'material-colors-3d',title:'Material acceptance'});game=await serve(folder);const gameErrors=[],gamePage=await play(context,game.origin,{errors:gameErrors});
 const exported=await until(gamePage,new Function(`return (async()=>{${READ}})().then(s=>s.objects.length===2?s:null)`));checkColors(exported,{Uniform:'#ff0000'});
 await gamePage.locator('#canvas3d').waitFor();await gamePage.screenshot({path:path.join(output,'exported-game.png')});
 assert.deepEqual(gameErrors,[]);assert.deepEqual(errors,[]);checks.push('standalone Web player retains the override and the untouched instance');report.result='PASS';
}catch(error){report.failure=String(error.stack||error);if(page)await page.screenshot({path:path.join(output,'failure.png'),timeout:5000}).catch(()=>{});throw error}finally{await writeFile(path.join(output,'report.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report));await browser?.close();game?.server.close();server.closeAllConnections();server.close();}
