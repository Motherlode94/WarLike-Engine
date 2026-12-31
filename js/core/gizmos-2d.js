import {spritePivot2d,spriteBounds2d} from './sprite-pivot-2d.js';
import {toolsState} from './view-options.js';
// WarLike Studio editor gizmos, drawn in world space. Coordinates independent of zoom.
// `entities` come in selection order: the last one is the active object (Unity's Selection.activeObject).
// Pivot: the active object's sprite pivot. Center: the centre of the box around the drawn selection.
export const gizmoCenter=(entities,mode=toolsState.handlePosition)=>{
 // The interface is moved by the Rect Tool: its scene position means nothing.
 entities=entities.filter(o=>!(o.uiCanvas?o.uiCanvas.renderMode!=='world':o.uiRect));
 if(!entities.length)return null;
 if(mode==='center'){const b=entities.map(spriteBounds2d),x=Math.min(...b.map(r=>r.x)),y=Math.min(...b.map(r=>r.y));return {x:(x+Math.max(...b.map(r=>r.x+r.w)))/2,y:(y+Math.max(...b.map(r=>r.y+r.h)))/2}}
 return spritePivot2d(entities[entities.length-1]);
};
export function hitGizmo2d(point,entities,tool,zoom=1){
 const center=gizmoCenter(entities);if(!center||tool==='hand')return null;
 const s=1/Math.max(.1,zoom),dx=(point.x-center.x)/s,dy=(point.y-center.y)/s;
 // Unity Transform tool (Y): move arrows, uniform scale handle and an outer
 // rotation ring, each keeping its own hit zone.
 if(tool==='transform'){
  if(Math.abs(dx)<12&&Math.abs(dy)<12)return 'free';
  if(dx>14&&dx<83&&Math.abs(dy)<11)return 'x';
  if(dy< -14&&dy> -83&&Math.abs(dx)<11)return 'y';
  if(Math.abs(dx-40)<9&&Math.abs(dy-40)<9)return 'uniform';
  if(Math.abs(Math.hypot(dx,dy)-104)<9)return 'rotate';
  return null;
 }
 if(tool==='move'){
  if(Math.abs(dx)<12&&Math.abs(dy)<12)return 'free';
  if(dx>14&&dx<83&&Math.abs(dy)<11)return 'x';
  if(dy< -14&&dy> -83&&Math.abs(dx)<11)return 'y';
 }else if(tool==='rotate'){
  if(Math.abs(Math.hypot(dx,dy)-56)<11)return 'rotate';
 }else if(tool==='scale'||tool==='rect'){
  if(Math.abs(dx-58)<13&&Math.abs(dy-58)<13)return 'uniform';
 }
 return null;
}
export function drawGizmo2d(ctx,entities,tool,zoom=1){
 const p=gizmoCenter(entities);if(!p||tool==='hand')return;
 const s=1/Math.max(.1,zoom);
 ctx.save();ctx.translate(p.x,p.y);ctx.scale(s,s);
 ctx.lineWidth=3;ctx.lineCap='round';ctx.lineJoin='round';
 if(tool==='move'||tool==='transform'){
  if(tool==='transform'){
   ctx.strokeStyle='#76aaff';ctx.lineWidth=2.5;ctx.beginPath();ctx.arc(0,0,104,0,Math.PI*2);ctx.stroke();ctx.lineWidth=3;
   ctx.fillStyle='#f1cf65';ctx.fillRect(33,33,14,14);
  }
  ctx.strokeStyle='#ef6565';ctx.fillStyle='#ef6565';
  ctx.beginPath();ctx.moveTo(3,0);ctx.lineTo(72,0);ctx.stroke();
  ctx.beginPath();ctx.moveTo(80,0);ctx.lineTo(64,-7);ctx.lineTo(64,7);ctx.closePath();ctx.fill();
  ctx.strokeStyle='#69d978';ctx.fillStyle='#69d978';
  ctx.beginPath();ctx.moveTo(0,-3);ctx.lineTo(0,-72);ctx.stroke();
  ctx.beginPath();ctx.moveTo(0,-80);ctx.lineTo(-7,-64);ctx.lineTo(7,-64);ctx.closePath();ctx.fill();
  ctx.fillStyle='#f5dc77';ctx.fillRect(-6,-6,12,12);
 }else if(tool==='rotate'){
  ctx.strokeStyle='#76aaff';ctx.lineWidth=3;ctx.beginPath();ctx.arc(0,0,56,-Math.PI*.8,Math.PI*.7);ctx.stroke();
  ctx.fillStyle='#76aaff';ctx.beginPath();ctx.arc(56,0,5,0,Math.PI*2);ctx.fill();
 }else if(tool==='scale'||tool==='rect'){
  ctx.strokeStyle='#f1cf65';ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(58,58);ctx.stroke();
  ctx.fillStyle='#f1cf65';ctx.fillRect(51,51,14,14);
  ctx.fillStyle='#fff';ctx.fillRect(-5,-5,10,10);
 }
 ctx.restore();
}
