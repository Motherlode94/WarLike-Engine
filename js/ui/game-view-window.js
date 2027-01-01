// The Game view (Unity): a window of the workspace docking (docking.js), placed like the Scene, never by a window
// manager of its own. Closed, it is the « Jeu » tab beside « Scène » (same tab group: the main view shows the game
// camera, Play is not started). Open, it is its own area: dragged by its tab beside the Scene, under it, in a side
// column, in a tab group, or floating (a voluntary drop outside the areas); dropped on the Scene's tab strip, it
// joins the Scene's tab group again. Tester gives it the focus; Arrêter gives back the tabs active before Play;
// Maximize on Play enlarges it over the workspace during Play only.
// Clicking a view gives it the focus, as in Unity: the Game view receives the keyboard and the game input,
// the main viewport the editor input. Editor preference only (open, layout, sizes): no project data.
import {browserViewStyle,createGameBrowserView} from './game-browser-view.js';
import {state} from '../core/state.js';
import {playView,setPlayView} from '../core/play-view.js';
import {detachedGameView,detachedGameViewActive,GAME_VIEW_ASPECTS,gameViewPointToScreen} from '../core/game-view-detached.js';
import {feedGamePointer} from '../core/pointer-state.js';
import {workspace} from '../core/workspaces.js';
import {cameraUsable,noGameCamera,NO_CAMERA_MESSAGE} from '../core/game-camera-source.js';
import {setEditorAudioMuted} from '../core/audio.js';
import {runtimeProfiler} from '../core/runtime-profiler.js';
import {perfCounterStats,formatPerfCounter} from '../core/perf-counter.js';
import {view3d} from '../core/viewport-3d-shared.js';
import {readGameDockPreference,DOCK_EDGES,GAME_DOCK_PREF_KEY} from './scene-game-dock.js';
import {openDockWindow,closeDockWindow,focusDockWindow,floatDockWindow,dockDockWindow,dockWindowState,startDockDrag,rememberDockTabs,restoreDockTabs,refreshDockLayout,toggleMaximizeScene} from './docking.js';

export const GAME_VIEW_PREF_KEY=GAME_DOCK_PREF_KEY;
export const GAME_VIEW_LAYOUTS=Object.freeze(['floating','docked']);
const ASPECTS=[...Object.keys(GAME_VIEW_ASPECTS),'custom'];
const toolbarDefaults={aspect:'free',width:1920,height:1080,scale:1,fit:true,maximizeOnPlay:false,browserOnPlay:false,mute:false,stats:false,gizmos:false};
const readPref=()=>{
 const v=readGameDockPreference(globalThis.localStorage);
 const view={...toolbarDefaults,...(v.view&&typeof v.view==='object'?v.view:{})};
 if(!ASPECTS.includes(view.aspect))view.aspect='free';
 view.width=Math.max(16,Math.min(8192,Math.round(Number(view.width)||1920)));view.height=Math.max(16,Math.min(8192,Math.round(Number(view.height)||1080)));
 view.scale=Math.max(1,Math.min(5,Number(view.scale)||1));for(const k of ['fit','maximizeOnPlay','browserOnPlay','mute','stats','gizmos'])view[k]=view[k]===true||(k==='fit'&&view[k]!==false);
 // A separate browser window (older « window » layout) is no longer offered: it opens docked.
 return {version:2,open:v.open===true,layout:GAME_VIEW_LAYOUTS.includes(v.layout)?v.layout:'docked',edge:DOCK_EDGES.includes(v.edge)?v.edge:'right',split:Number.isFinite(v.split)?Math.min(.8,Math.max(.2,v.split)):.5,view};
};
const writePref=pref=>{try{localStorage.setItem(GAME_VIEW_PREF_KEY,JSON.stringify(pref))}catch{}};
const GAME_WINDOW_CSS='.game-view-window.dock-panel:not(.floating-panel){position:relative!important;inset:auto!important;left:auto!important;top:auto!important;right:auto!important;bottom:auto!important;width:auto!important;height:auto!important;max-width:none!important;max-height:none!important;min-width:0!important;min-height:0!important;z-index:auto!important;resize:none!important;box-shadow:none!important;border-radius:0!important}'+
 '.game-view-window.dock-panel{display:flex;flex-direction:column}';

const STYLE='.game-view-window{left:auto;right:24px;top:96px;width:min(560px,46vw);height:min(360px,46vh)}'+
 '.game-view-window>header.game-view-tabstrip{display:flex;align-items:flex-end;gap:0;height:24px;min-height:24px;padding:0 2px 0 0;cursor:move;background:var(--wl-theme-panel-dark,#1e2329);border-bottom:1px solid #2c3440}'+
 '.game-view-tab{align-self:stretch;display:flex;align-items:center;padding:0 12px;font-size:12px;white-space:nowrap;cursor:grab;background:var(--wl-theme-panel,#2a3038);border:1px solid #2c3440;border-bottom:none;border-top:2px solid #4fa3ff}'+
 '.game-view-tab-spacer{flex:1;align-self:stretch}'+
 '.game-view-tab-menu{position:relative;align-self:center}.game-view-tab-menu>summary{list-style:none;cursor:pointer;padding:0 6px;font-size:13px;line-height:20px}'+
 '.game-view-tab-menu>summary::-webkit-details-marker{display:none}'+
 '.game-view-tab-menu>.game-view-layout{position:absolute;right:0;top:100%;z-index:600;min-width:240px;padding:4px;display:grid;gap:2px;background:var(--wl-theme-panel,#333);border:1px solid var(--wl-theme-border,#59616b)}'+
 '.game-view-tab-menu:not([open])>.game-view-layout{display:none}.game-view-layout button{text-align:left;white-space:nowrap}'+
 '.game-view-window .game-view-layout button[aria-pressed=true]::before{content:"✓ "}'+
 '.game-view-window .window-size-button{align-self:center}'+
 '.game-view-window .game-view-body{position:relative;flex:1;min-height:0;background:#000;display:flex;align-items:center;justify-content:center}'+
 '.game-view-window .game-view-canvas{position:absolute;inset:0;width:100%;height:100%;display:block}'+
 '.game-view-window .game-view-idle{margin:0;padding:16px;max-width:34em;text-align:center;color:#b8c4be;font-size:13px}'+
 '.game-view-window.game-view-focused{outline:2px solid #4fa3ff;outline-offset:-2px}'+
 '.scene-game-dock{display:grid;min-width:0;min-height:0;overflow:hidden;position:relative;grid-template-columns:minmax(0,var(--scene-game-first,1fr)) 5px minmax(0,1fr);grid-template-rows:minmax(0,1fr)}'+
 '.scene-game-dock[data-axis=y]{grid-template-columns:minmax(0,1fr);grid-template-rows:minmax(0,var(--scene-game-first,1fr)) 5px minmax(0,1fr)}'+
 '.scene-game-dock>#viewport{width:100%!important;height:100%!important;min-width:0!important;min-height:0!important;max-width:none!important;max-height:none!important;margin:0!important}'+
 '.scene-game-dock>.game-view-window.game-view-docked{position:relative!important;inset:auto!important;width:100%!important;height:100%!important;min-width:0!important;min-height:0!important;max-width:none!important;max-height:none!important;border-radius:0;box-shadow:none;z-index:1;overflow:hidden}'+
 '.game-view-window.game-view-docked>header{cursor:default}'+
 '.scene-game-dock.game-dock-maximized{grid-template-columns:minmax(0,1fr);grid-template-rows:minmax(0,1fr)}'+
 '.scene-game-dock.game-dock-maximized>#viewport,.scene-game-dock.game-dock-maximized>.game-view-docked{grid-area:1/1}'+
 '.scene-game-dock.game-dock-maximized>.game-view-splitter{display:none!important}'+
 '.game-view-splitter{position:relative;min-width:0;min-height:0;cursor:col-resize;background:var(--wl-theme-border,#59616b);touch-action:none}'+
 '.game-view-splitter[aria-orientation=horizontal]{cursor:row-resize}'+
 '.game-view-splitter[hidden]{display:none!important}'+
 '.scene-game-dock .game-view-toolbar{flex:none}'+
 '.compact-workspace[data-compact-panel=scene] .scene-game-dock{flex:1;min-height:0}'+
 '.game-dock-menu{position:relative;flex:none}.game-dock-menu>summary{cursor:pointer;white-space:nowrap;list-style:none;padding:3px 6px;border:1px solid var(--wl-theme-border,#59616b);border-radius:3px;font-size:11px}'+
 '.game-dock-menu>div{position:absolute;right:0;top:100%;z-index:500;min-width:180px;padding:4px;display:grid;gap:2px;background:var(--wl-theme-panel,#333);border:1px solid var(--wl-theme-border,#59616b)}'+
 'body.reference-engine:not(.hub-open) .scene-actions>#gameDockMenu{display:block!important;visibility:visible!important;flex:none}'+
 'body.reference-engine:not(.hub-open) #gameDockMenu>summary{display:block!important;visibility:visible!important}'+
 '.game-dock-menu:not([open])>div{display:none}.game-dock-menu button{text-align:left;white-space:nowrap}'+
 '.scene-game-drag-target{outline:2px solid #4fa3ff;outline-offset:-2px}'+
 'body.scene-game-tab-drag :is(#leftSplitter,#rightSplitter,#projectSplitter,.scene-game-dock>.game-view-splitter){pointer-events:none!important}'+
 '.game-view-splitter:hover,.game-view-splitter:focus{background:#4fa3ff66}'+
 '.game-view-detach[aria-pressed=true]{color:#fff}'+
 // Unity's Game view bar: one thin row under the tab (scrolls sideways when the area is narrow, never wraps).
 '.game-view-toolbar{display:flex;flex-wrap:nowrap;align-items:center;gap:8px;height:24px;min-height:24px;padding:0 6px;font-size:11px;border-bottom:1px solid #2c3440;overflow-x:auto;overflow-y:hidden;scrollbar-width:thin}'+
 '.game-view-toolbar>*{flex:none}'+
 '.game-view-toolbar label{display:inline-flex;align-items:center;gap:3px;white-space:nowrap}'+
 '.game-view-toolbar select{height:20px;font-size:11px;padding:0 2px;max-width:9.5em}.game-view-toolbar input[type=number]{width:4.6em;height:20px;font-size:11px}'+
 '.game-view-toolbar input[type=range]{width:64px}.game-view-toolbar input[type=checkbox]{margin:0}'+
 '.game-view-warning{position:absolute;inset:auto 0 0 0;margin:0;padding:6px 10px;background:#4a2a12e6;color:#ffd9a8;font-size:12px;text-align:center}'+
 '.game-view-stats{position:absolute;top:6px;right:8px;margin:0;padding:4px 6px;background:#000a;color:#d7e3f0;font:11px/1.35 ui-monospace,monospace;white-space:pre;pointer-events:none}'+
 '.game-view-window.game-view-maximized{z-index:9700}'+
 // The Hub stays on top: the Game view waits behind it (it never covers the Hub's buttons).
 'body.hub-open .game-view-window,body.hub-open .game-view-splitter{display:none!important}';

export function initGameViewWindow({viewport=document.getElementById('viewport'),anchor=document.getElementById('gameTab')}={}){
 if(document.getElementById('gameViewWindow'))return null;
 const pref=readPref();
 const style=document.createElement('style');style.id='gameViewWindowStyle';style.textContent=STYLE+GAME_WINDOW_CSS+browserViewStyle;document.head.append(style);
 const panel=document.createElement('section');panel.id='gameViewWindow';panel.className='creative-window game-view-window';panel.hidden=true;
 panel.setAttribute('role','region');panel.setAttribute('aria-label','Vue Jeu');
 // Unity: the Game view is a tab in its own area. Its strip holds the « Jeu » tab (dragged to dock it elsewhere,
 // or back onto the Scene tab strip to stack the two views again) and the tab's « ⋮ » menu; no extra title bar.
 const header=document.createElement('header');header.className='game-view-tabstrip';header.setAttribute('role','tablist');header.setAttribute('aria-label','Onglets de la zone Jeu');
 const title=document.createElement('span');title.id='gameViewTab';title.className='game-view-tab active';title.textContent='Jeu';title.setAttribute('role','tab');title.setAttribute('aria-selected','true');title.tabIndex=0;
const actions=document.createElement('span');actions.className='dock-title-actions';
 const spacer=document.createElement('span');spacer.className='game-view-tab-spacer';
 header.append(title,spacer,actions);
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
 header.dataset.dockHandle='game';
 const sceneTab=document.getElementById('sceneTab');
 // « Ancrage ▾ » (Window › Game): open the Game view beside the Scene, under it, or floating; or join the tabs.
 const menu=document.createElement('details');menu.id='gameDockMenu';menu.className='game-dock-menu';
 const summary=document.createElement('summary');summary.textContent='Ancrage ▾';summary.title='Disposition des vues Scène et Jeu';
 const menuBody=document.createElement('div');menu.append(summary,menuBody);
 const button=document.createElement('button');button.type='button';button.id='gameViewDetach';
 button.textContent='Afficher les deux vues';button.title='Ancrer ou réunir les vues Scène et Jeu';menuBody.append(button);
 const addAction=(label,action)=>{const item=document.createElement('button');item.type='button';item.textContent=label;item.addEventListener('click',()=>{action();menu.open=false});menuBody.append(item);return item};
 const browserView=createGameBrowserView(viewport,summary,sync);
 addAction('Jeu dans le navigateur',()=>browserView.open()).id='gameBrowserOpen';
 addAction('Jeu en plein écran',()=>browserView.open(true)).id='gameBrowserFullscreen';
 const autoBrowser=addAction('Ajuster au navigateur à Play',()=>{
  view.browserOnPlay=!view.browserOnPlay;save();
 });
 autoBrowser.id='gameBrowserAuto';
 addAction('Réunir les onglets',()=>setOpen(false));
 for(const [edge,label] of [['left','Jeu à gauche'],['right','Jeu à droite'],['bottom','Jeu en bas']]){
  const item=addAction(label,()=>dockAt(edge));item.dataset.dockEdge=edge;
 }
 addAction('Fenêtre flottante',()=>setLayout('floating')).dataset.layout='floating';
 (document.querySelector('.scene-actions')||anchor?.parentElement)?.append(menu);
 document.addEventListener('pointerdown',e=>{if(menu.open&&!menu.contains(e.target))menu.open=false},true);
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&menu.open){menu.open=false;summary.focus()}});
 const zoom=()=>parseFloat(getComputedStyle(document.body).zoom)||1;
 // Unity: the « Jeu » tab dragged out of the Scene's tab strip becomes the Game window, under the pointer.
 let press=null;
 anchor?.addEventListener('pointerdown',e=>{if(e.button===0)press={id:e.pointerId,x:e.clientX,y:e.clientY}});
 window.addEventListener('pointermove',e=>{
  if(!press||press.id!==e.pointerId)return;
  const strip=anchor.parentElement?.getBoundingClientRect();
  const out=strip?(e.clientY<strip.top-6||e.clientY>strip.bottom+10):Math.abs(e.clientY-press.y)>18;
  if(!out&&Math.hypot(e.clientX-press.x,e.clientY-press.y)<140)return;
  press=null;
  const k=zoom(),width=Math.round(Math.min(640,innerWidth/k*.45)),height=Math.round(Math.min(400,innerHeight/k*.45));
  pendingPlace={float:{x:Math.max(8,e.clientX/k-60),y:Math.max(35,e.clientY/k-12),width,height}};
  setOpen(true);startDockDrag('game',e);
 });
 window.addEventListener('pointerup',()=>{press=null});
 document.addEventListener('warlike:layout-reset',()=>setOpen(false));
 // ---- Control bar ------------------------------------------------------------------------------------------------
 const view=pref.view,settings=detachedGameView.settings;
 const applyView=()=>{
  autoBrowser.setAttribute('aria-pressed',String(view.browserOnPlay));
  Object.assign(settings,{aspect:view.aspect,width:view.width,height:view.height,scale:view.scale,fit:view.fit,gizmos:view.gizmos});
  setEditorAudioMuted(view.mute&&pref.open);
  aspect.value=view.aspect;resW.value=String(view.width);resH.value=String(view.height);res.hidden=view.aspect!=='custom';
  fit.checked=view.fit;scale.value=String(view.scale);scale.disabled=view.fit;scaleText.value='×'+view.scale.toFixed(1);
  maximize.checked=view.maximizeOnPlay;mute.checked=view.mute;stats.checked=view.stats;gizmos.checked=view.gizmos;statsBox.hidden=!view.stats||!pref.open;
  if(view.fit||view.scale<=1){settings.panX=0;settings.panY=0}
 };
 const cameras=()=>state.entities.filter(o=>cameraUsable(o,workspace.mode==='3d'?'3d':'2d'));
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
 // No camera, no image (Unity « No cameras rendering »): the Game view goes black and says « Aucune caméra active » (game-camera-source.js).
 const noCamera=()=>settings.cameraId==null&&noGameCamera();
 const save=()=>{writePref(pref);applyView()};
 aspect.addEventListener('change',()=>{view.aspect=aspect.value;save()});
 for(const input of [resW,resH])input.addEventListener('change',()=>{view[input.dataset.setting]=Math.max(16,Math.min(8192,Math.round(Number(input.value)||16)));save()});
 fit.addEventListener('change',()=>{view.fit=fit.checked;save()});
 scale.addEventListener('input',()=>{view.scale=Number(scale.value);save()});
 maximize.addEventListener('change',()=>{view.maximizeOnPlay=maximize.checked;save();syncMaximize()});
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
 // Maximize on Play (Unity): during Play only, the Game view covers the workspace (or, joined with the Scene, the
 // Scene area takes the workspace); unchecked or at Stop, everything comes back at once, nothing left over the
 // other windows.
 const maximizeKeys=['position','left','top','width','height','right','bottom','z-index','max-width','max-height'];
 const maximizedBy={window:false,scene:false};
 const syncMaximize=()=>{
  const on=pref.open!==undefined&&view.maximizeOnPlay&&state.playing;
  const windowOn=on&&pref.open;
  panel.classList.toggle('game-view-maximized',windowOn);
  if(windowOn)panel.dataset.dockPresentation='maximized';else delete panel.dataset.dockPresentation;
  if(windowOn){
   const ws=document.querySelector('.workspace')?.getBoundingClientRect(),k=zoom();
   if(ws)for(const [key,value] of Object.entries({position:'fixed',left:ws.left/k+'px',top:ws.top/k+'px',width:ws.width/k+'px',height:ws.height/k+'px',right:'auto',bottom:'auto','z-index':'9700','max-width':'none','max-height':'none'})){
    if(panel.style.getPropertyValue(key)!==value||panel.style.getPropertyPriority(key)!=='important')panel.style.setProperty(key,value,'important');
   }
   maximizedBy.window=true;
  }else if(maximizedBy.window){maximizedBy.window=false;for(const key of maximizeKeys)panel.style.removeProperty(key);refreshDockLayout()}
  const sceneOn=on&&!pref.open;
  if(sceneOn&&!maximizedBy.scene){maximizedBy.scene=true;toggleMaximizeScene(true)}
  else if(!sceneOn&&maximizedBy.scene){maximizedBy.scene=false;toggleMaximizeScene(false)}
 };

 // ---- State ------------------------------------------------------------------------------------------------------
 const target=()=>canvas;
 let pendingPlace=null,playTabs=null,wasPlaying=state.playing===true;
 function sync(){
  const enterBrowser=state.playing&&!wasPlaying&&view.browserOnPlay;
  const open=pref.open;detachedGameView.canvas=open?target():null;const live=detachedGameViewActive();
  button.setAttribute('aria-pressed',String(open));button.classList.toggle('active',open);button.textContent=open?'Réunir Scène et Jeu':'Afficher les deux vues';
  document.body.classList.toggle('detached-game-view',open);
  const message=live?'':'Vue Jeu indisponible.';
  idle.textContent=message;idle.hidden=live;canvas.hidden=!live;
  // The docking places the window (docked, split, stacked or floating); closed, it keeps its place for next time.
  if(open){openDockWindow('game',panel,{onClose:()=>setOpen(false),place:pendingPlace||undefined,firstEdge:pref.edge});pendingPlace=null}else closeDockWindow('game');
  panel.hidden=!open;panel.classList.toggle('game-view-docked',open&&!dockWindowState('game').floating);
  // One « Jeu » tab only (Unity): while the Game view has its own area, its tab lives there, not in the Scene strip.
  if(anchor)anchor.hidden=open;
  panel.classList.toggle('game-view-focused',live&&playView.mode==='game');
  // Tester gives the Game view the focus; Arrêter gives back the tabs that were active before Play.
  if(state.playing&&!wasPlaying){playTabs=rememberDockTabs();if(open)focusDockWindow('game')}
  else if(!state.playing&&wasPlaying){restoreDockTabs(playTabs);playTabs=null}
  wasPlaying=state.playing===true;
  detachedGameView.canvas=open?target():null;
  refreshDisplay();applyView();
  const missing=open&&noCamera();warning.hidden=!missing;
  warning.textContent=missing?NO_CAMERA_MESSAGE+' : ajoutez une caméra de scène (ou activez-en une).':'';
  syncMaximize();
  browserView.sync();
  if(enterBrowser)browserView.open();
 }
 function setLayout(layout){
  if(!GAME_VIEW_LAYOUTS.includes(layout))return false;
  pref.layout=layout;writePref(pref);
  // Floating by request: inside the Scene's area, never over the Inspector or the Hierarchy.
  const sceneBounds=()=>{const k=zoom(),r=document.getElementById('scenePanel')?.getBoundingClientRect();if(!r||r.width<50)return {x:240,y:120,width:560,height:360};const width=Math.round(r.width/k*.5),height=Math.round(r.height/k*.55);return {x:Math.round(r.right/k-width-16),y:Math.round(r.top/k+40),width,height}};
  if(!pref.open){if(layout==='floating')pendingPlace={float:sceneBounds()};setOpen(true)}
  else if(layout==='floating'){floatDockWindow('game');const b=sceneBounds();floatDockWindow('game',b)}else dockDockWindow('game');
  sync();return true;
 }
 function setOpen(open){
  browserView.close();
  pref.open=!!open;detachedGameView.enabled=pref.open;
  writePref(pref);sync();
 }
 function dockAt(edge){pref.edge=edge;pref.layout='docked';writePref(pref);if(pref.open){dockDockWindow('game',edge);sync()}else{pendingPlace={edge};setOpen(true)}}
 button.addEventListener('click',()=>{setOpen(!pref.open);menu.open=false});
 // Focus follows the click, as in Unity: the Game view drives the game, the main viewport edits.
 title.addEventListener('click',()=>{if(detachedGameViewActive()&&setPlayView('game'))sync()});
 panel.addEventListener('pointerdown',event=>{if(event.target.closest?.('header'))return;if(detachedGameViewActive()&&setPlayView('game'))sync()},true);
 viewport?.addEventListener('pointerdown',()=>{if(detachedGameViewActive()&&setPlayView('scene'))sync()},true);
 for(const type of ['warlike:change','warlike:play-view'])document.addEventListener(type,sync);
 document.getElementById('play')?.addEventListener('click',()=>queueMicrotask(sync));
 window.addEventListener('resize',syncMaximize);
 detachedGameView.enabled=pref.open;sync();
 return {panel,canvas,button,setOpen,setLayout,layout:()=>dockWindowState('game').floating?'floating':'docked',isOpen:()=>pref.open,popup:()=>null};
}
