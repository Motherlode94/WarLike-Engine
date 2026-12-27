// WarTextMesh on the Canvas: the text of an interface element drawn by TextMesh Pro by WarLike (text-pro-*.js) — sharp
// at every size, with rich text, gradient, outline, shadow and glow. The element keeps its own text, size, colour, style and
// alignment (`uiElement`: scripts and older versions read them); `uiTextPro` only adds what a plain text does not have.
import {normalizeTextMeshPro,defaultTextProMaterial} from './text-pro-component.js';
import {textProRenderer} from './text-pro-render.js';
import {uiFontElement,uiFontState,childAlignments} from './ui-layout-components.js';

export const uiTextProFonts=Object.freeze([['default','Système'],['sans','Sans Serif'],['serif','Serif'],['mono','Monospace'],['rounded','Arrondie']]);
export const defaultUiTextPro=()=>({enabled:true,richText:true,font:'default',underline:false,strike:false,textCase:'none',autoSize:false,minSize:12,maxSize:72,
 characterSpacing:0,wordSpacing:0,lineSpacing:0,gradient:{enabled:false,top:'#ffffff',bottom:'#8fa6b8'},material:defaultTextProMaterial()});
export const uiTextProOf=(/** @type {any} */o)=>o?.uiTextPro&&typeof o.uiTextPro==='object'&&o.uiTextPro.enabled!==false?o.uiTextPro:null;
const num=(/** @type {any} */v,f=0)=>Number.isFinite(Number(v))?Number(v):f;
/** Bold and italic of an element, from its Font Style. Absent: the historical look, half-bold, counts as bold. @param {any} e */
export const uiTextFlags=e=>({bold:!e?.fontStyle||e.fontStyle==='bold'||e?.fontStyle==='boldItalic',italic:e?.fontStyle==='italic'||e?.fontStyle==='boldItalic'});
export const uiFontStyleOf=(/** @type {boolean} */bold,/** @type {boolean} */italic)=>bold&&italic?'boldItalic':bold?'bold':italic?'italic':'normal';
/**
 * The TextMesh Pro component equivalent to an element, in canvas units.
 * @param {any} pro `uiTextPro` @param {any} e `uiElement` @param {string} text @param {number} width @param {number} height
 */
export function uiTextProComponent(pro,e,text,width,height,font=pro.font){
 const anchor=childAlignments.includes(e.alignment)?e.alignment:'middleCenter',pad=e.kind==='text'?0:4,g=pro.gradient||{},style=uiTextFlags(e),size=Math.max(1,num(e.fontSize,15));
 return normalizeTextMeshPro({text,richText:pro.richText!==false,font,fontSize:size,fontStyle:{...style,underline:pro.underline===true,strike:pro.strike===true,textCase:pro.textCase},
  autoSize:{enabled:pro.autoSize===true,min:Math.max(1,num(pro.minSize,12)),max:Math.max(1,num(pro.maxSize,72))},color:e.textColor||'#ffffff',
  colorGradient:{enabled:g.enabled===true,topLeft:g.top,topRight:g.top,bottomLeft:g.bottom,bottomRight:g.bottom},
  alignment:anchor.endsWith('Left')?'left':anchor.endsWith('Right')?'right':'center',verticalAlignment:anchor.startsWith('upper')?'top':anchor.startsWith('lower')?'bottom':'middle',
  width:Math.max(1,width),height:Math.max(1,height),margins:{left:pad,right:pad,top:0,bottom:0},wrapping:e.overflow!=='overflow'&&e.overflow!=='truncate',overflow:e.overflow==='truncate'?'ellipsis':'overflow',
  characterSpacing:num(pro.characterSpacing),wordSpacing:num(pro.wordSpacing),lineSpacing:num(pro.lineSpacing),material:pro.material});
}
/** A font of the project, once the browser has loaded it, under a name of the text engine. @param {any} pro @param {any} e @param {any} project */
function projectFont(pro,e,project){
 if(!e.fontAssetId&&!e.fontData)return pro.font||'default';const state=uiFontState(uiFontElement(project,e));if(!state?.family||state.status&&state.status!=='loaded'&&state.status!=='ready')return pro.font||'default';
 const name='ui:'+state.family,fonts=textProRenderer().fonts;if(!fonts.has?.(name))fonts.add(name,{regular:{family:state.family},bold:{family:state.family,weight:700}});return name;
}
/**
 * The picture of the text of a laid-out item, with its place inside the item's rectangle (screen pixels), or null.
 * @param {any} item @param {string} text @param {any} project @param {number} [sharpness] device pixels per screen pixel
 * @returns {{canvas:HTMLCanvasElement,x:number,y:number,width:number,height:number}|null}
 */
export function uiTextProPicture(item,text,project,sharpness=1){
 if(!item.textPro||!text||!globalThis.document)return null;const k=item.textScale||1,e=item.element,component=uiTextProComponent(item.textPro,e,text,item.rect.width/k,item.rect.height/k,projectFont(item.textPro,e,project));
 const entry=textProRenderer().render({textMeshPro:component},k*sharpness);return entry?{canvas:entry.canvas,x:entry.x*k,y:entry.y*k,width:entry.unitsWidth*k,height:entry.unitsHeight*k}:null;
}
