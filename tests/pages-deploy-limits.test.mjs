// Cloudflare Pages (Free plan) refuses a deployment above 20,000 files or with any file over 25 MiB.
// Pages deploys the assembled dist/ output (scripts/build-web-output.mjs):
// production sources archived in the repository (Meshy_AI_* FBX exports and
// source textures, source-imports) are excluded there and do not count.
// https://developers.cloudflare.com/pages/platform/limits/
import test from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync,statSync} from 'node:fs';
import path from 'node:path';
import {isWebFile} from '../scripts/build-web-output.mjs';
const root=path.resolve(import.meta.dirname,'..');
const PAGES_MAX_FILES=20000,WARN_AT=19000,PAGES_MAX_BYTES=25*1024*1024;
function walk(dir,out){for(const entry of readdirSync(path.join(root,dir),{withFileTypes:true})){
 const relative=dir?dir+'/'+entry.name:entry.name;
 if(entry.isSymbolicLink()||!isWebFile(relative))continue;
 if(entry.isDirectory())walk(relative,out);else if(entry.isFile())out.push(relative)}return out}
const files=walk('',[]);
test('deployed site stays under the Cloudflare Pages file limit with headroom',()=>{
 assert.ok(files.length<WARN_AT,`${files.length} deployed files: Pages Free refuses deploys above ${PAGES_MAX_FILES}. Move asset packs to external storage (R2) or merge small files before adding more.`);
});
test('no deployed file exceeds the Cloudflare Pages 25 MiB per-file limit',()=>{
 const big=files.filter(f=>statSync(path.join(root,f)).size>PAGES_MAX_BYTES);
 assert.deepEqual(big,[],'Pages rejects files over 25 MiB: '+big.join(', ')+'. Archive them as production sources (Meshy_AI_*/source-imports) or optimize them.');
});
