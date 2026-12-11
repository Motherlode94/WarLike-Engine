// @ts-check
/**
 * Unity: a child follows its parent at once (movement, rotation, scale), whatever moves the parent — a script, the
 * physics, an animation, the Inspector. Entities keep world poses; in 3D the canonical parent/child matrices
 * (scene-graph-v2.js) turn them back into a coherent hierarchy. This used to happen only when the 3D renderer drew a
 * frame: a script reading a child right after moving its parent got the old pose, and nothing followed without a
 * render (hidden tab, headless export, tests). The Play loop and the script API now call it themselves.
 * 2D and 2.5D: the script API and the 2D physics move children with their parent at once (local-transform-editor.js);
 * anything else that moves a parent (JavaScript, animation, root motion, a component) is caught once per frame by
 * comparing with the poses kept at the end of the previous frame.
 */
import {updateEditorEntityHierarchy3d} from './scene-graph-v2.js';
import {captureHierarchyPhysics2d,propagateHierarchyPhysics2d} from './local-transform-editor.js';
/** @param {any[]} entities */
export const hasHierarchy3d=entities=>entities.some(o=>o&&(o.parentId!==null&&o.parentId!==undefined||Array.isArray(o.worldMatrix3d)));
/**
 * Brings every 3D child back onto its parent. During Play, simulated bodies (dynamic Rigidbody, articulation, wheel)
 * stay world-driven, as in Unity where a child Rigidbody moves on its own.
 * @param {any[]} entities @param {{playing?:boolean}} [options] @returns {boolean} whether it ran
 */
export function syncTransformHierarchy3d(entities,{playing=true}={}){
 if(!Array.isArray(entities)||!hasHierarchy3d(entities))return false;
 updateEditorEntityHierarchy3d(entities,{physicsOwnsDynamics:playing});return true;
}

/** Poses kept at the end of a frame (2D / 2.5D): what moved since then carries its children. */
/** @type {Map<any,any>|null} */
let poses2d=null;
/** @type {any[]|null} */
let posesOf=null;
/**
 * 2D / 2.5D: brings the children of every object that moved since the last frame onto it (position, rotation, scale),
 * unless they moved themselves, or were already carried (script API, 2D physics): nothing moves twice.
 * @param {any[]} entities
 */
export function syncTransformHierarchy2d(entities){
 if(!Array.isArray(entities)||!entities.some(o=>o&&o.parentId!==null&&o.parentId!==undefined)){poses2d=null;return false}
 const ran=!!poses2d&&posesOf===entities;if(ran)propagateHierarchyPhysics2d(entities,poses2d);
 return ran;
}
/** End of a frame (after LateUpdate): the poses the next frame compares with. @param {any[]} entities */
export function keepTransformPoses2d(entities){
 if(!Array.isArray(entities)||!entities.some(o=>o&&o.parentId!==null&&o.parentId!==undefined)){poses2d=null;return}
 poses2d=captureHierarchyPhysics2d(entities);posesOf=entities;
}
export function resetTransformHierarchy(){poses2d=null;posesOf=null}
