// Assemble the Cloudflare Pages output directory (dist/) with web files only.
//
// Production 3D sources stay in the repository archive and are never
// deployed: Pages rejects any single file over 25 MiB, and it does not read
// an ignore file for a Git deployment — the output directory is the only
// exclusion lever. The Meshy source exports committed under
// assets/free/warlike/Meshy_AI_* (FBX + full-size source textures, ~849 MiB)
// are such sources: the catalog serves the optimized GLB/textures, nothing
// references the Meshy_AI_* folders at runtime.
//
// Dashboard setting: build command `npm run build`,
// build output directory `dist` (also declared in wrangler.toml).
import {cp,mkdir,readdir,rm,stat} from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const root=path.resolve(import.meta.dirname,'..');
const out=path.join(root,'dist');
const LIMIT=25*1024*1024;
// Directory names that never ship: VCS/tooling, the output itself, Pages
// Functions sources (compiled from the repository root, not served as
// static files), and production source archives.
const excludedDirs=new Set(['.git','.github','node_modules','dist','.wrangler','functions','source-imports','source-assets']);
// A Meshy source export folder (Meshy_AI_<name>_<date>_texture_<hash>).
const isMeshySourceDir=name=>/^Meshy_AI_/.test(name);
export function isWebFile(relative){
 const parts=relative.split('/');
 if(parts.some(part=>excludedDirs.has(part)||isMeshySourceDir(part)))return false;
 if(/\.fbx$/i.test(relative))return false;
 return true;
}
if(process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url){
 await rm(out,{recursive:true,force:true});
 await mkdir(out,{recursive:true});
 let copied=0;const offenders=[];
 const walk=async dir=>{
  for(const entry of await readdir(path.join(root,dir),{withFileTypes:true})){
   if(entry.isSymbolicLink())continue;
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
 if(offenders.length)throw new Error('Fichiers Web over 25 Mio, à archiver comme sources ou optimiser : '+offenders.join(', '));
 console.log(copied+' fichiers Web dans dist/, sources de production exclues.');
}
