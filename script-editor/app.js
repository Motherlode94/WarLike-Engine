import {nativeBridgeRequest,setNativeBridgeToken} from '../js/core/native-bridge-client.js';
import {setupWvcBridge} from './wvc-bridge.js';
import {authorizeScripts} from '../js/core/script-trust.js';
import {compileGDScript,compileWarScript,runWarScriptPreview} from './warscript.js';
import {convertWarScriptToCSharp} from './warscript-to-csharp.js';
import {convertWarScriptToUnity} from './warscript-to-unity.js';
import {ScriptDocument,MAX_SOURCE,newId,languageFor,templates,templateFor,readLinkedFile,saveLinkedFile,selectionAfterClick,renamedScript,duplicateScriptName,reconcileWithProject,searchScripts,quickOpenMatches,scriptFolder,scriptExplorerFolders,scriptExplorerRows,scriptExplorerPreferences,validateExplorerMoves} from './core.js';

const $=id=>document.getElementById(id),params=new URLSearchParams(location.search),embedded=params.get('embedded')==='1',session=params.get('session');
document.body.classList.toggle('is-embedded',embedded);
$('engineLink').hidden=!session;
const scope=params.get('project')||'standalone',storageKey='warlike.script-studio.v1.'+scope+':'+(params.get('mode')||'files');
const docs=new Map(),models=new Map(),viewStates=new Map(),origin=location.origin;
const explorerKey=storageKey+'.explorer.v1';
let explorer=scriptExplorerPreferences(null);
try{explorer=scriptExplorerPreferences(JSON.parse(localStorage.getItem(explorerKey)||'null'))}catch{}
const rememberExplorer=()=>{try{localStorage.setItem(explorerKey,JSON.stringify(explorer))}catch{status('Préférences de l’explorateur non enregistrées : stockage indisponible.',true)}};
function applyExplorerLayout(){
 document.body.style.setProperty('--script-sidebar-width',explorer.width+'px');
 document.body.style.setProperty('--script-details-height',explorer.detailsHeight+'px');
 document.body.classList.toggle('sidebar-hidden',explorer.hidden);
 $('sidebarResize').setAttribute('aria-valuenow',String(explorer.width));
 $('sidebarDetailsResize').setAttribute('aria-valuenow',String(explorer.detailsHeight));
 $('explorerButton').setAttribute('aria-expanded',String(!explorer.hidden));
}
function setExplorerHidden(value){explorer.hidden=value;applyExplorerLayout();rememberExplorer()}
function initExplorerLayout(){
 applyExplorerLayout();
 for(const [id,key] of [['linkedDetails','linkedOpen'],['keyboardDetails','keysOpen']]){
  const el=$(id);el.open=explorer[key];el.addEventListener('toggle',()=>{if(explorer[key]!==el.open){explorer[key]=el.open;rememberExplorer()}});
 }
 for(const [id,key,axis,fallback,min,max] of [['sidebarResize','width','x',230,140,600],['sidebarDetailsResize','detailsHeight','y',260,64,600]]){
  const el=$(id);el.setAttribute('aria-valuemin',String(min));el.setAttribute('aria-valuemax',String(max));
  let drag=null;
  const set=value=>{explorer[key]=Math.max(min,Math.min(max,Math.round(value)));applyExplorerLayout()};
  el.addEventListener('pointerdown',e=>{if(e.button!==0)return;e.preventDefault();el.setPointerCapture(e.pointerId);drag={id:e.pointerId,at:axis==='x'?e.clientX:e.clientY,size:axis==='x'?$('sidebar').getBoundingClientRect().width:$('sidebarDetails').getBoundingClientRect().height};el.classList.add('dragging')});
  el.addEventListener('pointermove',e=>{if(!drag||drag.id!==e.pointerId)return;const delta=(axis==='x'?e.clientX:e.clientY)-drag.at;set(drag.size+(axis==='x'?delta:-delta))});
  const stop=e=>{if(!drag||drag.id!==e.pointerId)return;drag=null;el.classList.remove('dragging');rememberExplorer()};
  for(const name of ['pointerup','pointercancel','lostpointercapture'])el.addEventListener(name,stop);
  el.addEventListener('dblclick',()=>{set(fallback);rememberExplorer()});
  el.addEventListener('keydown',e=>{let delta=0;const step=e.shiftKey?32:8;if(axis==='x'){if(e.key==='ArrowRight')delta=step;if(e.key==='ArrowLeft')delta=-step}else{if(e.key==='ArrowUp')delta=step;if(e.key==='ArrowDown')delta=-step}if(delta||e.key==='Home'){e.preventDefault();set(e.key==='Home'?fallback:explorer[key]+delta);rememberExplorer()}});
 }
}
initExplorerLayout();
$('resetExplorerLayout').onclick=()=>{const folders=explorer.folders;explorer=scriptExplorerPreferences({version:1,folders});applyExplorerLayout();$('linkedDetails').open=explorer.linkedOpen;$('keyboardDetails').open=explorer.keysOpen;rememberExplorer()};
let activeId=null,editor=null,monaco=null,updating=false,connected=false,host=null,binding=null,polling=false,editorFont=13,checkingProblems=false;
const channel=session&&typeof BroadcastChannel!=='undefined'?new BroadcastChannel('warlike.script-studio.'+session):null;
const current=()=>docs.get(activeId),safePost=message=>{const data={...message,session};if(channel)channel.postMessage(data);if(embedded)parent.postMessage(data,origin)};
function status(message,error=false){$('status').textContent=message;document.querySelector('.statusbar').classList.toggle('error',error)}
function log(message){const row=document.createElement('div');row.textContent=new Date().toLocaleTimeString()+'  '+message;$('output').prepend(row);while($('output').children.length>60)$('output').lastChild.remove()}
function persist(){
 const records=[...docs.values()].map(d=>({...d.record(),text:d.text,baseText:d.baseText}));
 localStorage.setItem(storageKey,JSON.stringify({activeId,tabs:openTabs.filter(id=>docs.has(id)),docs:records}));
}
function preserve(){try{persist()}catch{status('Brouillon en mémoire · stockage navigateur plein ou indisponible.',true)}}
function labelName(d){return (d.dirty?'● ':'')+d.name}
// ---- tabs: the files being worked on. The explorer lists every script; a tab is only an open view of one. ----
// Closing a tab never removes a script: it stays in the explorer, with its unsaved changes if it has some.
const openTabs=[];
const openTab=id=>{if(docs.has(id)&&!openTabs.includes(id))openTabs.push(id)};
function closeTabs(ids){
 const closing=new Set(ids.filter(id=>openTabs.includes(id)));if(!closing.size)return;
 const order=[...openTabs],at=order.indexOf(activeId),kept=order.filter(id=>!closing.has(id)),unsaved=[...closing].filter(id=>docs.get(id)?.dirty).length;
 openTabs.splice(0,openTabs.length,...kept);
 if(closing.has(activeId)){
  if(editor&&activeId)viewStates.set(activeId,editor.saveViewState());
  // The tab that takes over is the nearest one still open: the next on the right, else the previous one.
  let next=null;for(let k=at+1;k<order.length&&!next;k++)if(!closing.has(order[k]))next=order[k];for(let k=at-1;k>=0&&!next;k--)if(!closing.has(order[k]))next=order[k];
  activeId=next;if(activeId)setSelection([activeId],activeId);else{setSelection([],null);if(editor)editor.setModel(null)}
 }
 showText();preserve();
 if(unsaved)status(unsaved>1?unsaved+' scripts fermés gardent leurs modifications non enregistrées dans l’explorateur.':'Le script fermé garde ses modifications non enregistrées dans l’explorateur.');
}
const tabMenu=document.createElement('div');tabMenu.id='tabMenu';tabMenu.className='file-menu';tabMenu.hidden=true;tabMenu.setAttribute('role','menu');document.body.append(tabMenu);
function openTabMenu(id,x,y){
 tabMenu.replaceChildren();const at=openTabs.indexOf(id);
 const add=(label,action,disabled=false)=>{const b=document.createElement('button');b.type='button';b.setAttribute('role','menuitem');b.textContent=label;b.disabled=disabled;b.onclick=()=>{tabMenu.hidden=true;action()};tabMenu.append(b)};
 add('Fermer',()=>closeTabs([id]));
 add('Fermer les autres',()=>closeTabs(openTabs.filter(x=>x!==id)),openTabs.length<2);
 add('Fermer les onglets à droite',()=>closeTabs(openTabs.slice(at+1)),at>=openTabs.length-1);
 add('Fermer les onglets enregistrés',()=>closeTabs(openTabs.filter(x=>!docs.get(x)?.dirty)),!openTabs.some(x=>!docs.get(x)?.dirty));
 add('Fermer tout',()=>closeTabs([...openTabs]));
 tabMenu.hidden=false;tabMenu.style.left=Math.max(4,Math.min(x,innerWidth-tabMenu.offsetWidth-4))+'px';tabMenu.style.top=Math.max(4,Math.min(y,innerHeight-tabMenu.offsetHeight-4))+'px';
 tabMenu.querySelector('button:not(:disabled)')?.focus();
}
tabMenu.addEventListener('keydown',e=>{const items=[...tabMenu.querySelectorAll('button:not(:disabled)')],at=items.indexOf(document.activeElement);if(e.key==='Escape'){e.preventDefault();tabMenu.hidden=true}else if(e.key==='ArrowDown'){e.preventDefault();items[(at+1)%items.length]?.focus()}else if(e.key==='ArrowUp'){e.preventDefault();items[(at-1+items.length)%items.length]?.focus()}});
document.addEventListener('pointerdown',e=>{if(!tabMenu.hidden&&!tabMenu.contains(e.target))tabMenu.hidden=true},true);
window.addEventListener('blur',()=>{tabMenu.hidden=true});
// ---- explorer: selection of several files, as in a file explorer ----
const selection=new Set();let anchor=null,focusId=null;
const ordered=()=>[...docs.values()].sort((a,b)=>(a.folder||'').localeCompare(b.folder||'')||a.name.localeCompare(b.name));
// ---- explorer: folders can be folded; a folded folder hides its rows, not its scripts ----
const foldKey=storageKey+'.folded',collapsed=new Set();try{for(const f of JSON.parse(localStorage.getItem(foldKey)||'[]'))collapsed.add(String(f))}catch{}
const rememberFolds=()=>{try{localStorage.setItem(foldKey,JSON.stringify([...collapsed]))}catch{}};
const allFolders=()=>scriptExplorerFolders(ordered(),explorer.folders);
const treeRows=()=>scriptExplorerRows(ordered(),explorer.folders,collapsed);
const visible=()=>treeRows().filter(row=>row.kind==='file').map(row=>row.doc);
function unfoldPath(folder){let changed=false;for(;;){changed=collapsed.delete(folder)||changed;if(!folder)break;const at=folder.lastIndexOf('/');folder=at<0?'':folder.slice(0,at)}if(changed)rememberFolds()}
const inFolder=folder=>ordered().filter(d=>(d.folder||'')===folder||folder!==''&&(d.folder||'').startsWith(folder+'/'));
function toggleFolder(folder){if(collapsed.has(folder))collapsed.delete(folder);else collapsed.add(folder);rememberFolds();tabs()}
const selectedDocs=()=>{const list=ordered().filter(d=>selection.has(d.id));return list.length?list:current()?[current()]:[]};
function setSelection(ids,nextAnchor=anchor){selection.clear();for(const id of ids)if(docs.has(id))selection.add(id);anchor=docs.has(nextAnchor)?nextAnchor:null}
function pick(id,{ctrl=false,shift=false}={}){
 const next=selectionAfterClick({order:visible().map(d=>d.id),selected:selection,anchor,id,ctrl,shift});
 setSelection(next.selected,next.anchor);focusId=id;
 // A plain click opens the file; Ctrl and Shift only change the selection (the file being edited stays open).
 if(!ctrl&&!shift)activate(id);else{if(!next.selected.length&&activeId)setSelection([activeId],activeId);tabs()}
 focusRow();
}
const focusRow=()=>{const row=[...$('fileList').querySelectorAll('button.file-row')].find(r=>r.dataset.id===focusId);row?.focus({preventScroll:false})};
// ---- explorer: folders as drop targets ----
let dragging=null;
function moveTo(list,folder){
 const moved=list.filter(d=>(d.folder||'')!==folder);if(!moved.length)return 0;
 validateExplorerMoves(ordered(),moved.map(doc=>({doc,folder})));
 if(moved.some(d=>d.saving||[...pendingSaves.values()].includes(d.id)))throw Error('Une sauvegarde est en cours. Réessaie après la synchronisation.');
 for(const d of moved)d.folder=folder;unfoldPath(folder);preserve();tabs();
 for(const d of moved)if(d.revision>0||knownToProject.has(d.id)||!session)publishSave(d,d.source);
 status(moved.length>1?moved.length+' scripts déplacés dans '+(folder||'la racine')+'.':'« '+moved[0].name+' » déplacé dans '+(folder||'la racine')+'.');return moved.length;
}
function dropTarget(el,folder){
 el.addEventListener('dragover',e=>{if(!dragging)return;e.preventDefault();e.dataTransfer.dropEffect='move';el.classList.add('drop-target')});
 el.addEventListener('dragleave',()=>el.classList.remove('drop-target'));
 el.addEventListener('drop',e=>{if(!dragging)return;e.preventDefault();el.classList.remove('drop-target');const list=dragging.map(id=>docs.get(id)).filter(Boolean);dragging=null;try{moveTo(list,folder)}catch(error){status(error.message,true)}});
}
function folderHeading(folder,depth,count){const heading=document.createElement('div');heading.className='file-row folder-row';heading.dataset.folder=folder;heading.style.setProperty('--tree-depth',depth);const folded=collapsed.has(folder);heading.textContent=(folded?'▸ ':'▾ ')+(folder?folder.split('/').at(-1):'Scripts')+(folded&&count?'  ('+count+')':'');heading.setAttribute('role','heading');heading.setAttribute('aria-expanded',String(!folded));heading.tabIndex=0;heading.style.fontWeight='bold';heading.title=(folder||'Scripts')+' · Clic : plier ou déplier · clic droit : actions · glisser les scripts ici';heading.onclick=()=>toggleFolder(folder);heading.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();toggleFolder(folder);[...$('fileList').querySelectorAll('.folder-row')].find(x=>x.dataset.folder===folder)?.focus()}else if(e.key==='ContextMenu'||e.shiftKey&&e.key==='F10'){e.preventDefault();e.stopPropagation();const r=heading.getBoundingClientRect();openFolderMenu(folder,r.left,r.bottom)}};heading.oncontextmenu=e=>{e.preventDefault();openFolderMenu(folder,e.clientX,e.clientY)};dropTarget(heading,folder);return heading}
let lastTabActive=null;
function updateTabNavigation(){const box=$('tabs');$('tabsBack').disabled=box.scrollLeft<=1;$('tabsForward').disabled=box.scrollLeft+box.clientWidth>=box.scrollWidth-1}
function tabs(){
 const hadFocus=$('fileList').contains(document.activeElement),scroll=$('fileList').scrollTop,tabScroll=$('tabs').scrollLeft;
 for(const id of [...selection])if(!docs.has(id))selection.delete(id);if(!selection.size&&activeId)setSelection([activeId],activeId);
 $('tabs').replaceChildren();$('fileList').replaceChildren();$('tabPicker').replaceChildren();
 for(const item of treeRows()){
  const {folder,depth}=item;if(item.kind==='folder'){$('fileList').append(folderHeading(folder,depth,item.count));continue}
  const d=item.doc;
  const row=document.createElement('button');row.type='button';row.dataset.id=d.id;row.style.setProperty('--tree-depth',depth);row.className='file-row'+(d.id===activeId?' active':'')+(selection.has(d.id)?' selected':'');
  row.setAttribute('role','option');row.setAttribute('aria-selected',String(selection.has(d.id)));row.tabIndex=d.id===(focusId&&docs.has(focusId)?focusId:activeId)?0:-1;
  // Rows are rebuilt at each click, so a double-click is read from the click count, not from a dblclick on one element.
  row.onclick=e=>{const ctrl=e.ctrlKey||e.metaKey;if(e.detail===2&&!ctrl&&!e.shiftKey){renameDocument(d);return}pick(d.id,{ctrl,shift:e.shiftKey})};
  // Right click: a menu for the selection. A file outside the selection becomes the selection first. Nothing is deleted without choosing it.
  row.oncontextmenu=e=>{e.preventDefault();if(!selection.has(d.id)){setSelection([d.id],d.id);focusId=d.id;tabs()}openFileMenu(e.clientX,e.clientY)};
  row.title=d.name+' · double-clic ou F2 : renommer · clic droit : actions · glisser vers un dossier';
  // Dragging a file moves the whole selection it belongs to; a file outside the selection is dragged alone.
  row.draggable=true;row.ondragstart=e=>{if(!selection.has(d.id)){setSelection([d.id],d.id);focusId=d.id}dragging=selectedDocs().map(x=>x.id);e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',dragging.map(id=>docs.get(id).name).join('\n'))};row.ondragend=()=>{dragging=null;for(const el of $('fileList').querySelectorAll('.drop-target'))el.classList.remove('drop-target')};
  dropTarget(row,folder);
  const icon=document.createElement('span');icon.className='file-icon '+d.language;icon.textContent={javascript:'JS',typescript:'TS',csharp:'C#',warscript:'W#',gdscript:'GD',python:'PY',cpp:'C++',json:'{}'}[d.language]||'▤';
  const name=document.createElement('span');name.className='file-name';name.textContent=d.name;row.append(icon,name);if(d.dirty){const dot=document.createElement('span');dot.className='dirty-dot';dot.textContent='●';row.append(dot)}$('fileList').append(row);
 }
 for(const id of [...openTabs]){const d=docs.get(id);if(!d){openTabs.splice(openTabs.indexOf(id),1);continue}
  const icon=document.createElement('span');icon.className='file-icon '+d.language;icon.textContent={javascript:'JS',typescript:'TS',csharp:'C#',warscript:'W#',gdscript:'GD',python:'PY',cpp:'C++',json:'{}'}[d.language]||'▤';
  const tab=document.createElement('button');tab.type='button';tab.dataset.id=d.id;tab.className='tab'+(d.id===activeId?' active':'');tab.title=(d.folder?d.folder+'/':'')+d.name+' · clic droit : fermer plusieurs onglets';tab.onclick=()=>activate(d.id);const title=document.createElement('span');title.className='tab-name';title.textContent=labelName(d);tab.append(icon,title);
  tab.oncontextmenu=e=>{e.preventDefault();openTabMenu(d.id,e.clientX,e.clientY)};tab.onauxclick=e=>{if(e.button===1){e.preventDefault();closeTabs([d.id])}};
  const close=document.createElement('span');close.className='close-tab';close.textContent='×';close.setAttribute('role','button');close.tabIndex=0;close.setAttribute('aria-label','Fermer '+d.name);const action=e=>{e.stopPropagation();closeTabs([d.id])};close.onclick=action;close.onkeydown=e=>{if(e.key==='Enter')action(e)};tab.append(close);$('tabs').append(tab);const option=document.createElement('option');option.value=d.id;option.textContent=(d.folder?d.folder+'/':'')+labelName(d);$('tabPicker').append(option);
 }
 $('fileList').scrollTop=scroll;$('tabs').scrollLeft=tabScroll;$('tabPicker').disabled=!openTabs.length;$('tabPicker').value=activeId||'';
 if(activeId!==lastTabActive){const box=$('tabs'),tab=[...box.children].find(x=>x.dataset.id===activeId);if(tab){const b=box.getBoundingClientRect(),r=tab.getBoundingClientRect();if(r.right>b.right)box.scrollLeft+=r.right-b.right;else if(r.left<b.left)box.scrollLeft-=b.left-r.left}}
 lastTabActive=activeId;updateTabNavigation();
 if(hadFocus)focusRow();
 const d=current(),chosen=selectedDocs();$('saveFile').disabled=!d||d.saving;{const n=[...docs.values()].filter(x=>x.dirty).length;$('saveAll').disabled=!n;$('saveAll').textContent=n?'Tout enregistrer ('+n+')':'Tout enregistrer'}$('deleteFile').disabled=!chosen.length||chosen.some(x=>x.saving)||!!session&&!connected;$('deleteFile').textContent=chosen.length>1?'Supprimer '+chosen.length+' scripts':'Supprimer le script';$('saveAs').disabled=!d;$('downloadFile').disabled=!d;$('refreshFile').disabled=!d?.handle;
 $('breadcrumb').textContent='Scripts  ›  '+(d?.folder?d.folder+'  ›  ':'')+(d?.name||'');$('language').value=d?.language||'plaintext';
 $('executionHint').textContent=d?.language==='gdscript'?'GDScript v0.1 · Play Web / export Web':d?.language==='warscript'?'WarScript · exécution dans Play et l’export Web':d?.language==='csharp'?'C# natif · compilation .NET locale':d?.language==='typescript'?'TypeScript → JavaScript · Play et export Web':d?.language==='javascript'?'JavaScript natif · Play et export Web':'Fichier source · exécution selon son runtime';
 $('conflict').hidden=d?.external===null||!d;
 $('fileLinkState').textContent=d?.handle?d.handle.name+' · suivi des sauvegardes externes actif':d?'Source conservée dans cet espace. « Enregistrer sous » permet de lier un fichier sur ton PC.':'Ouvre un fichier pour suivre ses sauvegardes externes.';
 document.title=(d?.dirty?'● ':'')+(d?.name||'Scripts')+' — WarLike Script Studio';
}
function fallbackUpdate(){if(editor)return;const d=current(),text=d?.text||'';$('lineNumbers').textContent=Array.from({length:text.split('\n').length},(_,i)=>i+1).join('\n');const pos=$('source').selectionStart,before=text.slice(0,pos),line=before.split('\n').length,col=pos-(before.lastIndexOf('\n')+1)+1;$('cursorPosition').textContent='Ln '+line+', Col '+col}
function changed(text){if(updating||!current())return;try{current().edit(text);delete current().nativeDiagnostics;tabs();fallbackUpdate();updateProblems();preserve()}catch(error){status(error.message,true)}}
function ensureModel(doc){
 if(!monaco)return null;
 const editorLanguage=doc.language==='warscript'?'csharp':doc.language==='gdscript'?'python':doc.language;let model=models.get(doc.id);if(!model){model=monaco.editor.createModel(doc.text,editorLanguage,monaco.Uri.parse('file:///warlike/'+encodeURIComponent(doc.id)+'/'+encodeURIComponent(doc.name)));model.onDidChangeContent(()=>{if(current()?.id===doc.id)changed(model.getValue());else{doc.edit(model.getValue());preserve();tabs()}});models.set(doc.id,model)}
 if(model.getLanguageId()!==editorLanguage)monaco.editor.setModelLanguage(model,editorLanguage);
 return model;
}
function showText(){const d=current();updating=true;try{if(editor&&d){const model=ensureModel(d);if(model.getValue()!==d.text)model.setValue(d.text);editor.setModel(model);if(viewStates.has(d.id))editor.restoreViewState(viewStates.get(d.id))}else $('source').value=d?.text||''}finally{updating=false}tabs();fallbackUpdate();updateProblems()}
function activate(id){if(!docs.has(id))return;unfoldPath(docs.get(id).folder||'');if(editor&&activeId)viewStates.set(activeId,editor.saveViewState());activeId=id;openTab(id);if(!selection.has(id))setSelection([id],id);showText();preserve()}
function addRecord(record){const d=new ScriptDocument(record);docs.set(d.id,d);activate(d.id);return d}
function closeDocument(d){closeTabs([d.id])}
function createDefault(){return addRecord({id:newId(),name:'NewBehaviourScript.wls',source:templates.warscript,revision:0})}
function ready(){safePost({type:'ready'})}
function applyIncoming(script){
 let d=docs.get(script.id);if(!d){d=new ScriptDocument(script);docs.set(d.id,d)}
 else{if(script.revision<d.revision)return d;const result=d.externalSave(script.source);if(result!=='conflict'){d.compiledFrom=script.compiledFrom;d.compiledSource=script.compiledSource;}if(result==='conflict')d.pendingRevision=script.revision;else d.revision=script.revision;d.name=script.name;d.folder=script.folder||'';d.language=script.language||languageFor(script.name)}
 return d;
}
const pendingSaves=new Map(),pendingDeletes=new Map(),knownToProject=new Set();
// What the project holds, as last told by the engine: scripts it no longer has leave the list (see reconcileWithProject).
function syncWithProject(scripts){
 for(const r of scripts||[])try{applyIncoming(r)}catch(error){log(error.message)}
 knownToProject.clear();for(const r of scripts||[])knownToProject.add(r.id);
 const plan=reconcileWithProject([...docs.values()].map(d=>({id:d.id,revision:d.revision,dirty:d.dirty})),scripts);
 for(const id of plan.orphan){const d=docs.get(id),copy=new ScriptDocument({...d.record(),id:newId(),revision:0});copy.baseText='';copy.edit(d.text);copy.handle=d.handle;const wasActive=activeId===id,tabAt=openTabs.indexOf(id);removeDocument(id,{refresh:false});docs.set(copy.id,copy);if(tabAt>=0)openTabs.splice(Math.min(tabAt,openTabs.length),0,copy.id);if(wasActive)activeId=copy.id;log('« '+copy.name+' » a été supprimé du projet : tes modifications sont gardées comme nouveau fichier, à enregistrer.')}
 for(const id of plan.remove)removeDocument(id,{refresh:false});
 if(activeId&&!docs.has(activeId))activeId=null;
 return plan;
}
function removeDocument(id,{refresh=true}={}){const d=docs.get(id);if(!d)return;
 // The file that takes the place of a removed open file is its neighbour in the list, not an arbitrary one.
 const list=ordered(),at=list.findIndex(x=>x.id===id),neighbour=(list[at+1]||list[at-1])?.id||null;
 models.get(id)?.dispose();models.delete(id);viewStates.delete(id);docs.delete(id);selection.delete(id);if(anchor===id)anchor=null;if(focusId===id)focusId=neighbour;if(openTabs.includes(id))openTabs.splice(openTabs.indexOf(id),1);
 if(activeId===id){activeId=neighbour;if(!activeId&&editor)editor.setModel(null)}
 if(refresh){showText();preserve()}}
function removeDocuments(ids){for(const id of ids)removeDocument(id,{refresh:false});if(activeId&&!docs.has(activeId))activeId=ordered()[0]?.id||null;setSelection(activeId?[activeId]:[],activeId);showText();preserve()}
// Deletes the selected scripts (or the given ones) after one confirmation that names them.
function deleteDocuments(list=selectedDocs()){
 list=list.filter(Boolean);if(!list.length)return;
 if(list.some(d=>d.saving))return status('Attends la fin de la sauvegarde avant de supprimer.',true);
 if(session&&!connected)return status('Reconnecte Script Studio au projet avant de supprimer.',true);
 const many=list.length>1,names=list.slice(0,12).map(d=>'• '+(d.folder?d.folder+'/':'')+d.name).join('\n')+(list.length>12?'\n… et '+(list.length-12)+' autres':'');
 const where=session?(many?' du projet et de tous leurs objets ?':' du projet et de tous ses objets ?'):' de cet espace de travail ?';
 const dirty=list.filter(d=>d.dirty).length,linked=list.filter(d=>d.handle).length;
 if(!confirm((many?'Supprimer '+list.length+' scripts'+where+'\n'+names:'Supprimer '+list[0].name+where)+(dirty?(many?'\nLes modifications non sauvegardées de '+dirty+' script(s) seront perdues.':' Les modifications non sauvegardées seront perdues.'):'')+(linked?(many?'\nLes fichiers liés sur ton PC seront conservés.':' Le fichier sur ton PC sera conservé.'):'')))return;
 if(!session){removeDocuments(list.map(d=>d.id));status(many?list.length+' scripts supprimés de cet espace.':'Script supprimé de cet espace.');return}
 // Files the project never received are only removed here; the others are deleted by the engine, in one request.
 const local=list.filter(d=>d.revision===0&&!knownToProject.has(d.id)),remote=list.filter(d=>!local.includes(d));
 if(local.length)removeDocuments(local.map(d=>d.id));
 if(!remote.length){status(many?local.length+' scripts supprimés.':'Script supprimé.');return}
 const requestId=newId();pendingDeletes.set(requestId,remote.map(d=>d.id));
 if(remote.length===1)safePost({type:'delete',requestId,binding,scriptId:remote[0].id,baseRevision:remote[0].revision});
 else safePost({type:'deleteMany',requestId,binding,items:remote.map(d=>({id:d.id,revision:d.revision}))});
 status('Suppression demandée au moteur…');
 setTimeout(()=>{if(pendingDeletes.delete(requestId))status('Le moteur ne répond pas. Rouvre Script Studio.',true)},8000);
}
function renameDocument(d=selectedDocs()[0]){
 if(!d)return;if(d.saving)return status('Attends la fin de la sauvegarde avant de renommer.',true);
 const answer=prompt('Nouveau nom du script (l’extension est conservée si tu ne la tapes pas) :',d.name);if(answer===null)return;
 try{
  const name=renamedScript(d.name,answer);if(name===d.name)return;
  if(ordered().some(x=>x!==d&&(x.folder||'')===(d.folder||'')&&x.name.toLowerCase()===name.toLowerCase()))throw Error('Un script porte déjà ce nom dans ce dossier.');
  if(languageFor(name)==='csharp')templateFor(name);
  d.name=name;d.language=languageFor(name);models.get(d.id)?.dispose();models.delete(d.id);
  showText();preserve();publishSave(d,d.source);if(!session)status('Script renommé.');
 }catch(error){status(error.message,true)}
}
function duplicateDocuments(list=selectedDocs()){
 if(!list.length)return;
 try{let last=null;for(const d of list){const taken=ordered().filter(x=>(x.folder||'')===(d.folder||'')).map(x=>x.name);const copy=new ScriptDocument({id:newId(),name:duplicateScriptName(d.name,taken),folder:d.folder,source:d.text,revision:0});copy.baseText='';docs.set(copy.id,copy);last=copy}
  setSelection([last.id],last.id);focusId=last.id;activate(last.id);status(list.length>1?list.length+' copies créées. Enregistre-les pour les ajouter au projet.':'Copie créée. Enregistre-la pour l’ajouter au projet.')}
 catch(error){status(error.message,true)}
}
function moveDocuments(list=selectedDocs()){
 if(!list.length)return;
 const value=prompt('Dossier (ex. Client/Camera, Server/Rules, Shared/Math). Vide = racine.',list[0].folder||'');if(value===null)return;
 try{moveTo(list,new ScriptDocument({...list[0].record(),folder:value}).folder||'')}
 catch(error){status(error.message,true)}
}
let newFolder='';
function createFolder(){
 const parent=current()?.folder||'',value=prompt('Nouveau dossier de scripts (ex. Units/Infantry).',parent?parent+'/':'');if(value===null)return;
 try{const folder=scriptFolder(value);if(!folder)throw Error('Donne un nom au dossier.');if(allFolders().includes(folder))throw Error('Ce dossier existe déjà.');if(explorer.folders.length>=1000)throw Error('Limite de dossiers de l’explorateur atteinte.');explorer.folders.push(folder);unfoldPath(folder);rememberExplorer();tabs();status('Dossier « '+folder+' » créé.')}
 catch(error){status(error.message,true)}
}
function renameFolder(folder){
 if(!folder)return;const list=inFolder(folder);
 const value=prompt('Nouveau nom du dossier « '+folder+' » ('+list.length+' script(s)).',folder);if(value===null)return;
 try{const target=scriptFolder(value);if(!target)throw Error('Donne un nom au dossier.');if(target===folder)return;if(target.startsWith(folder+'/')||allFolders().includes(target))throw Error('Dossier de destination déjà présent ou inclus dans le dossier source.');
  const moves=list.map(doc=>({doc,folder:target+(doc.folder||'').slice(folder.length)}));
  validateExplorerMoves(ordered(),moves);if(list.some(d=>d.saving||[...pendingSaves.values()].includes(d.id)))throw Error('Une sauvegarde est en cours. Réessaie après la synchronisation.');
  const sub=f=>f===folder||f.startsWith(folder+'/'),replacePath=f=>sub(f)?target+f.slice(folder.length):f;
  const renamedFolders=explorer.folders.map(replacePath);for(const path of renamedFolders)scriptFolder(path);
  explorer.folders=renamedFolders;
  const oldFolds=[...collapsed];collapsed.clear();for(const f of oldFolds)collapsed.add(replacePath(f));
  const groups=new Map();for(const {doc,folder:to} of moves){if(!groups.has(to))groups.set(to,[]);groups.get(to).push(doc)}
  for(const [to,docsIn] of groups)moveTo(docsIn,to);
  if(!list.length&&!explorer.folders.includes(target))explorer.folders.push(target);
  rememberExplorer();rememberFolds();tabs();status('Dossier « '+folder+' » renommé en « '+target+' » · '+list.length+' script(s).')}
 catch(error){status(error.message,true)}
}
function removeEmptyFolder(folder){
 if(!folder||inFolder(folder).length)return;
 const sub=f=>f===folder||f.startsWith(folder+'/');
 explorer.folders=explorer.folders.filter(f=>!sub(f));for(const f of [...collapsed])if(sub(f))collapsed.delete(f);
 rememberExplorer();rememberFolds();tabs();status('Dossier vide supprimé : '+folder+'.');
}
function openFolderMenu(folder,x,y){
 const list=inFolder(folder);fileMenu.replaceChildren();
 const add=(label,action,disabled=false)=>{const b=document.createElement('button');b.type='button';b.setAttribute('role','menuitem');b.textContent=label;b.disabled=disabled;b.onclick=()=>{fileMenu.hidden=true;action()};fileMenu.append(b)};
 add('Nouveau script ici…',()=>{newFolder=folder;$('newFile').click()});
 add(collapsed.has(folder)?'Déplier':'Plier',()=>toggleFolder(folder));
 add('Renommer le dossier…',()=>renameFolder(folder),!folder);
 add('Sortir les scripts du dossier',()=>{try{moveTo(list,'')}catch(error){status(error.message,true)}},!folder||!list.length);
 add('Supprimer les '+list.length+' script(s) du dossier…',()=>deleteDocuments(list),!folder||!list.length||!!session&&!connected);
 if(folder&&!list.length)add('Supprimer le dossier vide',()=>removeEmptyFolder(folder));
 fileMenu.hidden=false;fileMenu.style.left=Math.max(4,Math.min(x,innerWidth-fileMenu.offsetWidth-4))+'px';fileMenu.style.top=Math.max(4,Math.min(y,innerHeight-fileMenu.offsetHeight-4))+'px';fileMenu.querySelector('button:not(:disabled)')?.focus();
}
// ---- explorer: context menu and keyboard ----
const fileMenu=document.createElement('div');fileMenu.id='fileMenu';fileMenu.className='file-menu';fileMenu.hidden=true;fileMenu.setAttribute('role','menu');document.body.append(fileMenu);
const closeFileMenu=()=>{if(!fileMenu.hidden){fileMenu.hidden=true;focusRow()}};
function openFileMenu(x,y){
 const list=selectedDocs(),many=list.length>1;fileMenu.replaceChildren();
 const add=(label,action,disabled=false)=>{const b=document.createElement('button');b.type='button';b.setAttribute('role','menuitem');b.textContent=label;b.disabled=disabled;b.onclick=()=>{fileMenu.hidden=true;action()};fileMenu.append(b)};
 add('Ouvrir',()=>{activate(list[0].id);setSelection([list[0].id],list[0].id);tabs()},many);
 add('Renommer…  F2',()=>renameDocument(list[0]),many);
 add(many?'Dupliquer '+list.length+' scripts':'Dupliquer',()=>duplicateDocuments(list));
 add('Déplacer dans un dossier…',()=>moveDocuments(list));
 add(many?'Supprimer '+list.length+' scripts  Suppr':'Supprimer  Suppr',()=>deleteDocuments(list),!!session&&!connected);
 fileMenu.hidden=false;fileMenu.style.left=Math.max(4,Math.min(x,innerWidth-fileMenu.offsetWidth-4))+'px';fileMenu.style.top=Math.max(4,Math.min(y,innerHeight-fileMenu.offsetHeight-4))+'px';
 [...fileMenu.querySelectorAll('button:not(:disabled)')][0]?.focus();
}
fileMenu.addEventListener('keydown',e=>{const items=[...fileMenu.querySelectorAll('button:not(:disabled)')],at=items.indexOf(document.activeElement);if(e.key==='Escape'){e.preventDefault();closeFileMenu()}else if(e.key==='ArrowDown'){e.preventDefault();items[(at+1)%items.length]?.focus()}else if(e.key==='ArrowUp'){e.preventDefault();items[(at-1+items.length)%items.length]?.focus()}});
document.addEventListener('pointerdown',e=>{if(!fileMenu.hidden&&!fileMenu.contains(e.target))fileMenu.hidden=true},true);
window.addEventListener('blur',()=>{fileMenu.hidden=true});
$('fileList').setAttribute('role','listbox');$('fileList').setAttribute('aria-multiselectable','true');
$('fileList').addEventListener('keydown',e=>{
 const list=visible(),ids=list.map(d=>d.id);if(!ids.length)return;
 const at=Math.max(0,ids.indexOf(focusId&&docs.has(focusId)?focusId:activeId)),ctrl=e.ctrlKey||e.metaKey;
 const go=index=>{const id=ids[Math.max(0,Math.min(ids.length-1,index))];if(e.shiftKey){const next=selectionAfterClick({order:ids,selected:selection,anchor,id,shift:true});setSelection(next.selected,next.anchor);focusId=id;tabs();focusRow()}else pick(id)};
 if(e.key==='ArrowDown'){e.preventDefault();go(at+1)}
 else if(e.key==='ArrowUp'){e.preventDefault();go(at-1)}
 else if(e.key==='Home'){e.preventDefault();go(0)}
 else if(e.key==='End'){e.preventDefault();go(ids.length-1)}
 else if(e.key==='Delete'){e.preventDefault();deleteDocuments()}
 else if(e.key==='F2'){e.preventDefault();renameDocument(docs.get(ids[at]))}
 else if(ctrl&&e.key.toLowerCase()==='a'){e.preventDefault();setSelection(ids,anchor||ids[0]);tabs();focusRow()}
 else if(ctrl&&e.key.toLowerCase()==='d'){e.preventDefault();duplicateDocuments()}
 else if(e.key==='ContextMenu'||(e.shiftKey&&e.key==='F10')){e.preventDefault();const r=document.activeElement.getBoundingClientRect();openFileMenu(r.left+24,r.bottom)}
 else if(e.key==='Escape'&&selection.size>1){e.preventDefault();setSelection(activeId?[activeId]:[],activeId);focusId=activeId;tabs();focusRow()}
});
$('deleteFile').onclick=()=>deleteDocuments();

function publishSave(d,text){
 // The folder is always sent, even empty: a save without one keeps the project's folder, so a move back to the root would be lost.
 if(!connected){if(!session)d.revision++;preserve();if(session)status('Source conservée localement : connexion au moteur non établie. Réenregistre après connexion.',true);return}
 const requestId=newId();pendingSaves.set(requestId,d.id);safePost({type:'save',requestId,binding,baseRevision:d.revision,script:{...d.record(),folder:d.folder||'',source:text}});setTimeout(()=>{if(pendingSaves.has(requestId)){pendingSaves.delete(requestId);status('Source sauvegardée · moteur sans réponse. Rouvre le script depuis le moteur pour reconnecter.',true)}},8000);status('Fichier sauvegardé · synchronisation avec le moteur…');
}
function receive(message){
 if(!message||message.session!==session)return;
 if(message.type==='init'){
  connected=true;host=message;binding=message.binding;$('connectionState').textContent='◉ Moteur connecté';$('workspaceName').textContent=message.title||'Projet WarLike';$('folderName').textContent=(message.title||'PROJET').toUpperCase();
  const plan=syncWithProject(message.scripts);
  if(message.activeScriptId&&docs.has(message.activeScriptId)){setSelection([message.activeScriptId],message.activeScriptId);activate(message.activeScriptId)}else if(!activeId&&docs.size)activate(ordered()[0].id);else showText();
  preserve();status('Sources du projet chargées.'+(plan.remove.length?' '+plan.remove.length+' script(s) supprimé(s) du projet retiré(s) de la liste.':'')+(plan.orphan.length?' '+plan.orphan.length+' script(s) supprimé(s) du projet gardé(s) comme nouveau fichier.':''),plan.orphan.length>0);return;
 }
 // The project's scripts changed outside this editor (undo, redo, another window).
 if(message.type==='scripts'){const before=docs.size,plan=syncWithProject(message.scripts);if(!activeId&&docs.size)activeId=ordered()[0].id;showText();preserve();if(plan.remove.length||plan.orphan.length||docs.size!==before)status('Liste des scripts actualisée depuis le projet.');return}
 if(message.type==='deleted'){const ids=message.scriptIds||[message.scriptId];for(const id of ids)knownToProject.delete(id);removeDocuments(ids);status(ids.length>1?ids.length+' scripts supprimés du projet.':'Script supprimé du projet.');return}
 if(message.type==='ack'){
  if(pendingDeletes.has(message.requestId)){const ids=pendingDeletes.get(message.requestId);pendingDeletes.delete(message.requestId);if(message.ok){for(const id of ids)knownToProject.delete(id);removeDocuments(ids);status(ids.length>1?ids.length+' scripts supprimés du projet.':'Script supprimé du projet.')}else status(message.error||'Suppression refusée.',true);return}

  const id=pendingSaves.get(message.requestId);pendingSaves.delete(message.requestId);const d=docs.get(id);if(!d)return;
  if(message.ok){d.revision=message.script.revision;knownToProject.add(d.id);status('✓ Enregistré et actualisé dans le moteur');log('Source synchronisée : '+d.name);preserve();tabs()}
  else if(message.script){d.external=message.script.source;d.pendingRevision=message.script.revision;tabs();status('Conflit avec la version du moteur : choisis quelle version conserver.',true)}
  else status(message.error||'Le moteur n’est plus sur ce projet. Rouvre le script depuis le moteur.',true);
 }
 if(message.type==='saved'&&message.script){const d=applyIncoming(message.script);if(d.id===activeId)showText();preserve();if(d.external!==null)status('Le script a aussi changé dans une autre fenêtre.',true)}
}
channel?.addEventListener('message',e=>receive(e.data));
window.addEventListener('message',e=>{if(e.origin!==origin||!embedded||e.source!==parent)return;receive(e.data)});
function restoreDrafts(){try{const data=JSON.parse(localStorage.getItem(storageKey)||'null');for(const r of data?.docs||[]){const d=new ScriptDocument(r);if(typeof r.baseText==='string')d.baseText=r.baseText;if(typeof r.text==='string')d.edit(r.text);docs.set(d.id,d)}activeId=docs.has(data?.activeId)?data.activeId:null;for(const id of Array.isArray(data?.tabs)?data.tabs:[])openTab(id);if(activeId)openTab(activeId)}catch(error){log('Brouillon invalide ignoré : '+error.message)}}
restoreDrafts();if(!activeId&&docs.size&&!openTabs.length){activeId=docs.keys().next().value;openTab(activeId)}if(!docs.size&&!session)createDefault();else showText();ready();

async function save(d=current()){
 if(!d||d.saving)return;
 try{if(d.language==='typescript')await compileTypeScript(d);const oldBase=d.baseText,oldSource=d.source;const text=await saveLinkedFile(d);try{persist()}catch(error){d.baseText=oldBase;d.source=oldSource;throw Error('Le navigateur n’a pas pu conserver la source : '+error.message)}publishSave(d,text);log('Enregistré : '+d.name);if(!connected)status(d.handle?'✓ Fichier sauvegardé':'✓ Source enregistrée dans le navigateur');tabs();return true}
 catch(error){tabs();status(error.message,true);log(error.message);return false}
}
async function saveAll(){
 const list=ordered().filter(d=>d.dirty&&!d.saving);if(!list.length)return status('Tout est déjà enregistré.');
 let done=0;const failed=[];for(const d of list){if(await save(d))done++;else failed.push(d.name)}
 if(failed.length)status(done+' script(s) enregistré(s) · échec : '+failed.join(', '),true);else status('✓ '+done+' script(s) enregistré(s)');
}
function goToLine(){
 const d=current();if(!d)return;const total=d.text.split('\n').length,value=prompt('Aller à la ligne (1 à '+total+')','');if(value===null)return;
 const line=Math.max(1,Math.min(total,parseInt(value,10)));if(!Number.isFinite(line))return status('Numéro de ligne attendu.',true);
 revealMatch({id:d.id,line,column:1,length:0});
}
// ---- open a script by its name (Ctrl+P) ----
const quick=document.createElement('div');quick.id='quickOpen';quick.className='quick-open';quick.hidden=true;quick.setAttribute('role','dialog');quick.setAttribute('aria-label','Ouvrir un script par son nom');
quick.innerHTML='<input id="quickInput" type="search" placeholder="Nom du script…" autocomplete="off" spellcheck="false" aria-label="Nom du script"><div id="quickList" role="listbox"></div>';document.body.append(quick);
let quickAt=0;
function quickRender(){
 const found=quickOpenMatches(ordered().map(d=>({id:d.id,name:d.name,folder:d.folder})),$('quickInput').value),box=$('quickList');box.replaceChildren();quickAt=Math.max(0,Math.min(quickAt,found.length-1));
 if(!found.length){const none=document.createElement('div');none.className='quick-none';none.textContent='Aucun script ne correspond';box.append(none);return}
 found.forEach((f,i)=>{const b=document.createElement('button');b.type='button';b.className='quick-item'+(i===quickAt?' active':'');b.setAttribute('role','option');b.setAttribute('aria-selected',String(i===quickAt));b.dataset.id=f.id;
  const name=document.createElement('span');name.textContent=f.name+(docs.get(f.id)?.dirty?' ●':'');const where=document.createElement('span');where.className='quick-folder';where.textContent=f.folder;b.append(name,where);b.onclick=()=>quickPick(f.id);box.append(b)});
 box.querySelector('.active')?.scrollIntoView({block:'nearest'});
}
function quickPick(id){quick.hidden=true;if(!docs.has(id))return;setSelection([id],id);focusId=id;activate(id);if(editor)editor.focus();else $('source').focus()}
function quickOpen(){if(!docs.size)return;quick.hidden=false;quickAt=0;$('quickInput').value='';quickRender();$('quickInput').focus()}
$('quickInput').oninput=()=>{quickAt=0;quickRender()};
$('quickInput').onkeydown=e=>{const n=$('quickList').querySelectorAll('.quick-item').length;
 if(e.key==='ArrowDown'){e.preventDefault();quickAt=n?(quickAt+1)%n:0;quickRender()}else if(e.key==='ArrowUp'){e.preventDefault();quickAt=n?(quickAt-1+n)%n:0;quickRender()}
 else if(e.key==='Enter'){e.preventDefault();const id=$('quickList').querySelector('.quick-item.active')?.dataset.id;if(id)quickPick(id)}else if(e.key==='Escape'){e.preventDefault();quick.hidden=true;if(editor)editor.focus();else $('source').focus()}};
document.addEventListener('pointerdown',e=>{if(!quick.hidden&&!quick.contains(e.target))quick.hidden=true},true);
window.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&!e.shiftKey&&!e.altKey&&e.key.toLowerCase()==='p'){e.preventDefault();e.stopPropagation();quickOpen()}},true);
async function openFile(){
 try{
  if(typeof window.showOpenFilePicker!=='function'){ $('fileImport').click();return }
  const [handle]=await window.showOpenFilePicker({multiple:false,types:[{description:'Scripts et code source',accept:{'text/plain':['.gd','.wls','.cs','.js','.ts','.py','.cpp','.c','.h','.json','.html','.css','.md','.txt']}}]});
  for(const d of docs.values())if(d.handle&&await d.handle.isSameEntry(handle)){activate(d.id);await refresh(d);return}
  const file=await handle.getFile();if(file.size>MAX_SOURCE*4)throw Error('Fichier limité à 1 Mo de texte.');
  const d=addRecord({id:newId(),name:file.name,source:await file.text(),revision:0});d.handle=handle;tabs();publishSave(d,d.text);status('Fichier lié · les sauvegardes externes seront relues automatiquement.');
 }catch(error){if(error.name!=='AbortError')status(error.message,true)}
}
async function saveAs(){
 const d=current();if(!d)return;
 try{if(typeof window.showSaveFilePicker!=='function'){download();return}
  const handle=await window.showSaveFilePicker({suggestedName:d.name});
  const file=await handle.getFile(),existing=await file.text();
  // Selection in Save As explicitly authorizes replacing that chosen file.
  const before={handle:d.handle,base:d.baseText,source:d.source,name:d.name,language:d.language};d.handle=handle;d.baseText=existing;d.name=handle.name;d.language=languageFor(d.name);
  if(!await save()){d.handle=before.handle;d.baseText=before.base;d.source=before.source;d.name=before.name;d.language=before.language;d.external=null}showText();
 }catch(error){if(error.name!=='AbortError')status(error.message,true)}
}
function download(){const d=current();if(!d)return;const url=URL.createObjectURL(new Blob([d.text],{type:'text/plain;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download=d.name;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);status('Copie téléchargée · le fichier original reste indépendant.')}
async function refresh(d=current()){
 if(!d?.handle||d.saving)return;
 try{const result=await readLinkedFile(d);if(result==='reloaded'){if(current()?.id===d.id)showText();publishSave(d,d.text);log('Sauvegarde externe relue : '+d.name);status('↻ Sauvegarde externe actualisée dans l’éditeur')}
  else if(result==='conflict'){tabs();status('Le fichier a changé ailleurs ; tes modifications sont préservées.',true)}
 }catch(error){status('Lecture du fichier : '+error.message,true)}
}
setInterval(async()=>{if(polling||document.hidden||!$('watchFile').checked)return;polling=true;try{for(const d of docs.values())if(d.handle)await refresh(d)}finally{polling=false}},1200);
window.addEventListener('focus',()=>{if($('watchFile').checked)refresh()});
$('fileImport').addEventListener('change',async e=>{try{const file=e.target.files[0];if(!file)return;if(file.size>MAX_SOURCE*4)throw Error('Fichier trop volumineux.');const d=addRecord({id:newId(),name:file.name,source:await file.text(),revision:0});publishSave(d,d.text);status('Fichier importé · relie-le avec « Enregistrer sous » pour suivre ses modifications.')}catch(error){status(error.message,true)}finally{e.target.value=''}});
$('newFolderSmall').onclick=createFolder;
$('tabsBack').onclick=()=>$('tabs').scrollBy({left:-Math.max(100,$('tabs').clientWidth*.8),behavior:'smooth'});$('tabsForward').onclick=()=>$('tabs').scrollBy({left:Math.max(100,$('tabs').clientWidth*.8),behavior:'smooth'});$('tabs').addEventListener('scroll',updateTabNavigation);$('tabPicker').onchange=()=>activate($('tabPicker').value);window.addEventListener('resize',updateTabNavigation);
$('newFile').onclick=$('newFileSmall').onclick=()=>{$('newDialog').returnValue='cancel';$('newDialog').showModal();$('newName').focus();$('newName').select()};
$('newDialog').addEventListener('close',()=>{const folder=newFolder;newFolder='';if($('newDialog').returnValue!=='create')return;try{const name=$('newName').value.trim(),source=templateFor(name);if(ordered().some(d=>(d.folder||'')===folder&&d.name.toLowerCase()===name.toLowerCase()))throw Error('Un script porte déjà ce nom dans ce dossier.');const d=addRecord({id:newId(),name,source,revision:0,folder});d.baseText='';tabs();preserve()}catch(error){status(error.message,true)}});
$('openFile').onclick=openFile;$('saveFile').onclick=()=>save();$('saveAll').onclick=saveAll;$('saveAs').onclick=saveAs;$('downloadFile').onclick=download;$('refreshFile').onclick=()=>refresh();
for(const [id,choice] of [['keepLocal','keep'],['loadExternal','reload']])$(id).onclick=()=>{const d=current();if(!d)return;d.resolve(choice);if(d.pendingRevision!==undefined){d.revision=d.pendingRevision;delete d.pendingRevision}showText();preserve();status(choice==='keep'?'Modifications conservées · Ctrl S pour les enregistrer.':'Version du fichier chargée.')};
$('source').addEventListener('input',()=>changed($('source').value));$('source').addEventListener('scroll',()=>{$('lineNumbers').scrollTop=$('source').scrollTop});$('source').addEventListener('keyup',fallbackUpdate);$('source').addEventListener('click',fallbackUpdate);
$('source').addEventListener('keydown',e=>{if(e.key==='Tab'){e.preventDefault();const area=e.target;area.setRangeText('    ',area.selectionStart,area.selectionEnd,'end');changed(area.value)}});
$('language').onchange=()=>{const d=current();if(!d)return;d.language=$('language').value;if(monaco&&models.has(d.id))monaco.editor.setModelLanguage(models.get(d.id),d.language==='warscript'?'csharp':d.language==='gdscript'?'python':d.language);updateProblems();status('Coloration : '+d.language+' · l’extension du fichier détermine son exécution')};
$('wordWrap').onchange=()=>{editor?.updateOptions({wordWrap:$('wordWrap').checked?'on':'off'});$('source').wrap=$('wordWrap').checked?'soft':'off'};
$('minimap').onchange=()=>editor?.updateOptions({minimap:{enabled:$('minimap').checked}});
$('explorerButton').onclick=()=>{if(!searchPanel.hidden)showSearch(false);else setExplorerHidden(!explorer.hidden)};$('settingsButton').onclick=()=>{editorFont=editorFont===13?16:13;editor?.updateOptions({fontSize:editorFont});$('source').style.fontSize=editorFont+'px'};
function findPanel(replace=false){$('findPanel').hidden=false;$('findInput').focus();if(replace)$('replaceInput').focus()}
$('findButton').onclick=()=>findPanel();
// ---- search in every script (activity bar, Ctrl+Shift+F) ----
const searchPanel=document.createElement('section');searchPanel.id='searchPanel';searchPanel.className='search-panel';searchPanel.hidden=true;
searchPanel.innerHTML='<div class="sidebar-heading"><span>RECHERCHE</span></div><input id="searchAll" type="search" placeholder="Chercher dans tous les scripts" aria-label="Chercher dans tous les scripts" autocomplete="off" spellcheck="false"><label class="toggle"><input type="checkbox" id="searchCase"> Respecter la casse</label><div id="searchSummary" role="status"></div><div id="searchResults" role="list" aria-label="Résultats de la recherche"></div>';
$('fileList').before(searchPanel);
function revealMatch(result){
 activate(result.id);const d=current();if(!d)return;
 if(editor){const range={startLineNumber:result.line,startColumn:result.column,endLineNumber:result.line,endColumn:result.column+result.length};editor.setSelection(range);editor.revealRangeInCenter(range);editor.focus()}
 else{const lines=d.text.split('\n'),offset=lines.slice(0,result.line-1).reduce((n,l)=>n+l.length+1,0)+result.column-1,area=$('source');area.focus();area.setSelectionRange(offset,offset+result.length);area.scrollTop=Math.max(0,(result.line-4)*parseFloat(getComputedStyle(area).lineHeight||'18'))}
}
function runSearch(){
 const query=$('searchAll').value,found=searchScripts(ordered().map(d=>({id:d.id,name:d.name,folder:d.folder,text:d.text})),query,{caseSensitive:$('searchCase').checked}),box=$('searchResults');box.replaceChildren();
 $('searchSummary').textContent=!query?'':found.results.length?found.results.length+(found.truncated?'+':'')+' résultat(s) dans '+found.files+' script(s)':'Aucun résultat';
 let last=null;for(const r of found.results){
  if(r.id!==last){const head=document.createElement('div');head.className='search-file';head.textContent=(r.folder?r.folder+'/':'')+r.name;box.append(head);last=r.id}
  const row=document.createElement('button');row.type='button';row.className='search-hit';row.setAttribute('role','listitem');row.title='Ligne '+r.line+', colonne '+r.column;
  const line=document.createElement('span');line.className='search-line';line.textContent=String(r.line);const text=document.createElement('span');text.className='search-text';
  const mark=document.createElement('mark');mark.textContent=r.preview.slice(r.at,r.at+r.length);text.append(r.preview.slice(0,r.at),mark,r.preview.slice(r.at+r.length));
  row.append(line,text);row.onclick=()=>revealMatch(r);box.append(row);
 }
}
function showSearch(on){setExplorerHidden(false);searchPanel.hidden=!on;$('fileList').hidden=on;document.querySelector('.folder-name').hidden=on;$('searchActivity').classList.toggle('active',on);$('explorerButton').classList.toggle('active',!on);if(on){$('searchAll').focus();$('searchAll').select();runSearch()}}
$('searchActivity').onclick=()=>showSearch(searchPanel.hidden);
$('searchAll').oninput=runSearch;$('searchCase').onchange=runSearch;
$('searchAll').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();$('searchResults').querySelector('button')?.click()}else if(e.key==='Escape'){e.preventDefault();showSearch(false)}};
window.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.shiftKey&&e.key.toLowerCase()==='f'){e.preventDefault();e.stopPropagation();showSearch(true)}},true);$('closeFind').onclick=()=>{$('findPanel').hidden=true;editor?.focus()};
function findNext(){const d=current(),query=$('findInput').value;if(!d||!query)return null;const start=editor?editor.getModel().getOffsetAt(editor.getSelection().getEndPosition()):$('source').selectionEnd;let offset=d.text.indexOf(query,start);if(offset<0)offset=d.text.indexOf(query);if(offset<0){$('findResult').textContent='Aucun résultat';return null}if(editor){const m=editor.getModel(),a=m.getPositionAt(offset),b=m.getPositionAt(offset+query.length);editor.setSelection(new monaco.Range(a.lineNumber,a.column,b.lineNumber,b.column));editor.revealLineInCenter(a.lineNumber)}else{$('source').focus();$('source').setSelectionRange(offset,offset+query.length)}$('findResult').textContent='Résultat trouvé';return offset}
$('findNext').onclick=findNext;$('findInput').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();findNext()}};
$('replaceOne').onclick=()=>{const d=current(),query=$('findInput').value;if(!d||!query)return;const range=editor?.getSelection(),start=editor?editor.getModel().getOffsetAt(range.getStartPosition()):$('source').selectionStart,end=editor?editor.getModel().getOffsetAt(range.getEndPosition()):$('source').selectionEnd,offset=d.text.slice(start,end)===query?start:findNext();if(offset===null)return;const value=d.text.slice(0,offset)+$('replaceInput').value+d.text.slice(offset+query.length);d.edit(value);showText();preserve()};
$('replaceAll').onclick=()=>{const d=current(),q=$('findInput').value;if(!d||!q)return;const count=d.text.split(q).length-1;d.edit(d.text.split(q).join($('replaceInput').value));showText();preserve();$('findResult').textContent=count+' remplacement(s)'};
$('problemsTab').onclick=()=>{$('problems').hidden=false;$('output').hidden=true;$('problemsTab').classList.add('active');$('outputTab').classList.remove('active')};$('outputTab').onclick=()=>{$('problems').hidden=true;$('output').hidden=false;$('outputTab').classList.add('active');$('problemsTab').classList.remove('active')};
$('popout').onclick=()=>{const url=new URL(location.href);url.searchParams.delete('embedded');window.open(url.href,'warlike-script-'+(session||'standalone'));};
window.addEventListener('keydown',e=>{if(!(e.ctrlKey||e.metaKey))return;const key=e.key.toLowerCase();if(key==='s'){e.preventDefault();if(e.altKey)saveAll();else if(e.shiftKey)saveAs();else save()}if(key==='g'){e.preventDefault();goToLine()}if(key==='o'){e.preventDefault();openFile()}if(key==='f'){e.preventDefault();findPanel()}if(key==='h'){e.preventDefault();findPanel(true)}if(key==='b'){e.preventDefault();setExplorerHidden(!explorer.hidden)}});
window.addEventListener('beforeunload',e=>{preserve();if([...docs.values()].some(d=>d.dirty)){e.preventDefault();e.returnValue=''}});
function updateProblems(){
 if(checkingProblems||!current())return;checkingProblems=true;
 try{const d=current(),model=models.get(activeId),program=d.language==='gdscript'?compileGDScript(d.text):d.language==='warscript'?compileWarScript(d.text):null;
 if(monaco&&model)monaco.editor.setModelMarkers(model,'warscript',(program?.diagnostics||d.nativeDiagnostics||[]).map(m=>({severity:m.severity==='warning'?monaco.MarkerSeverity.Warning:monaco.MarkerSeverity.Error,startLineNumber:m.line,startColumn:m.column,endLineNumber:m.line,endColumn:m.column+1,message:m.message})));
 const markers=d.language==='csharp'&&d.nativeDiagnostics?d.nativeDiagnostics.map(m=>({startLineNumber:m.line,startColumn:m.column,message:m.message})):program?program.diagnostics.map(m=>({startLineNumber:m.line,startColumn:m.column,message:m.message})):monaco&&model?monaco.editor.getModelMarkers({resource:model.uri}).filter(m=>m.severity>=monaco.MarkerSeverity.Warning):[];
 $('problemCount').textContent=markers.length;$('problems').replaceChildren();if(!markers.length)$('problems').textContent=d.language==='csharp'&&d.nativeDiagnostics?'✓ Compilation C# native réussie · exécuté dans le bridge .NET local.':program?'✓ '+(d.language==='gdscript'?'GDScript compatible':'WarScript valide')+' · '+program.fields.filter(f=>f.public).length+' champ(s) exposé(s) · exécution dans Play et le jeu exporté.':['javascript','typescript','json','css','html'].includes(d.language)?'Aucun problème détecté.':'Coloration disponible · compilation de ce langage dans son environnement dédié.';
 for(const m of markers.slice(0,60)){const row=document.createElement('button');row.className='problem-row';row.textContent=d.name+':'+m.startLineNumber+':'+m.startColumn+'  '+m.message;row.onclick=()=>{if(editor){editor.setPosition({lineNumber:m.startLineNumber,column:m.startColumn});editor.revealLineInCenter(m.startLineNumber);editor.focus()}else{$('source').focus();const offset=d.text.split('\n').slice(0,m.startLineNumber-1).reduce((sum,line)=>sum+line.length+1,0)+m.startColumn-1;$('source').setSelectionRange(offset,offset+1)}};$('problems').append(row)}
 }finally{checkingProblems=false}
}
// Native Python/C++ execution is opt-in and requires a user-launched local helper.
// The user's session token is kept only in this page's memory.
let scriptRunnerToken=null;
let runningNativeScript=false;
$('runNativeScript').onclick=async()=>{
 const d=current();
 if(!d||runningNativeScript)return;
 if(!['python','cpp'].includes(d.language))
  return status('Ouvre un script .py ou .cpp pour utiliser ce service local.',true);
 if(!scriptRunnerToken){
  const supplied=prompt('Démarre start-warlike-script-runner.cmd sur ton PC, puis colle la CLÉ DE SESSION affichée dans son terminal. L’exécution nécessite l’isolation Linux (bubblewrap et prlimit). Windows/macOS sont bloqués tant qu’aucune isolation système n’est disponible.');
  if(supplied===null)return;
  if(!/^[a-zA-Z0-9_-]{20,128}$/.test(supplied.trim()))return status('Clé de session du service local invalide.',true);
  scriptRunnerToken=supplied.trim();
 }
 const source=d.text,language=d.language,button=$('runNativeScript');
 runningNativeScript=true;button.disabled=true;
 $('outputTab').click();status('Exécution locale '+(language==='cpp'?'C++17':'Python')+' en cours…');
 log('▶ '+d.name+' · '+(language==='cpp'?'compilation C++17 puis exécution':'exécution Python')+' sur le PC local');
 try{
  await authorizeScripts([{language,name:d.name,source}]);
  const response=await fetch('http://127.0.0.1:8891/run',{
   method:'POST',
   headers:{'Content-Type':'application/json','X-WarLike-Token':scriptRunnerToken},
   body:JSON.stringify({language,source}),
   signal:AbortSignal.timeout(20000),
   cache:'no-store'
  });
  const result=await response.json();
  if(response.status===401){scriptRunnerToken=null;throw Error('Clé refusée : relance la commande pour obtenir une nouvelle clé.');}
  if(!response.ok)throw Error(result.error||'Erreur HTTP '+response.status);
  const stage=result.stage==='compile'?'Compilation':'Exécution';
  const output=result.stage==='compile'?result.compile:result.run;
  if(!output)throw Error('Aucun résultat de programme renvoyé.');
  if(output.stdout)for(const line of output.stdout.split('\n').slice(0,90))if(line)log('stdout  '+line);
  if(output.stderr)for(const line of output.stderr.split('\n').slice(0,90))if(line)log('stderr  '+line);
  if(output.truncated)log('Sortie trop longue : résultat tronqué.');
  if(result.compile?.stderr&&result.stage==='run')log('Compilation C++ : '+result.compile.stderr.slice(0,2000));
  log('['+stage+'] fin : code '+String(output.exitCode));
  status(result.ok?'✓ '+stage+' locale terminée.':'✗ '+stage+' locale échouée (code '+output.exitCode+').',!result.ok);
 }catch(error){
  status('Service Python/C++ indisponible : lance start-warlike-script-runner.cmd et vérifie la clé. '+error.message,true);
  log('Service local : '+error.message);
 }finally{runningNativeScript=false;button.disabled=false;}
};
$('convertWarScriptCsharp').onclick=()=>{
 const d=current();if(!d||d.language!=='warscript')return status('Choisis un fichier WarScript (.wls) avant de convertir.',true);
 const className=(d.name.replace(/\.wls$/i,'').replace(/[^A-Za-z0-9_]/g,'_')||'ConvertedWarScript').replace(/^[^A-Za-z_]/,'_');
 const output=convertWarScriptToCSharp(d.text,{className});
 $('outputTab').click();
 if(!output.ok){
  d.nativeDiagnostics=output.diagnostics;
  updateProblems();
  for(const diag of output.diagnostics)log('WarScript → C# '+diag.line+':'+diag.column+' · '+diag.message);
  status('Conversion impossible : '+output.diagnostics.length+' problème(s) à corriger.',true);
  return;
 }
 delete d.nativeDiagnostics;
 const filename=output.className+'.cs';
 const converted=addRecord({id:newId(),name:filename,source:output.source,revision:0});
 converted.compiledFrom=d.id;
 converted.compiledSource=d.text;
 preserve();
 log('Conversion WarScript → C# : '+d.name+' → '+filename+' · source native à relire et compiler localement');
 status('✓ '+filename+' généré dans un nouvel onglet · utiliser Télécharger ou Enregistrer sous pour l’export.');
};
// WarScript → Unity: a MonoBehaviour that compiles in a Unity project (the .wls file is unchanged).
$('convertWarScriptUnity').onclick=()=>{
 const d=current();if(!d||d.language!=='warscript')return status('Choisis un fichier WarScript (.wls) avant de convertir.',true);
 const className=(d.name.replace(/\.wls$/i,'').replace(/[^A-Za-z0-9_]/g,'_')||'ConvertedWarScript').replace(/^[^A-Za-z_]/,'_');
 const output=convertWarScriptToUnity(d.text,{className,mode:/\b(Rigidbody|CharacterController|Physics)\b(?!2D)/.test(d.text)&&!/2D\b/.test(d.text)?'3d':'2d'});
 $('outputTab').click();
 if(!output.ok){d.nativeDiagnostics=output.diagnostics;updateProblems();for(const diag of output.diagnostics)log('WarScript → Unity '+diag.line+':'+diag.column+' · '+diag.message);status('Conversion Unity impossible : '+output.diagnostics.length+' problème(s) à corriger.',true);return}
 delete d.nativeDiagnostics;
 for(const w of output.warnings)log('WarScript → Unity '+w.line+':'+w.column+' · ⚠ '+w.message);
 const filename=output.className+'.cs';
 const converted=addRecord({id:newId(),name:filename,source:output.source,revision:0});converted.compiledFrom=d.id;converted.compiledSource=d.text;preserve();
 log('Conversion WarScript → Unity : '+d.name+' → '+filename+(output.warnings.length?' · '+output.warnings.length+' point(s) à vérifier':''));
 status('✓ '+filename+' (C# Unity) généré dans un nouvel onglet · à placer dans Assets/ d’un projet Unity.');
};
$('runWarScript').onclick=()=>{
 const d=current();if(!d)return;
 if(d.language!=='warscript')return status('Ouvre un script .wls pour utiliser cet aperçu. Pour C#, utilise Vérifier / compiler puis Play C# natif.',true);
 const result=runWarScriptPreview(d.text,{frames:60,fps:60});
 $('outputTab').click();
 if(!result.ok){
  d.nativeDiagnostics=result.diagnostics;
  for(const diag of result.diagnostics)log('WarScript '+diag.line+':'+diag.column+' · '+diag.message);
  updateProblems();status('Aperçu WarScript interrompu : '+result.diagnostics[0]?.message,true);
  return;
 }
 delete d.nativeDiagnostics;
 log('▶ Aperçu isolé WarScript · '+result.frames+' frames simulées à 60 FPS · aucune scène modifiée');
 for(const message of result.logs){
  const args=message.args.map(v=>typeof v==='string'?v:JSON.stringify(v)).join(', ');
  log('['+message.frame+'] '+message.method+'('+args+')');
 }
 log('Position simulée : '+JSON.stringify(result.state.position)+' · rotation : '+JSON.stringify(result.state.rotation));
 log('Champs : '+JSON.stringify(result.fields));
 if(result.overflow)log('Limite de logs atteinte, affichage tronqué.');
 status('✓ WarScript exécuté en simulation. Pour tester les collisions, l’Animator et la scène réelle, attache le script à un GameObject puis lance Play.');
};
$('checkScript').onclick=async()=>{
 const d=current();if(!d)return;
 if(d.language==='typescript'){try{const ok=await compileTypeScript(d);$('problemsTab').click();status(ok?'✓ TypeScript compilé en JavaScript · Ctrl+S pour actualiser le moteur.':'Corrige les erreurs TypeScript avant Play.',!ok)}catch(error){status(error.message,true)}return}
 if(d.language==='javascript'){updateProblems();status('JavaScript exécuté comme module natif au lancement de Play.');return}
 if(['warscript','gdscript'].includes(d.language)){updateProblems();$('problemsTab').click();status('Vérification du script terminée.');return}
 if(d.language!=='csharp'){status('Choisis .wls pour WarScript ou .cs pour C# natif.');return}
 $('checkScript').disabled=true;status('Compilation C# dans le bridge .NET local…');
 try{const scripts=[...docs.values()].filter(doc=>doc.language==='csharp').map(doc=>({name:doc.name.replace(/\.cs$/i,''),source:doc.text}));
 await authorizeScripts(scripts.map(s=>({language:'csharp',name:s.name,source:s.source})));
 const health=await nativeBridgeRequest('/health');if(health.authenticationRequired!==true||health.isolationRequired!==true)throw Error('Pont ancien non sécurisé : mets à jour le superviseur.');
 const result=await nativeBridgeRequest('/scripts/compile',{scripts});
 for(const doc of docs.values())if(doc.language==='csharp')doc.nativeDiagnostics=(result.diagnostics||[]).filter(m=>m.file===doc.name);
 if(!result.ok&&!result.diagnostics?.length)d.nativeDiagnostics=[{line:1,column:1,message:result.error||'Compilation refusée.'}];
 updateProblems();$('problemsTab').click();status(result.ok?'✓ C# natif compilé · Ctrl+S puis Play C# local pour exécuter.':result.error||'Erreur de compilation C#.',!result.ok);
 }catch(error){status('Démarre start-warlike-csharp.cmd avec le SDK .NET 8, puis réessaie. '+error.message,true)}finally{$('checkScript').disabled=false}
};
async function compileTypeScript(d){
 if(!monaco?.languages?.typescript)throw Error('Le compilateur TypeScript de Monaco doit être chargé. Réessaie une fois Monaco disponible.');
 const model=ensureModel(d),source=d.text;if(model.getValue()!==source)model.setValue(source);
 const factory=await monaco.languages.typescript.getTypeScriptWorker(),worker=await factory(model.uri),uri=model.uri.toString();
 const diagnostics=[...await worker.getSyntacticDiagnostics(uri),...await worker.getSemanticDiagnostics(uri)].filter(d=>d.category===1);
 delete d.compiledSource;delete d.compiledFrom;
 if(diagnostics.length){updateProblems();return false}
 const output=await worker.getEmitOutput(uri),file=output.outputFiles.find(file=>file.name.endsWith('.js'));
 if(output.emitSkipped||!file)throw Error('TypeScript n’a pas produit de module JavaScript.');
 if(d.text!==source)throw Error('Le code a changé pendant la compilation. Compile à nouveau.');
 d.compiledSource=file.text;d.compiledFrom=source;log('TypeScript compilé : '+d.name+' → JavaScript');return true;
}
async function loadMonaco(){
 const base='https://cdn.jsdelivr.net/npm/monaco-editor@0.57.0/min/';
 try{
  await new Promise((resolve,reject)=>{
   const loader=document.createElement('script');
   const finish=error=>{clearTimeout(timer);loader.onload=loader.onerror=null;if(error){loader.remove();reject(error)}else resolve()};
   const timer=setTimeout(()=>finish(Error('Délai de chargement Monaco dépassé')),5000);
   loader.src=base+'vs/loader.js';loader.onload=()=>finish();loader.onerror=()=>finish(Error('Monaco indisponible'));document.head.append(loader);
  });
  const workerCode='self.MonacoEnvironment={baseUrl:'+JSON.stringify(base)+'};importScripts('+JSON.stringify(base+'vs/base/worker/workerMain.js')+');';
  const workerUrl=URL.createObjectURL(new Blob([workerCode],{type:'text/javascript'}));
  window.MonacoEnvironment={getWorkerUrl:()=>workerUrl};window.require.config({paths:{vs:base+'vs'}});
  await new Promise((resolve,reject)=>{
   const timer=setTimeout(()=>reject(Error('Délai d’initialisation Monaco dépassé')),5000);
   window.require(['vs/editor/editor.main'],()=>{clearTimeout(timer);resolve()},error=>{clearTimeout(timer);reject(error)});
  });monaco=window.monaco;
  monaco.languages.typescript.typescriptDefaults.setCompilerOptions({target:monaco.languages.typescript.ScriptTarget.ES2022,module:monaco.languages.typescript.ModuleKind.ESNext,strict:true,noEmitOnError:true,allowNonTsExtensions:true});
  editor=monaco.editor.create($('monaco'),{theme:'vs-dark',automaticLayout:true,fontFamily:'Consolas, monospace',fontSize:13,lineHeight:21,padding:{top:18},minimap:{enabled:true},scrollBeyondLastLine:false,renderWhitespace:'selection',tabSize:4,insertSpaces:true,bracketPairColorization:{enabled:true},smoothScrolling:true,accessibilitySupport:'on',editContext:false,ariaLabel:'Code du script',readOnly:false});
  editor.onDidChangeCursorPosition(e=>{$('cursorPosition').textContent='Ln '+e.position.lineNumber+', Col '+e.position.column});
  monaco.editor.onDidChangeMarkers(updateProblems);editor.addCommand(monaco.KeyMod.CtrlCmd|monaco.KeyCode.KeyS,save);
  $('fallback').hidden=true;$('editorEngine').textContent='Monaco Editor · VS Code';showText();
 }catch(error){$('editorEngine').textContent='Éditeur texte · Monaco hors connexion';log('Éditeur texte disponible : '+error.message);status('Éditeur texte disponible. Monaco nécessite l’accès à son CDN.')}
}
loadMonaco();

const csharpToken=document.createElement('input');csharpToken.id='csharpSessionToken';csharpToken.type='password';csharpToken.autocomplete='off';csharpToken.placeholder='Clé de session C# (terminal)';csharpToken.setAttribute('aria-label','Clé de session C#');$('executionHint').after(csharpToken);csharpToken.addEventListener('change',()=>{setNativeBridgeToken(csharpToken.value);csharpToken.value='';status('Clé C# mémorisée pour cet onglet.')});

const closeWvcBridge=setupWvcBridge({
 importSource(item){
  const existing=[...docs.values()].find(doc=>doc.name===item.name&&doc.text===item.source);
  if(existing){activate(existing.id);status('Fichier déjà présent : '+item.name);return}
  // Never replace a dirty or linked document: create a unique new import.
  let name=item.name;const used=new Set([...docs.values()].map(doc=>doc.name.toLowerCase()));
  if(used.has(name.toLowerCase())){
   const dot=name.lastIndexOf('.'),base=dot>=0?name.slice(0,dot):name,ext=dot>=0?name.slice(dot):'';
   for(let n=2;n<1000;n++){const candidate=base+'-'+n+ext;if(!used.has(candidate.toLowerCase())){name=candidate;break}}
  }
  const doc=addRecord({id:newId(),name,source:item.source,revision:0});
  preserve();status('✓ Script importé de W Visual Code : '+doc.name+' (pas encore attaché à une scène)');
 },
 status,log
});
window.addEventListener('pagehide',closeWvcBridge,{once:true});
