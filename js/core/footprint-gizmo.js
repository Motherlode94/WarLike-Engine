// @ts-check
// FP.07 — The Placement Footprint of the selected objects, outlined on the ground in the editor (Scene view), so its
// shape, size and offset can be set by eye. Never in an exported game, never in the Game view.
import {hasCustomFootprint} from './placement-footprint.js';
import {footprintOutline} from './placement.js';
import {showMarkers,clearMarkers} from './ground-markers.js';

const KEY='editor-footprint';
let shown='';
/**
 * Called once per editor frame by the 2D and 3D renderers. @param {any[]} entities @param {any[]} selected ids
 * @param {'2d'|'3d'|string} mode @param {boolean} editorView the Scene view is drawn (outside Play, or Scene during Play)
 */
export function syncFootprintGizmos(entities,selected,mode,editorView){
 const list=editorView&&!globalThis.__WARLIKE_BUILD__?(entities||[]).filter(o=>selected?.includes(o.id)&&hasCustomFootprint(o)):[];
 if(!list.length){if(shown){clearMarkers(KEY);shown=''}return}
 const three=mode==='3d',markers=list.map(o=>{const f=footprintOutline(o,mode),h=three?(Number(o.elevation3d)||0)*64:0;
  return {type:'path',points:[...f,f[0]].map(([x,z])=>three?{x:x*64,y:z*64,h}:{x,y:z}),color:'#ffd166',width:three?3:2}});
 const signature=JSON.stringify(markers);if(signature===shown)return;
 showMarkers(KEY,/** @type {any} */(markers));shown=signature;
}
