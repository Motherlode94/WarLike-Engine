import {durableStorage} from '../core/durable-storage.js';
import {hub,saveProject,createProject,openProject,setHubIdentity,unownedProjectCount,recoverUnownedProjects} from '../core/project-hub.js';
import {encodeCloudProject,decodeCloudProject} from '../core/cloud-project-codec.js';
const PAIR_KEY='warlike-engine-pkce';
const SIGNED_OUT='warlike.engine.explicit-logout.v1';
const PREFIX='warlike.hub.project.';
const SERVER='https://warlike-server.pages.dev';
const ENGINE_ORIGIN='https://warlike-engine.pages.dev';
const accountMapKey=id=>'warlike.engine.private-map.'+id;
function remember(){if(account)try{durableStorage.setItem(accountMapKey(account.userId),JSON.stringify([...remoteMap]));}catch{}}
function hydrate(id){remoteMap.clear();try{const saved=JSON.parse(durableStorage.getItem(accountMapKey(id))||sessionStorage.getItem(accountMapKey(id))||'[]');if(Array.isArray(saved))for(const [local,item] of saved){if(typeof local==='string'&&/^[0-9a-f-]{36}$/i.test(item?.id)&&Number.isInteger(item.revision)&&item.revision>0)remoteMap.set(local,item)}}catch{}}
const idRegex=/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/;
let account=null,remoteMap=new Map(),busy=false,saveFingerprint='',lastAccount='',verified=false;
// Invalidate outstanding responses whenever another tab changes the session.
let sessionEpoch=0,recheckPending=false,listPending=false;
function assertCurrent(epoch){if(epoch!==sessionEpoch)throw Error('Session modifiée pendant la requête. Réessaie après vérification.');}
const encode=bytes=>btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=/g,'');
const sha=async input=>encode(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(input))));
async function send(path,{method='GET',body,accountHeader=true}={}){
 const epoch=sessionEpoch;
 const res=await fetch('/api/engine/'+path,{method,credentials:'same-origin',cache:'no-store',headers:{Accept:'application/json',...(body?{'Content-Type':'application/json'}:{}),...(accountHeader&&account?{'X-Warlike-Engine-Account':account.userId}:{})},...(body?{body:JSON.stringify(body)}:{})});
 let output={};try{output=await res.json();}catch{}
 assertCurrent(epoch);
 if(!res.ok){if([401,403,428].includes(res.status))clearIdentity();const error=Error((output.error||'Connexion WarLike indisponible')+' (HTTP '+res.status+').');error.status=res.status;throw error;}
 if(!res.headers.get('content-type')?.includes('application/json'))throw Error('API Engine indisponible : réponse non JSON. Vérifie le déploiement Cloudflare.');
 return output;
}
function clearIdentity(){sessionEpoch++;verified=false;account=null;remoteMap.clear();saveFingerprint='';lastAccount='';setHubIdentity(null);render();}
function capture(){
 if(!hub.projectId)throw Error('Ouvre un projet avant la sauvegarde cloud.');
 if(!saveProject())throw Error('Sauvegarde locale impossible. Le projet ne sera pas envoyé.');
 const value=JSON.parse(durableStorage.getItem(PREFIX+hub.projectId)||'null');
 if(!value||!value.workspaces||!['2d','3d'].includes(value.type))throw Error('Projet Engine invalide.');
 return value;
}
const box=document.createElement('section');box.id='enginePrivateWorkspace';box.className='engine-private-workspace';
box.innerHTML='<h3>Compte WarLike · Engine privé</h3><p data-account-status>Connexion nécessaire pour retrouver tes jeux privés sur Cloudflare.</p><div class="engine-private-actions"><button type="button" data-account-connect>Se connecter</button><button type="button" data-account-check>Vérifier la session</button><button type="button" data-account-save disabled>☁ Sauvegarder mon jeu</button><button type="button" data-account-refresh disabled>Mes jeux cloud</button><button type="button" data-account-disconnect disabled>Déconnexion</button><button type="button" data-account-recover hidden>Récupérer mes anciens projets locaux</button></div><p data-account-error role="status"></p><div data-account-projects></div><p class="engine-private-warning">Les projets locaux restent visibles et utilisables sans compte, y compris hors connexion. Le compte sert aux jeux privés du Cloud et à la synchronisation. Le stockage du navigateur n’est pas chiffré : sur un ordinateur partagé, utilise un profil navigateur distinct. Les projets cloud sont isolés côté serveur.</p>';
const style=document.createElement('style');style.textContent='.engine-private-workspace{padding:15px;border:1px solid #47534e;border-radius:8px;margin:12px 0;background:#1e2524;color:#e4e9e7}.engine-private-workspace h3{margin:0 0 8px}.engine-private-actions{display:flex;flex-wrap:wrap;gap:8px}.engine-private-actions button,.engine-cloud-row button{padding:8px 11px;border:1px solid #5d7068;border-radius:5px;background:#31413c;color:#f2f5f2;cursor:pointer}.engine-private-actions button:disabled{opacity:.5;cursor:not-allowed}.engine-cloud-row{padding:9px 0;border-bottom:1px solid #53615c;display:flex;gap:8px;align-items:center;justify-content:space-between}.engine-private-warning{font-size:12px;color:#b8c4be}.engine-private-workspace [data-account-error]{color:#e5c49b}';
const $=s=>box.querySelector(s);
function render(){
 $('[data-account-status]').textContent=account?(verified?'Connecté : ':'Session à vérifier : ')+(account.displayName||account.userId)+' · espace privé Cloudflare':'Compte déconnecté · Cloud verrouillé, projets locaux disponibles';
 $('[data-account-connect]').hidden=!!account&&verified;
 $('[data-account-check]').disabled=busy;
 for(const key of ['save','refresh'])$('[data-account-'+key+']').disabled=!account||!verified||busy;
 // A failed network check must not trap a user in a session they cannot close.
 $('[data-account-disconnect]').disabled=busy||location.origin!==ENGINE_ORIGIN;
 $('[data-account-connect]').disabled=busy;
 const recover=$('[data-account-recover]');recover.hidden=!verified||!account||unownedProjectCount()===0;recover.disabled=busy;
 if(!account||!verified)$('[data-account-projects]').replaceChildren();
}
async function connect(){
 if(location.origin!==ENGINE_ORIGIN)throw Error('Pour associer ton compte, ouvre '+ENGINE_ORIGIN+' dans ce navigateur. Les sessions des aperçus et du site principal sont distinctes.');
 if(hub.projectId&&!saveProject())throw Error('Enregistre ton projet local avant de quitter Engine.');
 const epoch=sessionEpoch,verifier=encode(crypto.getRandomValues(new Uint8Array(32))),state=encode(crypto.getRandomValues(new Uint8Array(24)));
 const challenge=await sha(verifier);assertCurrent(epoch);
 sessionStorage.setItem(PAIR_KEY,JSON.stringify({verifier,state,createdAt:Date.now()}));
 location.assign(SERVER+'/connect/engine?challenge='+encodeURIComponent(challenge)+'&state='+encodeURIComponent(state));
}
async function returnPairing(){
 const p=new URLSearchParams(location.hash.slice(1)),code=p.get('warlike_engine_pair');
 if(!code)return;
 const raw=sessionStorage.getItem(PAIR_KEY);sessionStorage.removeItem(PAIR_KEY);
 history.replaceState(null,'',location.pathname+location.search);
 if(!raw)throw Error('Association sans demande locale.');
 const prev=JSON.parse(raw);if(prev.state!==p.get('state')||Date.now()-prev.createdAt>300000)throw Error('Association expirée.');
 await send('session',{method:'POST',body:{code,verifier:prev.verifier},accountHeader:false});
 durableStorage.removeItem(SIGNED_OUT);
 sessionChannel?.postMessage('changed');
}
async function identity(){
 if(durableStorage.getItem(SIGNED_OUT)==='1'){clearIdentity();throw Error('Session fermée. Clique sur Se connecter.');}
 const next=await send('me',{accountHeader:false});
 if(!idRegex.test(next.userId||'')||next.engineAccess!==true){clearIdentity();throw Error('Compte Engine non vérifié.');}
 if(account?.userId&&account.userId!==next.userId)clearIdentity();
 account=next;verified=true;
 if(!setHubIdentity(next.userId)){verified=false;throw Error('Changement de compte : rechargement de l’éditeur.');}
 if(lastAccount!==next.userId){hydrate(next.userId);saveFingerprint='';lastAccount=next.userId;}
 render();return next;
}
async function list(){
 await identity();
 const listedAccount=account.userId;
 const data=await send('projects'),region=$('[data-account-projects]');region.replaceChildren();
 for(const p of data.projects||[]){
  const row=document.createElement('div');row.className='engine-cloud-row';
  const label=document.createElement('span');label.textContent=p.name+' · révision '+p.revision;
  const button=document.createElement('button');button.type='button';button.textContent='Ouvrir une copie locale';
  button.onclick=()=>run(async()=>{
   const expected=listedAccount,previous=hub.projectId,epoch=sessionEpoch;
   await identity();
   if(!expected||expected!==account.userId)throw Error('Compte modifié : actualise la liste des jeux.');
   const item=await send('projects/'+encodeURIComponent(p.id));
   const source=await decodeCloudProject(item.project);
   assertCurrent(epoch);
   if(previous!==hub.projectId||item.id!==p.id||!Number.isSafeInteger(item.revision)||item.revision<1)throw Error('Projet modifié. Actualise la liste.');
   if(previous&&!saveProject())throw Error('Sauvegarde locale impossible. Projet actuel conservé.');
   const id=createProject(source.name||p.name,source.type);
   // Create a new local slot; never overwrite a user's existing scene.
   const cloned=structuredClone(source);cloned.name=source.name||p.name;
   for(const mode of ['2d','3d']){const slot=cloned.workspaces[mode];if(slot.game)slot.game.id=id}
   durableStorage.setItem(PREFIX+id,JSON.stringify(cloned));
   durableStorage.removeItem(PREFIX+id+'.backup.v1');
   if(!openProject(id))throw Error('Impossible de rouvrir la copie cloud.');
   remoteMap.set(id,{id:p.id,revision:item.revision});remember();saveFingerprint=durableStorage.getItem(PREFIX+id);
   document.getElementById('hubClose')?.click?.();
   showSaveStatus('Copie cloud ouverte · révision '+item.revision);
  });
  const publish=document.createElement('button');publish.type='button';publish.textContent='Publier la fiche';publish.title='Publier uniquement le titre et la description, pas les sources du jeu';
  publish.onclick=()=>run(async()=>{
   if(!confirm('Publier une fiche publique de ce jeu ? Le projet source reste privé. La version jouable n’est pas encore incluse.'))return;
   const expected=listedAccount;
   await identity();
   if(!expected||expected!==account.userId)throw Error('Compte modifié : actualise la liste des jeux.');
   const result=await send('publish',{method:'POST',body:{sourceId:p.id,title:p.name,description:''}});
   setMessage('Fiche publiée : '+result.title+' (version jouable non encore disponible).');
  });
  row.append(label,button,publish);region.append(row);
 }
 if(!data.projects?.length)region.textContent='Aucun jeu privé dans ce compte.';
}
const setMessage=text=>$('[data-account-error]').textContent=text;
async function run(fn){if(busy)return;busy=true;render();setMessage('');try{await fn();}catch(e){setMessage(e.message||String(e));}finally{busy=false;render();if(recheckPending){recheckPending=false;queueMicrotask(recheckSession);}else if(listPending){listPending=false;queueMicrotask(()=>void run(list));}}}
function showSaveStatus(message){
 setMessage(message);
 const status=document.getElementById('saveStatus');
 if(status)status.textContent=message;
}
async function save(){
 const expected=account?.userId,local=hub.projectId,epoch=sessionEpoch;
 try{
  if(!local)throw Error('Ouvre un projet.');
  await identity();
  if(!expected||expected!==account.userId)throw Error('Compte modifié : confirme à nouveau la sauvegarde cloud.');
  assertCurrent(epoch);
  if(local!==hub.projectId)throw Error('Projet actif modifié.');
  const snapshot=capture(),entry=remoteMap.get(local);
  const project=await encodeCloudProject(snapshot);
  assertCurrent(epoch);
  if(local!==hub.projectId)throw Error('Projet actif modifié.');
  let result;
  if(entry)result=await send('projects/'+encodeURIComponent(entry.id),{method:'PUT',body:{project,expectedRevision:entry.revision}});
  else result=await send('projects',{method:'POST',body:{project}});
  assertCurrent(epoch);
  if(!/^[0-9a-f-]{36}$/i.test(result.id)||result.revision!==(entry?.revision||0)+1||(entry&&result.id!==entry.id))throw Error('Confirmation du serveur invalide.');
  remoteMap.set(local,{id:result.id,revision:result.revision});remember();
  if(hub.projectId===local){
   saveFingerprint=JSON.stringify(snapshot);
   showSaveStatus('Enregistré dans le Cloud privé · révision '+result.revision);
  }
 }catch(error){
  if(hub.projectId!==local)return;
  if(epoch!==sessionEpoch){showSaveStatus('Session modifiée · sauvegarde cloud non confirmée.');return}
  if(error.status===409){
   saveFingerprint=durableStorage.getItem(PREFIX+local);
   showSaveStatus('Conflit · copie locale conservée. Ouvre la dernière révision dans Hub → Cloud.');
  }else showSaveStatus('Cloud non confirmé · '+error.message);
 }
}
async function disconnect(){
 if(hub.projectId&&!saveProject()&&!globalThis.__WARLIKE_BUILD__)throw Error('Arrête Play et enregistre ton projet avant la déconnexion.');
 durableStorage.setItem(SIGNED_OUT,'1');
 const pending=fetch('/api/engine/session',{method:'DELETE',credentials:'same-origin',cache:'no-store',keepalive:true,headers:{'Content-Type':'application/json'},body:'{}'});
 clearIdentity();sessionChannel?.postMessage('changed');
 try{const res=await pending;const result=await res.json();setMessage(res.ok&&result.revoked?'Compte déconnecté. Projets conservés.':'Session locale fermée ; révocation serveur non confirmée. Projets conservés.');}catch{setMessage('Session locale verrouillée ; révocation serveur non confirmée.');}
}
const sessionChannel=typeof BroadcastChannel==='function'?new BroadcastChannel('warlike-engine-session'):null;
async function restoreIdentity(){
 try{await identity();setMessage('Session WarLike vérifiée.');}
 catch(error){clearIdentity();setMessage(error.status===401?'Session Engine absente ou expirée. Clique sur Se connecter pour associer ton compte WarLike.':error.message||String(error));}
}
function recheckSession(){if(location.protocol==='https:'&&!document.hidden&&!busy)void run(restoreIdentity);}
let workspaceMounted=false;
export async function mountPrivateWorkspace(){
 const target=document.getElementById('hubCloudPanel');
 if(!target||workspaceMounted)return;
 workspaceMounted=true;
 document.head.append(style);
 target.append(box);
 document.addEventListener('warlike:project-saved-manually',()=>{
  if(!account||!verified||!hub.projectId)return;
  if(busy){showSaveStatus('Copie locale · Cloud occupé, réessaie.');return}
  if(!remoteMap.has(hub.projectId)&&!confirm('Enregistrer aussi « '+hub.projectName+' » dans le Cloud privé de '+(account.displayName||account.userId)+' et synchroniser ses prochaines modifications ?'))return;
  void run(save);
 });
 document.addEventListener('warlike:cloud-opened',()=>{
  if(location.protocol!=='https:')return;
  if(busy)listPending=true;else void run(list);
 });
 $('[data-account-connect]').onclick=()=>run(connect);
 $('[data-account-check]').onclick=()=>run(restoreIdentity);
 $('[data-account-save]').onclick=()=>run(save);
 $('[data-account-refresh]').onclick=()=>run(list);
 $('[data-account-disconnect]').onclick=()=>run(disconnect);
 $('[data-account-recover]').onclick=()=>run(async()=>{const expected=account?.userId;await identity();if(!expected||expected!==account?.userId)throw Error('Compte modifié.');const count=unownedProjectCount();if(count&&confirm('Ces '+count+' anciens projets locaux ne sont rattachés à aucun compte. Confirme uniquement si tous t’appartiennent. Aucun projet ni sauvegarde ne sera effacé.')){setMessage(recoverUnownedProjects()+' projet(s) local(aux) rattaché(s) au compte vérifié.');render();}});
 if(location.protocol==='https:'){
  try{await run(async()=>{await returnPairing();await restoreIdentity();});}catch(error){clearIdentity();setMessage(error.message||String(error));}
 }else{clearIdentity();setMessage('Connexion cloud uniquement sur le site HTTPS WarLike Engine.');}
 render();
 // Same condition as the first check: the Engine API exists on the HTTPS site only. Over http (local
 // server, tests) a recheck at each focus or visibility change only produced 404 errors.
 const recheck=()=>{if(location.protocol==='https:'&&!document.hidden&&!busy)void run(restoreIdentity);};
 window.addEventListener('focus',recheck);
 window.addEventListener('online',recheck);
 document.addEventListener('visibilitychange',recheck);
 sessionChannel?.addEventListener('message',event=>{
  if(event.data!=='changed')return;
  clearIdentity();
  if(busy)recheckPending=true;else recheck();
 });
 setInterval(recheck,120000);
 // Autosave is active only with verified cloud identity; no invisible claim of ownership for legacy data.
 setInterval(()=>{if(!account||!verified||busy||!hub.projectId||!remoteMap.has(hub.projectId)||document.hidden)return;let raw;try{raw=durableStorage.getItem(PREFIX+hub.projectId)}catch{return}if(raw&&raw!==saveFingerprint)void run(save);},30000);
}
document.addEventListener('warlike:hub-ui-ready',()=>void mountPrivateWorkspace());
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>void mountPrivateWorkspace(),{once:true});else void mountPrivateWorkspace();
