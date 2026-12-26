// GODOT.02 — packages an exported Godot Web folder for a host that refuses files above 25 MiB (Cloudflare Pages).
// The WebAssembly binary is stored gzip-compressed under a content-hashed name; every file is listed in
// runtime.json with its size and SHA-256. Refuses to write a runtime that holds a file above the limit.
// Usage: node godot/hosting-proof/package.mjs <exported folder> [output folder = godot/hosting-proof/runtime]
import {createHash} from 'node:crypto';
import {gzipSync,constants} from 'node:zlib';
import {readFile,writeFile,mkdir,rm,readdir} from 'node:fs/promises';
import path from 'node:path';
export const PAGES_FILE_LIMIT=25*1024*1024;
const here=import.meta.dirname,source=path.resolve(process.argv[2]||''),output=path.resolve(process.argv[3]||path.join(here,'runtime'));
if(!process.argv[2])throw Error('Usage : node godot/hosting-proof/package.mjs <dossier exporté> [dossier de sortie]');
const sha=data=>createHash('sha256').update(data).digest(),hex=data=>sha(data).toString('hex'),sri=data=>'sha256-'+sha(data).toString('base64');
const html=await readFile(path.join(source,'index.html'),'utf8'),config=JSON.parse(html.match(/const GODOT_CONFIG = (\{.*\});/)[1]);
const wasm=await readFile(path.join(source,'index.wasm')),pck=await readFile(path.join(source,'index.pck')),engine=await readFile(path.join(source,'index.js'));
// mtime 0 and a fixed level: the same binary always gives the same compressed bytes, hence the same name.
const packed=gzipSync(wasm,{level:constants.Z_BEST_COMPRESSION});packed.writeUInt32LE(0,4);
// Content-hashed files live in immutable/: one _headers rule gives the whole folder a one-year immutable cache.
await rm(output,{recursive:true,force:true});await mkdir(path.join(output,'immutable'),{recursive:true});
const files={},put=async(name,data,extra={})=>{if(data.length>PAGES_FILE_LIMIT)throw Error(name+' : '+data.length+' octets, au-dessus de la limite de 25 Mio');await writeFile(path.join(output,name),data);return {path:name,bytes:data.length,sha256:hex(data),...extra}};
files.wasm=await put('immutable/index.'+hex(packed).slice(0,12)+'.wasm.gz',packed,{encoding:'gzip',rawBytes:wasm.length,rawSha256:hex(wasm)});
files.pack=await put('immutable/index.'+hex(pck).slice(0,12)+'.pck',pck);
files.engine=await put('immutable/godot.'+hex(engine).slice(0,12)+'.js',engine,{integrity:sri(engine)});
// Loaded by Godot itself next to the executable path: names are fixed by the engine.
files.worklets=[];for(const name of (await readdir(source)).filter(n=>/^index\.audio\..*\.js$/.test(n)).sort())files.worklets.push(await put(name,await readFile(path.join(source,name))));
const godot=(html.match(/Godot Engine v?([0-9][^\s<"]*)/)||[])[1]||null;
const manifest={schema:'warlike.godot-runtime.v1',godot:process.env.GODOT_VERSION||godot||'4.7.2-stable',threads:false,executable:'index',
 config:{args:config.args,canvasResizePolicy:config.canvasResizePolicy,emscriptenPoolSize:config.emscriptenPoolSize,godotPoolSize:config.godotPoolSize,focusCanvas:config.focusCanvas,experimentalVK:config.experimentalVK,gdextensionLibs:config.gdextensionLibs},files};
await writeFile(path.join(output,'runtime.json'),JSON.stringify(manifest,null,1)+'\n');
console.log('WASM '+wasm.length+' octets → '+packed.length+' octets compressés ('+files.wasm.path+')');
console.log('Plus gros fichier : '+Math.max(packed.length,pck.length,engine.length)+' octets ; limite '+PAGES_FILE_LIMIT);
