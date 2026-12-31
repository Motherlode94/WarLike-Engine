import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync,statSync} from 'node:fs';
import path from 'node:path';

// Cloudflare Pages rejects any single deployed file over 25 MiB. Production
// 3D sources (FBX, source textures) are archived outside the web deployment;
// only optimized GLB/textures from the catalog are served.
const root=new URL('..',import.meta.url).pathname;
const LIMIT=25*1024*1024;
test('production sources are excluded from the web deployment and runtime manifest',async()=>{
 const {isWebFile}=await import('../scripts/build-web-output.mjs');
 assert.equal(isWebFile('assets/free/warlike/source-imports/iron-defiance/creatures/horror/horror-monster/model.fbx'),false);
 assert.equal(isWebFile('assets/free/warlike/source-imports/iron-defiance/creatures/horror/horror-monster/texture.png'),false);
 assert.equal(isWebFile('assets/free/warlike/realistic-assets/characters/nations/drc-soldier/drc-soldier.glb'),true);
 // Pages Functions are deployed from the repository root, never as static
 // files; tests and native sources are not web files either.
 assert.equal(isWebFile('functions/api/project.js'),false);
 assert.equal(isWebFile('tests/web-deployment-sources.test.mjs'),false);
 assert.equal(isWebFile('wrangler.toml'),false);
 // The served site keeps its entry points, headers and example scenes
 // (WARLIKE ONE reads examples/* and js/* cross-origin, see _headers).
 assert.equal(isWebFile('index.html'),true);
 assert.equal(isWebFile('native/dist/warlike_pathfinding.wasm'),true);
 assert.equal(isWebFile('dist/index.html'),false);
 assert.equal(isWebFile('play.html'),true);
 assert.equal(isWebFile('_headers'),true);
 assert.equal(isWebFile('examples/iron-defiance/cendre-01/warlike-scene.json'),true);
 const manifestScript=readFileSync(path.join(root,'scripts/build-runtime-manifest.mjs'),'utf8');
 assert.ok(manifestScript.includes("'source-imports'"),'runtime manifest walk skips source imports');
 const runtime=JSON.parse(readFileSync(path.join(root,'runtime-files.json'),'utf8')).files;
 assert.ok(!runtime.some(f=>f.includes('source-imports/')),'runtime manifest has no source imports');
 assert.ok(!runtime.some(f=>/\.fbx$/i.test(f)),'runtime manifest has no FBX');
});
test('the dist build is wired through package.json and wrangler.toml',()=>{
 const pkg=JSON.parse(readFileSync(path.join(root,'package.json'),'utf8'));
 assert.equal(pkg.scripts.build,'node scripts/build-web-output.mjs','Pages dashboard build command `npm run build` assembles dist/');
 const wrangler=readFileSync(path.join(root,'wrangler.toml'),'utf8');
 assert.ok(/^name = "warlike-engine"$/m.test(wrangler),'wrangler name matches the Pages project');
 assert.ok(/^pages_build_output_dir = "\.\/dist"$/m.test(wrangler),'Pages serves dist/, not the repository root');
 assert.ok(!/^\[build\]/m.test(wrangler),'Pages rejects [build] tables; the build command lives in the dashboard');
});
test('no deployed web file exceeds the Cloudflare Pages 25 MiB limit',async()=>{
 const {isWebFile}=await import('../scripts/build-web-output.mjs');
 const offenders=[];
 const walk=dir=>{
  for(const entry of readdirSync(path.join(root,dir),{withFileTypes:true})){
   const name=dir+'/'+entry.name;
   if(!isWebFile(name))continue;
   if(entry.isDirectory())walk(name);
   else if(entry.isFile()&&statSync(path.join(root,name)).size>LIMIT)offenders.push(name);
  }
 };
 for(const dir of ['assets','js','css'])walk(dir);
 assert.deepEqual(offenders,[],'files over 25 MiB must be archived as sources and optimized: '+offenders.join(', '));
});
