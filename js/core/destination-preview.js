// @ts-check
// FP.04 — Destination Ghost Preview: the parts of the Future Position & Ghost Preview System, linked.
// preview() computes where each member of a group would go (FP.01 planGroupDestination), shows a ghost of each at
// its place, facing the formation (FP.02), green where it can go and red where it cannot, with markers on the
// ground (FP.03): a ring under each ghost, a dashed line from each member to its ghost, an arrow for the facing.
// confirm() gives exactly that plan as orders (applyGroupPlan: same destinations, arrival facing) and removes the
// preview; cancel() removes it without any order.
//
// It is a tool (WL-ENGINE-001): the game decides which inputs start, orient, confirm or cancel a preview, which
// objects are in the group and what a move means. Scripts reach it through Navigation.PreviewGroupDestination,
// ConfirmGroupDestination and CancelGroupDestination.

import {rotationForHeading} from './facing.js';
import {planGroupDestination,applyGroupPlan} from './nav-mesh-agent.js';
import {showGhosts,clearGhosts} from './ghost-preview.js';
import {showMarkers,clearMarkers} from './ground-markers.js';

/** @typedef {{shape?:string,spacing?:number,forward?:{x:number,y:number}|null,pose?:'rest'|'current'|'clip'|'bind',clip?:string,time?:number,opacity?:number,markers?:boolean,face?:boolean}} PreviewOptions */
/** @type {Map<string,{plan:ReturnType<typeof planGroupDestination>,members:any[],mode:string,face:boolean}>} */
const previews=new Map();
export const PREVIEW_COLORS=Object.freeze({valid:'#46e07a',invalid:'#ff4040'});

/**
 * Show (or update, e.g. while the player drags the facing) the preview of a group order. Nothing is ordered.
 * @param {string} key @param {any[]} entities @param {any[]} members @param {{x:number,y:number}} center @param {string} mode
 * @param {PreviewOptions} [options]
 */
export function previewGroupDestination(key,entities,members,center,mode,options={}){
 const id=String(key||'');if(!id)return null;
 const plan=planGroupDestination(entities,members,center,mode,{shape:options.shape,spacing:options.spacing,forward:options.forward||undefined});
 if(!plan.members.length){cancelGroupDestination(id);return plan}
 const byId=new Map(members.map(o=>[o.id,o])),three=mode==='3d';
 const standing=(/** @type {any} */m)=>m.elevation!=null?m.elevation:(Number(byId.get(m.id)?.elevation3d)||0);
 showGhosts(id,plan.members.filter(m=>m.slot).map(m=>{
  const slot=/** @type {{x:number,y:number}} */(m.slot),source=byId.get(m.id),spec=/** @type {any} */({source,x:slot.x,y:slot.y,state:m.accepted?'valid':'invalid',pose:options.pose||'rest',clip:options.clip,time:options.time});
  // On the relief of the destination (ground, water, ice — FP.01 elevation); on flat scenes, navigation keeps the
  // unit's height, so that is where it will stand.
  if(three){spec.rotation=rotationForHeading(source,plan.facing);spec.elevation3d=standing(m)}
  if(Number.isFinite(options.opacity))spec.opacity=options.opacity;
  return spec;
 }));
 if(options.markers!==false){
  const radius=Math.max(12,plan.spacing*.3),list=/** @type {any[]} */([]);
  for(const m of plan.members){
   const slot=m.slot;if(!slot)continue;const color=m.accepted?PREVIEW_COLORS.valid:PREVIEW_COLORS.invalid,at={x:slot.x,y:slot.y,h:three?standing(m)*64:0};
   list.push({type:'ring',at,radius,color,dashed:true});
   list.push({type:'line',from:m.id,to:at,color,alpha:.6,dashed:true});
  }
  const front=plan.members.reduce((p,m)=>m.slot?{x:p.x+m.slot.x,y:p.y+m.slot.y,k:p.k+1}:p,{x:0,y:0,k:0});
  if(front.k){const c={x:front.x/front.k,y:front.y/front.k},ahead=plan.spacing*.9+radius;const heights=plan.members.filter(m=>m.slot).map(standing),h=heights.reduce((a,b)=>a+b,0)/Math.max(1,heights.length);
  list.push({type:'arrow',at:{x:c.x+plan.forward.x*ahead,y:c.y+plan.forward.y*ahead,h:three?h*64:0},forward:plan.forward,length:Math.max(48,plan.spacing),color:PREVIEW_COLORS.valid})}
  showMarkers(id,list);
 }else clearMarkers(id);
 previews.set(id,{plan,members:[...members],mode,face:options.face!==false});
 return plan;
}
/** The plan last shown under this key (null if none). @param {string} key */
export function destinationPreview(key){return previews.get(String(key||''))?.plan||null}
/**
 * Give the shown plan as orders, exactly, and remove the preview. Returns each member's result.
 * @param {string} key @param {any[]} entities
 */
export function confirmGroupDestination(key,entities){
 const id=String(key||''),p=previews.get(id);if(!p)return [];
 const results=applyGroupPlan(entities,p.members,p.plan,p.mode,{face:p.face});
 cancelGroupDestination(id);return results;
}
/** Remove the preview, no order. @param {string} key */
export function cancelGroupDestination(key){const id=String(key||'');previews.delete(id);clearGhosts(id);clearMarkers(id)}
export function clearDestinationPreviews(){for(const id of [...previews.keys()])cancelGroupDestination(id)}
