// ED.UI.03: exercise the real multi-object Inspector, authoring, history and storage.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createServer} from 'node:http';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright';
const root=path.resolve(import.meta.dirname,'..'),output=path.join(root,'docs/validation/ed-ui03');
const baseline=process.env.ED_UI03_BASELINE_REF||'5f6905031346107f38d753c64707d2e3f8a2cca8';
const beforeFile=execFileSync('git',['show',baseline+':js/ui/inspector-window.js'],{cwd:root});
const report={baseline,status:'FAIL',checks:[],errors:[],beforeAfter:[],measurements:[],environment:{browser:null,viewport:{width:1440,height:900},renderer:'headless Linux, SwiftShader, no CPU throttling'}};
const check=(name,value)=>{assert.ok(value,name);report.checks.push(name);console.log('PASS '+name)};
const frames=page=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
const median=values=>values.slice().sort((a,b)=>a-b)[Math.floor(values.length/2)];
const near=(a,b)=>Math.abs(a-b)<1e-6;
await mkdir(output,{recursive:true});let browser;const servers=[];
async function serve(before){const server=createServer(async(req,res)=>{const rel=decodeURIComponent(new URL(req.url,'http://local').pathname).replace(/^\//,'')||'index.html',file=path.resolve(root,rel);if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return}
 const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.wasm':'application/wasm','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2'};
 try{const data=before&&rel==='js/ui/inspector-window.js'?beforeFile:await readFile(file);res.writeHead(200,{'content-type':mime[path.extname(file)]||'application/octet-stream'}).end(data)}catch{res.writeHead(404).end()}});await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));servers.push(server);return 'http://127.0.0.1:'+server.address().port}
async function open(origin,mode){const context=await browser.newContext({viewport:report.environment.viewport}),page=await context.newPage();page.setDefaultTimeout(30000);
 page.on('pageerror',error=>report.errors.push(error.message));await page.route('**/*',route=>{const url=new URL(route.request().url());return url.origin===origin||['data:','blob:'].includes(url.protocol)?route.continue():route.abort()});
 await page.goto(origin,{waitUntil:'load'});await page.locator('body.reference-engine').waitFor();
 await page.evaluate(async mode=>{const {createProject}=await import('/js/core/project-hub.js');createProject('ED.UI.03 '+mode,mode)},mode);await page.locator('#hubClose').click();await frames(page);return {context,page};}
async function install(page,mode,{count=6,flat=false}={}){await page.evaluate(async({mode,count,flat})=>{
 const {state,notify}=await import('/js/core/state.js'),{resetHistory,record}=await import('/js/core/history.js'),{defaultSceneCamera2d}=await import('/js/core/scene-camera-2d.js');
 state.entities=Array.from({length:count},(_,i)=>({id:i+1,name:['Parent','Child','Grandchild','Other','Camera','Free'][i]||'Object '+(i+1),type:'object',x:i*64,y:0,w:64,h:64,depth3d:64,elevation3d:0,rotation:0,solid2d:false,collision3d:false,unknown:{kept:true},...(i===1&&!flat?{parentId:1}:i===2&&!flat?{parentId:2}:{})}));
 state.entities[0].x=0;state.entities[1].x=128;state.entities[1].w=32;state.entities[1].h=32;state.entities[1].depth3d=32;state.entities[2].x=160;state.entities[2].w=16;state.entities[2].h=16;state.entities[2].depth3d=16;
 if(mode==='2d')state.entities[4].camera2d=defaultSceneCamera2d();
 state.nextId=count+1;state.selected=flat?state.entities.slice(0,count).map(o=>o.id):[2,1];resetHistory();record('Multiple fixture');notify();
 },{mode,count,flat});await frames(page);await page.locator('#properties [data-property-path="x"]').waitFor();await page.evaluate(async()=>{const {resetHistory,record}=await import('/js/core/history.js');resetHistory();record('Ready multiple fixture')});}
async function edit(page,property,value){const input=page.locator('#properties input[data-property-path="'+property+'"]');await input.fill(String(value));await input.dispatchEvent('change');await frames(page);}
async function poses(page,mode,ids=[1,2,3]){return page.evaluate(async({mode,ids})=>{const {state}=await import('/js/core/state.js'),{readMultipleTransforms}=await import('/js/ui/inspector-multiple-model.js');return Object.fromEntries(readMultipleTransforms(state.entities,ids,mode))},{mode,ids});}
async function snapshot(page){return page.evaluate(async()=>JSON.stringify((await import('/js/core/state.js')).state.entities));}
try{
 browser=await chromium.launch({headless:true,...(process.env.WARLIKE_CHROMIUM?{executablePath:process.env.WARLIKE_CHROMIUM}:{}),args:['--no-sandbox','--no-zygote','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--in-process-gpu']});report.environment.browser=browser.version();
 for(const variant of process.env.ED_UI03_SKIP_BASELINE?['after']:['before','after']){const origin=await serve(variant==='before');for(const mode of ['2d','3d']){
  console.log('OPEN '+variant+' '+mode);const {context,page}=await open(origin,mode);await install(page,mode);const initial=await poses(page,mode);
  await edit(page,'x',mode==='3d'?1:64);const changed=await poses(page,mode),hierarchyCorrect=near(changed[1].x,64)&&near(changed[2].x,64)&&near(changed[3].x,initial[3].x);
  report.beforeAfter.push({variant,mode,operation:'set local Position X = 64 scene units (1 m in 3D), parent and child selected',expected:{parent:64,child:64,grandchildLocal:initial[3].x},actual:{parent:changed[1].x,child:changed[2].x,grandchildLocal:changed[3].x},hierarchyCorrect});
  check(variant+' '+mode+': '+(variant==='before'?'baseline exposes the world/local mismatch':'parent + child edit uses local values and propagates once'),variant==='before'?!hierarchyCorrect:hierarchyCorrect);
  // Comparable end-to-end edits on 100 flat selected objects; no speed assertion.
  await install(page,mode,{count:100,flat:true});const samples=[];
  for(const value of [2,3,4]){samples.push(await page.evaluate(async({value,mode})=>{
   const {state}=await import('/js/core/state.js'),input=document.querySelector('#properties input[data-property-path="x"]'),header=document.querySelector('#properties .inspector-window-toolbar');input.blur();input.value=String(value);const start=performance.now();input.dispatchEvent(new Event('change',{bubbles:true}));const synchronousMs=performance.now()-start;
   await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));return {synchronousMs,totalMs:performance.now()-start,headerRetained:header===document.querySelector('#properties .inspector-window-toolbar'),correct:state.selected.every(id=>state.entities.find(o=>o.id===id).x===value*(mode==='3d'?64:1))};
  },{value,mode}));}
  report.measurements.push({variant,mode,objects:100,selected:100,inspectorDOM:await page.locator('#properties *').count(),samples,synchronousMs:median(samples.map(s=>s.synchronousMs)),totalMs:median(samples.map(s=>s.totalMs))});
  check(variant+' '+mode+': 100-object scalar batch produces the requested values',samples.every(s=>s.correct));
  if(variant==='before'){await context.close();continue}
  check(mode+': 100-object edits preserve the Inspector header',samples.every(s=>s.headerRetained));
  await install(page,mode,{count:1000,flat:true});const largeDOM=await page.locator('#properties *').count();check(mode+': 1000-object selection keeps source options lazy and Inspector DOM bounded',largeDOM<500);report.largeSelections??=[];report.largeSelections.push({mode,selected:1000,inspectorDOM:largeDOM});
  await install(page,mode);const stable=await snapshot(page);await frames(page);check(mode+': Inspector presentation preserves all authored fields',await snapshot(page)===stable);
  const historyBefore=await page.locator('#history button').count();await edit(page,'x',mode==='3d'?1:64);const first=await snapshot(page);
  check(mode+': a multi-object edit creates one history entry',await page.locator('#history button').count()===historyBefore+1);
  await page.evaluate(async()=>(await import('/js/core/history.js')).undo());await frames(page);const restored=await snapshot(page);if(restored!==stable){report.historyDiff={mode,before:JSON.parse(stable),after:JSON.parse(restored)};console.log('HISTORY DIFF '+JSON.stringify(report.historyDiff))}check(mode+': one Undo restores the whole authored scene',restored===stable);
  await page.evaluate(async()=>(await import('/js/core/history.js')).redo());await frames(page);check(mode+': one Redo restores the complete batch',await snapshot(page)===first);
  await edit(page,'x',mode==='3d'?2:128);const afterHistory=await poses(page,mode);check(mode+': edits after history use the current owners',near(afterHistory[1].x,128)&&near(afterHistory[2].x,128));
  // Copy from one local value rather than from its stored world coordinate.
  await page.evaluate(async mode=>{const {state,notify}=await import('/js/core/state.js'),{applyMultipleTransform}=await import('/js/ui/inspector-multiple-model.js');applyMultipleTransform(state.entities,[2],mode,['x'],224);state.selected=[4,2];notify()},mode);await frames(page);
  const sourceExpected=(await poses(page,mode,[2]))[2].x;
  await page.getByLabel('Utiliser la valeur de : Position X',{exact:true}).focus();await page.getByLabel('Utiliser la valeur de : Position X',{exact:true}).selectOption('2');await frames(page);
  const copied=await poses(page,mode,[2,4]);check(mode+': copy-value uses the displayed transform space',near(copied[2].x,sourceExpected)&&near(copied[4].x,sourceExpected));
  await page.evaluate(async()=>{const {state,notify}=await import('/js/core/state.js');state.selected=[2,1];notify()});await frames(page);
  const rotationKey='rotation';await edit(page,rotationKey,30);let view=await poses(page,mode);check(mode+': rotation batch sets both local angles',near(view[1].rotation,30)&&near(view[2].rotation,30));
  await page.locator('[data-property-path="rotation"]').blur();await frames(page);check(mode+': numerical round trips do not produce a false mixed rotation',await page.locator('[data-property-path="rotation"]').inputValue()==='30');
  await edit(page,'scale.w',2);view=await poses(page,mode);check(mode+': scale batch sets both displayed scales',near(view[1].scale.w,2)&&near(view[2].scale.w,2));
  const good=await snapshot(page),countBeforeInvalid=await page.locator('#history button').count();await edit(page,'scale.w',-1);
  check(mode+': invalid scale preserves data and history with an explicit error',await snapshot(page)===good&&await page.locator('#history button').count()===countBeforeInvalid&&await page.locator('[data-property-path="scale.w"]').evaluate(node=>node.validity.customError));
  await edit(page,'scale.w',2);await page.locator('[data-property-path="scale.w"]').blur();await frames(page);
  // Bulk component actions are transactions, including their required dependencies.
  await page.locator('#properties .inspector-add-component > summary').click();const search=page.getByLabel('Rechercher un composant pour la sélection',{exact:true});await search.fill('Rigidbody '+(mode==='3d'?'3D':'2D'));
  const bodyKey=mode==='3d'?'rigidbody3d':'rigidbody2d';await page.locator('#properties .component-browser-option').filter({hasText:'Rigidbody '+(mode==='3d'?'3D':'2D')+' · 2 à ajouter'}).click();await frames(page);
  check(mode+': bulk add installs the component on both targets',await page.evaluate(async key=>(await import('/js/core/state.js')).state.entities.slice(0,2).every(o=>o[key]),bodyKey));
  check(mode+': bulk add keeps its search query',await search.inputValue()==='Rigidbody '+(mode==='3d'?'3D':'2D'));
  await page.locator('#properties [data-component-key="'+bodyKey+'"]').evaluate(card=>card.open=true);
  await edit(page,bodyKey+'.mass',7);check(mode+': component scalar edits affect every selected target',await page.evaluate(async key=>(await import('/js/core/state.js')).state.entities.slice(0,2).every(o=>o[key].mass===7),bodyKey));
  await page.locator('#properties [data-component-key="'+bodyKey+'"]').getByRole('button',{name:'Réinitialiser la sélection',exact:true}).click();await frames(page);
  check(mode+': bulk reset applies independent defaults',await page.evaluate(async key=>{const all=(await import('/js/core/state.js')).state.entities;return all[0][key].mass===1&&all[1][key].mass===1&&all[0][key]!==all[1][key]},bodyKey));
  await page.locator('#properties [data-component-key="'+bodyKey+'"]').getByRole('button',{name:'Retirer de la sélection',exact:true}).click();await frames(page);
  check(mode+': bulk remove removes both components',await page.evaluate(async key=>(await import('/js/core/state.js')).state.entities.slice(0,2).every(o=>o[key]===undefined),bodyKey));
  if(mode==='3d'){
   await page.evaluate(async()=>{const {state,notify}=await import('/js/core/state.js'),{defaultCollider3d}=await import('/js/core/collider-3d.js'),{defaultRigidbody3d}=await import('/js/core/physics-3d.js');for(const o of state.entities.slice(0,2))o.collider3d=defaultCollider3d();state.entities[1].rigidbody3d={...defaultRigidbody3d(),enabled:false};notify()});await frames(page);
   const before=await snapshot(page);await page.locator('#properties [data-component-key="collider3d"]').evaluate(card=>card.open=true);await page.locator('#properties [data-component-key="collider3d"]').getByRole('button',{name:'Retirer de la sélection',exact:true}).click();await frames(page);
   check('3d: blocked component removal is atomic and reported',await snapshot(page)===before&&await page.locator('.inspector-multi-error[role="alert"]').filter({hasText:'bloqué'}).isVisible());
  }
  await page.evaluate(()=>{globalThis.__assetSwitchInput=document.querySelector('#properties [data-property-path="x"]');document.dispatchEvent(new CustomEvent('warlike:inspect-asset',{detail:{kind:'script',asset:{id:'inspector-probe-resource',name:'Probe resource',category:'Tests'}}}))});await frames(page);
  const assetSnapshot=await snapshot(page);await page.evaluate(()=>{const input=globalThis.__assetSwitchInput;input.value='99999';input.dispatchEvent(new Event('change',{bubbles:true}))});await frames(page);
  check(mode+': controls from a replaced Inspector cannot write while inspecting an asset',await snapshot(page)===assetSnapshot);
  await page.evaluate(async()=>(await import('/js/ui/inspector-assets.js')).clearAssetInspection());await frames(page);
  await page.evaluate(()=>{globalThis.__previousMultipleInput=document.querySelector('#properties [data-property-path="x"]')});
  await page.evaluate(async()=>{const {state,notify}=await import('/js/core/state.js');state.selected=[4];notify()});await frames(page);const selectionSnapshot=await snapshot(page);
  await page.evaluate(()=>{const input=globalThis.__previousMultipleInput;input.value='99999';input.dispatchEvent(new Event('change',{bubbles:true}))});await frames(page);
  check(mode+': detached controls cannot edit a later selection',await snapshot(page)===selectionSnapshot);
  await page.evaluate(async()=>{const {state,notify}=await import('/js/core/state.js');state.selected=[2,1];notify()});await frames(page);
  await page.locator('#properties .inspector-lock').click();await page.evaluate(async()=>{const {state,notify}=await import('/js/core/state.js');state.selected=[4];notify()});await frames(page);
  check(mode+': locked multi-selection retains its owners',await page.locator('#properties .inspector-object strong').textContent()==='2 GameObjects sélectionnés');
  const beforePlay=await snapshot(page);await page.evaluate(async()=>(await import('/js/core/play-session.js')).togglePlay());await frames(page);
  check(mode+': multiple editing is disabled during Play',await page.locator('#properties [data-property-path="x"]').isDisabled());
  const runtimeX=await page.evaluate(async()=>(await import('/js/core/state.js')).state.entities.map(o=>o.x));
  await page.evaluate(()=>{const input=document.querySelector('#properties [data-property-path="x"]');input.value='99999';input.dispatchEvent(new Event('change',{bubbles:true}))});await frames(page);
  check(mode+': programmatic change on a disabled Play field cannot write',JSON.stringify(await page.evaluate(async()=>(await import('/js/core/state.js')).state.entities.map(o=>o.x)))===JSON.stringify(runtimeX));
  await page.evaluate(async()=>(await import('/js/core/play-session.js')).togglePlay());await frames(page);check(mode+': Play/Stop restores the exact authored document',await snapshot(page)===beforePlay);
  await page.locator('#properties .inspector-lock').click();await frames(page);
  check(mode+': unlocking follows the current selection',await page.locator('.inspector-object-name').inputValue()==='Other');
  const authored=await snapshot(page);
  const saved=await page.evaluate(async()=>{const {saveProject,hub}=await import('/js/core/project-hub.js'),{flushDurableStorage}=await import('/js/core/durable-storage.js');const ok=saveProject();await flushDurableStorage();return {ok,id:hub.projectId}});check(mode+': saving succeeds',saved.ok);
  await page.reload({waitUntil:'load'});await page.locator('body.reference-engine').waitFor();await page.evaluate(async id=>(await import('/js/core/project-hub.js')).openProject(id),saved.id);if(await page.locator('#hubClose').isVisible())await page.locator('#hubClose').click();await frames(page);
  check(mode+': reload and reopen preserve all authored fields',await snapshot(page)===authored);
  await page.evaluate(async()=>{const {state,notify}=await import('/js/core/state.js');state.selected=[1,2];notify()});await frames(page);
  await page.screenshot({path:path.join(output,mode+'-multiple.png')});
  await page.evaluate(()=>{globalThis.__previousProjectInput=document.querySelector('#properties [data-property-path="x"]')});
  await page.evaluate(async mode=>{const {createProject}=await import('/js/core/project-hub.js'),{state,notify}=await import('/js/core/state.js');createProject('Other context '+mode,mode);state.entities=[1,2].map(id=>({id,name:'Other project '+id,type:'object',x:id*10,y:0,w:64,h:64,depth3d:64,elevation3d:0,rotation:0}));state.selected=[1,2];notify()},mode);await frames(page);
  const otherProject=await snapshot(page);await page.evaluate(()=>{const input=globalThis.__previousProjectInput;input.value='99999';input.dispatchEvent(new Event('change',{bubbles:true}))});await frames(page);
  check(mode+': old controls cannot write into another project with reused IDs',await snapshot(page)===otherProject);
  await page.evaluate(async id=>(await import('/js/core/project-hub.js')).openProject(id),saved.id);if(await page.locator('#hubClose').isVisible())await page.locator('#hubClose').click();await frames(page);
  check(mode+': returning from another project preserves the saved scene',await snapshot(page)===authored);await context.close();
 }}
 check('no uncaught browser errors',report.errors.length===0);report.status='PASS';
}catch(error){report.failure=error.stack;throw error}
finally{await writeFile(path.join(output,'browser-report.json'),JSON.stringify(report,null,2)+'\n');await browser?.close();for(const server of servers)server.close()}
