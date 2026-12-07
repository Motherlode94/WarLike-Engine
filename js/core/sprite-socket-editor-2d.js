// @ts-check
// AN.2D.03 — Socket Editor: create, move, turn, hide and delete the animated points of a sprite sheet
// (Sprite Sockets 2D), frame by frame. Pure data functions used by the Scene view (points and gizmos)
// and by the SpriteFrames window (the sprite Animation Editor); nothing here knows about a game.
// Points are stored as the sheet stores them: cell pixels from the cell's top-left corner, angle in degrees
// (0 = +x, clockwise), one entry per frame of each clip, null = the point is absent on that frame.
import {currentSpriteFrame2d,spriteSocketWorld2d} from './sprite-sockets-2d.js';
import {spriteWorldToLocal2d} from './sprite-pivot-2d.js';

export const MAX_SPRITE_SOCKETS_2D=16;
const MAX_NAME=40;
/** The object whose sockets the Scene view edits, and the socket picked (like Edit Collider). */
export const socketEdit=/** @type {{id:number|null,socket:string|null}} */({id:null,socket:null});

const num=(/** @type {any} */v,/** @type {number} */d=0)=>Number.isFinite(Number(v))?Number(v):d;
/** Angle in (-180, 180]. @param {number} a */
export const wrapAngle2d=a=>{let v=((a+180)%360+360)%360-180;if(v===-180)v=180;return Math.round(v*1000)/1000};
const flipX=(/** @type {any} */o)=>!!o?.flipX!==(o?._animatorFrame?.mirror===true);

/** Can this object carry sprite sockets (an enabled sprite sheet)? @param {any} o */
export const socketEditable2d=o=>!!o?.spriteAnimation2d?.grid&&o.spriteAnimation2d.enabled!==false;

/** The object being socket-edited: alone in the selection, still editable. @param {any[]} entities @param {number[]} selected */
export function editedSprite2d(entities,selected){
 const o=(entities||[]).find(e=>e.id===socketEdit.id);
 return selected?.length===1&&selected[0]===o?.id&&socketEditable2d(o)?o:null;
}

/** Clip names of the sheet ('' for a sheet without named clips). @param {any} animation @returns {string[]} */
export function spriteClipNames2d(animation){
 return Array.isArray(animation?.clips)&&animation.clips.length?animation.clips.map((/** @type {any} */c)=>String(c.name)):[String(animation?.activeClip||'')];
}
/** Frames of a clip (the active clip reads the grid being edited). @param {any} animation @param {string} clip */
export function clipFrameCount2d(animation,clip){
 const named=Array.isArray(animation?.clips)?animation.clips.find((/** @type {any} */c)=>c.name===clip):null;
 const grid=clip===String(animation?.activeClip||'')||!named?animation?.grid:named.grid;
 const n=Array.isArray(grid?.sequence)?grid.sequence.length:num(named?.frames??animation?.frames,1);
 return Math.max(1,Math.min(256,Math.floor(n)));
}
/** Cell size the points are measured in (the sheet's, or the object's size for a sheet that had none). @param {any} o */
export function socketCell2d(o){
 const c=o?.spriteAnimation2d?.socketCell;
 return {width:num(c?.width)||num(o?.w,1)||1,height:num(c?.height)||num(o?.h,1)||1};
}
/** Checked socket name. @param {any} name @returns {string} */
export function socketName2d(name){
 const v=String(name??'').trim();
 if(!v||v.length>MAX_NAME||!/^[\p{L}\p{N}_.\- ]+$/u.test(v))throw Error('Nom de socket invalide (1 à 40 lettres, chiffres, espaces, _ . -).');
 return v;
}
/** The frames of a socket for a clip, sized to the clip (missing frames = null). @param {any} o @param {string} name @param {string} clip */
export function socketFrames2d(o,name,clip){
 const a=o.spriteAnimation2d,s=a?.sockets?.[name];if(!s)throw Error('Socket « '+name+' » introuvable.');
 const n=clipFrameCount2d(a,clip),list=Array.isArray(s[clip])?s[clip]:[];
 s[clip]=Array.from({length:n},(_,i)=>list[i]&&Number.isFinite(list[i].x)&&Number.isFinite(list[i].y)?{x:list[i].x,y:list[i].y,angle:num(list[i].angle)}:null);
 return s[clip];
}

/** Creates a socket at the cell centre on every frame of every clip. @param {any} o @param {any} name @returns {string} */
export function addSpriteSocket2d(o,name){
 if(!socketEditable2d(o))throw Error('Il faut une feuille de sprites (Sprite Animation 2D).');
 const a=o.spriteAnimation2d,id=socketName2d(name);a.sockets??={};
 if(a.sockets[id])throw Error('Le socket « '+id+' » existe déjà.');
 if(Object.keys(a.sockets).length>=MAX_SPRITE_SOCKETS_2D)throw Error('16 sockets au plus par feuille.');
 if(!a.socketCell)a.socketCell={width:num(o.w,1)||1,height:num(o.h,1)||1};
 const cell=socketCell2d(o);a.sockets[id]={};
 for(const clip of spriteClipNames2d(a))a.sockets[id][clip]=Array.from({length:clipFrameCount2d(a,clip)},()=>({x:cell.width/2,y:cell.height/2,angle:0}));
 return id;
}
/** Renames a socket; the Socket 2D components that follow it keep following it. @param {any} o @param {string} from @param {any} to @param {any[]} [entities] */
export function renameSpriteSocket2d(o,from,to,entities=[]){
 const a=o?.spriteAnimation2d,id=socketName2d(to);
 if(!a?.sockets?.[from])throw Error('Socket « '+from+' » introuvable.');
 if(id===from)return id;if(a.sockets[id])throw Error('Le socket « '+id+' » existe déjà.');
 // Keep the order of the sheet: rebuild the record with the new key at the same place.
 a.sockets=Object.fromEntries(Object.entries(a.sockets).map(([k,v])=>[k===from?id:k,v]));
 for(const e of entities)if(e?.socket2d&&e.socket2d.targetId===o.id&&e.socket2d.socket===from)e.socket2d.socket=id;
 if(socketEdit.socket===from)socketEdit.socket=id;
 return id;
}
/** Deletes a socket. Followers keep their component (their socket is now absent, they stay where they are). @param {any} o @param {string} name */
export function deleteSpriteSocket2d(o,name){
 const a=o?.spriteAnimation2d;if(!a?.sockets?.[name])throw Error('Socket « '+name+' » introuvable.');
 delete a.sockets[name];if(socketEdit.socket===name)socketEdit.socket=null;
 return true;
}

/** Is the SpriteFrames preview playing this sheet? Points are then shown at the rendered time and cannot be edited. @param {any} o */
export const socketPreviewing2d=o=>!!o?.spriteAnimation2d?.preview;
/** Clip and frame the editor shows: the frame picked in SpriteFrames, or the rendered one during the preview. @param {any} o @param {number} [time] */
export const editedSocketFrame2d=(o,time=0)=>currentSpriteFrame2d(o,time,false);

/** Sets (or hides with null) a socket on one frame. @param {any} o @param {string} name @param {string} clip @param {number} frame @param {{x:number,y:number,angle?:number}|null} point */
export function setSocketFrame2d(o,name,clip,frame,point){
 const list=socketFrames2d(o,name,clip);
 if(!Number.isInteger(frame)||frame<0||frame>=list.length)throw Error('Frame hors de l’animation.');
 if(point===null){list[frame]=null;return null}
 const cell=socketCell2d(o),r=(/** @type {number} */v)=>Math.round(v*100)/100;
 // A point may leave the cell (a weapon held at arm's length) but not by more than one cell.
 const x=Math.max(-cell.width,Math.min(2*cell.width,num(point.x))),y=Math.max(-cell.height,Math.min(2*cell.height,num(point.y)));
 return list[frame]={x:r(x),y:r(y),angle:wrapAngle2d(num(point.angle,list[frame]?.angle??0))};
}
/** Copies one frame's point to every frame of the clip, or only to the next one. @param {any} o @param {string} name @param {string} clip @param {number} frame @param {'all'|'next'} to */
export function copySocketFrame2d(o,name,clip,frame,to='all'){
 const list=socketFrames2d(o,name,clip),p=list[frame]??null;
 const targets=to==='next'?[frame+1].filter(i=>i<list.length):list.map((/** @type {any} */_,/** @type {number} */i)=>i).filter((/** @type {number} */i)=>i!==frame);
 for(const i of targets)list[i]=p?{...p}:null;
 return targets.length;
}

/** Scene point → cell point of the drawn frame (undoes rotation, scale and flips). @param {any} o @param {{x:number,y:number}} world */
export function socketCellFromWorld2d(o,world){
 const l=spriteWorldToLocal2d(o,world),w=num(o.w,1)||1,h=num(o.h,1)||1,cell=socketCell2d(o);
 let lx=l.x,ly=l.y;if(flipX(o))lx=w-lx;if(o.flipY===true)ly=h-ly;
 return {x:lx*cell.width/w,y:ly*cell.height/h};
}
/** Scene direction (degrees) → angle stored in the sheet. @param {any} o @param {number} worldAngle */
export function socketAngleFromWorld2d(o,worldAngle){
 let a=worldAngle-num(o.rotation);if(o.flipY===true)a=-a;if(flipX(o))a=180-a;
 return wrapAngle2d(a);
}

/** Where the Scene view draws a socket now: its point and its rotation handle. @param {any} o @param {string} name @param {number} zoom */
export function socketHandles2d(o,name,zoom=1,time=0){
 const at=editedSocketFrame2d(o,time),p=at&&spriteSocketWorld2d(o,name,time,false);if(!p)return null;
 const k=26/Math.max(.01,zoom),a=p.angle*Math.PI/180;
 return {point:{x:p.x,y:p.y},rotate:{x:p.x+Math.cos(a)*k,y:p.y+Math.sin(a)*k},angle:p.angle};
}
/** Socket handle under a Scene point (the picked socket first, so its rotate handle wins). @param {any} o @param {{x:number,y:number}} point @param {number} zoom @returns {{socket:string,handle:'move'|'rotate'}|null} */
export function hitSocketHandle2d(o,point,zoom=1){
 if(socketPreviewing2d(o))return null;  // the preview is playing: stop it to edit a frame
 const names=Object.keys(o?.spriteAnimation2d?.sockets||{}),r=8/Math.max(.01,zoom);
 const order=socketEdit.socket&&names.includes(socketEdit.socket)?[socketEdit.socket,...names.filter(n=>n!==socketEdit.socket)]:names;
 for(const name of order){const h=socketHandles2d(o,name,zoom);if(!h)continue;
  if(name===socketEdit.socket&&Math.hypot(h.rotate.x-point.x,h.rotate.y-point.y)<=r)return {socket:name,handle:'rotate'};
  if(Math.hypot(h.point.x-point.x,h.point.y-point.y)<=r)return {socket:name,handle:'move'}}
 return null;
}
/** Applies a Scene drag: move the point, or turn it toward the pointer. @param {any} o @param {string} name @param {'move'|'rotate'} handle @param {{x:number,y:number}} world */
export function dragSocket2d(o,name,handle,world){
 const at=editedSocketFrame2d(o);if(!at)throw Error('Aucune frame affichée.');
 const list=socketFrames2d(o,name,at.clip),current=list[at.frame];
 if(handle==='rotate'){const h=socketHandles2d(o,name);if(!h)return null;
  const angle=socketAngleFromWorld2d(o,Math.atan2(world.y-h.point.y,world.x-h.point.x)*180/Math.PI);
  return setSocketFrame2d(o,name,at.clip,at.frame,{x:current?.x??0,y:current?.y??0,angle})}
 const c=socketCellFromWorld2d(o,world);
 return setSocketFrame2d(o,name,at.clip,at.frame,{x:c.x,y:c.y,angle:current?.angle??0});
}

const COLORS=['#ffcf5a','#6fd3ff','#ff7ab6','#9cf08a','#c59bff','#ff9e5e'];
/**
 * Scene view: the points of a selected sprite on the frame drawn, with their direction; the picked socket
 * in edit mode gets its name and a round rotation handle. Scene pixels (the 2D overlay's transform).
 * @param {CanvasRenderingContext2D} ctx @param {any} o @param {number} zoom @param {{editing?:boolean,time?:number}} [opts]
 */
export function drawSpriteSockets2d(ctx,o,zoom=1,{editing=false,time=0}={}){
 const names=Object.keys(o?.spriteAnimation2d?.sockets||{});if(!names.length)return 0;
 const line=1.3/Math.max(.01,zoom),r=4.5/Math.max(.01,zoom);let drawn=0;
 ctx.save();ctx.lineWidth=line;ctx.font=(11/Math.max(.01,zoom))+'px system-ui';
 names.forEach((name,i)=>{const h=socketHandles2d(o,name,zoom,time);if(!h)return;drawn++;
  const picked=editing&&name===socketEdit.socket,color=COLORS[i%COLORS.length];
  ctx.globalAlpha=editing&&!picked?.75:1;ctx.strokeStyle=color;ctx.fillStyle=color;
  ctx.beginPath();ctx.moveTo(h.point.x,h.point.y);ctx.lineTo(h.rotate.x,h.rotate.y);ctx.stroke();
  ctx.beginPath();ctx.moveTo(h.point.x,h.point.y-r);ctx.lineTo(h.point.x+r,h.point.y);ctx.lineTo(h.point.x,h.point.y+r);ctx.lineTo(h.point.x-r,h.point.y);ctx.closePath();ctx.fill();
  ctx.strokeStyle='#11161d';ctx.stroke();
  if(picked){ctx.strokeStyle=color;ctx.beginPath();ctx.arc(h.rotate.x,h.rotate.y,r*1.2,0,Math.PI*2);ctx.stroke();ctx.beginPath();ctx.arc(h.point.x,h.point.y,r*2,0,Math.PI*2);ctx.stroke()}
  if(editing){ctx.fillStyle='#e8f0f8';ctx.fillText(name,h.point.x+r*1.6,h.point.y-r*1.4)}
 });
 ctx.restore();return drawn;
}

/**
 * Keeps the points with their frames when SpriteFrames moves, duplicates or deletes frames of a clip:
 * `order[k]` is the old index of the new frame k. @param {any} o @param {string} clip @param {number[]} order
 */
export function remapSocketFrames2d(o,clip,order){
 for(const s of Object.values(o?.spriteAnimation2d?.sockets||{})){
  if(!s||!Array.isArray(s[clip]))continue;const old=s[clip];
  s[clip]=order.map(i=>old[i]?{...old[i]}:null);
 }
}
