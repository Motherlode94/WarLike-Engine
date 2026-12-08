// @ts-check
// Sprite Sockets 2D — the 2D counterpart of the Bone Socket (socket3d).
// A sprite sheet can carry named animated points (a hand, the head, the chest, a muzzle…): one position and
// direction per frame of each clip, in pixels of the sheet's cell. The Socket 2D component (`socket2d`) attaches
// any GameObject (a Light 2D, a weapon, a particle emitter…) to such a point of another object; the renderer moves
// it with the frame that is drawn, in Scene and in Play. A generic tool: the data says where, nothing is gameplay.
import {spriteSheetFrame2d} from './sprite-animation-2d.js';
import {spriteLocalToWorld2d,spritePivotUnit2d} from './sprite-pivot-2d.js';
import {snapshotPose2d,propagatePose2d} from './local-transform-editor.js';

const MAX_SOCKETS=16,MAX_NAME=40;
/** Time of the frame last drawn: scripts read the sockets of the image that is on screen. */
const clock={time:0,playing:false};
export const spriteSocketClock2d=()=>({...clock});
const finite=(/** @type {any} */v)=>typeof v==='number'&&Number.isFinite(v);
/** @typedef {{x:number,y:number,angle:number}} SocketFrame2d */
/** @typedef {{enabled:boolean,targetId:number|null,socket:string,offset:[number,number],rotationOffset:number,followRotation:boolean}} Socket2d */

/**
 * Checked copy of the sockets of a sprite sheet: { name: { clip: [frame|null, …] } }, one entry per frame of the clip.
 * Accepts the sheet format `{ name: { clips: { clip: [ {x, y, angle} | null ] } } }` (x/y in cell pixels from the
 * cell's top-left corner, angle in degrees: 0 = +x, clockwise). Anything invalid is dropped, never guessed.
 * @param {any} raw @param {{name:string,frames:number}[]} clips
 * @returns {Record<string,Record<string,(SocketFrame2d|null)[]>>}
 */
export function normalizeSpriteSockets2d(raw,clips){
 /** @type {Record<string,Record<string,(SocketFrame2d|null)[]>>} */
 const out={};
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return out;
 const frames=new Map((clips||[]).map(c=>[c.name,c.frames]));
 for(const [name,socket] of Object.entries(raw).slice(0,MAX_SOCKETS)){
  if(typeof name!=='string'||!name.trim()||name.length>MAX_NAME)continue;
  const source=socket?.clips&&typeof socket.clips==='object'?socket.clips:socket;
  /** @type {Record<string,(SocketFrame2d|null)[]>} */
  const perClip={};
  for(const [clip,list] of Object.entries(source||{})){
   if(!frames.has(clip)||!Array.isArray(list)||list.length!==frames.get(clip))continue;
   perClip[clip]=list.map(f=>f&&finite(f.x)&&finite(f.y)?{x:f.x,y:f.y,angle:finite(f.angle)?f.angle:0}:null);
  }
  if(Object.keys(perClip).length)out[name.trim()]=perClip;
 }
 return out;
}

/** Socket names of an object's sprite sheet. @param {any} o @returns {string[]} */
export const spriteSocketNames2d=o=>Object.keys(o?.spriteAnimation2d?.sockets||{});

/**
 * Clip and frame the renderer draws for this object now (same rules as drawSpriteSheet2d).
 * @param {any} o @param {number} timeSeconds @param {boolean} playing @returns {{clip:string,frame:number}|null}
 */
export function currentSpriteFrame2d(o,timeSeconds,playing=false){
 const base=o?.spriteAnimation2d;if(!base?.enabled||!base.grid)return null;
 const frameState=playing?o._animatorFrame:null;
 const named=frameState&&Array.isArray(base.clips)?base.clips.find((/** @type {any} */c)=>c.name===o.animation):null;
 const animation=named?{...base,...named,grid:named.grid,preview:false}:base;
 if(named&&Number.isFinite(frameState.time))timeSeconds=frameState.time;
 const sequence=Array.isArray(animation.grid?.sequence)?animation.grid.sequence:[];if(!sequence.length)return null;
 const frame=!playing&&!animation.preview&&Number.isInteger(animation.editorFrame)?Math.max(0,Math.min(sequence.length-1,animation.editorFrame))
  :spriteSheetFrame2d({...animation,frames:sequence.length},timeSeconds,playing).index;
 return {clip:named?named.name:String(base.activeClip||''),frame};
}

const flipX=(/** @type {any} */o)=>!!o?.flipX!==(o?._animatorFrame?.mirror===true);

/**
 * World position and direction of a socket of a sprite object now, or null (no such socket on this frame).
 * @param {any} o @param {string} name @param {number} timeSeconds @param {boolean} playing
 * @returns {{x:number,y:number,angle:number}|null}
 */
export function spriteSocketWorld2d(o,name,timeSeconds,playing=false){
 const sockets=o?.spriteAnimation2d?.sockets?.[name];if(!sockets)return null;
 const at=currentSpriteFrame2d(o,timeSeconds,playing);if(!at)return null;
 const f=sockets[at.clip]?.[at.frame];if(!f)return null;
 const cell=o.spriteAnimation2d.socketCell,cw=Number(cell?.width)||Number(o.w)||1,ch=Number(cell?.height)||Number(o.h)||1;
 let lx=f.x*(Number(o.w)||cw)/cw,ly=f.y*(Number(o.h)||ch)/ch,angle=f.angle;
 if(flipX(o)){lx=(Number(o.w)||0)-lx;angle=180-angle}
 if(o.flipY===true){ly=(Number(o.h)||0)-ly;angle=-angle}
 const p=spriteLocalToWorld2d(o,lx,ly);
 return {x:p.x,y:p.y,angle:angle+(Number(o.rotation)||0)};
}

/** Validated Socket 2D component (defaults are neutral). @param {any} c @returns {Socket2d} */
export function socket2dSettings(c){
 const off=Array.isArray(c?.offset)?c.offset:[0,0];
 return {enabled:c?.enabled!==false,targetId:Number.isSafeInteger(c?.targetId)?c.targetId:null,socket:typeof c?.socket==='string'?c.socket.slice(0,MAX_NAME):'',
  offset:[finite(off[0])?off[0]:0,finite(off[1])?off[1]:0],rotationOffset:finite(c?.rotationOffset)?c.rotationOffset:0,followRotation:c?.followRotation!==false};
}

/** May `sourceId` follow `targetId` without a loop? @param {any[]} entities @param {number} sourceId @param {number|null} targetId */
export function validSocket2dTarget(entities,sourceId,targetId){
 if(targetId===null)return true;
 const byId=new Map((entities||[]).map(e=>[e.id,e]));let current=targetId;const seen=new Set([sourceId]);
 for(let i=0;i<64&&current!==null&&current!==undefined;i++){if(seen.has(current))return false;seen.add(current);current=byId.get(current)?.socket2d?.enabled!==false?byId.get(current)?.socket2d?.targetId??null:null}
 return true;
}

/**
 * Moves every object that has an enabled Socket 2D onto its target's socket for the frame drawn now: its pivot
 * goes to the socket point (+ offset, turned with the socket when followRotation), and its rotation becomes the
 * socket direction + rotationOffset (a Light 2D points along its object's up: use rotationOffset 90).
 * Targets are resolved before the objects that follow them. Returns the number of objects moved.
 * @param {any[]} entities @param {number} timeSeconds @param {boolean} playing
 */
export function applySpriteSockets2d(entities,timeSeconds,playing=false){
 clock.time=timeSeconds;clock.playing=playing;
 const followers=(entities||[]).filter(o=>o?.socket2d&&o.socket2d.enabled!==false&&o.socket2d.targetId!==null&&o.socket2d.targetId!==undefined);
 if(!followers.length)return 0;
 const byId=new Map(entities.map(e=>[e.id,e]));
 const depth=(/** @type {any} */o)=>{let n=0,t=o.socket2d?.targetId;const seen=new Set([o.id]);while(byId.get(t)?.socket2d?.targetId!==undefined&&!seen.has(t)&&n<64){seen.add(t);n++;t=byId.get(t).socket2d.targetId}return n};
 let moved=0;
 for(const o of followers.sort((a,b)=>depth(a)-depth(b))){
  const s=socket2dSettings(o.socket2d),target=byId.get(s.targetId);
  if(!target||target===o||!s.socket||!validSocket2dTarget(entities,o.id,s.targetId))continue;
  const pose=spriteSocketWorld2d(target,s.socket,timeSeconds,playing);if(!pose)continue;
  const a=s.followRotation?pose.angle*Math.PI/180:0,ox=s.offset[0]*Math.cos(a)-s.offset[1]*Math.sin(a),oy=s.offset[0]*Math.sin(a)+s.offset[1]*Math.cos(a);
  const pu=spritePivotUnit2d(o),w=Number(o.w)||0,h=Number(o.h)||0,before=snapshotPose2d(o);
  o.x=pose.x+ox-w*pu.x;o.y=pose.y+oy-h*pu.y;
  if(s.followRotation)o.rotation=pose.angle+s.rotationOffset;
  // Children keep their place relative to the attached object (2D hierarchy rectangles are world space).
  propagatePose2d(entities,o,before);
  moved++;
 }
 return moved;
}
