// Decode actual offline PNG outputs without adding a Python dependency to npm test.
import {inflateSync} from 'node:zlib';
export function terrainPngPixels(bytes){
 const width=bytes.readUInt32BE(16),height=bytes.readUInt32BE(20),channels=({0:1,2:3,6:4})[bytes[25]];
 if(bytes.readUInt32BE(0)!==0x89504e47||bytes[24]!==8||bytes[28]!==0||!channels)throw Error('Unsupported terrain PNG');
 const chunks=[];
 for(let i=8;i<bytes.length;){const n=bytes.readUInt32BE(i);if(bytes.toString('ascii',i+4,i+8)==='IDAT')chunks.push(bytes.subarray(i+8,i+8+n));i+=12+n}
 const raw=inflateSync(Buffer.concat(chunks)),stride=width*channels,data=new Uint8Array(width*height*channels);
 const paeth=(a,b,c)=>{const p=a+b-c,pa=Math.abs(p-a),pb=Math.abs(p-b),pc=Math.abs(p-c);return pa<=pb&&pa<=pc?a:pb<=pc?b:c};
 for(let y=0;y<height;y++){
  const start=y*(stride+1),filter=raw[start];if(filter>4)throw Error('Invalid PNG filter');
  for(let x=0;x<stride;x++){
   const at=y*stride+x,a=x>=channels?data[at-channels]:0,b=y?data[at-stride]:0,c=y&&x>=channels?data[at-stride-channels]:0;
   data[at]=(raw[start+1+x]+(filter===0?0:filter===1?a:filter===2?b:filter===3?Math.floor((a+b)/2):paeth(a,b,c)))&255;
  }
 }
 return {width,height,channels,data,pixel:(x,y)=>data.slice((y*width+x)*channels,(y*width+x+1)*channels)};
}
