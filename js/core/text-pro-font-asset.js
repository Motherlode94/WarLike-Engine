// TextMesh Pro by WarLike (TMP.02) — Font Assets: dynamic SDF atlases built in the browser from a font.
// A Font Asset measures and draws text with the browser's own text engine (so accents, kerning, ligatures and the
// joined letters of Arabic or Indic scripts are composed by the font), turns each piece into a distance field and
// stores it in a shared atlas the first time it is needed. A font registry groups the faces of a family and the
// fallback fonts, and is the font provider of the layout engine (text-pro-layout.js).
// The only platform dependency is a 2D canvas, injected through `createCanvas` (a fake one in the unit tests).
import {coverageToSdf} from './text-pro-sdf.js';
import {coverageHas} from './text-pro-font-file.js';

export const TEXT_PRO_FONT_ASSET_DEFAULTS=Object.freeze({samplingSize:64,spread:8});
const GENERIC=new Set(['serif','sans-serif','monospace','cursive','fantasy','system-ui','ui-serif','ui-sans-serif','ui-monospace','ui-rounded','math','emoji']);
const quote=family=>family.split(',').map(f=>{const name=f.trim().replace(/^["']|["']$/g,'');return GENERIC.has(name)?name:'"'+name.replace(/["\\]/g,'')+'"'}).join(', ');
const IGNORED=cp=>cp===0x200C||cp===0x200D||cp===0xFE0F||cp===0xFE0E||cp===0x00AD||(cp>=0x200B&&cp<=0x200F)||(cp>=0x202A&&cp<=0x202E)||(cp>=0x2060&&cp<=0x2069);
/**
 * @param {{id:string,family:string,weight?:number|string,style?:string,samplingSize?:number,spread?:number,atlas:any,
 *   createCanvas:(width:number,height:number)=>any,file?:any}} options
 *   `family` is a CSS family already available to the canvas (a system font, or a FontFace the caller registered
 *   from imported bytes). `file` is the result of inspectFontFile for an imported font: it gives exact metrics and
 *   the list of characters; without it both are measured.
 */
export function createTextProFontAsset({id,family,weight=400,style='normal',samplingSize=TEXT_PRO_FONT_ASSET_DEFAULTS.samplingSize,spread=TEXT_PRO_FONT_ASSET_DEFAULTS.spread,atlas,createCanvas,file=null}){
 if(!id||!family||!atlas||typeof createCanvas!=='function')throw Error('Font Asset : id, famille, atlas et canvas requis');
 const size=Math.max(8,Math.min(256,Math.round(samplingSize))),range=Math.max(1,Math.min(size/2,Math.round(spread))),pad=range+1;
 const probe=createCanvas(4,4).getContext('2d',{willReadFrequently:true});
 const font=(stack=quote(family))=>`${style} ${weight} ${size}px ${stack}`;
 const measure=(text,stack)=>{probe.font=font(stack);return probe.measureText(text)};
 const widths=new Map(),kerns=new Map(),glyphs=new Map(),covered=new Map();let generated=0,failed=0,generationMs=0;
 const advance=text=>{let w=widths.get(text);if(w===undefined){w=measure(text).width/size;if(widths.size<50000)widths.set(text,w)}return w};
 // Is a piece drawn with exactly the same pixels by two font stacks?
 let scratch=null;
 const inkOf=(text,stack)=>{scratch??=createCanvas(96,48);const ctx=scratch.getContext('2d',{willReadFrequently:true});ctx.clearRect(0,0,96,48);ctx.font=`${style} ${weight} 24px ${stack}`;ctx.textBaseline='alphabetic';ctx.textAlign='left';ctx.fillStyle='#ffffff';ctx.fillText(text,4,34);return ctx.getImageData(0,0,96,48).data};
 const sameInk=(text,a,b)=>{const p=inkOf(text,a).slice(),q=inkOf(text,b);for(let i=3;i<p.length;i+=4)if(p[i]!==q[i])return false;return true};
 const generic=family.split(',').every(f=>GENERIC.has(f.trim().replace(/^["']|["']$/g,'')));
 let metrics=null;
 const api={
  id,family,weight,style,samplingSize:size,spread:range,atlas,
  /** Vertical metrics in em. */
  get metrics(){
   if(metrics)return metrics;
   const m=measure('Hxgjpdy'),cap=measure('H'),x=measure('x'),f=file?.metrics||{};
   const ascent=f.ascent??((m.fontBoundingBoxAscent??m.actualBoundingBoxAscent*1.25)/size),descent=f.descent??((m.fontBoundingBoxDescent??m.actualBoundingBoxDescent*1.25)/size);
   const capHeight=f.capHeight??(cap.actualBoundingBoxAscent/size||ascent*.72),xHeight=f.xHeight??(x.actualBoundingBoxAscent/size||ascent*.5);
   metrics=Object.freeze({ascent,descent,lineGap:f.lineGap??0,capHeight,xHeight,underlineOffset:f.underlineOffset??-.1,underlineThickness:f.underlineThickness??.06,strikeOffset:f.strikeOffset??xHeight*.5});
   return metrics;
  },
  advance,
  /** Kerning between two pieces drawn side by side, in em (0 when the font has none for the pair). */
  kerning(a,b){
   const key=a+'\u0000'+b;let k=kerns.get(key);
   if(k===undefined){k=advance(a+b)-advance(a)-advance(b);if(Math.abs(k)<1e-4)k=0;if(kerns.size<50000)kerns.set(key,k)}
   return k;
  },
  /** Does this font contain every character of the piece? Exact with an inspected file, measured otherwise. */
  has(text){
   let known=covered.get(text);if(known!==undefined)return known;
   if(file?.coverage){known=true;for(const ch of text){const cp=ch.codePointAt(0);if(!IGNORED(cp)&&!coverageHas(file.coverage,cp)){known=false;break}}}
   else if(generic)known=true;
   else{
    // Without the character list: when the font lacks a character the browser borrows it from the next family of
    // the stack. So the piece is missing when two stacks ending with different generic families measure
    // differently, or when it is drawn exactly like the generic family alone.
    const stack=quote(family),a=measure(text,stack+', monospace').width,b=measure(text,stack+', serif').width;
    if(Math.abs(a-b)>=.01)known=false;
    else if(Math.abs(b-measure(text,'serif').width)>=.01)known=true;
    else known=!sameInk(text,stack+', serif','serif');
   }
   if(covered.size<50000)covered.set(text,known);return known;
  },
  /**
   * Distance-field image of one piece of text, generated on first use. Returns null for a piece without ink
   * (a space) or when the atlas is full even after dropping unused glyphs.
   * `left` and `top` place the image from the pen position on the baseline, in em; `scale` is atlas pixels per em.
   */
  glyph(text){
   const key=id+'\u0000'+text;let g=glyphs.get(text);
   if(g===null)return null;
   if(g){const region=atlas.get(key);if(region)return {...g,page:region.page,x:region.x,y:region.y};glyphs.delete(text)}
   const started=typeof performance!=='undefined'?performance.now():Date.now();
   const m=measure(text),l=Math.ceil(m.actualBoundingBoxLeft||0),r=Math.ceil(m.actualBoundingBoxRight??m.width),a=Math.ceil(m.actualBoundingBoxAscent||0),d=Math.ceil(m.actualBoundingBoxDescent||0);
   if(!(l+r>0)||!(a+d>0)){glyphs.set(text,null);return null}
   // A piece wider than a page (a long shaped word) is drawn smaller; its scale says so.
   const limit=atlas.pageSize-2,shrink=Math.min(1,(limit-2*pad)/(l+r),(limit-2*pad)/(a+d)),px=size*shrink;
   const w=Math.ceil((l+r)*shrink)+2*pad,h=Math.ceil((a+d)*shrink)+2*pad,canvas=createCanvas(w,h),ctx=canvas.getContext('2d',{willReadFrequently:true});
   ctx.clearRect(0,0,w,h);ctx.font=`${style} ${weight} ${px}px ${quote(family)}`;ctx.textBaseline='alphabetic';ctx.textAlign='left';ctx.fillStyle='#ffffff';
   const ox=pad+l*shrink,oy=pad+a*shrink;ctx.fillText(text,ox,oy);
   const image=ctx.getImageData(0,0,w,h).data,alpha=new Uint8Array(w*h);let ink=false;
   for(let i=0;i<w*h;i++){alpha[i]=image[i*4+3];if(alpha[i])ink=true}
   if(!ink){glyphs.set(text,null);return null}
   const field=coverageToSdf(alpha,w,h,range);
   let region=atlas.add(key,w,h,field);
   if(!region){atlas.trim({olderThan:1});region=atlas.add(key,w,h,field)}
   generationMs+=(typeof performance!=='undefined'?performance.now():Date.now())-started;
   if(!region){failed++;return null}
   g={key,width:w,height:h,left:-ox/px,top:oy/px,scale:px,spread:range};glyphs.set(text,g);generated++;
   return {...g,page:region.page,x:region.x,y:region.y};
  },
  stats:()=>({id,family,glyphs:[...glyphs.values()].filter(Boolean).length,generated,failed,generationMs,measured:widths.size}),
  /** Forget every measurement and image (after the font file behind the family changed). */
  reset(){widths.clear();kerns.clear();glyphs.clear();covered.clear();metrics=null}
 };
 return api;
}

/**
 * Font registry: families with their faces, fallback fonts, and the font provider used by layoutTextPro.
 * @param {{atlas:any,createCanvas:(width:number,height:number)=>any,samplingSize?:number,spread?:number}} options
 */
export function createTextProFonts({atlas,createCanvas,samplingSize,spread}){
 /** @type {Map<string,{regular:any,bold:any,italic:any,boldItalic:any}>} */
 const families=new Map(),assets=new Map(),faces=new Map();let fallbacks=[],first=null;
 const make=(name,slot,spec)=>{
  if(!spec)return null;
  const id=name+(slot==='regular'?'':'/'+slot),asset=createTextProFontAsset({id,family:spec.family,weight:spec.weight??(slot.startsWith('bold')?700:400),style:spec.style??(/italic/i.test(slot)?'italic':'normal'),samplingSize:spec.samplingSize??samplingSize,spread:spec.spread??spread,atlas,createCanvas,file:spec.file||null});
  assets.set(id,asset);return asset;
 };
 const wrap=(asset,syntheticBold,syntheticItalic)=>{
  const key=asset.id+(syntheticBold?'|bold':'')+(syntheticItalic?'|italic':'');let face=faces.get(key);
  if(!face){face={key,asset,syntheticBold,syntheticItalic,get metrics(){return asset.metrics},
   // A bold face made by thickening the regular one is a little wider, as in TextMesh Pro.
   advance:text=>asset.advance(text)+(syntheticBold?.02*[...text].length:0),kerning:(a,b)=>asset.kerning(a,b)};faces.set(key,face)}
  return face;
 };
 const pick=(family,bold,italic)=>{
  const exact=bold&&italic?family.boldItalic:bold?family.bold:italic?family.italic:family.regular;
  if(exact)return wrap(exact,false,false);
  if(bold&&italic){if(family.bold)return wrap(family.bold,false,true);if(family.italic)return wrap(family.italic,true,false)}
  return wrap(family.regular,bold,italic);
 };
 const api={
  atlas,
  /**
   * Register a family. `faces.regular` is required; `bold`, `italic` and `boldItalic` are optional (a missing face
   * is synthesised by the renderer from the regular one). Each face is {family, weight?, style?, file?}.
   */
  add(name,spec){
   if(!name||!spec?.regular?.family)throw Error('Police : nom et face « regular » requis');
   for(const key of [...assets.keys()])if(key===name||key.startsWith(name+'/')){assets.delete(key);for(const f of [...faces.keys()])if(f===key||f.startsWith(key+'|'))faces.delete(f)}
   families.set(name,{regular:make(name,'regular',spec.regular),bold:make(name,'bold',spec.bold),italic:make(name,'italic',spec.italic),boldItalic:make(name,'boldItalic',spec.boldItalic)});
   first??=name;return api;
  },
  has:name=>families.has(name),
  names:()=>[...families.keys()],
  /** Families tried, in order, for a character the requested font does not contain. */
  setFallbacks(names){fallbacks=(names||[]).filter(n=>families.has(n));return api},
  /** Font provider of the layout engine. An unknown font name uses the first registered family. */
  face({font,bold=false,italic=false,text=''}){
   const family=families.get(font)||families.get('default')||families.get(first);
   if(!family)throw Error('Police : aucune famille enregistrée');
   const face=pick(family,bold,italic);
   if(!text||face.asset.has(text))return face;
   for(const name of fallbacks){const other=families.get(name);if(other===family)continue;const candidate=pick(other,bold,italic);if(candidate.asset.has(text))return candidate}
   return face;
  },
  /** Face behind a key found on a laid-out glyph. */
  faceByKey:key=>faces.get(key)||null,
  /** Atlas image of a laid-out glyph: {page,x,y,width,height,left,top,scale,spread} or null. */
  glyph(key,text){const face=faces.get(key);return face?face.asset.glyph(text):null},
  beginFrame:()=>atlas.beginFrame(),
  stats:()=>({atlas:atlas.stats(),assets:[...assets.values()].map(a=>a.stats())})
 };
 return api;
}
