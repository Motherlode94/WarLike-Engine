#!/usr/bin/env node
// Prepares the Godot runtime files for the Cloudflare R2 bucket `warlike-engine-runtime`.
// DRY RUN ONLY: it writes a manifest + headers/CORS files next to the runtime directory and prints the
// upload commands. It never contacts Cloudflare and never reads credentials (WL-PR-006: the owner runs the upload).
// usage: node prepare-r2.mjs <runtime-dir> <out-dir> [version]
import {readdir,readFile,writeFile,mkdir,stat} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import path from 'node:path';
const [,,dir,out,version='4.8-stable']=process.argv;
if(!dir||!out){console.error('usage: prepare-r2.mjs <runtime-dir> <out-dir> [version]');process.exit(2)}
const BUCKET='warlike-engine-runtime';
const types={'.wasm':'application/wasm','.js':'text/javascript','.pck':'application/octet-stream','.html':'text/html','.json':'application/json'};
const files=(await readdir(dir)).filter(f=>!f.startsWith('.')).sort();
const manifest={bucket:BUCKET,godot:version,build:'web_nothreads_release',generated:new Date().toISOString().slice(0,10),files:[]};
for(const name of files){
 const data=await readFile(path.join(dir,name));
 manifest.files.push({name,key:`godot/${version}/${name}`,bytes:(await stat(path.join(dir,name))).size,sha256:createHash('sha256').update(data).digest('hex'),contentType:types[path.extname(name)]||'application/octet-stream'});
}
await mkdir(out,{recursive:true});
await writeFile(path.join(out,'runtime-manifest.json'),JSON.stringify(manifest,null,1)+'\n');
// R2 CORS rules (wrangler r2 bucket cors set / dashboard). Origins are placeholders for the owner to fill.
await writeFile(path.join(out,'r2-cors.json'),JSON.stringify({rules:[{allowed:{origins:['https://REPLACE-WITH-EDITOR-ORIGIN'],methods:['GET','HEAD'],headers:['*']},exposeHeaders:['Content-Length','Content-Type','ETag'],maxAgeSeconds:86400}]},null,1)+'\n');
// Immutable, versioned keys: long cache is safe because the version is in the path.
await writeFile(path.join(out,'r2-upload-commands.txt'),manifest.files.map(f=>`wrangler r2 object put ${BUCKET}/${f.key} --file ${path.join(dir,f.name)} --content-type ${f.contentType} --cache-control "public, max-age=31536000, immutable"`).join('\n')+'\n');
console.log(`${manifest.files.length} files, ${manifest.files.reduce((a,f)=>a+f.bytes,0)} bytes → ${out} (nothing uploaded)`);
