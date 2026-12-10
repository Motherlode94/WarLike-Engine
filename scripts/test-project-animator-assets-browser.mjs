import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright';

const root=path.resolve(import.meta.dirname,'..'),out=path.join(root,'.validation-tools/project-animator-assets');
await mkdir(out,{recursive:true});
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.glb':'model/gltf-binary','.wasm':'application/wasm','.svg':'image/svg+xml'};
const server=createServer(async(req,res)=>{
 const pathname=decodeURIComponent(new URL(req.url,'http://local').pathname);
 const file=path.resolve(root,'.'+pathname);
 if(file!==root&&!file.startsWith(root+path.sep)){res.writeHead(403).end();return}
 const target=path.extname(file)?file:path.join(file,'index.html');
 let fileBody;try{fileBody=await readFile(target)}catch{res.writeHead(404).end();return}
 res.writeHead(200,{'Content-Type':mime[path.extname(target)]||'application/octet-stream'});res.end(fileBody)
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
let browser;const report={status:'FAIL',checks:[],errors:[]};
try{
 browser=await chromium.launch({headless:true,...(process.env.WARLIKE_CHROMIUM?{executablePath:process.env.WARLIKE_CHROMIUM}:{}),args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--in-process-gpu']});
 const context=await browser.newContext({viewport:{width:1440,height:960}});
 const page=await context.newPage();
 page.on('pageerror',error=>report.errors.push(error.message));
 page.on('dialog',dialog=>dialog.accept());
 await page.goto('http://127.0.0.1:'+server.address().port,{waitUntil:'load'});
 await page.locator('body.reference-engine').waitFor();
 const projectId=await page.evaluate(async()=>{
  const [{createProject},{state,notify},{defaultAnimatorGraph}]=await Promise.all([
   (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/project-hub.js'):import('/js/core/project-hub.js')),(globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js')),(globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/animator-graph.js'):import('/js/core/animator-graph.js'))
  ]);
  const id=createProject('Native Animator Project Assets','3d');
  const actor=index=>({
   id:3+index,name:'Native Actor '+index,type:'mesh3d',playable3d:index===1,x:120*index,y:0,elevation3d:0,
   w:60,h:120,depth3d:60,visible:true,rotation:0,shape:'box',
   animatorGraph:defaultAnimatorGraph(),
   animationRig:{enabled:true,clips:[],activeClip:'',playOnStart:false,
     avatar:{schema:'warlike.avatar.v1',enabled:false,bones:{},id:'avatar-native-'+index}}
  });
  state.entities.push(actor(1),actor(2));state.nextId=6;state.selected=[4];notify();
  return id;
 });
 await page.locator('#hubClose').click();
 await page.locator('#hubOverlay').waitFor({state:'hidden'});
 await page.locator('#projectTab').click();
 // The Project panel may be collapsed by a persisted workspace layout.
 await page.locator('#projectContent').evaluate(el=>{if(el.hidden)throw Error('Project Browser is hidden after opening the tab')});
 const projectMenu=page.locator('#warlikeProjectCreateTrigger');
 if(!await projectMenu.isVisible()){
  const layout=await page.evaluate(()=>{
   const describe=sel=>{const e=document.querySelector(sel);if(!e)return null;const r=e.getBoundingClientRect(),css=getComputedStyle(e);return {hidden:e.hidden,display:css.display,visibility:css.visibility,overflow:css.overflow,rect:{x:r.x,y:r.y,width:r.width,height:r.height},scrollHeight:e.scrollHeight,clientHeight:e.clientHeight}};
   return Object.fromEntries(['#projectPanel','#projectContent','.asset-content','.asset-toolbar','.warlike-project-create','.warlike-project-create > summary'].map(sel=>[sel,describe(sel)]));
  });
  await page.screenshot({path:path.join(out,'project-menu-not-visible.png')});
  throw Error('Project/Assets native Create menu not visible: '+JSON.stringify(layout));
 }
 await projectMenu.click();
 const action=page.locator('.warlike-project-create-options button').filter({hasText:/^Animator Controller$/});
 if(!await action.isVisible()){
  const visibility=await page.evaluate(()=>{
   const menu=document.querySelector('.warlike-project-create'),panel=document.querySelector('.warlike-project-create-options'),button=panel?.querySelector('button'),rect=panel?.getBoundingClientRect();
   return {open:menu?.getAttribute('aria-expanded'),hidden:panel?.hidden,parent:panel?.parentElement?.tagName,display:panel&&getComputedStyle(panel).display,visibility:panel&&getComputedStyle(panel).visibility,rect:rect&&{x:rect.x,y:rect.y,width:rect.width,height:rect.height},button:button&&getComputedStyle(button).display};
  });
  throw Error('Create Animator option is invisible: '+JSON.stringify(visibility));
 }
 await action.click();
 const nativeAsset=page.locator('.warlike-project-animator-drag').first();
 await nativeAsset.waitFor({state:'visible'});
 const before=await page.evaluate(async()=>{
  const [{gameProject},{state}]=await Promise.all([(globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/game-project.js'):import('/js/core/game-project.js')),(globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'))]);
  return {asset:structuredClone(gameProject.animatorControllers[0]),a:structuredClone(state.entities.find(e=>e.id===4)),
   b:structuredClone(state.entities.find(e=>e.id===5))};
 });
 assert(before.asset?.id,'Create menu must create a real project-owned Controller');
 assert.equal(before.a.animatorControllerId,before.asset.id);
 assert.equal(before.b.animatorControllerId,undefined);
 assert.equal(await page.locator('.warlike-project-document').filter({hasText:'Animator Controller'}).count(),0,
   'Do not create an editor-only placeholder document');
 report.checks.push('Project/Assets creates a real Controller, not a localStorage placeholder');

 await nativeAsset.dragTo(page.locator('.unity-hierarchy-row[data-object-id="5"]'));
 const attached=await page.evaluate(async()=>{
  const [{gameProject},{state}]=await Promise.all([(globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/game-project.js'):import('/js/core/game-project.js')),(globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'))]);
  const obj=state.entities.find(e=>e.id===5);
  return {id:obj.animatorControllerId,revision:obj.animatorControllerRevision,
   graph:structuredClone(obj.animatorGraph),avatar:obj.animationRig.avatar.id,assets:gameProject.animatorControllers.length};
 });
 assert.equal(attached.id,before.asset.id);
 assert.deepEqual(attached.graph,before.asset.graph);
 assert.equal(attached.avatar,'avatar-native-2');
 assert.equal(attached.assets,1);
 report.checks.push('Real drag and drop onto Hierarchy retains the target Avatar');
 await page.screenshot({path:path.join(out,'project-animator-drag.png')});

 const saved=await page.evaluate(async()=>{
  const {saveProject}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/project-hub.js'):import('/js/core/project-hub.js'));
  return saveProject();
 });
 assert(saved,'Project must save');
 await page.reload({waitUntil:'load'});
 const reopened=await page.evaluate(async id=>{
  const [{openProject},{state},{gameProject},{prepareGameDefinition}]=await Promise.all([
   (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/project-hub.js'):import('/js/core/project-hub.js')),(globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js')),
   (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/game-project.js'):import('/js/core/game-project.js')),(globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/game-build.js'):import('/js/core/game-build.js'))
  ]);
  if(!openProject(id))throw Error('Cannot reopen project');
  const build=prepareGameDefinition({entities:state.entities,camera:state.camera,mode:'3d',project:gameProject});
  const obj=state.entities.find(e=>e.id===5);
  return {asset:structuredClone(gameProject.animatorControllers[0]),
   target:structuredClone(obj.animatorGraph),avatar:obj.animationRig.avatar.id,
   exportAsset:build.project.animatorControllers[0]};
 },projectId);
 assert.deepEqual(reopened.asset,before.asset);
 assert.deepEqual(reopened.target,before.asset.graph);
 assert.deepEqual(reopened.exportAsset,before.asset);
 assert.equal(reopened.avatar,'avatar-native-2');
 assert.deepEqual(report.errors,[]);
 report.checks.push('Save/reopen and Web export preserve the shared asset and GameObject graph');
 const sceneDrop2d=await page.evaluate(async()=>{
  const [{createProject},{state,notify},{gameProject},{defaultAnimatorGraph},{animatorControllerDragType}]=await Promise.all([
    (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/project-hub.js'):import('/js/core/project-hub.js')),(globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js')),
    (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/game-project.js'):import('/js/core/game-project.js')),(globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/animator-graph.js'):import('/js/core/animator-graph.js')),
    (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/ui/project-animator-assets.js'):import('/js/ui/project-animator-assets.js'))
  ]);
  createProject('Animator Scene 2D Drop','2d');
  const source={id:20,name:'Source 2D',type:'object',x:60,y:60,w:70,h:80,animatorGraph:defaultAnimatorGraph()};
  const target={id:21,name:'Target 2D',type:'object',x:230,y:60,w:80,h:90,animatorGraph:defaultAnimatorGraph()};
  state.entities.push(source,target);state.selected=[20];notify();
  const {createAnimatorControllerAsset}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/animator-controller-assets.js'):import('/js/core/animator-controller-assets.js'));
  const asset=createAnimatorControllerAsset(gameProject,source);
  const canvas=document.querySelector('#canvas'),camera=structuredClone(state.camera),uiZoom=document.body.style.zoom;
  const cases=[];
  try{
   for(const scale of [.75,1.25])for(const zoom of [.65,1,1.4]){
    document.body.style.zoom=String(scale);
    const r=canvas.getBoundingClientRect(),width=canvas.clientWidth,height=canvas.clientHeight;
    if(!r.width||!r.height||!width||!height)throw Error('Scene View 2D is not laid out');
    // Pan the fixture into view; its world coordinates differ from client pixels.
    // This also covers the translated default Camera 2D and editor CSS scaling.
    const center={x:target.x+target.w/2,y:target.y+target.h/2};
    Object.assign(state.camera,{x:width/2-center.x*zoom,y:height/2-center.y*zoom,zoom});
    const client={x:r.left+(center.x*zoom+state.camera.x)*r.width/width,
      y:r.top+(center.y*zoom+state.camera.y)*r.height/height};
    const drag=(clientX,clientY)=>{
     const dt=new DataTransfer();dt.setData(animatorControllerDragType,asset.id);
     const options={bubbles:true,cancelable:true,dataTransfer:dt,clientX,clientY};
     canvas.dispatchEvent(new DragEvent('dragover',options));
     canvas.dispatchEvent(new DragEvent('drop',options));
    };
    delete target.animatorControllerId;delete target.animatorControllerRevision;
    target.animatorGraph=defaultAnimatorGraph();state.selected=[source.id];
    drag(r.left+r.width*.95,r.top+r.height*.95);
    const noChange=target.animatorControllerId===undefined&&state.selected.at(-1)===source.id;
    drag(client.x,client.y);
    cases.push({scale,zoom,camera:structuredClone(state.camera),noChange,
      assigned:target.animatorControllerId===asset.id,selected:state.selected.at(-1),
      sourceGraph:structuredClone(source.animatorGraph),targetGraph:structuredClone(target.animatorGraph)});
   }
  }finally{Object.assign(state.camera,camera);document.body.style.zoom=uiZoom;notify()}
  return cases;
 });
 for(const result of sceneDrop2d){
  const detail='CSS zoom '+result.scale+', scene zoom '+result.zoom;
  assert(result.noChange,'Dropping in empty 2D space must not affect selected GameObject: '+detail);
  assert(result.assigned,'Dropping on 2D target must attach the Controller: '+detail);
  assert.equal(result.selected,21,detail);
  assert.deepEqual(result.sourceGraph,result.targetGraph,detail);
 }
 report.checks.push('Scene View 2D drop resolves translated camera coordinates at six CSS/scene zoom combinations; empty space is ignored');
 // Real Hub persistence: legacy objects and incompatible library records must
 // survive repeated saves, reloads, workspace switches and export preparation.
 for(const mode of ['2d','3d']){
  const authored=await page.evaluate(async mode=>{
   const [{createProject,saveProject},{state,notify},{gameProject},{defaultAnimatorGraph}]=await Promise.all([
    (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/project-hub.js'):import('/js/core/project-hub.js')),(globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js')),(globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/game-project.js'):import('/js/core/game-project.js')),(globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/animator-graph.js'):import('/js/core/animator-graph.js'))
   ]);
   const id=createProject('Controller preservation '+mode,mode);
   state.entities.push({id:80,name:'Legacy object',type:'player',playable3d:mode==='3d',x:0,y:0,w:64,h:64,
    unknownComponent:{settings:[1,2,3]},animatorGraph:defaultAnimatorGraph(),animatorControllerId:'broken'});
   const valid={id:'valid',name:'Preserved Controller',revision:1,graph:defaultAnimatorGraph(),future:{version:2,data:['keep']}};
   gameProject.animatorControllers=[valid,{id:'broken',name:'Broken',revision:1,graph:{states:[],transitions:[]}},null,
    ...Array.from({length:62},(_,i)=>({...structuredClone(valid),id:'controller'+i}))];
   notify();if(!saveProject())throw Error('Could not save preservation fixture');
   return {id,entities:structuredClone(state.entities),library:structuredClone(gameProject.animatorControllers)};
  },mode);
  for(let repeat=0;repeat<2;repeat++){
   await page.reload({waitUntil:'load'});
   await page.getByRole('button',{name:'Controller preservation '+mode,exact:true}).click();
   await page.locator('#hubOverlay').waitFor({state:'hidden'});
   const actual=await page.evaluate(async({id,mode})=>{
    const [{hub,saveProject},{state,notify},{gameProject},{prepareGameDefinition},{switchWorkspace}]=await Promise.all([
     (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/project-hub.js'):import('/js/core/project-hub.js')),(globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js')),(globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/game-project.js'):import('/js/core/game-project.js')),
     (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/game-build.js'):import('/js/core/game-build.js')),(globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/workspaces.js'):import('/js/core/workspaces.js'))
    ]);
    if(hub.projectId!==id)throw Error('Could not reopen preservation fixture through the Hub');
    switchWorkspace(mode==='2d'?'3d':'2d');switchWorkspace(mode);notify();
    const build=prepareGameDefinition({entities:state.entities,camera:state.camera,mode,project:gameProject});
    if(!saveProject())throw Error('Could not resave preservation fixture');
    return {entities:structuredClone(state.entities),library:structuredClone(gameProject.animatorControllers),exportLibrary:build.project.animatorControllers};
   },{id:authored.id,mode});
   assert.deepEqual(actual.entities,authored.entities);
   assert.deepEqual(actual.library,authored.library);
   assert.deepEqual(actual.exportLibrary,authored.library);
   await page.locator('#projectTab').click();
   const warning=page.locator('.warlike-project-animator-diagnostics');
   await warning.waitFor({state:'visible'});
   const popup=page.waitForEvent('dialog');await warning.click();
   const message=(await popup).message();
   assert.match(message,/65 ressources conservées/);
   assert.match(message,/lecture seule/);
   assert.equal(await page.locator('.warlike-project-animator-drag').count(),63);
  }
  report.checks.push(mode+': legacy entities, metadata and 65 library records preserved over two Hub reloads, workspace switches and Web export preparation');
 }
 assert.deepEqual(report.errors,[]);
 report.status='PASS';
}catch(error){report.errors.push(error.message);throw error}
finally{
 await writeFile(path.join(out,'report.json'),JSON.stringify(report,null,2));
 await browser?.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));
}
