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
/**
 * Pointer from the separate Game view (game-view-window.js): coordinates already converted to the game's
 * screen (pixels of the drawn image, top-left origin). The Game view has the focus when this is called.
 * @param {'move'|'down'|'up'|'wheel'} type @param {{x:number,y:number,width:number,height:number}|null} point
 * @param {{button?:number,dx?:number,dy?:number,deltaY?:number}} [extra]
 */
export function feedGamePointer(type,point,extra={}){
 if(scenePlayView())return false;
 if(point){pointerState.screenWidth=point.width;pointerState.screenHeight=point.height;pointerState.screenX=point.x;pointerState.screenY=point.y}
 const button=Number(extra.button)||0;
 if(type==='move'){pointerState.dx+=(Number(extra.dx)||0)*.1;pointerState.dy-=(Number(extra.dy)||0)*.1}
 else if(type==='wheel')pointerState.scroll+=-Math.sign(Number(extra.deltaY)||0);
 else if(type==='down'){if(!point)return false;pointerState.buttons.add(button);pointerState.pressed.add(button);if(button===0)pointerState.down=true}
 else if(type==='up'){if(pointerState.buttons.delete(button))pointerState.released.add(button);if(button===0)pointerState.down=false}
 return true;
}
/** Called once the scripts have read this frame's clicks. */
export function endPointerFrame(){pointerState.pressed.clear();pointerState.released.clear();pointerState.dx=0;pointerState.dy=0;pointerState.scroll=0}
export function resetPointerState(){pointerState.buttons.clear();pointerState.down=false;endPointerFrame()}
