// Usage: node scripts/assets/build-warlike-ground-textures.mjs --size=512 --out=assets/free/warlike/ground-textures
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {deflateSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {BIOME_COLORS,GROUND_SURFACES,groundTexturePixels,groundPbrPixels} from './warlike-ground-textures.mjs';
const arg=(name,fallback)=>process.argv.find(v=>v.startsWith('--'+name+'='))?.split('=').slice(1).join('=')??fallback;
const size=Number(arg('size','512')),out=resolve(arg('out','assets/free/warlike/ground-textures'));
if(![512,1024,2048].includes(size))throw Error('Size must be 512, 1024 or 2048');
const table=Uint32Array.from({length:256},(_,i)=>{let c=i;for(let j=0;j<8;j++)c=c&1?0xedb88320^(c>>>1):c>>>1;return c>>>0});
function chunk(type,data){
 const t=Buffer.from(type),body=Buffer.concat([t,data]);let crc=0xffffffff;
 for(const byte of body)crc=table[(crc^byte)&255]^(crc>>>8);
 const len=Buffer.alloc(4),tail=Buffer.alloc(4);len.writeUInt32BE(data.length);tail.writeUInt32BE((crc^0xffffffff)>>>0);
 return Buffer.concat([len,body,tail]);
}
function png(rgb,n){
 const ihdr=Buffer.alloc(13);ihdr.writeUInt32BE(n,0);ihdr.writeUInt32BE(n,4);ihdr[8]=8;ihdr[9]=2;
 const rows=Buffer.alloc(n*(n*3+1));for(let y=0;y<n;y++)rows.set(rgb.subarray(y*n*3,(y+1)*n*3),y*(n*3+1)+1);
 return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',ihdr),chunk('IDAT',deflateSync(rows,{level:6})),chunk('IEND',Buffer.alloc(0))]);
}
const pbr=process.argv.includes('--pbr');
const assets=[];
for(const [biomeIndex,biome] of Object.keys(BIOME_COLORS).entries()){
 await mkdir(join(out,biome),{recursive:true});
 for(const [surfaceIndex,surface] of Object.keys(GROUND_SURFACES).entries()){
  const seed=1+biomeIndex*101+surfaceIndex*17;
  const maps=pbr?groundPbrPixels(biome,surface,size,seed):{albedo:groundTexturePixels(biome,surface,size,seed)};
  const bytes=png(maps.albedo,size),file=biome+'/'+surface+'-'+size+'.png';
  await writeFile(join(out,file),bytes);
  const materialMaps={};
  if(pbr)for(const kind of ['normal','height','orm']){
   const mapFile=biome+'/'+surface+'-'+kind+'-'+size+'.png',mapBytes=png(maps[kind],size);
   await writeFile(join(out,mapFile),mapBytes);
   materialMaps[kind]={file:mapFile,colorSpace:'linear',sha256:createHash('sha256').update(mapBytes).digest('hex')};
  }
  assets.push({...(pbr?{maps:materialMaps,metallicFactor:0,normalConvention:'OpenGL',ormChannels:['occlusion','roughness','metallic'],heightEncoding:'normalized'}:{}),id:'ground-'+biome+'-'+surface,biome,surface,seed,file,width:size,height:size,kind:'albedo',colorSpace:'sRGB',repeat:true,sha256:createHash('sha256').update(bytes).digest('hex')});
 }
}
await writeFile(join(out,(pbr?'manifest-pbr-':'manifest-')+size+'.json'),JSON.stringify({schema:pbr?'warlike.ground-pbr.v1':'warlike.ground-textures.v1',size,assets},null,2)+'\n');
console.log('Generated '+assets.length+' ground textures at '+size+' px');
