import {pathToFileURL} from 'node:url';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {deflateSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {BIOME_COLORS} from './warlike-ground-textures.mjs';
import {GROUND_ATLAS_VIEWS,buildGroundAtlas} from './warlike-ground-atlas.mjs';
const arg=(name,fallback)=>process.argv.find(v=>v.startsWith('--'+name+'='))?.slice(name.length+3)??fallback;
const ppm=Number(arg('ppm','64')),out=resolve(arg('out','assets/free/warlike/ground-atlases'));
if(![32,64].includes(ppm))throw Error('Use 32 or 64 px/m');
const table=Uint32Array.from({length:256},(_,i)=>{let c=i;for(let j=0;j<8;j++)c=c&1?0xedb88320^(c>>>1):c>>>1;return c>>>0});
function chunk(type,data){
 const body=Buffer.concat([Buffer.from(type),data]);let crc=0xffffffff;
 for(const byte of body)crc=table[(crc^byte)&255]^(crc>>>8);
 const len=Buffer.alloc(4),tail=Buffer.alloc(4);len.writeUInt32BE(data.length);tail.writeUInt32BE((crc^0xffffffff)>>>0);
 return Buffer.concat([len,body,tail]);
}
export function encodeGroundAtlasPng({width,height,data}){
 const header=Buffer.alloc(13);header.writeUInt32BE(width,0);header.writeUInt32BE(height,4);header[8]=8;header[9]=6;
 const rows=Buffer.alloc(height*(width*4+1));for(let y=0;y<height;y++)rows.set(data.subarray(y*width*4,(y+1)*width*4),y*(width*4+1)+1);
 return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',header),chunk('IDAT',deflateSync(rows,{level:6})),chunk('IEND',Buffer.alloc(0))]);
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
await mkdir(out,{recursive:true});
const atlases=[];
for(const biome of Object.keys(BIOME_COLORS))for(const view of GROUND_ATLAS_VIEWS){
 const {data,...atlas}=buildGroundAtlas(biome,view,ppm),file=biome+'-'+view+'-'+ppm+'.png',bytes=encodeGroundAtlasPng({...atlas,data});
 await writeFile(join(out,file),bytes);
 atlases.push({...atlas,file,sha256:createHash('sha256').update(bytes).digest('hex')});
}
await writeFile(join(out,'manifest-'+ppm+'.json'),JSON.stringify({schema:'warlike.ground-atlases.v1',pixelsPerMetre:ppm,atlases},null,2)+'\n');
console.log('Generated '+atlases.length+' atlases and '+atlases.reduce((n,a)=>n+a.frames.length,0)+' frames');
}
