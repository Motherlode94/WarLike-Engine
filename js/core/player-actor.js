// @ts-check
// The object the game camera follows and that Input drives in scripts: Unity's « Player » tag.
// WarLike has no built-in player behaviour any more: movement, health or attacks are written in
// scripts (Character Controller, Rigidbody, Input…). Older projects keep working: an object marked
// playable or of type "player" is still found.
import {hasTag} from './object-tags.js';

/** @param {any[]} entities @param {{mode?:string}} [_options] */
export function findPlayerActor(entities,_options={}){
 const available=(entities||[]).filter(o=>o&&o.enabled!==false&&o.sequenceEnabled!==false&&!o._sequenceDestroyed);
 return available.find(o=>hasTag(o,'Player'))||available.find(o=>o.playable3d===true)||available.find(o=>o.type==='player')||null;
}
