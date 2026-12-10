// Real Chromium layout guard for the editor. Catches the regressions that CSS layering produced
// on 2026-11-28: crushed Inspector components, 3D-only overlays drawn over a 2D scene, the update
// notice covering the Inspector, and Blueprint nodes stacked on each other.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright';
import {waitForBrowserCondition} from './browser-condition.mjs';
const root=path.resolve(import.meta.dirname,'..'),output=path.join(root,'.validation-tools/editor-layout');
await mkdir(output,{recursive:true});
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.glb':'model/gltf-binary','.wasm':'application/wasm','.svg':'image/svg+xml','.jpg':'image/jpeg','.webp':'image/webp','.ogg':'audio/ogg','.wav':'audio/wav','.mp3':'audio/mpeg'};
const server=createServer(async(req,res)=>{
 const pathName=decodeURIComponent(new URL(req.url,'http://localhost').pathname),file=path.resolve(root,'.'+pathName);
 if(file!==root&&!file.startsWith(root+path.sep)){res.writeHead(403).end();return}
 const target=path.extname(file)?file:path.join(file,'index.html');
 let fileBody;try{fileBody=await readFile(target)}catch{res.writeHead(404).end();return}res.writeHead(200,{'Content-Type':mime[path.extname(target)]||'application/octet-stream'});res.end(fileBody)
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
let browser;const report={status:'FAIL',checks:[],errors:[]};
const check=(name,ok,detail='')=>{report.checks.push({name,ok,detail});assert.ok(ok,name+(detail?' — '+detail:''));};
const overlap=(a,b)=>a&&b?Math.max(0,Math.min(a.right,b.right)-Math.max(a.left,b.left))*Math.max(0,Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)):0;
try{
 browser=await chromium.launch({headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--in-process-gpu']});
 const origin='http://127.0.0.1:'+server.address().port;let page;
 for(const mode of ['2d','3d']){
  // Fresh profile per mode: the editor reopens the last project on reload, which skips the Hub.
  page=await (await browser.newContext({viewport:{width:1440,height:900}})).newPage();
  page.on('pageerror',error=>report.errors.push(mode+': '+error.message));
  await page.goto(origin,{waitUntil:'load'});await page.locator('body.reference-engine').waitFor();
  await page.evaluate(async mode=>{const {createProject}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/project-hub.js'):import('/js/core/project-hub.js'));createProject('Layout '+mode,mode);const {state,notify}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'));if(state.entities.length)throw Error('New project must be empty');if(mode==='3d'){const {createCleanStarterScene3d}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/clean-starter-scene.js'):import('/js/core/clean-starter-scene.js'));state.entities=createCleanStarterScene3d();}else{const {defaultSceneCamera2d}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/scene-camera-2d.js'):import('/js/core/scene-camera-2d.js'));state.entities=[{id:1,name:'Main Camera 2D',type:'object',x:0,y:0,w:32,h:32,color:'#8db4ce',camera2d:defaultSceneCamera2d()}];}state.nextId=Math.max(...state.entities.map(o=>o.id))+1;notify();},mode);
  await page.locator('#hubClose').click();
  await page.locator('#hubOverlay').waitFor({state:'hidden'});
  // Select the exact hierarchy control and wait for the asynchronous preview.
  const cameraName=mode==='2d'?'Main Camera 2D':'Main Camera';
  await page.getByRole('button',{name:'Sélectionner '+cameraName,exact:true}).click();
  await page.waitForFunction(()=>document.querySelector('#properties > .inspector-component'),null,{timeout:30000});
  if(mode==='3d')await page.waitForFunction(()=>{
   const canvas=document.querySelector('.warlike-camera-frame-preview');
   return canvas&&!canvas.hidden&&getComputedStyle(canvas).display!=='none'&&canvas.getBoundingClientRect().height>0;
  },null,{timeout:30000});
  const layout=await page.evaluate(()=>{
   const rect=e=>{if(!e)return null;const r=e.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height};};
   const visible=e=>e&&getComputedStyle(e).display!=='none'&&e.getBoundingClientRect().height>0;
   const components=[...document.querySelectorAll('#properties > .inspector-component')].map(e=>({name:e.querySelector('summary')?.textContent.trim().slice(0,30),height:e.getBoundingClientRect().height,summary:e.querySelector('summary')?.getBoundingClientRect().height||0}));
   const preview=document.querySelector('.warlike-camera-frame-preview'),options=[...document.querySelectorAll('#viewport > div')].find(d=>/Aligner X/.test(d.textContent));
   const props=document.getElementById('properties'),transform=props?.querySelector(':scope>.inspector-component>summary'),title=document.querySelector('#hierarchyPanel .panel-title'),tilemap=document.querySelector('.warlike-tilemap-toolbar'),viewport=document.getElementById('viewport');
   return {components,preview:visible(preview),options:visible(options),notice:rect(document.querySelector('.warlike-update-notice')),inspector:rect(props),
    transform:rect(transform),header:rect(props?.querySelector('.inspector-object')),titleOverflow:title?title.scrollWidth-title.clientWidth:0,
    pager:rect(document.querySelector('.free-asset-pager')),footer:rect(document.querySelector('.warlike-status-footer')),workspace:rect(document.querySelector('.workspace')),
    tilemap:visible(tilemap)?rect(tilemap):null,viewport:rect(viewport),orientation:visible(document.getElementById('sceneOrientationGizmo')),step:!!document.getElementById('editorStep'),
    toggles:['sceneGizmosToggle','sceneGridToggle'].every(id=>visible(document.getElementById(id))),rows:[...(props?.querySelectorAll('.inspector-vector-row')||[])].map(r=>Math.round(r.getBoundingClientRect().height))};
  });
  check(mode+': Inspector lists components',layout.components.length>0,JSON.stringify(layout.components.length));
  for(const c of layout.components)check(mode+': component "'+c.name+'" not crushed',c.height>=Math.max(24,c.summary-1),'height '+c.height.toFixed(1)+', header '+c.summary.toFixed(1));
  if(mode==='2d'){check('2d: no 3D camera preview over the scene',!layout.preview);check('2d: no 3D option bar over the scene',!layout.options);}
  else check('3d: camera preview shown for the selected camera',layout.preview);
  check(mode+': Transform visible without scrolling (Unity-density header)',layout.transform&&layout.transform.bottom<=layout.inspector.bottom&&layout.header.height<=260,'header '+layout.header?.height.toFixed(0)+' px, Transform at '+layout.transform?.top.toFixed(0));
  check(mode+': Hierarchy title not clipped',layout.titleOverflow<=0,'overflow '+layout.titleOverflow+' px');
  check(mode+': status bar does not overlap the workspace',layout.footer.top>=layout.workspace.bottom-1,'footer '+layout.footer.top.toFixed(0)+' < workspace '+layout.workspace.bottom.toFixed(0));
  check(mode+': Project pager fully visible',!layout.pager||layout.pager.bottom<=layout.footer.top+1,'pager bottom '+layout.pager?.bottom.toFixed(0));
  check(mode+': no Tilemap bar over the Scene view',!layout.tilemap||overlap(layout.tilemap,layout.viewport)<1);
  check(mode+': Step button present',layout.step);
  check(mode+': orientation gizmo only in 3D',layout.orientation===(mode==='3d'));
  check(mode+': Gizmos and Grille toggles available',layout.toggles);
  check(mode+': Transform rows share one height (Unity row layout)',layout.rows.length>=3&&Math.max(...layout.rows)-Math.min(...layout.rows)<=2,'rows '+layout.rows.join(','));
  check(mode+': update notice does not cover the Inspector',overlap(layout.notice,layout.inspector)<1,'overlap '+overlap(layout.notice,layout.inspector).toFixed(0)+' px²');
  await page.screenshot({path:path.join(output,'editor-'+mode+'.png')});
  // Interface guard (2026-11-30): Add Component popup readable, inside the window and usable
  // from the keyboard; counts use the right plural. Runs at desktop, narrow and phone widths.
  for(const [width,height] of [[1440,900],[1100,700],[390,800]]){
   const size=width+'px';await page.setViewportSize({width,height});await page.waitForTimeout(300);
   if(width<1200)await page.locator('button:visible',{hasText:'Inspecteur'}).last().click();
   const opener=page.locator('#objectComponentBrowser>summary');await opener.scrollIntoViewIfNeeded();await opener.click();
   await page.keyboard.type('rigid');await page.waitForTimeout(250);
   const picker=await page.evaluate(()=>{
    const popup=document.querySelector('body>.unity-component-popup'),heading=popup.querySelector('.component-browser-current'),list=popup.querySelector('.component-browser-results');
    const rgb=value=>(value.match(/[\d.]+/g)||[]).slice(0,3).map(Number),lum=c=>{const [r,g,b]=c.map(v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4});return .2126*r+.7152*g+.0722*b};
    const a=lum(rgb(getComputedStyle(heading).color)),b=lum(rgb(getComputedStyle(popup).backgroundColor)),r=popup.getBoundingClientRect();
    return {contrast:(Math.max(a,b)+.05)/(Math.min(a,b)+.05),inside:r.top>=0&&r.left>=0&&r.bottom<=innerHeight&&r.right<=innerWidth,list:list.getBoundingClientRect().height,fits:list.scrollHeight<=list.clientHeight+1,
     trail:popup.querySelector('.component-browser-current')?.textContent||'',first:popup.querySelector('.component-browser-option strong')?.textContent||'',hint:popup.querySelector('.component-browser-hint').textContent};
   });
   check(mode+' '+size+': search heading readable (WCAG AA)',picker.contrast>=4.5,'contrast '+picker.contrast.toFixed(2));
   check(mode+' '+size+': Add Component popup inside the window',picker.inside);
   check(mode+' '+size+': result list shows every match or at least 200 px',picker.fits||picker.list>=200,'list '+picker.list.toFixed(0)+' px');
   check(mode+' '+size+': the band reads « Search » while searching (Unity)',picker.trail==='Search',picker.trail);
   check(mode+' '+size+': best name match listed first',picker.first.startsWith('Rigidbody'),picker.first);
   check(mode+' '+size+': search hint explains the keyboard',/^\d+ résultats? · Entrée/.test(picker.hint),picker.hint);
   if(width===1440){
    await page.keyboard.press('ArrowDown');await page.keyboard.press('ArrowDown');await page.keyboard.press('ArrowUp');
    check(mode+': arrow keys move through the results',(await page.evaluate(()=>document.activeElement?.querySelector('strong')?.textContent||'')).startsWith('Rigidbody'));
    await page.keyboard.press('ArrowUp');
    check(mode+': ArrowUp on the first result returns to the search field',await page.evaluate(()=>document.activeElement?.classList.contains('unity-component-search')));
    await page.keyboard.press('Enter');await page.waitForTimeout(400);
    const key=mode==='3d'?'rigidbody3d':'rigidbody2d';
    const added=await page.evaluate(async key=>{const {state,notify}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'));const {removeObjectComponent}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/component-definitions.js'):import('/js/core/component-definitions.js'));const owner=state.entities.find(o=>state.selected.includes(o.id)),present=!!owner?.[key],hidden=document.querySelector('body>.unity-component-popup')?.hidden!==false;
     // Leave the scene as authored for the following checks.
     for(const id of [key,key.replace('rigidbody','collider')])if(owner?.[id])removeObjectComponent(owner,id);notify();return {present,hidden}},key);
    check(mode+': Enter adds the best match and closes the popup',added.present&&added.hidden,JSON.stringify(added));
   }else await page.keyboard.press('Escape');
   if(width<1200)await page.locator('button:visible',{hasText:'Hiérarchie'}).last().click();
   const labels=await page.evaluate(async()=>{const {state}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'));return {total:document.querySelector('.unity-hierarchy-total')?.textContent||'',count:state.entities.length,extensions:document.querySelector('.inspector-extensions-toggle')?.textContent||''}});
   check(mode+' '+size+': object count uses the right plural',labels.total===labels.count+(labels.count>1?' objets':' objet'),labels.total);
   check(mode+' '+size+': no redundant Extensions group',!labels.extensions,labels.extensions);
   check(mode+' '+size+': no redundant object action buttons',await page.locator('#properties .inspector-object-actions').count()===0,'');
   await page.screenshot({path:path.join(output,'interface-'+mode+'-'+width+'.png')});
  }
  await page.setViewportSize({width:1440,height:900});await page.waitForTimeout(300);
  // Blueprint: a new node never lands on an existing one.
  await page.locator('button:visible:has-text("Blueprint")').first().click();await page.waitForTimeout(1200);
  await page.getByText('Nouveau déclencheur').click();await page.waitForTimeout(600);
  await page.locator('button:visible:has-text("Condition")').first().click();await page.waitForTimeout(600);
  // Build the third node explicitly: a new behavior no longer installs a message action.
  await page.getByRole('button',{name:'＋ Action',exact:true}).click();await page.waitForTimeout(600);
  const nodes=await page.evaluate(()=>[...document.querySelectorAll('.bp-node-v2')].map(n=>{const r=n.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom};}));
  let worst=0;for(let i=0;i<nodes.length;i++)for(let j=i+1;j<nodes.length;j++)worst=Math.max(worst,overlap(nodes[i],nodes[j]));
  check(mode+': blueprint nodes do not overlap',nodes.length>=3&&worst<1,nodes.length+' nodes, overlap '+worst.toFixed(0)+' px²');
  await page.screenshot({path:path.join(output,'blueprint-'+mode+'.png')});
 }
 // Empty scene and empty filter: the Hierarchy always offers the next action.
 page=await (await browser.newContext({viewport:{width:1440,height:900}})).newPage();
 page.on('pageerror',error=>report.errors.push('empty: '+error.message));
 await page.goto(origin,{waitUntil:'load'});await page.locator('body.reference-engine').waitFor();
 await page.evaluate(async()=>{const {createProject}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/project-hub.js'):import('/js/core/project-hub.js'));createProject('Layout vide','2d');const {state,notify}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'));if(state.entities.length)throw Error('New project must be empty');notify()});
 await page.locator('#hubClose').click();await page.locator('#hubOverlay').waitFor({state:'hidden'});
 const create=page.locator('#objects .unity-hierarchy-empty-action');
 check('empty scene: one create action offered',await create.count()===1&&/Créer un GameObject/.test(await create.textContent()));
 check('empty scene: count reads "0 objet"',await page.locator('.unity-hierarchy-total').textContent()==='0 objet');
 await create.click();await waitForBrowserCondition(page,async()=>(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'))).state.entities.length===1,null,{timeout:60000});
 check('empty scene: the action creates one GameObject',await page.locator('#objects .unity-hierarchy-empty-action').count()===0);
 check('one object: count reads "1 objet"',await page.locator('.unity-hierarchy-total').textContent()==='1 objet');
 await page.locator('#hierarchySearch').fill('zzz-aucun');await page.waitForTimeout(300);
 const clear=page.locator('#objects .unity-hierarchy-empty-action');
 check('empty filter: clear action offered',await clear.count()===1&&/Effacer le filtre/.test(await clear.textContent()));
 await clear.click();await page.waitForTimeout(300);
 check('empty filter: clearing shows the objects again',await page.locator('#hierarchySearch').inputValue()===''&&await page.locator('#objects .unity-hierarchy-row').count()===1);
 const tooltip=await page.evaluate(()=>{const e=document.querySelector('#studioProjectName');return [e.title,e.textContent]});
 check('project name tooltip carries the full label',tooltip[0]===tooltip[1]&&tooltip[0].includes('Layout vide'),tooltip[0]);
 await page.screenshot({path:path.join(output,'interface-empty.png')});
 check('no page errors',report.errors.length===0,report.errors.join(' | '));
 report.status='PASS';
}finally{
 await writeFile(path.join(output,'report.json'),JSON.stringify(report,null,2));
 await browser?.close();server.close();
}
console.log('Editor layout guard: '+report.checks.length+' checks passed.');
