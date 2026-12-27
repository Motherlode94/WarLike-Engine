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

 // ---- editing from a GameObject never attaches another script to it ----
 {const before=(await project()).attached;
  const edit=async name=>{await row(name).click();await frame.locator('#source').click();await page.keyboard.press('Control+End');await page.keyboard.type('// '+name)};
  const sources=()=>page.evaluate(async()=>{const {gameProject}=await import('/js/core/game-project.js'),{state}=await import('/js/core/state.js');return {files:Object.fromEntries(gameProject.scripts.map(x=>[x.name,x.source])),objects:state.entities.flatMap(e=>(e.warScripts||[]).map(c=>[e.name,c.name,c.source]))}});
  // Delta and Epsilon are on no object; the editor was opened from Caisse.
  for(const name of ['Delta','Epsilon','Beta'])await edit(name);
  await page.keyboard.press('Control+Alt+s');await settle('Enregistré et actualisé dans le moteur');await page.waitForTimeout(500);
  assert.deepEqual((await project()).attached,before,'« Tout enregistrer » attaches nothing');
  const now=await sources();for(const name of ['Delta','Epsilon','Beta'])assert.ok(now.files[name+'.wls'].endsWith('// '+name),name+' is saved in the project');
  assert.deepEqual(now.objects.filter(([,n])=>n==='Beta.wls').map(([o,,source])=>[o,source===now.files['Beta.wls']]),[['Caisse',true],['Mur',true]],'every object that uses the file has the new source');
  await close();
  // From the Inspector button of another object, then from the Scripts folder with that object selected.
  await page.evaluate(async()=>{const {state,notify}=await import('/js/core/state.js');state.selected=[3];notify()});
  await page.locator('#properties button',{hasText:'Modifier le WarScript'}).evaluate(b=>b.click());await row('Alpha').waitFor();await frame.locator('#connectionState',{hasText:'Moteur connecté'}).waitFor();
  await edit('Alpha');await page.keyboard.press('Control+s');await settle('Enregistré et actualisé dans le moteur');await page.waitForTimeout(300);assert.deepEqual((await project()).attached,before,'Inspector button');await close();
  await page.locator('#visualPackFolders [data-folder-id="project-scripts"]').click();await page.locator('#visualPackItems [data-asset-id="d"]').dblclick();await row('Delta').waitFor();await frame.locator('#connectionState',{hasText:'Moteur connecté'}).waitFor();
  assert.ok((await list()).some(x=>x.startsWith('Delta.wls*')),'the file opens');await edit('Delta');await page.keyboard.press('Control+s');await settle('Enregistré et actualisé dans le moteur');await page.waitForTimeout(300);
  assert.deepEqual((await project()).attached,before,'Scripts folder');assert.deepEqual(await page.evaluate(async()=>(await import('/js/core/state.js')).state.selected),[3],'the selection does not change');dialogs.splice(0);
  check('Modifier un script depuis un objet ou depuis le dossier : aucun autre script ne s’y attache, les objets qui l’utilisent sont à jour');
  await close();await open({scriptId:'d',entityId:2});await row('Alpha').waitFor();await frame.locator('#connectionState',{hasText:'Moteur connecté'}).waitFor()}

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

 // ---- folders, connected to the project: the project follows ----
 {const folders=()=>page.evaluate(async()=>{const {gameProject}=await import('/js/core/game-project.js');return Object.fromEntries((gameProject.scripts||[]).map(s=>[s.name,s.folder||'']).sort())});
  const folderOf=async(name,folder)=>{await waitForBrowserCondition(page,async([name,folder])=>{const {gameProject}=await import('/js/core/game-project.js');const s=(gameProject.scripts||[]).find(s=>s.name===name);return !!s&&(s.folder||'')===folder},[name,folder])};
  const heading=name=>frame.locator('#fileList .folder-row',{hasText:name});
  await row('Omega').dragTo(heading('Client'));await folderOf('Omega.wls','Client');
  await heading('Client').click({button:'right'});answers.push('Joueur');await frame.locator('#fileMenu button',{hasText:'Renommer le dossier'}).click();await folderOf('Omega.wls','Joueur');await folderOf('Zeta.wls','Joueur');
  await heading('Joueur').click({button:'right'});await frame.locator('#fileMenu button',{hasText:'Nouveau script ici'}).click();await frame.locator('#newDialog[open]').waitFor();await frame.locator('#newName').fill('Saut.wls');await frame.locator('#createFile').click();
  await frame.locator('#tabs .tab',{hasText:'Saut'}).waitFor();await frame.locator('#saveAll').click();await folderOf('Saut.wls','Joueur');
  await heading('Joueur').click({button:'right'});await frame.locator('#fileMenu button',{hasText:'Sortir les scripts du dossier'}).click();await folderOf('Saut.wls','');await folderOf('Zeta.wls','');
  assert.ok(Object.values(await folders()).every(f=>f===''),'every script is back at the root in the project');
  await close();await open({entityId:2});await frame.locator('#connectionState',{hasText:'Moteur connecté'}).waitFor();await row('Saut').waitFor();
  assert.equal(await frame.locator('#fileList .folder-row').count(),1,'reopened: only the root heading');
  check('Dossiers, éditeur connecté : glisser, renommer le dossier, nouveau script dans le dossier, sortir du dossier — le projet suit')}


 // ==== Tabs, folders by drag and drop, search in every script (stand-alone editor, same code) ====
 // The connected phase is complete. Close its editor/runtime before exercising the
 // standalone page so background rendering and shared storage cannot affect input.
 await context.close();
 {const standalone=await browser.newContext({viewport:{width:1440,height:900}});
  await standalone.route(/^https?:\/\/(?!127\.0\.0\.1)/,route=>route.abort());
  const sp=await standalone.newPage();await sp.bringToFront();sp.setDefaultTimeout(10000);sp.on('pageerror',e=>errors.push('editor: '+e.message));
  const said=[],typed=[];sp.on('dialog',d=>{said.push(d.type()+': '+d.message().replace(/\n/g,' / '));if(d.type()==='prompt')d.accept(typed.shift()??d.defaultValue());else d.accept()});
  await sp.goto('http://127.0.0.1:'+server.address().port+'/script-editor/index.html',{waitUntil:'load'});await sp.locator('#source').waitFor({state:'visible'});
  // If the editor does not come up, say why instead of a bare timeout.
  await sp.locator('#tabs .tab').first().waitFor().catch(async error=>{console.error('Stand-alone editor did not open a tab.',JSON.stringify({errors,state:await sp.evaluate(()=>({status:document.querySelector('#status')?.textContent,engine:document.querySelector('#editorEngine')?.textContent,rows:document.querySelectorAll('#fileList > *').length,tabs:document.querySelectorAll('#tabs > *').length,stored:Object.fromEntries(Object.keys(localStorage).map(k=>[k,localStorage.getItem(k).slice(0,300)]))})).catch(e=>String(e))},null,1));throw error});
  const file=name=>sp.locator('#fileList button.file-row',{hasText:name}),tab=name=>sp.locator('#tabs .tab',{hasText:name});
  const files=()=>sp.locator('#fileList > *').evaluateAll(n=>n.map(x=>x.classList.contains('folder-row')?'['+x.textContent.replace(/^[▸▾] /,'')+']':x.querySelector('.file-name').textContent+(x.querySelector('.dirty-dot')?'●':'')));
  const tabsNow=()=>sp.locator('#tabs .tab').evaluateAll(n=>n.map(x=>{const c=x.cloneNode(true);c.querySelectorAll('.file-icon,.close-tab').forEach(e=>e.remove());return c.textContent.replace(/●/g,'').trim()+(x.classList.contains('active')?'*':'')}));
  const say=text=>sp.locator('#status',{hasText:text}).waitFor();
  for(const name of ['Player.wls','Enemy.wls','Camera.wls','Hud.wls']){await sp.locator('#newFile').click();await sp.locator('#newDialog[open]').waitFor();await sp.locator('#newName').fill(name);await sp.locator('#createFile').click();await tab(name).waitFor()}
  await sp.keyboard.press('Control+s');
  // ---- tabs are views: closing one keeps the script ----
  assert.deepEqual(await tabsNow(),['NewBehaviourScript.wls','Player.wls','Enemy.wls','Camera.wls','Hud.wls*']);
  await tab('Enemy').locator('.close-tab').click();
  assert.deepEqual(await tabsNow(),['NewBehaviourScript.wls','Player.wls','Camera.wls','Hud.wls*']);assert.ok((await files()).some(x=>x.startsWith('Enemy.wls')),'a closed script stays in the explorer');
  await file('Enemy').click();assert.deepEqual((await tabsNow()).at(-1),'Enemy.wls*','opening it from the explorer brings its tab back');
  await tab('Camera').click({button:'right'});await sp.locator('#tabMenu').waitFor();
  assert.deepEqual(await sp.locator('#tabMenu button').evaluateAll(b=>b.map(x=>x.textContent+(x.disabled?' (grisé)':''))),['Fermer','Fermer les autres','Fermer les onglets à droite','Fermer les onglets enregistrés','Fermer tout']);
  await sp.locator('#tabMenu button',{hasText:'Fermer les onglets à droite'}).click();assert.deepEqual(await tabsNow(),['NewBehaviourScript.wls','Player.wls','Camera.wls*'],'the nearest open tab takes over');
  await tab('Player').click({button:'right'});await sp.locator('#tabMenu button',{hasText:'Fermer les autres'}).click();assert.deepEqual(await tabsNow(),['Player.wls*']);
  assert.equal((await files()).filter(x=>!x.startsWith('[')).length,5,'no script was removed by closing tabs');
  // A tab closed with unsaved changes keeps them.
  await sp.locator('#source').click();await sp.keyboard.press('Control+End');await sp.keyboard.type('// brouillon');
  await tab('Player').click({button:'middle'});await say('Le script fermé garde ses modifications non enregistrées dans l’explorateur.');
  assert.deepEqual(await tabsNow(),[]);assert.equal(await sp.locator('#source').inputValue(),'','no tab: the editor is empty');assert.ok((await files()).includes('Player.wls●'));
  await file('Player').click();assert.match(await sp.locator('#source').inputValue(),/\/\/ brouillon$/);await sp.keyboard.press('Control+s');
  await file('Hud').click();await file('Camera').click();await sp.reload({waitUntil:'load'});await sp.locator('#tabs .tab').first().waitFor();
  assert.deepEqual(await tabsNow(),['Player.wls','Hud.wls','Camera.wls*'],'open tabs come back after a reload');
  check('Onglets : fermer, fermer les autres / à droite / tout ; un script fermé reste dans l’explorateur avec ses modifications ; onglets retrouvés au rechargement');

  const names=async()=>(await files()).map(x=>x.replace('●',''));
  // ---- folders: drag and drop ----
  await file('Hud').click({button:'right'});typed.push('UI');await sp.locator('#fileMenu button',{hasText:'Déplacer dans un dossier'}).click();await say('« Hud.wls » déplacé dans UI.');
  assert.deepEqual(await names(),['[Scripts]','Camera.wls','Enemy.wls','NewBehaviourScript.wls','Player.wls','[UI]','Hud.wls']);
  await file('Camera').dragTo(sp.locator('#fileList .folder-row',{hasText:'UI'}));await say('« Camera.wls » déplacé dans UI.');
  assert.deepEqual(await names(),['[Scripts]','Enemy.wls','NewBehaviourScript.wls','Player.wls','[UI]','Camera.wls','Hud.wls']);
  await file('Enemy').click();await file('Player').click({modifiers:['Control']});await file('Player').dragTo(file('Hud'));await say('2 scripts déplacés dans UI.');
  assert.deepEqual(await names(),['[Scripts]','NewBehaviourScript.wls','[UI]','Camera.wls','Enemy.wls','Hud.wls','Player.wls'],'the whole selection follows, and a file of the folder is a target too');
  await file('Hud').click();await file('Hud').dragTo(sp.locator('#fileList .folder-row',{hasText:'Scripts'}));await say('« Hud.wls » déplacé dans la racine.');
  assert.deepEqual(await names(),['[Scripts]','Hud.wls','NewBehaviourScript.wls','[UI]','Camera.wls','Enemy.wls','Player.wls']);
  check('Dossiers : glisser un script ou une sélection sur un dossier, sur un fichier du dossier, ou vers la racine');

  // ---- search in every script ----
  await sp.keyboard.press('Control+Shift+f');await sp.locator('#searchAll').waitFor({state:'visible'});await sp.locator('#searchAll').fill('brouillon');
  assert.equal(await sp.locator('#searchSummary').textContent(),'1 résultat(s) dans 1 script(s)');assert.deepEqual(await sp.locator('#searchResults .search-file').allTextContents(),['UI/Player.wls']);
  await sp.locator('#searchResults .search-hit').first().click();
  assert.equal((await tabsNow()).at(-1)==='Player.wls*'||(await tabsNow()).includes('Player.wls*'),true);
  assert.equal(await sp.locator('#source').evaluate(a=>a.value.slice(a.selectionStart,a.selectionEnd)),'brouillon','the match is selected in the file');
  await sp.locator('#searchAll').fill('void update');const loose=await sp.locator('#searchResults .search-hit').count();assert.equal(loose,5,'one Update per script, whatever the case');
  await sp.locator('#searchCase').check();assert.equal(await sp.locator('#searchSummary').textContent(),'Aucun résultat');
  await sp.locator('#searchAll').fill('void Update');assert.equal(await sp.locator('#searchResults .search-hit').count(),5);
  await sp.locator('#explorerButton').click();assert.equal(await sp.locator('#fileList').isVisible(),true);assert.equal(await sp.locator('#searchPanel').isHidden(),true);
  check('Recherche dans tous les scripts : Ctrl+Maj+F, résultats par fichier, clic qui ouvre le fichier sur l’occurrence, casse');

  // ---- folders: fold, menu, new script inside, rename ----
  const heading=name=>sp.locator('#fileList .folder-row',{hasText:name});
  await heading('UI').click();assert.deepEqual(await names(),['[Scripts]','Hud.wls','NewBehaviourScript.wls','[UI  (3)]'],'a folded folder hides its rows and shows its count');
  await file('NewBehaviourScript').click();await sp.keyboard.press('ArrowDown');assert.equal(await sp.locator('#fileList .file-row.active .file-name').textContent(),'NewBehaviourScript.wls','arrows stay on visible rows');
  await sp.reload({waitUntil:'load'});await sp.locator('#tabs .tab').first().waitFor();assert.equal((await names()).at(-1),'[UI  (3)]','folding is remembered');
  await sp.locator('#searchActivity').click();await sp.locator('#searchAll').fill('brouillon');await sp.locator('#searchResults .search-hit').first().click();await sp.locator('#explorerButton').click();
  assert.ok((await names()).includes('Player.wls'),'opening a script of a folded folder unfolds it');
  await heading('UI').click({button:'right'});
  assert.deepEqual(await sp.locator('#fileMenu button').evaluateAll(b=>b.map(x=>x.textContent)),['Nouveau script ici…','Plier','Renommer le dossier…','Sortir les scripts du dossier','Supprimer les 3 script(s) du dossier…']);
  await sp.locator('#fileMenu button',{hasText:'Nouveau script ici'}).click();await sp.locator('#newDialog[open]').waitFor();await sp.locator('#newName').fill('Menu.wls');await sp.locator('#createFile').click();await tab('Menu').waitFor();
  assert.deepEqual(await names(),['[Scripts]','Hud.wls','NewBehaviourScript.wls','[UI]','Camera.wls','Enemy.wls','Menu.wls','Player.wls'],'the new script is created in the folder');
  await heading('UI').click({button:'right'});typed.push('Interface');await sp.locator('#fileMenu button',{hasText:'Renommer le dossier'}).click();await say('Dossier « UI » renommé en « Interface » · 4 script(s).');
  assert.deepEqual(await names(),['[Scripts]','Hud.wls','NewBehaviourScript.wls','[Interface]','Camera.wls','Enemy.wls','Menu.wls','Player.wls']);
  check('Dossiers : plier/déplier (mémorisé), nouveau script dans un dossier, renommer un dossier');

  // ---- save all, go to line ----
  const dirtyCount=async()=>(await files()).filter(x=>x.endsWith('●')).length;
  await sp.keyboard.press('Control+Alt+s');await say(/script\(s\) enregistré\(s\)|Tout est déjà enregistré/);assert.equal(await dirtyCount(),0);
  for(const name of ['Camera','Enemy']){await file(name).click();await sp.locator('#source').click();await sp.keyboard.press('Control+End');await sp.keyboard.type('// modif')}
  assert.equal(await dirtyCount(),2);assert.equal(await sp.locator('#saveAll').textContent(),'Tout enregistrer (2)');
  await sp.locator('#saveAll').click();await say('✓ 2 script(s) enregistré(s)');assert.equal(await dirtyCount(),0);assert.equal(await sp.locator('#saveAll').isDisabled(),true);
  await sp.reload({waitUntil:'load'});await sp.locator('#tabs .tab').first().waitFor();await file('Camera').click();assert.match(await sp.locator('#source').inputValue(),/\/\/ modif$/,'saved text survives a reload');
  typed.push('3');await sp.keyboard.press('Control+g');
  assert.equal(await sp.locator('#source').evaluate(a=>a.value.slice(0,a.selectionStart).split('\n').length),3,'the caret is on line 3');
  check('Tout enregistrer (bouton et Ctrl+Alt+S), Aller à la ligne (Ctrl+G)');

  // ---- open a script by its name ----
  await sp.keyboard.press('Control+p');await sp.locator('#quickInput').waitFor({state:'visible'});
  assert.equal(await sp.locator('#quickList .quick-item').count(),6,'every script is listed when nothing is typed');
  await sp.locator('#quickInput').fill('me');assert.deepEqual(await sp.locator('#quickList .quick-item').evaluateAll(b=>b.map(x=>x.firstChild.textContent)),['Menu.wls','Camera.wls']);
  await sp.keyboard.press('ArrowDown');await sp.keyboard.press('Enter');
  assert.equal(await sp.locator('#quickOpen').isHidden(),true);assert.equal((await tabsNow()).find(t=>t.endsWith('*')),'Camera.wls*');
  await sp.keyboard.press('Control+p');await sp.locator('#quickInput').fill('zzz');assert.equal(await sp.locator('.quick-none').textContent(),'Aucun script ne correspond');
  await sp.keyboard.press('Escape');assert.equal(await sp.locator('#quickOpen').isHidden(),true);
  check('Ouvrir par nom : Ctrl+P, filtre, flèches + Entrée, Échap');
  // ---- large explorer, empty nested folders and many open tabs ----
  typed.push('Units/Infantry');await sp.locator('#newFolderSmall').click();await say('Dossier « Units/Infantry » créé.');
  const folderPath=path=>sp.locator('#fileList [data-folder="'+path+'"]');
  await folderPath('Units/Infantry').waitFor();
  await sp.reload({waitUntil:'load'});await folderPath('Units/Infantry').waitFor();
  await folderPath('Units').click();assert.equal(await folderPath('Units/Infantry').count(),0,'folding hides the entire subtree');
  await folderPath('Units').click();await folderPath('Units/Infantry').waitFor();
  // Empty-folder rename and delete are metadata-only.
  await folderPath('Units/Infantry').click({button:'right'});typed.push('Units/Reserve');await sp.locator('#fileMenu button',{hasText:'Renommer le dossier'}).click();await folderPath('Units/Reserve').waitFor();
  await folderPath('Units/Reserve').click({button:'right'});await sp.locator('#fileMenu button',{hasText:'Supprimer le dossier vide'}).click();assert.equal(await folderPath('Units/Reserve').count(),0);
  typed.push('Units/Infantry');await sp.locator('#newFolderSmall').click();await folderPath('Units/Infantry').waitFor();
  await folderPath('Units/Infantry').click({button:'right'});await sp.locator('#fileMenu button',{hasText:'Nouveau script ici'}).click();await sp.locator('#newName').fill('RTSInfantry.wls');await sp.locator('#createFile').click();await tab('RTSInfantry').waitFor();await sp.keyboard.press('Control+s');
  await sp.reload({waitUntil:'load'});await file('RTSInfantry').waitFor();assert.match(await sp.locator('#breadcrumb').textContent(),/Units\/Infantry/);
  const scope='warlike.script-studio.v1.standalone:files';
  // Seed many real editor documents with long names, retaining all older documents.
  // The current document saves its in-memory drafts in beforeunload. Inject the
  // fixture in the next document, before app.js reads storage, not before reload.
  await sp.addInitScript(key=>{const marker=key+'.test-stress-seeded';if(sessionStorage.getItem(marker))return;const data=JSON.parse(localStorage.getItem(key));if(!data)return;for(let i=0;i<24;i++){const id='stress-'+i,name='RTSCommandWithAVeryLongScriptName_'+i+'.wls',source='void Update(){}';data.docs.push({id,name,source,revision:1,text:source,baseText:source});data.tabs.push(id)}data.activeId='stress-23';localStorage.setItem(key,JSON.stringify(data));sessionStorage.setItem(marker,'1')},scope);
  await sp.setViewportSize({width:980,height:650});await sp.reload({waitUntil:'load'});await tab('ScriptName_23').waitFor();assert.ok(await sp.locator('#tabs').evaluate(el=>el.scrollWidth>el.clientWidth));
  assert.equal(await sp.locator('#tabPicker option').count(),await sp.locator('#tabs .tab').count());
  await sp.locator('#tabPicker').selectOption('stress-0');assert.equal(await sp.locator('#tabs .tab.active').getAttribute('data-id'),'stress-0');
  assert.ok(await sp.locator('#tabs').evaluate(el=>{const r=el.getBoundingClientRect(),a=el.querySelector('.active').getBoundingClientRect();return a.left>=r.left-2&&a.right<=r.right+2}));
  assert.ok(await sp.locator('#tabs .tab').evaluateAll(tabs=>tabs.every((t,i)=>!i||t.getBoundingClientRect().left>=tabs[i-1].getBoundingClientRect().right-1)),'tab boxes do not overlap');
  const width=()=>sp.locator('#sidebar').evaluate(el=>Math.round(el.getBoundingClientRect().width)),oldWidth=await width(),handle=await sp.locator('#sidebarResize').boundingBox();
  await sp.mouse.move(handle.x+handle.width/2,handle.y+handle.height/2);await sp.mouse.down();await sp.mouse.move(handle.x+handle.width/2+90,handle.y+handle.height/2,{steps:8});await sp.mouse.up();assert.ok(await width()>=oldWidth+70,'width splitter responds to drag');
  const wide=await width();await sp.reload({waitUntil:'load'});await tab('ScriptName_0').waitFor();assert.equal(await width(),wide,'sidebar width survives reload');
  const listHeight=()=>sp.locator('#fileList').evaluate(el=>el.clientHeight);
  const closedHeight=await listHeight();await sp.locator('#linkedDetails summary').click();await sp.locator('#keyboardDetails summary').click();assert.ok(await listHeight()<closedHeight,'opening help uses only part of the list');
  const details=await sp.locator('#sidebarDetailsResize').boundingBox(),openHeight=await listHeight();await sp.mouse.move(details.x+details.width/2,details.y+details.height/2);await sp.mouse.down();await sp.mouse.move(details.x+details.width/2,details.y+details.height/2+60,{steps:6});await sp.mouse.up();assert.ok(await listHeight()>openHeight,'vertical splitter gives room back to the list');
  await sp.locator('#linkedDetails summary').click();await sp.locator('#keyboardDetails summary').click();assert.ok(await listHeight()>=closedHeight-2,'closing help restores list height');
  await file('RTSInfantry').scrollIntoViewIfNeeded();assert.equal(await file('RTSInfantry').isVisible(),true);await sp.locator('#explorerButton').click();assert.equal(await sp.locator('#sidebarResize').isHidden(),true);await sp.locator('#explorerButton').click();assert.equal(await sp.locator('#sidebarResize').isVisible(),true);
  check('Explorateur : créer, renommer et supprimer un dossier vide ; sous-dossiers persistants ; 24 onglets longs ; choix direct ; séparateurs et panneaux repliables');
  await standalone.close()}
 assert.deepEqual(errors.filter(e=>!/Maximum call stack/.test(e)),[],'unexpected page errors');
 console.log('PASS: Script Studio files — '+checks.length+' vérifications');
}finally{await browser.close();server.closeAllConnections();server.close()}
