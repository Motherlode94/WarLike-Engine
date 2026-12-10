// Separate Game view (Unity: Scene and Game visible at the same time, each in its own window).
// The main viewport stays the Scene view (editor camera, selection, gizmos); the Game view shows the game
// through its cameras while it plays. Three layouts, chosen in the Game view's header:
//   floating  a window over the editor, moved and resized freely;
//   docked    Scene on the left, Game on the right of the central area, with a splitter;
//   window    a separate browser window (another screen), whose keyboard drives the game.
// Clicking a view gives it the focus, as in Unity: the Game view receives the keyboard and the game input,
// the main viewport the editor input. Editor preference only (open, layout, sizes): no project data.
import {state} from '../core/state.js';
import {playView,setPlayView} from '../core/play-view.js';
import {detachedGameView,detachedGameViewActive} from '../core/game-view-detached.js';
import {makeWindowResizable} from './resizable-window.js';

export const GAME_VIEW_PREF_KEY='warlike.gameView.detached.v1';
export const GAME_VIEW_LAYOUTS=Object.freeze(['floating','docked','window']);
const readPref=()=>{
 try{const v=JSON.parse(localStorage.getItem(GAME_VIEW_PREF_KEY)||'{}');return {open:v?.open===true,layout:GAME_VIEW_LAYOUTS.includes(v?.layout)?v.layout:'floating',split:Number.isFinite(v?.split)?Math.min(.8,Math.max(.2,v.split)):.5}}
 catch{return {open:false,layout:'floating',split:.5}}
};
const writePref=pref=>{try{localStorage.setItem(GAME_VIEW_PREF_KEY,JSON.stringify(pref))}catch{}};
const LABELS={floating:'Flottante',docked:'Côte à côte',window:'Fenêtre séparée'};

const STYLE='.game-view-window{left:auto;right:24px;top:96px;width:min(560px,46vw);height:min(360px,46vh)}'+
 '.game-view-window>header{display:flex;align-items:center;gap:6px;padding:6px 10px;cursor:move}'+
 '.game-view-window>header strong{flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'+
 '.game-view-window .game-view-layout button[aria-pressed=true]{outline:1px solid #4fa3ff}'+
 '.game-view-window .game-view-body{position:relative;flex:1;min-height:0;background:#000;display:flex;align-items:center;justify-content:center}'+
 '.game-view-window .game-view-canvas{position:absolute;inset:0;width:100%;height:100%;display:block}'+
 '.game-view-window .game-view-idle{margin:0;padding:16px;max-width:34em;text-align:center;color:#b8c4be;font-size:13px}'+
 '.game-view-window.game-view-focused{outline:2px solid #4fa3ff;outline-offset:-2px}'+
 '.game-view-window.game-view-docked{border-radius:0;box-shadow:none;z-index:40}'+
 '.game-view-window.game-view-docked>header{cursor:default}'+
 '.game-view-splitter{position:fixed;z-index:41;width:6px;cursor:col-resize;background:transparent}'+
 '.game-view-splitter:hover,.game-view-splitter:focus{background:#4fa3ff66}'+
 '.game-view-detach[aria-pressed=true]{color:#fff}'+
 // The Hub stays on top: the Game view waits behind it (it never covers the Hub's buttons).
 'body.hub-open .game-view-window,body.hub-open .game-view-splitter{display:none!important}';

export function initGameViewWindow({viewport=document.getElementById('viewport'),anchor=document.getElementById('gameTab')}={}){
 if(document.getElementById('gameViewWindow'))return null;
 const pref=readPref();
 const style=document.createElement('style');style.id='gameViewWindowStyle';style.textContent=STYLE;document.head.append(style);
 const panel=document.createElement('section');panel.id='gameViewWindow';panel.className='creative-window game-view-window';panel.hidden=true;
 panel.setAttribute('role','region');panel.setAttribute('aria-label','Vue Jeu séparée');
 const header=document.createElement('header'),title=document.createElement('strong');title.textContent='Jeu';
 const layoutBar=document.createElement('div');layoutBar.className='game-view-layout';layoutBar.setAttribute('role','group');layoutBar.setAttribute('aria-label','Disposition de la vue Jeu');
 const layoutButtons={};
 for(const layout of GAME_VIEW_LAYOUTS){const b=document.createElement('button');b.type='button';b.dataset.layout=layout;b.textContent=LABELS[layout];layoutButtons[layout]=b;layoutBar.append(b)}
 const close=document.createElement('button');close.type='button';close.textContent='×';close.setAttribute('aria-label','Fermer la vue Jeu séparée');
 header.append(title,layoutBar,close);
 const body=document.createElement('div');body.className='game-view-body';
 const canvas=document.createElement('canvas');canvas.className='game-view-canvas';canvas.setAttribute('aria-label','Image du jeu (caméras de jeu)');canvas.tabIndex=0;
 const idle=document.createElement('p');idle.className='game-view-idle';
 body.append(canvas,idle);panel.append(header,body);document.body.append(panel);
 makeWindowResizable(panel,{minWidth:280,minHeight:200,storageKey:'warlike.gameView.window.v1',moveHandle:header,enabled:()=>pref.layout==='floating'});
 const splitter=document.createElement('div');splitter.className='game-view-splitter';splitter.hidden=true;splitter.tabIndex=0;
 splitter.setAttribute('role','separator');splitter.setAttribute('aria-orientation','vertical');splitter.setAttribute('aria-label','Partager la largeur entre Scène et Jeu');
 document.body.append(splitter);

 const button=document.createElement('button');button.type='button';button.id='gameViewDetach';button.className='tab game-view-detach';
 button.textContent='⧉ Jeu séparé';button.title='Afficher la Scène et le Jeu en même temps, dans des fenêtres séparées';
 anchor?.after(button);

 // ---- Separate browser window ------------------------------------------------------------------------------------
 let popup=null,popupCanvas=null,popupIdle=null;
 const forwardKey=event=>{
  // The game reads the keyboard of the editor window (input.js): forward the keys typed in the Game window.
  window.dispatchEvent(new KeyboardEvent(event.type,{key:event.key,code:event.code,repeat:event.repeat,ctrlKey:event.ctrlKey,shiftKey:event.shiftKey,altKey:event.altKey,metaKey:event.metaKey,bubbles:true,cancelable:true}));
  if(state.playing&&[' ','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(event.key))event.preventDefault();
 };
 function openPopup(){
  if(popup&&!popup.closed)return true;
  popup=window.open('','warlikeGameView','popup=yes,width=960,height=600');
  if(!popup)return false;
  const doc=popup.document;doc.title='Jeu · WarLike';
  doc.body.replaceChildren();doc.body.style.cssText='margin:0;background:#000;overflow:hidden;font:13px system-ui;color:#b8c4be';
  popupCanvas=doc.createElement('canvas');popupCanvas.style.cssText='position:fixed;inset:0;width:100vw;height:100vh;display:block';popupCanvas.setAttribute('aria-label','Image du jeu (caméras de jeu)');
  popupIdle=doc.createElement('p');popupIdle.style.cssText='position:fixed;inset:0;margin:auto;height:2em;text-align:center';
  doc.body.append(popupCanvas,popupIdle);
  doc.addEventListener('keydown',forwardKey);doc.addEventListener('keyup',forwardKey);
  doc.addEventListener('pointerdown',()=>{if(detachedGameViewActive()&&setPlayView('game'))sync()});
  popup.addEventListener('focus',()=>{if(detachedGameViewActive()&&setPlayView('game'))sync()});
  popup.addEventListener('pagehide',()=>{if(pref.layout==='window'){popup=null;popupCanvas=null;popupIdle=null;setLayout('floating')}});
  return true;
 }
 function closePopup(){const p=popup;popup=null;popupCanvas=null;popupIdle=null;try{if(p&&!p.closed)p.close()}catch{}}

 // ---- Docked: Scene on the left, Game on the right of the central area ---------------------------------------------
 const zoom=()=>parseFloat(getComputedStyle(document.body).zoom)||1;
 function placeDocked(){
  if(!(pref.open&&pref.layout==='docked')||!viewport)return;
  viewport.style.setProperty('justify-self','start','important');
  viewport.style.setProperty('width',`calc(${(pref.split*100).toFixed(2)}% - 3px)`,'important');
  const area=viewport.parentElement?.getBoundingClientRect(),v=viewport.getBoundingClientRect(),k=zoom();if(!area||!v.width)return;
  Object.assign(panel.style,{left:(v.right+6)/k+'px',top:v.top/k+'px',width:Math.max(0,area.right-v.right-6)/k+'px',height:v.height/k+'px',right:'auto'});
  Object.assign(splitter.style,{left:v.right/k+'px',top:v.top/k+'px',height:v.height/k+'px'});
 }
 function undock(){viewport?.style.removeProperty('justify-self');viewport?.style.removeProperty('width');panel.classList.remove('game-view-docked');splitter.hidden=true;for(const k of ['left','top','width','height','right'])panel.style.removeProperty(k)}
 let drag=null;
 splitter.addEventListener('pointerdown',event=>{const area=viewport?.parentElement?.getBoundingClientRect();if(!area)return;drag={area};splitter.setPointerCapture(event.pointerId);event.preventDefault()});
 splitter.addEventListener('pointermove',event=>{if(!drag)return;pref.split=Math.min(.8,Math.max(.2,(event.clientX-drag.area.left)/drag.area.width));placeDocked()});
 splitter.addEventListener('pointerup',()=>{if(drag){drag=null;writePref(pref)}});
 splitter.addEventListener('keydown',event=>{const step=event.key==='ArrowLeft'?-.05:event.key==='ArrowRight'?.05:0;if(!step)return;event.preventDefault();pref.split=Math.min(.8,Math.max(.2,pref.split+step));placeDocked();writePref(pref)});
 if(viewport?.parentElement)new ResizeObserver(placeDocked).observe(viewport.parentElement);
 window.addEventListener('resize',placeDocked);

 // ---- State ------------------------------------------------------------------------------------------------------
 const target=()=>pref.layout==='window'?popupCanvas:canvas;
 function sync(){
  const open=pref.open,live=detachedGameViewActive();
  button.setAttribute('aria-pressed',String(open));button.classList.toggle('active',open);
  document.body.classList.toggle('detached-game-view',open);
  for(const [layout,b] of Object.entries(layoutButtons))b.setAttribute('aria-pressed',String(layout===pref.layout));
  const message=live?'':'Lancez Play : le jeu s’affiche ici par ses caméras, la Scène reste dans la vue principale.';
  idle.textContent=pref.layout==='window'?'Le jeu s’affiche dans la fenêtre séparée.':message;
  idle.hidden=pref.layout!=='window'&&live;canvas.hidden=pref.layout==='window'||!live;
  if(popupIdle){popupIdle.textContent=message;popupIdle.hidden=live}
  if(popupCanvas)popupCanvas.hidden=!live;
  // The window layout keeps a small panel in the editor to switch back; docked and floating show the game.
  panel.hidden=!open;panel.classList.toggle('game-view-docked',open&&pref.layout==='docked');
  panel.classList.toggle('game-view-focused',live&&playView.mode==='game');
  if(open&&pref.layout==='docked'){splitter.hidden=false;placeDocked()}else undock();
  detachedGameView.canvas=open?target():null;
 }
 function setLayout(layout){
  if(!GAME_VIEW_LAYOUTS.includes(layout))return false;
  if(layout==='window'&&!openPopup()){title.textContent='Jeu · fenêtre bloquée par le navigateur';return false}
  if(layout!=='window')closePopup();
  pref.layout=layout;title.textContent='Jeu';writePref(pref);sync();return true;
 }
 function setOpen(open){
  pref.open=!!open;detachedGameView.enabled=pref.open;
  if(!pref.open)closePopup();
  else if(pref.layout==='window'&&!openPopup())pref.layout='floating';
  writePref(pref);sync();
 }
 button.addEventListener('click',()=>setOpen(!pref.open));
 close.addEventListener('click',()=>setOpen(false));
 for(const [layout,b] of Object.entries(layoutButtons))b.addEventListener('click',()=>setLayout(layout));
 // Focus follows the click, as in Unity: the Game view drives the game, the main viewport edits.
 panel.addEventListener('pointerdown',event=>{if(event.target.closest?.('header'))return;if(detachedGameViewActive()&&setPlayView('game'))sync()},true);
 viewport?.addEventListener('pointerdown',()=>{if(detachedGameViewActive()&&setPlayView('scene'))sync()},true);
 for(const type of ['warlike:change','warlike:play-view'])document.addEventListener(type,sync);
 document.getElementById('play')?.addEventListener('click',()=>queueMicrotask(sync));
 window.addEventListener('pagehide',closePopup);
 // A separate browser window cannot be reopened without a click: after a reload it comes back floating.
 if(pref.layout==='window')pref.layout='floating';
 detachedGameView.enabled=pref.open;sync();
 return {panel,canvas,button,setOpen,setLayout,layout:()=>pref.layout,isOpen:()=>pref.open,popup:()=>popup};
}
