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
import {updateEditorEntityHierarchy3d,movedSinceHierarchy3d} from './scene-graph-v2.js';
import {entityById} from './entity-lookup.js';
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

// ---- Scripts: only what they moved -------------------------------------------------------------------------------------
// A script that reads after writing must see the children on their parents. The whole scene used to be computed again
// before each read that followed any call, even GetComponent: with 50 units, thousands of times per frame. The pose of
// the object a script acts on is compared before and after the call; at the next read, only the branches of those that
// moved are computed. The notes are shared by all the scripts of the scene (one may move an object another one reads).
const poseFields=['x','y','elevation3d','rotation','rotationX3d','rotationZ3d','w','h','depth3d','parentId','worldMatrix3d','localMatrix3d'];
/** @typedef {{moved:Set<any>,search:boolean}} ScriptMoves */
/** @type {WeakMap<any[],ScriptMoves>} */
const scriptMoves=new WeakMap();
/** @param {any[]} entities */
const movesOf=entities=>{let moves=scriptMoves.get(entities);if(!moves)scriptMoves.set(entities,moves={moved:new Set(),search:false});return moves};
/** A script is about to act on this object: its pose now. @param {any[]} entities @param {any} id @returns {[any,any[]]|null} */
export function transformBefore3d(entities,id){const o=entityById(entities,id);return o?[o,poseFields.map(k=>o[k])]:null}
/** The script has acted: the object is noted when it moved. @param {any[]} entities @param {[any,any[]]|null} before */
export function transformAfter3d(entities,before){if(before&&poseFields.some((k,i)=>before[0][k]!==before[1][i]))movesOf(entities).moved.add(before[0])}
/**
 * Something else than a script call moved objects (physics, agents, animation, JavaScript), or a call moved several
 * (new parent, scale): at the next read they are looked for, by comparing poses. @param {any[]} entities
 */
export function touchHierarchy3d(entities){movesOf(entities).search=true}
/** Before a script reads: the branches of the objects that really moved. @param {any[]} entities */
export function flushTouchedTransforms3d(entities){
 const moves=scriptMoves.get(entities);if(!moves||!moves.search&&!moves.moved.size)return false;
 const moved=moves.search?entities.filter(o=>o&&movedSinceHierarchy3d(o)):[...moves.moved];moves.moved.clear();moves.search=false;
 return syncBranches3d(entities,moved);
}
/** End of a frame: every object moved since the last calculation, whoever moved it, brings its branch. @param {any[]} entities */
export function syncMovedHierarchy3d(entities){
 if(!Array.isArray(entities))return false;const moves=scriptMoves.get(entities);if(moves){moves.moved.clear();moves.search=false}
 return syncBranches3d(entities,entities.filter(o=>o&&movedSinceHierarchy3d(o)));
}
/** @param {any[]} entities @param {any[]} moved */
function syncBranches3d(entities,moved){
 if(!moved.length)return false;
 const children=new Map();for(const o of entities)if(o&&o.parentId!==null&&o.parentId!==undefined){const list=children.get(o.parentId);if(list)list.push(o);else children.set(o.parentId,[o])}
 const branch=new Set();
 for(const o of moved){
  const parented=o.parentId!==null&&o.parentId!==undefined;if(!parented&&!children.has(o.id))continue;
  for(let p=o;p&&!branch.has(p);p=p.parentId!==null&&p.parentId!==undefined?entityById(entities,p.parentId):null)branch.add(p);
  const stack=[o],seen=new Set();while(stack.length){const e=stack.pop();if(seen.has(e))continue;seen.add(e);branch.add(e);stack.push(...children.get(e.id)||[])}
 }
 return branch.size>0&&syncTransformHierarchy3d([...branch],{playing:true});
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
