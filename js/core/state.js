// @ts-check
/** @typedef {import('../../types/scene-object').SceneObject} SceneObject */
/** @typedef {import('../../types/scene-object').EditorState} EditorState */
// Scene writes. The entity list is replaced only through replaceEntities (or
// keepEntities); `state.entities = x` is routed to the same command, so scripts,
// plugins and older code keep working while every write is validated and counted.
/** @type {SceneObject[]} */
let entityList=[];let sceneRevision=0,lastSceneWrite='initial';
/**
 * @param {SceneObject[]} next
 * @param {string} [reason]
 * @returns {SceneObject[]}
 */
export function replaceEntities(next,reason='assignment'){
 if(!Array.isArray(next))throw new TypeError('Scène invalide ('+reason+') : la liste des objets doit être un tableau.');
 for(let i=0;i<next.length;i++)if(next[i]===null||typeof next[i]!=='object'||Array.isArray(next[i]))throw new TypeError('Scène invalide ('+reason+') : l’entrée '+i+' n’est pas un objet.');
 entityList=next;sceneRevision++;lastSceneWrite=reason;return next;
}
// Keeps the objects matching the predicate. Returns how many were removed; the
// list is left untouched (same array, no revision) when nothing is removed.
/**
 * @param {(object:SceneObject)=>boolean} predicate
 * @param {string} [reason]
 * @returns {number}
 */
export function keepEntities(predicate,reason='keep'){
 const kept=entityList.filter(predicate),removed=entityList.length-kept.length;
 if(removed)replaceEntities(kept,reason);
 return removed;
}
// Diagnostics: how many times the scene list was replaced, and by whom last.
export const sceneWrites=()=>({revision:sceneRevision,lastReason:lastSceneWrite,objects:entityList.length});
/** @type {EditorState} */
export const state={get entities(){return entityList},set entities(next){replaceEntities(next,'assignment')},selected:[],nextId:1,playing:false,playBackup:null,keys:new Set(),keyPresses:new Set(),camera:{x:0,y:0,zoom:1}};
export const active=()=>state.entities.find(o=>o.id===state.selected.at(-1));
/** @param {number[]} ids */
export function select(ids){state.selected=ids.filter(id=>state.entities.some(o=>o.id===id));document.dispatchEvent(new Event('warlike:change'))}
export const notify=()=>document.dispatchEvent(new Event('warlike:change'));
