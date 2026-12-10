// Component access audit, in a real browser (Chromium), 2D and 3D.
// For every entry of Add Component (as the user sees it, category by category):
//  1. creation from the editor  — picked in Add Component on a new GameObject;
//  2. Inspector                  — a card appears, with controls that can be used, and editing one changes the data;
//  3. save and reopen            — the component data is identical after saveProject + openProject;
//  4. Play and Stop              — the scene is restored exactly at Stop;
//  5. Web export                 — the exported game definition still carries the component.
// Scene View manipulation is checked per tool in its own browser test (gizmos, colliders, sockets, placement…).
// The audit only reads and reports: it never changes the engine. Report: .validation-tools/component-access/.
import {createServer} from 'node:http';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import {launch} from './ws-export-browser.mjs';

const root=path.resolve(import.meta.dirname,'..'),output=path.join(root,'.validation-tools/component-access');
await mkdir(output,{recursive:true});
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.wasm':'application/wasm','.svg':'image/svg+xml','.glb':'model/gltf-binary','.webp':'image/webp'};
const server=createServer(async(req,res)=>{
 const pathname=decodeURIComponent(new URL(req.url,'http://local').pathname),file=path.resolve(root,'.'+pathname);
 if(file!==root&&!file.startsWith(root+path.sep)){res.writeHead(403).end();return}
 const target=path.extname(file)?file:path.join(file,'index.html');
 try{const data=await readFile(target);if(res.destroyed)return;res.writeHead(200,{'Content-Type':mime[path.extname(target)]||'application/octet-stream'});res.end(data)}catch(error){if(res.destroyed)return;if(res.headersSent){res.destroy(error);return}res.writeHead(['ENOENT','ENOTDIR','EISDIR'].includes(error.code)?404:500).end()}
});
await new Promise(done=>server.listen(0,'127.0.0.1',done));
const PRELUDE="const L=p=>globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/'+p):import('/js/'+p);";
const run=(page,body,arg=null)=>page.evaluate(new Function('arg',`return (async()=>{${PRELUDE}${body}})()`),arg);
async function until(page,body,timeout=60000){const end=Date.now()+timeout;for(;;){if(await run(page,body))return;if(Date.now()>end)throw Error('Attente dépassée : '+body.slice(0,120));await page.waitForTimeout(80)}}
const only=process.argv.find(a=>a.startsWith('--only='))?.slice(7).split(',')||null;
const modes=process.argv.find(a=>a.startsWith('--modes='))?.slice(8).split(',')||['2d','3d'];
const report={test:'component-access-audit',date:new Date().toISOString(),modes:{},summary:{},errors:[]};

// Every option of Add Component, by walking its categories like a user (home → category → sub-category).
async function menuOptions(page){
 await page.locator('#objectComponentBrowser>summary').click();await page.waitForTimeout(120);
 const options=await page.evaluate(async()=>{
  const popup=document.querySelector('body>.unity-component-popup:not([hidden])');if(!popup)return [];
  const list=popup.querySelector('.component-browser-results'),back=()=>popup.querySelector('.component-browser-back');
  const found=new Map(),frame=()=>new Promise(r=>requestAnimationFrame(()=>r()));
  async function walk(trail){
   for(const o of list.querySelectorAll('button.component-browser-option'))if(!found.has(o.dataset.componentId))found.set(o.dataset.componentId,{id:o.dataset.componentId,name:o.querySelector('strong')?.textContent||'',path:trail.join(' › '),disabled:o.disabled,tag:o.querySelector('.component-browser-tag')?.textContent||''});
   const folders=[...list.querySelectorAll('button.component-browser-folder:not(.component-browser-new-script)')].map(f=>f.querySelector('.component-browser-folder-name')?.textContent||'');
   for(const name of folders){
    const folder=[...list.querySelectorAll('button.component-browser-folder')].find(f=>f.querySelector('.component-browser-folder-name')?.textContent===name);if(!folder)continue;
    folder.click();await frame();await walk([...trail,name]);back()?.click();await frame();
   }
  }
  await walk([]);return [...found.values()];
 });
 await page.keyboard.press('Escape');await page.keyboard.press('Escape');await page.waitForTimeout(80);
 return options;
}

let browser;
try{
 browser=await launch();
 const page=await (await browser.newContext({viewport:{width:1440,height:960}})).newPage();page.setDefaultTimeout(30000);
 globalThis.__auditPage=page;let pageErrors=[];page.on('pageerror',e=>pageErrors.push(e.message));page.on('dialog',d=>d.accept());
 await page.goto('http://127.0.0.1:'+server.address().port,{waitUntil:'load'});await page.locator('body.reference-engine').waitFor();
 for(const mode of modes){
  const projectId=await run(page,`const [{createProject},{state,notify}]=await Promise.all([L('core/project-hub.js'),L('core/state.js')]);const id=createProject('Audit composants '+arg,arg);
   state.entities.splice(0,state.entities.length,{id:1,name:'Probe',type:'object',x:0,y:0,w:64,h:64,depth3d:64,elevation3d:0,color:'#8090a0'});state.nextId=2;state.selected=[1];notify();return id`,mode);
  if(await page.locator('#hubOverlay').isVisible())await page.locator('#hubClose').click();
  await page.waitForTimeout(300);
  let options=await menuOptions(page);
  if(only)options=options.filter(o=>only.includes(o.id));
  const rows=[];let nextId=10;
  for(const option of options){
   // « .NET local » components run with the local C# runtime only: Play Web and the Web export refuse them by design.
   const row={id:option.id,name:option.name,menu:option.path,dotnet:/\.NET local/.test(option.tag),created:false,keys:[],card:false,controls:0,edited:null,saved:null,playStop:null,exported:null,notes:[]};rows.push(row);
   const id=nextId++;pageErrors=[];
   try{
    await run(page,`const {state,notify}=await L('core/state.js');state.entities.push({id:arg,name:'C '+arg,type:'object',x:(arg%12)*80,y:Math.floor(arg/12)*80,w:64,h:64,depth3d:64,elevation3d:0,color:'#8090a0'});state.nextId=arg+1;state.selected=[arg];notify()`,id);
    await page.waitForTimeout(60);
    const before=await run(page,`const {state}=await L('core/state.js');return JSON.parse(JSON.stringify(state.entities.find(e=>e.id===arg)))`,id);
    const cardsBefore=await page.evaluate(()=>[...document.querySelectorAll('#properties>.inspector-component')].map(c=>(c.dataset.componentTitle||c.querySelector(':scope>summary')?.textContent||'').trim()));
    await page.locator('#objectComponentBrowser>summary').click();await page.waitForTimeout(80);
    const search=page.locator('body>.unity-component-popup:not([hidden]) .unity-component-search');
    await search.fill(option.name);await page.waitForTimeout(80);
    const button=page.locator(`body>.unity-component-popup:not([hidden]) button.component-browser-option[data-component-id="${option.id}"]`).first();
    if(!await button.count()){row.notes.push('introuvable par la recherche « '+option.name+' »');await page.keyboard.press('Escape');await page.keyboard.press('Escape');continue}
    if(await button.isDisabled()){row.notes.push('désactivé dans Add Component');await page.keyboard.press('Escape');await page.keyboard.press('Escape');continue}
    await button.click();await page.waitForTimeout(200);
    const after=await run(page,`const {state}=await L('core/state.js');return JSON.parse(JSON.stringify(state.entities.find(e=>e.id===arg)))`,id);
    row.keys=Object.keys(after).filter(k=>JSON.stringify(after[k])!==JSON.stringify(before[k]));
    row.created=row.keys.length>0;
    if(!row.created){row.notes.push('aucune donnée ajoutée');continue}
    // Inspector: the card of this component and what can be used in it.
    const card=await page.evaluate(({id,name,keys,before})=>{
     const cards=[...document.querySelectorAll('#properties>.inspector-component')];
     const title=c=>(c.dataset.componentTitle||c.querySelector(':scope>summary')?.textContent||'').trim();
     const added=cards.filter(c=>!before.includes(title(c)));
     const el=cards.filter(c=>c.dataset.componentKey===id||title(c)===name).at(-1)||added.at(-1)||cards.filter(c=>title(c)&&name.startsWith(title(c))).at(-1)||cards.filter(c=>title(c).startsWith(name)).at(-1)||cards.filter(c=>keys.includes(c.dataset.componentKey)).at(-1);if(!el)return {found:false,titles:cards.map(c=>c.dataset.componentTitle||c.querySelector(':scope>summary')?.textContent?.trim()).slice(-6)};
     el.open=true;
     const controls=[...el.querySelectorAll('input,select,textarea')].filter(c=>!c.disabled&&c.type!=='hidden'&&c.type!=='file');
     el.querySelectorAll('input,select,textarea').forEach((c,i)=>c.dataset.auditIndex=String(i));
     return {found:true,controls:controls.length,kinds:controls.slice(0,40).map(c=>({i:c.dataset.auditIndex,tag:c.tagName,type:c.type,numeric:c.value!==''&&Number.isFinite(Number(String(c.value).replace(',','.'))),label:c.getAttribute('aria-label')||c.closest('label,.property-row')?.textContent?.trim().slice(0,40)||''})),buttons:el.querySelectorAll('button:not(:disabled)').length,key:el.dataset.componentKey||null,title:el.dataset.componentTitle||el.querySelector(':scope>summary')?.textContent?.trim()};
    },{id:option.id,name:option.name,keys:row.keys,before:cardsBefore});
    row.card=card.found;row.controls=card.controls||0;row.cardTitle=card.title||null;
    if(!card.found){row.notes.push('pas de carte Inspector (cartes visibles : '+(card.titles||[]).join(', ')+')');continue}
    if(!row.controls)row.notes.push('carte sans champ modifiable ('+card.buttons+' bouton(s))');
    // Edit one value like a user: a number field (+1), else a checkbox, else a select.
    const pick=(card.kinds||[]).find(k=>k.tag==='INPUT'&&['text','number'].includes(k.type)&&k.numeric&&!/nom|name|tag|layer/i.test(k.label))||(card.kinds||[]).find(k=>k.type==='checkbox')||(card.kinds||[]).find(k=>k.tag==='SELECT');
    if(pick){
     const edited=await page.evaluate(({pick,key,title})=>{
      const el=[...document.querySelectorAll('#properties>.inspector-component')].find(c=>(key&&c.dataset.componentKey===key)||(c.dataset.componentTitle||c.querySelector(':scope>summary')?.textContent?.trim())===title);
      const input=el?.querySelector(`[data-audit-index="${pick.i}"]`);if(!input)return 'champ perdu après rendu';
      if(input.type==='checkbox'){input.checked=!input.checked;input.dispatchEvent(new Event('change',{bubbles:true}));return 'case '+pick.label}
      if(input.tagName==='SELECT'){const next=[...input.options].find(o=>o.value!==input.value);if(!next)return null;input.value=next.value;input.dispatchEvent(new Event('change',{bubbles:true}));return 'liste '+pick.label}
      const value=Number(String(input.value).replace(',','.'));input.value=String(Number.isFinite(value)?value+1:'audit');input.dispatchEvent(new Event('input',{bubbles:true}));input.dispatchEvent(new Event('change',{bubbles:true}));return 'champ '+pick.label;
     },{pick,key:card.key,title:card.title});
     await page.waitForTimeout(120);
     const edit=await run(page,`const {state}=await L('core/state.js');return JSON.parse(JSON.stringify(state.entities.find(e=>e.id===arg)))`,id);
     row.edited=JSON.stringify(edit)!==JSON.stringify(after);row.editedField=edited;
     // Back to the component's defaults: an edited value (root motion on, a missing target…) may make Play refuse the scene.
     await run(page,`const {state,notify}=await L('core/state.js');const i=state.entities.findIndex(e=>e.id===arg.id);state.entities[i]=arg;notify()`,after);
     if(!row.edited)row.notes.push('modifier « '+edited+' » ne change pas les données');
    }
    if(pageErrors.length)row.notes.push('erreurs : '+pageErrors.slice(0,2).join(' | ').slice(0,200));
   }catch(error){row.notes.push('audit : '+String(error.message||error).slice(0,200));await page.keyboard.press('Escape').catch(()=>{})}
  }
  // Save and reopen.
  const authored=await run(page,`const {state}=await L('core/state.js');return JSON.parse(JSON.stringify(state.entities))`);
  const reopened=await run(page,`const [{saveProject,openProject},{state}]=await Promise.all([L('core/project-hub.js'),L('core/state.js')]);if(!saveProject())throw Error('save failed');openProject(arg);return JSON.parse(JSON.stringify(state.entities))`,projectId);
  if(await page.locator('#hubOverlay').isVisible())await page.locator('#hubClose').click();
  for(const row of rows){if(!row.created)continue;const id=10+rows.indexOf(row),a=authored.find(e=>e.id===id),b=reopened.find(e=>e.id===id);row.saved=!!b&&row.keys.every(k=>JSON.stringify(a?.[k])===JSON.stringify(b?.[k]));if(!row.saved)row.notes.push('données différentes après sauvegarde/réouverture')}
  // Play then Stop: everything restored. The « .NET local » objects are left out (Play Web refuses them, as it should).
  const dotnetIds=rows.filter(r=>r.dotnet).map(r=>10+rows.indexOf(r));
  if(dotnetIds.length)await run(page,`const {state,notify}=await L('core/state.js');state.entities=state.entities.filter(e=>!arg.includes(e.id));notify()`,dotnetIds);
  for(const row of rows)if(row.dotnet){row.playStop='n/a';row.exported='n/a'}
  pageErrors=[];
  const consoleErrors=[];const onConsole=m=>{if(m.type()==='error'||m.type()==='warning')consoleErrors.push(m.text().slice(0,300))};page.on('console',onConsole);
  await page.locator('#play').click();
  // The script trust dialog (modal) can open a moment after the click, once the scripts are read: until Play
  // has started, accept it whenever it shows. A dialog left open covers the whole editor, Stop included.
  const allow=page.locator('#scriptTrustAllow');
  for(const end=Date.now()+150000;Date.now()<end;){
   if(await allow.isVisible().catch(()=>false)){await allow.click();continue}
   if(await run(page,`const {state}=await L('core/state.js');return state.playing===true`))break;
   await page.waitForTimeout(100);
  }
  await until(page,`const {state}=await L('core/state.js');return state.playing===true`,150000).catch(async error=>{await page.screenshot({path:path.join(output,mode+'-play-failure.png')}).catch(()=>{});throw Error(error.message+' · Play : '+await page.locator('#play').textContent()+' · console : '+consoleErrors.slice(-6).join(' | ')+' · page : '+pageErrors.slice(-3).join(' | '))});
  page.off('console',onConsole);
  // JS / TS script components ask for trust when they start, which can be after Play has begun: accept every
  // dialog that shows during the first seconds of Play, so the scripts really run and nothing covers « ■ Arrêter ».
  for(const end=Date.now()+2500;Date.now()<end;){if(await allow.isVisible().catch(()=>false))await allow.click();else await page.waitForTimeout(100)}
  const playErrors=[...pageErrors];
  // Match the editor's existing mouse-release workflow before a real Stop click.
  // Some components capture the pointer during Play; wait until it is released.
  await page.evaluate(()=>{if(document.pointerLockElement)document.exitPointerLock()});
  await page.keyboard.press('Escape');
  await page.waitForFunction(()=>document.pointerLockElement===null);
  if(await allow.isVisible().catch(()=>false))await allow.click();
  if(await run(page,`const {state}=await L('core/state.js');return state.playing===true`))await page.locator('#play').click();
  await until(page,`const {state}=await L('core/state.js');return state.playing===false`,60000);
  const stopped=await run(page,`const {state}=await L('core/state.js');return JSON.parse(JSON.stringify(state.entities))`);
  for(const row of rows){if(!row.created||row.dotnet)continue;const id=10+rows.indexOf(row),a=reopened.find(e=>e.id===id),b=stopped.find(e=>e.id===id);row.playStop=!!b&&JSON.stringify(a)===JSON.stringify(b);if(!row.playStop)row.notes.push('Stop ne restaure pas l’objet à l’identique')}
  // Web export: the game definition carries the data.
  const exported=await run(page,`const [{state},{gameProject},{prepareGameDefinition}]=await Promise.all([L('core/state.js'),L('core/game-project.js'),L('core/game-build.js')]);const d=await prepareGameDefinition({entities:state.entities,camera:state.camera,mode:arg,project:gameProject});const s=d.project.scenes.find(x=>x.id===d.project.activeSceneId)||d.project.scenes[0];return JSON.parse(JSON.stringify(s.entities))`,mode).catch(e=>({error:String(e.message||e)}));
  for(const row of rows){if(!row.created||row.dotnet)continue;const id=10+rows.indexOf(row);if(exported.error){row.exported=false;row.notes.push('export Web impossible : '+exported.error);continue}const o=exported.find(e=>e.id===id);row.exported=!!o&&row.keys.every(k=>o[k]!==undefined);if(!row.exported)row.notes.push('absent de la définition exportée')}
  report.modes[mode]={options:options.length,playErrors,exportError:exported.error||null,rows};
  // Web export must succeed for every Web component; only the « .NET local » ones are exempt ('n/a').
  const ok=r=>r.created&&r.card&&r.controls>0&&r.edited!==false&&r.saved&&!!r.playStop&&(r.exported===true||r.exported==='n/a');
  report.summary[mode]={components:rows.length,complete:rows.filter(ok).length,gaps:rows.filter(r=>!ok(r)).map(r=>r.name+' ['+r.id+'] : '+r.notes.join(' ; '))};
 }
}catch(error){report.errors.push(String(error?.stack||error));await globalThis.__auditPage?.screenshot({path:path.join(output,'failure.png')}).catch(()=>{})}
finally{await browser?.close();server.closeAllConnections();server.close()}
await writeFile(path.join(output,'report.json'),JSON.stringify(report,null,2));
const lines=['# Audit d’accès des composants','',`Date : ${report.date}`,''];
for(const [mode,s] of Object.entries(report.summary)){lines.push(`## ${mode.toUpperCase()} — ${s.complete}/${s.components} complets`,'');if(report.modes[mode].playErrors.length)lines.push('Erreurs pendant Play : '+report.modes[mode].playErrors.slice(0,5).join(' | '),'');for(const g of s.gaps)lines.push('- '+g);lines.push('')}
if(report.errors.length)lines.push('## Erreurs de l’audit','',...report.errors.map(e=>'- '+e.slice(0,400)));
await writeFile(path.join(output,'report.md'),lines.join('\n'));
console.log(lines.join('\n'));
// --strict (CI): any component that does not pass every step fails the run.
const gaps=Object.values(report.summary).reduce((n,s)=>n+s.gaps.length,0);
if(report.errors.length||process.argv.includes('--strict')&&gaps)process.exitCode=1;
