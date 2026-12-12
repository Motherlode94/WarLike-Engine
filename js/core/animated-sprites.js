// Sprite sheets made with WarLike ANIMATED (warlike.animated.sprites.v1): a PNG and a JSON that carries the
// Sprite Animation 2D component (grid, one clip per animation with its cells and their durations). Read, checked
// against the limits drawSpriteSheet2d accepts, and turned into a sprite object. No gameplay: the clips are data.
// Optional `sockets` (named animated points, one per frame of each clip) are kept for the Socket 2D component.
import {normalizeSpriteSockets2d} from './sprite-sockets-2d.js';
import {spriteImportScale2d} from './scene-contract.js';
import {normalizeSpriteMaterials2d} from './sprite-animation-2d.js';
export const ANIMATED_SPRITES_SCHEMA='warlike.animated.sprites.v1';
const finite=v=>Number.isFinite(Number(v));
const clip=(c,i)=>{
 const g=c?.grid,columns=Number(g?.columns),rows=Number(g?.rows);
 if(!Number.isInteger(columns)||!Number.isInteger(rows)||columns<1||rows<1||columns*rows>4096)throw Error('Feuille de sprites : grille invalide ('+(c?.name||'clip '+(i+1))+').');
 const sequence=Array.isArray(g.sequence)?g.sequence.map(Number):[];
 if(!sequence.length||sequence.length>256||sequence.some(k=>!Number.isInteger(k)||k<0||k>=columns*rows))throw Error('Feuille de sprites : cases invalides ('+(c?.name||'clip '+(i+1))+').');
 const durations=Array.isArray(g.durations)&&g.durations.length===sequence.length&&g.durations.every(v=>finite(v)&&v>=.1&&v<=100)?g.durations.map(Number):sequence.map(()=>1);
 const name=String(c?.name??'').trim().slice(0,60)||'clip '+(i+1);
 return {name,frames:sequence.length,fps:Math.min(120,Math.max(.1,finite(c?.fps)?Number(c.fps):8)),loop:c?.loop!==false,grid:{columns,rows,sequence,durations}};
};
/** The Sprite Animation 2D component of a WarLike ANIMATED sprite JSON (checked, unknown fields dropped). */
export function animatedSpriteComponent(json){
 if(json?.schema!==ANIMATED_SPRITES_SCHEMA)throw Error('Ce fichier n’est pas une feuille de sprites WarLike ANIMATED.');
 const source=json.spriteAnimation2d,clips=[];const seen=new Set();
 for(const [i,c] of (Array.isArray(source?.clips)?source.clips:[]).slice(0,64).entries()){const k=clip(c,i);if(seen.has(k.name))continue;seen.add(k.name);clips.push(k)}
 if(!clips.length)throw Error('Feuille de sprites sans animation.');
 const active=clips.find(c=>c.name===source.activeClip)||clips[0];
 const component={enabled:true,frames:active.frames,fps:active.fps,loop:active.loop,preview:false,grid:structuredClone(active.grid),clips,activeClip:active.name};
 const sockets=normalizeSpriteSockets2d(json.sockets,clips);
 if(Object.keys(sockets).length){component.sockets=sockets;const c=animatedSpriteCell(json);component.socketCell={width:c.w,height:c.h}}
 return component;
}
/** Size of one cell (the sprite's size in the scene). */
export function animatedSpriteCell(json){const w=Math.round(Number(json?.cell?.width)),h=Math.round(Number(json?.cell?.height));if(!(w>=1&&w<=4096&&h>=1&&h<=4096))throw Error('Feuille de sprites : taille de case invalide.');return {w,h}}
// The ANIMATED sheet pivot is normalized in cell coordinates (top-left origin).
// Ignore malformed optional metadata rather than changing the legacy centre pivot.
function importedSpriteRenderer(json){
 const pivot=json?.pivot;
 if(!pivot||typeof pivot.x!=='number'||typeof pivot.y!=='number'||!Number.isFinite(pivot.x)||!Number.isFinite(pivot.y)||pivot.x<0||pivot.x>1||pivot.y<0||pivot.y>1)return {};
 return {spriteRenderer2d:{enabled:true,opacity:1,sortingOrder:0,pivotX:pivot.x,pivotY:pivot.y}};
}
/** A scene object showing the sheet with its animations. */
export function animatedSpriteObject({json,dataUrl,id,x=120,y=100,name,materialMask}){
 if(typeof dataUrl!=='string'||!dataUrl.startsWith('data:image/png;base64,'))throw Error('Feuille de sprites : image PNG manquante.');
 const cell=animatedSpriteCell(json),component=animatedSpriteComponent(json);
 const factor=spriteImportScale2d(cell.w,cell.h,json.pixelsPerMeter??json.warlikeOriginals?.pixelsPerMeter)??1;
 // Only the scene rectangle is scaled; atlas cells and socket coordinates stay in source pixels.
 const w=Math.max(.001,cell.w*factor),h=Math.max(.001,cell.h*factor);
 const object={id,name:String(name||String(json.image||'Sprites').replace(/\.png$/i,'')).slice(0,80),type:'object',x,y,w,h,color:'#96a5b8',spriteDataUrl:dataUrl,spriteAnimation2d:component,animation:component.activeClip,...importedSpriteRenderer(json)};
 if(materialMask!==undefined){
  const config=normalizeSpriteMaterials2d(materialMask),src=materialMask?.dataUrl;
  if(!config||typeof src!=='string'||src.length>6*1024*1024||!/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(src))throw Error('Feuille de sprites : masque de matériaux invalide.');
  const colors=Object.fromEntries(config.slots.flatMap(slot=>{const color=materialMask.colors?.[slot.id];return typeof color==='string'&&/^#[0-9a-f]{6}$/i.test(color)?[[slot.id,color.toLowerCase()]]:[]}));
  object.spriteRenderer2d={enabled:true,opacity:1,sortingOrder:0,...object.spriteRenderer2d,materialMask:{...config,dataUrl:src,colors}};
 }
 return object;
}
/** Files of a zip written without compression (as WarLike ANIMATED writes its sprite zips). */
export function storedZipFiles(bytes){
 const data=bytes instanceof Uint8Array?bytes:new Uint8Array(bytes),view=new DataView(data.buffer,data.byteOffset,data.byteLength),out=new Map(),decoder=new TextDecoder();
 let end=-1;for(let i=data.length-22;i>=Math.max(0,data.length-65557);i--)if(view.getUint32(i,true)===0x06054b50){end=i;break}
 if(end<0)throw Error('Archive zip illisible.');
 const count=view.getUint16(end+10,true);let p=view.getUint32(end+16,true);
 for(let n=0;n<count&&n<512;n++){
  if(view.getUint32(p,true)!==0x02014b50)throw Error('Archive zip illisible.');
  const method=view.getUint16(p+10,true),size=view.getUint32(p+20,true),nameLength=view.getUint16(p+28,true),extra=view.getUint16(p+30,true),comment=view.getUint16(p+32,true),local=view.getUint32(p+42,true);
  const name=decoder.decode(data.subarray(p+46,p+46+nameLength));p+=46+nameLength+extra+comment;
  if(method!==0){out.set(name,null);continue}
  const start=local+30+view.getUint16(local+26,true)+view.getUint16(local+28,true);if(start+size>data.length)throw Error('Archive zip tronquée.');
  out.set(name,data.subarray(start,start+size));
 }
 return out;
}
