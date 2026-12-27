import {state,notify} from '../core/state.js';
import {gameProject} from '../core/game-project.js';
import {workspace} from '../core/workspaces.js';
import {saveProject,hub} from '../core/project-hub.js';
import {record} from '../core/history.js';
import {newId,applyScriptSave,applyScriptDelete,applyScriptDeleteMany,refreshAttachedScript,scriptCarriers,templates,languageFor} from '../../script-editor/core.js';
import {readInstalledLibraryScripts} from '../core/library-bundle.js';

export function initScriptStudio(){
 if(document.getElementById('scriptStudioPanel'))return;
 const panel=document.createElement('section');panel.id='scriptStudioPanel';panel.className='script-studio-window';panel.hidden=true;panel.setAttribute('aria-label','WarLike Script Studio');
 const header=document.createElement('header'),title=document.createElement('strong');title.textContent='⌘ WarLike Script Studio';
 const maximize=document.createElement('button');maximize.textContent='⛶';maximize.title='Agrandir ou restaurer Script Studio';maximize.onclick=()=>panel.classList.toggle('maximized');
 const standalone=document.createElement('button');standalone.textContent='↗ Autonome';
 const importLibrary=document.createElement('button');importLibrary.type='button';importLibrary.textContent='↓ Scripts Library';importLibrary.title='Importer un script archivé dans le projet courant, sans l’exécuter';
 const close=document.createElement('button');close.textContent='×';close.setAttribute('aria-label','Fermer Script Studio');close.onclick=()=>{panel.hidden=true};
 const frame=document.createElement('iframe');frame.title='Éditeur de scripts WarLike';header.append(title,importLibrary,standalone,maximize,close);panel.append(header,frame);document.body.append(panel);
 const menuButton=document.createElement('button');menuButton.id='openScriptStudio';menuButton.type='button';menuButton.textContent='⌘ Script Studio · éditeur de code';
 const windowMenu=[...document.querySelectorAll('#studioMenus details')].find(d=>d.querySelector('summary')?.textContent==='Window');
 (windowMenu?.querySelector('.studio-dropdown')||document.getElementById('studioPrimaryActions')||document.body).append(menuButton);
 let session=null,channel=null,context=null,selectedScript=null,selectedEntity=null,pendingAttach=null,childWindow=null;const answered=new Map(),deletedIds=new Set();
 const cacheKey=()=> 'warlike.script-sources.'+gameProject.id+'.'+workspace.mode;
 const currentContext=()=>gameProject.id+'|'+workspace.mode;
 const snapshot=()=>({type:'init',session,binding:{projectId:gameProject.id,mode:workspace.mode,entityId:selectedEntity},title:gameProject.title,activeScriptId:selectedScript,scripts:structuredClone(gameProject.scripts||[])});
 function send(message){const data={...message,session};channel?.postMessage(data);if(frame.contentWindow)frame.contentWindow.postMessage(data,location.origin)}
 function restoreSources(){try{const saved=JSON.parse(localStorage.getItem(cacheKey())||'[]');for(const script of saved)if(!(gameProject.scripts||[]).some(s=>s.id===script.id))applyScriptSave(gameProject,{baseRevision:0,script})}catch{}}
 function receive(message){
  if(!message||message.session!==session)return;
  if(message.type==='ready'){if(context===currentContext())send(snapshot());return}
  if(!['save','delete','deleteMany'].includes(message.type)||typeof message.requestId!=='string')return;
  if(answered.has(message.requestId)){send(answered.get(message.requestId));return}
  let response;
  try{
   if(context!==currentContext()||message.binding?.projectId!==gameProject.id||message.binding?.mode!==workspace.mode)throw Error('Le projet actif a changé. Rouvre Script Studio depuis ce projet.');
   if(state.playing)throw Error('Arrête Play avant d’actualiser les sources du projet. Le fichier sauvegardé reste disponible dans Script Studio.');
   if(message.type==='deleteMany'){
    const result=deleteProjectScripts(message.items);
    response={type:'ack',requestId:message.requestId,...result};
    answered.set(message.requestId,response);send(response);return;
   }
   if(message.type==='delete'){
    const result=deleteProjectScript(message.scriptId,message.baseRevision);
    response={type:'ack',requestId:message.requestId,...result};
    answered.set(message.requestId,response);send(response);return;
   }
   if(deletedIds.has(message.script?.id))throw Error('Ce script a été supprimé. Crée un nouveau fichier.');
   // The file of the project is saved, and the objects that use it follow. Only a script just created for an object
   // (« Script C# » of its Inspector) is attached to it, once: never another file saved in the same window.
   const target=pendingAttach?.scriptId===message.script?.id?state.entities.find(e=>e.id===pendingAttach.entityId)||null:null;
   const oldScripts=structuredClone(gameProject.scripts||[]),touched=[...new Set([...scriptCarriers(gameProject,message.script?.id,state.entities),...(target?[target]:[])])].map(o=>[o,structuredClone(o)]);
   const result=applyScriptSave(gameProject,message,target);
   if(result.ok){
    refreshAttachedScript(gameProject,result.script,state.entities);if(target)pendingAttach=null;
    try{localStorage.setItem(cacheKey(),JSON.stringify(gameProject.scripts));if(hub.projectId&&!saveProject())throw Error('La sauvegarde du projet a échoué. Le fichier reste sauvegardé dans Script Studio.');}
    catch(error){try{localStorage.setItem(cacheKey(),JSON.stringify(oldScripts))}catch{}gameProject.scripts=oldScripts;for(const [o,old] of touched){for(const key of Object.keys(o))delete o[key];Object.assign(o,old)}throw error}
    record('Enregistrer le script '+result.script.name);notify();send({type:'saved',script:result.script});
   }
   response={type:'ack',requestId:message.requestId,...result};
  }catch(error){response={type:'ack',requestId:message.requestId,ok:false,error:error.message}}
  answered.set(message.requestId,response);if(answered.size>128)answered.delete(answered.keys().next().value);send(response);
 }
 window.addEventListener('message',event=>{if(event.origin===location.origin&&event.source===frame.contentWindow)receive(event.data)});
 function deleteProjectScript(id,revision){
  if(state.playing)throw Error('Arrête Play avant de supprimer un script.');
  const oldScripts=structuredClone(gameProject.scripts||[]),oldScenes=structuredClone(gameProject.scenes||[]),oldEntities=state.entities.map(o=>[o,structuredClone(o)]);
  const result=applyScriptDelete(gameProject,id,state.entities,revision);
  if(!result.ok)return result;
  try{localStorage.setItem(cacheKey(),JSON.stringify(gameProject.scripts));if(hub.projectId&&!saveProject())throw Error('Sauvegarde impossible. Suppression annulée.');}
  catch(error){gameProject.scripts=oldScripts;gameProject.scenes=oldScenes;for(const [o,old] of oldEntities){for(const k of Object.keys(o))delete o[k];Object.assign(o,old)}try{localStorage.setItem(cacheKey(),JSON.stringify(oldScripts))}catch{}throw error}
  deletedIds.add(id);if(selectedScript===id)selectedScript=null;sentSignature=signature();
  record('Supprimer le script du projet');notify();if(session&&context===currentContext())send({type:'deleted',scriptId:id});return result;
 }
 // Several scripts in one go: one history entry, one save, all or nothing.
 function deleteProjectScripts(items){
  if(state.playing)throw Error('Arrête Play avant de supprimer des scripts.');
  const oldScripts=structuredClone(gameProject.scripts||[]),oldScenes=structuredClone(gameProject.scenes||[]),oldEntities=state.entities.map(o=>[o,structuredClone(o)]);
  const result=applyScriptDeleteMany(gameProject,items,state.entities);
  if(!result.ok)return result;
  try{localStorage.setItem(cacheKey(),JSON.stringify(gameProject.scripts));if(hub.projectId&&!saveProject())throw Error('Sauvegarde impossible. Suppression annulée.');}
  catch(error){gameProject.scripts=oldScripts;gameProject.scenes=oldScenes;for(const [o,old] of oldEntities){for(const k of Object.keys(o))delete o[k];Object.assign(o,old)}try{localStorage.setItem(cacheKey(),JSON.stringify(oldScripts))}catch{}throw error}
  for(const id of result.deletedIds){deletedIds.add(id);if(selectedScript===id)selectedScript=null}
  sentSignature=signature();
  record('Supprimer '+result.deletedIds.length+' scripts du projet');notify();if(session&&context===currentContext())send({type:'deleted',scriptIds:result.deletedIds});return result;
 }
 // The project's scripts as the editor last saw them. When they change outside the editor (undo, redo, another
 // tool), the editor is told, a script that exists again can be saved again, and the source cache follows, so that
 // a deleted script is not brought back the next time Script Studio opens.
 const signature=()=>(gameProject.scripts||[]).map(s=>s.id+':'+s.revision+':'+s.name+':'+(s.folder||'')).join('|');
 let sentSignature='';
 document.addEventListener('warlike:change',()=>{
  const now=signature();if(now===sentSignature)return;sentSignature=now;
  // The cache only exists for projects Script Studio was opened on; it then follows every change of the scripts.
  try{if(localStorage.getItem(cacheKey())!==null)localStorage.setItem(cacheKey(),JSON.stringify(gameProject.scripts||[]))}catch{}
  if(context!==currentContext())return;
  const present=new Set((gameProject.scripts||[]).map(s=>s.id));for(const id of [...deletedIds])if(present.has(id))deletedIds.delete(id);
  if(session)send({type:'scripts',scripts:structuredClone(gameProject.scripts||[])});
 });
 document.addEventListener('warlike:script-delete',event=>{const id=event.detail?.scriptId;if(!id||state.playing)return;const script=gameProject.scripts?.find(s=>s.id===id);if(!script)return alert('Script absent des sources du projet. Retire uniquement le composant.');if(!confirm('Supprimer '+script.name+' du projet et de tous ses objets ?'))return;try{const result=deleteProjectScript(id,script.revision);if(!result.ok)alert(result.error)}catch(error){alert(error.message)}});
 function open({scriptId=null,entityId:asked,language='warscript',autonomous=false}={}){
  const entityId=asked===undefined?state.selected.at(-1):asked;
  if(state.playing){alert('Arrête Play avant de modifier un script.');return}
  gameProject.scripts??=[];restoreSources();
  selectedEntity=entityId;const entity=state.entities.find(e=>e.id===entityId);
  const known=new Set(gameProject.scripts.map(s=>s.id));
  let script=gameProject.scripts.find(s=>s.id===scriptId)||gameProject.scripts.find(s=>entity?.scripts?.includes(s.id)&&s.language===language);
  if(!script&&['javascript','typescript'].includes(language)){const attached=entity?.webScripts?.find(s=>s.scriptId===scriptId)||entity?.webScripts?.find(s=>s.language===language);if(attached){script={id:attached.scriptId,name:attached.name,source:attached.source,language:attached.language,compiledFrom:attached.compiledFrom,compiledSource:attached.compiledSource,revision:0};gameProject.scripts.push(script)}}
  if(!script&&['warscript','gdscript'].includes(language)){const attached=entity?.warScripts?.find(s=>s.scriptId===scriptId)||entity?.warScripts?.find(s=>languageFor(s.name)===language);if(attached){script={id:attached.scriptId,name:attached.name,source:attached.source,language:languageFor(attached.name),revision:0};gameProject.scripts.push(script)}}
  if(!script&&language==='csharp'&&entity?.csharpScript?.source){script={id:entity.csharpScript.scriptId||newId(),name:(entity.csharpScript.name||'MyBehaviour').replace(/\.cs$/i,'')+'.cs',source:entity.csharpScript.source,language:'csharp',revision:0};gameProject.scripts.push(script)}
  if(!script){const name={warscript:'NewBehaviourScript.wls',gdscript:'Rotation.gd',csharp:'MyBehaviour.cs',javascript:'script.js',typescript:'script.ts',python:'script.py',cpp:'script.cpp'}[language]||'script.txt';script={id:newId(),name,source:templates[language]||'',language:languageFor(name),revision:0};gameProject.scripts.push(script)}
  // Asked from an object, and not a file of the project yet: its first save links the two.
  pendingAttach=asked!=null&&entity&&!known.has(script.id)?{entityId:entity.id,scriptId:script.id}:null;
  selectedScript=script.id;if(context!==currentContext())deletedIds.clear();context=currentContext();sentSignature=signature();answered.clear();channel?.close();session=newId();
  if(typeof BroadcastChannel!=='undefined'){channel=new BroadcastChannel('warlike.script-studio.'+session);channel.onmessage=e=>receive(e.data)}
  const url=new URL('./script-editor/index.html',location.href);url.searchParams.set('session',session);url.searchParams.set('project',gameProject.id);url.searchParams.set('mode',workspace.mode);
  if(autonomous){childWindow=window.open(url.href,'warlike-script-'+session);if(!childWindow)alert('Autorise les fenêtres pour ouvrir Script Studio, ou utilise le panneau intégré.');return}
  url.searchParams.set('embedded','1');frame.src=url.href;panel.hidden=false;
 }
 importLibrary.onclick=async()=>{
  if(state.playing)return alert('Arrête Play avant d’importer des scripts.');
  try{
   const sources=await readInstalledLibraryScripts();
   if(!sources.length)return alert('Aucun script Library installé. Utilise Library → Pack Builder pour importer des scripts.');
   const choices=sources.map((f,i)=>(i+1)+'. '+f.filename).join('\n');
   const answer=prompt('Importer quel script Library dans le projet actif ? Saisis son numéro :\n'+choices);
   if(answer===null)return;
   const index=Number(answer)-1;
   if(!Number.isInteger(index)||index<0||index>=sources.length)throw Error('Numéro de script invalide.');
   const source=sources[index],script={id:newId(),name:source.filename,source:source.text,revision:0};
   const result=applyScriptSave(gameProject,{baseRevision:0,script},null);
   if(!result.ok)throw Error('Script refusé ou version incompatible.');
   try{localStorage.setItem(cacheKey(),JSON.stringify(gameProject.scripts));if(hub.projectId&&!saveProject())throw Error('Le projet n’a pas pu être sauvegardé.');}
   catch(error){gameProject.scripts=gameProject.scripts.filter(s=>s.id!==script.id);throw error;}
   record('Importer le script Library '+script.name);notify();
   // Do not attach to an entity: explicit user action is required to execute.
   open({scriptId:result.script.id,entityId:null,language:languageFor(result.script.name)});
   alert('Script ajouté dans Script Studio. Il ne sera exécuté que si tu l’attaches volontairement à un objet et lances le moteur compatible.');
  }catch(error){alert('Import de script refusé : '+error.message);}
 };
 standalone.onclick=()=>{if(!session)return open({autonomous:true});const url=new URL('./script-editor/index.html',location.href);url.searchParams.set('session',session);url.searchParams.set('project',gameProject.id);url.searchParams.set('mode',workspace.mode);childWindow=window.open(url.href,'warlike-script-'+session);};menuButton.onclick=()=>{windowMenu?.removeAttribute('open');open()};
 document.addEventListener('warlike:script-open',event=>open(event.detail||{}));
 // Refresh already-open viewers when another editor in the engine saves C#.
 document.addEventListener('warlike:change',()=>{if(!session||context!==currentContext())return;for(const entity of state.entities){const source=entity.csharpScript,script=gameProject.scripts?.find(s=>s.id===source?.scriptId);if(script&&script.source!==source.source){const result=applyScriptSave(gameProject,{baseRevision:script.revision,script:{...script,name:source.name.replace(/\.cs$/i,'')+'.cs',source:source.source}},entity);if(result.ok){send({type:'saved',script:result.script});try{localStorage.setItem(cacheKey(),JSON.stringify(gameProject.scripts));if(hub.projectId&&!saveProject())throw Error('La sauvegarde du projet a échoué. Le fichier reste sauvegardé dans Script Studio.');}catch{}}}}});
}
