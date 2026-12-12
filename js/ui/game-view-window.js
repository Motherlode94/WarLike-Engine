// Scene/Game docking: the existing Game renderer can share the central editor area or detach explicitly.
// The main viewport stays the Scene view (editor camera, selection, gizmos); the Game view shows the game
// through its cameras while it plays. Three layouts, chosen in the « ⋮ » menu of the Game view's tab (or by dragging the tab):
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
import {makeWindowResizable,bindPanelSplitter} from './resizable-window.js';
import {readGameDockPreference,dockDropEdge,oppositeDockEdge,DOCK_EDGES,GAME_DOCK_PREF_KEY} from './scene-game-dock.js';

export const GAME_VIEW_PREF_KEY=GAME_DOCK_PREF_KEY;
export const GAME_VIEW_LAYOUTS=Object.freeze(['floating','docked','window']);
const ASPECTS=[...Object.keys(GAME_VIEW_ASPECTS),'custom'];
const toolbarDefaults={aspect:'free',width:1920,height:1080,scale:1,fit:true,maximizeOnPlay:false,mute:false,stats:false,gizmos:false};
const readPref=()=>{
 const v=readGameDockPreference(globalThis.localStorage);
 const view={...toolbarDefaults,...(v.view&&typeof v.view==='object'?v.view:{})};
 if(!ASPECTS.includes(view.aspect))view.aspect='free';
 view.width=Math.max(16,Math.min(8192,Math.round(Number(view.width)||1920)));view.height=Math.max(16,Math.min(8192,Math.round(Number(view.height)||1080)));
 view.scale=Math.max(1,Math.min(5,Number(view.scale)||1));for(const k of ['fit','maximizeOnPlay','mute','stats','gizmos'])view[k]=view[k]===true||(k==='fit'&&view[k]!==false);
 return {version:2,open:v.open===true,layout:GAME_VIEW_LAYOUTS.includes(v.layout)?v.layout:'docked',edge:DOCK_EDGES.includes(v.edge)?v.edge:'right',split:Number.isFinite(v.split)?Math.min(.8,Math.max(.2,v.split)):.5,view};
};
const writePref=pref=>{try{localStorage.setItem(GAME_VIEW_PREF_KEY,JSON.stringify(pref))}catch{}};
const LABELS={floating:'Fenêtre flottante',docked:'Ancrer à côté de la Scène',window:'Ouvrir dans une fenêtre séparée (autre écran)'};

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
 const style=document.createElement('style');style.id='gameViewWindowStyle';style.textContent=STYLE;document.head.append(style);
 const panel=document.createElement('section');panel.id='gameViewWindow';panel.className='creative-window game-view-window';panel.hidden=true;
 panel.setAttribute('role','region');panel.setAttribute('aria-label','Vue Jeu');
 // Unity: the Game view is a tab in its own area. Its strip holds the « Jeu » tab (dragged to dock it elsewhere,
 // or back onto the Scene tab strip to stack the two views again) and the tab's « ⋮ » menu; no extra title bar.
 const header=document.createElement('header');header.className='game-view-tabstrip';header.setAttribute('role','tablist');header.setAttribute('aria-label','Onglets de la zone Jeu');
 const title=document.createElement('span');title.id='gameViewTab';title.className='game-view-tab active';title.textContent='Jeu';title.setAttribute('role','tab');title.setAttribute('aria-selected','true');title.tabIndex=0;
 const tabMenu=document.createElement('details');tabMenu.className='game-view-tab-menu';
 const tabMenuButton=document.createElement('summary');tabMenuButton.textContent='⋮';tabMenuButton.title='Options de l’onglet Jeu';tabMenuButton.setAttribute('aria-label','Options de l’onglet Jeu');
 const layoutBar=document.createElement('div');layoutBar.className='game-view-layout';layoutBar.setAttribute('role','menu');layoutBar.setAttribute('aria-label','Disposition de la vue Jeu');
 tabMenu.append(tabMenuButton,layoutBar);
 const layoutButtons={};
 for(const layout of GAME_VIEW_LAYOUTS){const b=document.createElement('button');b.type='button';b.dataset.layout=layout;b.setAttribute('role','menuitemradio');b.textContent=LABELS[layout];layoutButtons[layout]=b;layoutBar.append(b)}
 const close=document.createElement('button');close.type='button';close.className='game-view-close-tab';close.setAttribute('role','menuitem');close.textContent='Fermer l’onglet (réunir avec la Scène)';close.setAttribute('aria-label','Réancrer Jeu en onglet');layoutBar.append(close);
 const spacer=document.createElement('span');spacer.className='game-view-tab-spacer';
 header.append(title,spacer,tabMenu);
 // Right click on the tab opens the same menu, as in Unity.
 title.addEventListener('contextmenu',e=>{e.preventDefault();tabMenu.open=true});
 for(const item of layoutBar.querySelectorAll('button'))item.addEventListener('click',()=>{tabMenu.open=false});
 document.addEventListener('pointerdown',e=>{if(tabMenu.open&&!tabMenu.contains(e.target))tabMenu.open=false},true);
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
 const center=viewport?.parentElement;
 const area=document.createElement('div');area.id='sceneGameDock';area.className='scene-game-dock';
 const splitters={};
 for(const axis of ['x','y']){
  const el=document.createElement('div');el.className='game-view-splitter';el.hidden=true;el.tabIndex=0;
  el.setAttribute('role','separator');el.setAttribute('aria-orientation',axis==='x'?'vertical':'horizontal');
  el.setAttribute('aria-label','Redimensionner les vues Scène et Jeu');splitters[axis]=el;
 }
 const menu=document.createElement('details');menu.id='gameDockMenu';menu.className='game-dock-menu';
 const summary=document.createElement('summary');summary.textContent='Ancrage ▾';summary.title='Disposition des vues Scène et Jeu';
 const menuBody=document.createElement('div');menu.append(summary,menuBody);
 const button=document.createElement('button');button.type='button';button.id='gameViewDetach';
 button.textContent='Afficher les deux vues';button.title='Ancrer ou réunir les vues Scène et Jeu';menuBody.append(button);
 const addAction=(label,action)=>{const item=document.createElement('button');item.type='button';item.textContent=label;item.addEventListener('click',()=>{action();menu.open=false});menuBody.append(item);return item};
 addAction('Réunir les onglets',()=>setOpen(false));
 for(const [edge,label] of [['left','Jeu à gauche'],['right','Jeu à droite'],['top','Jeu en haut'],['bottom','Jeu en bas']]){
  const item=addAction(label,()=>dockAt(edge));item.dataset.dockEdge=edge;
 }
 addAction('Détacher la vue Jeu',()=>openInLayout('floating'));
 addAction('Ouvrir sur un autre écran',()=>openInLayout('window'));
 (document.querySelector('.scene-actions')||anchor?.parentElement)?.append(menu);
 document.addEventListener('pointerdown',e=>{if(menu.open&&!menu.contains(e.target))menu.open=false},true);
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&menu.open){menu.open=false;summary.focus()}});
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
  popup.addEventListener('pagehide',()=>{if(pref.layout==='window'){popup=null;popupCanvas=null;popupIdle=null;setLayout('docked')}});
  return true;
 }
 function closePopup(){const p=popup;popup=null;popupCanvas=null;popupIdle=null;try{if(p&&!p.closed)p.close()}catch{}}

 // ---- In-flow central dock: reuse the same panel and the editor's splitter infrastructure -----------------------
 const zoom=()=>parseFloat(getComputedStyle(document.body).zoom)||1;
 const axis=()=>['top','bottom'].includes(pref.edge)?'y':'x';
 const firstIsGame=()=>['left','top'].includes(pref.edge);
 const extent=which=>Math.max(1,which==='x'?area.clientWidth:area.clientHeight);
 const clearBounds=()=>{for(const key of ['left','top','width','height','right','bottom','min-width','min-height','max-width','max-height'])panel.style.removeProperty(key)};
 const controls={};
 for(const [which,handle] of Object.entries(splitters)){
  controls[which]=bindPanelSplitter(handle,{axis:which,getValue:()=>pref.split*extent(which),setValue:v=>{pref.split=Math.min(.8,Math.max(.2,v/extent(which)));area.style.setProperty('--scene-game-first',`calc(${pref.split*100}% - 2.5px)`)},getLimits:()=>({min:extent(which)*.2,max:extent(which)*.8}),defaultValue:0,onEnd:()=>writePref(pref)});
  // A double click restores half of the available space, not a hard-coded pixel size.
  handle.addEventListener('dblclick',()=>{pref.split=.5;placeDocked();writePref(pref)});
 }
 function placeDocked(){
  if(!(pref.open&&pref.layout==='docked')||!viewport||!center)return;
  // The Scene window can move (UI.DOCK): the Scene's current host, not the one seen at start-up.
  if(!area.isConnected){clearBounds();viewport.parentElement.insertBefore(area,viewport);area.append(viewport)}
  const which=axis(),handle=splitters[which],first=firstIsGame()?panel:viewport,last=firstIsGame()?viewport:panel;
  area.dataset.axis=which;area.dataset.edge=pref.edge;
  area.style.setProperty('--scene-game-first',`calc(${pref.split*100}% - 2.5px)`);
  if(area.children.length!==3||area.children[0]!==first||area.children[1]!==handle||area.children[2]!==last)area.replaceChildren(first,handle,last);
  for(const [key,el] of Object.entries(splitters))el.hidden=key!==which;
  controls[which].refresh();
 }
 function undock(){
  if(!area.isConnected)return;
  area.parentElement.insertBefore(viewport,area);document.body.append(panel);area.remove();area.classList.remove('game-dock-maximized');clearBounds();
  for(const el of Object.values(splitters))el.hidden=true;
 }
 if(center)new ResizeObserver(()=>{if(area.isConnected)controls[axis()].refresh()}).observe(center);
 const sceneTab=document.getElementById('sceneTab');
 let dragged=null;
 const finishDockDrag=()=>{
  dragged=null;document.body.classList.remove('scene-game-tab-drag');
  viewport?.classList.remove('scene-game-drag-target');area.classList.remove('scene-game-drag-target');anchor?.parentElement?.classList.remove('scene-game-drag-target');
 };
 const dragSource=(element,kind)=>{
  if(!element)return;element.draggable=true;element.title='Glisser vers un bord pour ancrer, au centre pour réunir les onglets';
  element.addEventListener('dragstart',e=>{dragged=kind;document.body.classList.add('scene-game-tab-drag');e.dataTransfer.setData('application/x-warlike-dock',kind);e.dataTransfer.effectAllowed='move'});
  element.addEventListener('dragend',finishDockDrag);
 };
 // The Scene tab is dragged by the workspace docking (UI.DOCK): the Scene window moves like any other window.
 dragSource(anchor,'game');dragSource(title,'game');
 const dragTarget=element=>{
  element?.addEventListener('dragover',e=>{if(!dragged)return;e.preventDefault();e.dataTransfer.dropEffect='move';element.classList.add('scene-game-drag-target')});
  element?.addEventListener('dragleave',()=>element.classList.remove('scene-game-drag-target'));
  element?.addEventListener('drop',e=>{
   if(!dragged)return;e.preventDefault();e.stopPropagation();
   const rect=(area.isConnected?area:viewport).getBoundingClientRect();
   const edge=dockDropEdge(rect,e.clientX,e.clientY),kind=dragged;finishDockDrag();
   if(edge==='tabs'){setOpen(false);(kind==='game'?anchor:sceneTab)?.click()}
   else dockAt(kind==='game'?edge:oppositeDockEdge(edge));
  });
 };
 dragTarget(viewport);dragTarget(area);dragTarget(anchor?.parentElement);
 // Dropping directly on the tab strip always reunites the views.
 anchor?.parentElement?.addEventListener('drop',e=>{if(!dragged)return;e.preventDefault();const kind=dragged;finishDockDrag();setOpen(false);(kind==='game'?anchor:sceneTab)?.click()},true);
 document.addEventListener('dragend',finishDockDrag);
 document.addEventListener('drop',finishDockDrag);
 window.addEventListener('blur',finishDockDrag);
 document.addEventListener('warlike:layout-reset',()=>{finishDockDrag();pref.edge='right';pref.split=.5;pref.layout='docked';setOpen(false)});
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
 // Maximize on Play is a temporary presentation state, not a new floating window preference.
 // Save inline geometry (including priorities from makeWindowResizable) exactly once.
 // Restore on ANY exit from automatic maximize, including unchecking during Play, Stop, close and redock.
 const maximizeKeys=['left','top','width','height','right','bottom'];
 let floatingRestore=null;
 const restoreFloatingBounds=()=>{
  if(!floatingRestore)return;
  const previous=floatingRestore;floatingRestore=null;
  for(const [key,value,priority] of previous){
   if(value)panel.style.setProperty(key,value,priority);else panel.style.removeProperty(key);
  }
 };
 const syncMaximize=()=>{
  const on=pref.open&&view.maximizeOnPlay&&state.playing&&pref.layout!=='window';
  const floating=on&&pref.layout==='floating';
  if(!floating)restoreFloatingBounds();
  panel.classList.toggle('game-view-maximized',on);
  area.classList.toggle('game-dock-maximized',on&&pref.layout==='docked');
  if(floating){
   const bounds=center?.getBoundingClientRect(),k=zoom();
   if(bounds){
    if(!floatingRestore)floatingRestore=maximizeKeys.map(key=>[key,panel.style.getPropertyValue(key),panel.style.getPropertyPriority(key)]);
    for(const [key,value] of Object.entries({left:bounds.left/k+'px',top:bounds.top/k+'px',width:bounds.width/k+'px',height:bounds.height/k+'px',right:'auto',bottom:'auto'})){
     if(panel.style.getPropertyValue(key)!==value||panel.style.getPropertyPriority(key)!=='important')panel.style.setProperty(key,value,'important');
    }
   }
  }
 };

 // ---- State ------------------------------------------------------------------------------------------------------
 const target=()=>pref.layout==='window'?popupCanvas:canvas;
 function sync(){
  const open=pref.open,live=detachedGameViewActive();
  button.setAttribute('aria-pressed',String(open));button.classList.toggle('active',open);button.textContent=open?'Réunir Scène et Jeu':'Afficher les deux vues';
  document.body.classList.toggle('detached-game-view',open);
  for(const [layout,b] of Object.entries(layoutButtons))b.setAttribute('aria-pressed',String(layout===pref.layout));
  const message=live?'':'Vue Jeu indisponible.';
  idle.textContent=pref.layout==='window'?'Le jeu s’affiche dans la fenêtre séparée.':message;
  idle.hidden=pref.layout!=='window'&&live;canvas.hidden=pref.layout==='window'||!live;
  if(popupIdle){popupIdle.textContent=message;popupIdle.hidden=live}
  if(popupCanvas)popupCanvas.hidden=!live;
  // The window layout keeps a small panel in the editor to switch back; docked and floating show the game.
  if(!open||pref.layout!=='floating')restoreFloatingBounds();
  panel.hidden=!open;panel.classList.toggle('game-view-docked',open&&pref.layout==='docked');
  // One « Jeu » tab only (Unity): while the Game view has its own area, its tab lives there, not in the Scene strip.
  if(anchor)anchor.hidden=open;
  panel.classList.toggle('game-view-focused',live&&playView.mode==='game');
  if(open&&pref.layout==='docked')placeDocked();else undock();
  detachedGameView.canvas=open?target():null;
  refreshDisplay();applyView();
  const missing=open&&noCamera()&&settings.cameraId==null;warning.hidden=!missing;
  warning.textContent=missing?(workspace.mode==='3d'?'Aucune caméra de jeu ne produit d’image : ajoutez une Caméra de scène (ou un joueur suivi en Play).':'Aucune Camera2D : l’aperçu montre la caméra de l’éditeur.'):'';
  syncMaximize();
 }
 function setLayout(layout){
  if(!GAME_VIEW_LAYOUTS.includes(layout))return false;
  if(layout==='window'&&!openPopup()){title.textContent='Jeu · fenêtre bloquée';title.title='Le navigateur a bloqué la fenêtre séparée';return false}
  if(layout!=='window')closePopup();
  pref.layout=layout;title.textContent='Jeu';title.title='Glisser vers un bord pour ancrer, sur l’onglet Scène pour réunir · clic droit : options';writePref(pref);sync();return true;
 }
 function setOpen(open){
  pref.open=!!open;detachedGameView.enabled=pref.open;
  if(!pref.open)closePopup();
  else if(pref.layout==='window'&&!openPopup())pref.layout='docked';
  writePref(pref);sync();
 }
 function dockAt(edge){pref.edge=edge;openInLayout('docked')}
 function openInLayout(layout){if(setLayout(layout))setOpen(true)}
 button.addEventListener('click',()=>{setOpen(!pref.open);menu.open=false});
 close.addEventListener('click',()=>setOpen(false));
 for(const [layout,b] of Object.entries(layoutButtons))b.addEventListener('click',()=>setLayout(layout));
 // Focus follows the click, as in Unity: the Game view drives the game, the main viewport edits.
 title.addEventListener('click',()=>{if(detachedGameViewActive()&&setPlayView('game'))sync()});
 panel.addEventListener('pointerdown',event=>{if(event.target.closest?.('header'))return;if(detachedGameViewActive()&&setPlayView('game'))sync()},true);
 viewport?.addEventListener('pointerdown',()=>{if(detachedGameViewActive()&&setPlayView('scene'))sync()},true);
 for(const type of ['warlike:change','warlike:play-view'])document.addEventListener(type,sync);
 document.getElementById('play')?.addEventListener('click',()=>queueMicrotask(sync));
 window.addEventListener('resize',syncMaximize);
 window.addEventListener('pagehide',closePopup);
 // A separate browser window cannot be reopened without a click: after a reload it comes back floating.
 if(pref.layout==='window')pref.layout='docked';
 detachedGameView.enabled=pref.open;sync();
 return {panel,canvas,button,setOpen,setLayout,layout:()=>pref.layout,isOpen:()=>pref.open,popup:()=>popup};
}
