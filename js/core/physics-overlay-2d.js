// @ts-check
/** @typedef {import('../../types/scene-object').SceneObject} SceneObject */
import {colliderShape2d,collider2dOf} from './collider-shapes-2d.js';
import {compositeParts2d,unitySegments2d} from './unity-physics-2d.js';
import {jointAnchor2d} from './physics-tools-2d.js';
/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {SceneObject} object
 * @param {SceneObject[]} entities
 * @param {number} [zoom]
 */
export function drawPhysicsOverlay2d(ctx,object,entities,zoom=1){
 const s=colliderShape2d(object),scale=Math.max(.01,zoom),own=collider2dOf(object);
 ctx.save();ctx.lineWidth=1/scale;ctx.setLineDash([5/scale,3/scale]);
 // Composite Collider 2D (merged rectangles or outlines) and Custom Collider 2D shapes of this object.
 const parts=object.compositeCollider2d?compositeParts2d([object,...(entities||[]).filter(e=>e!==object)]).filter(p=>p.id===object.id):[];
 for(const part of parts){ctx.strokeStyle=part.collider2d.isTrigger?'#ffc66c':'#56ed82';ctx.strokeRect(part.x,part.y,part.w,part.h)}
 for(const [triggers,color] of /** @type {Array<[boolean,string]>} */([[false,'#56ed82'],[true,'#ffc66c']])){
  const segments=unitySegments2d(entities&&entities.includes(object)?entities:[object,...(entities||[])],null,{triggers}).filter(seg=>seg.owner===object);
  if(!segments.length)continue;ctx.strokeStyle=color;ctx.beginPath();for(const seg of segments){ctx.moveTo(seg.a[0],seg.a[1]);ctx.lineTo(seg.b[0],seg.b[1])}ctx.stroke();
 }
 if(!own&&(parts.length||object.customCollider2d||object.compositeCollider2d)){ctx.restore();return}
 ctx.strokeStyle=own?.isTrigger?'#ffc66c':'#56ed82';
 ctx.beginPath();
 if(s.r){
  ctx.moveTo(s.x+s.r,s.y);ctx.lineTo(s.x+s.w-s.r,s.y);ctx.arcTo(s.x+s.w,s.y,s.x+s.w,s.y+s.r,s.r);
  ctx.lineTo(s.x+s.w,s.y+s.h-s.r);ctx.arcTo(s.x+s.w,s.y+s.h,s.x+s.w-s.r,s.y+s.h,s.r);
  ctx.lineTo(s.x+s.r,s.y+s.h);ctx.arcTo(s.x,s.y+s.h,s.x,s.y+s.h-s.r,s.r);
  ctx.lineTo(s.x,s.y+s.r);ctx.arcTo(s.x,s.y,s.x+s.r,s.y,s.r);ctx.closePath();
 }else ctx.rect(s.x,s.y,s.w,s.h);
 ctx.stroke();ctx.setLineDash([]);
 const rb=object.rigidbody2d;
 if(rb?.enabled){
  const vx=Number.isFinite(rb.vx)?rb.vx:0,vy=Number.isFinite(rb.vy)?rb.vy:0;
  ctx.strokeStyle='#85caff';ctx.beginPath();ctx.moveTo(s.cx,s.cy);ctx.lineTo(s.cx+vx*.15,s.cy+vy*.15);ctx.stroke();
 }
 const anchor=jointAnchor2d(object,entities);
 if(anchor){ctx.strokeStyle='#d4a0ff';ctx.beginPath();ctx.moveTo(s.cx+(Number(object.joint2d.offsetX)||0),s.cy+(Number(object.joint2d.offsetY)||0));ctx.lineTo(anchor.x,anchor.y);ctx.stroke();ctx.beginPath();ctx.arc(anchor.x,anchor.y,4/scale,0,Math.PI*2);ctx.stroke()}
 ctx.restore();
}
