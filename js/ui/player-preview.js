// Player preview: the project open in the editor, run by the real player
// (play.html) — the same page, code and CSS the public site embeds. Nothing is
// copied: the player asks for the game and receives the editor's current project.
import {state} from '../core/state.js';
import {workspace} from '../core/workspaces.js';
import {gameProject} from '../core/game-project.js';
import {prepareGameDefinition,gameRuntimeModels} from '../core/game-build.js';

export const PLAYER_PREVIEW_ID='playerPreview';
export const playerPreviewUrl=(base=globalThis.location?.href)=>new URL('./play.html?game=warlike-one&live=1',base).href;
// The player loads only the bundled 3D models this game uses (not the whole libraries).
const bundledModelsOf=definition=>gameRuntimeModels(definition).filter(asset=>!asset.file&&typeof asset.url==='string'&&asset.url.startsWith('./assets/')).map(asset=>({...asset}));
export const currentGameDefinition=()=>{const definition=prepareGameDefinition({entities:state.entities,camera:state.camera,mode:workspace.mode,project:gameProject});return {...definition,bundledModels:bundledModelsOf(definition)}};
// Answers the player's « ready » with the game; anything else is ignored.
export function answerPlayer(event,frameWindow,origin,definition){
 if(!event||event.source!==frameWindow||event.origin!==origin||event.data?.type!=='warlike-player:ready')return false;
 frameWindow.postMessage({type:'warlike-player:game',game:definition},origin);return true;
}
let closeCurrent=null;
export const isPlayerPreviewOpen=()=>!!closeCurrent;
export function closePlayerPreview(){closeCurrent?.()}
export function openPlayerPreview(){
 if(state.playing)throw Error('Arrête Play avant d’ouvrir l’aperçu joueur.');
 closePlayerPreview();
 const definition=currentGameDefinition(),origin=location.origin;
 const overlay=document.createElement('section');overlay.id=PLAYER_PREVIEW_ID;overlay.setAttribute('role','dialog');overlay.setAttribute('aria-label','Aperçu joueur');
 Object.assign(overlay.style,{position:'fixed',inset:'0',zIndex:'2147483000',display:'grid',gridTemplateRows:'auto 1fr',background:'#0b0d1c'});
 const bar=document.createElement('header');Object.assign(bar.style,{display:'flex',alignItems:'center',gap:'12px',padding:'6px 10px',background:'#14182b',color:'#e6e0ff',font:'600 13px system-ui,sans-serif'});
 const label=document.createElement('span');label.textContent='Aperçu joueur · '+String(definition.project?.title||'Jeu')+' · même lecteur et même habillage que le site';label.style.flex='1';
 const close=document.createElement('button');close.type='button';close.textContent='Fermer l’aperçu';close.dataset.playerPreviewClose='true';
 const frame=document.createElement('iframe');frame.title='Jeu';frame.allow='autoplay; fullscreen; gamepad';Object.assign(frame.style,{width:'100%',height:'100%',border:'0',background:'#0b0d1c'});
 const onMessage=event=>answerPlayer(event,frame.contentWindow,origin,definition);
 addEventListener('message',onMessage);
 // The editor stops drawing behind the preview: one engine runs at a time.
 globalThis.__WARLIKE_EDITOR_SUSPENDED__=true;
 closeCurrent=()=>{removeEventListener('message',onMessage);frame.src='about:blank';overlay.remove();globalThis.__WARLIKE_EDITOR_SUSPENDED__=false;closeCurrent=null;document.dispatchEvent(new Event('warlike:change'))};
 close.onclick=closeCurrent;
 bar.append(label,close);overlay.append(bar,frame);document.body.append(overlay);
 frame.src=playerPreviewUrl();frame.addEventListener('load',()=>frame.contentWindow?.focus());
 return overlay;
}
