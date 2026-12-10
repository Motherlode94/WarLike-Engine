// Scene and Game views during Play, as in Unity: the game runs either way. The Game view shows it through
// the game camera; the Scene view shows the same live objects from the editor camera, with the selection,
// the gizmos and editing (moving a weapon on a character, adjusting an animation while it plays).
// Changes made during Play are undone at Stop, except those the user asks to keep (keepPlayChanges).
// Editor state only: never saved in the project, reset at each Play and Stop.
import {state} from './state.js';

// preview: the Game tab outside Play (Unity): the scene seen through the game camera, without running the game.
export const playView={mode:'game',preview:false};
export const scenePlayView=()=>state.playing===true&&playView.mode==='scene';
// Editor overlays and editor input (selection, gizmos, grid, camera navigation): outside Play, or in the
// Scene view during Play.
export const editorViewActive=()=>state.playing?playView.mode==='scene':!playView.preview;
/** The Game tab is shown outside Play: draw through the game camera, the game itself does not run. */
export const gamePreviewActive=()=>state.playing!==true&&playView.preview===true;
/** Shows the Game tab (true) or the Scene tab (false) outside Play. Never starts Play. */
export function setGamePreview(on){
 const next=!!on;if(playView.preview===next)return false;
 playView.preview=next;
 globalThis.document?.dispatchEvent(new CustomEvent('warlike:play-view',{detail:{mode:playView.mode,preview:next}}));return true;
}
// 2D: state.camera is the camera drawn. In the Scene view it is the editor camera (where it was before Play,
// then wherever the user pans and zooms it); the game camera keeps following in camera2dViews.game.
export const camera2dViews={editor:null,game:null};
const copy=camera=>camera?JSON.parse(JSON.stringify(camera)):null;
/** The 2D camera the game writes into: the drawn one in the Game view, the hidden one in the Scene view. */
export const gameCamera2d=()=>scenePlayView()&&camera2dViews.game?camera2dViews.game:state.camera;
function swapCamera2d(next){
 if(!state.playing||!state.camera)return;
 if(next==='scene'){camera2dViews.game=copy(state.camera);const editor=camera2dViews.editor||copy(state.playCameraBackup)||copy(state.camera);Object.assign(state.camera,editor)}
 else{camera2dViews.editor=copy(state.camera);if(camera2dViews.game)Object.assign(state.camera,camera2dViews.game);camera2dViews.game=null}
}
export function setPlayView(mode){
 const next=mode==='scene'?'scene':'game';if(playView.mode===next)return false;
 if(state.playing)swapCamera2d(next);
 playView.mode=next;
 // Keys held for the game are released: the Scene view does not drive the game.
 if(next==='scene'){state.keys?.clear?.();state.keyPresses?.clear?.()}
 globalThis.document?.dispatchEvent(new CustomEvent('warlike:play-view',{detail:{mode:next}}));return true;
}
/** At Stop from the Scene view, the 2D editor camera stays where the user left it (as in 3D). */
export function editorCamera2dAtStop(){return scenePlayView()&&state.camera?copy(state.camera):null}
export function resetPlayView(){playView.mode='game';camera2dViews.editor=null;camera2dViews.game=null}

// ---- Keeping changes made during Play -----------------------------------------------------------------------------
// id → {scope:'transform'|'object', data, removed, sceneId}: the values captured when the user asked to keep them
// (at that moment, not at Stop, so the simulation running afterwards does not slip into them). Ids are unique
// only within a scene: changes are kept only in the scene where Play started, and applied to that scene only.
const kept=new Map();
let playScene=null;
// The scene ids come from the callers (play-session, Inspector): this module stays free of the project
// module, which the exported game's player loads in another order.
/** The scene where the current Play starts (called at each Play). @param {string|null} sceneId */
export function startKeepingPlayChanges(sceneId){kept.clear();playScene=sceneId??null}
/** True when « Garder » can be used for objects of the scene shown now. @param {string|null} sceneId */
export const canKeepPlayChanges=sceneId=>state.playing===true&&(sceneId??null)===playScene;
// Object properties the Inspector edits that may be added or removed on an object (« Actif » removes `enabled`,
// a component added in the Inspector adds its data). Other new plain values are runtime state of the game.
const EDITABLE_FLAGS=new Set(['enabled','visible','name','tags','layer','color','isStatic','persistAcrossScenes','hierarchyGroup']);
const keepable=(/** @type {string} */key,/** @type {any} */value)=>TRANSFORM_KEYS.includes(key)||EDITABLE_FLAGS.has(key)||(!!value&&typeof value==='object'&&!Array.isArray(value));
const authoredObject=(/** @type {number} */id)=>{try{return JSON.parse(state.playBackup||'[]').find((/** @type {any} */o)=>o?.id===id)||null}catch{return null}};
export const TRANSFORM_KEYS=Object.freeze(['x','y','w','h','rotation','rotationX3d','rotationZ3d','elevation3d','depth3d','flipX','flipY']);
// Fields never copied back: identity, hierarchy, scripts and Blueprints (their code and runtime state live
// elsewhere), and every runtime field (leading underscore).
const FIXED=new Set(['id','parentId','children','warScripts','csharpScript','csharpComponents','sequence','sequences','webScripts','prefabId','prefabSource']);
const clean=value=>JSON.parse(JSON.stringify(value,(key,item)=>key.startsWith('_')||key==='runtime'?undefined:item));
export function keepPlayChanges(object,scope='transform',sceneId=playScene){
 if(!object||!canKeepPlayChanges(sceneId))return false;
 const data={},removed=[],authored=authoredObject(object.id);
 if(scope==='transform'){for(const key of TRANSFORM_KEYS)if(Object.hasOwn(object,key))data[key]=clean(object[key])}
 else{
  for(const [key,value] of Object.entries(object)){
   if(FIXED.has(key)||key.startsWith('_'))continue;
   // Keys the authored object already had, or editable ones added during Play.
   if(authored&&!Object.hasOwn(authored,key)&&!keepable(key,value))continue;
   data[key]=clean(value);
  }
  // Editable keys removed during Play (« Actif » checked again, a component removed): removed at Stop too.
  if(authored)for(const key of Object.keys(authored))if(!Object.hasOwn(object,key)&&!FIXED.has(key)&&!key.startsWith('_')&&keepable(key,authored[key]))removed.push(key);
 }
 kept.set(object.id,{scope,data,removed,known:!!authored,sceneId:playScene,name:String(object.name||'')});return true;
}
export const keptPlayChanges=id=>kept.get(id)||null;
export function forgetPlayChanges(id){return kept.delete(id)}
export const keptPlayChangeCount=()=>kept.size;
// At Stop, after the scene was restored: the kept values go onto the authored objects (only the keys the
// authored object already has, plus the Transform keys), then the list is cleared. Returns what was applied.
export function applyKeptPlayChanges(entities,sceneId=playScene){
 const applied=[];
 for(const [id,{scope,data,removed=[],known=false,name}] of kept){
  // Only onto the scene they were captured in (ids repeat between scenes).
  if((kept.get(id)?.sceneId??null)!==(sceneId??null))continue;
  const target=(entities||[]).find(o=>o.id===id);if(!target)continue;
  // Without the authored copy (unknown origin), only keys the object already has, as a safe fallback.
  for(const [key,value] of Object.entries(data)){if(scope==='object'&&!known&&!Object.hasOwn(target,key)&&!TRANSFORM_KEYS.includes(key))continue;target[key]=value}
  for(const key of removed)delete target[key];
  applied.push({id,name,scope});
 }
 kept.clear();return applied;
}
export function clearKeptPlayChanges(){kept.clear();playScene=null}
