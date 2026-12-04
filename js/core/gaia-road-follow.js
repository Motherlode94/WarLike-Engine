// Junctions follow their roads in the editor, whatever changed the road: the Gaia toolbar, the Scene view handles,
// the Inspector, Undo / Redo or a script. After each change, the roads whose points or width moved have their
// junctions re-placed where they now cross (or removed when they no longer cross). Editor only, never during Play.
import {syncRoadJunctions3d} from './gaia-road-junctions.js';

/** Compares the roads with what was seen last time and re-places their junctions. Returns {updated, removed}. */
export function followRoadJunctions3d(entities,seen){
 const changed=[],now=new Map();
 for(const e of entities)if(e.roadSpline){const key=JSON.stringify([e.roadSpline.points,e.roadSpline.width]);now.set(e.id,key);if(seen.has(e.id)&&seen.get(e.id)!==key)changed.push(e.id)}
 seen.clear();for(const [id,key] of now)seen.set(id,key);
 return changed.length?syncRoadJunctions3d(entities,changed):{updated:[],removed:[]};
}
let installed=false;
/** Installs the follower once (editor). */
export function installRoadJunctionFollower3d({state,notify,target=globalThis.document}){
 if(installed||!target)return false;installed=true;
 const seen=new Map();let busy=false;
 target.addEventListener('warlike:change',()=>{
  if(busy)return;
  if(state.playing){seen.clear();return}
  const {updated,removed}=followRoadJunctions3d(state.entities,seen);
  if(updated.length||removed.length){busy=true;try{notify()}finally{busy=false}}
 });
 return true;
}
