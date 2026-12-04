// The game player (play.html, exported games) runs the Engine without the Editor:
// runtime 3D viewport without the Scene View camera, and 3D model catalogs on demand.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import path from 'node:path';

const root=path.resolve(import.meta.dirname,'..');
const staticImports=/(?:^|[;\n}])\s*(?:import|export)\s*(?:[^'"();]*?from\s*)?['"](\.{1,2}\/[^'"]+)['"]/g;
const dynamicImports=/import\(\s*['"](\.{1,2}\/[^'"]+\.m?js)['"]\s*\)/g;
function graph(entry,{dynamic}){
 const seen=new Set();
 const walk=file=>{if(seen.has(file)||!existsSync(file))return;seen.add(file);const source=readFileSync(file,'utf8').replace(/\/\*[\s\S]*?\*\//g,'');
  for(const match of source.matchAll(staticImports))walk(path.resolve(path.dirname(file),match[1]));
  if(dynamic)for(const match of source.matchAll(dynamicImports))walk(path.resolve(path.dirname(file),match[1]));};
 walk(path.join(root,entry));return new Set([...seen].map(file=>path.relative(root,file).split(path.sep).join('/')));
}

test('the player never loads the editor 3D camera, and starts without the 5 MB model catalogs',()=>{
 for(const entry of ['js/play-scene.js','js/game-build-player.js']){
  const all=graph(entry,{dynamic:true});
  for(const file of ['js/core/viewport-3d.js','js/core/viewport-3d-editor-camera.js'])assert.ok(!all.has(file),entry+' must not load '+file);
  for(const file of ['js/core/viewport-3d-runtime.js','js/core/viewport-3d-renderer.js','js/core/viewport-3d-game-flow.js','js/core/viewport-3d-picking.js'])assert.ok(all.has(file),entry+' loads '+file);
  const first=graph(entry,{dynamic:false});
  for(const file of ['js/assets/free-game-assets.js','js/assets/quaternius-game-assets.js','js/assets/kaykit-game-assets.js'])assert.ok(!first.has(file),entry+' must not import '+file+' before the game asks for it');
 }
 const bootstrap=readFileSync(path.join(root,'js/runtime/bootstrap.js'),'utf8');
 assert.match(bootstrap,/import \{initRuntime3d\} from '\.\.\/core\/viewport-3d-runtime\.js';/);
 assert.doesNotMatch(bootstrap,/\binit3d\(/);
});

test('the editor viewport is assembled from the renderer, game flow, picking and editor camera',()=>{
 const view=readFileSync(path.join(root,'js/core/viewport-3d.js'),'utf8');
 assert.match(view,/if\(!createRenderer3d\(vp\)\)return vp\.failureApi;\n createGameFlow3d\(vp\);\n createPicking3d\(vp\);\n createEditorCamera3d\(vp\);\n startViewportLoop3d\(vp\);/);
 const runtime=readFileSync(path.join(root,'js/core/viewport-3d-runtime.js'),'utf8');
 assert.doesNotMatch(runtime,/from '\.\/viewport-3d-editor-camera\.js'/);
 const editorCamera=readFileSync(path.join(root,'js/core/viewport-3d-editor-camera.js'),'utf8');
 assert.match(editorCamera,/if\(!view3d\.enabled\|\|!editorViewActive\(\)\)return;/,'Scene View input never runs during Play, except in the Scene view');
});

test('model catalogs: same list as before when loaded, nothing loaded in the player until asked',async()=>{
 const models=await import('../js/assets/real-models-3d.js');
 assert.equal(models.bundledModelsReady(),true,'the editor and tools see the full libraries at import');
 const {freeModels3d}=await import('../js/assets/free-game-assets.js'),{quaterniusModels3d}=await import('../js/assets/quaternius-game-assets.js'),{kaykitModels3d}=await import('../js/assets/kaykit-game-assets.js');
 assert.deepEqual(models.realModels3d.slice(0,freeModels3d.length+quaterniusModels3d.length+kaykitModels3d.length).map(a=>a.id),[...freeModels3d,...quaterniusModels3d,...kaykitModels3d].map(a=>a.id),'same order as the former static list');
 const script=`globalThis.__WARLIKE_RUNTIME__=true;
const m=await import(${JSON.stringify(new URL('../js/assets/real-models-3d.js',import.meta.url).href)});
const before=[m.bundledModelsReady(),!!m.model3dById('free-prototype-kit-animal-bison')];
m.registerBundledModels([{id:'free-prototype-kit-animal-bison',name:'Bison',shape:'glb',url:'./assets/free/kenney/prototype-kit/animal-bison.glb'},{id:'evil',shape:'glb',url:'https://example.com/x.glb'},{id:'up',shape:'glb',url:'./assets/../secret.glb'}]);
const registered=[!!m.model3dById('free-prototype-kit-animal-bison'),!!m.model3dById('evil'),!!m.model3dById('up')];
await m.ensureBundledModels();
console.log(JSON.stringify({before,registered,after:m.bundledModelsReady(),count:m.realModels3d.length,unique:new Set(m.realModels3d.map(a=>a.id)).size}));`;
 const run=spawnSync(process.execPath,['--input-type=module','-e',script],{encoding:'utf8'});
 assert.equal(run.status,0,run.stderr);
 const result=JSON.parse(run.stdout);
 assert.deepEqual(result.before,[false,false],'the player starts without the libraries');
 assert.deepEqual(result.registered,[true,false,false],'a live game registers only local bundled models it names');
 assert.equal(result.after,true);
 assert.equal(result.count,models.realModels3d.length,'loading afterwards completes the same list');
 assert.equal(result.unique,result.count,'no model is listed twice');
});

test('runtime pages declare themselves before any module runs',()=>{
 const play=readFileSync(path.join(root,'play.html'),'utf8');
 assert.ok(play.indexOf('globalThis.__WARLIKE_RUNTIME__=true')<play.indexOf('src="./js/play-scene.js"'));
 assert.match(readFileSync(path.join(root,'js/core/game-build.js'),'utf8'),/globalThis\.__WARLIKE_BUILD__=true;globalThis\.__WARLIKE_RUNTIME__=true;/);
 assert.match(readFileSync(path.join(root,'js/game-build-player.js'),'utf8'),/await ensureBundledModels\(\);\nconst \{startPlayer\}/);
});

test('exported games run one minified bundle that only reaches the files shipped beside it',async()=>{
 const {playerBundleFile,playerBundleRuntimeFiles}=await import('../js/core/player-bundle-files.js');
 const bundle=readFileSync(path.join(root,playerBundleFile),'utf8');
 assert.match(bundle,/^\/\/ Generated by scripts\/build-player-bundle\.mjs/);
 assert.ok(bundle.includes('__WARLIKE_IMPORT__'),'diagnostic module access for tests and debugging');
 const reached=new Set([...bundle.matchAll(/(?:from|import\()\s*"([^"]+)"/g)].map(m=>m[1]));
 const allowed=new Set(playerBundleRuntimeFiles.filter(file=>file!==playerBundleFile).map(file=>path.posix.relative(path.posix.dirname(playerBundleFile),file)).concat('@dimforge/rapier3d-compat','@dimforge/rapier2d-compat'));
 for(const specifier of reached)assert.ok(allowed.has(specifier),'unexpected file loaded by the bundle: '+specifier);
 assert.doesNotMatch(bundle,/viewport-3d-editor-camera|createEditorCamera3d/,'no editor camera in the game');
 const pkg=JSON.parse(readFileSync(path.join(root,'package.json'),'utf8'));
 assert.match(pkg.scripts['build:runtime'],/build-player-bundle\.mjs/);assert.match(pkg.devDependencies.esbuild,/^\d+\.\d+\.\d+$/,'pinned: the same sources always give the same bundle');
});
