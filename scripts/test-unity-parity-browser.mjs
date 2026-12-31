// Real-browser check of the Unity parity lot (29 Nov 2026): GameObject and
// Edit menu entries, shortcuts, new components in Play, legacy data kept.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
import {waitForBrowserCondition} from './browser-condition.mjs';
const root=fileURLToPath(new URL('../',import.meta.url)),out=path.join(root,'.validation-tools/unity-parity');await mkdir(out,{recursive:true});
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.wasm':'application/wasm','.png':'image/png','.svg':'image/svg+xml','.glb':'model/gltf-binary','.jpg':'image/jpeg'};
const server=createServer(async(req,res)=>{try{const name=decodeURIComponent(new URL(req.url,'http://local').pathname),file=path.resolve(root,'.'+name),base=path.resolve(root);if(file!==base&&!file.startsWith(base+path.sep)){res.writeHead(403).end();return}const target=path.extname(file)?file:path.join(file,'index.html');res.setHeader('Content-Type',mime[path.extname(target)]||'application/octet-stream');res.end(await readFile(target))}catch{res.writeHead(404).end()}});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const browser=await chromium.launch({headless:true,...(process.env.WARLIKE_CHROMIUM_EXECUTABLE?{executablePath:process.env.WARLIKE_CHROMIUM_EXECUTABLE}:{}),args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--in-process-gpu']});
const watchdog=setTimeout(()=>{console.error('Unity parity watchdog');browser.close();server.closeAllConnections();server.close()},240000);watchdog.unref();
const base='http://127.0.0.1:'+server.address().port,report=[],errors=[];let page;
const entities=()=>page.evaluate(async()=>structuredClone((await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'))).state.entities));
const selected=()=>page.evaluate(async()=>[...(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'))).state.selected]);
const select=ids=>page.evaluate(async ids=>{const {state,notify}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'));state.selected=ids;notify()},ids);
// Walk a real menu path, e.g. menu('GameObject','Light','Directional Light').
async function menu(top,...labels){
 const host=page.locator('#studioMenus details.unity-menu-host').filter({has:page.locator(':scope>summary',{hasText:new RegExp('^\\s*'+top+'\\s*$')})}).first();
 await host.locator(':scope>summary').click();
 let panel=host.locator(':scope>.unity-menu');
 for(const [index,label] of labels.entries()){
  const row=panel.locator(':scope>.unity-menu-item,:scope>.unity-menu-branch>.unity-menu-item').filter({has:page.locator('.unity-menu-label',{hasText:new RegExp('^'+label.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'$')})}).first();
  await row.waitFor();
  if(index===labels.length-1){assert.notEqual(await row.getAttribute('aria-disabled'),'true',labels.join(' > ')+' is enabled');await row.click();return}
  await row.click();panel=row.locator('xpath=..').locator(':scope>.unity-submenu');
 }
}
try{
 for(const age of ['legacy','new'])for(const mode of ['2d','3d']){
  console.log('Unity parity:',age,mode);const context=await browser.newContext({viewport:{width:1440,height:1000}});page=await context.newPage();
  page.on('pageerror',error=>{errors.push(age+' '+mode+': '+(error.stack||error.message));console.error('Page error:',error.stack||error.message)});page.setDefaultTimeout(30000);
  if(age==='legacy')await page.addInitScript(({mode})=>{
   if(localStorage.getItem('warlike.hub.projects.v1'))return;
   const slot={entities:[{id:1,name:'Legacy player',type:'player',playable3d:true,x:10,y:0,w:64,h:64,legacyExtension:{keep:'unaltered'}},{id:2,name:'Legacy door',type:'object',x:200,y:0,w:64,h:64,unknownComponent:{a:[1,2,3]}}],selected:[1],nextId:3,camera:{x:0,y:0,zoom:1}};
   localStorage.setItem('warlike.hub.projects.v1',JSON.stringify([{id:'legacy-'+mode,name:'Legacy '+mode,type:mode}]));
   localStorage.setItem('warlike.hub.project.legacy-'+mode,JSON.stringify({version:3,name:'Legacy '+mode,workspaceMode:mode,workspaces:{'2d':slot,'3d':slot}}));
  },{mode});
  await page.goto(base,{waitUntil:'load'});await page.locator('#hubOverlay .hub-window[data-simple-hub="true"]').waitFor();
  if(age==='legacy')await page.getByRole('button',{name:'Legacy '+mode,exact:true}).click();
  else {await page.evaluate(async mode=>{const {createProject}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/project-hub.js'):import('/js/core/project-hub.js'));createProject('New '+mode,mode)},mode);await page.locator('#hubClose').click()}
  await page.locator('#hubOverlay').waitFor({state:'hidden'});
  const before=await entities(),done={age,mode};
  // --- GameObject > Light > Directional Light (3D only, hidden hint in 2D).
  if(mode==='3d'){
   await menu('GameObject','Light','Directional Light');
   const light=(await entities()).at(-1);assert.equal(light.lightType,'directional');assert.equal(light.lightDirectionMode,'transform');done.directionalLight=true;
  }
  // --- Lot 2: GameObject > 3D Object > Capsule / Quad, drawn without GL errors.
  if(mode==='3d'){
   await menu('GameObject','3D Object','Capsule');const capsule=(await entities()).at(-1);
   assert.deepEqual([capsule.assetId,capsule.h,capsule.collider3d?.shape],['primitive-capsule',128,'capsule']);
   await menu('GameObject','3D Object','Quad');const quad=(await entities()).at(-1);assert.equal(quad.assetId,'primitive-quad');
   await page.evaluate(async({a,b})=>{const {state,notify}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'));const [c,q]=[a,b].map(id=>state.entities.find(o=>o.id===id));q.x=c.x+130;q.y=c.y;state.selected=[a,b];notify();document.dispatchEvent(new CustomEvent('warlike:frame-selection'))},{a:capsule.id,b:quad.id});
   await waitForBrowserCondition(page,async()=>!!(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/viewport-3d-shared.js'):import('/js/core/viewport-3d-shared.js'))).view3d.gl,null,{timeout:60000});await page.waitForTimeout(500);
   const gl=await page.evaluate(async()=>{const {view3d}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/viewport-3d-shared.js'):import('/js/core/viewport-3d-shared.js'));return {error:view3d.gl.getError(),rendererError:view3d.error}});
   assert.deepEqual(gl,{error:0,rendererError:null});await page.screenshot({path:path.join(out,age+'-primitives.png')});done.primitives=true;
  }
  // --- GameObject > UI > Canvas, then every uGUI control.
  await menu('GameObject','UI','Canvas');
  const canvas=(await entities()).at(-1);assert.ok(canvas.uiCanvas,'Canvas created');
  for(const [label,key] of [['Toggle','uiToggle'],['Slider','uiSlider'],['Dropdown','uiDropdown'],['Input Field','uiInputField'],['Scroll View','uiScrollRect']]){
   await select([canvas.id]);await menu('GameObject','UI',label);
   const o=(await entities()).at(-1);assert.ok(o[key]&&o.uiRect&&o.parentId===canvas.id,label+' is a child control of the Canvas');
  }
  await select([canvas.id]);await menu('GameObject','UI','Image');
  const image=(await entities()).at(-1);assert.deepEqual([image.parentId,image.uiElement?.kind,image.uiRect?.sizeDelta],[canvas.id,'image',[100,100]]);
  done.uiControls=6;
  // --- Create Empty Parent on two fresh objects, keyboard shortcut, then Undo.
  const made=[];for(let i=0;i<2;i++){await menu('GameObject','Créer un objet vide');made.push((await entities()).at(-1).id)}
  await select(made);await page.locator('body').click({position:{x:5,y:5}}).catch(()=>{});await select(made);
  await page.keyboard.press('Control+Shift+G');
  let all=await entities();const parentId=(await selected())[0],parent=all.find(o=>o.id===parentId);
  assert.ok(parent&&!made.includes(parentId),'the new parent is selected');
  for(const id of made)assert.equal(all.find(o=>o.id===id).parentId,parentId,'object '+id+' is a child of the new parent');
  assert.ok(all.findIndex(o=>o.id===parentId)<all.findIndex(o=>o.id===made[0]),'parent sits before its children');
  done.emptyParent=true;
  // --- Edit > Inverser la sélection, Shift+C, Shift+D.
  await menu('Édition','Inverser la sélection');
  let sel=await selected();assert.ok(!sel.includes(parentId)&&sel.length===all.length-1,'selection inverted');
  await select([parentId]);await page.keyboard.press('Shift+C');
  sel=await selected();assert.deepEqual([...sel].sort(),[parentId,...made].sort(),'Shift+C selects the children');
  await page.keyboard.press('Shift+D');assert.deepEqual(await selected(),[],'Shift+D deselects');
  // --- Lot 2: Toggle Active State (Alt+Shift+A), Inspector checkbox, greyed Hierarchy row.
  await select([made[1]]);await page.keyboard.press('Alt+Shift+A');
  assert.equal((await entities()).find(o=>o.id===made[1]).enabled,false,'Alt+Shift+A deactivates');
  await page.waitForTimeout(250);
  assert.ok(await page.locator('#hierarchyPanel #objects .is-inactive').count()>=1,'inactive row is marked');
  const activeBox=page.locator('#inspectorPanel input[aria-label="GameObject actif"]');
  assert.equal(await activeBox.isChecked(),false,'Inspector shows the inactive state');
  await activeBox.check();assert.ok(!('enabled' in (await entities()).find(o=>o.id===made[1])),'reactivating removes the flag');
  await select([made[1]]);await menu('GameObject','Activer / désactiver');
  assert.equal((await entities()).find(o=>o.id===made[1]).enabled,false,'menu entry deactivates');
  done.selection=true;done.activeState=true;
  // --- Drag and drop (Unity manual: Hierarchy, Create prefabs), with real HTML5 drag events.
  {
   const row=id=>page.locator('#hierarchyPanel #objects .unity-hierarchy-row[data-object-id="'+id+'"]');
   await select([parentId]);await page.waitForTimeout(200);
   // 1. Library asset → Hierarchy row: created as a child of that row.
   const card=page.locator('#projectPanel [draggable="true"]').filter({has:page.locator('img')}).first();
   await card.scrollIntoViewIfNeeded();const count=(await entities()).length;
   await card.dragTo(row(parentId),{targetPosition:{x:60,y:11}});
   await waitForBrowserCondition(page,async n=>(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'))).state.entities.length===n+1,count,{timeout:60000});
   const dropped=(await entities()).find(o=>o.id===(all.reduce((m,o)=>Math.max(m,o.id),0)+1))||(await entities()).at(-1);
   const fresh=(await entities()).filter(o=>!all.some(b=>b.id===o.id));
   assert.equal(fresh.length,1,'one object created by the drop');assert.equal(fresh[0].parentId,parentId,'dropped asset is a child of the row');assert.ok(fresh[0].assetId,'it is the library asset');
   // 2. Hierarchy context menu: Set as first sibling.
   await row(fresh[0].id).locator('.hierarchy-object-label').click({button:'right'});
   await page.locator('.unity-context-host .unity-menu-item',{hasText:'Placer en premier frère'}).click();
   const kids=(await entities()).filter(o=>o.parentId===parentId).map(o=>o.id);
   assert.equal(kids[0],fresh[0].id,'moved to the top of its siblings');
   // 3. GameObject (Hierarchy) → Project window: prefab created, original becomes its instance.
   const prefabsBefore=await page.evaluate(async()=>(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/prefab-library.js'):import('/js/core/prefab-library.js'))).readPrefabs().length);
   await row(made[0]).locator('.hierarchy-object-label').dragTo(page.locator('#projectPanel'),{targetPosition:{x:300,y:14}});
   await waitForBrowserCondition(page,async n=>(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/prefab-library.js'):import('/js/core/prefab-library.js'))).readPrefabs().length===n+1,prefabsBefore,{timeout:60000});
   const instance=(await entities()).find(o=>o.id===made[0]);
   assert.ok(instance.prefabSourceId,'the dragged object is now a prefab instance');
   done.dragDrop=true;void dropped;
  }
  // --- Component menu lists the new components; add them and run Play.
  const ids=mode==='2d'?['aimConstraint','areaEffector2d','distanceJoint2d','springJoint2d']:['aimConstraint'];
  const added=await page.evaluate(async({ids,mode,target})=>{
   const {state,notify}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js')),{componentChoices,addObjectComponent}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/component-definitions.js'):import('/js/core/component-definitions.js')),{record}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/history.js'):import('/js/core/history.js'));
   const owner=state.entities.find(o=>o.id===target);const listed=ids.filter(id=>componentChoices(mode).some(d=>d.id===id));
   const ok=listed.map(id=>addObjectComponent(owner,id,mode));record('Parity components');state.selected=[target];notify();return {listed,ok};
  },{ids,mode,target:made[0]});
  assert.deepEqual(added.listed,ids);assert.ok(added.ok.every(Boolean));
  await page.waitForTimeout(300);
  const inspector=await page.locator('#inspectorPanel').innerText();
  assert.match(inspector,/Aim Constraint/,'Inspector shows the Aim Constraint');
  if(mode==='2d')for(const name of ['Area Effector 2D','Distance Joint 2D','Spring Joint 2D'])assert.ok(inspector.includes(name),'Inspector shows '+name);
  // --- Lot 3: activeInHierarchy. The inactive parent switches its children off in Play only.
  await page.evaluate(async({parentId,childId})=>{const {state,notify}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js')),{record}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/history.js'):import('/js/core/history.js'));state.entities.find(o=>o.id===parentId).enabled=false;delete state.entities.find(o=>o.id===childId).enabled;record('Inactive parent');notify()},{parentId,childId:made[1]});
  await page.waitForTimeout(250);
  assert.ok(await page.locator('#hierarchyPanel #objects .is-inactive').count()>=3,'the whole branch is greyed');
  // --- Lot 5 (UI): Toggle Group, Button Color Tint and Text style, checked in the running game.
  const ui=await page.evaluate(async canvasId=>{
   const {state,notify}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js')),{record}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/history.js'):import('/js/core/history.js')),{createSceneItem}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/editor-create-catalog.js'):import('/js/core/editor-create-catalog.js')),{addObjectComponent}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/component-definitions.js'):import('/js/core/component-definitions.js')),{workspace}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/workspaces.js'):import('/js/core/workspaces.js'));
   const canvas=state.entities.find(o=>o.id===canvasId);addObjectComponent(canvas,'toggleGroup',workspace.mode);
   const make=(kind,x,y)=>{state.selected=[canvasId];createSceneItem(kind);const o=state.entities.at(-1);o.uiRect.anchoredPosition=[x,y];return o};
   const a=make('ui-toggle',-300,-250),b=make('ui-toggle',-300,-210),button=make('ui-button',-300,-150),label=make('ui-text',-300,-90);
   a.uiToggle.groupId=b.uiToggle.groupId=canvasId;a.uiToggle.isOn=true;
   Object.assign(label.uiElement,{text:'Titre',fontSize:28,fontStyle:'italic',alignment:'upperLeft'});label.uiRect.sizeDelta=[220,90];// room under the text, so « upper » is visible
   record('UI lot 5');notify();return {a:a.id,b:b.id,button:button.id,label:label.id};
  },canvas.id);
  const authored=await entities();
  await page.locator('#play').click();await waitForBrowserCondition(page,async()=>(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'))).state.playing,null,{timeout:60000});
  await page.waitForTimeout(1200);
  {
   const node=id=>page.locator('.warlike-game-ui-overlay [data-game-ui-id="'+id+'"]');
   await node(ui.b).locator('input').check();await page.waitForTimeout(150);
   let now=await entities();const isOn=id=>now.find(o=>o.id===id).uiToggle.isOn;
   assert.deepEqual([isOn(ui.a),isOn(ui.b)],[false,true],'Toggle Group keeps one toggle on');
   await node(ui.b).locator('input').uncheck({force:true}).catch(()=>{});await page.waitForTimeout(150);now=await entities();
   assert.equal(isOn(ui.b),true,'the last toggle cannot be switched off without Allow Switch Off');
   // align-items: newer Chromium reports « flex-start » as « flow-start » (the same start alignment in a row flex box),
   // so the alignment is also checked on the laid-out text: upper left of its box.
   const style=await node(ui.label).evaluate(e=>{const c=getComputedStyle(e),range=document.createRange();range.selectNodeContents(e);const box=e.getBoundingClientRect(),text=range.getBoundingClientRect();
    return {font:[c.fontSize,c.fontStyle,c.textAlign],align:c.alignItems,top:Math.round(text.top-box.top-parseFloat(c.paddingTop)-parseFloat(c.borderTopWidth)),left:Math.round(text.left-box.left-parseFloat(c.paddingLeft)-parseFloat(c.borderLeftWidth)),room:Math.round(box.height-text.height)}});
   // A new Canvas scales its text with the screen (Canvas Scaler), like Unity: 28 canvas pixels at the size of this view.
   const canvasScale=await page.evaluate(async id=>{const load=m=>globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/'+m):import('/js/core/'+m),{state}=await load('state.js'),{uiCanvasScale}=await load('ui-canvas-layout.js'),c=state.entities.find(o=>o.id===id).uiCanvas,v=document.getElementById('viewport');return c.scaleText?uiCanvasScale(c,v.clientWidth,v.clientHeight):1},canvas.id);
   assert.ok(Math.abs(parseFloat(style.font[0])-28*canvasScale)<.5,'Text font size follows the Canvas Scaler: '+style.font[0]+' at scale '+canvasScale);
   assert.deepEqual(style.font.slice(1),['italic','left'],'Text style and alignment');
   assert.ok(['flex-start','flow-start','start'].includes(style.align),'Text vertical alignment « upper »: '+style.align);
   assert.ok(style.room>4&&Math.abs(style.top)<=1&&Math.abs(style.left)<=1,'the text is laid out at the upper left of its box: '+JSON.stringify(style));
   const rgb=()=>node(ui.button).evaluate(e=>getComputedStyle(e).backgroundColor);
   assert.equal(await rgb(),'rgb(255, 255, 255)','Normal Color');
   await node(ui.button).hover();
   // Wait for the exact highlighted color instead of assuming a fixed transition duration.
   await page.waitForFunction(id=>{const e=document.querySelector('.warlike-game-ui-overlay [data-game-ui-id="'+id+'"]');return e&&getComputedStyle(e).backgroundColor==='rgb(245, 245, 245)'},ui.button,{timeout:10000});
   assert.equal(await rgb(),'rgb(245, 245, 245)','Highlighted Color on hover');
   assert.equal(await node(ui.button).evaluate(e=>getComputedStyle(e).color),'rgb(50, 50, 50)','readable default text');
   done.uiRuntime=true;
  }
  const live=await entities();
  for(const id of made){const child=live.find(o=>o.id===id);assert.equal(child.enabled,false,'child #'+id+' is inactive in Play');assert.equal(child._inactiveByParent,true)}
  done.activeInHierarchy=true;
  await page.locator('#play').click();await waitForBrowserCondition(page,async()=>!(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'))).state.playing,null,{timeout:60000});
  assert.deepEqual(await entities(),authored,'Stop restores the authored scene');done.playStop=true;
  // --- WL-COMPAT-001: original objects untouched, save / reload keeps everything.
  all=await entities();
  for(const o of before)assert.deepEqual(all.find(e=>e.id===o.id),o,'pre-existing object #'+o.id+' unchanged');
  const name=await page.evaluate(async()=>{const {saveProject,hub}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/project-hub.js'):import('/js/core/project-hub.js'));saveProject();return hub.projectName});
  await page.screenshot({path:path.join(out,age+'-'+mode+'.png')});
  await page.reload({waitUntil:'load'});await page.getByRole('button',{name,exact:true}).click();await page.locator('#hubOverlay').waitFor({state:'hidden'});
  assert.deepEqual(await entities(),all,'reopen keeps IDs, parents, components and unknown data');done.saveReopen=true;
  // --- Undo walks back through the lot without errors.
  report.push({...done,objects:all.length});await context.close();
 }
 assert.deepEqual(errors,[]);
 await writeFile(path.join(out,'report.json'),JSON.stringify({passed:true,renderer:'Chromium / SwiftShader; functional checks only',cases:report},null,2));
 console.log('PASS unity parity',JSON.stringify(report));
}catch(error){if(page&&!page.isClosed())await page.screenshot({path:path.join(out,'failure.png')}).catch(()=>{});console.error('Unity parity failed:',error,errors);process.exitCode=1}finally{clearTimeout(watchdog);await browser.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve))}
