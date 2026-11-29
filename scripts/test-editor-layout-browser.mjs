// Real Chromium layout guard for the editor. Catches the regressions that CSS layering produced
// on 2026-11-28: crushed Inspector components, 3D-only overlays drawn over a 2D scene, the update
// notice covering the Inspector, and Blueprint nodes stacked on each other.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright';
const root=path.resolve(import.meta.dirname,'..'),output=path.join(root,'.validation-tools/editor-layout');
await mkdir(output,{recursive:true});
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.glb':'model/gltf-binary','.wasm':'application/wasm','.svg':'image/svg+xml','.jpg':'image/jpeg','.webp':'image/webp','.ogg':'audio/ogg','.wav':'audio/wav','.mp3':'audio/mpeg'};
const server=createServer(async(req,res)=>{
 const pathName=decodeURIComponent(new URL(req.url,'http://localhost').pathname),file=path.resolve(root,'.'+pathName);
 if(file!==root&&!file.startsWith(root+path.sep)){res.writeHead(403).end();return}
 const target=path.extname(file)?file:path.join(file,'index.html');
 try{res.writeHead(200,{'Content-Type':mime[path.extname(target)]||'application/octet-stream'});res.end(await readFile(target))}catch{res.writeHead(404).end()}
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
  await page.evaluate(async mode=>{const {createProject}=await import('/js/core/project-hub.js');createProject('Layout '+mode,mode);const {state,notify}=await import('/js/core/state.js');if(state.entities.length)throw Error('New project must be empty');if(mode==='3d'){const {createCleanStarterScene3d}=await import('/js/core/clean-starter-scene.js');state.entities=createCleanStarterScene3d();}else{const {defaultSceneCamera2d}=await import('/js/core/scene-camera-2d.js');state.entities=[{id:1,name:'Main Camera 2D',type:'object',x:0,y:0,w:32,h:32,color:'#8db4ce',camera2d:defaultSceneCamera2d()}];}state.nextId=Math.max(...state.entities.map(o=>o.id))+1;notify();},mode);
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
 check('no page errors',report.errors.length===0,report.errors.join(' | '));
 report.status='PASS';
}finally{
 await writeFile(path.join(output,'report.json'),JSON.stringify(report,null,2));
 await browser?.close();server.close();
}
console.log('Editor layout guard: '+report.checks.length+' checks passed.');
