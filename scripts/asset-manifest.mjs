// Inventory of assets/ for the R2 migration plan (docs/assets-r2-migration-plan.md). Read-only on the repository.
//   node scripts/asset-manifest.mjs write <file.json>      path, bytes and SHA-256 of every file under assets/
//   node scripts/asset-manifest.mjs verify <file.json> <base URL>   checks that <base URL>/<path> serves each file:
//        status 200, same size, and (with --hash) same SHA-256. Prints what is missing or different; exit 1 if any.
// Nothing is uploaded or deleted by this script.
import {createHash} from 'node:crypto';
import {readFile,readdir,stat,writeFile} from 'node:fs/promises';
import path from 'node:path';
const root=path.resolve(import.meta.dirname,'..'),[command,file,base,...flags]=process.argv.slice(2);
async function* walk(dir){for(const entry of await readdir(dir,{withFileTypes:true})){const full=path.join(dir,entry.name);if(entry.isDirectory())yield* walk(full);else if(entry.isFile())yield full}}
if(command==='write'&&file){
 const files=[];let bytes=0;
 for await(const full of walk(path.join(root,'assets'))){const data=await readFile(full);bytes+=data.length;files.push({path:path.relative(root,full).split(path.sep).join('/'),bytes:data.length,sha256:createHash('sha256').update(data).digest('hex')})}
 files.sort((a,b)=>a.path<b.path?-1:1);
 await writeFile(file,JSON.stringify({schema:'warlike.asset-manifest.v1',files:files.length,bytes,entries:files},null,1));
 console.log(files.length+' fichiers, '+(bytes/1e9).toFixed(2)+' Go → '+file);
}else if(command==='verify'&&file&&base){
 const manifest=JSON.parse(await readFile(file,'utf8')),hash=flags.includes('--hash'),problems=[];let done=0;
 const check=async entry=>{
  const url=base.replace(/\/$/,'')+'/'+entry.path.split('/').map(encodeURIComponent).join('/');
  try{
   const response=await fetch(url,{method:hash?'GET':'HEAD'});
   if(response.status!==200){problems.push(entry.path+' : HTTP '+response.status);return}
   if(hash){const data=Buffer.from(await response.arrayBuffer());if(data.length!==entry.bytes||createHash('sha256').update(data).digest('hex')!==entry.sha256)problems.push(entry.path+' : contenu différent')}
   else{const length=Number(response.headers.get('content-length'));if(Number.isFinite(length)&&length>0&&length!==entry.bytes)problems.push(entry.path+' : taille '+length+' au lieu de '+entry.bytes)}
  }catch(error){problems.push(entry.path+' : '+error.message)}
  if(++done%500===0)console.log(done+' / '+manifest.entries.length);
 };
 const queue=[...manifest.entries];await Promise.all(Array.from({length:8},async()=>{for(let entry;(entry=queue.shift());)await check(entry)}));
 for(const line of problems.slice(0,50))console.log(line);
 console.log(problems.length?problems.length+' problème(s) sur '+manifest.entries.length:'Les '+manifest.entries.length+' fichiers sont servis à l’identique.');
 process.exitCode=problems.length?1:0;
}else{console.log('Usage : node scripts/asset-manifest.mjs write <fichier.json> | verify <fichier.json> <URL de base> [--hash]');process.exitCode=2}
