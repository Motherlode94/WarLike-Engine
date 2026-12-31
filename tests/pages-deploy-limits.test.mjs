// Verify the same set of files as the actual Cloudflare Pages build.
// Oversized production source files are archived and are not deployed.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync,statSync} from 'node:fs';
import path from 'node:path';
import {isWebFile} from '../scripts/build-web-output.mjs';
const root=path.resolve(import.meta.dirname,'..');
const PAGES_MAX_FILES=20000,WARN_AT=19000,PAGES_MAX_BYTES=25*1024*1024;
function walk(dir,out){
 for(const entry of readdirSync(path.join(root,dir),{withFileTypes:true})){
  const relative=dir?dir+'/'+entry.name:entry.name;
  if(!isWebFile(relative))continue;
  if(entry.isDirectory())walk(relative,out);
  else if(entry.isFile())out.push(relative);
 }
 return out;
}
const files=walk('',[]);
test('site stays under the Cloudflare Pages file limit with headroom',()=>{
 assert.ok(files.length<WARN_AT,`${files.length} files: Pages Free refuses deploys above ${PAGES_MAX_FILES}. Move asset packs to external storage (R2) or merge small files before adding more.`);
});
test('no file exceeds the Cloudflare Pages 25 MiB per-file limit',()=>{
 const big=files.filter(f=>statSync(path.join(root,f)).size>PAGES_MAX_BYTES);
 assert.deepEqual(big,[],'Pages rejects files over 25 MiB: '+big.join(', '));
});
test('production sources and generated output are excluded while shipped WASM is included',()=>{
 assert.equal(isWebFile('assets/free/warlike/source-imports/iron-defiance/model/texture.png'),false);
 assert.equal(isWebFile('assets/free/warlike/source-imports/iron-defiance/model/model.fbx'),false);
 assert.equal(isWebFile('dist/index.html'),false);
 assert.equal(isWebFile('native/dist/warlike_pathfinding.wasm'),true);
 assert.equal(isWebFile('assets/free/warlike/realistic-assets/model.glb'),true);
});
