// TextMesh Pro by WarLike (TMP.01) — the text layout engine shared by world text (2D, 2.5D, 3D) and Canvas text.
// Pure: no DOM, no canvas, no renderer. It reads a source string (with rich text tags), asks a font provider for
// metrics, and returns placed glyphs, decorations, lines and text information. Every length is in the unit of
// `fontSize` and of the text rectangle (scene units or pixels: the caller decides). Origin: top-left of the
// rectangle, x to the right, y down; a glyph's y is its baseline.
//
// Font provider (implemented for real fonts by the Font Asset of TMP.02, by a fake in the unit tests):
//   fonts.face({font,bold,italic,text}) -> {key, metrics:{ascent,descent,lineGap,capHeight,underlineOffset,
//     underlineThickness,strikeOffset}, advance(text), kerning(a,b), syntheticBold?, syntheticItalic?}
//   All values are in em (multiples of the font size). `text` is the piece being laid out, so the provider can
//   return a fallback face for a character the main font does not have.
//
// Resources (optional fourth argument, TMP.05): {styles, gradients, sprites}.
//   styles: project style sheet for <style>; gradients: named gradients for <gradient="name">;
//   sprites.metrics({name,index}) -> {width,height,advance?,offsetY?} in em, or null when the sprite is unknown.
//   `offsetY` is the bottom of the image above the baseline (negative: below).
import {parseRichText,baseRichStyle,normalizeTextProGradient} from './text-pro-rich-text.js';
import {bidiLevels,bidiVisualOrder,bidiMirror} from './text-pro-bidi.js';

export const textProAlignments=Object.freeze(['left','center','right','justified','flush']);
export const textProVerticalAlignments=Object.freeze(['top','middle','bottom','baseline','capline']);
export const textProOverflows=Object.freeze(['overflow','ellipsis','truncate','masking','page']);
export const TEXT_PRO_LIMITS=Object.freeze({characters:20000,lines:2000,fontSize:[.01,100000]});

const num=(v,f=0)=>Number.isFinite(Number(v))?Number(v):f;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const hex=v=>/^#[0-9a-f]{6}$/i.test(String(v||''))?String(v).toLowerCase():'#ffffff';
/** Layout settings with every field present and in range. Never throws. */
export function textProLayoutSettings(s={}){
 const m=s.margins||{},a=s.autoSize||{},st=s.fontStyle||{};
 const size=clamp(num(s.fontSize,36),...TEXT_PRO_LIMITS.fontSize),limit=v=>v===null||v===undefined||!Number.isFinite(Number(v))||Number(v)<=0?Infinity:Number(v);
 const min=clamp(num(a.min,size/2),...TEXT_PRO_LIMITS.fontSize),max=clamp(num(a.max,size),...TEXT_PRO_LIMITS.fontSize);
 const count=v=>v===null||v===undefined||!Number.isFinite(Number(v))?Infinity:Math.max(0,Math.floor(Number(v)));
 return {
  fontSize:size,width:limit(s.width),height:limit(s.height),
  margins:{left:num(m.left),top:num(m.top),right:num(m.right),bottom:num(m.bottom)},
  alignment:textProAlignments.includes(s.alignment)?s.alignment:'left',
  verticalAlignment:textProVerticalAlignments.includes(s.verticalAlignment)?s.verticalAlignment:'top',
  wrapping:s.wrapping!==false,overflow:textProOverflows.includes(s.overflow)?s.overflow:'overflow',pageToDisplay:Math.max(1,Math.floor(num(s.pageToDisplay,1))),
  characterSpacing:clamp(num(s.characterSpacing),-1000,1000),wordSpacing:clamp(num(s.wordSpacing),-1000,1000),lineSpacing:clamp(num(s.lineSpacing),-1000,1000),paragraphSpacing:clamp(num(s.paragraphSpacing),-1000,1000),
  autoSize:{enabled:a.enabled===true,min:Math.min(min,max),max:Math.max(min,max)},
  richText:s.richText!==false,direction:['ltr','rtl','auto'].includes(s.direction)?s.direction:'auto',kerning:s.kerning!==false,tabSize:clamp(num(s.tabSize,4),1,32),
  maxVisibleCharacters:count(s.maxVisibleCharacters),maxVisibleWords:count(s.maxVisibleWords),maxVisibleLines:count(s.maxVisibleLines),
  font:typeof s.font==='string'&&s.font?s.font:'default',color:hex(s.color),alpha:clamp(num(s.alpha,1),0,1),
  gradient:s.colorGradient&&s.colorGradient.enabled===true?normalizeTextProGradient(s.colorGradient):null,
  fontStyle:{bold:st.bold===true,italic:st.italic===true,underline:st.underline===true,strike:st.strike===true,textCase:['upper','lower','small'].includes(st.textCase)?st.textCase:null}
 };
}

// ---- characters --------------------------------------------------------------------------------------------------
const graphemes=typeof Intl!=='undefined'&&Intl.Segmenter?new Intl.Segmenter('und',{granularity:'grapheme'}):null;
const clusters=text=>graphemes?Array.from(graphemes.segment(text),s=>s.segment):Array.from(text);
// Scripts whose letters change shape or order with their neighbours: a word of them is laid out and drawn as one
// piece, shaped by the font provider (Arabic and relatives, Indic scripts, Myanmar, Khmer, Mongolian).
const SHAPED=[[0x0600,0x06FF],[0x0700,0x074F],[0x0750,0x077F],[0x07C0,0x07FF],[0x0860,0x08FF],[0x0900,0x0DFF],[0x1000,0x109F],[0x1780,0x17FF],[0x1800,0x18AF],[0xFB50,0xFDFF],[0xFE70,0xFEFC]];
const shaped=cp=>SHAPED.some(([a,b])=>cp>=a&&cp<=b)||cp===0x200C||cp===0x200D;
const shapedLetter=cp=>shaped(cp)&&!(cp>=0x0660&&cp<=0x0669)&&!(cp>=0x06F0&&cp<=0x06F9)&&cp!==0x060C&&cp!==0x061B&&cp!==0x061F&&cp!==0x06D4;
const CJK=[[0x2E80,0x303F],[0x3040,0x30FF],[0x3400,0x4DBF],[0x4E00,0x9FFF],[0xAC00,0xD7AF],[0xF900,0xFAFF],[0xFF00,0xFFEF],[0x20000,0x3FFFF]];
const cjk=cp=>CJK.some(([a,b])=>cp>=a&&cp<=b);
const SPACES=new Set([0x20,0x09,0xA0,0x1680,0x2000,0x2001,0x2002,0x2003,0x2004,0x2005,0x2006,0x2007,0x2008,0x2009,0x200A,0x202F,0x205F,0x3000]);
const NO_BREAK=new Set([0xA0,0x202F,0x2060,0x2007]);
const INVISIBLE=new Set([0x200B,0x200C,0x200D,0x200E,0x200F,0x2060,0xFEFF,0x00AD,0x202A,0x202B,0x202C,0x202D,0x202E,0x2066,0x2067,0x2068,0x2069]);

function itemize(spans,settings){
 const items=[];let budget=TEXT_PRO_LIMITS.characters;
 for(const span of spans){
  const style=span.style;
  if(span.space){items.push({kind:'gap',text:'',style,gap:span.space,sourceIndex:span.sourceStart});continue}
  if(span.sprite){if(budget--<=0)break;items.push({kind:'sprite',text:'\uFFFC',style,sprite:span.sprite,cp:0xFFFC,count:1});continue}
  const textCase=style.textCase||settings.fontStyle.textCase;
  let pending=null;
  for(const raw of clusters(span.text)){
   if(budget--<=0)break;
   const cp=raw.codePointAt(0);
   if(raw==='\n'||raw==='\r\n'||raw==='\r'||cp===0x2028||cp===0x2029){pending=null;items.push({kind:'newline',text:'\n',style});continue}
   let text=raw,small=false;
   if(textCase==='upper')text=raw.toLocaleUpperCase();else if(textCase==='lower')text=raw.toLocaleLowerCase();
   else if(textCase==='small'){const upper=raw.toLocaleUpperCase();small=upper!==raw;text=upper}
   const space=SPACES.has(cp),invisible=INVISIBLE.has(cp);
   if(shapedLetter(cp)||(pending&&(cp===0x200C||cp===0x200D||/^\p{M}/u.test(raw)))){
    if(pending){pending.text+=text;pending.count++;continue}
    pending={kind:'char',text,style,shaped:true,count:1,cp};items.push(pending);continue;
   }
   pending=null;
   items.push({kind:'char',text,style,cp,space,tab:cp===0x09,invisible,noBreak:NO_BREAK.has(cp),softHyphen:cp===0xAD,breakAfter:cp===0x2D||cp===0x2010||cp===0x200B||cp===0xAD,cjk:cjk(cp),small,count:1});
  }
 }
 return items;
}

// ---- measuring -------------------------------------------------------------------------------------------------
const length=(l,em,base)=>!l?null:l.unit==='px'?l.value:l.unit==='em'?l.value*em:l.unit==='%'?l.value/100*base:null;
const SPRITE_DEFAULT={width:1,height:1,advance:1,offsetY:-.15};
function measure(items,settings,fonts,fontSize,resources){
 const scale=fontSize/settings.fontSize;let index=0;
 for(const it of items){
  const st=it.style;
  let size=fontSize;
  if(st.size){size=st.size.unit==='px'?st.size.value*scale:st.size.unit==='%'?fontSize*st.size.value/100:st.size.unit==='em'?fontSize*st.size.value:Math.max(.01,fontSize+st.size.value*scale)}
  size=clamp(size,.001,TEXT_PRO_LIMITS.fontSize[1]);
  it.voffset=(length(st.voffset,size,0)??0)*(st.voffset?.unit==='px'?scale:1);
  if(st.script){it.voffset+=st.script==='sup'?size*.36:-size*.14;size*=.6}
  if(it.small)size*=.8;
  it.size=size;it.index=index;if(it.kind!=='newline')index++;
  if(it.kind==='gap'){it.advance=(length(it.gap,size,0)??0)*(it.gap.unit==='px'?scale:1);it.face=fonts.face({font:st.font||settings.font,bold:st.bold||settings.fontStyle.bold,italic:st.italic||settings.fontStyle.italic,text:' '});it.extra=0;continue}
  const bold=st.bold||settings.fontStyle.bold,italic=st.italic||settings.fontStyle.italic;
  it.face=fonts.face({font:st.font||settings.font,bold,italic,text:it.kind==='newline'?' ':it.text});
  if(it.kind==='newline'){it.advance=0;it.extra=0;continue}
  if(it.kind==='sprite'){
   const found=resources?.sprites?.metrics?.(it.sprite)||null,w=Math.max(0,num(found?.width,1)),h=Math.max(0,num(found?.height,1));
   it.spriteBox=found?{width:w,height:h,advance:Math.max(0,num(found.advance,w)),offsetY:num(found.offsetY,SPRITE_DEFAULT.offsetY)}:{...SPRITE_DEFAULT};it.missing=!found;
   it.advance=it.spriteBox.advance*size;it.extra=settings.characterSpacing/100*size;continue;
  }
  it.advance=it.invisible?0:it.face.advance(it.text)*size;
  // <mspace>: every character takes the same room and sits in the middle of it.
  if(st.mspace&&!it.invisible&&!it.shaped&&!it.tab){const cell=(length(st.mspace,size,0)??0)*(st.mspace.unit==='px'?scale:1);it.shift=(cell-it.advance)/2;it.advance=cell}
  const cspace=st.cspace?(length(st.cspace,size,0)??0)*(st.cspace.unit==='px'?scale:1):0;
  it.extra=it.invisible?0:(settings.characterSpacing/100*size+cspace)+(it.space?settings.wordSpacing/100*size:0);
 }
 return index;
}
const sameRun=(a,b)=>a&&b&&a.kind==='char'&&b.kind==='char'&&!a.style.mspace&&!b.style.mspace&&a.face===b.face&&a.size===b.size&&!a.shaped&&!b.shaped&&!a.space&&!b.space&&!a.invisible&&!b.invisible;

// ---- lines ---------------------------------------------------------------------------------------------------------
function breakLines(items,settings,fonts,fontSize){
 const lines=[],available=settings.width-settings.margins.left-settings.margins.right;
 let start=0,paragraph=0;
 const paragraphs=[];for(let i=0;i<=items.length;i++)if(i===items.length||items[i].kind==='newline'){paragraphs.push([start,i]);start=i+1}
 for(const [from,to] of paragraphs){
  const body=items.slice(from,to),first=body[0]||items[from]||null;
  const indent=first?.style.indent?(length(first.style.indent,fontSize,Number.isFinite(available)?available:0)??0)*(first.style.indent.unit==='px'?fontSize/settings.fontSize:1):0;
  const {levels,base}=bidiLevels(body.map(it=>it.text||' '),settings.direction);
  body.forEach((it,i)=>{it.level=levels[i];it.kern=0});
  if(settings.kerning)for(let i=1;i<body.length;i++)if(sameRun(body[i-1],body[i])&&(body[i-1].level&1)===(body[i].level&1))body[i].kern=body[i].face.kerning(body[i-1].text,body[i].text)*body[i].size;
  const width=Math.max(0,available-indent),push=(a,b,last,hyphen=false)=>{if(lines.length<TEXT_PRO_LIMITS.lines)lines.push({items:body.slice(a,b),base,paragraph,indent,last,hyphen,newline:last?items[to]||null:null})};
  if(!body.length){push(0,0,true);paragraph++;continue}
  if(!settings.wrapping||!Number.isFinite(width)){push(0,body.length,true);paragraph++;continue}
  let lineStart=0,pen=0,lastBreak=-1,lastBreakHyphen=false,inkEnd=0;
  for(let i=0;i<body.length;i++){
   const it=body[i],w=(i>lineStart?it.kern:0)+it.advance+it.extra;
   // Trailing spaces hang past the edge: only ink has to fit.
   if(!it.space&&!it.invisible&&pen+w-it.extra>width+1e-6&&i>lineStart){
    let cut=lastBreak>lineStart?lastBreak:i,hyphen=lastBreak>lineStart&&lastBreakHyphen;
    push(lineStart,cut,false,hyphen);lineStart=cut;
    while(lineStart<body.length&&body[lineStart].space&&!body[lineStart].noBreak&&lineStart<i)lineStart++;
    pen=0;for(let k=lineStart;k<i;k++)pen+=(k>lineStart?body[k].kern:0)+body[k].advance+body[k].extra;
    lastBreak=-1;
    pen+=(i>lineStart?it.kern:0)+it.advance+it.extra;
   }else pen+=w;
   const next=body[i+1],blocked=(it.style.nobr&&next?.style.nobr)||it.noBreak||next?.noBreak;
   if(next&&!blocked&&((it.space&&!next.space)||it.breakAfter||(it.cjk&&!next.space)||(next.cjk&&!it.space))){lastBreak=i+1;lastBreakHyphen=it.softHyphen}
  }
  push(lineStart,body.length,true);paragraph++;
 }
 return lines;
}

function placeLine(line,settings,fontSize,available){
 const its=line.items;let end=its.length;while(end>0&&(its[end-1].space||its[end-1].invisible)&&!its[end-1].noBreak)end--;
 const order=bidiVisualOrder(its.map(it=>it.level),line.base,i=>i>=end);
 const hyphen=line.hyphen&&end>0?its[end-1]:null;
 let ink=0;for(let i=0;i<end;i++)ink+=(i?its[i].kern:0)+its[i].advance+(i<end-1?its[i].extra:0);
 let hyphenWidth=0;if(hyphen){hyphenWidth=hyphen.face.advance('-')*hyphen.size;ink+=hyphenWidth}
 const align=its[0]?.style.align||settings.alignment,free=Number.isFinite(available)?available-line.indent-ink:0;
 let gaps=0;if((align==='justified'&&!line.last)||align==='flush')for(let i=0;i<end;i++)if(its[i].space&&!its[i].noBreak)gaps++;
 const stretch=gaps&&free>0?free/gaps:0;
 const startAlign=line.base?'right':'left',effective=stretch?startAlign:(align==='justified'||align==='flush')?startAlign:align;
 // Trailing spaces hang outside the ink: on the right of a left-to-right line, on the left of a right-to-left one.
 let hang=0;if(line.base)for(let i=end;i<its.length;i++)hang+=its[i].advance+its[i].extra;
 let pen=line.indent*(line.base?0:1)+(effective==='center'?free/2:effective==='right'?free:0)-hang;
 const left=pen+hang;
 for(const i of order){
  const it=its[i],rtl=it.level&1,kern=i?it.kern:0,extra=it.extra+(stretch&&i<end&&it.space&&!it.noBreak?stretch:0);
  if(!rtl)pen+=kern;
  it.x=pen;it.visualAdvance=it.advance+extra;
  pen+=it.advance+extra;
  if(hyphen===it&&!rtl){it.hyphenX=pen;pen+=hyphenWidth}
  if(rtl)pen+=kern;
 }
 if(hyphen&&(hyphen.level&1)){hyphen.hyphenX=hyphen.x-hyphenWidth}
 line.x=left;line.width=ink+stretch*gaps;line.align=align;line.inkEnd=end;
 let ascent=0,descent=0,gap=0,cap=0;
 const metricsOf=its.length?its:line.newline?[line.newline]:[];
 for(const it of metricsOf){const m=it.face.metrics,s=it.size;
  if(it.kind==='sprite'){const b=it.spriteBox,v=it.voffset||0;ascent=Math.max(ascent,(b.offsetY+b.height)*s+v);descent=Math.max(descent,-b.offsetY*s-v)}ascent=Math.max(ascent,m.ascent*s+Math.max(0,it.voffset||0));descent=Math.max(descent,m.descent*s+Math.max(0,-(it.voffset||0)));gap=Math.max(gap,(m.lineGap||0)*s);cap=Math.max(cap,(m.capHeight||m.ascent*.72)*s)}
 line.ascent=ascent;line.descent=descent;line.gap=gap;line.capHeight=cap;
 const explicit=its.find(it=>it.style.lineHeight)?.style.lineHeight;
 const natural=ascent+descent+gap;
 line.height=explicit?(explicit.unit==='px'?explicit.value*fontSize/settings.fontSize:explicit.unit==='em'?explicit.value*fontSize:natural*explicit.value/100):natural;
}

function core(source,settings,fonts,fontSize,parsed,resources){
 const items=itemize(parsed.spans,settings).map(it=>({...it}));
 const characterCount=measure(items,settings,fonts,fontSize,resources);
 if(!items.length){const face=fonts.face({font:settings.font,bold:settings.fontStyle.bold,italic:settings.fontStyle.italic,text:' '});items.push({kind:'newline',text:'\n',style:baseRichStyle(),size:fontSize,face,advance:0,extra:0,index:0,phantom:true})}
 const lines=breakLines(items,settings,fonts,fontSize),available=settings.width-settings.margins.left-settings.margins.right;
 let y=0,maxWidth=0;
 lines.forEach((line,i)=>{
  placeLine(line,settings,fontSize,available);
  if(i>0)y+=settings.lineSpacing/100*fontSize+(line.paragraph!==lines[i-1].paragraph?settings.paragraphSpacing/100*fontSize:0);
  line.top=y;line.baseline=y+line.ascent+Math.max(0,(line.height-(line.ascent+line.descent+line.gap))/2);y+=line.height;line.bottom=y;
  maxWidth=Math.max(maxWidth,line.width+line.indent);
 });
 return {items,lines,characterCount,textWidth:maxWidth,textHeight:y};
}

/**
 * Lay out a text. See the top of the file for units and for the font provider.
 * @param {string} source @param {object} settings @param {{face:Function}} fonts
 * @param {{styles?:object,gradients?:object,sprites?:{metrics:Function}}} [resources]
 */
export function layoutTextPro(source,settings,fonts,resources={}){
 const s=textProLayoutSettings(settings),parsed=parseRichText(source,{richText:s.richText,styles:resources?.styles,gradients:resources?.gradients});
 const availableWidth=s.width-s.margins.left-s.margins.right,availableHeight=s.height-s.margins.top-s.margins.bottom;
 const fits=r=>r.textHeight<=availableHeight+1e-6&&r.lines.every(l=>l.width+l.indent<=availableWidth+1e-6);
 let fontSize=s.fontSize,result;
 if(s.autoSize.enabled&&(Number.isFinite(availableWidth)||Number.isFinite(availableHeight))){
  let low=s.autoSize.min,high=s.autoSize.max;result=core(source,s,fonts,high,parsed,resources);
  if(fits(result))fontSize=high;
  else{for(let i=0;i<14&&high-low>Math.max(.01,low*.002);i++){const mid=(low+high)/2;if(fits(core(source,s,fonts,mid,parsed,resources)))low=mid;else high=mid}fontSize=low;result=core(source,s,fonts,fontSize,parsed,resources)}
 }else result=core(source,s,fonts,fontSize,parsed,resources);
 let {items,lines}=result;const overflowing=!fits(result);
 // ---- overflow ----
 let pageCount=1,clip=null,truncated=false;const hidden=new Set();
 const cutLine=(line,ellipsis)=>{
  // Shorten one line so that it (and the ellipsis, when asked) fits the width, removing characters from its logical end.
  const its=line.items,limit=Number.isFinite(availableWidth)?availableWidth-line.indent:Infinity;let face=null,size=fontSize,width=0;
  if(ellipsis){const ref=its[Math.max(0,line.inkEnd-1)]||its[0];face=ref?.face||fonts.face({font:s.font,bold:false,italic:false,text:'…'});size=ref?.size||fontSize;width=face.advance('…')*size}
  let ink=line.width,end=line.inkEnd;
  while(end>0&&ink+width>limit+1e-6){end--;const it=its[end];ink-=it.advance+(end?it.kern:0)+(end>0?its[end-1].extra:0);hidden.add(it)}
  for(let i=end;i<its.length;i++)hidden.add(its[i]);
  if(ellipsis){const ref=its[end-1];const rtl=ref?ref.level&1:line.base;line.ellipsis={text:'…',face,size,style:ref?.style||baseRichStyle(),level:ref?.level??line.base,x:ref?(rtl?ref.x-width:ref.x+ref.advance+ref.extra):line.x,voffset:0,index:ref?ref.index:0}}
  truncated=true;
 };
 if(s.overflow==='masking'){if(Number.isFinite(availableWidth)||Number.isFinite(availableHeight))clip={x:s.margins.left,y:s.margins.top,width:availableWidth,height:availableHeight}}
 else if(s.overflow==='page'&&Number.isFinite(availableHeight)){
  let page=1,top=0;for(const line of lines){if(line.bottom-top>availableHeight+1e-6&&line.top>top){page++;top=line.top}line.page=page;line.pageTop=top}
  pageCount=page;
 }else if(s.overflow==='truncate'||s.overflow==='ellipsis'){
  if(Number.isFinite(availableHeight)){let keep=lines.length;while(keep>1&&lines[keep-1].bottom>availableHeight+1e-6)keep--;
   if(keep<lines.length){for(let i=keep;i<lines.length;i++)for(const it of lines[i].items)hidden.add(it);lines[keep-1].cut=true;truncated=true;if(s.overflow==='ellipsis')cutLine(lines[keep-1],true)
    for(let i=keep;i<lines.length;i++)lines[i].hidden=true}}
  if(Number.isFinite(availableWidth))for(const line of lines)if(!line.hidden&&!line.ellipsis&&line.width+line.indent>availableWidth+1e-6)cutLine(line,s.overflow==='ellipsis');
 }
 const shown=lines.filter(l=>!l.hidden&&(s.overflow!=='page'||!l.page||l.page===Math.min(s.pageToDisplay,pageCount)));
 // ---- vertical placement ----
 const block=shown.length?shown.at(-1).bottom-shown[0].top:0,first=shown[0];
 let offsetY=s.margins.top-(first?first.top:0);
 if(Number.isFinite(availableHeight)&&first){
  if(s.verticalAlignment==='middle')offsetY+=(availableHeight-block)/2;else if(s.verticalAlignment==='bottom')offsetY+=availableHeight-block;
  else if(s.verticalAlignment==='baseline')offsetY+=availableHeight/2-(first.baseline-first.top);
  else if(s.verticalAlignment==='capline')offsetY+=availableHeight/2-(first.baseline-first.top)+first.capHeight/2;
 }
 const offsetX=s.margins.left;
 // ---- output ----
 const glyphs=[],sprites=[],characters=[],decorations=[],linkRects=new Map();let words=0,spaces=0,visibleCharacters=0,inWord=false,lineNumber=0;
 const colorOf=st=>({color:st.color||s.color,alpha:clamp((st.alpha??st.colorAlpha??1)*s.alpha,0,1)});
 for(const it of items){if(it.kind==='newline'){inWord=false;continue}if(it.space||it.kind==='gap'){spaces+=it.space?1:0;inWord=false}else if(!it.invisible){if(!inWord)words++;inWord=true}it.word=words}
 for(const line of lines){
  const isShown=shown.includes(line);if(isShown)lineNumber++;
  const baseline=line.baseline+offsetY,runs=[];
  const entries=[...line.items];
  for(const it of entries){
   if(it.kind==='newline')continue;
   const visible=isShown&&!hidden.has(it)&&it.index<s.maxVisibleCharacters&&(it.space||it.kind==='gap'||it.word<=s.maxVisibleWords)&&lineNumber<=s.maxVisibleLines;
   const c=colorOf(it.style),x=it.x+offsetX,y=baseline-(it.voffset||0),gradient=it.style.gradient||s.gradient||null;
   const record={index:it.index,text:it.text,x,y,advance:it.advance,size:it.size,line:lineNumber-1,visible,space:!!it.space||it.kind==='gap',word:it.word,level:it.level||0,shaped:!!it.shaped,link:it.style.link??null};
   characters.push(record);if(visible&&!record.space&&!it.invisible)visibleCharacters++;
   if(!isShown||hidden.has(it))continue;
   const bold=it.style.bold||s.fontStyle.bold,italic=it.style.italic||s.fontStyle.italic;
   if(!record.space&&!it.invisible&&it.kind==='char'){
    const extent={gradient,cell:it.advance,ascent:it.face.metrics.ascent*it.size,descent:it.face.metrics.descent*it.size};
    glyphs.push({text:it.shaped?it.text:bidiMirror(it.text,it.level||0),x:x+(it.shift||0),cellX:x,...extent,y,size:it.size,face:it.face.key,color:c.color,alpha:c.alpha,bold:bold&&!!it.face.syntheticBold,italic:italic&&!!it.face.syntheticItalic,line:record.line,index:it.index,visible,level:it.level||0,advance:it.advance,shaped:!!it.shaped,link:it.style.link});
    if(it.hyphenX!==undefined)glyphs.push({text:'-',x:it.hyphenX+offsetX,cellX:it.hyphenX+offsetX,...extent,cell:it.face.advance('-')*it.size,y,size:it.size,face:it.face.key,color:c.color,alpha:c.alpha,bold:bold&&!!it.face.syntheticBold,italic:italic&&!!it.face.syntheticItalic,line:record.line,index:it.index,visible,level:it.level||0,advance:it.face.advance('-')*it.size,shaped:false,link:it.style.link});
   }
   if(it.kind==='sprite'){const box=it.spriteBox;sprites.push({name:it.sprite.name,spriteIndex:it.sprite.index,x,y:y-(box.offsetY+box.height)*it.size,width:box.width*it.size,height:box.height*it.size,tint:it.sprite.tint,color:it.sprite.color||c.color,alpha:c.alpha,missing:!!it.missing,line:record.line,index:it.index,visible,link:it.style.link??null})}
   const underline=it.style.underline||s.fontStyle.underline,strike=it.style.strike||s.fontStyle.strike,trailing=line.items.indexOf(it)>=line.inkEnd;
   if(visible&&!(trailing&&record.space)){
    const m=it.face.metrics,w=it.visualAdvance??it.advance;
    const add=(type,top,height,color,alpha,link)=>runs.push({type,x,width:w,y:top,height,color,alpha,link,reach:it.size*.3});
    if(underline)add('underline',baseline-(m.underlineOffset??-.1)*it.size,(m.underlineThickness??.06)*it.size,c.color,c.alpha);
    if(strike)add('strike',baseline-(m.strikeOffset??.26)*it.size-(m.underlineThickness??.06)*it.size/2,(m.underlineThickness??.06)*it.size,c.color,c.alpha);
    if(it.style.mark)add('mark',line.top+offsetY,line.height,it.style.mark.rgb,it.style.mark.alpha);
    if(it.style.link!==null&&it.style.link!==undefined)add('link',line.top+offsetY,line.height,c.color,0,it.style.link);
   }
  }
  if(line.ellipsis&&isShown){const e=line.ellipsis,c=colorOf(e.style),visible=e.index<s.maxVisibleCharacters&&lineNumber<=s.maxVisibleLines;glyphs.push({text:'…',x:e.x+offsetX,cellX:e.x+offsetX,gradient:e.style.gradient||s.gradient||null,cell:e.face.advance('…')*e.size,ascent:e.face.metrics.ascent*e.size,descent:e.face.metrics.descent*e.size,y:baseline,size:e.size,face:e.face.key,color:c.color,alpha:c.alpha,bold:false,italic:false,line:lineNumber-1,index:e.index,visible,level:e.level,advance:e.face.advance('…')*e.size,shaped:false,link:null,ellipsis:true})}
  // Merge rectangles of the same kind and look that touch, or that only kerning or spacing keeps apart.
  runs.sort((a,b)=>a.type<b.type?-1:a.type>b.type?1:a.x-b.x);
  for(const r of runs){const last=decorations.at(-1);
   if(last&&last.line===lineNumber-1&&last.type===r.type&&last.color===r.color&&last.alpha===r.alpha&&last.link===r.link&&Math.abs(last.y-r.y)<1e-6&&Math.abs(last.height-r.height)<1e-6&&r.x<=last.x+last.width+r.reach)last.width=Math.max(last.width,r.x+r.width-last.x);
   else{const {reach,...rect}=r;decorations.push({...rect,line:lineNumber-1})}}
 }
 for(const d of decorations)if(d.type==='link'){if(!linkRects.has(d.link))linkRects.set(d.link,[]);linkRects.get(d.link).push({x:d.x,y:d.y,width:d.width,height:d.height})}
 const lineInfo=shown.map(l=>({x:l.x+offsetX,y:l.top+offsetY,baseline:l.baseline+offsetY,width:l.width,height:l.height,ascent:l.ascent,descent:l.descent,align:l.align,rtl:!!l.base,characterCount:l.items.filter(i=>i.kind!=='newline').length,firstCharacter:l.items.find(i=>i.kind!=='newline')?.index??-1}));
 const phantom=items.length===1&&items[0].phantom;
 return {
  glyphs,sprites,characters,decorations:decorations.filter(d=>d.type!=='link'),
  links:parsed.links.map((id,i)=>({id,rects:linkRects.get(i)||[]})),
  lines:phantom?[]:lineInfo,fontSize,clip,
  bounds:{x:phantom?offsetX:Math.min(...lineInfo.map(l=>l.x),Infinity)===Infinity?offsetX:Math.min(...lineInfo.map(l=>l.x)),y:first?first.top+offsetY:s.margins.top,width:phantom?0:Math.max(0,...shown.map(l=>Number.isFinite(l.width)?l.width:0)),height:phantom?0:block},
  info:{characterCount:phantom?0:result.characterCount,visibleCharacterCount:visibleCharacters,spaceCount:spaces,wordCount:words,lineCount:phantom?0:shown.length,pageCount,linkCount:parsed.links.length,spriteCount:sprites.length,overflowing,truncated:truncated||parsed.truncated,rightToLeft:lines.some(l=>l.base===1)}
 };
}

/** Size the text would like to take: no height limit, and no width limit unless one is given. */
export function preferredTextProSize(source,settings,fonts,{width=Infinity,resources={}}={}){
 const s=textProLayoutSettings({...settings,width:Number.isFinite(width)?width:null,height:null,overflow:'overflow',autoSize:{enabled:false},maxVisibleCharacters:null,maxVisibleWords:null,maxVisibleLines:null});
 const r=core(source,s,fonts,s.fontSize,parseRichText(source,{richText:s.richText,styles:resources?.styles,gradients:resources?.gradients}),resources);
 const empty=r.items.length===1&&r.items[0].phantom;
 return {width:empty?0:r.textWidth+s.margins.left+s.margins.right,height:(empty?0:r.textHeight)+s.margins.top+s.margins.bottom};
}
