// Unity's Tool Handle Position toggle (Pivot / Center), shared by the 2D and 3D Scene views. Z switches it.
import {toolsState,setToolHandlePosition,onToolHandlePosition} from '../core/view-options.js';
import {state,notify} from '../core/state.js';
import {isTypingTarget} from '../core/editor-clipboard.js';

const LABEL={pivot:'◉ Pivot',center:'◎ Center'};
export function toggleToolHandlePosition(){return setToolHandlePosition(toolsState.handlePosition==='center'?'pivot':'center')}
export function initToolHandlePosition(){
 const button=document.getElementById('toolHandlePosition');
 if(!button||button.dataset.ready)return;button.dataset.ready='true';
 const show=value=>{button.textContent=LABEL[value]||LABEL.pivot;button.setAttribute('aria-label','Position de la poignée : '+(value==='center'?'Center':'Pivot'));button.setAttribute('aria-pressed',String(value==='center'));button.dataset.handlePosition=value};
 show(toolsState.handlePosition);
 onToolHandlePosition(value=>{show(value);notify()});
 button.addEventListener('click',()=>toggleToolHandlePosition());
 window.addEventListener('keydown',event=>{
  if(event.defaultPrevented||event.repeat||state.playing||event.ctrlKey||event.metaKey||event.altKey||event.shiftKey||event.key.toLowerCase()!=='z')return;
  if(isTypingTarget(event.target)||isTypingTarget(document.activeElement)||document.body.classList.contains('hub-open'))return;
  event.preventDefault();toggleToolHandlePosition();
 });
}
