// Present the live Game camera, not a scaled copy of the Scene canvas.
// The existing 2D/WebGL renderers, HUD and pointer observers all resize with #viewport.
import {state} from '../core/state.js';
import {playView,setGamePreview,setPlayView} from '../core/play-view.js';
import {detachedGameView} from '../core/game-view-detached.js';
import {invalidateEditorView} from '../core/frame-pacing.js';

export const browserViewStyle=`
#gameBrowserView {
 position:fixed;inset:0;z-index:2147483646;overflow:hidden;padding:0;margin:0;
 background:#101720;zoom:calc(1 / var(--editor-ui-scale,1));
}
body #gameBrowserView>#viewport {
 position:absolute!important;inset:0!important;display:block!important;
 width:100%!important;height:100%!important;min-width:0!important;min-height:0!important;
 max-width:none!important;max-height:none!important;margin:0!important;padding:0!important;border:none!important;
}
#gameBrowserView>#viewport> :is(footer,.scene-axis,#view3dStatus){display:none!important}
#gameBrowserView>.game-browser-controls {
 position:absolute;z-index:1;right:max(8px,env(safe-area-inset-right));top:max(8px,env(safe-area-inset-top));
 display:flex;max-width:calc(100% - 24px);flex-wrap:wrap;justify-content:flex-end;gap:4px;align-items:center;padding:4px;border-radius:6px;background:#141a22dd;
 color:#fff;font:12px system-ui;opacity:.65;
}
#gameBrowserView>.game-browser-controls:is(:hover,:focus-within){opacity:1}
#gameBrowserView>.game-browser-controls button {cursor:pointer;padding:4px 8px;white-space:nowrap}
#gameDockMenu button[aria-pressed=true]::before {content:"✓ "}
`;

export function createGameBrowserView(viewport,returnFocus,onClose){
 const doc=viewport.ownerDocument;
 const frame=doc.createElement('section');
 frame.id='gameBrowserView';frame.tabIndex=-1;frame.setAttribute('aria-label','Vue Jeu dans le navigateur');
 const controls=doc.createElement('div');controls.className='game-browser-controls';
 const status=doc.createElement('span');status.setAttribute('role','status');
 controls.append(status);
 const action=(label,handler)=>{
  const button=doc.createElement('button');button.type='button';button.textContent=label;
  button.addEventListener('click',handler);controls.append(button);return button;
 };
 const stop=action('Arrêter',()=>{close();doc.getElementById('play')?.click()});
 const full=action('Plein écran',requestFull);
 action('Retour à l’éditeur',close).title='Retour à l’éditeur (Échap)';
 frame.append(controls);
 let session=null;
 function update(){
  stop.hidden=!state.playing;
  full.hidden=!frame.requestFullscreen||doc.fullscreenElement===frame;
 }
 async function requestFull(){
  const current=session;
  if(!current)return;
  if(!frame.requestFullscreen){status.textContent='Plein écran indisponible';return}
  try{
   await frame.requestFullscreen();
   if(session===current){status.textContent='';update()}
  }catch{
   if(session===current){status.textContent='Plein écran indisponible';frame.focus()}
  }
 }
 function fullscreenChanged(){
  if(!session)return;
  if(doc.fullscreenElement===frame)session.full=true;
  else if(session.full){close();return}
  update();
 }
 function escape(event){
  if(event.key!=='Escape'||doc.pointerLockElement)return;
  event.preventDefault();event.stopPropagation();close();
 }
 function open(fullscreen=false){
  if(session||!viewport.parentNode)return;
  const slot=doc.createComment('Game viewport');
  viewport.before(slot);
  session={slot,playing:state.playing,preview:playView.preview,mode:playView.mode,detached:detachedGameView.enabled,full:false};
  // Keep the dock layout and Display/zoom preferences intact. A single render
  // pass now targets the browser-sized viewport, including the live HUD.
  detachedGameView.enabled=false;
  doc.body.append(frame);frame.prepend(viewport);
  doc.addEventListener('warlike:project',close);
  doc.addEventListener('fullscreenchange',fullscreenChanged);
  doc.addEventListener('keydown',escape,true);
  status.textContent='';update();
  if(state.playing)setPlayView('game');else setGamePreview(true);
  frame.focus({preventScroll:true});invalidateEditorView();
  if(fullscreen)requestFull();
 }
 function close(){
  if(!session)return;
  const previous=session;session=null;
  doc.removeEventListener('warlike:project',close);
  doc.removeEventListener('fullscreenchange',fullscreenChanged);
  doc.removeEventListener('keydown',escape,true);
  // Removing the fullscreen frame also exits native fullscreen. Never exit another element's session.
  previous.slot.replaceWith(viewport);frame.remove();
  detachedGameView.enabled=previous.detached;
  if(state.playing&&previous.playing)setPlayView(previous.mode);
  if(!state.playing)setGamePreview(previous.preview);
  onClose?.();
  returnFocus?.focus({preventScroll:true});invalidateEditorView();
 }
 function sync(){
  if(!session)return;
  if((session.playing&&!state.playing)||doc.body.classList.contains('hub-open')){close();return}
  session.playing=state.playing;
  update();
 }
 return {open,close,sync,get active(){return !!session}};
}
