// Link offer: « Ouvrir warlike-engine.pages.dev ↗ ». Same module in the editor
// Game view, play.html and exported games. The page opens only on the player's
// own click (or the O key), in a new tab, without access to this window.
import {state} from '../../core/state.js';
import {linkOffers,tickLinkOffers,resetLinkOffers} from '../../core/link-offers.js';
export function initLinkOfferUi(){
 if(document.getElementById('linkOffer'))return;
 const button=document.createElement('button');button.id='linkOffer';button.type='button';button.className='link-offer';button.hidden=true;
 (document.getElementById('viewport')||document.body).append(button);
 const style=document.createElement('style');style.textContent=`
.link-offer{all:unset;box-sizing:border-box;position:absolute;left:50%;bottom:14%;transform:translateX(-50%);z-index:42;max-width:min(92%,560px);padding:10px 18px;border-radius:999px;background:#141831;border:2px solid #8f7dff;color:#f1eeff;font:600 15px/1.3 Inter,system-ui,sans-serif;cursor:pointer;text-align:center;box-shadow:0 8px 28px #0009}
body>.link-offer{position:fixed}.link-offer[hidden]{display:none}
.link-offer:is(:hover,:focus-visible){background:#262c57;outline:none}`;
 document.head.append(style);
 const open=()=>{const offer=linkOffers[0];if(!offer)return;window.open(offer.url,'_blank','noopener,noreferrer');resetLinkOffers();button.hidden=true};
 button.addEventListener('click',event=>{event.stopPropagation();open()});
 for(const type of ['pointerdown','pointerup'])button.addEventListener(type,event=>event.stopPropagation());
 document.addEventListener('keydown',event=>{
  if(!state.playing||!linkOffers.length||event.repeat||event.ctrlKey||event.metaKey||event.altKey||event.key.toLowerCase()!=='o')return;
  if(event.target?.closest?.('input,textarea,select,[contenteditable="true"]'))return;
  event.preventDefault();open();
 });
 let last=performance.now(),shown='';
 const frame=now=>{
  requestAnimationFrame(frame);const dt=Math.min(.25,(now-last)/1000);last=now;
  if(!state.playing){if(linkOffers.length)resetLinkOffers();if(!button.hidden)button.hidden=true;shown='';return}
  tickLinkOffers(dt);const offer=linkOffers[0];
  if(!offer){if(!button.hidden)button.hidden=true;shown='';return}
  const text=(offer.label?offer.label+' · ':'')+'Ouvrir '+offer.host+' ↗  (O)';
  if(text!==shown){button.textContent=text;button.title=offer.url;shown=text}
  button.hidden=false;
 };
 requestAnimationFrame(frame);
}
