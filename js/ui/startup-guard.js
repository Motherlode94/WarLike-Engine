// @ts-check
// Startup guard of the editor. Loaded as its own module, before js/editor.js, so it keeps working when
// the editor's module graph fails to start. Presentation only (WL-COMPAT-001): it reads no project and
// writes no storage.
//  - Records the first errors raised while the editor starts.
//  - Keeps one top menu open at a time, even when the Unity menu bar module did not start.
//  - If a start-up step failed, or an error was raised and the layout never finished, shows a banner
//    with the error so the cause can be reported, instead of a half-built interface without explanation.
const errors=[];
const note=(message,source)=>{if(errors.length<8)errors.push({message:String(message||'Erreur inconnue').slice(0,400),source:String(source||'').slice(0,200)});};
addEventListener('error',event=>note(event.message||event.error?.message,event.filename?event.filename+':'+event.lineno:''));
addEventListener('unhandledrejection',event=>note(event.reason?.message||event.reason,'promesse'));
/** @type {{name:string,error:unknown}[]} */
const failures=(globalThis.__WARLIKE_INIT_FAILURES__??=[]);

// Menus of the top bar are <details>: opening one closes the others (same rule as the Unity menu bar).
document.addEventListener('toggle',event=>{
 const host=event.target;
 if(!(host instanceof HTMLDetailsElement)||!host.open)return;
 const bar=document.getElementById('studioMenus');
 if(!bar||host.parentElement!==bar)return;
 for(const other of bar.querySelectorAll(':scope>details[open]'))if(other!==host)/** @type {HTMLDetailsElement} */(other).open=false;
},true);
// A click outside the menu bar closes its open menu.
document.addEventListener('pointerdown',event=>{
 const bar=document.getElementById('studioMenus'),target=/** @type {Node|null} */(event.target);
 if(!bar||!target||bar.contains(target)||target instanceof Element&&target.closest('.unity-menu,.unity-context-menu'))return;
 for(const open of bar.querySelectorAll(':scope>details[open]'))/** @type {HTMLDetailsElement} */(open).open=false;
},true);

export function startupComplete(){return document.body?.classList.contains('reference-engine')??false;}
function banner(){
 if(document.getElementById('warlikeStartupWarning'))return;
 const box=document.createElement('div');box.id='warlikeStartupWarning';box.setAttribute('role','alert');
 const title=document.createElement('strong');title.textContent='L’éditeur n’a pas fini de démarrer.';
 const detail=document.createElement('span');
 const first=failures[0]?{message:(failures[0].name+' : '+(/** @type {any} */(failures[0].error)?.message??failures[0].error))}:errors[0];
 detail.textContent=first?' Première erreur : '+first.message+(first.source?' ('+first.source+')':'')+'. Tes projets ne sont pas modifiés.':' Aucune erreur signalée ; recharge la page. Tes projets ne sont pas modifiés.';
 const reload=document.createElement('button');reload.type='button';reload.textContent='Recharger';reload.addEventListener('click',()=>location.reload());
 const close=document.createElement('button');close.type='button';close.textContent='×';close.setAttribute('aria-label','Fermer');close.addEventListener('click',()=>box.remove());
 box.append(title,detail,reload,close);document.body.append(box);
}
// Only a real error is reported: an editor that is merely slow to finish its layout (a busy machine,
// a large project, a CI runner) is not a failure and gets no banner and no console error.
export function shouldWarn(){return !globalThis.__WARLIKE_BUILD__&&(failures.length>0||errors.length>0&&!startupComplete());}
const check=()=>{
 if(!shouldWarn())return;
 console.error('[WarLike] Démarrage incomplet',{failures,errors});
 banner();
};
const DELAY=12000;
if(document.readyState==='complete')setTimeout(check,DELAY);else addEventListener('load',()=>setTimeout(check,DELAY),{once:true});
export const startupErrors=()=>[...errors];
