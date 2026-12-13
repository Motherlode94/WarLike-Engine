// Deterministic font provider for layout tests: every letter is 0.5 em wide, a space 0.25 em, wide scripts 1 em.
export function fakeFonts({kern={AV:-.1},missing=''}={}){
 const faces=new Map();
 const make=(key,scale=1,synthetic={})=>({key,metrics:{ascent:.8,descent:.2,lineGap:.2,capHeight:.7,underlineOffset:-.1,underlineThickness:.05,strikeOffset:.25},
  advance:text=>{let w=0;for(const ch of text){const cp=ch.codePointAt(0);w+=cp===0x20||cp===0xA0?.25:cp===0x09?1:(cp>=0x2E80&&cp<=0x9FFF)?1:/\p{M}/u.test(ch)?0:.5}return w*scale},
  kerning:(a,b)=>kern[a+b]||0,...synthetic});
 return {face({font,bold,italic,text}){
  const fallback=[...text].some(ch=>missing.includes(ch));
  const key=(fallback?'fallback':font)+(bold?'-bold':'')+(italic?'-italic':'');
  if(!faces.has(key))faces.set(key,make(key,bold?1.1:1,{syntheticBold:false,syntheticItalic:italic&&font==='noitalic'}));
  return faces.get(key);
 }};
}
