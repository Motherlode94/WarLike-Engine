import {collider2dOf,colliderShape2d} from './collider-shapes-2d.js';
export const colliderEdit={id:null,key:null};
export function editableCollider(o,key){return !!o?.[key]&&['collider2d','boxCollider2d','capsuleCollider2d','circleCollider2d'].includes(key)&&o[key].enabled!==false&&!o[key].usedByComposite&&(key==='collider2d'||collider2dOf(o)?.source===key)}
export function editedCollider(entities,selected){const o=entities.find(o=>o.id===colliderEdit.id);return selected.length===1&&selected[0]===o?.id&&editableCollider(o,colliderEdit.key)?o:null}
export const colliderHandles=s=>[['nw',s.x,s.y],['n',s.cx,s.y],['ne',s.x+s.w,s.y],['w',s.x,s.cy],['e',s.x+s.w,s.cy],['sw',s.x,s.y+s.h],['s',s.cx,s.y+s.h],['se',s.x+s.w,s.y+s.h],['move',s.cx,s.cy]];
export function hitColliderHandle(s,p,zoom){return colliderHandles(s).find(([,x,y])=>Math.hypot(x-p.x,y-p.y)<=9/Math.max(.01,zoom))?.[0]||null}
export function resizeColliderRect(s,handle,dx,dy){let l=s.x,t=s.y,r=s.x+s.w,b=s.y+s.h;if(handle==='move')return {x:l+dx,y:t+dy,w:s.w,h:s.h};if(handle.includes('w'))l=Math.min(r-1,l+dx);if(handle.includes('e'))r=Math.max(l+1,r+dx);if(handle.includes('n'))t=Math.min(b-1,t+dy);if(handle.includes('s'))b=Math.max(t+1,b+dy);return {x:l,y:t,w:r-l,h:b-t}}
export function setColliderRect(o,key,rect){const c=o[key],shape=key==='circleCollider2d'?'circle':key==='capsuleCollider2d'?'capsule':key==='boxCollider2d'?'box':c.shape;let {x,y,w,h}=rect;
 if(shape==='circle'){const d=Math.max(1,Math.min(w,h));x+=(w-d)/2;y+=(h-d)/2;c.radius=d/2;if(key==='circleCollider2d'){x-=(o.w-d)/2;y-=(o.h-d)/2;}else{c.width=d;c.height=d;}}
 else {const edge=key==='boxCollider2d'?Math.max(0,Number(c.edgeRadius)||0):0;x+=edge;y+=edge;w=Math.max(1,w-2*edge);h=Math.max(1,h-2*edge);if(key==='capsuleCollider2d'){if(c.direction==='horizontal')w=Math.max(w,h);else h=Math.max(w,h)}if(key==='collider2d'){c.width=w;c.height=h}else{c.sizeX=w;c.sizeY=h}}
 c.offsetX=x-o.x;c.offsetY=y-o.y;
}
export function drawColliderHandles(ctx,o,zoom){const s=colliderShape2d(o),k=7/Math.max(.01,zoom);ctx.save();ctx.fillStyle='#56ed82';for(const [,x,y] of colliderHandles(s))ctx.fillRect(x-k/2,y-k/2,k,k);ctx.restore()}

export function opaqueBounds(data,width,height){let left=width,top=height,right=-1,bottom=-1;for(let y=0;y<height;y++)for(let x=0;x<width;x++)if(data[(y*width+x)*4+3]>16){left=Math.min(left,x);top=Math.min(top,y);right=Math.max(right,x);bottom=Math.max(bottom,y)}return right<0?null:{x:left/width,y:top/height,w:(right-left+1)/width,h:(bottom-top+1)/height}}
