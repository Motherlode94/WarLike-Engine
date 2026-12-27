// @ts-check
import {queryCollider3d} from './collider-3d.js';
// Unity's mouse messages on objects with a Collider: OnMouseEnter, OnMouseOver (every frame), OnMouseExit,
// OnMouseDown, OnMouseDrag (every frame while held), OnMouseUp and OnMouseUpAsButton (released on the same
// object). The Play viewport reports what the pointer is over; the scripts runtime delivers the messages.
/** @type {Array<[number,string]>} */
let queue=[];
let hovered=/** @type {number|null} */(null),pressed=/** @type {number|null} */(null);
/** The pointer is now over `id` (null: over nothing). */
export function mouseOver(/** @type {number|null} */id){if(id===hovered)return;if(hovered!==null)queue.push([hovered,'OnMouseExit']);if(id!==null)queue.push([id,'OnMouseEnter']);hovered=id}
export function mouseDown(/** @type {number|null} */id){mouseOver(id);if(id===null)return;pressed=id;queue.push([id,'OnMouseDown'])}
export function mouseUp(/** @type {number|null} */id){if(pressed===null)return;queue.push([pressed,'OnMouseUp']);if(id===pressed)queue.push([pressed,'OnMouseUpAsButton']);pressed=null}
/** This frame's messages, then OnMouseOver / OnMouseDrag for the object under / held by the pointer. */
export function takeMouseEvents(){const out=queue.slice(0,64);queue=[];if(hovered!==null)out.push([hovered,'OnMouseOver']);if(pressed!==null)out.push([pressed,'OnMouseDrag']);return out}
/** The press ended elsewhere (released outside the game view, window lost focus, pointer cancelled): OnMouseUp, no click. */
export function mouseCancel(){if(pressed!==null){queue.push([pressed,'OnMouseUp']);pressed=null}}
export function resetMouseEvents(){queue=[];hovered=null;pressed=null}
/** Unity sends mouse messages to objects with a Collider (or Collider 2D).
 * The 3D branch shares the Physics query's eligibility (including implicit boxes).
 * @param {any} o @param {string} [mode]
 */
export const mouseTarget=(o,mode='3d')=>mode==='3d'?queryCollider3d(o,true):!!o&&Object.keys(o).some(k=>/collider/i.test(k)&&o[k]&&typeof o[k]==='object'&&o[k].enabled!==false);
