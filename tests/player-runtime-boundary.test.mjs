import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {playerModules} from '../js/core/player-modules.js';import {isAuthoringModule,looksLikeEditorModule,playerBoundaryProblems,SHARED_EDITOR_NAMED_MODULES,EDITOR_PAGE_IDS_READ_BY_PLAYER} from '../js/core/player-boundary.js';import {bundlePlayer,playerBundleProblems} from '../scripts/build-player-bundle.mjs';import {gameRuntimeFiles,gameBuildHtml} from '../js/core/game-build.js';
test('player transitive module closure contains no authoring entrypoints or ui directory',()=>{
 assert.ok(playerModules.includes('js/runtime/bootstrap.js'));assert.ok(playerModules.includes('js/core/play-session.js'));for(const file of playerModules)assert.ok(!file.startsWith('js/ui/')&&!['js/editor.js','js/core/scene.js','js/core/history.js','js/core/project-hub.js','js/core/input.js'].includes(file),file);
 const manifest=JSON.parse(readFileSync(new URL('../runtime-files.json',import.meta.url)));const files=gameRuntimeFiles(manifest.files,{project:{scenes:[]}});assert.ok(!files.includes('js/editor.js'));assert.ok(!files.some(f=>f.startsWith('js/ui/')));
});
test('export document is player-only, escapes project data and has no Hub or Inspector shell',()=>{
 const html=gameBuildHtml('editor template',{format:'warlike.game.v1',project:{title:'A < B',scenes:[]}});assert.ok(html.includes('A &lt; B'));assert.ok(html.includes('id="canvas3d"'));assert.ok(!/id="(?:hubOverlay|properties|history|projectPanel|hierarchyPanel)"/.test(html));assert.ok(!html.includes('src="./js/editor.js"'));assert.ok(html.includes('runtime-profiler.css'));
});

test('one Editor / Engine boundary: every editor-named module of the player is declared with its reason',()=>{
 assert.deepEqual(playerBoundaryProblems(playerModules),[]);
 const shared=playerModules.filter(looksLikeEditorModule);
 assert.deepEqual(shared.sort(),Object.keys(SHARED_EDITOR_NAMED_MODULES).sort());
 for(const reason of Object.values(SHARED_EDITOR_NAMED_MODULES))assert.ok(reason.length>20);
 // A new editor module pulled into the game, an authoring module or a stale declaration is reported.
 assert.match(playerBoundaryProblems([...playerModules,'js/core/terrain-editor-brush.js']).join('\n'),/non déclaré.*terrain-editor-brush/);
 assert.match(playerBoundaryProblems([...playerModules,'js/ui/inspector.js']).join('\n'),/module d’édition.*js\/ui\/inspector\.js/);
 assert.match(playerBoundaryProblems(playerModules.filter(f=>f!=='js/core/editor-clipboard.js')).join('\n'),/périmée.*editor-clipboard/);
});
test('the build checks the modules esbuild really bundles, not only the import scan',async()=>{
 assert.deepEqual(playerBundleProblems(['js/core/state.js'],['js/core/state.js']),[]);
 assert.match(playerBundleProblems(['js/core/state.js','js/core/hidden.js'],['js/core/state.js']).join('\n'),/absent de js\/core\/player-modules\.js : js\/core\/hidden\.js/);
 assert.match(playerBundleProblems(['js/core/state.js','js/ui/docking.js'],['js/core/state.js','js/ui/docking.js']).join('\n'),/module d’édition/);
 assert.deepEqual(playerBundleProblems([]),['aucun module résolu dans le lecteur']);
 const code=await bundlePlayer();// throws when the real bundle crosses the boundary
 assert.ok(code.length>100000);
});
test('engine code reads no editor page element except the declared, optional ones',()=>{
 const editorIds=new Set([...readFileSync(new URL('../index.html',import.meta.url),'utf8').matchAll(/id="([^"]+)"/g)].map(m=>m[1]));
 const playerIds=new Set([...gameBuildHtml(readFileSync(new URL('../index.html',import.meta.url),'utf8'),{format:'warlike.game.v1',project:{title:'x',scenes:[]}}).matchAll(/id="([^"]+)"/g)].map(m=>m[1]));
 const found={};
 for(const file of playerModules.filter(f=>f.startsWith('js/')&&f.endsWith('.js'))){
  const source=readFileSync(new URL('../'+file,import.meta.url),'utf8');
  for(const m of source.matchAll(/getElementById\(['"]([\w-]+)['"]\)|querySelector(?:All)?\(['"]#([\w-]+)/g)){const id=m[1]||m[2];if(editorIds.has(id)&&!playerIds.has(id))(found[id]??=[]).push(file)}
 }
 assert.deepEqual(Object.keys(found).sort(),Object.keys(EDITOR_PAGE_IDS_READ_BY_PLAYER).sort(),JSON.stringify(found));
});
