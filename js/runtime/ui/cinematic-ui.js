// Cinematic presentation for Playable Directors flagged as cinematics:
// letterbox bars, a "Space to skip" hint and the skip command itself.
// Same module in the editor Game view and in exported games.
import {state} from '../../core/state.js';
import {cinematic,completeSplines} from '../../core/cinematics.js';
import {skipDirector} from '../../core/unity-standard-components.js';
import {emitSequenceSignal,sequenceRuntime} from '../../core/logic-sequences.js';

export function initCinematicUi(){
 if(document.getElementById('cinematicOverlay'))return;
 const root=document.createElement('div');root.id='cinematicOverlay';root.className='cinematic-overlay';root.hidden=true;root.setAttribute('aria-hidden','true');
 const top=document.createElement('div');top.className='cinematic-bar cinematic-bar-top';
 const bottom=document.createElement('div');bottom.className='cinematic-bar cinematic-bar-bottom';
 const hint=document.createElement('div');hint.className='cinematic-skip-hint';hint.textContent='Espace · passer la cinématique';
 // Blueprint messages become subtitles while a cinematic plays.
 const subtitle=document.createElement('div');subtitle.className='cinematic-subtitle';subtitle.setAttribute('aria-live','polite');
 bottom.append(hint);root.append(top,subtitle,bottom);
 (document.getElementById('viewport')||document.body).append(root);
 const style=document.createElement('style');style.textContent=`
.cinematic-overlay{position:absolute;inset:0;pointer-events:none;z-index:40}
#viewport>.cinematic-overlay{position:absolute}body>.cinematic-overlay{position:fixed}
.cinematic-bar{position:absolute;left:0;right:0;height:0;background:#000;transition:height .45s ease}
.cinematic-bar-top{top:0}.cinematic-bar-bottom{bottom:0;display:flex;align-items:center;justify-content:flex-end}
.cinematic-overlay.is-on .cinematic-bar{height:11.5%}
.cinematic-subtitle{position:absolute;left:8%;right:8%;bottom:calc(11.5% + 18px);text-align:center;font:600 clamp(16px,2.4vw,30px)/1.25 Inter,system-ui,sans-serif;letter-spacing:.06em;color:#f3f1ea;text-shadow:0 2px 10px #000c;opacity:0;transition:opacity .35s}
.cinematic-overlay.is-on .cinematic-subtitle.has-text{opacity:1}
.cinematic-skip-hint{margin-right:24px;font:12px/1.2 Inter,system-ui,sans-serif;color:#d9dde2;opacity:0;transition:opacity .3s}
.cinematic-overlay.is-on.can-skip .cinematic-skip-hint{opacity:.8}
/* Gameplay HUD stays hidden while a cinematic plays (shown again at hand-over). */
body.cinematic-playing :is(.game-objective-hud,.game-session-notice,#gameHint,#warlikeVehicle3dHud,.warlike-objective-hud){visibility:hidden}
@media (prefers-reduced-motion:reduce){.cinematic-bar{transition:none}}`;
 document.head.append(style);
 const sync=()=>{
  const on=!!(state.playing&&cinematic.active&&cinematic.letterbox);
  root.hidden=!state.playing;root.classList.toggle('is-on',on);document.body.classList.toggle('cinematic-playing',!!(state.playing&&cinematic.active));root.classList.toggle('can-skip',on&&cinematic.skippable);
  const text=on?String(sequenceRuntime.messages.at(-1)?.text||''):'';
  if(subtitle.textContent!==text)subtitle.textContent=text;subtitle.classList.toggle('has-text',!!text);
  requestAnimationFrame(sync);
 };
 requestAnimationFrame(sync);
 window.addEventListener('keydown',event=>{
  if(!state.playing||!cinematic.active||!cinematic.skippable||event.repeat)return;
  if(event.key!==' '&&event.key!=='Enter')return;
  const director=state.entities.find(o=>o.id===cinematic.directorId);
  if(director&&skipDirector(director,emitSequenceSignal)){completeSplines(state.entities,emitSequenceSignal);event.preventDefault();event.stopPropagation()}
 },true);
}
