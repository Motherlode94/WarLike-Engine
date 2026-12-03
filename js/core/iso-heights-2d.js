// Heights of an isometric tilemap (ISO.09): levels, stairs and the steps between cells.
// Data, all optional and kept on the tilemap (older maps have none: every cell is at level 0):
//   tilemap2d.heights     {"col,row": level}  whole levels 1..MAX_ISO_LEVEL (absent = 0)
//   tilemap2d.stairs      {"col,row": "NE"|"SE"|"SW"|"NW"}  a ramp from its level up one level, rising
//                         towards that grid direction
//   tilemap2d.levelHeight scene units one level rises on screen (default: half a tile, a half block)
// Objects keep their position on the ground plane ("Z as Y", like Unity's isometric Z-as-Y tilemaps):
// the renderer lifts them by the height of the surface under their foot. Shared by the tile drawing
// (gaia-2d-look.js), the paths and the physics; imports nothing that imports them.
import {hasTag} from './object-tags.js';
const n=(v,d=0)=>Number.isFinite(Number(v))?Number(v):d;
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
export const MAX_ISO_LEVEL=8;
export const ISO_STAIR_DIRECTIONS=Object.freeze(['NE','SE','SW','NW']);
// Grid steps of the four stair directions: SE = column + 1, SW = row + 1 (see cellCenter2d).
export const ISO_GRID_STEP=Object.freeze({NE:[0,-1],SE:[1,0],SW:[0,1],NW:[-1,0]});
const OPPOSITE=Object.freeze({NE:'SW',SW:'NE',SE:'NW',NW:'SE'});
const sizeOf=map=>Math.max(8,Math.min(128,Math.round(n(map?.tileSize,32))));
const isIso=map=>map?.layout==='isometric';
// Cached per map (revision and data objects): asked for every cell step and every edge, and listing the
// keys of a large heights object each time would make those loops quadratic.
const presence=new WeakMap();
const hasKey=o=>{if(!o||typeof o!=='object')return false;for(const _ in o)return true;return false};
export function isoHasHeights2d(map){
 if(!isIso(map))return false;
 const p=presence.get(map),rev=n(map.revision);
 if(p&&p.rev===rev&&p.h===map.heights&&p.s===map.stairs)return p.value;
 const value=hasKey(map.heights)||hasKey(map.stairs);presence.set(map,{rev,h:map.heights,s:map.stairs,value});return value;
}
export const isoLevelHeight2d=map=>clamp(n(map?.levelHeight,sizeOf(map)/2),1,sizeOf(map)*4);
const dirOf=(dc,dr)=>dc===1&&!dr?'SE':dc===-1&&!dr?'NW':!dc&&dr===1?'SW':!dc&&dr===-1?'NE':null;

// Level of a cell and its stair direction (null when flat).
export function isoCell2d(map,col,row){
 const key=col+','+row,h=Math.round(clamp(n(map?.heights?.[key]),0,MAX_ISO_LEVEL)),s=map?.stairs?.[key];
 return {height:h,stair:ISO_STAIR_DIRECTIONS.includes(s)?s:null};
}
// Height of a cell's edge on the side `dir`; null for the sides of a stair (not walkable across).
export function isoEdgeHeight2d(map,col,row,dir){
 const c=isoCell2d(map,col,row);if(!c.stair)return c.height;
 return dir===c.stair?Math.min(MAX_ISO_LEVEL,c.height+1):dir===OPPOSITE[c.stair]?c.height:null;
}
// Can a walker go from a cell to its neighbour (dc, dr)? Grid steps need equal edge heights (a stair is
// entered from its foot or its top); diagonal steps only between flat cells of one level, the two
// cells beside them included (no corner cutting over a height).
export function isoStepAllowed2d(map,col,row,dc,dr){
 if(!isoHasHeights2d(map))return true;
 const dir=dirOf(dc,dr);
 if(dir){const a=isoEdgeHeight2d(map,col,row,dir),b=isoEdgeHeight2d(map,col+dc,row+dr,OPPOSITE[dir]);return a!==null&&b!==null&&a===b}
 const cells=[[col,row],[col+dc,row+dr],[col+dc,row],[col,row+dr]].map(([c,r])=>isoCell2d(map,c,r));
 return cells.every(c=>!c.stair&&c.height===cells[0].height);
}
// Continuous grid coordinates of a ground point: u along the columns, v along the rows.
function gridCoords(map,ox,oy,x,y){
 const s=sizeOf(map),a=(x-ox-(n(map.rows))*s)/s,b=(y-oy)/(s/2);return {u:(a+b)/2,v:(b-a)/2};
}
// Height (in levels, fractional on a stair) of the surface at a ground point of the map; null off the map.
export function isoSurfaceHeight2d(tilemap,x,y){
 const map=tilemap?.tilemap2d;if(!isIso(map))return null;
 const {u,v}=gridCoords(map,n(tilemap.x),n(tilemap.y),x,y),col=Math.floor(u),row=Math.floor(v);
 if(col<0||row<0||col>=n(map.columns)||row>=n(map.rows))return null;
 const c=isoCell2d(map,col,row);if(!c.stair)return c.height;
 const fu=u-col,fv=v-row,t={SE:fu,NW:1-fu,SW:fv,NE:1-fv}[c.stair];
 return c.height+clamp(t,0,1);
}
// The four corners of a cell's top on screen (N, E, S, W), lifted by its level and, for a stair, by
// one more level on its rising edge.
export function isoTopCorners2d(map,ox,oy,col,row){
 const s=sizeOf(map),lh=isoLevelHeight2d(map),c=isoCell2d(map,col,row);
 const tx=ox+n(map.rows)*s+(col-row)*s,ty=oy+(col+row)*s/2;
 const up={N:0,E:0,S:0,W:0};
 if(c.stair){const edge={NE:['N','E'],SE:['E','S'],SW:['S','W'],NW:['W','N']}[c.stair];for(const k of edge)up[k]=1}
 const lift=k=>(c.height+up[k])*lh;
 return {N:[tx,ty-lift('N')],E:[tx+s,ty+s/2-lift('E')],S:[tx,ty+s-lift('S')],W:[tx-s,ty+s/2-lift('W')],tx,ty,size:s,levelHeight:lh,cell:c};
}

// Surface picking for the editor: the cell whose drawn top is under a screen point, the highest first
// (what the user sees). Returns {col,row,height} or null.
export function isoPickTop2d(tilemap,x,y){
 const map=tilemap?.tilemap2d;if(!isIso(map))return null;const lh=isoLevelHeight2d(map),ox=n(tilemap.x),oy=n(tilemap.y),s=sizeOf(map);
 const C=n(map.columns),R=n(map.rows),inside=(c,r)=>c>=0&&r>=0&&c<C&&r<R;
 // Raised tops (columns, stairs) are drawn after the flat ground, in depth order (column + row): the
 // visible one is the deepest raised hit; the ground cell only when no raised top covers the point.
 let best=null,ground=null;const stairs=new Set();
 const take=(col,row,height,raised)=>{const found={col,row,height};if(!raised){ground??=found;return}
  if(!best||col+row>best.col+best.row||col+row===best.col+best.row&&height>best.height)best=found};
 for(let level=0;level<=MAX_ISO_LEVEL+1;level++){
  const {u,v}=gridCoords(map,ox,oy,x,y+level*lh),col=Math.floor(u),row=Math.floor(v);
  if(inside(col,row)){const c=isoCell2d(map,col,row);if(!c.stair&&c.height===level)take(col,row,level,level>0)}
  // A ramp's top is between two levels: its cell may not be under any whole level, look around.
  for(let dr=-1;dr<=1;dr++)for(let dc=-1;dc<=1;dc++){const cc=col+dc,rr=row+dr;if(inside(cc,rr)&&map.stairs?.[cc+','+rr])stairs.add(cc+','+rr)}
 }
 for(const key of stairs){
  const [col,row]=key.split(',').map(Number),c=isoCell2d(map,col,row);if(!c.stair)continue;
  // Exact: the rise t is linear in the ground point, whose y is the screen y + (H + t) · lh.
  const k={SE:1,SW:1,NW:-1,NE:-1}[c.stair]/s,g0=gridCoords(map,ox,oy,x,y+c.height*lh);
  const t0={SE:g0.u-col,NW:1-(g0.u-col),SW:g0.v-row,NE:1-(g0.v-row)}[c.stair],t=t0/(1-k*lh);
  if(t<0||t>1)continue;
  const g=gridCoords(map,ox,oy,x,y+(c.height+t)*lh);
  if(Math.floor(g.u)===col&&Math.floor(g.v)===row)take(col,row,c.height,true);
 }
 return best||ground;
}

// Height editing (tile editor brushes). tool: 'raise' | 'lower' | 'stairs'. Returns true when it changed.
export function editIsoHeight2d(entity,col,row,tool,dir='NE'){
 const map=entity?.tilemap2d;if(!isIso(map)||col<0||row<0||col>=n(map.columns)||row>=n(map.rows))return false;
 const key=col+','+row,c=isoCell2d(map,col,row);
 if(tool==='raise'||tool==='lower'){
  const next=clamp(c.height+(tool==='raise'?1:-1),0,MAX_ISO_LEVEL);if(next===c.height)return false;
  map.heights=map.heights&&typeof map.heights==='object'?map.heights:{};
  if(next)map.heights[key]=next;else delete map.heights[key];
 }else if(tool==='stairs'){
  if(!ISO_STAIR_DIRECTIONS.includes(dir))return false;
  map.stairs=map.stairs&&typeof map.stairs==='object'?map.stairs:{};
  if(map.stairs[key]===dir)delete map.stairs[key];else map.stairs[key]=dir;
 }else return false;
 map.revision=n(map.revision)+1;
 return true;
}

// ---- Objects on the heights -----------------------------------------------------------------------------
// Not enumerable: never saved, exported or copied.
const runtime=(o,key,value)=>{if(Object.getOwnPropertyDescriptor(o,key)?.enumerable)delete o[key];Object.defineProperty(o,key,{value,writable:true,configurable:true,enumerable:false})};
const foot=o=>({x:n(o.x)+n(o.w,32)/2,y:n(o.y)+n(o.h,32)});
function mapsWithHeights(entities){return (entities||[]).filter(o=>o?.tilemap2d&&o.enabled!==false&&isoHasHeights2d(o.tilemap2d))}
// The surface under an object's foot: {tilemap, height} on the topmost isometric map with heights there.
export function isoGroundOf2d(o,entities,maps=mapsWithHeights(entities)){
 const f=foot(o);for(let i=maps.length-1;i>=0;i--){const h=isoSurfaceHeight2d(maps[i],f.x,f.y);if(h!==null)return {tilemap:maps[i],height:h}}
 return null;
}
// Once per frame before drawing: each object's lift (scene units, drawn higher by that) and its depth
// bonus (an object on a raised cell is drawn after the block it stands on). Objects off the heights get 0.
export function prepareIsoHeights2d(entities){
 const maps=mapsWithHeights(entities);
 for(const o of entities||[]){
  if(!o||o.tilemap2d)continue;
  const g=maps.length?isoGroundOf2d(o,entities,maps):null;
  if(!g||!g.height){if(o._isoLift2d)runtime(o,'_isoLift2d',0);if(o._isoDepth2d)runtime(o,'_isoDepth2d',0);continue}
  const map=g.tilemap.tilemap2d;runtime(o,'_isoLift2d',g.height*isoLevelHeight2d(map));runtime(o,'_isoDepth2d',sizeOf(map)/2+.01);
 }
 return maps.length>0;
}

// Physics: walls along the edges a walker cannot cross (a cliff between two levels, the sides of a stair),
// on the ground plane, as small boxes in steps along the slanted edge (the same rule as the paths, so the
// built-in collisions and Rapier 2D both use them, whatever the body).
const edgeCache=new WeakMap();
export function isoHeightEdgeBoxes2d(map,ox,oy){
 if(!isoHasHeights2d(map))return [];
 // Rebuilt only when the map changes (revision, data objects, place): moveBody2d asks on every move.
 const key=[n(map.revision),ox,oy,n(map.columns),n(map.rows),sizeOf(map)].join('|'),hit=edgeCache.get(map);
 if(hit&&hit.key===key&&hit.heights===map.heights&&hit.stairs===map.stairs)return hit.boxes;
 const boxes=buildEdgeBoxes(map,ox,oy);edgeCache.set(map,{key,heights:map.heights,stairs:map.stairs,boxes});return boxes;
}
function buildEdgeBoxes(map,ox,oy){
 const s=sizeOf(map),C=n(map.columns),R=n(map.rows),pieces=8,out=[];
 const wall=(a,b)=>{for(let i=0;i<pieces;i++){const x0=a[0]+(b[0]-a[0])*i/pieces,y0=a[1]+(b[1]-a[1])*i/pieces,x1=a[0]+(b[0]-a[0])*(i+1)/pieces,y1=a[1]+(b[1]-a[1])*(i+1)/pieces;
  out.push({x:Math.min(x0,x1)-1,y:Math.min(y0,y1)-1,w:Math.abs(x1-x0)+2,h:Math.abs(y1-y0)+2})}};
 for(let r=0;r<R;r++)for(let c=0;c<C;c++){
  const tx=ox+R*s+(c-r)*s,ty=oy+(c+r)*s/2,E=[tx+s,ty+s/2],S=[tx,ty+s],W=[tx-s,ty+s/2];
  if(c+1<C&&!isoStepAllowed2d(map,c,r,1,0))wall(E,S);// shared with the SE neighbour
  if(r+1<R&&!isoStepAllowed2d(map,c,r,0,1))wall(S,W);// shared with the SW neighbour
 }
 return out;
}

// ---- Occlusion (ISO.10) -------------------------------------------------------------------------------------
// Objects that see-through blocks reveal: tagged « Player », of type player, the active Camera 2D's target
// and, in the editor, the selected objects. Each with its drawn box and its depth key.
export function isoRevealers2d(entities,{selected=[]}={}){
 const list=entities||[],cam=list.filter(o=>o?.camera2d&&o.camera2d.enabled!==false&&o.enabled!==false).sort((a,b)=>n(b.camera2d.priority)-n(a.camera2d.priority))[0];
 const target=cam?.camera2d?.mode==='follow'?n(cam.camera2d.targetId):0;
 return list.filter(o=>o&&!o.tilemap2d&&!o.camera2d&&o.visible!==false&&o.enabled!==false&&(hasTag(o,'Player')||o.type==='player'||target>0&&o.id===target||selected.includes(o.id)))
  .map(o=>{const lift=n(o._isoLift2d);return {left:n(o.x),right:n(o.x)+n(o.w,32),top:n(o.y)-lift,bottom:n(o.y)+n(o.h,32)-lift,depth:n(o.y)+n(o.h,32)+n(o._isoDepth2d)}});
}
// Is a block drawn in front of (after) a revealed object and over it on screen?
export function isoOccludes2d(prop,revealers){
 const b=prop?.box;if(!b)return false;
 return revealers.some(r=>prop.y>r.depth&&b.left<r.right&&b.right>r.left&&b.top<r.bottom&&b.bottom>r.top);
}
