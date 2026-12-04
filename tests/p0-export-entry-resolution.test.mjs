import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {gameBuildHtml,gameRuntimeFiles} from '../js/core/game-build.js';
import {shippedModules} from './export-contents.mjs';
// A portable Web game's entrypoint must resolve relative to its own export
// folder, not to the editor or a CDN. This specifically guards the former
// /camera/js/editor.js 404 regression in P0 issue #47.
const root=new URL('../',import.meta.url);
const [template,manifest]=await Promise.all([
 readFile(new URL('../index.html',import.meta.url),'utf8'),
 readFile(new URL('../runtime-files.json',import.meta.url),'utf8').then(JSON.parse)
]);
const data={project:{title:'P0 smoke test',scenes:[]}};
test('game export boot script is inside every isolated scene subdirectory',()=>{
 const built=gameBuildHtml(template,data);
 assert.match(built,/<script type="module" src="\.\/js\/runtime\/player\.bundle\.js"><\/script>/);
 assert.doesNotMatch(built,/<script\b[^>]*type="module"[^>]*src="[^"]*js\/editor\.js/);
 assert.ok(built.includes('id="warlikeGameData"'));
 for(const folder of ['/camera/','/route/','/exports/2d/','/exports/3d/']){
  const base=new URL('http://localhost:8000'+folder);
  const entry=new URL('./js/runtime/player.bundle.js',base);
  const root=new URL('../../',entry),catalog=new URL('../assets/free-game-assets.js',entry);
  assert.equal(entry.pathname,folder+'js/runtime/player.bundle.js');
  assert.equal(root.pathname,folder,'the bundle sits two folders deep, like the modules it replaces');
  assert.equal(catalog.pathname,folder+'js/assets/free-game-assets.js');
 }
});
test('export contains player dependency modules without authoring code (no bare CDN dependency)',async()=>{
 assert.ok(Array.isArray(manifest.files));
 const files=new Set(gameRuntimeFiles(manifest.files,{project:{scenes:[]}}));
 const shipped=shippedModules(files);
 for(const name of ['index.html','js/runtime/player.bundle.js','js/game-build-player.js','js/runtime/bootstrap.js','js/core/runtime-session.js']){
  assert.ok(shipped.has(name),'Missing required export runtime file '+name);
  const source=await readFile(new URL('../'+name,import.meta.url));
  assert.ok(source.length>0,name+' must not be empty');
 }
 const boot=await readFile(new URL('../js/game-build-player.js',import.meta.url),'utf8');
 assert.match(boot,/await import\(['"]\.\/runtime\/bootstrap\.js['"]\)/);
 assert.ok(!shipped.has('js/editor.js'));assert.ok(![...shipped].some(f=>f.startsWith('js/ui/')));
 assert.deepEqual([...files].filter(f=>/\.m?js$/.test(f)).sort(),['js/assets/free-2d-assets.js','js/assets/free-game-assets.js','js/assets/imported-models-3d.js','js/assets/kaykit-game-assets.js','js/assets/life-sprites-2d.js','js/assets/quaternius-game-assets.js','js/assets/survival-sprites-2d.js','js/assets/warlike-original-models.js','js/runtime/player.bundle.js','native/dist/warlike_pathfinding.mjs','vendor/rapier2d/rapier.mjs','vendor/rapier3d/rapier.mjs'],'one engine file plus the files the export rewrites or that load their neighbours');
 assert.doesNotMatch(boot,/await import\(['"]\/(?:editor|camera)\//);
});
