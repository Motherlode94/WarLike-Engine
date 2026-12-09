// Small embedded textures for the WarLike Originals creatures, generated here (no image file to keep).
// They carry light and dark detail only; the hue comes from the material colour, so a material can be
// recoloured (materialColors, palettes) without losing its texture.
// PNG written with stored (uncompressed) deflate blocks: the bytes never depend on a zlib version.
const CRC=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0}return t})();
const crc32=bytes=>{let c=0xFFFFFFFF;for(const b of bytes)c=CRC[(c^b)&255]^(c>>>8);return (c^0xFFFFFFFF)>>>0};
const adler32=bytes=>{let a=1,b=0;for(const x of bytes){a=(a+x)%65521;b=(b+a)%65521}return ((b<<16)|a)>>>0};
const chunk=(type,data)=>{const out=new Uint8Array(12+data.length),dv=new DataView(out.buffer);dv.setUint32(0,data.length);out.set([...type].map(c=>c.charCodeAt(0)),4);out.set(data,8);dv.setUint32(8+data.length,crc32(out.subarray(4,8+data.length)));return out};
export function png(width,height,rgb){
 const raw=new Uint8Array((width*3+1)*height);for(let y=0;y<height;y++)raw.set(rgb.subarray(y*width*3,(y+1)*width*3),y*(width*3+1)+1);
 const blocks=[new Uint8Array([0x78,0x01])];for(let o=0;o<raw.length;o+=65535){const part=raw.subarray(o,Math.min(raw.length,o+65535)),head=new Uint8Array(5);head[0]=o+65535>=raw.length?1:0;head[1]=part.length&255;head[2]=part.length>>8;head[3]=~part.length&255;head[4]=(~part.length>>8)&255;blocks.push(head,part)}
 const ad=new Uint8Array(4);new DataView(ad.buffer).setUint32(0,adler32(raw));blocks.push(ad);
 const idat=new Uint8Array(blocks.reduce((n,b)=>n+b.length,0));let o=0;for(const b of blocks){idat.set(b,o);o+=b.length}
 const ihdr=new Uint8Array(13),dv=new DataView(ihdr.buffer);dv.setUint32(0,width);dv.setUint32(4,height);ihdr.set([8,2,0,0,0],8);
 const parts=[new Uint8Array([137,80,78,71,13,10,26,10]),chunk('IHDR',ihdr),chunk('IDAT',idat),chunk('IEND',new Uint8Array(0))],out=new Uint8Array(parts.reduce((n,b)=>n+b.length,0));o=0;for(const b of parts){out.set(b,o);o+=b.length}return out;
}
const hash=(x,y,s)=>{let h=Math.imul(x,374761393)^Math.imul(y,668265263)^Math.imul(s,1274126177);h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967296};
// Value noise that tiles horizontally (period px cells) so the mirrored wrap of the UVs never shows a seam.
const noise=(u,v,cells,seed)=>{const x=u*cells,y=v*cells,xi=Math.floor(x),yi=Math.floor(y),fx=x-xi,fy=y-yi,sx=fx*fx*(3-2*fx),sy=fy*fy*(3-2*fy),g=(i,j)=>hash(((i%cells)+cells)%cells,j,seed);
 return (g(xi,yi)*(1-sx)+g(xi+1,yi)*sx)*(1-sy)+(g(xi,yi+1)*(1-sx)+g(xi+1,yi+1)*sx)*sy};
// Value noise that tiles in both directions.
const tile=(u,v,cells,seed)=>{const x=(u-Math.floor(u))*cells,y=(v-Math.floor(v))*cells,xi=Math.floor(x),yi=Math.floor(y),fx=x-xi,fy=y-yi,sx=fx*fx*(3-2*fx),sy=fy*fy*(3-2*fy),g=(i,j)=>hash(i%cells,j%cells,seed);
 return (g(xi,yi)*(1-sx)+g(xi+1,yi)*sx)*(1-sy)+(g(xi,yi+1)*(1-sx)+g(xi+1,yi+1)*sx)*sy};
// Each pattern returns a brightness 0..1 for (u, v); v = 0 at the top of the creature.
export const PATTERNS={
 // Jelly: lighter crown, darker foot, soft blotches and a few bright specks.
 gel:(u,v)=>.99-.2*v**1.4+.06*(noise(u,v,5,3)-.5)+(noise(u,v,16,9)>.93?.05:0),
 // Rock and dried mud: blotches and darker cracks.
 rock:(u,v)=>.78+.22*noise(u,v,6,11)-(Math.abs(noise(u,v,9,17)-.5)<.035?.2:0),
 // Ice: diagonal streaks of frost.
 ice:(u,v)=>.86+.12*Math.sin((u*3+v*5)*Math.PI*2)**2*noise(u,v,4,5)+.06*noise(u,v,12,2),
 // Brushed metal: fine horizontal lines.
 metal:(u,v)=>.9+.08*(noise(u*.25,v*4,16,21)-.5)+.04*(1-v),
 // The patterns below tile in both directions (world-space UVs) and tint as well as shade: [r, g, b].
 // Hide (goblin skin, beasts): warm blotches, cool darker spots, a few freckles.
 hide:(u,v)=>{const a=tile(u,v,5,31),b=tile(u,v,11,37),f=tile(u,v,24,39)>.9?.82:1,k=(.86+.2*a)*f;return b>.68?[k*.8,k*.9,k*.84]:a>.6?[k*1.08,k*1.02,k*.86]:[k,k,k*.96]},
 // Bone: ivory, brown stains along fine cracks, yellowed patches.
 bone:(u,v)=>{const a=tile(u,v,6,41),c=Math.abs(tile(u,v,13,43)-.5)<.03,k=.9+.12*a;return c?[k*.74,k*.62,k*.46]:a<.38?[k*.98,k*.9,k*.72]:[k,k*.98,k*.92]},
 // Coarse cloth: weave, faded stripes of another hue, stains.
 cloth:(u,v)=>{const w=.92+.07*Math.sin(u*Math.PI*64)*Math.sin(v*Math.PI*64),st=Math.sin(v*Math.PI*10)>.55?1:0,d=tile(u,v,7,47),k=w*(.9+.14*d);return d<.3?[k*.8,k*.76,k*.7]:st?[k*1.1,k*.98,k*.82]:[k,k,k]},
 // Wood: long grain, darker knots.
 wood:(u,v)=>{const gr=.86+.14*Math.sin(v*Math.PI*26+5*tile(u,v,3,59)),kn=tile(u,v,6,53)>.82?.72:1,k=gr*kn;return [k*1.04,k*.98,k*.86]},
 // Leather: creases, worn pale edges.
 leather:(u,v)=>{const a=tile(u,v,9,61),c=Math.abs(tile(u,v,5,63)-.5)<.04,k=.84+.2*a;return c?[k*.66,k*.62,k*.58]:a>.7?[k*1.14,k*1.06,k*.92]:[k,k*.97,k*.93]},
 // Iron: bluish plate, pale scratches, dark pits.
 iron:(u,v)=>{const a=tile(u,v,8,67),sc=tile(u*.3,v*6,32,69)>.86,k=.86+.16*a;return sc?[k*1.2,k*1.2,k*1.22]:a<.22?[k*.8,k*.8,k*.84]:[k*.96,k*.98,k*1.04]},
 // Rust: orange and brown blooms eating a grey plate.
 rust:(u,v)=>{const a=tile(u,v,6,71),b=tile(u,v,15,73),k=.8+.24*b;return a>.56?[k*1.2,k*.74,k*.44]:a>.42?[k*.92,k*.66,k*.5]:[k*.82,k*.86,k*.92]},
 // Fur: strands running down, paler tips.
 fur:(u,v)=>{const s1=tile(u*6,v*.6,40,79),a=tile(u,v,4,83),k=.72+.36*s1;return a>.6?[k*1.12,k*1.04,k*.9]:[k,k*.96,k*.9]},
 // Gold: warm highlights, dull dents.
 gold:(u,v)=>{const a=tile(u,v,7,89),k=.86+.18*a;return a<.3?[k*.82,k*.74,k*.6]:[k*1.06,k,k*.86]},
 // Membrane (wings, capes): veins fanning from the top.
 membrane:(u,v)=>.92-.14*Math.max(0,Math.sin(u*Math.PI*10))**6-.1*v,
};
export const TEXTURE_SIZE=48,DETAIL_TEXTURE_SIZE=64;
const WRAPPED=new Set(['gel','rock','ice','metal','membrane']);
export function texture(pattern){const f=PATTERNS[pattern];if(!f)throw Error('Texture inconnue : '+pattern);const n=WRAPPED.has(pattern)?TEXTURE_SIZE:DETAIL_TEXTURE_SIZE,rgb=new Uint8Array(n*n*3);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){const value=f((x+.5)/n,(y+.5)/n),c=Array.isArray(value)?value:[value,value,value];for(let k=0;k<3;k++)rgb[(y*n+x)*3+k]=Math.round(255*Math.max(0,Math.min(1,c[k])))}
 return png(n,n,rgb)}
