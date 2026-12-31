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
 const manifestScript=readFileSync(path.join(root,'scripts/build-runtime-manifest.mjs'),'utf8');
 assert.ok(manifestScript.includes("'source-imports'"),'runtime manifest walk skips source imports');
 const runtime=JSON.parse(readFileSync(path.join(root,'runtime-files.json'),'utf8')).files;
 assert.ok(!runtime.some(f=>f.includes('source-imports/')),'runtime manifest has no source imports');
 assert.ok(!runtime.some(f=>/\.fbx$/i.test(f)),'runtime manifest has no FBX');
});
test('no deployed web file exceeds the Cloudflare Pages 25 MiB limit',()=>{
 const offenders=[];
 const walk=dir=>{
  for(const entry of readdirSync(path.join(root,dir),{withFileTypes:true})){
   if(entry.name==='source-imports'||entry.name==='source-assets'||entry.name==='node_modules')continue;
   const name=dir+'/'+entry.name;
   if(entry.isDirectory())walk(name);
   else if(entry.isFile()&&statSync(path.join(root,name)).size>LIMIT)offenders.push(name);
  }
 };
 for(const dir of ['assets','js','css'])walk(dir);
 assert.deepEqual(offenders,[],'files over 25 MiB must be archived as sources and optimized: '+offenders.join(', '));
});
