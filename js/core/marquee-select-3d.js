// ED.SC.08 — marquee selection without recomputing every bounding box on every mouse move.
// The rectangle tests the projected CENTRE of each object's bounds. Those bounds come from the
// pick index cache (ED.SC.06), which recomputes a record only when a field feeding it changed,
// so a drag over a static scene costs one projection per entity and no bounds computation.
// Result and order are identical to the former `entities.filter(...)` over objectBounds3d.

import {editorHiddenIds} from './active-hierarchy.js';
/**
 * @param {{refresh:(e:any[])=>any,records:any[]}} index  pick index for this entity list
 * @param {any[]} entities
 * @param {{left:number,top:number,right:number,bottom:number}} rect  screen pixels
 * @param {(point:number[])=>({x:number,y:number}|null)} project  world point → screen
 * @param {any[]} [out]
 */
export function marqueeIds3d(index,entities,rect,project,out=[]){
 index.refresh(entities);
 const records=index.records,point=[0,0,0];
 out.length=0;
 // Root objects need only their own flags. Resolve descendants once, on demand.
 let hidden=null;
 for(let i=0;i<records.length;i++){
  const o=records[i].o;
  if(o.enabled===false||o.editorHidden===true)continue;
  if(o.parentId!=null&&(hidden??=editorHiddenIds(entities)).has(o.id))continue;
  const b=records[i].b;point[0]=b.x;point[1]=b.y;point[2]=b.z;
  const s=project(point);
  if(s&&s.x>=rect.left&&s.x<=rect.right&&s.y>=rect.top&&s.y<=rect.bottom)out.push(o.id);
 }
 return out;
}
