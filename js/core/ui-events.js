// @ts-check
/**
 * Game UI events for scripts (Unity's Button.onClick, Slider.onValueChanged, InputField.onEndEdit…).
 * The UI overlay queues what the player did; the WarScript runtime runs the listeners at its next update,
 * like Unity's EventSystem which dispatches before the scripts' Update.
 */
/** @type {Array<{id:number,type:string,value?:any}>} */
const queue=[];
/** @param {number} id GameObject id @param {'click'|'valueChanged'|'endEdit'|'pointerEnter'|'pointerExit'} type @param {any} [value] */
export function emitUiEvent(id,type,value){queue.push({id,type,...(value!==undefined?{value}:{})});if(queue.length>256)queue.shift()}
/** The queued events, oldest first; the queue is emptied. */
export function takeUiEvents(){return queue.splice(0)}
/** @type {number|null} */let focus=null;
/** Selectable.Select() / InputField.ActivateInputField(): the overlay focuses the object at its next update. @param {number} id */
export function requestUiFocus(id){focus=id}
export function takeUiFocus(){const f=focus;focus=null;return f}
/** Hover / press state of selectables, written by the overlay, read by the image of World Space canvases. @type {Map<number,{hovered:boolean,pressed:boolean}>} */
const pointers=new Map();
/** @param {number} id @param {{hovered:boolean,pressed:boolean}} value */
export function setUiPointerState(id,value){if(value.hovered||value.pressed)pointers.set(id,{hovered:!!value.hovered,pressed:!!value.pressed});else pointers.delete(id)}
/** @param {number} id */
export function uiPointerState(id){return pointers.get(id)||null}
export function resetUiEvents(){queue.length=0;focus=null;pointers.clear()}

// Pointer hover is independent of keyboard focus and the visual Selectable state.
/** @param {number} id */
export function createUiHover(id){
 let inside=false;
 return {
  /** @param {boolean} next @param {boolean} [notify] */
  set(next,notify=true){
   if(next===inside)return;
   inside=next;
   if(notify)emitUiEvent(id,next?'pointerEnter':'pointerExit');
  }
 };
}
