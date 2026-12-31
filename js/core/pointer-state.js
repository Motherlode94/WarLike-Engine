// @ts-check
/**
 * Mouse state for scripts (Input.mousePosition, GetMouseButtonDown, "Mouse X"). Screen pixels,
 * origin at the top-left; the Unity API turns them into Unity's bottom-left origin.
 */
export const pointerState={screenX:0,screenY:0,screenWidth:1280,screenHeight:720,down:false,
 /** @type {Set<number>} */buttons:new Set(),/** @type {Set<number>} */pressed:new Set(),/** @type {Set<number>} */released:new Set(),dx:0,dy:0,scroll:0,
 /** Where each button was last pressed (screen pixels, top-left origin): drag gestures (Input.GetMouseButtonDownPosition). @type {Map<number,{x:number,y:number}>} */pressedAt:new Map()};
import {scenePlayView} from './play-view.js';
/** The editor's canvases feed the game only when they show it: never the Scene view during Play, never while a
 * separate Game view is open (it feeds the game itself, feedGamePointer) — registered with setPointerSceneOnly. */
let showsSceneOnly=()=>false;
/** Unity's mouse button numbers (0 left, 1 right, 2 middle) from the browser's (0 left, 1 middle, 2 right):
 * Input.GetMouseButton(1) is the right button, as in Unity. @param {number} b */
export const unityMouseButton=b=>b===1?2:b===2?1:b;
/** Registered by game-view-detached.js: true while a separate Game view feeds the game. @param {()=>boolean} test */
export function setPointerSceneOnly(test){showsSceneOnly=test}
/** @param {HTMLElement} canvas */
export function bindPointerState(canvas){
 // Screen.width/height must follow a Game View resize immediately, even
 // before the next pointer move: Canvas Scaler, selection rectangles and
 // WorldToScreenPoint all read these dimensions every frame.
 const syncSize=()=>{const rect=canvas.getBoundingClientRect();pointerState.screenWidth=canvas.clientWidth||rect.width||pointerState.screenWidth;pointerState.screenHeight=canvas.clientHeight||rect.height||pointerState.screenHeight};
 syncSize();
 if(typeof ResizeObserver!=='undefined')new ResizeObserver(syncSize).observe(canvas);
 const place=(/** @type {PointerEvent} */e)=>{const rect=canvas.getBoundingClientRect(),w=canvas.clientWidth||rect.width||1,h=canvas.clientHeight||rect.height||1;
  pointerState.screenWidth=w;pointerState.screenHeight=h;pointerState.screenX=(e.clientX-rect.left)*w/(rect.width||1);pointerState.screenY=(e.clientY-rect.top)*h/(rect.height||1)};
 canvas.addEventListener('pointermove',e=>{if(scenePlayView())return;if(showsSceneOnly())return;place(e);pointerState.dx+=(Number(e.movementX)||0)*.1;pointerState.dy-=(Number(e.movementY)||0)*.1});
 // Input.mouseScrollDelta: wheel notches this frame (Unity: +1 = one notch up).
 canvas.addEventListener('wheel',e=>{if(scenePlayView())return;if(showsSceneOnly())return;pointerState.scroll+=-Math.sign(Number(e.deltaY)||0)},{passive:true});
 // The Scene view during Play edits the scene: its clicks never reach the scripts.
 canvas.addEventListener('pointerdown',e=>{if(scenePlayView())return;if(showsSceneOnly())return;place(e);const b=unityMouseButton(e.button);pointerState.pressedAt.set(b,{x:pointerState.screenX,y:pointerState.screenY});pointerState.buttons.add(b);pointerState.pressed.add(b);if(b===0)pointerState.down=true});
 const up=(/** @type {PointerEvent} */e)=>{const b=unityMouseButton(e.button);if(pointerState.buttons.delete(b))pointerState.released.add(b);if(b===0)pointerState.down=false};
 globalThis.addEventListener?.('pointerup',/** @type {any} */(up));
 globalThis.addEventListener?.('blur',()=>{for(const b of pointerState.buttons)pointerState.released.add(b);pointerState.buttons.clear();pointerState.down=false});
}
/**
 * Pointer from the separate Game view (game-view-window.js): coordinates already converted to the game's
 * screen (pixels of the drawn image, top-left origin). The Game view has the focus when this is called.
 * @param {'move'|'down'|'up'|'wheel'} type @param {{x:number,y:number,width:number,height:number}|null} point
 * @param {{button?:number,dx?:number,dy?:number,deltaY?:number}} [extra]
 */
export function feedGamePointer(type,point,extra={}){
 if(scenePlayView())return false;
 if(point){pointerState.screenWidth=point.width;pointerState.screenHeight=point.height;pointerState.screenX=point.x;pointerState.screenY=point.y}
 const button=unityMouseButton(Number(extra.button)||0);
 if(type==='move'){pointerState.dx+=(Number(extra.dx)||0)*.1;pointerState.dy-=(Number(extra.dy)||0)*.1}
 else if(type==='wheel')pointerState.scroll+=-Math.sign(Number(extra.deltaY)||0);
 else if(type==='down'){if(!point)return false;pointerState.pressedAt.set(button,{x:point.x,y:point.y});pointerState.buttons.add(button);pointerState.pressed.add(button);if(button===0)pointerState.down=true}
 else if(type==='up'){if(pointerState.buttons.delete(button))pointerState.released.add(button);if(button===0)pointerState.down=false}
 return true;
}
/** Called once the scripts have read this frame's clicks. */
export function endPointerFrame(){pointerState.pressed.clear();pointerState.released.clear();pointerState.dx=0;pointerState.dy=0;pointerState.scroll=0}
export function resetPointerState(){pointerState.buttons.clear();pointerState.pressedAt.clear();pointerState.down=false;endPointerFrame()}

// Runtime cursor overrides never modify the saved project defaults.
/** @param {any} [value] */
export function normalizeGameCursor(value={}){
 const assetId=typeof value?.assetId==='string'&&/^[a-zA-Z0-9_.:-]{1,160}$/.test(value.assetId)?value.assetId:'';
 const hotspot=(/** @type {any} */v)=>Number.isFinite(v)?Math.max(0,Math.min(127,Math.round(v))):0;
 return {assetId,hotspotX:hotspot(value?.hotspotX),hotspotY:hotspot(value?.hotspotY),visible:value?.visible!==false};
}
export const gameCursor=normalizeGameCursor();
/** @param {any} [defaults] */
export function resetGameCursor(defaults){Object.assign(gameCursor,normalizeGameCursor(defaults))}
/** @param {string|null} assetId @param {{x:number,y:number}} hotspot */
export function setGameCursor(assetId,hotspot){
 if(assetId!==null&&typeof assetId!=='string')throw Error('Cursor.SetCursor : ID asset attendu.');
 const next=normalizeGameCursor({assetId,hotspotX:hotspot?.x,hotspotY:hotspot?.y,visible:gameCursor.visible});
 if(assetId&&!next.assetId)throw Error('Cursor.SetCursor : ID asset invalide.');
 Object.assign(gameCursor,next);
}
/** Only the trusted catalog resolver supplies a URL; arbitrary script URLs are not accepted.
 * @param {any} value @param {(id:string)=>string} resolve
 */
export function gameCursorCss(value,resolve){
 const c=normalizeGameCursor(value);
 if(!c.visible)return 'none';
 if(!c.assetId)return '';
 const url=resolve(c.assetId);
 return typeof url==='string'&&url&&!/[\n\r]/.test(url)?'url('+JSON.stringify(url)+') '+c.hotspotX+' '+c.hotspotY+', auto':'';
}

/** @param {boolean} playing */
export function gameCursorActive(playing){return playing&&!scenePlayView()&&!showsSceneOnly()}
