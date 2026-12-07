import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
import {waitForBrowserCondition} from './browser-condition.mjs';
const root=fileURLToPath(new URL('../',import.meta.url)),output=path.join(root,'.validation-tools/reference-editor');await mkdir(output,{recursive:true});
const server=createServer(async(req,res)=>{const file=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://local').pathname));if(file!==path.resolve(root)&&!file.startsWith(root)){res.writeHead(403).end();return;}try{const target=path.extname(file)?file:path.join(file,'index.html'),mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.glb':'model/gltf-binary','.wasm':'application/wasm','.svg':'image/svg+xml','.jpg':'image/jpeg','.webp':'image/webp'};res.setHeader('Content-Type',mime[path.extname(target)]||'application/octet-stream');res.end(await readFile(target));}catch{res.writeHead(404).end();}});await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--in-process-gpu']});
let page,stage='launch';const errors=[];const mark=value=>{stage=value;console.log('Reference editor:',value);};const watchdog=setTimeout(()=>{console.error('Reference editor exceeded 240 seconds at:',stage);process.exit(1);},240000);watchdog.unref();
try{
 page=await browser.newPage({viewport:{width:1440,height:960}});page.setDefaultTimeout(30000);page.setDefaultNavigationTimeout(60000);page.on('pageerror',e=>errors.push(e.message));page.on('dialog',async d=>{errors.push('Unexpected dialog: '+d.message());await d.dismiss();});
 await page.addInitScript(()=>{if(localStorage.getItem('qa.reference.seeded'))return;const actor={id:41,name:'Ancien acteur',type:'object',x:123,y:76,w:40,h:80,color:'#66aa99',rotation:15,assetId:'legacy-asset-kept',script:'legacy-script-kept',legacyExtension:{enabled:true,value:7},sequence:{event:'start',instructions:[{type:'setVariable',key:'score',value:2},{type:'addVariable',key:'score',value:5}]}};const slot={entities:[actor],selected:[41],nextId:42,camera:{x:0,y:0,zoom:1}};localStorage.setItem('warlike.hub.projects.v1',JSON.stringify([{id:'legacy-editor',name:'Ancien projet QA',type:'2d'}]));localStorage.setItem('warlike.hub.project.legacy-editor',JSON.stringify({version:3,name:'Ancien projet QA',workspaceMode:'2d',workspaces:{'2d':slot,'3d':{...slot,entities:[],selected:[]}}}));localStorage.setItem('warlike.workspace.ui-schema.v2','done');localStorage.setItem('warlike.workspace.layout.v1',JSON.stringify({leftWidth:230,rightWidth:310,float:{}}));localStorage.setItem('warlike.projectHeight','180');localStorage.setItem('qa.reference.seeded','1');});
 const url='http://127.0.0.1:'+server.address().port;mark('boot');await page.goto(url,{waitUntil:'load'});await page.locator('body.reference-engine').waitFor();await page.getByRole('button',{name:'Ancien projet QA',exact:true}).click();await page.locator('#hubOverlay').waitFor({state:'hidden'});
 const snapshot=()=>page.evaluate(async()=>{const {state}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'));return JSON.parse(JSON.stringify(state.entities));});
 console.log('Editor opened legacy fixture');const legacy=await snapshot();assert.equal(legacy.length,1);assert.equal(legacy[0].id,41);assert.equal(legacy[0].x,123);assert.equal(legacy[0].script,'legacy-script-kept');assert.deepEqual(legacy[0].legacyExtension,{enabled:true,value:7});
 // Validate visible chrome against its actual composited background, including transparent buttons.
 const certifyControls=async(selectors,label)=>{
  const report=await page.evaluate(async selectors=>{
   const {contrastRatio}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/ui/editor-palette.js'):import('/js/ui/editor-palette.js'));
   const rgb=value=>{const m=value.match(/^rgba?\(([^)]+)\)$/);return m?m[1].split(',').map(Number):null};
   const hex=rgb=>'#'+rgb.slice(0,3).map(n=>Math.round(n).toString(16).padStart(2,'0')).join('');
   const blend=(front,back)=>{const a=front[3]??1;return front.slice(0,3).map((v,i)=>v*a+back[i]*(1-a))};
   const background=node=>{const chain=[];for(let n=node;n;n=n.parentElement){const c=rgb(getComputedStyle(n).backgroundColor);if(c)chain.unshift(c)}return chain.reduce((b,c)=>blend(c,b),[255,255,255])};
   const nodes=[...new Set(selectors.flatMap(s=>[...document.querySelectorAll(s)]))].filter(n=>n.getClientRects().length&&getComputedStyle(n).visibility==='visible'&&!n.disabled&&n.getAttribute('aria-disabled')!=='true');
   return {count:nodes.length,failures:nodes.flatMap(n=>{const fg=rgb(getComputedStyle(n).color),bg=background(n);if(!fg)return [{text:n.textContent.slice(0,60),reason:'Unsupported color'}];const ratio=contrastRatio(hex(blend(fg,bg)),hex(bg));return ratio>=4.5?[]:[{text:n.textContent.slice(0,60),fg:hex(fg),bg:hex(bg),ratio}];})};
  },selectors);
  assert.ok(report.count>0,label+' must inspect real visible controls');assert.deepEqual(report.failures,[],label+' contrast');
 };
 const chromeTargets=['#sceneTab','#gameTab','#properties .inspector-add-component>summary','#properties .inspector-add-component>button','#editorThemeDefault','#editorScaleDown','#editorScaleUp','#editorScaleReset'];
 // Check computed foreground/background pairs after the real theme change handler.
 mark('theme contrast on legacy project');
 const themes=await page.evaluate(async()=>{
  const {editorThemePresets}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/ui/editor-palette.js'):import('/js/ui/editor-palette.js'));return Object.keys(editorThemePresets);
 });
 await page.locator('#editorAppearance > summary').click();
 for(const theme of themes){
  await page.locator('#editorThemePreset').selectOption(theme);
  const swatches=await page.locator('#editorSwatches button').evaluateAll(nodes=>nodes.map(n=>{
   const computed=getComputedStyle(n).backgroundColor;
   const channels=computed.match(/[\d.]+/g);
   if(!channels||channels.length<3)throw new Error('Unrecognized swatch background: '+computed+' for '+n.dataset.color);
   return {expected:n.dataset.color,actual:'#'+channels.slice(0,3).map(v=>Math.round(Number(v)).toString(16).padStart(2,'0')).join('')};
  }));
  assert.equal(swatches.length,8);for(const swatch of swatches)assert.equal(swatch.actual,swatch.expected,theme+' accent swatch');
  const colorData=await page.evaluate(()=>{
   const hex=css=>'#'+css.match(/[\d.]+/g).slice(0,3).map(v=>Math.round(Number(v)).toString(16).padStart(2,'0')).join('');
   return [...document.querySelectorAll('#editorThemePreview [data-color],#properties .warlike-color-swatch')].map(n=>({expected:n.dataset.color,actual:hex(getComputedStyle(n).backgroundColor),label:n.title}));
  });
  assert.ok(colorData.length>=6,'theme preview must expose actual color data');
  for(const sample of colorData)assert.equal(sample.actual,sample.expected,theme+' '+sample.label);
  const mismatch=await page.locator('.editor-appearance-menu input[type=color][data-color]').evaluateAll(nodes=>nodes.filter(n=>n.value!==n.dataset.color).map(n=>n.id));
  assert.deepEqual(mismatch,[],theme+' color input value synchronization');

  const failures=await page.evaluate(async()=>{
   const {contrastRatio}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/ui/editor-palette.js'):import('/js/ui/editor-palette.js'));
   const hex=color=>'#'+color.match(/[\d.]+/g).slice(0,3).map(v=>Math.round(Number(v)).toString(16).padStart(2,'0')).join('');
   const targets=['#play','#hubSave','#hierarchyPanel .panel-title','#inspectorPanel .panel-title','#projectPanel .project-header','#hierarchyPanel input','#projectPanel input[type="search"]','#properties input:not([type=checkbox]):not([type=radio]):not([type=color]):not([type=range])','#properties select','#properties textarea','#viewport button'];
   return targets.flatMap(selector=>[...document.querySelectorAll(selector)].filter(n=>n.getClientRects().length).flatMap(n=>{
    const style=getComputedStyle(n);if(style.backgroundColor==='rgba(0, 0, 0, 0)')return [];
    const ratio=contrastRatio(hex(style.color),hex(style.backgroundColor));return ratio>=4.5?[]:[{selector,text:n.textContent.slice(0,60),color:style.color,background:style.backgroundColor,ratio}];
   }));
  });
  assert.deepEqual(failures,[],theme+' must keep controls readable');
  await certifyControls(chromeTargets,'2D '+theme);
  await page.screenshot({path:path.join(output,'theme-2d-'+theme+'.png')});
  assert.deepEqual(await snapshot(),legacy,'theme changes must not rewrite a legacy scene');
 }
 await page.locator('#editorThemePreset').selectOption('scifi');
 await page.locator('#editorSwatches button[data-color="#ef709e"]').click();
 assert.equal(await page.locator('#editorThemePreset').inputValue(),'custom');
 assert.equal(await page.locator('#editorAccentColor').inputValue(),'#ef709e');
 await page.locator('#editorThemeDefault').click();
 assert.equal(await page.locator('#editorThemePreset').inputValue(),'graphite');
 assert.equal(await page.locator('#editorAccentColor').inputValue(),'#4a8ad8','« Unity 6 · Sombre » accent');
 assert.equal(await page.locator('html').getAttribute('data-warlike-design'),'classic');
 await page.locator('#editorAppearance > summary').click();
 const dimensions=await page.evaluate(()=>{const r=s=>{const x=document.querySelector(s).getBoundingClientRect();return {x:x.x,y:x.y,width:x.width,height:x.height};};return {scene:r('#viewport'),hierarchy:r('#hierarchyPanel'),inspector:r('#inspectorPanel'),project:r('#projectPanel'),assets:r('#visualPackItems'),play:r('#play'),vw:innerWidth,vh:innerHeight};});assert.equal(dimensions.hierarchy.width,230);assert.equal(dimensions.inspector.width,310);assert.equal(dimensions.project.height,180);assert.ok(dimensions.assets.height>=70,'Project should show assets, not just toolbars');assert.ok(dimensions.scene.height>dimensions.vh*.55);assert.ok(Math.abs(dimensions.play.x+dimensions.play.width/2-dimensions.vw/2)<50);await page.screenshot({path:path.join(output,'editor-legacy-2d.png')});
 mark('open graph');await page.locator('#openBlueprint').click();assert.deepEqual(await snapshot(),legacy,'opening the new workspace must not convert an old sequence');await page.getByRole('button',{name:'Créer le graphe',exact:true}).click();await page.locator('.bp-node-v2').nth(2).waitFor();
 // A right-click creates a node where requested, rather than inserting into a hidden chain.
 await page.locator('.bp-canvas').click({button:'right',position:{x:360,y:430}});await page.getByRole('searchbox',{name:'Rechercher une action Blueprint'}).fill('Afficher un message');await page.locator('.bp-context-actions button').first().click();
 console.log('Palette created a node');const added=await page.locator('.bp-node-v2').last().getAttribute('data-node-id');assert.notEqual(added,'action2');
 const out=page.locator('[data-node-id="action2"] .bp-output-port'),input=page.locator(`[data-node-id="${added}"] .bp-input-port`);const a=await out.boundingBox(),b=await input.boundingBox();await page.mouse.move(a.x+a.width/2,a.y+a.height/2);await page.mouse.down();await page.mouse.move(b.x+b.width/2,b.y+b.height/2,{steps:12});await page.mouse.up();
 await page.waitForFunction(()=>document.querySelector('.bp-graph-validation')?.textContent.includes('Graphe valide'));console.log('Dragged connection is valid');
 const board=page.locator('.bp-canvas');await board.evaluate(n=>n.scrollTo(180,120));await page.locator('.bp-node-v2').last().click();await page.getByRole('textbox',{name:'Commentaire du nœud',exact:true}).fill('Cadrage conservé');await page.getByRole('textbox',{name:'Commentaire du nœud',exact:true}).press('Tab');assert.ok(await board.evaluate(n=>n.scrollLeft)>=175);
 mark('compile');await page.getByRole('button',{name:'⚙ Compiler',exact:true}).click();await page.getByText(/Compilation réussie/).waitFor();await page.screenshot({path:path.join(output,'blueprint-graph.png')});mark('simulate in Blueprint');await page.getByRole('button',{name:'▶ Simuler',exact:true}).click();await waitForBrowserCondition(page,async()=>{const {sequenceRuntime}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/logic-sequences.js'):import('/js/core/logic-sequences.js'));return sequenceRuntime.globals.score===7;},null,{timeout:60000});assert.ok(await page.locator('.bp-debug-controls').isVisible());await page.getByRole('button',{name:'■ Arrêter',exact:true}).click();await page.locator('#blueprintClose').click();
 await page.locator('#play').click();await waitForBrowserCondition(page,async()=>{const {sequenceRuntime}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/logic-sequences.js'):import('/js/core/logic-sequences.js'));return sequenceRuntime.globals.score===7;},null,{timeout:60000});await page.locator('#editorPause').click();assert.equal(await page.evaluate(async()=>{const {gameSession}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/game-session.js'):import('/js/core/game-session.js'));return gameSession.phase;}),'paused');assert.equal(await page.getByRole('dialog',{name:'Menu de la partie',exact:true}).isVisible(),false,'Unity: editor Pause freezes the frame without the game menu');await page.locator('#editorPause').click();await page.evaluate(async()=>{const {setGamePhase}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/game-session.js'):import('/js/core/game-session.js'));setGamePhase('paused')});await page.getByRole('dialog',{name:'Menu de la partie',exact:true}).waitFor({state:'visible'});assert.ok(await page.locator('#viewport > #gameFlowUi').count(),'the game pause menu belongs to the Game view');await page.evaluate(async()=>{const {setGamePhase}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/game-session.js'):import('/js/core/game-session.js'));setGamePhase('playing')});await page.locator('#play').click();
 console.log('Blueprint executed and simulation paused/resumed');const authored=await snapshot();for(const key of ['id','x','y','w','h','rotation','assetId','script','legacyExtension'])assert.deepEqual(authored[0][key],legacy[0][key]);
 mark('create modern 3D');const modern=await page.evaluate(async()=>{const {createProject,saveProject}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/project-hub.js'):import('/js/core/project-hub.js'));const {state}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'));const id=createProject('Projet récent 3D QA','3d');if(state.entities.length)throw Error('New project must be empty');state.entities.push({id:1,name:'Objet créé explicitement',type:'object',x:0,y:0,w:32,h:32,color:'#778899',legacyExtension:{keep:'new-project'}});state.nextId=2;saveProject();return {id,entities:JSON.parse(JSON.stringify(state.entities))};});assert.ok(modern.entities.length>0);await page.waitForFunction(()=>document.body.dataset.workspace==='3d'&&!document.querySelector('#canvas3d').hidden&&document.querySelector('#canvas').hidden&&document.querySelector('#workspace3d').classList.contains('active')&&!document.querySelector('#workspace3d').disabled&&document.querySelector('#workspace2d').disabled);await page.locator('#canvas3d').waitFor({state:'visible'});await page.screenshot({path:path.join(output,'editor-current-3d.png')});
 mark('theme contrast in 3D');await page.locator('#editorAppearance > summary').click();
 for(const theme of themes){await page.locator('#editorThemePreset').selectOption(theme);await certifyControls(chromeTargets,'3D '+theme);await page.screenshot({path:path.join(output,'theme-3d-'+theme+'.png')});assert.deepEqual(await snapshot(),modern.entities,'3D theme must preserve authored objects');}
 await page.locator('#editorThemePreset').selectOption('graphite');await page.locator('#editorAppearance > summary').click();
 mark('reload modern 3D');await page.reload({waitUntil:'load'});await page.getByRole('button',{name:'Projet récent 3D QA',exact:true}).click();await page.locator('#hubOverlay').waitFor({state:'hidden'});assert.deepEqual(await snapshot(),modern.entities,'new 3D project must reopen without changing authored objects');await page.locator('#canvas3d').waitFor({state:'visible'});assert.equal(await page.locator('body').getAttribute('data-workspace'),'3d');
 await page.locator('#hubOpen').click();await page.getByRole('button',{name:'Ancien projet QA',exact:true}).click();await page.locator('#hubOverlay').waitFor({state:'hidden'});assert.deepEqual(await snapshot(),authored,'old project must retain its edited graph and all authored data');await page.locator('#canvas').waitFor({state:'visible'});assert.equal(await page.locator('body').getAttribute('data-workspace'),'2d');await page.locator('#hubSave').click();
 mark('portable archive');await page.locator('#hubOpen').click();const download=page.waitForEvent('download');await page.locator('#hubBackupAll').click();const archive=JSON.parse(await readFile(await(await download).path(),'utf8'));assert.equal(archive.projects.length,2);const saved=archive.projects.find(p=>p.meta.id==='legacy-editor').scene;assert.deepEqual(saved.workspaces['2d'].entities,authored,'portable archive retains the legacy scene');
 mark('compact layout');await page.setViewportSize({width:900,height:760});await page.locator('#hubClose').click();assert.ok(await page.locator('#compactPanelNav').isVisible());await page.locator('#compactPanelNav [data-compact-panel="inspector"]').click();assert.ok(await page.locator('#inspectorPanel').isVisible());assert.deepEqual(errors,[]);console.log('PASS: old and new projects, authored data, portable archive, graph drag connection/compile/Play, pause, saved layout and compact panels',dimensions);
}catch(error){if(page){await page.screenshot({path:path.join(output,'failure.png')}).catch(()=>{});console.error('Browser errors:',errors,'Body:',(await page.locator('body').innerText()).slice(-6000));}throw error;}finally{stage='shutdown';await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));clearTimeout(watchdog);}
