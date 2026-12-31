// Shared viewport display options; no DOM or asset browser initialization.
// sceneFog3d: Scene-view fog preview only, unchecked by default (Hardi: fog is opt-in);
// a stored local preference still wins, and Play/export never read it.
// handlePosition: Unity's Tool Handle Position. 'pivot' puts the gizmo on the active object's
// pivot and turns each object about its own pivot; 'center' puts it at the centre of the
// selection and turns the objects around that centre.
export const toolsState={tool:'move',snap:false,grid:true,colliders:false,gizmos:true,sceneFog3d:false,handlePosition:'pivot'};
// A stored display preference always wins; the fallback only applies when
// nothing was ever stored (or storage is unavailable).
export function readDisplayPref(key,fallback,storage=globalThis.localStorage){
 try{const value=storage?.getItem(key);return value===null||value===undefined?fallback:value==='true'}catch{return fallback}
}
const HANDLE_PREF='warlike.editor.toolHandlePosition';
try{const saved=globalThis.localStorage?.getItem(HANDLE_PREF);if(saved==='pivot'||saved==='center')toolsState.handlePosition=saved}catch{}
const handleListeners=new Set();
export function setToolHandlePosition(value){
 if(value!=='pivot'&&value!=='center')return toolsState.handlePosition;
 toolsState.handlePosition=value;try{globalThis.localStorage?.setItem(HANDLE_PREF,value)}catch{}
 for(const listener of handleListeners)listener(value);return value;
}
export const onToolHandlePosition=listener=>{handleListeners.add(listener);return()=>handleListeners.delete(listener)};
