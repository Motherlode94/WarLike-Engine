// Isometric 2D: placing objects on the diamond grid of isometric tilemaps, collision boxes that
// follow the diamond, A* paths over the cells and 4 / 8 direction helpers for scripts.
// Pure functions (no DOM). Positions are scene units; an object's "foot" is the middle of its
// bottom edge, the point that stands on a cell and that the depth sort uses.
import {isIsometric2d,cellCenter2d,cellAtPoint2d,isWater2d} from './gaia-2d-look.js';
import {isoHasHeights2d,isoPickTop2d,isoStepAllowed2d,isoCell2d,isoTopCorners2d,isoSurfaceHeight2d} from './iso-heights-2d.js';
const n=(v,d=0)=>Number.isFinite(Number(v))?Number(v):d;
const sizeOf=map=>Math.max(8,Math.min(128,Math.round(n(map?.tileSize,32))));

export const isoTilemaps2d=entities=>(entities||[]).filter(o=>o?.tilemap2d&&isIsometric2d(o.tilemap2d)&&o.enabled!==false);
export const sceneIsIsometric2d=entities=>isoTilemaps2d(entities).length>0;
// The isometric tilemap and cell under a point (topmost tilemap first), or null.
export function isoCellAt2d(entities,x,y){
 const list=isoTilemaps2d(entities);
 for(let i=list.length-1;i>=0;i--){
  const t=list[i],map=t.tilemap2d,cell=cellAtPoint2d(map,n(t.x),n(t.y),x,y);
  if(cell.col>=0&&cell.row>=0&&cell.col<map.columns&&cell.row<map.rows)return {tilemap:t,...cell,center:cellCenter2d(map,n(t.x),n(t.y),cell.col,cell.row)};
 }
 return null;
}
export const foot2d=o=>({x:n(o.x)+n(o.w,32)/2,y:n(o.y)+n(o.h,32)});
// Puts an object's foot on the centre of the isometric cell under it. Returns the cell, or null
// (nothing changes) when no isometric tilemap is under the foot.
// With heights (ISO.09) the cell is the top seen under the foot as drawn (ground foot raised by `lift`,
// the object's lift when the drag started): dropping on a raised block puts the object on top of it.
export function placeOnIso2d(o,entities,{lift=0}={}){
 if(!o||o.tilemap2d)return null;
 const others=entities.filter(e=>e!==o),f=foot2d(o);
 const raised=isoTilemaps2d(others).filter(t=>isoHasHeights2d(t.tilemap2d));
 for(let i=raised.length-1;i>=0;i--){
  const t=raised[i],top=isoPickTop2d(t,f.x,f.y-lift);if(!top)continue;
  const center=cellCenter2d(t.tilemap2d,n(t.x),n(t.y),top.col,top.row);
  o.x=Math.round(center.x-n(o.w,32)/2);o.y=Math.round(center.y-n(o.h,32));
  return {tilemap:t,col:top.col,row:top.row,center,height:top.height};
 }
 const hit=isoCellAt2d(others,f.x,f.y);if(!hit)return null;
 o.x=Math.round(hit.center.x-n(o.w,32)/2);o.y=Math.round(hit.center.y-n(o.h,32));
 return hit;
}

// Collision of one solid isometric cell: four horizontal slabs that fill the diamond (the two
// middle slabs 1.5 × size wide, the outer ones 0.5 × size), so bodies slide along its slanted edges.
export function isoCellBoxes2d(map,ox,oy,col,row){
 const s=sizeOf(map),c=cellCenter2d(map,ox,oy,col,row),q=s/4;
 return [[-2,.5],[-1,1.5],[0,1.5],[1,.5]].map(([band,width])=>({x:c.x-width*s/2,y:c.y+band*q,w:width*s,h:q}));
}

// ---- Paths ---------------------------------------------------------------------------------------------
// A cell can be walked on when it has a tile that is neither solid nor water (the tilemap's own
// collision rules), and no solid tile on a collision layer above it.
export function isoWalkable2d(tilemap,col,row,solid){
 const map=tilemap.tilemap2d;if(col<0||row<0||col>=map.columns||row>=map.rows)return false;
 const key=col+','+row,base=map.cells?.[key];if(!base||isWater2d(base)||solid(base))return false;
 for(const layer of map.layers||[])if(layer?.collision!==false&&layer?.cells?.[key]&&solid(layer.cells[key]))return false;
 return true;
}
// A* over the cells (8 neighbours, no corner cutting). Returns the cell centres from start to goal,
// [] when the goal cannot be reached, null when a point is off the map.
export function isoFindPath2d(tilemap,from,to,{diagonal=true,solid=/** @type {(cell:string)=>boolean} */(()=>false),maxNodes=20000}={}){
 const map=tilemap?.tilemap2d;if(!map||!isIsometric2d(map))return null;
 const ox=n(tilemap.x),oy=n(tilemap.y),a=cellAtPoint2d(map,ox,oy,from.x,from.y),b=cellAtPoint2d(map,ox,oy,to.x,to.y);
 const inside=c=>c.col>=0&&c.row>=0&&c.col<map.columns&&c.row<map.rows;if(!inside(a)||!inside(b))return null;
 const ok=(c,r)=>isoWalkable2d(tilemap,c,r,solid);if(!ok(b.col,b.row))return [];
 const key=(c,r)=>r*map.columns+c,open=[[a.col,a.row,0]],g=new Map([[key(a.col,a.row),0]]),came=new Map(),h=(c,r)=>{const dx=Math.abs(c-b.col),dy=Math.abs(r-b.row);return diagonal?Math.max(dx,dy)+(Math.SQRT2-1)*Math.min(dx,dy):dx+dy};
 const steps=diagonal?[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]:[[1,0],[-1,0],[0,1],[0,-1]];let visited=0;
 while(open.length&&visited++<maxNodes){
  let best=0;for(let i=1;i<open.length;i++)if(open[i][2]<open[best][2])best=i;
  const [c,r]=open.splice(best,1)[0];
  if(c===b.col&&r===b.row){const cells=[[c,r]];let k=key(c,r);while(came.has(k)){const p=came.get(k);cells.unshift(p);k=key(p[0],p[1])}return cells.map(([cc,rr])=>cellCenter2d(map,ox,oy,cc,rr))}
  for(const [dc,dr] of steps){
   const nc=c+dc,nr=r+dr;if(!ok(nc,nr))continue;
   if(dc&&dr&&(!ok(c+dc,r)||!ok(c,r+dr)))continue;
   if(!isoStepAllowed2d(map,c,r,dc,dr))continue;// heights: same level, or a stair from its foot or top
   const cost=g.get(key(c,r))+(dc&&dr?Math.SQRT2:1),k=key(nc,nr);
   if(cost<(g.get(k)??Infinity)){g.set(k,cost);came.set(k,[c,r]);open.push([nc,nr,cost+h(nc,nr)])}
  }
 }
 return [];
}

// ---- Directions (ISO.06) ---------------------------------------------------------------------------------
// Eight facings in screen terms, clockwise from north (up the screen). Four-direction movement on an
// isometric grid follows the grid axes: the diagonals of the screen (NE, SE, SW, NW).
export const ISO_DIRECTIONS=Object.freeze(['N','NE','E','SE','S','SW','W','NW']);
const UNIT=Object.freeze({N:[0,-1],NE:[2,-1],E:[1,0],SE:[2,1],S:[0,1],SW:[-2,1],W:[-1,0],NW:[-2,-1]});
// Screen vector (y down) for a facing, normalised; the diagonals have the 2:1 isometric slope.
export function isoDirectionVector2d(name){const v=UNIT[name];if(!v)return {x:0,y:0};const l=Math.hypot(v[0],v[1]);return {x:v[0]/l,y:v[1]/l}}
// From an input (x right, y up, like Input.GetAxis): the facing and the screen velocity direction.
// mode 8: any of the 8 facings; mode 4: only the grid axes NE, SE, SW, NW.
export function isoDirection2d(input,mode=8){
 const x=n(input?.x),y=n(input?.y);if(Math.hypot(x,y)<.1)return null;
 const angle=Math.atan2(x,y);// 0 = up, clockwise
 let name;
 if(mode===4){const sector=Math.floor(((angle+Math.PI*2)%(Math.PI*2))/(Math.PI/2));name=['NE','SE','SW','NW'][sector]}
 else name=ISO_DIRECTIONS[Math.round(((angle+Math.PI*2)%(Math.PI*2))/(Math.PI/4))%8];
 return {name,index:ISO_DIRECTIONS.indexOf(name),vector:isoDirectionVector2d(name)};
}

// Editor: the diamond under each selected object's foot (ISO.04), so placement reads on the grid.
export function drawIsoSelection2d(ctx,entities,selected=[]){
 for(const o of entities){
  if(!selected.includes(o.id)||o.tilemap2d)continue;
  const f=foot2d(o),hit=isoCellAt2d(entities,f.x,f.y);if(!hit)continue;
  const t=hit.tilemap,k=isoTopCorners2d(t.tilemap2d,n(t.x),n(t.y),hit.col,hit.row);
  ctx.save();ctx.strokeStyle='#ffd46b';ctx.lineWidth=2;ctx.fillStyle='rgba(255,212,107,.18)';
  ctx.beginPath();ctx.moveTo(...k.N);ctx.lineTo(...k.E);ctx.lineTo(...k.S);ctx.lineTo(...k.W);ctx.closePath();ctx.fill();ctx.stroke();ctx.restore();
 }
}

// ---- Heights for scripts (ISO.09) -------------------------------------------------------------------------
// Height in levels (fractional on a stair) of the ground under a point, 0 off the isometric maps.
export function isoHeightAt2d(entities,x,y){
 const list=isoTilemaps2d(entities);for(let i=list.length-1;i>=0;i--){const h=isoSurfaceHeight2d(list[i],x,y);if(h!==null)return h}
 return 0;
}
export {isoCell2d};
