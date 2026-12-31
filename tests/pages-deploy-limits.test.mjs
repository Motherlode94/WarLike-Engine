// Cloudflare Pages (Free plan) refuses a deployment above 20,000 files or with any file over 25 MiB.
// The deployed set is dist/, assembled by scripts/build-web-output.mjs (`npm run build`):
// production sources (source-imports/, FBX) and non-web top-level entries never reach Pages,
// and oversized raw files in realistic-assets stay deferred. Measure exactly that set, using
// isWebFile as the single source of truth, so this guard cannot drift from the real deployment.
// https://developers.cloudflare.com/pages/platform/limits/
import test from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync,statSync} from 'node:fs';
import path from 'node:path';
import {isWebFile} from '../scripts/build-web-output.mjs';
const root=path.resolve(import.meta.dirname,'..');
const PAGES_MAX_FILES=20000,WARN_AT=19000,PAGES_MAX_BYTES=25*1024*1024;
const skip=new Set(['.git','node_modules','dist','.validation-tools','.wrangler']);
function walk(dir,out){for(const entry of readdirSync(dir,{withFileTypes:true})){if(skip.has(entry.name))continue;const file=path.join(dir,entry.name);
 if(entry.isDirectory())walk(file,out);else if(entry.isFile())out.push(file)}return out}
const rawRoot=path.join(root,'assets','free','warlike','realistic-assets');
const isDeferredRaw=file=>file.startsWith(rawRoot+path.sep)&&statSync(file).size>PAGES_MAX_BYTES;
const files=walk(root,[]).filter(file=>isWebFile(path.relative(root,file).split(path.sep).join('/'))&&!isDeferredRaw(file));
test('site stays under the Cloudflare Pages file limit with headroom',()=>{
 assert.ok(files.length<WARN_AT,`${files.length} files: Pages Free refuses deploys above ${PAGES_MAX_FILES}. Move asset packs to external storage (R2) or merge small files before adding more.`);
});
test('no deployed file exceeds the Cloudflare Pages 25 MiB per-file limit',()=>{
 const big=files.filter(f=>statSync(f).size>PAGES_MAX_BYTES).map(f=>path.relative(root,f));
 assert.deepEqual(big,[],'Pages rejects files over 25 MiB: '+big.join(', '));
});
