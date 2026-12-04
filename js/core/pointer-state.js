// @ts-check
/**
 * Mouse state for scripts (Input.mousePosition, GetMouseButtonDown, "Mouse X"). Screen pixels,
 * origin at the top-left; the Unity API turns them into Unity's bottom-left origin.
 */
export const pointerState={screenX:0,screenY:0,screenWidth:1280,screenHeight:720,down:false,
 /** @type {Set<number>} */buttons:new Set(),/** @type {Set<number>} */pressed:new Set(),/** @type {Set<number>} */released:new Set(),dx:0,dy:0,scroll:0};
import {scenePlayView} from './play-view.js';
/** @param {HTMLElement} canvas */
export function bindPointerState(canvas){
 const place=(/** @type {PointerEvent} */e)=>{const rect=canvas.getBoundingClientRect(),w=canvas.clientWidth||rect.width||1,h=canvas.clientHeight||rect.height||1;
  pointerState.screenWidth=w;pointerState.screenHeight=h;pointerState.screenX=(e.clientX-rect.left)*w/(rect.width||1);pointerState.screenY=(e.clientY-rect.top)*h/(rect.height||1)};
 canvas.addEventListener('pointermove',e=>{if(scenePlayView())return;place(e);pointerState.dx+=(Number(e.movementX)||0)*.1;pointerState.dy-=(Number(e.movementY)||0)*.1});
 // Input.mouseScrollDelta: wheel notches this frame (Unity: +1 = one notch up).
 canvas.addEventListener('wheel',e=>{if(scenePlayView())return;pointerState.scroll+=-Math.sign(Number(e.deltaY)||0)},{passive:true});
 // The Scene view during Play edits the scene: its clicks never reach the scripts.
 canvas.addEventListener('pointerdown',e=>{if(scenePlayView())return;place(e);pointerState.buttons.add(e.button);pointerState.pressed.add(e.button);if(e.button===0)pointerState.down=true});
 const up=(/** @type {PointerEvent} */e)=>{if(pointerState.buttons.delete(e.button))pointerState.released.add(e.button);if(e.button===0)pointerState.down=false};
 globalThis.addEventListener?.('pointerup',/** @type {any} */(up));
 globalThis.addEventListener?.('blur',()=>{for(const b of pointerState.buttons)pointerState.released.add(b);pointerState.buttons.clear();pointerState.down=false});
}
/** Called once the scripts have read this frame's clicks. */
export function endPointerFrame(){pointerState.pressed.clear();pointerState.released.clear();pointerState.dx=0;pointerState.dy=0;pointerState.scroll=0}
export function resetPointerState(){pointerState.buttons.clear();pointerState.down=false;endPointerFrame()}
