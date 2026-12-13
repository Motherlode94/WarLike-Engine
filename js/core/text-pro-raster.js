// TextMesh Pro by WarLike (TMP.02) — reference rasteriser: draws a laid-out text from the SDF atlas on the CPU.
// It is the written definition of the look (face, outline, underlay, glow) that the GPU shader of TMP.03 must
// reproduce, the certification tool for Font Assets, and an immediate preview that needs no renderer.
// Pure: it writes straight-alpha RGBA into a typed array.
import {sampleSdf} from './text-pro-sdf.js';
import {normalizeTextProMaterial} from './text-pro-component.js';

const rgb=hex=>[parseInt(hex.slice(1,3),16),parseInt(hex.slice(3,5),16),parseInt(hex.slice(5,7),16)];
const clamp01=v=>v<0?0:v>1?1:v;
/** Coverage of an edge at signed distance d (em, positive inside) for a half-width of transition aa (em). */
export const sdfCoverage=(d,aa)=>clamp01(d/(2*aa)+.5);
/**
 * Colour of one sample of a glyph. `d` is the signed distance in em at the pixel, `dUnderlay` the distance at the
 * pixel shifted by the underlay offset, `pixel` the size of an output pixel in em and `range` the largest distance
 * the atlas can represent, in em. Returns the layers, straight alpha: {under:[r,g,b,a]|null, face:[r,g,b,a]}.
 */
export function shadeTextProSample(d,dUnderlay,material,color,alpha,pixel,range,bold=false){
 const m=material,aa=Math.max(pixel*.5,1e-5)+m.face.softness*range*.5,dilate=m.face.dilate*range*.5+(bold?.02:0);
 // Outline thickness is a share of the range of the distance field, as in TextMesh Pro: at 1 the outline spans
 // everything the atlas can represent around the edge, half outside and half inside.
 const width=m.outline.enabled?m.outline.width*range:0;
 const outer=sdfCoverage(d+dilate+width/2,aa),inner=sdfCoverage(d+dilate-width/2,aa);
 const face=rgb(m.face.color),tint=[face[0]*color[0]/255,face[1]*color[1]/255,face[2]*color[2]/255],fa=m.face.alpha*alpha;
 let out;
 if(width>0){const o=rgb(m.outline.color),oa=m.outline.alpha*alpha,a=inner*fa+(1-inner)*oa;
  out=a>0?[(tint[0]*inner*fa+o[0]*(1-inner)*oa)/a,(tint[1]*inner*fa+o[1]*(1-inner)*oa)/a,(tint[2]*inner*fa+o[2]*(1-inner)*oa)/a,a*outer]:[0,0,0,0]}
 else out=[tint[0],tint[1],tint[2],fa*outer];
 let under=null;
 if(m.glow.enabled){const g=d+m.glow.offset*range,reach=Math.max(m.glow.outer*range,1e-5),t=g>=0?1:clamp01(1+g/reach),a=m.glow.alpha*alpha*Math.pow(t,m.glow.power);if(a>0){const c=rgb(m.glow.color);under=[c[0],c[1],c[2],a]}}
 if(m.underlay.enabled&&dUnderlay!==null){const ua=sdfCoverage(dUnderlay+m.underlay.dilate*range*.5,Math.max(pixel*.5,1e-5)+m.underlay.softness*range*.5)*m.underlay.alpha*alpha;
  if(ua>0){const c=rgb(m.underlay.color);if(under){const a=ua+under[3]*(1-ua);under=[(c[0]*ua+under[0]*under[3]*(1-ua))/a,(c[1]*ua+under[1]*under[3]*(1-ua))/a,(c[2]*ua+under[2]*under[3]*(1-ua))/a,a]}else under=[c[0],c[1],c[2],ua]}}
 return {under,face:out};
}
const over=(data,i,c)=>{const a=c[3];if(a<=0)return;const da=data[i+3]/255,oa=a+da*(1-a);data[i]=(c[0]*a+data[i]*da*(1-a))/oa;data[i+1]=(c[1]*a+data[i+1]*da*(1-a))/oa;data[i+2]=(c[2]*a+data[i+2]*da*(1-a))/oa;data[i+3]=oa*255};
/**
 * Draw a layout (from layoutTextPro) into an RGBA image.
 * @param {any} layout @param {any} fonts font registry (createTextProFonts)
 * @param {{material?:any,scale?:number,width:number,height:number,background?:string|null,offsetX?:number,offsetY?:number,sprites?:{image:Function}}} options
 *   `sprites.image({name,spriteIndex})` returns {width,height,data} (straight RGBA) for an inline sprite, or null.
 *   `scale` is output pixels per layout unit; `width` and `height` are in output pixels.
 * @returns {{width:number,height:number,data:Uint8ClampedArray,glyphs:number,sprites:number,missing:number}}
 */
export function rasterizeTextPro(layout,fonts,{material,scale=1,width,height,background=null,offsetX=0,offsetY=0,sprites=null}){
 const W=Math.max(1,Math.floor(width)),H=Math.max(1,Math.floor(height)),data=new Uint8ClampedArray(W*H*4),m=normalizeTextProMaterial(material);
 if(background){const c=rgb(background);for(let i=0;i<W*H;i++){data[i*4]=c[0];data[i*4+1]=c[1];data[i*4+2]=c[2];data[i*4+3]=255}}
 const jobs=[];let missing=0;
 for(const g of layout.glyphs){
  if(!g.visible)continue;
  const image=fonts.glyph(g.face,g.text);if(!image){missing++;continue}
  const page=fonts.atlas.page(image.page);if(!page){missing++;continue}
  const em=g.size*scale,k=em/image.scale,bx=(g.x+offsetX)*scale+image.left*em,by=(g.y+offsetY)*scale-image.top*em;
  const job={g,image,page,em,k,bx,by,baseline:(g.y+offsetY)*scale,color:rgb(g.color),range:image.spread/image.scale,colorAt:null};
  if(g.gradient){
   // Corner colours over the cell of the character: its advance wide, from its ascent to its descent.
   const c=[rgb(g.gradient.topLeft),rgb(g.gradient.topRight),rgb(g.gradient.bottomLeft),rgb(g.gradient.bottomRight)],gx=((g.cellX??g.x)+offsetX)*scale,gw=Math.max(1e-6,(g.cell??g.advance)*scale),gy=(g.y-g.ascent+offsetY)*scale,gh=Math.max(1e-6,(g.ascent+g.descent)*scale);
   job.colorAt=(x,y)=>{const tx=clamp01((x+.5-gx)/gw),ty=clamp01((y+.5-gy)/gh);return [0,1,2].map(i=>(c[0][i]*(1-tx)+c[1][i]*tx)*(1-ty)+(c[2][i]*(1-tx)+c[3][i]*tx)*ty)};
  }
  jobs.push(job);
 }
 const clip=layout.clip?{x0:(layout.clip.x+offsetX)*scale,y0:(layout.clip.y+offsetY)*scale,x1:(layout.clip.x+layout.clip.width+offsetX)*scale,y1:(layout.clip.y+layout.clip.height+offsetY)*scale}:null;
 const inside=(x,y)=>!clip||(x+.5>=clip.x0&&x+.5<=clip.x1&&y+.5>=clip.y0&&y+.5<=clip.y1);
 const each=(job,fn)=>{
  const {image,k,bx,by,g}=job,slant=g.italic?.2:0,extra=slant?image.height*k*slant:0;
  const x0=Math.max(0,Math.floor(bx-extra)),x1=Math.min(W,Math.ceil(bx+image.width*k+extra)),y0=Math.max(0,Math.floor(by)),y1=Math.min(H,Math.ceil(by+image.height*k));
  for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
   if(!inside(x,y))continue;
   const sx=x+.5-(slant?(job.baseline-(y+.5))*slant:0),u=(sx-bx)/k,v=(y+.5-by)/k;
   if(u<0||v<0||u>image.width||v>image.height)continue;
   fn(x,y,u,v);
  }
 };
 const dist=(job,u,v)=>(sampleSdf(job.page.data,job.page.size,job.image.x,job.image.y,job.image.width,job.image.height,u,v)-.5)*2*job.range;
 const needUnder=m.glow.enabled||m.underlay.enabled;
 if(needUnder)for(const job of jobs)each(job,(x,y,u,v)=>{
  const du=m.underlay.enabled?dist(job,u-m.underlay.offsetX*job.image.scale,v+m.underlay.offsetY*job.image.scale):null;
  const s=shadeTextProSample(dist(job,u,v),du,m,job.colorAt?job.colorAt(x,y):job.color,job.g.alpha,1/job.em,job.range,job.g.bold);if(s.under)over(data,(y*W+x)*4,s.under)});
 for(const d of layout.decorations){
  if(d.type!=='mark')continue;const c=rgb(d.color),x0=Math.max(0,Math.round((d.x+offsetX)*scale)),x1=Math.min(W,Math.round((d.x+d.width+offsetX)*scale)),y0=Math.max(0,Math.round((d.y+offsetY)*scale)),y1=Math.min(H,Math.round((d.y+d.height+offsetY)*scale));
  for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++)if(inside(x,y))over(data,(y*W+x)*4,[c[0],c[1],c[2],d.alpha]);
 }
 for(const job of jobs)each(job,(x,y,u,v)=>{const s=shadeTextProSample(dist(job,u,v),null,{...m,glow:{...m.glow,enabled:false},underlay:{...m.underlay,enabled:false}},job.colorAt?job.colorAt(x,y):job.color,job.g.alpha,1/job.em,job.range,job.g.bold);over(data,(y*W+x)*4,s.face)});
 // Inline sprites: the image fills its box; a tinted sprite is multiplied by its colour.
 let spriteCount=0;
 for(const sp of layout.sprites||[]){
  if(!sp.visible)continue;const img=sprites?.image?.(sp)||null;if(!img){missing++;continue}spriteCount++;
  const fx0=(sp.x+offsetX)*scale,fy0=(sp.y+offsetY)*scale,fw=sp.width*scale,fh=sp.height*scale,tint=sp.tint?rgb(sp.color):[255,255,255];
  for(let y=Math.max(0,Math.floor(fy0));y<Math.min(H,Math.ceil(fy0+fh));y++)for(let x=Math.max(0,Math.floor(fx0));x<Math.min(W,Math.ceil(fx0+fw));x++){
   if(!inside(x,y))continue;const u=(x+.5-fx0)/fw,v=(y+.5-fy0)/fh;if(u<0||v<0||u>=1||v>=1)continue;
   const i=(Math.min(img.height-1,Math.floor(v*img.height))*img.width+Math.min(img.width-1,Math.floor(u*img.width)))*4;
   over(data,(y*W+x)*4,[img.data[i]*tint[0]/255,img.data[i+1]*tint[1]/255,img.data[i+2]*tint[2]/255,img.data[i+3]/255*sp.alpha]);
  }
 }
 const face=rgb(m.face.color);
 for(const d of layout.decorations){
  if(d.type==='mark')continue;const c=rgb(d.color),tint=[face[0]*c[0]/255,face[1]*c[1]/255,face[2]*c[2]/255];
  const fx0=(d.x+offsetX)*scale,fx1=(d.x+d.width+offsetX)*scale,fy0=(d.y+offsetY)*scale,fy1=(d.y+d.height+offsetY)*scale;
  for(let y=Math.max(0,Math.floor(fy0));y<Math.min(H,Math.ceil(fy1));y++)for(let x=Math.max(0,Math.floor(fx0));x<Math.min(W,Math.ceil(fx1));x++){
   if(!inside(x,y))continue;const cover=clamp01(Math.min(x+1,fx1)-Math.max(x,fx0))*clamp01(Math.min(y+1,fy1)-Math.max(y,fy0));over(data,(y*W+x)*4,[tint[0],tint[1],tint[2],d.alpha*m.face.alpha*cover])}
 }
 return {width:W,height:H,data,glyphs:jobs.length,sprites:spriteCount,missing};
}
