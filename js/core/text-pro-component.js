// TextMesh Pro by WarLike (TMP.01) — data model of the Text Pro component (`textMeshPro` on an object).
// A new component next to the historical ones: `textMesh` and Canvas text elements are never read, rewritten or
// replaced here. Converting one of them is an explicit action (convertTextMeshToPro), never automatic.
import {textProAlignments,textProVerticalAlignments,textProOverflows,textProLayoutSettings} from './text-pro-layout.js';
import {normalizeTextProGradient,normalizeTextProStyles} from './text-pro-rich-text.js';

const num=(v,f=0)=>Number.isFinite(Number(v))?Number(v):f;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,num(v,a)));
const hex=(v,f)=>/^#[0-9a-f]{6}$/i.test(String(v||''))?String(v).toLowerCase():f;
export const TEXT_PRO_VERSION=1;
export const textProDirections=Object.freeze(['auto','ltr','rtl']);
export const textProCases=Object.freeze(['none','upper','lower','small']);
/** Look of the text: read by the SDF renderer (TMP.03). Underlay offsets are in em. Outline width, dilate, softness
 * and the glow distances are shares (0..1) of the range of the distance field around the outline, as in TextMesh Pro. */
export const defaultTextProMaterial=()=>({
 face:{color:'#ffffff',alpha:1,dilate:0,softness:0},
 outline:{enabled:false,color:'#000000',alpha:1,width:.2},
 underlay:{enabled:false,color:'#000000',alpha:.6,offsetX:.04,offsetY:-.04,dilate:0,softness:.1},
 glow:{enabled:false,color:'#39d0ff',alpha:.8,offset:0,inner:.05,outer:.3,power:1}
});
export const defaultTextMeshPro=()=>({
 version:TEXT_PRO_VERSION,enabled:true,text:'New Text',richText:true,
 font:'default',fallbackFonts:[],fontSize:36,fontStyle:{bold:false,italic:false,underline:false,strike:false,textCase:'none'},
 autoSize:{enabled:false,min:18,max:72},
 color:'#ffffff',alpha:1,
 // TMP.05 — « Color Gradient »: four corner colours over each character, multiplied by nothing: they replace `color`.
 colorGradient:{enabled:false,topLeft:'#ffffff',topRight:'#ffffff',bottomLeft:'#ffffff',bottomRight:'#ffffff'},
 // TMP.05 — project styles for <style="name"> ({name:{open,close}}) and the sprite asset used by <sprite>.
 styleSheet:{},spriteAsset:'',
 alignment:'left',verticalAlignment:'top',direction:'auto',
 width:0,height:0,margins:{left:0,top:0,right:0,bottom:0},
 wrapping:true,overflow:'overflow',pageToDisplay:1,
 characterSpacing:0,wordSpacing:0,lineSpacing:0,paragraphSpacing:0,kerning:true,
 maxVisibleCharacters:null,maxVisibleWords:null,maxVisibleLines:null,
 material:defaultTextProMaterial()
});
export const textMeshProActive=o=>!!o?.textMeshPro&&typeof o.textMeshPro==='object'&&o.textMeshPro.enabled!==false&&o.enabled!==false&&String(o.textMeshPro.text??'').length>0;
export function normalizeTextProMaterial(m={}){
 const d=defaultTextProMaterial(),f=m.face||{},o=m.outline||{},u=m.underlay||{},g=m.glow||{};
 return {
  face:{color:hex(f.color,d.face.color),alpha:clamp(f.alpha??1,0,1),dilate:clamp(f.dilate??0,-1,1),softness:clamp(f.softness??0,0,1)},
  outline:{enabled:o.enabled===true,color:hex(o.color,d.outline.color),alpha:clamp(o.alpha??1,0,1),width:clamp(o.width??d.outline.width,0,1)},
  underlay:{enabled:u.enabled===true,color:hex(u.color,d.underlay.color),alpha:clamp(u.alpha??d.underlay.alpha,0,1),offsetX:clamp(u.offsetX??d.underlay.offsetX,-1,1),offsetY:clamp(u.offsetY??d.underlay.offsetY,-1,1),dilate:clamp(u.dilate??0,-1,1),softness:clamp(u.softness??d.underlay.softness,0,1)},
  glow:{enabled:g.enabled===true,color:hex(g.color,d.glow.color),alpha:clamp(g.alpha??d.glow.alpha,0,1),offset:clamp(g.offset??0,-1,1),inner:clamp(g.inner??d.glow.inner,0,1),outer:clamp(g.outer??d.glow.outer,0,1),power:clamp(g.power??1,.1,4)}
 };
}
/** Every field present and in range. Unknown values fall back to the defaults; never throws; the input is not modified. */
export function normalizeTextMeshPro(c={}){
 const d=defaultTextMeshPro(),st=c.fontStyle||{},layout=textProLayoutSettings({...c,fontStyle:{...st,textCase:st.textCase==='none'?null:st.textCase}});
 const count=v=>v===null||v===undefined||!Number.isFinite(Number(v))?null:Math.max(0,Math.floor(Number(v)));
 return {
  version:TEXT_PRO_VERSION,enabled:c.enabled!==false,text:String(c.text??d.text).slice(0,20000),richText:c.richText!==false,
  font:typeof c.font==='string'&&c.font?c.font.slice(0,120):d.font,fallbackFonts:Array.isArray(c.fallbackFonts)?c.fallbackFonts.filter(f=>typeof f==='string'&&f).slice(0,8).map(f=>f.slice(0,120)):[],
  fontSize:layout.fontSize,fontStyle:{bold:st.bold===true,italic:st.italic===true,underline:st.underline===true,strike:st.strike===true,textCase:textProCases.includes(st.textCase)?st.textCase:'none'},
  autoSize:{...layout.autoSize},color:layout.color,alpha:layout.alpha,
  colorGradient:{enabled:c.colorGradient?.enabled===true,...(normalizeTextProGradient({...d.colorGradient,...(c.colorGradient&&typeof c.colorGradient==='object'?c.colorGradient:{})})||{topLeft:'#ffffff',topRight:'#ffffff',bottomLeft:'#ffffff',bottomRight:'#ffffff'})},
  styleSheet:normalizeTextProStyles(c.styleSheet),spriteAsset:typeof c.spriteAsset==='string'?c.spriteAsset.slice(0,200):'',
  alignment:textProAlignments.includes(c.alignment)?c.alignment:d.alignment,verticalAlignment:textProVerticalAlignments.includes(c.verticalAlignment)?c.verticalAlignment:d.verticalAlignment,direction:textProDirections.includes(c.direction)?c.direction:'auto',
  width:Math.max(0,num(c.width)),height:Math.max(0,num(c.height)),margins:{...layout.margins},
  wrapping:c.wrapping!==false,overflow:textProOverflows.includes(c.overflow)?c.overflow:d.overflow,pageToDisplay:layout.pageToDisplay,
  characterSpacing:layout.characterSpacing,wordSpacing:layout.wordSpacing,lineSpacing:layout.lineSpacing,paragraphSpacing:layout.paragraphSpacing,kerning:c.kerning!==false,
  maxVisibleCharacters:count(c.maxVisibleCharacters),maxVisibleWords:count(c.maxVisibleWords),maxVisibleLines:count(c.maxVisibleLines),
  material:normalizeTextProMaterial(c.material)
 };
}
/** Settings for layoutTextPro from a component. A width or height of 0 means « no limit ». */
export function textMeshProLayout(c){
 const n=normalizeTextMeshPro(c);
 return {...n,width:n.width>0?n.width:null,height:n.height>0?n.height:null,fontStyle:{...n.fontStyle,textCase:n.fontStyle.textCase==='none'?null:n.fontStyle.textCase}};
}
// Labels and choices for the Inspector (TMP.07). Names follow TextMesh Pro so that its users find their way.
export const textMeshProLabels=Object.freeze({text:'Text Input',richText:'Rich Text',font:'Font Asset',fallbackFonts:'Fallback Font Assets',fontSize:'Font Size',autoSize:'Auto Size',color:'Vertex Color',alpha:'Opacité (0–1)',
 colorGradient:'Color Gradient',styleSheet:'Style Sheet',spriteAsset:'Sprite Asset',
 alignment:'Alignment',verticalAlignment:'Vertical Alignment',direction:'Direction du texte',wrapping:'Wrapping',overflow:'Overflow',pageToDisplay:'Page',
 characterSpacing:'Spacing · Character',wordSpacing:'Spacing · Word',lineSpacing:'Spacing · Line',paragraphSpacing:'Spacing · Paragraph',kerning:'Kerning',
 maxVisibleCharacters:'Max Visible Characters',maxVisibleWords:'Max Visible Words',maxVisibleLines:'Max Visible Lines',margins:'Margins',width:'Width',height:'Height',material:'Material'});
export const textMeshProOptions=Object.freeze({
 alignment:[['left','Left'],['center','Center'],['right','Right'],['justified','Justified'],['flush','Flush']],
 verticalAlignment:[['top','Top'],['middle','Middle'],['bottom','Bottom'],['baseline','Baseline'],['capline','Capline']],
 overflow:[['overflow','Overflow'],['ellipsis','Ellipsis'],['truncate','Truncate'],['masking','Masking'],['page','Page']],
 direction:[['auto','Automatique'],['ltr','Gauche à droite'],['rtl','Droite à gauche']],
 textCase:[['none','Normal'],['upper','Uppercase'],['lower','Lowercase'],['small','Small Caps']]
});
// ---- explicit conversion ----------------------------------------------------------------------------------------
const ANCHOR_H={Left:'left',Center:'center',Right:'right'};
/**
 * Text Pro settings equivalent to a historical Text Mesh component. Pure: the Text Mesh is not modified and nothing
 * is written on the object. The caller decides to add the result as `textMeshPro`, and whether to keep `textMesh`.
 * @param {object} textMesh a `textMesh` component
 */
export function convertTextMeshToPro(textMesh={}){
 const t=textMesh||{},anchor=String(t.anchor||'middleCenter'),h=Object.keys(ANCHOR_H).find(k=>anchor.endsWith(k)),style=String(t.fontStyle||'normal');
 return normalizeTextMeshPro({
  enabled:t.enabled!==false,text:String(t.text??'').replace(/\\n/g,'\n'),richText:false,
  font:typeof t.font==='string'&&t.font?t.font:'default',fontSize:num(t.characterSize,32),fontStyle:{bold:style.startsWith('bold'),italic:/italic/i.test(style)},
  color:t.color,alpha:t.opacity??1,alignment:['left','center','right'].includes(t.alignment)?t.alignment:ANCHOR_H[h]||'center',
  verticalAlignment:anchor.startsWith('upper')?'top':anchor.startsWith('lower')?'bottom':'middle',
  // Text Mesh « Line Spacing » is a multiple of the line height; Text Pro adds hundredths of an em.
  lineSpacing:(num(t.lineSpacing,1)-1)*100,wrapping:false
 });
}
