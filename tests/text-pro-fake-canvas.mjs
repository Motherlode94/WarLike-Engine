// Deterministic 2D canvas for the Font Asset unit tests (no browser). A character is a filled box 0.7 em tall on
// the baseline, « g » hangs 0.2 em below, a space has no ink. A family named « Latin… » only has ASCII: anything
// else is drawn by the generic family that ends the stack, as in a browser — with another width for most
// characters, and with the same width but another ink for ideographs.
export function fakeCanvasFactory({log=[]}={}){
 return (width,height)=>{
  const pixels=new Uint8ClampedArray(width*height*4);let font='10px sans-serif';
  const parse=()=>{const m=/(\d+(?:\.\d+)?)px\s+(.*)$/.exec(font),bold=/\b(700|bold)\b/.test(font);return {size:Number(m[1]),stack:m[2].split(',').map(s=>s.trim().replace(/"/g,'')),bold}};
  const widthOf=(ch,stack,bold)=>{const cp=ch.codePointAt(0);if(/\p{M}/u.test(ch)||cp===0x200D)return 0;const latin=stack[0].startsWith('Latin'),covered=!latin||cp<128;
   const base=cp===0x20?.25:cp>=0x4E00&&cp<=0x9FFF?1:covered?.5:stack.at(-1)==='monospace'?.7:.6;return base*(bold?1.1:1)};
  // Share of the advance left empty on each side: every family draws its own shape.
  const inset=(ch,stack)=>{const latin=stack[0].startsWith('Latin'),owner=!latin||ch.codePointAt(0)<128?stack[0]:stack.at(-1);return owner==='serif'?.15:owner==='monospace'?.2:.1};
  const pair=(a,b)=>a==='A'&&b==='V'?-.1:0;
  const measure=text=>{const {size,stack,bold}=parse();let w=0,prev='';for(const ch of text){w+=widthOf(ch,stack,bold)+pair(prev,ch);prev=ch}
   const ink=[...text].some(ch=>ch!==' '),descent=text.includes('g')?.2:0;
   return {width:w*size,actualBoundingBoxLeft:0,actualBoundingBoxRight:ink?w*size:0,actualBoundingBoxAscent:ink?.7*size:0,actualBoundingBoxDescent:ink?descent*size:0,fontBoundingBoxAscent:.8*size,fontBoundingBoxDescent:.2*size};};
  const ctx={
   get font(){return font},set font(v){font=v},textBaseline:'alphabetic',textAlign:'left',fillStyle:'#fff',direction:'ltr',
   measureText:measure,clearRect(){pixels.fill(0)},
   fillText(text,x,y){log.push({text,font,x,y});const {size,stack,bold}=parse();let pen=x,prev='';
    for(const ch of text){pen+=pair(prev,ch)*size;const w=widthOf(ch,stack,bold)*size;prev=ch;
     if(ch!==' '&&w>0){const top=y-.7*size,bottom=y+(ch==='g'?.2*size:0),side=inset(ch,stack);for(let py=Math.max(0,Math.round(top));py<Math.min(height,Math.round(bottom));py++)for(let px=Math.max(0,Math.round(pen+w*side));px<Math.min(width,Math.round(pen+w*(1-side)));px++)pixels[(py*width+px)*4+3]=255}
     pen+=w}},
   getImageData:(x,y,w,h)=>({width:w,height:h,data:pixels.slice()})
  };
  return {width,height,getContext:()=>ctx};
 };
}
