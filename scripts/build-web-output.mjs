// Assemble the Cloudflare Pages output directory (dist/) with only web
// files. Production 3D sources stay in the repository archive and are never
// deployed: Pages rejects any single file over 25 MiB, and it does not read
// .assetsignore — the output directory is the only exclusion lever.
// Dashboard setting: build command `node scripts/build-web-output.mjs`,
// build output directory `dist`.
import {cp,mkdir,readdir,rm,stat} from 'node:fs/promises';
import path from 'node:path';

const root=path.resolve(import.meta.dirname,'..');
const out=path.join(root,'dist');
const LIMIT=25*1024*1024;
const excluded=new Set(['.git','node_modules','dist','.wrangler','source-imports','source-assets']);
export function isWebFile(relative){
 const parts=relative.split('/');
 if(parts.some(part=>excluded.has(part)))return false;
 if(/\.fbx$/i.test(relative))return false;
 return true;
}
if(import.meta.url===new URL(process.argv[1],'file:').href){
 await rm(out,{recursive:true,force:true});
 await mkdir(out,{recursive:true});
 let copied=0;const offenders=[];
 const walk=async dir=>{
  for(const entry of await readdir(path.join(root,dir),{withFileTypes:true})){
   const relative=dir?dir+'/'+entry.name:entry.name;
   if(!isWebFile(relative))continue;
   if(entry.isDirectory())await walk(relative);
   else if(entry.isFile()){
    const size=(await stat(path.join(root,relative))).size;
    if(size>LIMIT){offenders.push(relative+' ('+(size/1048576).toFixed(2)+' Mio)');continue}
    await mkdir(path.dirname(path.join(out,relative)),{recursive:true});
    await cp(path.join(root,relative),path.join(out,relative));
    copied++;
   }
  }
 };
 await walk('');
 if(offenders.length)throw new Error('Fichiers Web over 25 Mio, à archiver/optimiser : '+offenders.join(', '));
 console.log(copied+' fichiers Web dans dist/, sources de production exclues.');
}
