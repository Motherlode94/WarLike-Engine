// PREFAB.01 — project prefabs in the real editor (Chromium), with the mouse: a unit becomes a prefab, leaves the scene, is dragged
// from Project onto a script field, then Play / Stop, save, reload with an empty prefab library, exported game.
// WARLIKE_CHROMIUM: browser. WARLIKE_SCENE: a scene file with prefabs, opened with « Import JSON », played and duplicated.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {launch,exportScene,serve,play} from './ws-export-browser.mjs';
const root=path.resolve(import.meta.dirname,'..'),out=path.join(root,'.validation-tools/project-prefabs'),checks=[],errors=[];await mkdir(out,{recursive:true});
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.webp':'image/webp','.wasm':'application/wasm','.svg':'image/svg+xml','.glb':'model/gltf-binary'};
const server=createServer(async(q,r)=>{const f=path.resolve(root,'.'+decodeURIComponent(new URL(q.url,'http://l').pathname));if(!f.startsWith(root)){r.writeHead(403).end();return}const t=path.extname(f)?f:path.join(f,'index.html');try{r.writeHead(200,{'content-type':mime[path.extname(t)]||'application/octet-stream','cache-control':'no-store'}).end(await readFile(t))}catch{r.writeHead(404).end()}});await new Promise(d=>server.listen(0,'127.0.0.1',d));
const source={Unit:'using UnityEngine;\npublic class Unit : MonoBehaviour { public int capacity = 5; public GameObject part; public int own; void Start(){ if(part.transform.parent == transform) own = 1; } }',
 Factory:'using UnityEngine;\npublic class Factory : MonoBehaviour { public Unit model; public int made; private float wait; void Update(){ wait += Time.deltaTime; if(made < 2 && wait > 0.5f){ wait = 0f; made = made + 1; Unit u = Instantiate(model); u.capacity = 40 + made; u.transform.position = new Vector3(made * 2, 0, 3); } } }'};
const scripts=Object.entries(source).map(([n,s])=>({id:n,name:n+'.wls',language:'warscript',source:s,revision:1})),on=(id,values={})=>({scriptId:id,name:id+'.wls',enabled:true,values});
const box=(id,name,x,extra={})=>({id,name,type:'mesh3d',assetId:'primitive-cube',meshShape:'cube',x:x*64,y:0,w:64,h:64,depth3d:64,elevation3d:.5,rotation:0,color:'#7a9a6a',parentId:null,...extra});
const scene=[box(1,'Usine',-3,{warScripts:[on('Factory',{model:0})]}),box(10,'Soldat',0,{warScripts:[on('Unit',{capacity:7,part:11})]}),box(11,'Soldat · arme',0,{parentId:10,elevation3d:1.4,w:16,h:64,depth3d:16})];
let browser,failed=null;
try{
 browser=await launch();const context=await browser.newContext({viewport:{width:1500,height:850}}),page=await context.newPage(),url='http://127.0.0.1:'+server.address().port+'/index.html';page.setDefaultTimeout(30000);page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
 const I=m=>`(globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/${m}'):import('/js/${m}'))`,ev=(body,arg)=>page.evaluate(new Function('arg',`return (async()=>{const {state,notify,replaceEntities}=await ${I('core/state.js')};${body}})()`),arg),entities=()=>ev('return JSON.parse(JSON.stringify(state.entities,(k,v)=>k.startsWith("_")||k==="runtime"?undefined:v))');
 const row=name=>page.locator('#hierarchy, .hierarchy-panel, body').first().getByText(name,{exact:true}).first(),button=name=>page.locator('button:visible:has-text("'+name+'")').first();
 const model=async()=>(await entities()).find(o=>o.name==='Usine').warScripts[0].values.model,project=()=>ev(`return JSON.parse(JSON.stringify((await ${I('core/game-project.js')}).gameProject.prefabs))`);
 const units=()=>ev(`return state.entities.filter(o=>o.warScripts?.some(c=>c.scriptId==='Unit')&&!o._prefabPart).map(o=>({name:o.name,on:o.enabled!==false,x:Math.round(o.x/64),...JSON.parse(JSON.stringify(o.warScripts[0].runtime?.fields||{})),error:o.warScripts[0].runtime?.error||null}))`);
 const failures=()=>ev(`return state.entities.flatMap(o=>(o.warScripts||[]).filter(c=>c.runtime?.error).map(c=>o.name+' : '+c.runtime.error))`);
 await page.goto(url);await page.waitForTimeout(6000);
 await ev(`const hub=await ${I('core/project-hub.js')};hub.createProject('Prefabs','3d')`);if(await page.locator('#hubOverlay').isVisible())await page.locator('#hubClose').click();
 await ev(`const {gameProject}=await ${I('core/game-project.js')};gameProject.scripts=arg.scripts;replaceEntities(arg.list,'test');state.nextId=20;state.selected=[];(await ${I('core/history.js')}).record('Scène');notify()`,{list:scene,scripts});await page.waitForTimeout(1500);
 // 1. The unit becomes a prefab, then leaves the scene.
 await row('Soldat').click();await page.locator('button:text-is("Créer depuis la sélection")').first().evaluate(b=>b.click());await page.waitForTimeout(800);
 let list=await project();assert.equal(list.length,1);const id=list[0].id;await row('Soldat').click();await row('Soldat · arme').click({modifiers:['Control']});await page.keyboard.press('Delete');await page.waitForTimeout(800);assert.deepEqual((await entities()).map(o=>o.name),['Usine']);checks.push('Prefab créé depuis la scène, enregistré dans le projet, original supprimé');
 // 2. Dragged from Project onto the field, with the mouse.
 await row('Usine').click();const field=page.locator('select[aria-label="WarScript model"]');if(!await field.isVisible())await page.locator('#properties .inspector-component').filter({has:field}).last().evaluate(d=>{for(let e=d;e;e=e.parentElement)if(e.tagName==='DETAILS')e.open=true});
 await field.scrollIntoViewIfNeeded();await page.locator('#visualPackFolders [data-folder-id="project-prefabs"]').click();const asset=page.locator('#visualPackItems .free-asset-preview[data-asset-id="'+id+'"]');await asset.waitFor({state:'visible'});await asset.dragTo(field);await page.waitForTimeout(700);assert.deepEqual(await model(),{$prefab:id});await page.screenshot({path:out+'/1-champ.png'});
 await page.keyboard.press('Control+z');await page.waitForTimeout(600);assert.notDeepEqual(await model(),{$prefab:id});await page.keyboard.press('Control+y');await page.waitForTimeout(600);assert.deepEqual(await model(),{$prefab:id});checks.push('Prefab glissé de Project sur le champ du script · Annuler / Rétablir');
 // 3. Play and Stop.
 const twice=run=>{assert.deepEqual(run.map(u=>u.capacity).sort(),[41,42],JSON.stringify(run));for(const u of run){assert.equal(u.own,1,'lien interne de '+u.name);assert.ok(u.on);assert.equal(u.error,null)}};
 await button('Tester').click();await page.waitForTimeout(7000);twice(await units());assert.deepEqual(await failures(),[]);await page.screenshot({path:out+'/2-play.png'});
 await button('Arrêter').click();await page.waitForTimeout(1500);assert.deepEqual((await entities()).map(o=>o.name),['Usine']);assert.deepEqual(await model(),{$prefab:id});checks.push('Play : 2 copies, liens internes corrects · Stop : scène identique');
 // 4. Saved with the project: the browser library is emptied before the project is opened again.
 await page.getByRole('button',{name:'Enregistrer',exact:true}).click();await page.waitForTimeout(2500);const project1=await ev(`return (await ${I('core/project-hub.js')}).listProjects()[0].id`);
 await ev(`(await ${I('core/durable-storage.js')}).durableStorage.removeItem('warlike.prefabs.library.v1');localStorage.removeItem('warlike.prefabs.library.v1')`);await page.waitForTimeout(800);await page.reload();await page.waitForTimeout(6000);await ev(`await (await ${I('core/project-hub.js')}).openProject(arg)`,project1);await page.waitForTimeout(3000);
 assert.deepEqual(await model(),{$prefab:id});assert.ok(await ev(`return (await ${I('core/prefab-library.js')}).readPrefabs().some(p=>p.id===arg)`,id));checks.push('Réouverture avec une bibliothèque vide : le projet rapporte son prefab');const kept=await entities(),prefabs=await project();
 // 5. A real scene file, opened as a user does.
 if(process.env.WARLIKE_SCENE){
  await ev(`const hub=await ${I('core/project-hub.js')};hub.createProject('Scène réelle','3d')`);if(await page.locator('#hubOverlay').isVisible())await page.locator('#hubClose').click();
  const data=JSON.parse(await readFile(process.env.WARLIKE_SCENE,'utf8')),[chooser]=await Promise.all([page.waitForEvent('filechooser'),page.locator('#load').evaluate(b=>b.click())]);await chooser.setFiles(process.env.WARLIKE_SCENE);await page.waitForTimeout(15000);
  assert.equal((await entities()).length,data.entities.length);const packed=(await project()).length;assert.equal(packed,data.workspaces['3d'].game.prefabs.length);await page.screenshot({path:out+'/3-scene.png'});
  const dup=await ev(`const {scriptReferenceFields}=await ${I('core/war-script-runtime.js')},{duplicateSelected}=await ${I('core/scene.js')};const units=state.entities.filter(o=>o.navMeshAgent&&o.warScripts?.length),old=new Set(units.map(o=>o.id)),n=state.entities.length;state.selected=[...old];duplicateSelected();let stale=0,links=0;for(const o of state.entities.slice(n))for(const c of o.warScripts||[])for(const k of scriptReferenceFields(c)){const v=c.values[k];if(typeof v==='number'&&v){links++;if(old.has(v))stale++}}return {unites:old.size,objets:state.entities.length-n,liens:links,perdus:stale}`);assert.equal(dup.perdus,0);assert.ok(dup.liens>0);const size=(await entities()).length;
  await button('Tester').click();await page.waitForTimeout(25000);assert.deepEqual(await failures(),[]);await page.screenshot({path:out+'/4-scene-play.png'});await button('Arrêter').click();await page.waitForTimeout(3000);assert.equal((await entities()).length,size);checks.push('Scène réelle ouverte par Import JSON : '+packed+' prefabs, escouade dupliquée '+JSON.stringify(dup)+', Play / Stop sans erreur');
 }
 await page.close();
 // 6. Exported game.
 const game=await serve(await exportScene({entities:[...kept,{id:900,name:'Caméra',type:'object',x:0,y:640,w:64,h:64,depth3d:64,elevation3d:4,rotation:180,rotationX3d:20,sceneCamera3d:{enabled:true,fieldOfView:60}}],mode:'3d',id:'prefab',project:{scripts,prefabs}})),g=await play(context,game.origin,{errors});await g.waitForTimeout(7000);
 twice(await g.evaluate(async()=>{const {state}=await globalThis.__WARLIKE_IMPORT__('js/core/state.js');return state.entities.filter(o=>o.warScripts?.some(c=>c.scriptId==='Unit')&&!o._prefabPart).map(o=>({name:o.name,on:o.enabled!==false,...JSON.parse(JSON.stringify(o.warScripts[0].runtime?.fields||{})),error:o.warScripts[0].runtime?.error||null}))}));await g.screenshot({path:out+'/5-export.png'});game.server.close();checks.push('Jeu exporté : les 2 copies sortent du prefab');
 assert.deepEqual(errors,[]);
}catch(e){failed=e}finally{await browser?.close();server.close();await writeFile(out+'/report.json',JSON.stringify({test:'project-prefabs-browser',result:failed?'FAIL':'PASS',checks,error:failed?.message,errors},null,1))}
console.log(checks.map(c=>'✓ '+c).join('\n'));if(failed)throw failed;console.log('PASS project-prefabs-browser');
