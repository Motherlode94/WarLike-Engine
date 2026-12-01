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
 // A real button: mouse and touch can skip too (the overlay itself lets clicks through).
 const hint=document.createElement('button');hint.type='button';hint.className='cinematic-skip-hint';hint.textContent='Espace · passer la cinématique';hint.tabIndex=-1;
 // Fade from / to black, driven by the Director's fadeIn / fadeOut.
 const fade=document.createElement('div');fade.className='cinematic-fade';
 // Subtitle track of the Director, or Blueprint messages while a cinematic plays.
 const subtitle=document.createElement('div');subtitle.className='cinematic-subtitle';subtitle.setAttribute('aria-live','polite');
 bottom.append(hint);root.append(fade,top,subtitle,bottom);
 (document.getElementById('viewport')||document.body).append(root);
 const style=document.createElement('style');style.textContent=`
.cinematic-overlay{position:absolute;inset:0;pointer-events:none;z-index:40}
#viewport>.cinematic-overlay{position:absolute}body>.cinematic-overlay{position:fixed}
.cinematic-bar{position:absolute;left:0;right:0;height:0;background:#000;transition:height .45s ease}
.cinematic-bar-top{top:0}.cinematic-bar-bottom{bottom:0;display:flex;align-items:center;justify-content:flex-end}
.cinematic-overlay.is-on .cinematic-bar{height:11.5%}
.cinematic-subtitle{position:absolute;left:8%;right:8%;bottom:calc(11.5% + 18px);text-align:center;font:600 clamp(16px,2.4vw,30px)/1.25 Inter,system-ui,sans-serif;letter-spacing:.06em;color:#f3f1ea;text-shadow:0 2px 10px #000c;opacity:0;transition:opacity .35s}
.cinematic-overlay.is-on .cinematic-subtitle.has-text{opacity:1}
/* A subtitle track shows its lines with or without the black bars. */
.cinematic-subtitle.has-line{opacity:1}.cinematic-overlay:not(.is-on) .cinematic-subtitle{bottom:7%}
.cinematic-speaker{display:block;margin-bottom:4px;font-size:.62em;letter-spacing:.14em;text-transform:uppercase;color:#f0c674}
.cinematic-fade{position:absolute;inset:0;background:#000;opacity:0;transition:opacity .25s linear}
.cinematic-skip-hint{margin-right:24px;padding:8px 12px;border:0;border-radius:6px;background:none;font:12px/1.2 Inter,system-ui,sans-serif;color:#d9dde2;opacity:0;transition:opacity .3s;cursor:pointer}
.cinematic-overlay.is-on.can-skip .cinematic-skip-hint{opacity:.8;pointer-events:auto}
.cinematic-overlay.is-on.can-skip .cinematic-skip-hint:hover{opacity:1;background:#ffffff1f}
@media (pointer:coarse){.cinematic-skip-hint{font-size:14px;padding:12px 16px}}
/* Gameplay HUD stays hidden while a cinematic plays (shown again at hand-over). */
body.cinematic-playing :is(.game-objective-hud,.game-session-notice,#gameHint,#warlikeVehicle3dHud,.warlike-objective-hud,.company-hud,.company-world-markers){visibility:hidden}
/* The controls reminder would sit under a subtitle line: it steps aside while one is shown. */
body.cinematic-subtitled #gameHint{visibility:hidden}
@media (prefers-reduced-motion:reduce){.cinematic-bar,.cinematic-fade{transition:none}}`;
 document.head.append(style);
 const skip=()=>{
  if(!state.playing||!cinematic.active||!cinematic.skippable)return false;
  const director=state.entities.find(o=>o.id===cinematic.directorId);
  if(!director||!skipDirector(director,emitSequenceSignal))return false;
  completeSplines(state.entities,emitSequenceSignal);return true;
 };
 hint.addEventListener('click',event=>{event.stopPropagation();skip()});
 // Gamepad: A / Cross or Start skips (edge-triggered, so holding does not skip the next one).
 let padHeld=true;
 const padPressed=()=>{try{for(const pad of navigator.getGamepads?.()||[])if(pad&&(pad.buttons[0]?.pressed||pad.buttons[9]?.pressed))return true}catch{}return false};
 const sync=()=>{
  const on=!!(state.playing&&cinematic.active&&cinematic.letterbox);
  root.hidden=!state.playing;root.classList.toggle('is-on',on);document.body.classList.toggle('cinematic-playing',!!(state.playing&&cinematic.active));document.body.classList.toggle('cinematic-subtitled',!!(state.playing&&cinematic.subtitle));root.classList.toggle('can-skip',on&&cinematic.skippable);
  const coarse=typeof matchMedia==='function'&&matchMedia('(pointer:coarse)').matches,label=coarse?'Passer ▸':'Espace · passer la cinématique';if(hint.textContent!==label)hint.textContent=label;
  const opacity=state.playing?String(Math.round(Math.max(0,Math.min(1,Number(cinematic.fade)||0))*1000)/1000):'0';if(fade.style.opacity!==opacity)fade.style.opacity=opacity;
  const pressed=padPressed();if(pressed&&!padHeld&&state.playing&&cinematic.active&&cinematic.skippable)skip();padHeld=pressed;
  // The Director's own subtitle track comes first; without one, Blueprint messages are shown as before.
  const line=state.playing?String(cinematic.subtitle||''):'',speaker=line?String(cinematic.speaker||''):'';
  const text=line||(on?String(sequenceRuntime.messages.at(-1)?.text||''):''),shownKey=speaker+'\n'+text;
  if(subtitle.dataset.shown!==shownKey){
   subtitle.dataset.shown=shownKey;subtitle.replaceChildren();
   if(speaker){const who=document.createElement('span');who.className='cinematic-speaker';who.textContent=speaker;subtitle.append(who)}
   subtitle.append(document.createTextNode(text));
  }
  subtitle.classList.toggle('has-text',!!text);subtitle.classList.toggle('has-line',!!line);
  requestAnimationFrame(sync);
 };
 requestAnimationFrame(sync);
 window.addEventListener('keydown',event=>{
  if(!state.playing||!cinematic.active||!cinematic.skippable||event.repeat)return;
  if(event.key!==' '&&event.key!=='Enter')return;
  if(skip()){event.preventDefault();event.stopPropagation()}
 },true);
}
