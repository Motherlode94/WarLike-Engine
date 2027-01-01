import {durableStorage,flushDurableStorage,durableStorageStatus} from './durable-storage.js';
import {ENGINE_VERSION} from './engine-version.js';
import {portableModelArchive,restoreModelArchive} from './portable-models.js';
import {stopAnimationEditorPreviews,hasAnimationEditorPreviews} from './animation-clips.js';
import {gameProject,freshGameProject} from './game-project.js';
import {normalizeGenre,genreCompatible,genreForMode,resolveGameGenre} from './game-genres.js';
import {inspectProject,downloadDiagnostic} from './project-diagnostics.js';
import {get3dAsset} from '../assets/catalog-3d.js';
import {prefab3d} from '../assets/catalog-3d.js';
import {resetHistory,record} from './history.js';
// WarLike Hub — local named projects, independent empty 2D/3D scenes.
// Storage stays on this browser. Export JSON to transfer projects to another device.
import {workspace,prepareWorkspaces,restoreWorkspaces,workspacePayload} from './workspaces.js';
import {saveProjectSafely,restoreProjectSafely} from './project-storage-guard.js';
import {state,notify,replaceEntities} from './state.js';
import {stopSources} from './audio-sources.js';
const INDEX='warlike.hub.projects.v1',PREFIX='warlike.hub.project.';
const THEME_KEY='warlike.hub.accent.v1';
const DEFAULT_ACCENT='#48cba9';
export const hubAccentPresets=['#48cba9','#58a6ff','#9b7beb','#ef709e','#e4a459','#85c66a','#e06c65','#a1a9b6'];
export const normalizeHubAccent=value=>/^#[0-9a-f]{6}$/i.test(String(value||''))?String(value).toLowerCase():null;
export function setHubAccent(value,{persist=true}={}){
 const color=normalizeHubAccent(value);
 if(!color)return false;
 // The Hub's colours follow the editor theme (--hub-accent is var(--wl-accent) in hub-contrast.css);
 // the accent picker edits that theme accent (simple-hub.js). Only the project accent is set here.
 if(hub.projectId)document.body?.style?.setProperty('--project-accent',color)
 if(persist){hub.accent=color;if(hub.projectId&&!state.playing)saveProject();else try{durableStorage.setItem(THEME_KEY,color)}catch{}}
 return true;
}

// Both workspaces of a new project are genuinely empty.
const defaults2d=()=>[];
const defaults3d=()=>[];
const entry=entities=>({entities,selected:entities.length===3&&entities[0]?.name==='Main Camera'?[]:entities.length?[entities[0].id]:[],nextId:Math.max(1,...entities.map(e=>e.id+1)),camera:entities.some(e=>e.camera2d)?{x:440,y:280,zoom:1}:{x:0,y:0,zoom:1}});
const safeRead=(key,fallback)=>{try{return JSON.parse(durableStorage.getItem(key))??fallback}catch{return fallback}};
// Local projects never need an account: they are created, listed, opened and saved in this browser whether or
// not a WarLike session exists, online or offline. A session expiring or being closed hides nothing.
// The account only scopes what it owns: once signed in, the projects of ANOTHER account are not listed
// (application-level isolation, not encryption of browser storage). Cloud saves, the cloud list and the
// synchronisation stay behind a verified session (js/ui/private-workspace.js).
export function requiresHubIdentity(origin=globalThis.location?.origin){
 try{const host=new URL(origin).hostname;return host==='warlike-engine.pages.dev'||host.endsWith('.warlike-engine.pages.dev')}catch{return false}
}
let hubAccount=null;
/** True when a WarLike account is attached (or the origin has no accounts). Gates cloud features only. */
export const hasHubIdentity=()=>!requiresHubIdentity()||hubAccount!==null;
// A project is listed for `account` unless another account owns it. Signed out (null), every local project is.
const visibleTo=(p,account=hubAccount)=>!requiresHubIdentity()||account===null||!Object.hasOwn(p,'ownerId')||p.ownerId===account;
export function setHubIdentity(id){
 const next=typeof id==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(id)?id:null;
 if(next===hubAccount)return true;
 // The open project is only dropped when the new account may not see it (it belongs to another account). Signing
 // in on one's own or an unassigned project, signing out and an expired session all keep the work in place.
 const open=hub.projectId!=null?allIndexed().find(p=>p.id===hub.projectId):null;
 const discard=requiresHubIdentity()&&!!open&&!visibleTo(open,next);
 hubAccount=discard?null:next;
 if(typeof document!=='undefined'){
  document.dispatchEvent(new Event('warlike:hub-auth'));
  document.dispatchEvent(new Event('warlike:hub-refresh'));
 }
 // Do not carry active scene, undo history or runtime state into another session.
 if(discard){globalThis.location?.reload?.();return false}
 return true;
}
// Only for what attaches data to an account. Local work never calls it.
const requireAccount=()=>{if(!hasHubIdentity())throw Error('Connecte-toi à ton compte WarLike.');};
function allIndexed(){return safeRead(INDEX,[]).filter(p=>p&&typeof p.id==='string')}
const indexed=()=>allIndexed().filter(p=>visibleTo(p));
const requireOwned=id=>{if(!indexed().some(p=>p.id===id))throw Error('Projet introuvable dans ce compte.');};
export function unownedProjectCount(){return requiresHubIdentity()&&hubAccount?allIndexed().filter(p=>!Object.hasOwn(p,'ownerId')).length:0}
export function recoverUnownedProjects(){
 requireAccount();
 if(!requiresHubIdentity()||!hubAccount)return 0;
 const all=allIndexed(),count=all.filter(p=>!Object.hasOwn(p,'ownerId')).length;
 if(!count)return 0;
 // Explicit local recovery: change only the owner metadata, never project bodies or backups.
 durableStorage.setItem(INDEX,JSON.stringify(all.map(p=>Object.hasOwn(p,'ownerId')?p:{...p,ownerId:hubAccount})));
 document.dispatchEvent(new Event('warlike:hub-refresh'));return count;
}

const uniqueId=()=>Date.now().toString(36)+'-'+Math.floor(Math.random()*1e8).toString(36);
export const assetPackChoices=['starter','kenney','community','both'];
export const sanitizeAssetPack=value=>assetPackChoices.includes(value)?value:'starter';
export const hub={projectId:null,projectName:'Sans titre',type:'2d',accent:DEFAULT_ACCENT,assetPack:'starter',get genre(){return gameProject.genre},set genre(value){gameProject.genre=normalizeGenre(value)}};
export function chooseProjectAssets(id,assetPack){
 const pack=sanitizeAssetPack(assetPack);
 const meta=indexed().find(p=>p.id===id);if(!meta)return false;
 if(hub.projectId===id){hub.assetPack=pack;saveProject()}
 else{
  const data=safeRead(PREFIX+id,null);if(!data)return false;
  data.assetPack=pack;durableStorage.setItem(PREFIX+id,JSON.stringify(data));
  meta.assetPack=pack;meta.updated=Date.now();saveMeta(meta);
 }
 document.dispatchEvent(new CustomEvent('warlike:asset-pack-change',{detail:{projectId:id,assetPack:pack}}));
 return true;
}
export const listProjects=()=>indexed().sort((a,b)=>(b.updated||0)-(a.updated||0));
export function projectSummary(id){
 const meta=indexed().find(p=>p.id===id);if(!meta)return null;const data=hub.projectId===id?null:safeRead(PREFIX+id,null),slot=hub.projectId===id?{entities:state.entities,game:gameProject}:data?.workspaces?.[data.workspaceMode||meta.type];
 if(!slot)return {...meta,objects:0,scenes:0,blueprints:0,functions:0,available:false};const objects=Array.isArray(slot.entities)?slot.entities:[];return {...meta,objects:objects.length,scenes:Math.max(1,slot.game?.scenes?.length||0),blueprints:objects.reduce((n,o)=>n+Number(!!o.sequence)+(o.sequences?.length||0),0),functions:slot.game?.functions?.length||0,available:true};
}
export function duplicateProject(id,name){
 requireOwned(id);
 if(state.playing)throw Error('Arrête Play avant de dupliquer un projet.');if(hub.projectId===id&&!saveProject())throw Error('Enregistre le projet avant de le dupliquer.');
 const meta=indexed().find(p=>p.id===id),data=safeRead(PREFIX+id,null);if(!meta||!data)throw Error('Projet introuvable.');const next=uniqueId(),title=assertName(name||meta.name+' · copie'),copy=structuredClone(data);copy.name=title;
 for(const slot of Object.values(copy.workspaces||{}))if(slot.game){slot.game.id=next;if(slot.game.title===meta.name)slot.game.title=title}
 try{durableStorage.setItem(PREFIX+next,JSON.stringify(copy));saveMeta({...meta,id:next,name:title,updated:Date.now()})}catch(error){durableStorage.removeItem(PREFIX+next);throw error}return next;
}
const assertName=name=>{const n=String(name||'').trim().slice(0,64);if(!n)throw Error('Choisis un nom de projet.');return n};
// Ownership is set when a project is created under an account, or by the explicit recovery. Saving never changes
// it: a project saved while signed out keeps its owner, an unassigned project stays unassigned.
function saveMeta(meta){const rows=allIndexed(),old=rows.find(p=>p.id===meta.id);if(old&&!visibleTo(old))throw Error('Projet hors du compte.');const all=rows.filter(p=>p.id!==meta.id);all.unshift({...old,...meta,...(!old&&requiresHubIdentity()&&hubAccount?{ownerId:hubAccount}:{})});durableStorage.setItem(INDEX,JSON.stringify(all))}
export function saveProject(){
 if(!hub.projectId||state.playing)return false;
 const old=allIndexed().find(p=>p.id===hub.projectId);if(old&&!visibleTo(old))return false;
 stopAnimationEditorPreviews();
 hub.type=workspace.mode;gameProject.genre=genreForMode(gameProject.genre,workspace.mode);
 const data={version:5,...workspacePayload(),entities:state.entities,camera:state.camera,name:hub.projectName,type:hub.type,accent:hub.accent,assetPack:hub.assetPack,genre:hub.genre};
 return saveProjectSafely(durableStorage,PREFIX+hub.projectId,data,()=>saveMeta({id:hub.projectId,name:hub.projectName,type:hub.type,accent:hub.accent,assetPack:hub.assetPack,genre:hub.genre,updated:Date.now(),editorVersion:ENGINE_VERSION}));
}
// PROJECT.OPENED.01 — nine editor listeners wait for `warlike:project-opened` (Project panel lists, the create dialog,
// the behaviour drop status) and nothing ever sent it: after a switch of project they kept showing the previous one
// until some other change redrew them. Sent once the project is fully loaded, for a new project and an opened one.
function announceProjectOpened(projectId){if(typeof document!=='undefined')document.dispatchEvent(new CustomEvent('warlike:project-opened',{detail:{projectId}}))}
export function createProject(name,type,assetPack='starter',genre='sandbox'){
 if(state.playing)throw Error('Arrête Play avant de créer un projet.');
 if(hub.projectId)saveProject();
 name=assertName(name);if(!['2d','3d'].includes(type))throw Error('Type de projet invalide.');
 const chosenGenre='sandbox'; // Fresh projects never install packaged games. Older authored projects are left intact.
 const id=uniqueId(),slots={};for(const mode of ['2d','3d']){slots[mode]=entry(mode==='2d'?defaults2d():defaults3d());slots[mode].game={...freshGameProject(),id,title:name,genre:'sandbox',behaviorPolicy:'neutral-v1'}}
 const data={workspaceMode:type,workspaces:slots};
 if(!restoreWorkspaces(data))throw Error('Impossible de créer le projet.');
 gameProject.id=id;gameProject.title=name;
 Object.assign(hub,{projectId:id,projectName:name,type,accent:hub.accent||DEFAULT_ACCENT,assetPack:sanitizeAssetPack(assetPack),genre:chosenGenre});setHubAccent(hub.accent,{persist:false});state.demoGuide=slots[type].guide||'';resetHistory();record('Créer le projet '+name);saveProject();notify();(typeof window!=='undefined'&&typeof CustomEvent!=='undefined')&&window.dispatchEvent(new CustomEvent('warlike:hdri-project',{detail:{projectId:id}}));announceProjectOpened(id);return id;
}
export function openProject(id){
 requireOwned(id);
 if(state.playing)throw Error('Arrête Play avant de changer de projet.');
 if(hub.projectId&&hub.projectId!==id)saveProject();
 const meta=indexed().find(p=>p.id===id);
 if(!meta)throw Error('Projet introuvable.');
 const restored=restoreProjectSafely(durableStorage,PREFIX+id,data=>restoreWorkspaces(data));
 if(!restored)throw Error('Projet introuvable ou corrompu. Aucune copie de secours valide.');
 const {data,source}=restored;
 if(source!=='principal')console.warn('[WarLike Hub] Projet récupéré depuis sa sauvegarde de secours sans écraser l’original :',id);
 gameProject.id=id;if(!data.workspaces?.[workspace.mode]?.game?.title)gameProject.title=meta.name;
 Object.assign(hub,{projectId:id,projectName:meta.name,type:workspace.mode,accent:normalizeHubAccent(data.accent)||normalizeHubAccent(meta.accent)||DEFAULT_ACCENT,assetPack:sanitizeAssetPack(data.assetPack||meta.assetPack),genre:genreForMode(resolveGameGenre(data.workspaces?.[workspace.mode]?.game?.genre??data.genre??meta.genre,state.entities),workspace.mode)});setHubAccent(hub.accent,{persist:false});state.keys.clear();state.demoGuide=source==='principal'?'':'Projet récupéré depuis une sauvegarde de secours. Vérifie son contenu et enregistre une copie.';resetHistory();record('Ouvrir le projet '+meta.name+(source==='principal'?'':' · secours'));notify();(typeof window!=='undefined'&&typeof CustomEvent!=='undefined')&&window.dispatchEvent(new CustomEvent('warlike:hdri-project',{detail:{projectId:id}}));announceProjectOpened(id);return true;
}
export function chooseProjectGenre(id,genre){
 if(state.playing)throw Error('Arrête Play avant de changer le type de jeu.');
 const meta=indexed().find(p=>p.id===id);if(!meta)return false;const active=hub.projectId===id,data=active?null:safeRead(PREFIX+id,null),mode=active?workspace.mode:(['2d','3d'].includes(data?.workspaceMode)?data.workspaceMode:meta.type);
 if(!genreCompatible(genre,mode))throw Error('Ce type de jeu est incompatible avec le projet '+String(mode).toUpperCase()+'.');
 if(active){const previous=gameProject.genre;gameProject.genre=genre;if(!saveProject()){gameProject.genre=previous;throw Error('Le type de jeu n’a pas pu être enregistré.')}notify();return true}
 const slot=data?.workspaces?.[mode];if(!slot)return false;slot.game={...freshGameProject(),id,title:data.name||meta.name,behaviorPolicy:'legacy-v1',...slot.game,genre};data.genre=genre;durableStorage.setItem(PREFIX+id,JSON.stringify(data));meta.genre=genre;meta.type=mode;meta.updated=Date.now();saveMeta(meta);return true;
}
export function deleteProject(id){
 requireOwned(id);
 if(state.playing)throw Error('Arrête Play avant de supprimer.');
 durableStorage.removeItem(PREFIX+id);durableStorage.setItem(INDEX,JSON.stringify(allIndexed().filter(p=>p.id!==id)));
 if(hub.projectId===id){Object.assign(hub,{projectId:null,projectName:'Sans titre',type:'2d',accent:DEFAULT_ACCENT,assetPack:'starter',genre:'sandbox'});document.body?.style?.removeProperty('--project-accent')}
}
export function renameProject(id,name){
 name=assertName(name);
 const meta=indexed().find(p=>p.id===id);if(!meta)return false;
 if(hub.projectId===id){hub.projectName=name;saveProject()}
 else{meta.name=name;meta.updated=Date.now();saveMeta(meta);const data=safeRead(PREFIX+id,null);if(data){data.name=name;durableStorage.setItem(PREFIX+id,JSON.stringify(data))}}
 return true;
}
export function importLegacyProject(){
 if(requiresHubIdentity()&&hubAccount&&!confirm('Confirme que cette ancienne sauvegarde locale t’appartient avant de la récupérer dans ton compte.'))return false;
 if(state.playing)throw Error('Arrête Play avant la récupération.');
 const legacy=safeRead('warlike.scene.v1',null);
 if(!legacy?.entities)return false;
 const name='Projet précédent';
 const id=createProject(name,legacy.workspaceMode==='3d'?'3d':'2d');
 if(legacy.workspaces)restoreWorkspaces(legacy);
 else{
  replaceEntities(structuredClone(legacy.entities),'project-hub');state.nextId=Math.max(0,...state.entities.map(e=>e.id||0))+1;state.selected=state.entities.length?[state.entities[0].id]:[];gameProject.genre=genreForMode(resolveGameGenre(legacy.genre,state.entities),workspace.mode);notify();
 }
 saveProject();return id;
}
// Import portable project JSON and Hub backups into fresh local slots.
// Neither an archived project ID nor an archived owner grants access here.
export async function importHubFile(file){
 if(state.playing)throw Error('Arrête Play avant d’importer un projet.');
 const owner=hubAccount,current=hub.projectId;
 const checkSession=()=>{
  if(state.playing||owner!==hubAccount||current!==hub.projectId)throw Error('Compte ou projet modifié pendant l’import.');
 };
 let input;
 try{input=JSON.parse(await file.text())}catch{throw Error('Fichier JSON illisible.')}
 const archive=input?.format==='warlike.hub.backup.v1';
 const projects=archive?input.projects:[{scene:input}];
 if(!Array.isArray(projects)||!projects.length)throw Error('Archive de projets vide ou invalide.');
 const taken=new Set(listProjects().map(p=>p.name));
 const prepared=projects.map(row=>{
  const data=row?.scene,type=data?.workspaceMode;
  if(!['2d','3d'].includes(type)||!prepareWorkspaces(data))throw Error('Projet WarLike invalide. Choisis un projet JSON ou une sauvegarde du Hub.');
  const base=assertName(row.meta?.name||data.name||file.name.replace(/\.json$/i,'')||'Projet importé');
  let name=base;
  for(let i=2;taken.has(name);i++)name=base.slice(0,55)+' ('+i+')';
  taken.add(name);
  const id=uniqueId(),slot=data.workspaces[type];
  for(const key of ['2d','3d']){
   const game=data.workspaces[key].game;
   if(game!=null){
    if(typeof game!=='object'||Array.isArray(game))throw Error('Paramètres de projet invalides.');
    game.id=id;
   }
  }
  const meta={id,name,type,accent:normalizeHubAccent(data.accent)||DEFAULT_ACCENT,assetPack:sanitizeAssetPack(data.assetPack),
   genre:genreForMode(resolveGameGenre(slot.game?.genre??data.genre,slot.entities),type),updated:Date.now(),editorVersion:ENGINE_VERSION};
  const snapshot={version:5,workspaceMode:type,workspaces:data.workspaces,entities:slot.entities,camera:slot.camera,
   name,type,accent:meta.accent,assetPack:meta.assetPack,genre:meta.genre};
  return {meta,snapshot,hdri:data.environmentHdri};
 });
 checkSession();
 if(current&&!saveProject())throw Error('Enregistrement du projet actif impossible.');
 const {restoreProjectHdri,deleteProjectHdri}=await import('./project-hdri-assets.js');
 const models=archive?input.importedModels:input.importedAssets??input.importedModels;
 const written=[],environments=[];
 try{
  await restoreModelArchive(models);
  for(const {meta,hdri} of prepared)if(hdri!=null){
   await restoreProjectHdri(meta.id,hdri);environments.push(meta.id);
  }
  checkSession();
  for(const {meta,snapshot} of prepared){
   const key=PREFIX+meta.id;
   if(durableStorage.getItem(key)!=null)throw Error('Identifiant local déjà utilisé.');
   durableStorage.setItem(key,JSON.stringify(snapshot));written.push(key);
  }
  await flushDurableStorage();
  checkSession();
  if(durableStorageStatus().error)throw Error('Écriture locale impossible. Vérifie l’espace disponible.');
  const rows=prepared.map(({meta})=>({...meta,...(requiresHubIdentity()&&owner?{ownerId:owner}:{})}));
  durableStorage.setItem(INDEX,JSON.stringify([...rows,...allIndexed()]));
  await flushDurableStorage();
  checkSession();
  if(durableStorageStatus().error)throw Error('Impossible d’enregistrer la liste des projets.');
 }catch(error){
  if(written.length){
   const ids=new Set(written.map(key=>key.slice(PREFIX.length)));
   const rows=allIndexed();
   if(rows.some(p=>ids.has(p.id)))durableStorage.setItem(INDEX,JSON.stringify(rows.filter(p=>!ids.has(p.id))));
   for(const key of written)durableStorage.removeItem(key);
  }
  for(const id of environments)await deleteProjectHdri(id).catch(()=>{});
  throw error;
 }
 return prepared.map(p=>p.meta.id);
}

export function initHub(){
 if(globalThis.__WARLIKE_BUILD__)return;
 const modal=document.querySelector('#hubOverlay'),cards=document.querySelector('#hubProjects'),name=document.querySelector('#hubProjectName'),type=document.querySelector('#hubProjectType'),assetPackSelect=document.querySelector('#hubAssetPack'),genreSelect=document.querySelector('#hubProjectGenre'),message=document.querySelector('#hubMessage');
 // No game genre to choose: every new project is blank. The hidden field keeps the creation call unchanged.
 genreSelect.closest('label').hidden=true;
 const syncGenres=()=>{genreSelect.replaceChildren();const option=document.createElement('option');option.value='sandbox';option.textContent='Projet vierge';genreSelect.append(option);genreSelect.value='sandbox'};
 type.addEventListener('change',syncGenres);syncGenres();
 const title=document.querySelector('#studioProjectName');
 const projectSearch=document.querySelector('#hubProjectSearch'),projectFilter=document.querySelector('#hubProjectFilter'),projectCount=document.querySelector('#hubProjectCount');
 const picker=document.querySelector('#hubAccentColor'),hex=document.querySelector('#hubAccentHex'),palette=document.querySelector('#hubThemePalette'),reset=document.querySelector('#hubThemeReset');
 const currentAccent=()=>hub.projectId?hub.accent:(()=>{try{return normalizeHubAccent(durableStorage.getItem(THEME_KEY))||DEFAULT_ACCENT}catch{return DEFAULT_ACCENT}})();
 const commitAccent=value=>{
  if(!setHubAccent(value)){hex.value=picker.value;message.textContent='Couleur invalide : utilise le format #RRGGBB.';return}
  picker.value=hex.value=value.toLowerCase();message.textContent='';
  palette.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.color===value.toLowerCase())));
 };
 for(const color of hubAccentPresets){
  const button=document.createElement('button');button.type='button';button.className='hub-theme-swatch';
  button.dataset.color=color;button.style.backgroundColor=color;button.title=color;button.setAttribute('aria-label','Couleur '+color);
  button.onclick=()=>commitAccent(color);palette.append(button);
 }
 picker.oninput=()=>{setHubAccent(picker.value,{persist:false});hex.value=picker.value};
 picker.onchange=()=>commitAccent(picker.value);
 hex.onchange=()=>commitAccent(hex.value.trim());
 reset.onclick=()=>commitAccent(DEFAULT_ACCENT);
 commitAccent(currentAccent());

 let wasPlaying=false;
 // The label is clipped in the toolbar; the tooltip always shows it in full.
 const updateTitle=()=>{title.textContent=hub.projectName+(hub.projectId?' · '+workspace.mode.toUpperCase():'');title.title=title.textContent};
 const hide=()=>{if(!hub.projectId&&!hasHubIdentity())return;document.dispatchEvent(new CustomEvent('warlike:asset-pack-change',{detail:{projectId:hub.projectId,assetPack:hub.assetPack}}));modal.hidden=true;document.body.classList.remove('hub-open');document.dispatchEvent(new Event('warlike:project'));updateTitle()};
 const show=()=>{if(state.playing)return;saveProject();picker.value=hex.value=hub.accent;setHubAccent(hub.accent,{persist:false});modal.hidden=false;document.body.classList.add('hub-open');render();message.textContent='';document.dispatchEvent(new Event('warlike:hub-opened'))};
 const run=cb=>{try{if(cb()===false)return;picker.value=hex.value=hub.accent;setHubAccent(hub.accent,{persist:false});hide()}catch(e){message.textContent=e.message}};
 function render(){
  cards.replaceChildren();
  const allProjects=listProjects();
  document.querySelector('#hubTotalProjects').textContent=String(allProjects.length);
  document.querySelector('#hub2dProjects').textContent=String(allProjects.filter(p=>p.type==='2d').length);
  document.querySelector('#hub3dProjects').textContent=String(allProjects.filter(p=>p.type==='3d').length);
  document.querySelector('#hubLastProject').textContent=allProjects.length&&Number.isFinite(allProjects[0].updated)?new Date(allProjects[0].updated).toLocaleDateString('fr-FR'):'—';
  const projects=allProjects.filter(p=>(projectFilter.value==='all'||p.type===projectFilter.value)&&p.name.toLocaleLowerCase().includes(projectSearch.value.trim().toLocaleLowerCase()));
  projectCount.textContent=projects.length+' projet'+(projects.length>1?'s':'');
  if(!projects.length){const empty=document.createElement('p');empty.className='hub-empty-projects';empty.textContent=projectSearch.value||projectFilter.value!=='all'?'Aucun projet ne correspond à ta recherche.':'Crée un projet ou importe un fichier JSON WarLike.';cards.append(empty)}
  for(const p of projects){
   const item=document.createElement('div');item.className='hub-project-card';item.dataset.projectId=p.id;
   const info=document.createElement('div');const heading=document.createElement('strong');heading.textContent=p.name;
   const detail=document.createElement('small');detail.textContent=p.type.toUpperCase()+' · Assets : '+({starter:'WarLike',kenney:'Kenney CC0',community:'Community CC0',both:'Kenney + Community'}[sanitizeAssetPack(p.assetPack)])+' · '+new Date(p.updated).toLocaleString();item.style.borderLeft='4px solid '+(normalizeHubAccent(p.accent)||DEFAULT_ACCENT);
   info.append(heading,detail);
   if(p.id===hub.projectId){const current=document.createElement('span');current.className='hub-current-pill';current.textContent='Actif';info.append(current)}
   const open=document.createElement('button');open.textContent='Ouvrir';open.onclick=()=>run(()=>openProject(p.id));
   const edit=document.createElement('button');edit.textContent='Renommer';edit.title='Renommer ce projet';edit.onclick=()=>{const next=prompt('Nouveau nom du projet',p.name);if(next!==null){try{renameProject(p.id,next);render()}catch(e){message.textContent=e.message}}};
   const del=document.createElement('button');del.textContent='×';del.title='Supprimer ce projet local';del.onclick=()=>{if(confirm('Supprimer définitivement le projet « '+p.name+' » ?')){try{deleteProject(p.id);render()}catch(error){message.textContent=error.message}}};
   const packs=document.createElement('select');packs.className='hub-project-pack';packs.setAttribute('aria-label','Pack d’assets de '+p.name);
   for(const [id,label] of [['starter','WarLike intégré'],['kenney','Kenney CC0'],['community','Community CC0'],['both','Kenney + Community']]){const option=document.createElement('option');option.value=id;option.textContent=label;packs.append(option)}
   packs.value=sanitizeAssetPack(p.assetPack);packs.disabled=p.type!=='3d';packs.title=p.type==='3d'?'Changer le pack de ce projet':'Packs 3D disponibles seulement pour projets 3D';
   packs.onchange=()=>{try{chooseProjectAssets(p.id,packs.value);render()}catch(error){message.textContent=error.message}};
   item.append(info,packs,open,edit,del);cards.append(item);
  }
  document.querySelector('#hubLegacy').hidden=!hasHubIdentity()||!safeRead('warlike.scene.v1',null)?.entities;
 }
 const diagnosticPanel=modal.querySelector('#hubDiagnostics');
 const diagnosticResult=modal.querySelector('#hubDiagnosticsResult');
 let latestDiagnostic=null;
 const showDiagnostics=()=>{
  diagnosticPanel.hidden=false;
  if(!hub.projectId){diagnosticResult.textContent='Ouvre ou crée un projet pour analyser sa scène.';modal.querySelector('#hubDiagnosticsDownload').disabled=true;return}
  latestDiagnostic=inspectProject({entities:state.entities,name:hub.projectName,type:workspace.mode,assetLookup:get3dAsset});
  modal.querySelector('#hubDiagnosticsDownload').disabled=false;
  diagnosticResult.replaceChildren();
  const summary=document.createElement('p');
  summary.textContent=latestDiagnostic.summary.entities+' objets · '+latestDiagnostic.summary.players+' joueurs · '+latestDiagnostic.summary.errors+' erreurs · '+latestDiagnostic.summary.warnings+' avertissements';
  diagnosticResult.append(summary);
  const list=document.createElement('ul');
  for(const issue of latestDiagnostic.issues){
   const line=document.createElement('li');line.dataset.severity=issue.severity;
   line.append(document.createTextNode(issue.severity.toUpperCase()+' · '+issue.message));
   if(issue.entityId!==null&&state.entities.some(o=>o.id===issue.entityId)){
    const locate=document.createElement('button');locate.type='button';locate.textContent='Sélectionner';
    locate.title='Afficher l’objet concerné dans la hiérarchie et dans l’Inspector';
    locate.onclick=()=>{
     state.selected=[issue.entityId];hide();notify();
     document.querySelector('#sceneTab')?.click();
     document.dispatchEvent(new Event('warlike:change'));
    };
    line.append(' ',locate);
   }
   list.append(line);
  }
  diagnosticResult.append(list);
 };
 modal.querySelector('#hubDiagnosticsClose').onclick=()=>{diagnosticPanel.hidden=true};
 modal.querySelector('#hubDiagnosticsDownload').onclick=()=>{if(latestDiagnostic)downloadDiagnostic(latestDiagnostic)};
 const launch=mode=>{
  assetPackSelect.disabled=mode!=='3d';
  if(hub.projectId&&hub.type===mode){hide();return}
  type.value=mode;syncGenres();
  name.value=mode==='3d'?'Mon jeu 3D':'Mon jeu 2D';
  message.textContent='Module '+mode.toUpperCase()+' sélectionné : crée un projet ou ouvre un projet récent de ce type.';
  name.focus();
 };
 modal.querySelectorAll('[data-hub-app]').forEach(button=>button.onclick=()=>{
  const app=button.dataset.hubApp;
  if(app==='2d'||app==='3d'){launch(app);return}
  if(app==='diagnostics'){showDiagnostics();return}
  if(app==='assets'){
   if(!hub.projectId){
    type.value='3d';syncGenres();assetPackSelect.disabled=false;
    assetPackSelect.focus();assetPackSelect.scrollIntoView({block:'center',behavior:'smooth'});
    message.textContent='Choisis un pack puis crée un projet 3D.';
    return;
   }
   render();
   const current=Array.from(cards.querySelectorAll('.hub-project-card')).find(card=>card.querySelector('.hub-current-pill'));
   const chooser=current?.querySelector('.hub-project-pack');
   if(chooser&&!chooser.disabled){chooser.focus();chooser.scrollIntoView({block:'center',behavior:'smooth'});message.textContent='Choisis le pack de ton projet puis ouvre-le dans Studio.'}
   else{type.value='3d';syncGenres();assetPackSelect.disabled=false;assetPackSelect.focus();message.textContent='Crée un projet 3D pour sélectionner des packs 3D.'}
   return;
  }
 });
 document.addEventListener('warlike:hub-imported',event=>{
  const ids=event.detail;
  projectSearch.value='';projectFilter.value='all';render();
  if(ids.length===1)run(()=>openProject(ids[0]));
  else message.textContent=ids.length+' projets importés dans ce navigateur.';
 });
 const backupAll=modal.querySelector('#hubBackupAll');
 backupAll.addEventListener('click',async()=>{
  try{
   const exportAccount=hubAccount;
   if(hub.projectId&&!state.playing&&!saveProject())throw Error('Sauvegarde du projet actif impossible.');
   const projects=listProjects();
   if(!projects.length){message.textContent='Aucun projet à sauvegarder.';return}
   const archive={format:'warlike.hub.backup.v1',exportedAt:new Date().toISOString(),projects:projects.map(meta=>({meta,scene:safeRead(PREFIX+meta.id,null)}))};
   if(archive.projects.some(entry=>!entry.scene))throw Error('Un projet est introuvable : archive interrompue.');
   archive.importedModels=await portableModelArchive(archive.projects);
   if(exportAccount!==hubAccount)throw Error('Compte modifié pendant l’export.');
   const blob=new Blob([JSON.stringify(archive,null,2)],{type:'application/json'});
   const url=URL.createObjectURL(blob);const link=document.createElement('a');
   link.href=url;link.download='warlike-projets-'+new Date().toISOString().slice(0,10)+'.json';
   link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
   message.textContent=projects.length+' projet(s) exporté(s) en archive JSON. Conserve ce fichier en sécurité.';
  }catch(error){message.textContent='Export impossible : '+error.message}
 });
 document.addEventListener('warlike:hub-auth',()=>{if(!hasHubIdentity()){modal.hidden=false;document.body.classList.add('hub-open');diagnosticResult.replaceChildren();latestDiagnostic=null}render()});
 document.addEventListener('warlike:hub-refresh',render);
 projectSearch.addEventListener('input',render);
 projectFilter.addEventListener('change',render);
 type.addEventListener('change',()=>{assetPackSelect.disabled=type.value!=='3d'});
 assetPackSelect.disabled=type.value!=='3d';
 modal.addEventListener('keydown',e=>{if(e.key==='Escape'&&!state.playing&&hub.projectId){e.preventDefault();hide()}});
 document.querySelector('#hubCreate').onclick=()=>run(()=>createProject(name.value,type.value,assetPackSelect.value,genreSelect.value));
 document.querySelector('#hubLegacy').onclick=()=>run(importLegacyProject);
 document.querySelector('#hubOpen').onclick=show;
 document.querySelector('#hubClose').onclick=hide;
 document.querySelector('#hubSave').onclick=()=>{
  const saved=saveProject();updateTitle();
  const status=document.getElementById('saveStatus');
  if(status)status.textContent=saved?'Enregistré dans ce navigateur':'Échec local · ouvre un projet et arrête Play';
  if(saved)document.dispatchEvent(new Event('warlike:project-saved-manually'));
 };
 document.addEventListener('warlike:change',()=>{if(hub.projectId)updateTitle()});
 // The autosave writes the whole project: only after a change or something the author did (mouse, keyboard), never in
 // the middle of a drag, and once in a while anyway. An idle editor used to serialize the project every 2.6 seconds.
 let unsaved=true,held=false,lastAutosave=0;
 const mark=()=>{unsaved=true};
 for(const type of ['warlike:change','warlike:project-opened','input','change','keyup','drop'])document.addEventListener(type,mark,true);
 window.addEventListener('pointerdown',()=>{held=true;unsaved=true},true);
 for(const type of ['pointerup','pointercancel','blur','wheel'])window.addEventListener(type,()=>{held=type==='wheel'&&held;unsaved=true},{capture:true,passive:true});
 setInterval(()=>{
  if(state.playing||!hub.projectId||held||hasAnimationEditorPreviews()||!unsaved&&performance.now()-lastAutosave<30000)return;
  if(saveProject()){unsaved=false;lastAutosave=performance.now()}
 },2600);
 window.addEventListener('pagehide',()=>saveProject());
 modal.hidden=false;document.body.classList.add('hub-open');render();
}
