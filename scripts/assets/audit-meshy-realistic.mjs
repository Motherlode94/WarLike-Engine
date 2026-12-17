// MESHY.01 — audit real local sources before generating a modular collection.
// No source mutation, no fabricated meshes, no network download.
import {readdir,readFile,writeFile,stat} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {glbBounds} from './glb-bounds.mjs';

const root=fileURLToPath(new URL('../../',import.meta.url));
const relative='assets/free/warlike/realistic-assets';
const source=path.join(root,relative);
const maxPages=25*1024*1024;
const posix=p=>p.split(path.sep).join('/');
const category={characters:'Characters',weapons:'Weapons',vehicles:'Vehicles',structures:'Buildings'};
async function walk(dir){
 const out=[];
 for(const item of await readdir(dir,{withFileTypes:true})){
  const full=path.join(dir,item.name);
  if(item.isDirectory()&&!item.name.endsWith('.fbm'))out.push(...await walk(full));
  else if(item.isFile()&&/\.(glb|fbx)$/i.test(item.name))out.push(full);
 }
 return out.sort();
}
export function readGlbJSON(bytes){
 if(bytes.length<20||bytes.toString('ascii',0,4)!=='glTF'||bytes.readUInt32LE(4)!==2||bytes.readUInt32LE(8)!==bytes.length)throw Error('Invalid GLB header');
 const size=bytes.readUInt32LE(12);
 if(size===0||20+size>bytes.length||bytes.readUInt32LE(16)!==0x4e4f534a)throw Error('Invalid JSON chunk');
 const json=JSON.parse(bytes.toString('utf8',20,20+size));
 if(!json.meshes?.length)throw Error('No meshes');
 if([...(json.buffers||[]),...(json.images||[])].some(item=>item.uri&&!item.uri.startsWith('data:')))throw Error('External GLB dependency: package first');
 return json;
}
export async function audit(){
 const files=await walk(source);
 const entries=[],assets=[],ids=new Set();
 for(const full of files){
  const rel=posix(path.relative(source,full)),parts=rel.split('/');
  const format=path.extname(full).toLowerCase().slice(1);
  const bytes=await readFile(full);
  const record={path:rel,format,bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')};
  entries.push(record);
  if(format==='fbx'){record.status='conversion-required';continue;}
  try{
   const json=readGlbJSON(bytes);
   const bounds=glbBounds(full);
   if(!Array.isArray(bounds)||bounds.length!==3||bounds.some(v=>!Number.isFinite(v)||v<=0))throw Error('Unusable 3D bounds');
   const id='warlike-meshy-'+rel.replace(/\.glb$/i,'').replace(/[^a-z0-9]+/gi,'-').toLowerCase();
   if(ids.has(id))throw Error('Duplicate asset ID: '+id);
   if(!category[parts[0]])throw Error('Unknown source family');
   ids.add(id);
   const rigged=!!json.skins?.length;
   const clips=(json.animations||[]).map((a,i)=>a.name||'Animation '+(i+1));
   Object.assign(record,{rigged,clips,bounds,status:bytes.length>maxPages?'r2-required':'candidate'});
   if(record.status!=='candidate')continue;
   assets.push({id,name:parts.at(-1).replace(/\.glb$/i,'').replace(/[-_]/g,' '),category:category[parts[0]],shape:'glb',url:'./'+relative+'/'+rel,license:'LicenseRef-WarLike-Meshy-ReviewRequired',author:'WarLike',collection:'WarLike Realistic Assets',pack:'realistic-assets',packName:'WarLike Realistic Assets',normalizedSize:bounds.map(v=>v/Math.max(...bounds)),textureFiles:[],sha256:record.sha256,bytes:record.bytes,sourceFormat:'glb',rigged,observedClipNames:clips});
  }catch(error){record.status='blocked';record.reason=String(error.message||error);}
 }
 const report={schema:'warlike.meshy.audit.v1',source:relative,counts:Object.fromEntries(['candidate','conversion-required','r2-required','blocked'].map(status=>[status,entries.filter(e=>e.status===status).length])),entries};
 return {report,assets};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const {report,assets}=await audit();
 console.log(JSON.stringify(report.counts,null,2));
 const output=process.argv.find(a=>a.startsWith('--report='));
 if(output)await writeFile(output.slice(9),JSON.stringify(report,null,2)+'\n');
 // Candidate module is written only to an explicit review destination, never the active registry.
 const candidate=process.argv.find(a=>a.startsWith('--candidate='));
 if(candidate){
  const dest=path.resolve(candidate.slice(12));
  if(dest.startsWith(path.join(root,'js','assets')+path.sep))throw Error('Use a review directory outside js/assets');
  await writeFile(dest,'// Candidate only: validate rights, scale, animations and browser before registration.\nexport const warlikeRealisticModels3d=[\n'+assets.map(a=>JSON.stringify(a)).join(',\n')+'\n];\n',{flag:'wx'});
 }
 if(report.counts.blocked)process.exitCode=1;
}
