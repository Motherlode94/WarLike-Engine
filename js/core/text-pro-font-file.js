// TextMesh Pro by WarLike (TMP.02) — reading an imported font file: TTF, OTF, TTC, WOFF and WOFF2.
// Pure and offline. It answers what the Font Asset needs before handing the bytes to the browser: is this really a
// font, what is it called, what are its metrics, and which characters does it contain (for fallback fonts).
// The browser does the shaping and the drawing; nothing here decodes glyph outlines.
export const TEXT_PRO_FONT_LIMITS=Object.freeze({bytes:32*1024*1024,tables:256});
const tag=(view,offset)=>String.fromCharCode(view.getUint8(offset),view.getUint8(offset+1),view.getUint8(offset+2),view.getUint8(offset+3));
const bytesOf=input=>input instanceof Uint8Array?input:input instanceof ArrayBuffer?new Uint8Array(input):ArrayBuffer.isView(input)?new Uint8Array(input.buffer,input.byteOffset,input.byteLength):null;
/** Format of a font file from its first bytes: 'ttf', 'otf', 'ttc', 'woff', 'woff2', or null. */
export function fontFileFormat(input){
 const b=bytesOf(input);if(!b||b.length<12)return null;
 const m=(b[0]<<24|b[1]<<16|b[2]<<8|b[3])>>>0;
 return m===0x00010000||m===0x74727565?'ttf':m===0x4F54544F?'otf':m===0x74746366?'ttc':m===0x774F4646?'woff':m===0x774F4632?'woff2':null;
}
async function inflate(data){
 if(typeof DecompressionStream!=='function')throw Error('décompression indisponible');
 const stream=new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate'));
 return new Uint8Array(await new Response(stream).arrayBuffer());
}
function nameTable(view){
 const out={},count=view.getUint16(2),strings=view.getUint16(4);
 for(let i=0;i<count&&6+i*12+12<=view.byteLength;i++){
  const r=6+i*12,platform=view.getUint16(r),language=view.getUint16(r+4),id=view.getUint16(r+6),length=view.getUint16(r+8),offset=strings+view.getUint16(r+10);
  if(![1,2,4,16,17].includes(id)||offset+length>view.byteLength)continue;
  let text='';
  if(platform===3||platform===0){for(let k=0;k+1<length;k+=2)text+=String.fromCharCode(view.getUint16(offset+k))}
  else if(platform===1){for(let k=0;k<length;k++)text+=String.fromCharCode(view.getUint8(offset+k))}
  else continue;
  // Prefer Windows English, then any Unicode name, then the Macintosh one.
  const rank=platform===3&&language===0x409?3:platform===3||platform===0?2:1;
  if(text&&(!out[id]||out[id].rank<rank))out[id]={text,rank};
 }
 const get=id=>out[id]?.text||'';
 return {family:get(16)||get(1),style:get(17)||get(2),fullName:get(4)};
}
function cmapRanges(view){
 const count=view.getUint16(2);let best=null;
 for(let i=0;i<count&&4+i*8+8<=view.byteLength;i++){
  const platform=view.getUint16(4+i*8),encoding=view.getUint16(6+i*8),offset=view.getUint32(8+i*8);if(offset+4>view.byteLength)continue;
  const format=view.getUint16(offset),rank=format===12&&(platform===3&&encoding===10||platform===0)?4:format===4&&platform===3&&encoding===1?3:format===4&&platform===0?2:format===12?1:0;
  if(rank&&(!best||rank>best.rank))best={offset,format,rank};
 }
 if(!best)return null;
 const ranges=[],o=best.offset;
 if(best.format===12){
  const groups=view.getUint32(o+12);
  for(let g=0;g<groups&&o+16+g*12+12<=view.byteLength;g++){const start=view.getUint32(o+16+g*12),end=view.getUint32(o+20+g*12),glyph=view.getUint32(o+24+g*12);if(end>=start&&end<=0x10FFFF&&(glyph!==0||end>start))ranges.push([glyph===0?start+1:start,end])}
 }else{
  const segments=view.getUint16(o+6)/2,ends=o+14,starts=ends+segments*2+2,deltas=starts+segments*2,offsets=deltas+segments*2;
  if(offsets+segments*2>view.byteLength)return null;
  for(let s=0;s<segments;s++){
   const end=view.getUint16(ends+s*2),start=view.getUint16(starts+s*2),delta=view.getInt16(deltas+s*2),rangeOffset=view.getUint16(offsets+s*2);
   if(start>end||start===0xFFFF)continue;
   let from=-1;
   for(let c=start;c<=end;c++){
    let glyph;
    if(rangeOffset===0)glyph=(c+delta)&0xFFFF;
    else{const at=offsets+s*2+rangeOffset+(c-start)*2;glyph=at+2<=view.byteLength?view.getUint16(at):0;if(glyph)glyph=(glyph+delta)&0xFFFF}
    if(glyph){if(from<0)from=c}else if(from>=0){ranges.push([from,c-1]);from=-1}
   }
   if(from>=0)ranges.push([from,end]);
  }
 }
 ranges.sort((a,b)=>a[0]-b[0]);
 const merged=[];for(const r of ranges){const last=merged.at(-1);if(last&&r[0]<=last[1]+1)last[1]=Math.max(last[1],r[1]);else merged.push([r[0],r[1]])}
 return merged;
}
/** Does a list of sorted [start, end] ranges contain this code point? */
export function coverageHas(ranges,codePoint){
 if(!ranges)return null;let lo=0,hi=ranges.length-1;
 while(lo<=hi){const mid=(lo+hi)>>1;if(codePoint<ranges[mid][0])hi=mid-1;else if(codePoint>ranges[mid][1])lo=mid+1;else return true}
 return false;
}
/**
 * Inspect a font file. Never throws: a file that is not a usable font comes back with `valid: false` and a reason.
 * For WOFF2 the tables are Brotli-compressed, which the platform cannot decode from a script: the file is checked
 * and accepted, but its names, metrics and coverage come back null (the Font Asset then measures them in the
 * browser).
 * @param {ArrayBuffer|Uint8Array} input
 * @returns {Promise<{valid:boolean,format:string|null,reason:string,family:string,style:string,fullName:string,flavor:string|null,glyphCount:number|null,
 *   unitsPerEm:number|null,metrics:{ascent:number,descent:number,lineGap:number,capHeight:number|null,xHeight:number|null,underlineOffset:number|null,underlineThickness:number|null,strikeOffset:number|null}|null,
 *   weight:number|null,italic:boolean|null,coverage:number[][]|null,characterCount:number|null,bytes:number,fonts:number}>}
 */
export async function inspectFontFile(input){
 const b=bytesOf(input),result={valid:false,format:null,reason:'',family:'',style:'',fullName:'',flavor:null,glyphCount:null,unitsPerEm:null,metrics:null,weight:null,italic:null,coverage:null,characterCount:null,bytes:b?.length||0,fonts:1};
 const fail=reason=>({...result,reason});
 if(!b)return fail('Données absentes.');
 if(b.length>TEXT_PRO_FONT_LIMITS.bytes)return fail('Fichier de police trop volumineux (32 Mo au plus).');
 const format=fontFileFormat(b);if(!format)return fail('Ce fichier n’est pas une police TTF, OTF, TTC, WOFF ou WOFF2.');
 result.format=format;
 const view=new DataView(b.buffer,b.byteOffset,b.byteLength);
 try{
  if(format==='woff2'){
   if(b.length<48)return fail('Fichier WOFF2 tronqué.');
   const length=view.getUint32(8),tables=view.getUint16(12),compressed=view.getUint32(20);
   if(length!==b.length||!tables||tables>TEXT_PRO_FONT_LIMITS.tables||compressed>b.length)return fail('En-tête WOFF2 incohérent.');
   const f=tag(view,4);result.flavor=f==='OTTO'?'otf':f==='ttcf'?'ttc':'ttf';
   return {...result,valid:true,reason:'WOFF2 : noms, métriques et couverture lus par le navigateur.'};
  }
  /** @type {Map<string,DataView>} */const tables=new Map();
  if(format==='woff'){
   if(b.length<44)return fail('Fichier WOFF tronqué.');
   const length=view.getUint32(8),count=view.getUint16(12);if(length!==b.length||!count||count>TEXT_PRO_FONT_LIMITS.tables)return fail('En-tête WOFF incohérent.');
   const f=tag(view,4);result.flavor=f==='OTTO'?'otf':'ttf';
   for(let i=0;i<count;i++){
    const r=44+i*20;if(r+20>b.length)return fail('Répertoire WOFF tronqué.');
    const name=tag(view,r),offset=view.getUint32(r+4),comp=view.getUint32(r+8),orig=view.getUint32(r+12);
    if(!['head','hhea','OS/2','name','cmap','maxp','post'].includes(name))continue;
    if(offset+comp>b.length||orig>TEXT_PRO_FONT_LIMITS.bytes)return fail('Table WOFF hors limites.');
    const raw=b.subarray(offset,offset+comp),data=comp<orig?await inflate(raw):raw;
    if(data.length!==orig)return fail('Table WOFF corrompue.');
    tables.set(name,new DataView(data.buffer,data.byteOffset,data.byteLength));
   }
  }else{
   let base=0;
   if(format==='ttc'){const fonts=view.getUint32(8);if(!fonts||12+fonts*4>b.length)return fail('Collection TTC incohérente.');result.fonts=fonts;base=view.getUint32(12);if(base+12>b.length)return fail('Collection TTC tronquée.')}
   const inner=(view.getUint32(base))>>>0;result.flavor=inner===0x4F54544F?'otf':'ttf';
   const count=view.getUint16(base+4);if(!count||count>TEXT_PRO_FONT_LIMITS.tables||base+12+count*16>b.length)return fail('Répertoire des tables incohérent.');
   for(let i=0;i<count;i++){const r=base+12+i*16,name=tag(view,r),offset=view.getUint32(r+8),length=view.getUint32(r+12);if(offset+length>b.length)return fail('Table « '+name.trim()+' » hors limites.');tables.set(name,new DataView(b.buffer,b.byteOffset+offset,length))}
  }
  const head=tables.get('head'),hhea=tables.get('hhea'),os2=tables.get('OS/2'),post=tables.get('post'),maxp=tables.get('maxp'),name=tables.get('name'),cmap=tables.get('cmap');
  if(!head||head.byteLength<54||!hhea||hhea.byteLength<36||!cmap)return fail('Tables indispensables absentes (head, hhea, cmap).');
  const upm=head.getUint16(18);if(upm<16||upm>16384)return fail('Unités par em invalides.');
  result.unitsPerEm=upm;
  const typo=os2&&os2.byteLength>=78&&(os2.getUint16(62)&0x80||os2.getInt16(68)-os2.getInt16(70)>0&&hhea.getInt16(4)===0);
  const ascent=typo?os2.getInt16(68):hhea.getInt16(4),descent=typo?-os2.getInt16(70):-hhea.getInt16(6),gap=typo?os2.getInt16(72):hhea.getInt16(8);
  if(!(ascent>0)||ascent+descent<=0)return fail('Métriques verticales invalides.');
  const version=os2&&os2.byteLength>=2?os2.getUint16(0):0;
  result.metrics={ascent:ascent/upm,descent:descent/upm,lineGap:Math.max(0,gap)/upm,
   capHeight:os2&&version>=2&&os2.byteLength>=90&&os2.getInt16(88)>0?os2.getInt16(88)/upm:null,xHeight:os2&&version>=2&&os2.byteLength>=88&&os2.getInt16(86)>0?os2.getInt16(86)/upm:null,
   underlineOffset:post&&post.byteLength>=12?post.getInt16(8)/upm:null,underlineThickness:post&&post.byteLength>=12&&post.getInt16(10)>0?post.getInt16(10)/upm:null,
   strikeOffset:os2&&os2.byteLength>=30&&os2.getInt16(28)>0?os2.getInt16(28)/upm:null};
  result.weight=os2&&os2.byteLength>=6?os2.getUint16(4):null;
  result.italic=os2&&os2.byteLength>=64?!!(os2.getUint16(62)&1):!!(head.getUint16(44)&2);
  result.glyphCount=maxp&&maxp.byteLength>=6?maxp.getUint16(4):null;
  if(name&&name.byteLength>=6)Object.assign(result,nameTable(name));
  const coverage=cmapRanges(cmap);if(!coverage||!coverage.length)return fail('Table des caractères (cmap) illisible.');
  result.coverage=coverage;result.characterCount=coverage.reduce((s,[a,z])=>s+z-a+1,0);
  return {...result,valid:true};
 }catch(error){return fail('Police illisible : '+String(error?.message||error))}
}
