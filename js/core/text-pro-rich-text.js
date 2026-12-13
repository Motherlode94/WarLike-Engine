// TextMesh Pro by WarLike (TMP.01) — rich text parser.
// Turns a source string with TextMesh Pro style tags into styled spans of plain text. Pure: no DOM, no font.
// A tag that is unknown, malformed or out of budget is kept as literal text, as TextMesh Pro does.
const NAMED={black:'#000000',blue:'#0000ff',green:'#008000',orange:'#ff8000',purple:'#a000ff',red:'#ff0000',white:'#ffffff',yellow:'#ffff00',grey:'#808080',gray:'#808080',cyan:'#00ffff',magenta:'#ff00ff',lightblue:'#add8e6'};
export const richTextTags=Object.freeze(['b','i','u','s','color','alpha','size','align','cspace','line-height','br','nobr','noparse','sub','sup','uppercase','allcaps','lowercase','smallcaps','mark','link','font','indent','space','voffset']);
export const RICH_TEXT_LIMITS=Object.freeze({source:20000,depth:64,spans:4000});
export const baseRichStyle=()=>({bold:false,italic:false,underline:false,strike:false,color:null,colorAlpha:null,alpha:null,size:null,align:null,cspace:null,lineHeight:null,nobr:false,script:null,textCase:null,mark:null,link:null,font:null,indent:null,voffset:null});
// "#rgb", "#rgba", "#rrggbb", "#rrggbbaa" or a TextMesh Pro colour name -> {rgb:'#rrggbb', alpha:0..1|null}
export function parseRichColor(value){
 const raw=String(value||'').trim().replace(/^"|"$/g,'').toLowerCase();
 if(Object.hasOwn(NAMED,raw))return {rgb:NAMED[raw],alpha:null};
 const m=/^#([0-9a-f]{3,8})$/.exec(raw);if(!m||![3,4,6,8].includes(m[1].length))return null;
 const h=m[1].length<=4?[...m[1]].map(c=>c+c).join(''):m[1];
 return {rgb:'#'+h.slice(0,6),alpha:h.length===8?parseInt(h.slice(6),16)/255:null};
}
// "24", "24px", "150%", "1.5em", "+4", "-4" -> {unit:'px'|'%'|'em'|'delta', value}
export function parseRichLength(value,{relative=false}={}){
 const raw=String(value??'').trim().replace(/^"|"$/g,''),m=/^([+-]?)(\d+(?:\.\d+)?|\.\d+)(px|%|em)?$/.exec(raw);
 if(!m)return null;const number=Number(m[2]);if(!Number.isFinite(number))return null;
 if(m[1]&&!m[3]&&relative)return {unit:'delta',value:m[1]==='-'?-number:number};
 return {unit:m[3]||'px',value:m[1]==='-'?-number:number};
}
const ALIGNS=['left','center','right','justified','flush'];
/**
 * @param {string} source
 * @param {{richText?:boolean}} [options]
 * @returns {{spans:{text:string,style:ReturnType<typeof baseRichStyle>,sourceStart:number}[],plain:string,links:string[],truncated:boolean}}
 */
export function parseRichText(source,{richText=true}={}){
 let text=String(source??'');const truncated=text.length>RICH_TEXT_LIMITS.source;if(truncated)text=text.slice(0,RICH_TEXT_LIMITS.source);
 const spans=[],links=[],stacks={},style=baseRichStyle();let buffer='',bufferStart=0,noparse=false;
 const flush=()=>{if(buffer&&spans.length<RICH_TEXT_LIMITS.spans)spans.push({text:buffer,style:{...style},sourceStart:bufferStart});buffer=''};
 const push=(key,value)=>{(stacks[key]??=[]).push(style[key]);if(stacks[key].length>RICH_TEXT_LIMITS.depth)stacks[key].shift();style[key]=value};
 const pop=key=>{if(stacks[key]?.length)style[key]=stacks[key].pop();else style[key]=baseRichStyle()[key]};
 const literal=(chunk,at)=>{if(!buffer)bufferStart=at;buffer+=chunk};
 const apply=(name,value,closing)=>{
  if(closing){
   switch(name){
    case 'b':pop('bold');return true;case 'i':pop('italic');return true;case 'u':pop('underline');return true;case 's':pop('strike');return true;
    case 'color':pop('color');pop('colorAlpha');return true;case 'alpha':pop('alpha');return true;case 'size':pop('size');return true;case 'align':pop('align');return true;
    case 'cspace':pop('cspace');return true;case 'line-height':pop('lineHeight');return true;case 'nobr':pop('nobr');return true;
    case 'sub':case 'sup':pop('script');return true;case 'uppercase':case 'allcaps':case 'lowercase':case 'smallcaps':pop('textCase');return true;
    case 'mark':pop('mark');return true;case 'link':pop('link');return true;case 'font':pop('font');return true;case 'indent':pop('indent');return true;case 'voffset':pop('voffset');return true;
    default:return false;
   }
  }
  switch(name){
   case 'b':push('bold',true);return true;case 'i':push('italic',true);return true;case 'u':push('underline',true);return true;case 's':push('strike',true);return true;
   case 'color':{const c=parseRichColor(value);if(!c)return false;push('color',c.rgb);push('colorAlpha',c.alpha);return true}
   case 'alpha':{const c=parseRichColor('#000000'+String(value||'').replace('#',''));if(!c||c.alpha===null)return false;push('alpha',c.alpha);return true}
   case 'size':{const l=parseRichLength(value,{relative:true});if(!l)return false;push('size',l);return true}
   case 'align':{const a=String(value||'').replace(/"/g,'').toLowerCase();if(!ALIGNS.includes(a))return false;push('align',a);return true}
   case 'cspace':{const l=parseRichLength(value);if(!l||l.unit==='%')return false;push('cspace',l);return true}
   case 'line-height':{const l=parseRichLength(value);if(!l)return false;push('lineHeight',l);return true}
   case 'nobr':push('nobr',true);return true;
   case 'sub':push('script','sub');return true;case 'sup':push('script','sup');return true;
   case 'uppercase':case 'allcaps':push('textCase','upper');return true;case 'lowercase':push('textCase','lower');return true;case 'smallcaps':push('textCase','small');return true;
   case 'mark':{const c=parseRichColor(value||'#ffff0080');if(!c)return false;push('mark',{rgb:c.rgb,alpha:c.alpha??.5});return true}
   case 'link':{const id=String(value??'').replace(/^"|"$/g,'').slice(0,200);links.push(id);push('link',links.length-1);return true}
   case 'font':{const f=String(value??'').replace(/^"|"$/g,'').trim().slice(0,120);if(!f)return false;push('font',f);return true}
   case 'indent':{const l=parseRichLength(value);if(!l)return false;push('indent',l);return true}
   case 'voffset':{const l=parseRichLength(value);if(!l||l.unit==='%')return false;push('voffset',l);return true}
   default:return false;
  }
 };
 for(let i=0;i<text.length;){
  const open=richText?text.indexOf('<',i):-1;
  if(open<0){literal(text.slice(i),i);break}
  if(open>i)literal(text.slice(i,open),i);
  const close=text.indexOf('>',open+1),body=close<0?'':text.slice(open+1,close);
  // A tag has no line break, no nested "<" and a short body.
  if(close<0||body.length>240||/[<\n]/.test(body)){literal('<',open);i=open+1;continue}
  const m=/^(\/?)([a-zA-Z][a-zA-Z-]*)(?:=(.*))?$/.exec(body.trim());
  const name=m?m[2].toLowerCase():'',closing=!!m?.[1],value=m?.[3];
  if(noparse){if(closing&&name==='noparse'){noparse=false;i=close+1}else{literal('<',open);i=open+1}continue}
  if(!m||(closing&&value!==undefined)){literal('<',open);i=open+1;continue}
  if(name==='noparse'&&!closing){noparse=true;i=close+1;continue}
  if(name==='br'&&!closing){literal('\n',open);i=close+1;continue}
  if(name==='space'&&!closing){const l=parseRichLength(value);if(l&&l.unit!=='%'){flush();if(spans.length<RICH_TEXT_LIMITS.spans)spans.push({text:'',style:{...style},sourceStart:open,space:l});i=close+1;continue}literal('<',open);i=open+1;continue}
  const before={...style};flush();
  if(apply(name,value,closing))i=close+1;else{Object.assign(style,before);literal('<',open);i=open+1}
 }
 flush();
 return {spans,plain:spans.map(s=>s.text).join(''),links,truncated};
}
