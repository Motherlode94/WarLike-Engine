// @ts-check
// C# text and numbers for WarScript: string methods (ToUpper, Substring, Split, Replace…), number
// formatting (ToString("F2"), $"{x:0.00}", string.Format), parsing (int.Parse, float.TryParse) and the
// System statics a Unity script uses (string.Join, string.IsNullOrEmpty, int.MaxValue, Math.*, char.IsDigit).
const I='int',F='float',S='string',B='bool',C='char';
/** Methods of a string value: return type, parameter count range. */
export const STRING_METHODS=Object.freeze(/** @type {Record<string,{returns:string,min:number,max:number}>} */({
 ToUpper:{returns:S,min:0,max:0},ToLower:{returns:S,min:0,max:0},ToUpperInvariant:{returns:S,min:0,max:0},ToLowerInvariant:{returns:S,min:0,max:0},
 Trim:{returns:S,min:0,max:1},TrimStart:{returns:S,min:0,max:1},TrimEnd:{returns:S,min:0,max:1},
 Substring:{returns:S,min:1,max:2},Contains:{returns:B,min:1,max:1},StartsWith:{returns:B,min:1,max:1},EndsWith:{returns:B,min:1,max:1},
 IndexOf:{returns:I,min:1,max:2},LastIndexOf:{returns:I,min:1,max:1},Replace:{returns:S,min:2,max:2},Split:{returns:'string[]',min:1,max:2},
 PadLeft:{returns:S,min:1,max:2},PadRight:{returns:S,min:1,max:2},Insert:{returns:S,min:2,max:2},Remove:{returns:S,min:1,max:2},
 ToString:{returns:S,min:0,max:1},Equals:{returns:B,min:1,max:1},CompareTo:{returns:I,min:1,max:1},ToCharArray:{returns:'string[]',min:0,max:0}
}));
/** Methods of a number (int, float) or bool / char value. */
export const NUMBER_METHODS=Object.freeze(/** @type {Record<string,{returns:string,min:number,max:number}>} */({ToString:{returns:S,min:0,max:1},CompareTo:{returns:I,min:1,max:1},Equals:{returns:B,min:1,max:1}}));
/** System statics: string.*, int.*, float.*, Math.*, char.* (same shape as UNITY_STATICS). */
export const SYSTEM_STATICS=Object.freeze({
 string:{props:{Empty:S},methods:{Join:S,Format:S,IsNullOrEmpty:B,IsNullOrWhiteSpace:B,Concat:S,Compare:I,Equals:B}},
 int:{props:{MaxValue:I,MinValue:I},methods:{Parse:I,TryParse:B}},
 float:{props:{MaxValue:F,MinValue:F,Epsilon:F,PositiveInfinity:F,NegativeInfinity:F,NaN:F},methods:{Parse:F,TryParse:B,IsNaN:B,IsInfinity:B}},
 Math:{props:{PI:F,E:F},methods:{Abs:F,Max:F,Min:F,Floor:F,Ceiling:F,Round:F,Truncate:F,Sqrt:F,Pow:F,Sin:F,Cos:F,Tan:F,Asin:F,Acos:F,Atan:F,Atan2:F,Exp:F,Log:F,Log10:F,Sign:I,Clamp:F}},
 char:{props:{},methods:{IsDigit:B,IsLetter:B,IsLetterOrDigit:B,IsWhiteSpace:B,IsUpper:B,IsLower:B,IsPunctuation:B,ToUpper:C,ToLower:C}}
});
const str=(/** @type {any} */v)=>{if(typeof v!=='string')throw Error('Chaîne attendue.');return v};
const int=(/** @type {any} */v,/** @type {string} */what)=>{if(!Number.isInteger(v))throw Error(what+' : entier attendu.');return v};
const range=(/** @type {string} */s,/** @type {number} */i,/** @type {string} */what)=>{if(i<0||i>s.length)throw Error(what+' : index '+i+' hors de la chaîne ('+s.length+' caractères).');return i};
const trimChars=(/** @type {any} */chars)=>chars===undefined?null:new Set(Array.isArray(chars)?chars:chars?.items?chars.items:String(chars).split(''));

// ---- formatting -------------------------------------------------------------------------------
const group=(/** @type {string} */digits)=>digits.replace(/\B(?=(\d{3})+(?!\d))/g,',');
/** A C# custom numeric format: 0 (digit), # (optional digit), . (decimal point), , (thousands), %. */
function customFormat(/** @type {number} */value,/** @type {string} */fmt){
 const percent=fmt.includes('%'),v=percent?value*100:value,[intPart,decPart='']=fmt.replace(/%/g,'').split('.');
 const minDec=(decPart.match(/0/g)||[]).length,maxDec=minDec+(decPart.match(/#/g)||[]).length,minInt=(intPart.match(/0/g)||[]).length;
 let s=Math.abs(v).toFixed(maxDec);if(maxDec>minDec)s=s.replace(new RegExp('0{1,'+(maxDec-minDec)+'}$'),'').replace(/\.$/,'');
 let [a,b]=s.split('.');a=a.padStart(minInt,'0');if(minInt===0&&a==='0'&&(b||intPart.includes('#')))a=intPart.includes('#')&&!intPart.includes('0')?'':a;if(intPart.includes(','))a=group(a);
 return (v<0&&/[1-9]/.test(a+(b||''))?'-':'')+a+(b?'.'+b:'')+(percent?'%':'');
}
/**
 * C# number.ToString(format): F/f fixed, N/n with thousands, D/d padded integer, P/p percent, E/e exponent,
 * X/x hexadecimal, G/g general, or a custom pattern ("0.00", "#,##0", "000"). Invariant culture (. decimal).
 * @param {number} value @param {string} [format] @returns {string}
 */
export function formatNumber(value,format){
 if(typeof value!=='number')throw Error('Nombre attendu.');
 if(!format)return Number.isInteger(value)?String(value):String(Math.round(value*1e7)/1e7);
 const m=/^([FfNnDdPpEeXxGgCc])(\d{0,2})$/.exec(format);
 if(m){const k=m[1].toUpperCase(),p=m[2]===''?null:Number(m[2]);
  if(k==='F')return value.toFixed(p??2);
  if(k==='N'){const s=Math.abs(value).toFixed(p??2),[a,b]=s.split('.');return (value<0?'-':'')+group(a)+(b?'.'+b:'')}
  if(k==='D'){if(!Number.isInteger(value))throw Error('Le format D s’applique à un entier.');return (value<0?'-':'')+String(Math.abs(value)).padStart(p??0,'0')}
  if(k==='P')return (value*100).toFixed(p??2)+' %';
  if(k==='E'){const s=value.toExponential(p??6).replace(/e([+-])(\d)$/,'e$10$2').replace(/e([+-])(\d\d)$/,'e$10$2');return m[1]==='E'?s.toUpperCase():s}
  if(k==='X'){if(!Number.isInteger(value))throw Error('Le format X s’applique à un entier.');const s=(value>>>0).toString(16).padStart(p??0,'0');return m[1]==='X'?s.toUpperCase():s}
  if(k==='C')return '$'+Math.abs(value).toFixed(p??2).replace(/^(\d+)/,d=>group(d));
  return p?String(Number(value.toPrecision(p))):formatNumber(value);
 }
 if(/^[0#.,%]+$/.test(format))return customFormat(value,format);
 return formatNumber(value);
}
/** string.Format("{0} : {1:F2}", a, b) and the {x:fmt} parts of $"…". @param {string} template @param {any[]} args @param {(v:any)=>string} text */
export function formatString(template,args,text){
 return str(template).replace(/\{\{|\}\}|\{(\d+)(?:,(-?\d+))?(?::([^}]*))?\}/g,(whole,index,align,fmt)=>{
  if(whole==='{{')return '{';if(whole==='}}')return '}';
  const i=Number(index);if(i>=args.length)throw Error('string.Format : {'+i+'} sans valeur.');
  let s=formatValue(args[i],fmt,text);const w=Number(align)||0;return w>0?s.padStart(w):w<0?s.padEnd(-w):s;
 });
}
/** One value with an optional format (numbers only; other values use their text). @param {any} v @param {string|undefined} fmt @param {(v:any)=>string} text */
export function formatValue(v,fmt,text){return typeof v==='number'&&fmt?formatNumber(v,fmt):typeof v==='number'&&!fmt?formatNumber(v):text(v)}

// ---- calls ------------------------------------------------------------------------------------
/** A method on a string value. @param {string} s @param {string} name @param {any[]} a */
export function callString(s,name,a){
 const sig=STRING_METHODS[name];if(!sig)throw Error('string n’a pas de méthode '+name+'.');
 if(a.length<sig.min||a.length>sig.max)throw Error('Nombre de paramètres incorrect : '+name);
 switch(name){
  case 'ToUpper':case 'ToUpperInvariant':return s.toUpperCase();case 'ToLower':case 'ToLowerInvariant':return s.toLowerCase();
  case 'Trim':case 'TrimStart':case 'TrimEnd':{const set=trimChars(a[0]),start=name!=='TrimEnd',end=name!=='TrimStart';if(!set)return start&&end?s.trim():start?s.trimStart():s.trimEnd();let i=0,j=s.length;if(start)while(i<j&&set.has(s[i]))i++;if(end)while(j>i&&set.has(s[j-1]))j--;return s.slice(i,j)}
  case 'Substring':{const i=range(s,int(a[0],'Substring'),'Substring');if(a.length===1)return s.slice(i);const n=int(a[1],'Substring');if(n<0||i+n>s.length)throw Error('Substring : longueur '+n+' hors de la chaîne.');return s.slice(i,i+n)}
  case 'Contains':return s.includes(String(a[0]));case 'StartsWith':return s.startsWith(String(a[0]));case 'EndsWith':return s.endsWith(String(a[0]));
  case 'IndexOf':return s.indexOf(String(a[0]),a.length>1?int(a[1],'IndexOf'):0);case 'LastIndexOf':return s.lastIndexOf(String(a[0]));
  case 'Replace':return s.split(String(a[0])).join(String(a[1]));
  case 'Split':{const sep=a[0]?.items?a[0].items.map(String):[String(a[0])];let parts=[s];for(const x of sep)parts=parts.flatMap(p=>p.split(x));
   // StringSplitOptions.RemoveEmptyEntries
   if(a[1]&&(a[1].value==='RemoveEmptyEntries'||a[1]===1))parts=parts.filter(p=>p!=='');return {$array:'string',items:parts}}
  case 'PadLeft':case 'PadRight':{const n=int(a[0],name),c=a.length>1?String(a[1])[0]||' ':' ';return name==='PadLeft'?s.padStart(n,c):s.padEnd(n,c)}
  case 'Insert':return s.slice(0,range(s,int(a[0],'Insert'),'Insert'))+String(a[1])+s.slice(a[0]);
  case 'Remove':{const i=range(s,int(a[0],'Remove'),'Remove');return a.length>1?s.slice(0,i)+s.slice(i+int(a[1],'Remove')):s.slice(0,i)}
  case 'ToString':return s;case 'Equals':return s===a[0];case 'CompareTo':return s<String(a[0])?-1:s>String(a[0])?1:0;
  case 'ToCharArray':return {$array:'string',items:[...s]};
 }
 throw Error('string n’a pas de méthode '+name+'.');
}
/** A method on a number or bool. @param {any} v @param {string} name @param {any[]} a */
export function callNumber(v,name,a){
 if(name==='ToString'){if(typeof v==='boolean')return v?'True':'False';return formatNumber(v,a[0]===undefined?undefined:str(a[0]))}
 if(name==='CompareTo')return v<a[0]?-1:v>a[0]?1:0;if(name==='Equals')return v===a[0];
 throw Error('Pas de méthode '+name+' sur un nombre.');
}
const parseNumber=(/** @type {string} */s,/** @type {boolean} */integer)=>{const t=String(s).trim();if(integer?!/^[+-]?\d+$/.test(t):!/^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/.test(t))return null;const v=Number(t);return integer&&!Number.isSafeInteger(v)?null:v};
/**
 * System statics. `outs` are the out slots of the call (TryParse). @param {string} cls @param {string} m @param {any[]} a
 * @param {any[]} outs @param {(v:any)=>string} text
 */
export function callSystemStatic(cls,m,a,outs,text){
 switch(cls){
  case 'string':
   if(m==='Join'){const items=/** @type {any[]} */(a.length===2&&a[1]?.items?a[1].items:a.slice(1));return items.map(v=>formatValue(v,undefined,text)).join(String(a[0]))}
   if(m==='Format')return formatString(a[0],a.slice(1).flatMap((/** @type {any} */v)=>a.length===2&&v?.items&&v.fixed?v.items:[v]),text);
   if(m==='IsNullOrEmpty')return a[0]===null||a[0]===undefined||a[0]==='';if(m==='IsNullOrWhiteSpace')return a[0]===null||a[0]===undefined||String(a[0]).trim()==='';
   if(m==='Concat')return a.map(v=>formatValue(v,undefined,text)).join('');if(m==='Compare')return String(a[0])<String(a[1])?-1:String(a[0])>String(a[1])?1:0;if(m==='Equals')return a[0]===a[1];break;
  case 'int':case 'float':{
   const integer=cls==='int';
   if(m==='Parse'){const v=parseNumber(str(a[0]),integer);if(v===null)throw Error((integer?'int':'float')+'.Parse : « '+a[0]+' » n’est pas un nombre'+(integer?' entier':'')+'.');return v}
   if(m==='TryParse'){const v=parseNumber(String(a[0]),integer);const slot=a.find(x=>x?.$out);if(slot)slot.value=v??0;return v!==null}
   if(m==='IsNaN')return Number.isNaN(a[0]);if(m==='IsInfinity')return a[0]===Infinity||a[0]===-Infinity;break}
  case 'Math':{const x=Number(a[0]),y=Number(a[1]);
   switch(m){case 'Abs':return Math.abs(x);case 'Max':return Math.max(x,y);case 'Min':return Math.min(x,y);case 'Floor':return Math.floor(x);case 'Ceiling':return Math.ceil(x);
    case 'Round':{if(a.length>1)return Number(x.toFixed(Math.trunc(y)));const f=Math.floor(x),r=x-f;return r===.5?(f%2===0?f:f+1):Math.round(x)}
    case 'Truncate':return Math.trunc(x);case 'Sqrt':return Math.sqrt(x);case 'Pow':return Math.pow(x,y);case 'Sin':return Math.sin(x);case 'Cos':return Math.cos(x);case 'Tan':return Math.tan(x);
    case 'Asin':return Math.asin(x);case 'Acos':return Math.acos(x);case 'Atan':return Math.atan(x);case 'Atan2':return Math.atan2(x,y);case 'Exp':return Math.exp(x);
    case 'Log':return a.length>1?Math.log(x)/Math.log(y):Math.log(x);case 'Log10':return Math.log10(x);case 'Sign':return Math.sign(x);case 'Clamp':return Math.min(Number(a[2]),Math.max(y,x))}
   break}
  case 'char':{const c=String(a[0]??'')[0]||'';
   switch(m){case 'IsDigit':return /^\d$/.test(c);case 'IsLetter':return /^\p{L}$/u.test(c);case 'IsLetterOrDigit':return /^[\p{L}\d]$/u.test(c);case 'IsWhiteSpace':return /^\s$/.test(c);
    case 'IsUpper':return c!==c.toLowerCase();case 'IsLower':return c!==c.toUpperCase();case 'IsPunctuation':return /^\p{P}$/u.test(c);case 'ToUpper':return c.toUpperCase();case 'ToLower':return c.toLowerCase()}
   break}
 }
 throw Error(cls+'.'+m+' n’existe pas.');
}
/** System static properties. @param {string} cls @param {string} member */
export function readSystemStatic(cls,member){
 if(cls==='string'&&member==='Empty')return '';
 if(cls==='int')return member==='MaxValue'?2147483647:member==='MinValue'?-2147483648:undefined;
 if(cls==='float'){const t=/** @type {Record<string,number>} */({MaxValue:3.4028235e38,MinValue:-3.4028235e38,Epsilon:1.401298e-45,PositiveInfinity:Infinity,NegativeInfinity:-Infinity,NaN:NaN});return t[member]}
 if(cls==='Math')return member==='PI'?Math.PI:member==='E'?Math.E:undefined;
 return undefined;
}
