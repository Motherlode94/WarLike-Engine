import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const root=new URL('../',import.meta.url);
const read=file=>readFileSync(new URL(file,root),'utf8');
const html=read('index.html'),js=read('js/ui/unity-menubar.js'),css=read('css/unity-menubar.css');

test('Unity menu bar is loaded after the existing menu modules and themes',()=>{
 assert.ok(html.indexOf('js/ui/unity-menubar.js')>html.indexOf('js/ui/focus-menu.js'));
 assert.ok(html.indexOf('css/unity-menubar.css')>html.indexOf('css/focus-menu.css'));
});

test('menus follow Unity order and cover its standard entries',()=>{
 assert.match(js,/MENU_ORDER=\['Fichier','Édition','Assets','GameObject','Component','Game','Outils','Window','Aide'\]/);
 for(const entry of ['3D Object','2D Object','Effects','Light','Audio','Video','UI','Caméra','Créer un objet vide enfant','Rendre parent','Retirer le parent','Tout sélectionner','Cadrer la sélection','Pause','Step','General','Dispositions','Importer un package','Build · Exporter le jeu Web…'])
  assert.ok(js.includes("'"+entry+"'"),entry);
 for(const key of ['Ctrl+Shift+N','Alt+Shift+N','Ctrl+Shift+A','Ctrl+A','Ctrl+P','Ctrl+B'])assert.ok(js.includes("'"+key+"'"),key);
});

test('menu entries reuse existing commands instead of duplicating features',()=>{
 assert.match(js,/createSceneItem/);
 assert.match(js,/addObjectComponent\(owner,option\.id,workspace\.mode\)/);
 assert.match(js,/record\('Ajouter '\+option\.name\)/);
 assert.match(js,/reparentSelected/);
 // Original controls stay in the DOM so their IDs and listeners survive.
 assert.match(js,/classList\.add\('unity-menu-legacy'\)/);
 assert.doesNotMatch(js,/\.remove\(\)\s*;?\s*\/\/\s*legacy/);
 assert.match(css,/\.unity-menu-legacy\{display:none\}/);
 // Unclaimed plugin entries are still reachable.
 assert.match(js,/function unclaimedLegacy/);
});

test('menu is presentation only: no project data or storage is touched',()=>{
 assert.doesNotMatch(js,/localStorage/);
 assert.doesNotMatch(js,/warlike\.hub\.project/);
 assert.doesNotMatch(js,/state\.entities\s*=/);
});

test('ordering observer cannot loop and the CSS adds no !important',()=>{
 assert.match(js,/if\(wanted\.every\(\(d,i\)=>d===known\[i\]\)\)return;/);
 assert.doesNotMatch(css,/!\s*important/);
 assert.match(css,/prefers-reduced-motion/);
});

test('Hierarchy right-click opens the Unity context menu with real commands',()=>{
 assert.match(js,/export function openUnityContextMenu/);
 assert.match(js,/closest\?\.\('#objects'\)/);
 for(const entry of ['Couper','Coller comme enfant','Sélectionner les enfants','Renommer'])assert.ok(js.includes("'"+entry+"'"),entry);
 assert.match(js,/deleteSelected\(\)/);
 // Only the Hierarchy is taken over; the Scene view keeps its placement menu.
 assert.doesNotMatch(js,/closest\?\.\('#viewport'\)/);
});

test('component ⋮ and right-click menus reuse the card actions in Unity order',()=>{
 assert.match(js,/function componentCardItems\(card\)/);
 assert.match(js,/componentOrder=\[\/\^Réinitialiser\//);
 assert.match(js,/run:\(\)=>b\.click\(\)/);
 assert.match(js,/\.inspector-component>summary \.component-menu-toggle/);
});

test('Unity GameObject view commands and Assets > Create are wired to real actions',()=>{
 for(const entry of ['Déplacer vers la vue','Aligner avec la vue','Aligner la vue sur la sélection'])assert.ok(js.includes("'"+entry+"'"),entry);
 assert.match(js,/key==='f'&&\(event\.shiftKey\|\|event\.altKey\)/);
 assert.match(js,/updateAffineEditorPose3d\(o,previous,reference\)/);
 assert.match(js,/action\('Dossier'.*warlike:create-asset-folder/,'Create > Folder makes a real Project folder, not a document');
 for(const type of ['scene','prefab','animationClip','material','physicMaterial','renderTexture','shaderGraph','audioMixer','spriteAtlas'])assert.ok(js.includes("projectDocument('"+type+"'"),type);
 assert.match(js,/function installProjectContextMenu/);
 assert.match(read('js/ui/visual-asset-packs.js'),/\['project-documents','Documents'\]/);
});
