// TextMesh Pro by WarLike (TMP.01) — bidirectional text (a subset of the Unicode Bidirectional Algorithm, UAX #9).
// Covers what game text needs: paragraph direction, right-to-left letters (Hebrew, Arabic and relatives), European
// and Arabic numbers, neutrals, level reordering and bracket mirroring. Not covered: explicit embeddings, overrides
// and isolates (their control characters are ignored). The paired-bracket rule N0 handles (), [] and {} only.
const RANGES=[
 [0x0590,0x05FF,'R'],[0x0600,0x0605,'AN'],[0x0606,0x060B,'ON'],[0x060C,0x060C,'CS'],[0x060D,0x065F,'AL'],[0x0660,0x0669,'AN'],[0x066A,0x066A,'ET'],[0x066B,0x066C,'AN'],[0x066D,0x06DC,'AL'],
 [0x06DD,0x06DD,'AN'],[0x06DE,0x06EF,'AL'],[0x06F0,0x06F9,'EN'],[0x06FA,0x074F,'AL'],[0x0750,0x077F,'AL'],[0x0780,0x07BF,'AL'],[0x07C0,0x085F,'R'],[0x0860,0x08FF,'AL'],
 [0xFB1D,0xFB4F,'R'],[0xFB50,0xFDFF,'AL'],[0xFE70,0xFEFF,'AL'],[0x10800,0x10FFF,'R'],[0x1E800,0x1EFFF,'R']
];
const MARK=/\p{Mn}|\p{Me}/u,LETTER=/\p{L}|\p{Lo}|\p{Nl}/u,SPACE=/\p{Zs}/u;
const CONTROLS=new Set([0x200B,0x200C,0x200D,0x200E,0x200F,0x202A,0x202B,0x202C,0x202D,0x202E,0x2066,0x2067,0x2068,0x2069,0xFEFF,0x00AD]);
/** Bidi class of one code point. */
export function bidiClass(cp){
 if(cp===0x200E)return 'L';if(cp===0x200F)return 'R';
 if(CONTROLS.has(cp))return 'BN';
 if(cp===0x0A||cp===0x0D||cp===0x2029||cp===0x1C||cp===0x1D||cp===0x1E||cp===0x85)return 'B';
 if(cp===0x09||cp===0x0B||cp===0x1F)return 'S';
 if(cp>=0x30&&cp<=0x39)return 'EN';
 if(cp===0x2B||cp===0x2D)return 'ES';
 if(cp===0x23||cp===0x24||cp===0x25||(cp>=0xA2&&cp<=0xA5)||cp===0xB0||cp===0xB1||cp===0x20AC||cp===0x2030||cp===0x2031)return 'ET';
 if(cp===0x2C||cp===0x2E||cp===0x2F||cp===0x3A||cp===0xA0)return 'CS';
 for(const [a,b,c] of RANGES)if(cp>=a&&cp<=b){if(c==='R'||c==='AL'){const ch=String.fromCodePoint(cp);if(MARK.test(ch))return 'NSM'}return c}
 const ch=String.fromCodePoint(cp);
 if(MARK.test(ch))return 'NSM';
 if(cp===0x20||cp===0x0C||SPACE.test(ch))return 'WS';
 if(LETTER.test(ch))return 'L';
 return 'ON';
}
const strong=c=>c==='L'||c==='R'||c==='AL';
/** First strong direction of a paragraph: 'ltr', 'rtl' or null when it has no strong character. */
export function firstStrongDirection(text){for(const ch of String(text??'')){const c=bidiClass(ch.codePointAt(0));if(c==='L')return 'ltr';if(c==='R'||c==='AL')return 'rtl'}return null}
/**
 * Embedding level of each unit of one paragraph. A unit is whatever the caller lays out as one piece (a grapheme
 * cluster): its class is the class of its first code point.
 * @param {string[]} units @param {'ltr'|'rtl'|'auto'} [direction]
 * @returns {{levels:Uint8Array,base:0|1}}
 */
export function bidiLevels(units,direction='auto'){
 const n=units.length,types=units.map(u=>bidiClass(u.codePointAt(0)??0x20));
 let base=direction==='rtl'?1:0;
 if(direction==='auto'){for(const t of types){if(t==='L'){base=0;break}if(t==='R'||t==='AL'){base=1;break}}}
 const sor=base?'R':'L',t=types.slice();
 // W1: a non-spacing mark takes the class of what precedes it. BN is carried the same way so it never splits a run.
 for(let i=0;i<n;i++)if(t[i]==='NSM'||t[i]==='BN')t[i]=i?t[i-1]:sor;
 // W2: European numbers after an Arabic letter become Arabic numbers.
 for(let i=0,last=sor;i<n;i++){if(strong(t[i]))last=t[i];else if(t[i]==='EN'&&last==='AL')t[i]='AN'}
 // W3
 for(let i=0;i<n;i++)if(t[i]==='AL')t[i]='R';
 // W4: a single separator between two numbers of the same kind joins them.
 for(let i=1;i<n-1;i++){if(t[i]==='ES'&&t[i-1]==='EN'&&t[i+1]==='EN')t[i]='EN';else if(t[i]==='CS'&&t[i-1]===t[i+1]&&(t[i-1]==='EN'||t[i-1]==='AN'))t[i]=t[i-1]}
 // W5: terminators next to European numbers join them.
 for(let i=0;i<n;i++)if(t[i]==='ET'){let j=i;while(j<n&&t[j]==='ET')j++;if((i>0&&t[i-1]==='EN')||(j<n&&t[j]==='EN'))for(let k=i;k<j;k++)t[k]='EN';i=j-1}
 // W6
 for(let i=0;i<n;i++)if(t[i]==='ES'||t[i]==='ET'||t[i]==='CS')t[i]='ON';
 // W7: European numbers after a left-to-right letter are left-to-right.
 for(let i=0,last=sor;i<n;i++){if(t[i]==='L'||t[i]==='R')last=t[i];else if(t[i]==='EN'&&last==='L')t[i]='L'}
 // N0: a bracket pair takes the paragraph direction when it encloses a strong character of that direction; when it
 // only encloses the opposite direction, it follows the text before it if that text is also opposite.
 {const e=base?'R':'L',o=base?'L':'R',dir=c=>c==='L'?'L':(c==='R'||c==='EN'||c==='AN')?'R':null,open={'(':')','[':']','{':'}'},stack=[],pairs=[];
  for(let i=0;i<n;i++){if(t[i]!=='ON')continue;const u=units[i];
   if(Object.hasOwn(open,u)){if(stack.length>=63)break;stack.push([open[u],i])}
   else if(u===')'||u===']'||u==='}'){for(let k=stack.length-1;k>=0;k--)if(stack[k][0]===u){pairs.push([stack[k][1],i]);stack.length=k;break}}}
  pairs.sort((x,y)=>x[0]-y[0]);
  for(const [a,b] of pairs){let same=false,opposite=false;for(let k=a+1;k<b;k++){const d=dir(t[k]);if(d===e){same=true;break}if(d===o)opposite=true}
   let value=null;if(same)value=e;else if(opposite){let before=sor;for(let k=a-1;k>=0;k--){const d=dir(t[k]);if(d){before=d;break}}value=before===o?o:e}
   if(value){t[a]=value;t[b]=value}}}
 // N1, N2: neutrals take the direction shared by both sides (numbers count as R), else the paragraph direction.
 const neutral=c=>c==='ON'||c==='WS'||c==='S'||c==='B',side=c=>c==='L'?'L':'R';
 for(let i=0;i<n;i++)if(neutral(t[i])){let j=i;while(j<n&&neutral(t[j]))j++;
  const before=i?side(t[i-1]):sor,after=j<n?side(t[j]):sor,value=before===after?before:sor;for(let k=i;k<j;k++)t[k]=value;i=j-1}
 // I1, I2
 const levels=new Uint8Array(n);
 for(let i=0;i<n;i++){if(base===0)levels[i]=t[i]==='R'?1:(t[i]==='AN'||t[i]==='EN')?2:0;else levels[i]=(t[i]==='L'||t[i]==='AN'||t[i]==='EN')?2:1}
 // L1 (paragraph part): separators and the whitespace before them return to the paragraph level.
 for(let i=n-1;i>=0;i--){const o=types[i];if(o==='B'||o==='S'){levels[i]=base;for(let k=i-1;k>=0&&(types[k]==='WS'||types[k]==='BN');k--)levels[k]=base}}
 return {levels,base:/** @type {0|1} */(base)};
}
/**
 * L1 (line part) and L2: visual order of one line. Returns the logical indices in visual order, left to right.
 * @param {ArrayLike<number>} levels levels of the units of the line, in logical order
 * @param {0|1} base @param {(index:number)=>boolean} [isSpace] trailing whitespace returns to the paragraph level
 */
export function bidiVisualOrder(levels,base,isSpace=()=>false){
 const n=levels.length,l=Array.from(levels);
 for(let i=n-1;i>=0&&isSpace(i);i--)l[i]=base;
 const order=Array.from({length:n},(_,i)=>i);let highest=0,lowestOdd=255;
 for(const v of l){if(v>highest)highest=v;if(v%2&&v<lowestOdd)lowestOdd=v}
 for(let level=highest;level>=lowestOdd;level--)for(let i=0;i<n;i++)if(l[i]>=level){let j=i;while(j<n&&l[j]>=level)j++;for(let a=i,b=j-1;a<b;a++,b--){const s=order[a];order[a]=order[b];order[b]=s;const q=l[a];l[a]=l[b];l[b]=q}i=j-1}
 return order;
}
const MIRROR={'(':')',')':'(','[':']',']':'[','{':'}','}':'{','<':'>','>':'<','«':'»','»':'«','‹':'›','›':'‹','⟨':'⟩','⟩':'⟨'};
/** L4: a mirrored character in a right-to-left run is drawn as its mirror. */
export const bidiMirror=(unit,level)=>level%2&&Object.hasOwn(MIRROR,unit)?MIRROR[unit]:unit;
