// Script Studio — files of the explorer, in a real browser (Chromium) with real clicks and keys: selecting several
// scripts, deleting them in one go, undo, rename, duplicate, the context menu, and scripts deleted from the project
// while the editor was closed. Unit side: tests/script-studio-files.test.mjs.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {launch} from './ws-export-browser.mjs';
import {waitForBrowserCondition} from './browser-condition.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.wasm':'application/wasm','.svg':'image/svg+xml','.glb':'model/gltf-binary','.webp':'image/webp'};
const server=createServer(async(req,res)=>{const p=decodeURIComponent(new URL(req.url,'http://l').pathname),f=path.resolve(root,'.'+p);try{const t=path.extname(f)?f:path.join(f,'index.html');const b=await readFile(t);res.writeHead(200,{'Content-Type':mime[path.extname(t)]||'application/octet-stream'});res.end(b)}catch{res.writeHead(404).end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await launch(),checks=[],check=name=>{checks.push(name);console.log('✓ '+name)};
try{
 const context=await browser.newContext({viewport:{width:1440,height:900}});
 // This test is about the file list, not the code editor: Monaco (loaded from a CDN) is kept out, so the plain text
 // area is the editor on every machine — with or without network access — and typing goes through the same element.
 await context.route(/^https?:\/\/(?!127\.0\.0\.1)/,route=>route.abort());
 const page=await context.newPage();page.setDefaultTimeout(10000);
 const errors=[],dialogs=[],answers=[];
 // This explorer test exercises the offline text editor deterministically. Monaco is CDN-loaded;
 // dedicated Monaco acceptance should test that backend independently, not race its startup here.
 await page.route('https://cdn.jsdelivr.net/npm/monaco-editor@*/**',route=>route.abort());
 page.on('pageerror',e=>errors.push(e.message));
 page.on('dialog',d=>{dialogs.push(d.type()+': '+d.message().replace(/\n/g,' / '));if(d.type()==='prompt')d.accept(answers.shift()??d.defaultValue());else d.accept()});
 await page.goto('http://127.0.0.1:'+server.address().port,{waitUntil:'load'});await page.locator('body.reference-engine').waitFor();
 if(await page.locator('#hubOverlay').isVisible())await page.locator('#hubClose').click().catch(()=>{});
 await page.evaluate(async()=>{const [{createProject,saveProject},{state,notify},{gameProject},{record}]=await Promise.all([import('/js/core/project-hub.js'),import('/js/core/state.js'),import('/js/core/game-project.js'),import('/js/core/history.js')]);
  createProject('Scripts','2d');const mk=(id,name,folder)=>({id,name,language:'warscript',source:'// '+name+'\nvoid Update(){}\n',revision:1,...(folder?{folder}:{})});
  gameProject.scripts=[mk('a','Alpha.wls'),mk('b','Beta.wls'),mk('c','Gamma.wls'),mk('d','Delta.wls'),mk('e','Epsilon.wls','Client')];
  const use=ids=>({scripts:ids,warScripts:ids.map(id=>({scriptId:id,name:gameProject.scripts.find(s=>s.id===id).name,enabled:true,values:{}}))});
  state.entities.splice(0,state.entities.length,{id:2,name:'Caisse',type:'object',x:100,y:100,w:48,h:48,color:'#ff00ff',...use(['a','b','c'])},{id:3,name:'Mur',type:'object',x:200,y:100,w:48,h:48,color:'#00ffff',...use(['b'])});
  state.nextId=4;state.selected=[2];notify();record('seed');saveProject()});
 const project=()=>page.evaluate(async()=>{const {gameProject}=await import('/js/core/game-project.js'),{state}=await import('/js/core/state.js');return {scripts:(gameProject.scripts||[]).map(s=>s.name).sort(),attached:Object.fromEntries(state.entities.map(e=>[e.name,(e.warScripts||[]).map(w=>w.name)]))}});
 const history=step=>page.evaluate(async step=>{const h=await import('/js/core/history.js');h[step]()},step);
 const open=detail=>page.evaluate(d=>document.dispatchEvent(new CustomEvent('warlike:script-open',{detail:d})),detail);
 const close=()=>page.locator('#scriptStudioPanel header button[aria-label="Fermer Script Studio"]').click();
 const frame=page.frameLocator('#scriptStudioPanel iframe'),row=name=>frame.locator('#fileList button.file-row',{hasText:name});
 // The list as displayed: « * » the file being edited, « + » selected.
 const list=()=>frame.locator('#fileList button.file-row').evaluateAll(b=>b.map(x=>x.querySelector('.file-name').textContent+(x.classList.contains('active')?'*':'')+(x.getAttribute('aria-selected')==='true'?'+':'')));
 const status=()=>frame.locator('#status').textContent();
 const settle=text=>frame.locator('#status',{hasText:text}).waitFor();
 await open({scriptId:'a',entityId:2});await row('Alpha').waitFor();await frame.locator('#connectionState',{hasText:'Moteur connecté'}).waitFor();
 await frame.locator('#source').waitFor({state:'visible'});

 // ---- selecting several files ----
 assert.deepEqual(await list(),['Alpha.wls*+','Beta.wls','Delta.wls','Gamma.wls','Epsilon.wls']);
 await row('Beta').click();await row('Delta').click({modifiers:['Control']});
 assert.deepEqual(await list(),['Alpha.wls','Beta.wls*+','Delta.wls+','Gamma.wls','Epsilon.wls'],'Ctrl+click adds a file, the edited file stays open');
 assert.equal(await frame.locator('#deleteFile').textContent(),'Supprimer 2 scripts');
 await row('Delta').click({modifiers:['Control']});assert.deepEqual(await list(),['Alpha.wls','Beta.wls*+','Delta.wls','Gamma.wls','Epsilon.wls'],'Ctrl+click again removes it');
 await row('Alpha').click();await row('Gamma').click({modifiers:['Shift']});
 assert.deepEqual(await list(),['Alpha.wls*+','Beta.wls+','Delta.wls+','Gamma.wls+','Epsilon.wls'],'Shift+click selects the range, in display order');
 await row('Beta').click();await page.keyboard.press('Shift+ArrowDown');await page.keyboard.press('Shift+ArrowDown');
 assert.deepEqual(await list(),['Alpha.wls','Beta.wls*+','Delta.wls+','Gamma.wls+','Epsilon.wls'],'Shift+arrows extend the selection');
 await page.keyboard.press('Control+a');assert.equal((await list()).filter(x=>x.endsWith('+')).length,5);
 await page.keyboard.press('Escape');assert.deepEqual(await list(),['Alpha.wls','Beta.wls*+','Delta.wls','Gamma.wls','Epsilon.wls'],'Escape goes back to the edited file');
 await page.keyboard.press('ArrowDown');assert.deepEqual(await list(),['Alpha.wls','Beta.wls','Delta.wls*+','Gamma.wls','Epsilon.wls'],'arrows move and open');
 check('Sélection multiple : Ctrl+clic, Maj+clic, Maj+flèches, Ctrl+A, Échap');

 // ---- right click opens a menu, deletes nothing by itself ----
 await row('Beta').click();await row('Gamma').click({modifiers:['Control']});
 await row('Gamma').click({button:'right'});await frame.locator('#fileMenu').waitFor();
 assert.deepEqual(await frame.locator('#fileMenu button').evaluateAll(b=>b.map(x=>x.textContent.replace(/\s{2,}.*/,'')+(x.disabled?' (grisé)':''))),['Ouvrir (grisé)','Renommer… (grisé)','Dupliquer 2 scripts','Déplacer dans un dossier…','Supprimer 2 scripts']);
 assert.deepEqual([dialogs.length,(await project()).scripts.length],[0,5],'a right click asks nothing and deletes nothing');
 await page.keyboard.press('Escape');assert.equal(await frame.locator('#fileMenu').isHidden(),true);
 await row('Delta').click({button:'right'});assert.deepEqual(await list(),['Alpha.wls','Beta.wls*','Delta.wls+','Gamma.wls','Epsilon.wls'],'right click outside the selection selects that file');
 await page.keyboard.press('Escape');
 check('Clic droit : menu d’actions sur la sélection, sans suppression directe');

 // ---- deleting several scripts in one go, and undoing it in one step ----
 await row('Beta').click();await row('Gamma').click({modifiers:['Control']});await row('Gamma').click({button:'right'});
 await frame.locator('#fileMenu button',{hasText:'Supprimer 2 scripts'}).click();await settle('2 scripts supprimés du projet.');
 assert.deepEqual(dialogs.splice(0),['confirm: Supprimer 2 scripts du projet et de tous leurs objets ? / • Beta.wls / • Gamma.wls'],'one confirmation that names the scripts');
 assert.deepEqual(await project(),{scripts:['Alpha.wls','Delta.wls','Epsilon.wls'],attached:{Caisse:['Alpha.wls'],Mur:[]}});
 assert.deepEqual(await list(),['Alpha.wls','Delta.wls*+','Epsilon.wls'],'the neighbour of the deleted files is opened');
 check('Suppression groupée : une confirmation, scripts retirés du projet et de tous les objets');
 await history('undo');await settle('Liste des scripts actualisée depuis le projet.');
 assert.deepEqual(await project(),{scripts:['Alpha.wls','Beta.wls','Delta.wls','Epsilon.wls','Gamma.wls'],attached:{Caisse:['Alpha.wls','Beta.wls','Gamma.wls'],Mur:['Beta.wls']}},'one undo restores both scripts and their objects');
 assert.deepEqual(await list(),['Alpha.wls','Beta.wls','Delta.wls*+','Gamma.wls','Epsilon.wls'],'the editor shows them again');
 await row('Beta').click();await frame.locator('#source').waitFor({state:'visible'});await frame.locator('#source').click();await page.keyboard.press('Control+End');await page.keyboard.type('// suite');await page.keyboard.press('Control+s');await settle('Enregistré et actualisé dans le moteur');
 assert.ok(await page.evaluate(async()=>{const {gameProject}=await import('/js/core/game-project.js');return gameProject.scripts.find(s=>s.id==='b')?.source.includes('// suite')}),'edited text actually saved to project');
 check('Annuler : les scripts supprimés reviennent dans le projet et dans l’éditeur, et s’enregistrent de nouveau');

 // ---- rename, duplicate, Delete key ----
 await row('Delta').click();answers.push('Omega');await page.keyboard.press('F2');await settle('Enregistré et actualisé dans le moteur');
 assert.ok((await project()).scripts.includes('Omega.wls')&&!(await project()).scripts.includes('Delta.wls'),'renamed in the project, extension kept');dialogs.splice(0);
 answers.push('Alpha');await row('Omega').click();await page.keyboard.press('F2');await settle('Un script porte déjà ce nom dans ce dossier.');
 answers.push('Zeta.wls');await row('Epsilon').dblclick();await settle('Enregistré et actualisé dans le moteur');assert.ok((await project()).scripts.includes('Zeta.wls'),'double-click renames');dialogs.splice(0);
 check('Renommer : F2 ou double-clic, extension conservée, doublon refusé');
 await row('Omega').click({button:'right'});await frame.locator('#fileMenu button',{hasText:'Dupliquer'}).click();await row('Omega copie').waitFor();
 assert.ok(!(await project()).scripts.includes('Omega copie.wls'),'a copy is a new unsaved file');
 await page.keyboard.press('Control+s');await settle('Enregistré et actualisé dans le moteur');assert.ok((await project()).scripts.includes('Omega copie.wls'));
 await row('Omega copie').click();await page.keyboard.press('Delete');await settle('Script supprimé du projet.');
 assert.deepEqual(dialogs.splice(0),['confirm: Supprimer Omega copie.wls du projet et de tous ses objets ?']);assert.ok(!(await project()).scripts.includes('Omega copie.wls'));
 check('Dupliquer puis supprimer avec la touche Suppr');

 // ---- a new file never saved is removed without asking the engine ----
 await frame.locator('#newFile').click();await frame.locator('#newName').fill('Brouillon.wls');await frame.locator('#createFile').click();await row('Brouillon').waitFor();
 const before=(await project()).scripts;await page.keyboard.press('Escape');await row('Brouillon').click();await frame.locator('#deleteFile').click();await row('Brouillon').waitFor({state:'detached'});
 assert.deepEqual((await project()).scripts,before);dialogs.splice(0);
 check('Fichier jamais enregistré : retiré de l’éditeur sans toucher au projet');

 // ---- deleted from the project while the editor is closed: no ghost at the next opening ----
 await close();await page.evaluate(()=>document.dispatchEvent(new CustomEvent('warlike:script-delete',{detail:{scriptId:'a'}})));
 await waitForBrowserCondition(page,async()=>{const {gameProject}=await import('/js/core/game-project.js');return !gameProject.scripts.some(s=>s.id==='a')});dialogs.splice(0);
 await open({entityId:2});await frame.locator('#connectionState',{hasText:'Moteur connecté'}).waitFor();await row('Omega').waitFor();
 assert.ok(!(await list()).some(x=>x.startsWith('Alpha')),'the script deleted from the Inspector is not listed any more');
 await close();await history('undo');await history('redo');
 await open({entityId:2});await frame.locator('#connectionState',{hasText:'Moteur connecté'}).waitFor();await row('Omega').waitFor();
 assert.ok(!(await list()).some(x=>x.startsWith('Alpha'))&&!(await project()).scripts.includes('Alpha.wls'),'undo then redo while closed does not bring it back');
 check('Script supprimé pendant que l’éditeur est fermé : plus de fichier fantôme à la réouverture');

 assert.deepEqual(errors.filter(e=>!/Maximum call stack/.test(e)),[],'unexpected page errors');
 console.log('PASS: Script Studio files — '+checks.length+' vérifications');
}finally{await browser.close();server.closeAllConnections();server.close()}
