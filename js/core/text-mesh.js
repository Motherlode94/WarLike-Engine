// Unity Text Mesh: text placed in the world (signs, name tags, damage numbers).
// 3D: rasterised once into a texture and drawn on a quad that moves, turns and is
// hidden by geometry like any mesh. 2D: drawn on the scene canvas.
const n=(value,fallback=0)=>Number.isFinite(Number(value))?Number(value):fallback;
const clamp=(value,min,max)=>Math.max(min,Math.min(max,n(value,min)));
export const textMeshAnchors=Object.freeze(['upperLeft','upperCenter','upperRight','middleLeft','middleCenter','middleRight','lowerLeft','lowerCenter','lowerRight']);
export const textMeshAlignments=Object.freeze(['left','center','right']);
export const textMeshFonts=Object.freeze({sans:'system-ui, "Segoe UI", Roboto, Arial, sans-serif',serif:'Georgia, "Times New Roman", serif',mono:'ui-monospace, Consolas, "Courier New", monospace',rounded:'"Trebuchet MS", "Segoe UI", Verdana, sans-serif'});
export const textMeshFontStyles=Object.freeze(['normal','bold','italic','boldItalic']);
export const defaultTextMesh=()=>({enabled:true,text:'Hello World',characterSize:32,color:'#ffffff',anchor:'middleCenter',alignment:'center',font:'sans',fontStyle:'normal',lineSpacing:1,opacity:1});
export const textMeshLabels=Object.freeze({enabled:'Actif',text:'Text · « \\n » pour aller à la ligne',characterSize:'Character Size · hauteur d’une ligne (unités de scène)',color:'Color',anchor:'Anchor',alignment:'Alignment',font:'Font',fontStyle:'Font Style',lineSpacing:'Line Spacing',opacity:'Opacité (0–1)'});
export const textMeshOptions=Object.freeze({
 anchor:[['upperLeft','Upper Left'],['upperCenter','Upper Center'],['upperRight','Upper Right'],['middleLeft','Middle Left'],['middleCenter','Middle Center'],['middleRight','Middle Right'],['lowerLeft','Lower Left'],['lowerCenter','Lower Center'],['lowerRight','Lower Right']],
 alignment:[['left','Left'],['center','Center'],['right','Right']],
 font:[['sans','Sans Serif'],['serif','Serif'],['mono','Monospace'],['rounded','Arrondie']],
 fontStyle:[['normal','Normal'],['bold','Bold'],['italic','Italic'],['boldItalic','Bold And Italic']]
});
export const textMeshActive=o=>!!o?.textMesh&&typeof o.textMesh==='object'&&o.textMesh.enabled!==false&&o.enabled!==false&&String(o.textMesh.text??'').length>0;

// Normalised settings: unknown values fall back to the defaults, never throw.
export function textMeshStyle(c={}){
 const lines=String(c.text??'').replace(/\\n/g,'\n').split('\n').slice(0,32).map(line=>line.slice(0,256));
 return {
  lines,
  characterSize:clamp(c.characterSize??32,1,4096),
  color:/^#[0-9a-f]{6}$/i.test(String(c.color||''))?String(c.color).toLowerCase():'#ffffff',
  anchor:textMeshAnchors.includes(c.anchor)?c.anchor:'middleCenter',
  alignment:textMeshAlignments.includes(c.alignment)?c.alignment:'center',
  font:Object.hasOwn(textMeshFonts,c.font)?c.font:'sans',
  fontStyle:textMeshFontStyles.includes(c.fontStyle)?c.fontStyle:'normal',
  lineSpacing:clamp(c.lineSpacing??1,.5,4),
  opacity:clamp(c.opacity??1,0,1)
 };
}
// Where the anchor sits inside the text block: 0–1 from the left and from the top.
export function textMeshPivot(anchor){
 const a=textMeshAnchors.includes(anchor)?anchor:'middleCenter';
 return [a.endsWith('Left')?0:a.endsWith('Right')?1:.5,a.startsWith('upper')?0:a.startsWith('lower')?1:.5];
}
export const textMeshFont=(style,px)=>(style.fontStyle==='italic'||style.fontStyle==='boldItalic'?'italic ':'')+(style.fontStyle.startsWith('bold')?'700 ':'500 ')+px+'px '+(textMeshFonts[style.font]||textMeshFonts.sans);
// One texture per distinct text and look; colour and opacity are applied at draw time.
export const textMeshKey=style=>JSON.stringify([style.lines,style.alignment,style.fontStyle,style.lineSpacing,style.anchor,style.font]);
// Block size in scene units from the measured width of its widest line (in em).
export function textMeshBlock(style,widestEm){
 const lineHeight=style.characterSize*style.lineSpacing,height=style.characterSize+lineHeight*(style.lines.length-1);
 return {width:Math.max(style.characterSize*.25,n(widestEm)*style.characterSize),height,lineHeight};
}

// Raster for the 3D texture: white text on transparent, RASTER px per line.
export const TEXT_MESH_RASTER=64;
export function rasterizeTextMesh(style,createCanvas=(w,h)=>{const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;return canvas}){
 const px=TEXT_MESH_RASTER,probe=createCanvas(4,4).getContext('2d');probe.font=textMeshFont(style,px);
 const widths=style.lines.map(line=>probe.measureText(line).width),widest=Math.max(1,...widths);
 const pad=Math.ceil(px*.15),lineHeight=px*style.lineSpacing;
 const width=Math.min(4096,Math.ceil(widest)+pad*2),height=Math.min(4096,Math.ceil(px+lineHeight*(style.lines.length-1))+pad*2);
 const canvas=createCanvas(width,height),ctx=canvas.getContext('2d');
 ctx.clearRect(0,0,width,height);ctx.font=textMeshFont(style,px);ctx.fillStyle='#ffffff';ctx.textBaseline='middle';
 ctx.textAlign=style.alignment;const x=style.alignment==='left'?pad:style.alignment==='right'?width-pad:width/2;
 style.lines.forEach((line,i)=>ctx.fillText(line,x,pad+px/2+i*lineHeight));
 // The quad covers the whole canvas: its size in em keeps the padding in proportion.
 return {canvas,widthEm:width/px,heightEm:height/px};
}
// Unit quad (x right, y up, facing −Z like the engine's Quad) shifted so that the
// anchor is the object's position. 6 vertices: position + normal, and UVs.
export function textMeshQuad(anchor){
 const [px,py]=textMeshPivot(anchor),x0=0-px,x1=1-px,y1=py,y0=py-1;
 const corners=[[x0,y0,0,1],[x1,y0,1,1],[x1,y1,1,0],[x0,y0,0,1],[x1,y1,1,0],[x0,y1,0,0]];
 return {vertices:new Float32Array(corners.flatMap(([x,y])=>[x,y,0,0,0,-1])),uvs:new Float32Array(corners.flatMap(([, ,u,v])=>[u,v]))};
}

// 2D scene canvas: text at the object's centre, turned with the object.
export function drawTextMeshes2d(ctx,entities){
 for(const o of entities||[]){
  if(!textMeshActive(o)||o.visible===false)continue;
  const style=textMeshStyle(o.textMesh),[px,py]=textMeshPivot(style.anchor),lineHeight=style.characterSize*style.lineSpacing;
  const height=style.characterSize+lineHeight*(style.lines.length-1);
  ctx.save();ctx.translate(n(o.x)+n(o.w,32)/2,n(o.y)+n(o.h,32)/2);if(n(o.rotation))ctx.rotate(n(o.rotation)*Math.PI/180);
  ctx.font=textMeshFont(style,style.characterSize);ctx.fillStyle=style.color;ctx.globalAlpha*=style.opacity;ctx.textBaseline='middle';
  const widest=Math.max(0,...style.lines.map(line=>ctx.measureText(line).width)),left=-px*widest,top=-py*height;
  ctx.textAlign=style.alignment;const x=style.alignment==='left'?left:style.alignment==='right'?left+widest:left+widest/2;
  style.lines.forEach((line,i)=>ctx.fillText(line,x,top+style.characterSize/2+i*lineHeight));
  ctx.restore();
 }
}
