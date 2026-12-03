// @ts-check
// Window › Rendering › Lighting (Unity): the scene's environment, saved in the project as
// gameProject.lighting (render-settings.js). A project made before this window has no settings (null) and
// keeps its historical rendering until a value is changed here; « Rétablir le rendu historique » goes back.
// Non-modal, like Unity's window: the Scene view updates while it is open.
import {gameProject} from '../core/game-project.js';
import {state,notify} from '../core/state.js';
import {workspace} from '../core/workspaces.js';
import {saveProject} from '../core/project-hub.js';
import {editorServices} from '../core/editor-services.js';
import {defaultRenderSettings,sanitizeRenderSettings,AMBIENT_SOURCES,FOG_MODES} from '../core/render-settings.js';
import {activeLights2d,light2dSettings} from '../core/light-2d.js';
import {createSceneItem} from '../core/editor-create-catalog.js';

const LABELS=/** @type {Record<string,string>} */({skybox:'Skybox (historique)',gradient:'Gradient',color:'Color',linear:'Linear',exponential:'Exponential',exponentialSquared:'Exponential Squared'});
/** Current settings (the defaults, identical to the historical rendering, when the project has none). */
export const currentRenderSettings=()=>sanitizeRenderSettings(gameProject.lighting)||defaultRenderSettings();
/** Changes one setting: the project gets settings from now on. @param {string} key @param {any} value */
export function setRenderSetting(key,value){
 if(state.playing)return false;
 const next=sanitizeRenderSettings({...currentRenderSettings(),[key]:value});if(!next)return false;
 gameProject.lighting=next;editorServices.record('Lighting : '+key);saveProject();notify();return true;
}
/** Back to the historical rendering (no settings in the project). */
export function resetRenderSettings(){if(state.playing)return false;gameProject.lighting=null;editorServices.record('Lighting : rendu historique');saveProject();notify();return true}

const el=(/** @type {string} */tag,/** @type {string} */cls='',/** @type {string} */text='')=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;return e};
function render(/** @type {HTMLElement} */body){
 body.replaceChildren();const s=currentRenderSettings(),locked=state.playing;
 const row=(/** @type {string} */label,/** @type {HTMLElement} */control,/** @type {string} */key)=>{const line=el('label','lighting-row');line.append(el('span','',label),control);control.dataset.lightingField=key;if('disabled' in control)/** @type {any} */(control).disabled=locked;body.append(line);return control};
 const select=(/** @type {string} */label,/** @type {string} */key,/** @type {[string,string][]} */options)=>{const sel=document.createElement('select');for(const [v,t] of options){const o=document.createElement('option');o.value=v;o.textContent=t;sel.append(o)}sel.value=String(/** @type {any} */(s)[key]);sel.onchange=()=>{setRenderSetting(key,key==='sunSourceId'?Number(sel.value):sel.value);render(body)};return row(label,sel,key)};
 const color=(/** @type {string} */label,/** @type {string} */key)=>{const input=document.createElement('input');input.type='color';input.value=/** @type {any} */(s)[key];input.onchange=()=>{setRenderSetting(key,input.value)};return row(label,input,key)};
 const number=(/** @type {string} */label,/** @type {string} */key,/** @type {number} */min,/** @type {number} */max,/** @type {number} */step)=>{const input=document.createElement('input');input.type='number';input.min=String(min);input.max=String(max);input.step=String(step);input.value=String(/** @type {any} */(s)[key]);input.onchange=()=>{const v=Number(input.value);if(!Number.isFinite(v)){input.value=String(/** @type {any} */(currentRenderSettings())[key]);return}setRenderSetting(key,v);input.value=String(/** @type {any} */(currentRenderSettings())[key])};return row(label,input,key)};
 const check=(/** @type {string} */label,/** @type {string} */key)=>{const input=document.createElement('input');input.type='checkbox';input.checked=/** @type {any} */(s)[key]===true;input.onchange=()=>{setRenderSetting(key,input.checked);render(body)};return row(label,input,key)};
 const status=el('p','lighting-status',gameProject.lighting?'Réglages enregistrés dans le projet et dans le jeu exporté.':'Projet sans réglages : rendu historique. Modifier une valeur crée les réglages du projet.');body.append(status);
 if(workspace.mode==='3d'){
  body.append(el('h4','','Environment'));
  const suns=state.entities.filter(o=>o.lightType==='directional');
  select('Sun Source','sunSourceId',[['0','Automatique (première Directional Light)'],...suns.map(o=>/** @type {[string,string]} */([String(o.id),o.name||'Directional Light #'+o.id]))]);
  select('Ambient Source','ambientSource',AMBIENT_SOURCES.map(v=>/** @type {[string,string]} */([v,LABELS[v]])));
  if(s.ambientSource==='gradient'){color('Sky Color','ambientSkyColor');color('Equator Color','ambientEquatorColor');color('Ground Color','ambientGroundColor')}
  if(s.ambientSource==='color')color('Ambient Color','ambientColor');
  number('Intensity Multiplier','ambientIntensity',0,8,.05);
  body.append(el('h4','','Fog'));
  check('Fog','fog');
  if(s.fog){color('Color','fogColor');select('Mode','fogMode',FOG_MODES.map(v=>/** @type {[string,string]} */([v,LABELS[v]])));
   if(s.fogMode==='linear'){number('Start (m)','fogStart',0,5000,1);number('End (m)','fogEnd',0,10000,1)}else number('Density','fogDensity',0,1,.001)}
  body.append(el('h4','','Shadows'));
  number('Shadow Distance (m)','shadowDistance',5,500,1);
  body.append(el('p','lighting-note','Les ombres des lumières se règlent dans leur composant Light (Shadow Type, Strength) ; « Ombres 3D » doit être actif dans la qualité graphique.'));
 }else{
  body.append(el('h4','','Lumières 2D (URP)'));
  const lights=activeLights2d(state.entities),globals=lights.filter(o=>light2dSettings(o.light2d).lightType==='global');
  body.append(el('p','lighting-note',lights.length?lights.length+' Light 2D active(s), dont '+globals.length+' Global. Les sprites sont multipliés par la lumière : sans Global Light 2D, ce qui n’est pas éclairé reste noir.':'Aucune Light 2D : la scène s’affiche sans éclairage, comme avant. Ajoute une Global Light 2D (ambiance) puis des Spot Light 2D.'));
  for(const [kind,label] of [['global-light-2d','Ajouter une Global Light 2D'],['spot-light-2d','Ajouter une Spot Light 2D']]){const b=document.createElement('button');b.type='button';b.textContent=label;b.disabled=locked;b.dataset.lightingCreate=kind;b.onclick=()=>{if(createSceneItem(kind)){editorServices.record(label);saveProject();notify();render(body)}};body.append(b)}
  for(const o of globals){const b=document.createElement('button');b.type='button';b.className='lighting-select';b.textContent='Sélectionner '+(o.name||'Global Light 2D');b.onclick=()=>{state.selected=[o.id];notify()};body.append(b)}
 }
 if(gameProject.lighting){const reset=document.createElement('button');reset.type='button';reset.textContent='Rétablir le rendu historique';reset.disabled=locked;reset.dataset.lightingReset='1';reset.onclick=()=>{resetRenderSettings();render(body)};body.append(reset)}
}
export function openLightingWindow(){
 let dialog=/** @type {HTMLDialogElement|null} */(document.getElementById('lightingWindow'));
 if(!dialog){
  dialog=document.createElement('dialog');dialog.id='lightingWindow';dialog.className='lighting-window';dialog.setAttribute('aria-label','Lighting');
  const head=el('header'),title=el('strong','','Lighting'),close=document.createElement('button');close.type='button';close.textContent='✕';close.title='Fermer (Échap)';
  const d=dialog;close.onclick=()=>d.close();head.append(title,close);
  const body=el('div','lighting-body');dialog.append(head,body);document.body.append(dialog);
  // Keys typed in the window stay in it (Suppr, Ctrl+Z… must not edit the scene behind).
  dialog.addEventListener('keydown',event=>{event.stopPropagation();if(event.key==='Escape'){event.preventDefault();d.close()}});
  for(const type of ['keyup','keypress','copy','cut','paste'])dialog.addEventListener(type,event=>event.stopPropagation());
  document.addEventListener('warlike:project-changed',()=>{if(d.open)render(body)});
 }
 render(/** @type {HTMLElement} */(dialog.querySelector('.lighting-body')));
 if(!dialog.open)dialog.show?.()??dialog.setAttribute('open','');
 return dialog;
}
