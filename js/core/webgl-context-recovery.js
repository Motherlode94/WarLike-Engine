// WebGL context loss (GPU reset, driver crash, too many contexts, memory
// pressure). The browser drops every GPU resource; without handling, the view
// stays frozen or black for good. Policy:
//   · built game / player: reload the page by itself, at most twice a minute,
//   · editor: save the project, then offer the reload (never reload unasked).
const KEY='warlike.webgl.reloads';
export function contextLossAction({build=false,history=[],now=Date.now(),maxReloads=2,windowMs=60000}={}){
 const recent=(Array.isArray(history)?history:[]).filter(t=>Number.isFinite(t)&&now-t<windowMs&&t<=now);
 if(!build)return {action:'prompt',history:recent};
 if(recent.length>=maxReloads)return {action:'give-up',history:recent};
 return {action:'reload',history:[...recent,now]};
}
export function readReloadHistory(storage=globalThis.sessionStorage){try{const value=JSON.parse(storage?.getItem(KEY)||'[]');return Array.isArray(value)?value.filter(Number.isFinite):[]}catch{return []}}
export function writeReloadHistory(history,storage=globalThis.sessionStorage){try{storage?.setItem(KEY,JSON.stringify(history.slice(-8)));return true}catch{return false}}
export const contextLossMessages=Object.freeze({
 reload:'Contexte graphique perdu par le navigateur · rechargement du jeu…',
 prompt:'Contexte graphique perdu par le navigateur. Le projet a été enregistré ; recharger la page pour retrouver la vue 3D.',
 'give-up':'Le contexte graphique a été perdu plusieurs fois de suite. Fermer d’autres onglets ou applications 3D, puis recharger la page.'
});
// The message is its own banner: editor layouts hide the 3D status line.
export const CONTEXT_BANNER_ID='warlikeContextLost';
function showBanner(doc,text,onReload){
 if(!doc?.createElement||!doc.body)return null;
 doc.getElementById?.(CONTEXT_BANNER_ID)?.remove();
 const box=doc.createElement('div');box.id=CONTEXT_BANNER_ID;box.setAttribute('role','alert');
 Object.assign(box.style,{position:'fixed',left:'50%',top:'16px',transform:'translateX(-50%)',zIndex:'2147483600',maxWidth:'min(560px,calc(100vw - 32px))',padding:'12px 16px',borderRadius:'10px',background:'#1b2233',color:'#f3f0ff',border:'1px solid #6f7cff',font:'600 14px system-ui,sans-serif',boxShadow:'0 10px 30px #0008',display:'flex',gap:'12px',alignItems:'center'});
 const label=doc.createElement('span');label.textContent=text;box.append(label);
 if(onReload){const button=doc.createElement('button');button.type='button';button.textContent='Recharger';button.dataset.contextReload='true';Object.assign(button.style,{padding:'6px 12px',borderRadius:'6px',border:'0',background:'#6f7cff',color:'#fff',font:'inherit',cursor:'pointer'});button.onclick=()=>onReload();box.append(button)}
 doc.body.append(box);return box;
}
// Wires a canvas. `reload`, `onLost` and `doc` are injectable for tests.
export function installContextRecovery(canvas,{build=false,doc=globalThis.document,onLost=()=>{},reload=()=>globalThis.location?.reload(),storage=globalThis.sessionStorage,now=()=>Date.now()}={}){
 if(!canvas?.addEventListener)return false;
 canvas.addEventListener('webglcontextlost',event=>{
  // Without preventDefault the browser never restores the context.
  event.preventDefault?.();
  const decision=contextLossAction({build,history:readReloadHistory(storage),now:now()});
  try{onLost(decision.action)}catch(error){console.error('[WarLike WebGL]',error)}
  showBanner(doc,contextLossMessages[decision.action],decision.action==='reload'?null:reload);
  console.warn('[WarLike WebGL] contexte perdu ·',decision.action);
  if(decision.action==='reload'){writeReloadHistory(decision.history,storage);setTimeout(()=>reload(),600)}
 });
 return true;
}
