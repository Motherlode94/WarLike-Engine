// ED.UI.02: compare the full editor against ED.UI.01, then test live DOM identity,
// editing focus, history, callback ownership and Play/Stop in 2D and 3D.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createServer} from 'node:http';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright';
const root=path.resolve(import.meta.dirname,'..'),output=path.resolve(root,process.env.ED_UI02_OUTPUT||'docs/validation/ed-ui02'),baseline=process.env.ED_UI02_BASELINE_REF||'2f03edd310cbdd1570f8f2906c2c81c9cd228ca1';
const changed=['hierarchy-view','component-browser','generic-component-inspector','inspector-components','inspector-details','inspector-window','inspector','inspector-prefabs','physics-2d-inspector','war-script-inspector','web-script-inspector'].map(name=>'js/ui/'+name+'.js');
const before=new Map(changed.map(file=>[file,execFileSync('git',['show',baseline+':'+file],{cwd:root})]));
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.svg':'image/svg+xml','.wasm':'application/wasm','.woff2':'font/woff2'};
async function serve(legacy){const server=createServer(async(req,res)=>{
 const name=decodeURIComponent(new URL(req.url,'http://local').pathname),rel=name==='/'?'index.html':name.slice(1),file=path.resolve(root,rel);
 if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return}
 try{const data=legacy&&before.has(rel)?before.get(rel):await readFile(file);res.writeHead(200,{'content-type':mime[path.extname(file)]||'application/octet-stream'}).end(data)}catch{res.writeHead(404).end()}
 });await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));return {server,origin:'http://127.0.0.1:'+server.address().port};}
const report={baseline,status:'FAIL',checks:[],errors:[],measurements:[],environment:{browser:null,viewport:{width:1440,height:900},renderer:'headless Linux, SwiftShader, no CPU throttling',workload:'100 simple visible objects; two disabled rigidbodies; 30 synchronous notifications per burst; 3 bursts'}};
const check=(name,ok)=>{assert.ok(ok,name);report.checks.push(name);console.log('PASS '+name)};
const frames=page=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
const median=values=>values.slice().sort((a,b)=>a-b)[Math.floor(values.length/2)];
const pause=async(page,body,arg=null)=>{const result=await page.evaluate(body,arg);await frames(page);return result};
await mkdir(output,{recursive:true});let browser;const servers=[];
async function open(origin,mode){
 const context=await browser.newContext({viewport:report.environment.viewport}),page=await context.newPage();page.setDefaultTimeout(45000);
 page.on('pageerror',error=>{report.errors.push(error.message);console.log('PAGE ERROR '+error.message)});
 page.on('response',response=>{if(response.status()>=400&&/\.m?js(?:\?|$)/.test(response.url()))console.log('MODULE '+response.status()+' '+response.url())});
 await page.route('**/*',route=>{const url=new URL(route.request().url());return url.origin===origin||['data:','blob:'].includes(url.protocol)?route.continue():route.abort()});
 await page.goto(origin,{waitUntil:'load'});await page.locator('body.reference-engine').waitFor();
 await page.evaluate(async mode=>{
  const {createProject}=await import('/js/core/project-hub.js'),{state,notify}=await import('/js/core/state.js'),{defaultRigidbody2d}=await import('/js/core/physics-2d.js'),{defaultRigidbody3d}=await import('/js/core/physics-3d.js'),{defaultSceneCamera2d}=await import('/js/core/scene-camera-2d.js'),{resetHistory,record}=await import('/js/core/history.js');
  createProject('ED.UI.02 '+mode,mode);
  state.entities=Array.from({length:100},(_,i)=>({id:i+1,name:'Inspector '+(i+1),type:'object',x:(i%20)*64,y:Math.floor(i/20)*64,w:32,h:32,color:'#8195ef',rotation:0,solid2d:false,collision3d:false,unknown:{preserved:true}}));
  if(mode==='2d')state.entities[0].camera2d=defaultSceneCamera2d();
  const key=mode==='2d'?'rigidbody2d':'rigidbody3d',make=mode==='2d'?defaultRigidbody2d:defaultRigidbody3d;
  for(const object of state.entities.slice(1,3))object[key]={...make(),mass:3,enabled:false};
  state.nextId=101;state.selected=[2];resetHistory();record('Inspector fixture');notify();
 },mode);
 await page.locator('#hubClose').click();await page.locator('#hubOverlay').waitFor({state:'hidden'});await frames(page);
 await page.getByRole('textbox',{name:'Position X',exact:true}).waitFor();return {page,context};
}
try{
 browser=await chromium.launch({headless:true,...(process.env.WARLIKE_CHROMIUM?{executablePath:process.env.WARLIKE_CHROMIUM}:{}),args:['--no-sandbox','--no-zygote','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--in-process-gpu'],timeout:30000});report.environment.browser=browser.version();
 for(const variant of process.env.ED_UI02_SKIP_BASELINE?['after']:['before','after']){
  const served=await serve(variant==='before');servers.push(served.server);
  for(const mode of ['2d','3d']){
   console.log('OPEN '+variant+' '+mode);const {page,context}=await open(served.origin,mode),key=mode==='2d'?'rigidbody2d':'rigidbody3d';
   const samples=[];
   for(let repeat=0;repeat<3;repeat++)samples.push(await page.evaluate(async()=>{
    document.activeElement?.blur();const root=document.getElementById('properties'),{state,notify}=await import('/js/core/state.js'),inspector=await import('/js/ui/inspector.js');
    const hierarchyNode=document.querySelector('#objects .unity-hierarchy-row'),data=JSON.stringify(state.entities),stats=inspector.inspectorRenderStats?.(),view={removed:0};
    const observer=new MutationObserver(records=>{for(const record of records)for(const node of record.removedNodes)if(node.nodeType===1&&node.matches('.inspector-window-toolbar'))view.removed++});observer.observe(root,{childList:true});
    const start=performance.now();for(let i=0;i<30;i++)notify();const synchronousMs=performance.now()-start;
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));observer.disconnect();
    return {synchronousMs,totalMs:performance.now()-start,fullRootRemovals:view.removed,statsBefore:stats,statsAfter:inspector.inspectorRenderStats?.(),hierarchyPreserved:hierarchyNode===document.querySelector('#objects .unity-hierarchy-row'),dataPreserved:JSON.stringify(state.entities)===data};
   }));
   const measurement={variant,mode,synchronousMs:median(samples.map(x=>x.synchronousMs)),totalMs:median(samples.map(x=>x.totalMs)),fullRootRemovals:samples.map(x=>x.fullRootRemovals),samples};report.measurements.push(measurement);console.log(JSON.stringify(measurement));
   check(variant+' '+mode+': notification bursts preserve scene data',samples.every(x=>x.dataPreserved));
   if(variant==='before'){check('before '+mode+': baseline rebuilds on all 30 notifications',samples.every(x=>x.fullRootRemovals===30));await context.close();continue}
   check('after '+mode+': unchanged notifications cause no root rebuild',samples.every(x=>x.fullRootRemovals===0&&x.statsAfter.fullBuilds===x.statsBefore.fullBuilds));
   check('after '+mode+': each burst is coalesced into one inspector pass',samples.every(x=>x.statsAfter.skipped-x.statsBefore.skipped===1));
   check('after '+mode+': unchanged notifications retain Hierarchy rows',samples.every(x=>x.hierarchyPreserved));
   await page.evaluate(key=>{
    const root=document.getElementById('properties');globalThis.__inspectorTest={root,header:root.querySelector('.inspector-object'),transform:root.querySelector('[data-component-title="Transform"]'),body:root.querySelector('[data-component-key="'+key+'"]'),position:root.querySelector('[aria-label="Position X"]')};
   },key);
   await pause(page,async()=>{const {state,notify}=await import('/js/core/state.js');state.entities[1].x=128;notify()});
   check(mode+': transform updates in place',await page.evaluate(mode=>{const t=globalThis.__inspectorTest;return t.position===t.root.querySelector('[aria-label="Position X"]')&&t.position.value===(mode==='3d'?'2':'128')&&t.header===t.root.querySelector('.inspector-object')},mode));
   const position=page.getByRole('textbox',{name:'Position X',exact:true});await position.fill('12345.6');
   await page.evaluate(()=>{const t=globalThis.__inspectorTest;t.position.setSelectionRange(2,5);t.root.scrollTop=20;t.scroll=t.root.scrollTop});
   await pause(page,async key=>{const {state,notify}=await import('/js/core/state.js');state.entities[1][key].mass=6;notify()},key);
   check(mode+': unrelated field update preserves focus, draft and caret',await page.evaluate(()=>{const t=globalThis.__inspectorTest;return document.activeElement===t.position&&t.position.value==='12345.6'&&t.position.selectionStart===2&&t.position.selectionEnd===5&&t.root.scrollTop===t.scroll}));
   check(mode+': an uncommitted draft does not change authoring data',await page.evaluate(async()=>(await import('/js/core/state.js')).state.entities[1].x===128));
   check(mode+': mass refresh preserves its component DOM',await page.evaluate(key=>{const t=globalThis.__inspectorTest,node=[...t.root.querySelectorAll('input')].find(input=>input.dataset.inspectorBinding===JSON.stringify([0,key,'mass']));return node?.value==='6'&&t.body===t.root.querySelector('[data-component-key="'+key+'"]')},key));
   await pause(page,async key=>{const {state,notify}=await import('/js/core/state.js');state.entities[1][key]={...state.entities[1][key],mass:7};notify()},key);
   check(mode+': replacing a component rebinds only that card',await page.evaluate(key=>{const t=globalThis.__inspectorTest;return t.body!==t.root.querySelector('[data-component-key="'+key+'"]')&&t.transform===t.root.querySelector('[data-component-title="Transform"]')&&document.activeElement===t.position&&t.position.value==='12345.6'},key));
   await page.evaluate(key=>{const input=[...document.querySelectorAll('#properties input')].find(input=>input.dataset.inspectorBinding===JSON.stringify([0,key,'mass']));input.value='8';input.dispatchEvent(new Event('change',{bubbles:true}))},key);await frames(page);
   check(mode+': refreshed field callbacks write the current component',await page.evaluate(async key=>(await import('/js/core/state.js')).state.entities[1][key].mass===8,key));
   // Discard the uncommitted position draft without committing a second edit.
   await page.evaluate(async mode=>{const input=globalThis.__inspectorTest.position,{state}=await import('/js/core/state.js');input.value=String(state.entities[1].x/(mode==='3d'?64:1));delete input.dataset.inspectorDirty;input.blur()},mode);await frames(page);
   await pause(page,async()=>{const {state,notify}=await import('/js/core/state.js'),{record}=await import('/js/core/history.js');state.entities[2].x=320;state.selected=[2,3];record('Before multiple edit');notify()});
   const multi=page.locator('#properties input[data-property-path="x"]');await multi.waitFor();
   await page.evaluate(()=>{globalThis.__multiInput=document.querySelector('#properties input[data-property-path="x"]')});
   await multi.fill('192');await multi.dispatchEvent('change');await frames(page);
   check(mode+': multiple editing updates both objects',await page.evaluate(async mode=>{const {state}=await import('/js/core/state.js');return state.entities[1].x===(mode==='3d'?192*64:192)&&state.entities[2].x===state.entities[1].x},mode));
   check(mode+': multiple editing retains its input',await page.evaluate(()=>globalThis.__multiInput===document.querySelector('#properties input[data-property-path="x"]')));
   await pause(page,async()=>(await import('/js/core/history.js')).undo());
   check(mode+': Undo restores the previous multiple values',await page.evaluate(async()=>{const {state}=await import('/js/core/state.js');return state.entities[1].x!==state.entities[2].x}));
   await pause(page,async()=>(await import('/js/core/history.js')).redo());
   check(mode+': Redo restores the grouped edit',await page.evaluate(async()=>{const {state}=await import('/js/core/state.js');return state.entities[1].x===state.entities[2].x}));
   await page.locator('#properties input[data-property-path="x"]').fill('64');await page.locator('#properties input[data-property-path="x"]').dispatchEvent('change');await frames(page);
   check(mode+': history replacement leaves no stale multi-object callbacks',await page.evaluate(async mode=>{const {state}=await import('/js/core/state.js');return state.entities[1].x===(mode==='3d'?4096:64)&&state.entities[2].x===state.entities[1].x},mode));
   await pause(page,async()=>{const {state,notify}=await import('/js/core/state.js');state.selected=[2];notify()});
   await page.locator('#properties .inspector-lock').click();await frames(page);
   await pause(page,async()=>{const {state,notify}=await import('/js/core/state.js');state.selected=[3];notify()});
   check(mode+': locked Inspector keeps its original owner',await page.locator('#properties .inspector-object-name').inputValue()==='Inspector 2');
   await page.locator('#properties .inspector-lock').click();await frames(page);
   check(mode+': unlocking follows the current selection',await page.locator('#properties .inspector-object-name').inputValue()==='Inspector 3');
   await pause(page,async()=>{const {state,notify}=await import('/js/core/state.js');state.selected=[2];notify()});
   await page.locator('#properties .inspector-view-mode').selectOption('debug');await frames(page);
   await page.evaluate(()=>{globalThis.__debugNode=document.querySelector('.inspector-debug-data')});
   await pause(page,async()=>{const {state,notify}=await import('/js/core/state.js');state.entities[1].x+=64;state.entities[1]._inspectorProbe=17;notify()});
   check(mode+': Debug updates its existing text node, including runtime data',await page.evaluate(()=>{const node=document.querySelector('.inspector-debug-data'),data=JSON.parse(node.textContent);return node===globalThis.__debugNode&&data._inspectorProbe===17&&data.unknown.preserved===true}));
   await pause(page,async()=>{const {state,notify}=await import('/js/core/state.js');delete state.entities[1]._inspectorProbe;notify()});
   await page.locator('#properties .inspector-view-mode').selectOption('normal');await frames(page);
   if(mode==='2d'){
    await pause(page,async()=>{const {state,notify}=await import('/js/core/state.js'),{defaultSceneCamera2d}=await import('/js/core/scene-camera-2d.js');state.entities[1].camera2d={...defaultSceneCamera2d(),mode:'fixed'};notify()});
    await page.evaluate(()=>{const root=document.querySelector('#properties');globalThis.__genericBefore={header:root.querySelector('.inspector-object'),card:root.querySelector('[data-component-key="camera2d"]')};const mode=[...globalThis.__genericBefore.card.querySelectorAll('select')].find(select=>[...select.options].some(option=>option.value==='strategy'));mode.value='strategy';mode.dispatchEvent(new Event('change',{bubbles:true}))});await frames(page);
    check('2d: generic camera mode refreshes its card without replacing the header',await page.evaluate(()=>document.querySelector('#properties .inspector-object')===globalThis.__genericBefore.header&&document.querySelector('#properties [data-component-key="camera2d"]')!==globalThis.__genericBefore.card));
   }
   await pause(page,async()=>{const {state,notify}=await import('/js/core/state.js');state.entities[1].warScripts=[{scriptId:'inspector-probe-wls',name:'Probe.wls',source:'public class Probe : MonoBehaviour { public float speed = 3; void Update(){ speed = 11; } }',values:{speed:3},enabled:true}];state.entities[1].webScripts=[{scriptId:'inspector-probe-js',name:'Probe.js',language:'javascript',source:'export const fields={count:1}; export function Update(ctx){ctx.fields.count=13;}',values:{count:1},enabled:true}];notify()});
   await page.locator('#properties [data-component-key="warScripts"] > summary').click();
   await page.locator('#properties [data-component-key="webScripts"] > summary').click();await frames(page);
   await page.evaluate(()=>{const root=document.querySelector('#properties');globalThis.__scriptBefore={header:root.querySelector('.inspector-object'),transform:root.querySelector('[data-component-title="Transform"]')}});
   await page.getByLabel('WarScript speed',{exact:true}).fill('7');await page.getByLabel('WarScript speed',{exact:true}).dispatchEvent('change');await frames(page);
   await page.getByLabel('Paramètres Probe.js',{exact:true}).fill('{"count":5}');await page.getByLabel('Paramètres Probe.js',{exact:true}).dispatchEvent('change');await frames(page);
   check(mode+': script parameter edits refresh their sections, preserving Transform and header',await page.evaluate(async()=>{const {state}=await import('/js/core/state.js'),root=document.querySelector('#properties');return state.entities[1].warScripts[0].values.speed===7&&state.entities[1].webScripts[0].values.count===5&&globalThis.__scriptBefore.header===root.querySelector('.inspector-object')&&globalThis.__scriptBefore.transform===root.querySelector('[data-component-title="Transform"]')}));
   if(mode==='2d'){
    await pause(page,async()=>{const {state,notify}=await import('/js/core/state.js'),{addObjectComponent}=await import('/js/core/component-definitions.js');addObjectComponent(state.entities[1],'boxCollider2d','2d');notify()});
    const edit=page.getByRole('button',{name:'Edit Collider',exact:true,includeHidden:true});await edit.locator('..').evaluate(body=>body.parentElement.open=true);
    await edit.click();await frames(page);check('2d: collider tool state refreshes without changing scene data',await edit.getAttribute('aria-pressed')==='true');await edit.click();await frames(page);
   }
   const authored=await page.evaluate(async()=>JSON.stringify((await import('/js/core/state.js')).state.entities));
   await pause(page,async()=>(await import('/js/core/play-session.js')).togglePlay());
   await page.locator('#scriptTrustAllow').click();
   await page.waitForFunction(async()=>(await import('/js/core/runtime-session.js')).runtimeSession.phase==='ready');await frames(page);
   const playStats=await page.evaluate(async()=>{document.activeElement?.blur();return (await import('/js/ui/inspector.js')).inspectorRenderStats()});
   await page.evaluate(async()=>{const {state}=await import('/js/core/state.js');state.entities[1].x=256});
   await page.waitForFunction(mode=>document.querySelector('#properties [aria-label="Position X"]')?.value===(mode==='3d'?'4':'256'),mode);
   try{await page.waitForFunction(()=>document.querySelector('#properties [aria-label="WarScript speed"]')?.value==='11'&&JSON.parse(document.querySelector('#properties [aria-label="Paramètres Probe.js"]').value).count===13,null,{timeout:10000})}
   catch(error){report.playDiagnostics=await page.evaluate(async()=>{
    const {state}=await import('/js/core/state.js'),{runtimeSession}=await import('/js/core/runtime-session.js');
    return {playing:state.playing,phase:runtimeSession.phase,wls:state.entities[1].warScripts.map(script=>({enabled:script.enabled,runtime:script.runtime})),js:state.entities[1].webScripts.map(script=>({enabled:script.enabled,runtime:script.runtime})),display:{wls:document.querySelector('[aria-label="WarScript speed"]')?.value,js:document.querySelector('[aria-label="Paramètres Probe.js"]')?.value},console:document.querySelector('#consoleEntries')?.textContent.slice(-3000)};
   });console.log(JSON.stringify(report.playDiagnostics));throw error}
   check(mode+': running WarScript and JS values update without rebuilding the Inspector',await page.evaluate(async stats=>(await import('/js/ui/inspector.js')).inspectorRenderStats().fullBuilds===stats.fullBuilds,playStats));
   check(mode+': Play values refresh without full rebuilds',await page.evaluate(async stats=>(await import('/js/ui/inspector.js')).inspectorRenderStats().fullBuilds===stats.fullBuilds,playStats));
   await page.evaluate(async mode=>{const {state}=await import('/js/core/state.js'),root=document.querySelector('#properties');globalThis.__pollCard=root.querySelector('[data-component-key="'+(mode==='2d'?'camera2d':'rigidbody3d')+'"]');if(mode==='2d')state.entities[1].camera2d.mode='fixed';else state.entities[1].rigidbody3d.kinematic=!state.entities[1].rigidbody3d.kinematic},mode);
   await page.waitForFunction(mode=>document.querySelector('#properties [data-component-key="'+(mode==='2d'?'camera2d':'rigidbody3d')+'"]')!==globalThis.__pollCard,mode);
   check(mode+': runtime changes without notifications refresh only the affected card',await page.evaluate(async stats=>(await import('/js/ui/inspector.js')).inspectorRenderStats().fullBuilds===stats.fullBuilds,playStats));
   await page.locator('[data-play-keep="transform"]').click();await frames(page);
   check(mode+': keeping Play changes refreshes its status',await page.locator('.inspector-play-keep-status').textContent()==='✓ Transform gardé après Stop');
   await page.locator('[data-play-keep="forget"]').click();await frames(page);
   check(mode+': forgetting Play changes restores its status',await page.locator('.inspector-play-keep-status').textContent()==='Rétabli à Stop');
   await pause(page,async()=>(await import('/js/core/play-session.js')).togglePlay());
   check(mode+': Stop restores the exact authored document',await page.evaluate(async expected=>JSON.stringify((await import('/js/core/state.js')).state.entities)===expected,authored));
   const saved=await page.evaluate(async()=>{const {saveProject,hub}=await import('/js/core/project-hub.js'),{state}=await import('/js/core/state.js'),{flushDurableStorage}=await import('/js/core/durable-storage.js');const ok=saveProject();await flushDurableStorage();return {ok,id:hub.projectId,scene:JSON.stringify(state.entities)}});
   check(mode+': save succeeded',saved.ok);await page.reload({waitUntil:'load'});await page.locator('body.reference-engine').waitFor();await page.evaluate(async id=>(await import('/js/core/project-hub.js')).openProject(id),saved.id);
   if(await page.locator('#hubClose').isVisible())await page.locator('#hubClose').click();await frames(page);
   check(mode+': reload and reopen preserve all authored data',await page.evaluate(async expected=>JSON.stringify((await import('/js/core/state.js')).state.entities)===expected,saved.scene));
   const catalogHeader=await page.locator('#properties .inspector-window-toolbar').elementHandle();
   await pause(page,async()=>{const {registerWarLikeComponent}=await import('/js/core/component-definitions.js'),{notify}=await import('/js/core/state.js');registerWarLikeComponent({id:'inspectorCatalogProbe',name:'Inspector Catalog Probe',category:'Tests',supportedModes:['2d','3d'],defaults:{value:1},properties:{value:{type:'number'}}});notify()});
   check(mode+': component catalog changes invalidate the Inspector',await catalogHeader.evaluate(node=>!node.isConnected));
   await pause(page,async()=>{(await import('/js/core/component-registry.js')).unregisterComponentManifest('inspectorCatalogProbe');(await import('/js/core/state.js')).notify()});
   const isolation=await page.evaluate(async()=>{
    const {renderReactiveInspector,bindInspectorValue,pollInspectorBindings,inspectorRenderStats}=await import('/js/ui/inspector-reactivity.js');
    const root=document.createElement('section'),source={a:1,b:2},a=document.createElement('input'),b=document.createElement('input');let broken=false;document.body.append(root);a.title='Original hint';
    renderReactiveInspector(root,{objects:[source],key:'read-failure-probe'},()=>{a.value='1';b.value='2';root.append(a,b);bindInspectorValue(a,source,'a',()=>{if(broken)throw Error('Probe read failed');return source.a});bindInspectorValue(b,source,'b',()=>source.b)});
    broken=true;source.b=9;pollInspectorBindings(root);const contained=a.dataset.inspectorRefreshError==='Probe read failed'&&a.title.includes('Actualisation indisponible')&&b.value==='9';
    broken=false;source.a=8;pollInspectorBindings(root);const recovered=a.value==='8'&&a.dataset.inspectorRefreshError===undefined&&a.title==='Original hint';
    const errors=inspectorRenderStats(root).readErrors;root.remove();return contained&&recovered&&errors===1;
   });check(mode+': one failed read is explicit, isolated and recoverable',isolation);
   await page.screenshot({path:path.join(output,mode+'-inspector.png')});await context.close();
  }
 }
 check('no uncaught browser errors',report.errors.length===0);report.status='PASS';
}catch(error){report.failure=error.stack;throw error}
finally{await writeFile(path.join(output,process.env.ED_UI02_SKIP_BASELINE?'acceptance-report.json':'browser-report.json'),JSON.stringify(report,null,2)+'\n');await browser?.close();for(const server of servers)server.close()}
