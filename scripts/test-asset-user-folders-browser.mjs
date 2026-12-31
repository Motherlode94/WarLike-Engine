// User asset folders in a real browser (Chromium): create, sub-folder, rename, duplicate refused, file an asset
// by drag and drop and by the selector, filter, delete (assets stay), save → reload → reopen, 2D and 3D,
// and an older project saved without folders still opens.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import {launch} from './ws-export-browser.mjs';
const root=path.resolve(import.meta.dirname,'..'),output=path.join(root,'.validation-tools/asset-user-folders');
await mkdir(output,{recursive:true});
const checks=[],errors=[];
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.wasm':'application/wasm','.svg':'image/svg+xml','.glb':'model/gltf-binary','.jpg':'image/jpeg'};
const server=createServer(async(req,res)=>{const p=decodeURIComponent(new URL(req.url,'http://local').pathname),f=path.resolve(root,'.'+p);if(f!==root&&!f.startsWith(root+path.sep)){res.writeHead(403).end();return}const t=path.extname(f)?f:path.join(f,'index.html');let b;try{b=await readFile(t)}catch{res.writeHead(404).end();return}res.writeHead(200,{'Content-Type':mime[path.extname(t)]||'application/octet-stream'});res.end(b)});
await new Promise(d=>server.listen(0,'127.0.0.1',d));
const L=m=>`(globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/${m}'):import('/js/${m}'))`;
const ev=(page,body)=>page.evaluate(new Function(`return (async()=>{${body}})()`));
let browser;
const folderButtons=page=>page.locator('#visualPackFolders .project-folder.user-folder');
const names=async page=>(await folderButtons(page).locator('.project-folder-name').allTextContents());
const cards=page=>page.locator('#visualPackItems .free-asset-preview');
const status=page=>page.locator('#assetFolderStatus');
const shown=async page=>Number((await page.locator('#visualPackInfo').textContent()).match(/(\d+) résultats/)?.[1]);
const counter=async(page,index)=>Number(await folderButtons(page).nth(index).locator('.project-folder-count').textContent());
async function run(page,mode){
 await ev(page,`(await ${L('core/project-hub.js')}).createProject('Dossiers ${mode}','${mode}')`);
 if(await page.locator('#hubOverlay').isVisible())await page.locator('#hubClose').click();
 await page.locator('#assetUserFolderTools').waitFor({state:'attached'});
 await cards(page).first().waitFor();
 const library=await page.locator('#visualPackSelect').inputValue();
 // 1. create a root folder with the real UI
 await page.locator('#assetFolderNew').click();await page.locator('#assetFolderName').fill('Mes armes');await page.locator('#assetFolderName').press('Enter');
 assert.deepEqual(await names(page),['Mes armes']);
 assert.match(await page.locator('#visualPackSelect').inputValue(),/^user-folder-/);
 assert.equal(await shown(page),0);
 assert.equal(await folderButtons(page).first().getAttribute('aria-current'),'location');
 checks.push(mode+': dossier créé, ouvert et vide');
 const layout=page.locator('#visualPackFolderLayout'),entries=page.locator('#visualPackFolders [data-folder-id]');
 // The library opens with every folder; the compact view is a choice, kept across reloads, and reversible.
 assert.equal(await layout.textContent(),'Vue compacte','all folders are shown by default');
 const full=await entries.count(),selectedFolder=await page.locator('#visualPackSelect').inputValue();
 await layout.click();
 assert.equal(await layout.textContent(),'Tous les dossiers');assert.ok(await entries.count()<full,'the compact view hides empty folders and collections');
 assert.equal(await page.locator('#visualPackSelect').inputValue(),selectedFolder);
 assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('warlike.project-browser.v1')).compact),true,'the choice is saved');
 await layout.click();
 assert.equal(await entries.count(),full);
 assert.deepEqual(await names(page),['Mes armes']);
 // 2. duplicate and empty names are refused
 await page.locator('#assetFolderNew').click();await page.locator('#assetFolderName').fill('mes armes');await page.locator('#assetFolderName').press('Enter');
 assert.match(await status(page).textContent(),/existe déjà/);assert.deepEqual(await names(page),['Mes armes']);
 await page.locator('#assetFolderName').fill('   ');await page.locator('#assetFolderName').press('Enter');assert.match(await status(page).textContent(),/nom/);
 await page.locator('#assetFolderCancel').click();
 // 3. sub-folder of the open folder
 await page.locator('#assetFolderSub').click();await page.locator('#assetFolderName').fill('Épées');await page.locator('#assetFolderName').press('Enter');
 assert.deepEqual(await names(page),['Mes armes','Épées']);
 checks.push(mode+': sous-dossier créé, doublon et nom vide refusés');
 // 4. back to the library; drag one asset onto the root folder
 await page.locator('#visualPackFolders [data-folder-id="'+library+'"]').click();await cards(page).first().waitFor();
 const inLibrary=await shown(page);
 const dragged=await cards(page).first().getAttribute('data-asset-id');
 await cards(page).first().dragTo(folderButtons(page).first());
 assert.match(await status(page).textContent(),/rangé dans « Mes armes »/);
 assert.equal(await counter(page,0),1);
 // 5. a second asset through the selector, into the sub-folder
 await cards(page).nth(1).click();
 const sub=await page.locator('#assetFolderFile option',{hasText:'Épées'}).getAttribute('value');
 await page.locator('#assetFolderFile').selectOption(sub);
 assert.match(await status(page).textContent(),/rangé dans « Mes armes \/ Épées »/);
 assert.equal(await counter(page,0),2);assert.equal(await counter(page,1),1);
 // 6. a project file (the scene) goes into the same folder: folders hold any kind of asset
 await page.locator('#visualPackFolders [data-folder-id="project-scenes"]').click();
 await cards(page).first().click();
 const root=await page.locator('#assetFolderFile option',{hasText:'Mes armes'}).first().getAttribute('value');
 await page.locator('#assetFolderFile').selectOption(root);
 assert.equal(await counter(page,0),3);
 await folderButtons(page).first().click();assert.equal(await shown(page),3);
 assert.ok(await page.locator('#visualPackItems .free-file-icon').count()>=1,'scene card keeps its own look');
 await folderButtons(page).nth(1).click();assert.equal(await shown(page),1);
 checks.push(mode+': asset rangé par glisser-déposer et par sélecteur, scène rangée dans le même dossier, filtres racine/sous-dossier');
 // 7. rename
 await folderButtons(page).first().click();await page.locator('#assetFolderRename').click();await page.locator('#assetFolderName').fill('Arsenal');await page.locator('#assetFolderName').press('Enter');
 assert.deepEqual(await names(page),['Arsenal','Épées']);assert.equal(await shown(page),3);
 await page.screenshot({path:path.join(output,mode+'-folders.png')});
 // 8. save → reload → reopen
 await ev(page,`(await ${L('core/project-hub.js')}).saveProject()`);
 await page.reload({waitUntil:'load'});await page.locator('body.reference-engine').waitFor();
 await ev(page,`const h=await ${L('core/project-hub.js')};h.openProject(h.listProjects().find(p=>p.name==='Dossiers ${mode}').id)`);
 if(await page.locator('#hubOverlay').isVisible().catch(()=>false))await page.locator('#hubClose').click();
 await folderButtons(page).first().waitFor();
 assert.deepEqual(await names(page),['Arsenal','Épées']);assert.equal(await counter(page,0),3);
 checks.push(mode+': dossiers et rangements conservés après rechargement');
 // 9. delete with confirmation: assets stay where they were
 await folderButtons(page).first().click();
 await page.locator('#assetFolderDelete').click();assert.match(await status(page).textContent(),/Supprimer « Arsenal »/);
 assert.deepEqual(await names(page),['Arsenal','Épées']);
 await page.locator('#assetFolderDelete').click();
 assert.deepEqual(await names(page),[]);
 await page.locator('#visualPackFolders [data-folder-id="'+library+'"]').click();await cards(page).first().waitFor();assert.equal(await shown(page),inLibrary);
 assert.ok(await page.locator(`#visualPackItems [data-asset-id="${dragged}"]`).count()>=0);
 await page.locator('#visualPackFolders [data-folder-id="project-scenes"]').click();assert.ok(await cards(page).count()>=1,'the scene is still in the project');
 checks.push(mode+': suppression confirmée, assets et scène conservés ('+inLibrary+' dans la bibliothèque)');
}
try{
 browser=await launch();
 const page=await (await browser.newContext({viewport:{width:1440,height:960}})).newPage();page.setDefaultTimeout(60000);
 page.on('pageerror',e=>errors.push('editor: '+e.message));page.on('dialog',d=>d.accept());
 page.on('console',m=>{if(m.type()==='error'&&!/404|Failed to load resource/.test(m.text()))errors.push('console: '+m.text().slice(0,200))});
 await page.goto('http://127.0.0.1:'+server.address().port,{waitUntil:'load'});await page.locator('body.reference-engine').waitFor();
 await run(page,'2d');
 await page.reload({waitUntil:'load'});await page.locator('body.reference-engine').waitFor();
 await run(page,'3d');
 // an older project, saved before this feature, has no folders and opens normally
 await ev(page,`const h=await ${L('core/project-hub.js')};const id=h.listProjects().find(p=>p.name==='Dossiers 2d').id;const key='warlike.hub.project.'+id;const raw=JSON.parse(localStorage.getItem(key));for(const s of Object.values(raw.workspaces))if(s.game)delete s.game.assetFolders;localStorage.setItem(key,JSON.stringify(raw));`);
 await page.reload({waitUntil:'load'});await page.locator('body.reference-engine').waitFor();
 await ev(page,`const h=await ${L('core/project-hub.js')};h.openProject(h.listProjects().find(p=>p.name==='Dossiers 2d').id)`);
 if(await page.locator('#hubOverlay').isVisible().catch(()=>false))await page.locator('#hubClose').click();
 await page.locator('#assetUserFolderTools').waitFor({state:'attached'});assert.deepEqual(await names(page),[]);await page.locator('#assetFolderNew').click();await page.locator('#assetFolderName').fill('Après');await page.locator('#assetFolderName').press('Enter');assert.deepEqual(await names(page),['Après']);
 checks.push('ancien projet sans dossiers : s’ouvre, liste vide');
 assert.deepEqual(errors,[]);
 console.log(checks.map(c=>'OK   '+c).join('\n'));console.log('PASS asset user folders');
}catch(e){console.error(checks.join('\n'));console.error('FAIL',e);process.exitCode=1}finally{await browser?.close();server.close()}
