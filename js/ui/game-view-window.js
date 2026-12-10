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
import {detachedGameView,detachedGameViewActive,GAME_VIEW_ASPECTS,gameViewPointToScreen} from '../core/game-view-detached.js';
import {feedGamePointer} from '../core/pointer-state.js';
import {workspace} from '../core/workspaces.js';
import {activeSceneCamera} from '../core/scene-camera-3d.js';
import {activeSceneCamera2d} from '../core/scene-camera-2d.js';
import {setEditorAudioMuted} from '../core/audio.js';
import {runtimeProfiler} from '../core/runtime-profiler.js';
import {perfCounterStats,formatPerfCounter} from '../core/perf-counter.js';
import {view3d} from '../core/viewport-3d-shared.js';
import {makeWindowResizable} from './resizable-window.js';

export const GAME_VIEW_PREF_KEY='warlike.gameView.detached.v1';
export const GAME_VIEW_LAYOUTS=Object.freeze(['floating','docked','window']);
const ASPECTS=[...Object.keys(GAME_VIEW_ASPECTS),'custom'];
const toolbarDefaults={aspect:'free',width:1920,height:1080,scale:1,fit:true,maximizeOnPlay:false,mute:false,stats:false,gizmos:false};
const readPref=()=>{
 let v={};try{v=JSON.parse(localStorage.getItem(GAME_VIEW_PREF_KEY)||'{}')||{}}catch{}
 const view={...toolbarDefaults,...(v.view&&typeof v.view==='object'?v.view:{})};
 if(!ASPECTS.includes(view.aspect))view.aspect='free';
 view.width=Math.max(16,Math.min(8192,Math.round(Number(view.width)||1920)));view.height=Math.max(16,Math.min(8192,Math.round(Number(view.height)||1080)));
 view.scale=Math.max(1,Math.min(5,Number(view.scale)||1));for(const k of ['fit','maximizeOnPlay','mute','stats','gizmos'])view[k]=view[k]===true||(k==='fit'&&view[k]!==false);
 return {open:v.open===true,layout:GAME_VIEW_LAYOUTS.includes(v.layout)?v.layout:'floating',split:Number.isFinite(v.split)?Math.min(.8,Math.max(.2,v.split)):.5,view};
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
 '.game-view-toolbar{display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px;padding:4px 8px;font-size:12px;border-bottom:1px solid #2c3440}'+
 '.game-view-toolbar label{display:inline-flex;align-items:center;gap:4px;white-space:nowrap}'+
 '.game-view-toolbar select,.game-view-toolbar input[type=number]{max-width:9em}.game-view-toolbar input[type=number]{width:5.2em}'+
 '.game-view-warning{position:absolute;inset:auto 0 0 0;margin:0;padding:6px 10px;background:#4a2a12e6;color:#ffd9a8;font-size:12px;text-align:center}'+
 '.game-view-stats{position:absolute;top:6px;right:8px;margin:0;padding:4px 6px;background:#000a;color:#d7e3f0;font:11px/1.35 ui-monospace,monospace;white-space:pre;pointer-events:none}'+
 '.game-view-window.game-view-maximized{z-index:9700}'+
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
 const warning=document.createElement('p');warning.className='game-view-warning';warning.hidden=true;warning.setAttribute('role','status');
 const statsBox=document.createElement('p');statsBox.className='game-view-stats';statsBox.hidden=true;statsBox.setAttribute('aria-label','Statistiques de la vue Jeu');
 body.append(canvas,idle,warning,statsBox);
 // ---- Game view control bar (Unity) ------------------------------------------------------------------------------
 const bar=document.createElement('div');bar.className='game-view-toolbar';bar.setAttribute('role','toolbar');bar.setAttribute('aria-label','Contrôles de la vue Jeu');
 const field=(label,input)=>{const l=document.createElement('label');l.append(label,input);bar.append(l);return input};
 const check=(label,key,title)=>{const i=document.createElement('input');i.type='checkbox';i.dataset.setting=key;const l=field(label,i);l.parentElement.title=title;return i};
 const display=field('Display ',document.createElement('select'));display.dataset.setting='camera';display.setAttribute('aria-label','Caméra affichée dans la vue Jeu');
 const aspect=field('',document.createElement('select'));aspect.dataset.setting='aspect';aspect.setAttribute('aria-label','Format de la vue Jeu');
 for(const [value,text] of [['free','Free Aspect'],['16:9','16:9'],['16:10','16:10'],['4:3','4:3'],['21:9','21:9'],['custom','Résolution…']]){const o=document.createElement('option');o.value=value;o.textContent=text;aspect.append(o)}
 const resW=document.createElement('input'),resH=document.createElement('input');
 for(const [input,key,label] of [[resW,'width','Largeur'],[resH,'height','Hauteur']]){input.type='number';input.min='16';input.max='8192';input.step='1';input.dataset.setting=key;input.setAttribute('aria-label',label+' de la résolution')}
 const res=document.createElement('span');res.className='game-view-resolution';res.append(resW,'×',resH);bar.append(res);
 const fit=check('Fit ','fit','Ajuster l’image à la fenêtre');
 const scale=document.createElement('input');scale.type='range';scale.min='1';scale.max='5';scale.step='0.1';scale.dataset.setting='scale';scale.setAttribute('aria-label','Échelle de l’image');
 const scaleText=document.createElement('output');field('Scale ',scale).after(scaleText);
 const maximize=check('Maximize on Play ','maximizeOnPlay','Agrandir la vue Jeu à Play, la rendre à Stop');
 const mute=check('Mute Audio ','mute','Couper le son du jeu dans l’éditeur (le volume du projet ne change pas)');
 const stats=check('Stats ','stats','FPS, temps d’image, triangles et draw calls');
 const gizmos=check('Gizmos ','gizmos','Contours de sélection et repères de l’éditeur dans la vue Jeu');
 panel.append(header,bar,body);document.body.append(panel);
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
  popupCanvas.addEventListener('contextmenu',event=>event.preventDefault());bindGamePointer(popupCanvas,popup);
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

 // ---- Control bar ------------------------------------------------------------------------------------------------
 const view=pref.view,settings=detachedGameView.settings;
 const applyView=()=>{
  Object.assign(settings,{aspect:view.aspect,width:view.width,height:view.height,scale:view.scale,fit:view.fit,gizmos:view.gizmos});
  setEditorAudioMuted(view.mute&&pref.open);
  aspect.value=view.aspect;resW.value=String(view.width);resH.value=String(view.height);res.hidden=view.aspect!=='custom';
  fit.checked=view.fit;scale.value=String(view.scale);scale.disabled=view.fit;scaleText.value='×'+view.scale.toFixed(1);
  maximize.checked=view.maximizeOnPlay;mute.checked=view.mute;stats.checked=view.stats;gizmos.checked=view.gizmos;statsBox.hidden=!view.stats||!pref.open;
  if(view.fit||view.scale<=1){settings.panX=0;settings.panY=0}
 };
 const cameras=()=>workspace.mode==='3d'?state.entities.filter(o=>o.sceneCamera3d&&o.enabled!==false):state.entities.filter(o=>o.camera2d&&o.enabled!==false);
 const refreshDisplay=()=>{
  const list=cameras(),wanted=settings.cameraId,key=list.map(o=>o.id+':'+o.name).join('|')+'#'+wanted;
  if(display.dataset.key!==key){
   display.replaceChildren();const first=document.createElement('option');first.value='';first.textContent='Caméra du jeu';display.append(first);
   for(const o of list){const opt=document.createElement('option');opt.value=String(o.id);opt.textContent=o.name||('Caméra '+o.id);display.append(opt)}
   display.dataset.key=key;
  }
  if(wanted!=null&&!list.some(o=>o.id===wanted))settings.cameraId=null;
  display.value=settings.cameraId==null?'':String(settings.cameraId);
 };
 // No camera, no image (Unity « No cameras rendering »).
 // 3D: without a Scene Camera (and, in Play, without the follow camera of a player) the Game view would only
 // repeat the editor's orbit; 2D: without a Camera2D in Edit, the preview is the editor camera.
 const noCamera=()=>workspace.mode==='3d'?!activeSceneCamera(state.entities)&&!(state.playing&&view3d.followPlayer):!state.playing&&!activeSceneCamera2d(state.entities);
 const save=()=>{writePref(pref);applyView()};
 aspect.addEventListener('change',()=>{view.aspect=aspect.value;save()});
 for(const input of [resW,resH])input.addEventListener('change',()=>{view[input.dataset.setting]=Math.max(16,Math.min(8192,Math.round(Number(input.value)||16)));save()});
 fit.addEventListener('change',()=>{view.fit=fit.checked;save()});
 scale.addEventListener('input',()=>{view.scale=Number(scale.value);save()});
 maximize.addEventListener('change',()=>{view.maximizeOnPlay=maximize.checked;save()});
 mute.addEventListener('change',()=>{view.mute=mute.checked;save()});
 stats.addEventListener('change',()=>{view.stats=stats.checked;save()});
 gizmos.addEventListener('change',()=>{view.gizmos=gizmos.checked;save()});
 display.addEventListener('change',()=>{settings.cameraId=display.value===''?null:Number(display.value)});
 // Moving an enlarged image: drag with the middle button, or Alt + drag. The left and right buttons belong
 // to the game (clicks, RTS orders).
 let pan=null;
 const panGesture=event=>!view.fit&&view.scale>1&&(event.button===1||event.altKey);
 body.addEventListener('pointerdown',event=>{if(!panGesture(event))return;pan={x:event.clientX,y:event.clientY,panX:settings.panX,panY:settings.panY};body.setPointerCapture?.(event.pointerId);event.preventDefault()});
 body.addEventListener('pointermove',event=>{if(!pan)return;const k=Math.min(2,devicePixelRatio||1);settings.panX=pan.panX+(event.clientX-pan.x)*k;settings.panY=pan.panY+(event.clientY-pan.y)*k});
 body.addEventListener('pointerup',()=>{pan=null});body.addEventListener('contextmenu',event=>event.preventDefault());
 // ---- Game pointer: the real mouse position on the game's screen --------------------------------------------------
 // Converted through the crop to aspect, the black bars, the scale and the pan of the image (game-view-detached.js),
 // so Input.mousePosition and Camera.ScreenPointToRay see the same point as a click on the game itself.
 const toScreen=(event,element)=>{const r=element.getBoundingClientRect();return gameViewPointToScreen(event.clientX-r.left,event.clientY-r.top,{width:r.width,height:r.height})};
 const bindGamePointer=(element,win)=>{
  element.addEventListener('pointermove',event=>{if(!pan&&state.playing&&playView.mode==='game')feedGamePointer('move',toScreen(event,element),{dx:event.movementX,dy:event.movementY})});
  element.addEventListener('pointerdown',event=>{if(pan||panGesture(event)||!state.playing)return;if(setPlayView('game'))sync();const point=toScreen(event,element);if(point)feedGamePointer('down',point,{button:event.button})});
  win.addEventListener('pointerup',event=>{if(state.playing&&playView.mode==='game')feedGamePointer('up',null,{button:event.button})});
  element.addEventListener('wheel',event=>{if(state.playing&&playView.mode==='game')feedGamePointer('wheel',toScreen(event,element),{deltaY:event.deltaY})},{passive:true});
 };
 bindGamePointer(canvas,window);
 // Stats from the runtime profiler (3D images), else from the browser frames.
 let previous=null;const frames=[];
 const statTick=now=>{requestAnimationFrame(statTick);if(previous!=null){frames.push({frameMs:now-previous});if(frames.length>120)frames.shift()}previous=now;
  if(statsBox.hidden||(statTick.last&&now-statTick.last<500))return;statTick.last=now;
  const recent=runtimeProfiler.recent?.(120)||[],fresh=recent.length&&now-recent.at(-1).timestamp<1000&&workspace.mode==='3d';
  statsBox.textContent=formatPerfCounter(fresh?perfCounterStats(recent,{cull:view3d.lastCullStats}):perfCounterStats(frames)).join('\n');
 };
 requestAnimationFrame(statTick);
 // Maximize on Play: the Game view covers the central area during Play and gives it back at Stop.
 let wasPlaying=false;
 const syncMaximize=()=>{
  const on=pref.open&&view.maximizeOnPlay&&state.playing&&pref.layout!=='window';
  panel.classList.toggle('game-view-maximized',on);
  if(on){const area=viewport?.parentElement?.getBoundingClientRect(),k=zoom();if(area)Object.assign(panel.style,{left:area.left/k+'px',top:area.top/k+'px',width:area.width/k+'px',height:area.height/k+'px',right:'auto'})}
  else if(wasPlaying&&!state.playing&&pref.layout==='floating')for(const key of ['left','top','width','height','right'])panel.style.removeProperty(key);
  wasPlaying=state.playing;
 };

 // ---- State ------------------------------------------------------------------------------------------------------
 const target=()=>pref.layout==='window'?popupCanvas:canvas;
 function sync(){
  const open=pref.open,live=detachedGameViewActive();
  button.setAttribute('aria-pressed',String(open));button.classList.toggle('active',open);
  document.body.classList.toggle('detached-game-view',open);
  for(const [layout,b] of Object.entries(layoutButtons))b.setAttribute('aria-pressed',String(layout===pref.layout));
  const message=live?'':'Vue Jeu indisponible.';
  idle.textContent=pref.layout==='window'?'Le jeu s’affiche dans la fenêtre séparée.':message;
  idle.hidden=pref.layout!=='window'&&live;canvas.hidden=pref.layout==='window'||!live;
  if(popupIdle){popupIdle.textContent=message;popupIdle.hidden=live}
  if(popupCanvas)popupCanvas.hidden=!live;
  // The window layout keeps a small panel in the editor to switch back; docked and floating show the game.
  panel.hidden=!open;panel.classList.toggle('game-view-docked',open&&pref.layout==='docked');
  panel.classList.toggle('game-view-focused',live&&playView.mode==='game');
  if(open&&pref.layout==='docked'){splitter.hidden=false;placeDocked()}else undock();
  detachedGameView.canvas=open?target():null;
  refreshDisplay();applyView();
  const missing=open&&noCamera()&&settings.cameraId==null;warning.hidden=!missing;
  warning.textContent=missing?(workspace.mode==='3d'?'Aucune caméra de jeu ne produit d’image : ajoutez une Caméra de scène (ou un joueur suivi en Play).':'Aucune Camera2D : l’aperçu montre la caméra de l’éditeur.'):'';
  if(open)syncMaximize();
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
