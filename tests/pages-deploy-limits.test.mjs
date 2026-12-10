// Cloudflare Pages (Free plan) refuses a deployment above 20,000 files or with any file over 25 MiB.
// Pages build excludes oversized raw files in realistic-assets; all remaining published files count.
// https://developers.cloudflare.com/pages/platform/limits/
import test from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync,statSync} from 'node:fs';
import path from 'node:path';
const root=path.resolve(import.meta.dirname,'..');
const PAGES_MAX_FILES=20000,WARN_AT=19000,PAGES_MAX_BYTES=25*1024*1024;
const skip=new Set(['.git','node_modules','.validation-tools','.wrangler']);
function walk(dir,out){for(const entry of readdirSync(dir,{withFileTypes:true})){if(skip.has(entry.name))continue;const file=path.join(dir,entry.name);
 if(entry.isDirectory())walk(file,out);else if(entry.isFile())out.push(file)}return out}
const rawRoot=path.join(root,'assets','free','warlike','realistic-assets');
const isDeferredRaw=file=>file.startsWith(rawRoot+path.sep)&&statSync(file).size>PAGES_MAX_BYTES;
const files=walk(root,[]).filter(file=>!isDeferredRaw(file));
test('site stays under the Cloudflare Pages file limit with headroom',()=>{
 assert.ok(files.length<WARN_AT,`${files.length} files: Pages Free refuses deploys above ${PAGES_MAX_FILES}. Move asset packs to external storage (R2) or merge small files before adding more.`);
});
test('no file exceeds the Cloudflare Pages 25 MiB per-file limit',()=>{
 const big=files.filter(f=>statSync(f).size>PAGES_MAX_BYTES).map(f=>path.relative(root,f));
 assert.deepEqual(big,[],'Pages rejects files over 25 MiB: '+big.join(', '));
});
