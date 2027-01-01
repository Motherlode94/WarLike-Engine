// Projects below the Engine API limit retain their original JSON format.
// Older clients reject the envelope as missing 2d/3d slots instead of opening
// an empty project. Only the private transport uses this representation.
const limit=1_000_000,expandedLimit=32*1024*1024,codec='warlike-project-gzip-v1';
const invalid=()=>Error('Copie cloud invalide ou incomplète. Aucun projet remplacé.');
const tooLarge=()=>Error('Projet trop volumineux pour le Cloud. Exporte une copie locale.');
const bytes=value=>new TextEncoder().encode(JSON.stringify(value));
function validate(project){
 if(!project?.name||typeof project.name!=='string'||!['2d','3d'].includes(project.type)||
    !['2d','3d'].every(m=>Array.isArray(project.workspaces?.[m]?.entities)&&Array.isArray(project.workspaces[m].selected)))throw invalid();
 return project;
}
export async function encodeCloudProject(project){
 const raw=bytes(validate(project));
 if(raw.length<=limit)return project;
 if(raw.length>expandedLimit)throw tooLarge();
 if(typeof CompressionStream!=='function')throw Error('Compression indisponible sur ce navigateur. Exporte une copie locale.');
 const stream=new Blob([raw]).stream().pipeThrough(new CompressionStream('gzip'));
 const packed=new Uint8Array(await new Response(stream).arrayBuffer());
 if(packed.length>limit*3/4)throw tooLarge();
 let data='';
 for(let i=0;i<packed.length;i+=24576)data+=btoa(String.fromCharCode(...packed.subarray(i,i+24576)));
 const value={name:project.name,type:project.type,workspaces:{codec,size:raw.length,data}};
 if(bytes(value).length>limit)throw tooLarge();
 return value;
}
export async function decodeCloudProject(value){
 const pack=value?.workspaces;
 if(!pack?.codec)return validate(value);
 if(pack.codec!==codec||!Number.isSafeInteger(pack.size)||pack.size<1||pack.size>expandedLimit||
    typeof pack.data!=='string'||pack.data.length>limit)throw invalid();
 if(typeof DecompressionStream!=='function')throw Error('Décompression indisponible sur ce navigateur.');
 try{
  const raw=new Uint8Array(pack.size);
  const gzip=Uint8Array.from(atob(pack.data),ch=>ch.charCodeAt(0));
  const reader=new Blob([gzip]).stream().pipeThrough(new DecompressionStream('gzip')).getReader();
  let offset=0;
  while(true){
   const {done,value:chunk}=await reader.read();
   if(done)break;
   if(offset+chunk.length>raw.length){await reader.cancel();throw invalid()}
   raw.set(chunk,offset);offset+=chunk.length;
  }
  if(offset!==raw.length)throw invalid();
  const project=validate(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(raw)));
  if(project.name!==value.name||project.type!==value.type)throw invalid();
  return project;
 }catch{throw invalid()}
}
