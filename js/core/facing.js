// @ts-check
/**
 * ORIENT.01 — one convention for « where an object faces », used by navigation, scripts, Blueprints and constraints.
 *
 * The renderer, the physics, the cameras and the gizmos turn an object by Y(−rotation): with rotation = r, the local
 * +Z axis points to (−sin r, cos r) on the ground. The yaw towards a direction is therefore atan2(−dx, dz). Writing
 * atan2(dx, dz) is the mirror of it: right along Z, sideways at 45°, backwards at 90°.
 *
 *  heading   where the entity goes and looks (logical);
 *  rotation  how its model is drawn (the Transform). They differ by the front offset of the model.
 *
 * The Locomotion component holds that offset (Forward Axis + Rotation Offset) and how the object may move.
 */
const DEG=180/Math.PI,n=(/** @type {any} */v,/** @type {number} */d=0)=>v!==null&&v!==''&&Number.isFinite(Number(v))?Number(v):d;
/** Degrees between the heading and the rotation that puts this axis of the model in front. @type {Readonly<Record<string,number>>} */
export const FORWARD_AXES=Object.freeze({'+z':0,'-z':180,'+x':90,'-x':-90});
export const defaultLocomotion=()=>({enabled:true,forwardAxis:'+z',rotationOffset:0,motion:'character',turnSpeed:0,turnRadius:3,strafe:false,reverse:false,reverseDistance:4});
export const locomotionLabels=Object.freeze({enabled:'Actif',forwardAxis:'Forward Axis · avant du modèle',rotationOffset:'Rotation Offset (°)',motion:'Type de déplacement',turnSpeed:'Vitesse de rotation (°/s) · 0 = celle du Nav Mesh Agent',turnRadius:'Rayon de braquage (m) · roues',strafe:'Pas de côté autorisés',reverse:'Marche arrière autorisée',reverseDistance:'Marche arrière jusqu’à (m)'});
export const locomotionOptions=Object.freeze({forwardAxis:[['+z','+Z (standard)'],['-z','−Z'],['+x','+X'],['-x','−X']],motion:[['character','Personnage'],['animal','Animal'],['wheeled','Véhicule à roues'],['tracked','Véhicule à chenilles']]});
/**
 * arc: moves along its own heading (curves); otherwise it follows the path and waits for its front to line up.
 * full / stop: angle between the front and the path up to which it moves at full speed / from which it does not move.
 * @type {Readonly<Record<string,{arc:boolean,full:number,stop:number}>>}
 */
export const LOCOMOTION_PROFILES=Object.freeze({character:{arc:false,full:10,stop:30},animal:{arc:true,full:30,stop:120},wheeled:{arc:true,full:20,stop:180},tracked:{arc:false,full:8,stop:25}});

const active=(/** @type {any} */o)=>o?.locomotion&&typeof o.locomotion==='object'&&o.locomotion.enabled!==false?o.locomotion:null;
/** @param {number} degrees in ]−180, 180] */
export const wrapDegrees=degrees=>{const d=((degrees%360)+360)%360;return d>180?d-360:d};
/** Heading (degrees) towards a direction on the ground. @param {number} dx @param {number} dz */
export const headingTowards=(dx,dz)=>Math.atan2(0-dx,dz)*DEG;
/** Unit direction of a heading, on the ground. @param {number} heading */
export const headingDirection=heading=>({x:-Math.sin(heading/DEG),z:Math.cos(heading/DEG)});
/** rotation − heading, for this object's model. @param {any} o */
export function frontOffset(o){const c=active(o);return c?(FORWARD_AXES[c.forwardAxis]??0)+n(c.rotationOffset):0}
/** @param {any} o */
export const headingOf=o=>n(o?.rotation)-frontOffset(o);
/** The rotation that faces a heading. @param {any} o @param {number} heading */
export const rotationForHeading=(o,heading)=>heading+frontOffset(o)+0;
/** The object says itself which side is its front (component present): otherwise older rules of a system may apply. @param {any} o */
export const declaresFront=o=>!!active(o);
/** @param {number} from @param {number} to @param {number} step largest change */
export const turnTowards=(from,to,step)=>{const d=wrapDegrees(to-from);return Math.abs(d)<=step?from+d:from+Math.sign(d)*step};
/** How the object moves. Without the component: a character that turns at its agent's Angular Speed. @param {any} o @param {number} angularSpeed */
export function locomotionOf(o,angularSpeed){
 const c=active(o),profile=LOCOMOTION_PROFILES[c?.motion]||LOCOMOTION_PROFILES.character,own=n(c?.turnSpeed);
 return {...profile,wheeled:c?.motion==='wheeled',turnSpeed:Math.max(0,own>0?own:angularSpeed),turnRadius:Math.max(.1,n(c?.turnRadius,3)),strafe:c?.strafe===true,reverse:c?.reverse===true,reverseDistance:Math.max(0,n(c?.reverseDistance,4))};
}
/** Share of the speed allowed for an angle between the front and the way (0…1). @param {number} angle @param {{full:number,stop:number}} profile */
export const alignment=(angle,{full,stop})=>{const a=Math.abs(angle);return a<=full?1:a>=stop?0:(stop-a)/(stop-full)};
/** Rotation that faces a direction. Without the component, the older rule of Look At, paths and pursuits: front = −Z. @param {any} o @param {number} dx @param {number} dz */
export const rotationTowards=(o,dx,dz)=>declaresFront(o)?rotationForHeading(o,headingTowards(dx,dz)):Math.atan2(dx,-dz)*DEG;
/** Ground direction an object moves to when it goes « forward », with the same rule. @param {any} o */
export const forwardOf=o=>declaresFront(o)?headingDirection(headingOf(o)):{x:Math.sin(n(o?.rotation)/DEG),z:-Math.cos(n(o?.rotation)/DEG)};

// ---- Script quaternions. 'render' (default): a script quaternion turns a vector as the object is drawn.
// 'legacy': the mirrored Y of the scripts before December 2026, kept for projects whose scripts compensate for it.
let mirrored=false;
/** @param {any} value gameProject.scriptFacing3d */
export const setScriptFacing=value=>{mirrored=value==='legacy'};
export const scriptFacingMirrored=()=>mirrored;
