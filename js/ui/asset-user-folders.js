import {state} from '../core/state.js';
import {gameProject} from '../core/game-project.js';
import {hub,saveProject} from '../core/project-hub.js';
import {createFolder,renameFolder,deleteFolder,fileAsset,folderTree,folderCounts,sanitizeAssetFolders,findFolder,descendantIds,folderPath,keysInFolder,parseAssetKey,assetKey,isSystemFolder,systemFolders,folderChildren,assetRootFolder,directAssetKeys,assetPlacementIdentity,assetPlacementIndex,moveAssetItems} from '../core/asset-user-folders.js';
export const userFolderPackPrefix='user-folder-';
export const folderItemType='application/x-warlike-folder-item';
const el=(tag,cls,text)=>{const node=document.createElement(tag);if(cls)node.className=cls;if(text)node.textContent=text;return node};
// "Mes dossiers": folders made by the author in the Project window. They are stored in the project
// (gameProject.assetFolders). Moving changes the project-local location, never the source file on the server.
export function createAssetUserFolders({choose,currentPackId,rerender}){
 const model=()=>sanitizeAssetFolders(gameProject.assetFolders);
 const tools=el('div','asset-user-folder-tools');tools.id='assetUserFolderTools';
 const bar=el('div','asset-user-folder-bar');
 const mk=(id,text,hint)=>{const b=el('button','',text);b.type='button';b.id=id;b.title=hint;b.setAttribute('aria-label',hint);return b};
 const bNew=mk('assetFolderNew','＋ Dossier','Nouveau dossier à la racine d’Assets'),bSub=mk('assetFolderSub','↳ Sous-dossier','Nouveau sous-dossier dans le dossier ouvert'),
  bRename=mk('assetFolderRename','✎','Renommer le dossier ouvert'),bDelete=mk('assetFolderDelete','✕','Supprimer le dossier ouvert (les assets ne sont pas supprimés)');
 bar.append(bNew,bSub,bRename,bDelete);
 const form=el('form','asset-user-folder-form');form.hidden=true;
 const input=el('input');input.type='text';input.id='assetFolderName';input.maxLength=48;input.setAttribute('aria-label','Nom du dossier');
 const ok=el('button','','OK');ok.type='submit';const cancel=el('button','','Annuler');cancel.type='button';cancel.id='assetFolderCancel';form.append(input,ok,cancel);
 const status=el('small','asset-user-folder-status');status.id='assetFolderStatus';status.setAttribute('role','status');status.setAttribute('aria-live','polite');status.hidden=true;
 const fileRow=el('label','asset-user-folder-file');fileRow.hidden=true;const fileText=el('span'),fileSelect=el('select');fileSelect.id='assetFolderFile';fileSelect.setAttribute('aria-label','Ranger l’asset sélectionné dans un dossier');fileRow.append(fileText,fileSelect);
 tools.append(bar,form);
 const notes=el('div','asset-user-folder-notes');notes.append(status,fileRow);
 let basePacks=[],packTypes=new Map(),placed=new Map(),mode=null,target=null,selected=null,confirming=false;
 const packType=id=>packTypes.get(id);
 const identity=key=>assetPlacementIdentity(key,packType);
 const nameOf=id=>id===assetRootFolder?'Assets':systemFolders[id]||folderPath(model(),id);
 const say=text=>{status.textContent=text||'';status.hidden=!text};
 const current=()=>{const id=currentPackId();return id?.startsWith(userFolderPackPrefix)&&findFolder(model(),id.slice(userFolderPackPrefix.length))?id.slice(userFolderPackPrefix.length):null};
 // Where a new sub-folder goes: the open folder, one of mine or one of the project's (Scènes, Scripts, Prefabs…).
 const place=()=>current()||(isSystemFolder(currentPackId())?currentPackId():null);
 const placeName=nameOf;
 const openTarget=()=>current()||(isSystemFolder(currentPackId())||currentPackId()===assetRootFolder?currentPackId():null);
 const availableSystems=()=>Object.entries(systemFolders).filter(([id])=>packTypes.has(id));
 const locked=()=>{if(state.playing){say('Arrête Play pour modifier les dossiers.');return true}return false};
 function resolve(keys){
  const wanted=new Map();for(const key of keys){const parsed=parseAssetKey(key);if(!parsed)continue;if(!wanted.has(parsed.packId))wanted.set(parsed.packId,new Set());wanted.get(parsed.packId).add(parsed.assetId)}
  const out=[];
  for(const [packId,ids] of wanted){const pack=basePacks.find(p=>p.id===packId);if(!pack)continue;for(const asset of pack.assets())if(asset&&ids.has(asset.id))out.push({...asset,__pack:pack})}
  const unique=new Map();for(const a of out)unique.set(identity(assetKey(a.__pack.id,a.id)),a);
  return [...unique.values()].sort((a,b)=>String(a.name).localeCompare(String(b.name),'fr',{numeric:true}));
 }
 // Folders become virtual packs so that the Project window lists, filters and pages them like any other.
 function userPacks(packs){
  basePacks=packs;packTypes=new Map(packs.map(p=>[p.id,p.type]));const m=model();placed=assetPlacementIndex(m,packType);
  return [{id:assetRootFolder,mode:'any',name:'Assets',type:'mixed',assets:()=>resolve(directAssetKeys(model(),assetRootFolder))},...folderTree(m).map(({folder})=>({id:userFolderPackPrefix+folder.id,mode:'any',name:folderPath(m,folder.id),type:'mixed',userFolderId:folder.id,assets:()=>resolve(directAssetKeys(model(),folder.id))}))];
 }
 // Views are separate from base packs used to resolve persistent references.
 function sourceViews(){return basePacks.map(pack=>{
  const unfiled=()=>pack.assets().filter(a=>!placed.has(identity(assetKey(pack.id,a.id))));
  if(!isSystemFolder(pack.id))return {...pack,assets:unfiled};
  const filed=resolve(directAssetKeys(model(),pack.id));
  return {...pack,type:filed.some(a=>a.__pack.type!==pack.type)?'mixed':pack.type,assets:()=>[...unfiled().map(a=>({...a,__pack:pack})),...filed]};
 })}
 const rows=()=>folderTree(model());
 const counts=()=>{const m=model(),out={};for(const {folder} of folderTree(m))out[folder.id]=resolve(directAssetKeys(m,folder.id)).length;return out};
 function commit(next,after){
  gameProject.assetFolders=next;
  try{if(hub.projectId&&!state.playing)saveProject()}catch{}
  after?.();rerender();
 }
 function openForm(kind){
  if(locked())return;const folder=current();
  if(kind==='rename'&&!folder||kind==='sub'&&!place()){say('Ouvre d’abord un de tes dossiers.');return}
  mode=kind;target=kind==='sub'?place():null;form.hidden=false;input.value=kind==='rename'?findFolder(model(),folder)?.name||'':'';
  say(kind==='rename'?'Nouveau nom du dossier :':kind==='sub'?'Nom du sous-dossier de « '+placeName(place())+' » :':'Nom du dossier :');input.focus();input.select();
 }
 const closeForm=()=>{mode=null;form.hidden=true;input.value=''};
 bNew.onclick=()=>openForm('new');bSub.onclick=()=>openForm('sub');bRename.onclick=()=>openForm('rename');cancel.onclick=()=>{closeForm();say('')};
 input.onkeydown=event=>{if(event.key==='Escape'){closeForm();say('');event.stopPropagation()}};
 form.onsubmit=event=>{
  event.preventDefault();if(locked())return;const folder=current(),kind=mode;
  const r=kind==='rename'?renameFolder(model(),folder,input.value):createFolder(model(),input.value,kind==='sub'?target:null);
  if(!r.ok){say(r.error);return}
  closeForm();
  commit(r.model,()=>{if(kind!=='rename')choose(userFolderPackPrefix+r.id)});
  say(kind==='rename'?'Dossier renommé.':'Dossier créé : '+folderPath(r.model,r.id));
 };
 bDelete.onclick=()=>{
  if(locked())return;const folder=current();if(!folder){say('Ouvre d’abord un de tes dossiers.');return}
  const m=model(),count=descendantIds(m,folder).length;
  if(!confirming){confirming=true;bDelete.textContent='Sûr ?';say('Supprimer « '+folderPath(m,folder)+' »'+(count>1?' et ses '+(count-1)+' sous-dossier(s)':'')+' ? Les assets ne sont pas supprimés.');return}
  confirming=false;bDelete.textContent='✕';
  const r=deleteFolder(m,folder);if(!r.ok){say(r.error);return}
  commit(r.model,()=>choose('project-scenes'));say('Dossier supprimé ('+r.released+' asset(s) libéré(s)).');
 };
 function fileTo(packId,asset,folder){
  if(locked())return;const r=moveAssetItems(model(),{assets:[assetKey(packId,asset.id)]},folder,packType);if(!r.ok){say(r.error);return}
  commit(r.model);say(folder?asset.name+' rangé dans « '+placeName(folder)+' ».':asset.name+' revenu à son emplacement d’origine.');
 }
 fileSelect.onchange=()=>{if(selected)fileTo(selected.packId,selected.asset,fileSelect.value||null)};
 // Assets › Create › Folder, and the documents created from the same menu.
 document.addEventListener('warlike:create-asset-folder',()=>openForm(place()?'sub':'new'));
 document.addEventListener('warlike:file-created-asset',event=>{const folder=openTarget();if(!folder||state.playing||!event.detail?.asset)return;event.preventDefault();fileTo(event.detail.packId,event.detail.asset,folder)});
 document.addEventListener('warlike:inspect-asset',event=>{const d=event.detail;selected=d?.packId&&d?.asset?{packId:d.packId,asset:d.asset}:null;refresh()});
 // Called after each render of the Project window (the tree is rebuilt, the tools are kept).
 function refresh(){
  const m=model(),list=folderTree(m),folder=current();
  confirming=false;bDelete.textContent='✕';
  bRename.disabled=bDelete.disabled=!folder;bSub.disabled=!place();
  fileRow.hidden=!selected;
  if(selected){fileText.textContent='Ranger « '+selected.asset.name+' » dans :';
   fileSelect.replaceChildren(...[['','— Emplacement d’origine —'],[assetRootFolder,'Assets'],...availableSystems(),...list.map(({folder:f,depth})=>[f.id,' '.repeat(depth*2)+f.name])].map(([v,t])=>{const o=el('option','',t);o.value=v;o.textContent=t;return o}));
   fileSelect.value=m.items[assetKey(selected.packId,selected.asset.id)]||[...(placed.get(identity(assetKey(selected.packId,selected.asset.id)))||[])][0]||''}
 }
 // Several files and folders at once (asset-multi-select.js).
 function fileMany(items,folder){
  if(locked())return false;const r=moveAssetItems(model(),items,folder,packType);if(!r.ok){say(r.error);return false}
  commit(r.model);const parts=[r.assets&&r.assets+' ressource'+(r.assets>1?'s':''),r.folders&&r.folders+' dossier'+(r.folders>1?'s':'')].filter(Boolean).join(' et ')||'Rien';
  say(folder?parts+' déplacé(s) dans « '+placeName(folder)+' ».':parts+' revenu(s) à leur emplacement d’origine.');return true;
 }
 function deleteFolders(ids){let m=model();for(const id of ids){const r=deleteFolder(m,id);if(r.ok)m=r.model}const open=current();gameProject.assetFolders=m;try{if(hub.projectId&&!state.playing)saveProject()}catch{}if(open&&!findFolder(m,open))choose('project-scenes')}
 const draggedKey=event=>Array.from(event.dataTransfer?.types||[]).includes(folderItemType);
 function transfer(event,folder,selection){
  const items=selection?.accepts(event)?selection.dropped(event):null;
  if(items){if(fileMany(items,folder))selection.clear();return}
  const parsed=parseAssetKey(event.dataTransfer.getData(folderItemType));if(!parsed)return;
  const name=dragNames.get(event.dataTransfer.getData(folderItemType))||parsed.assetId;fileTo(parsed.packId,{id:parsed.assetId,name},folder);
 }
 return {tools,notes,userPacks,sourceViews,rows,counts,refresh,say,fileMany,deleteFolders,openTarget,
  bindOpenFolder(grid,selection){
   const takes=event=>!state.playing&&openTarget()&&(event.target===grid||event.target.closest?.('.free-asset-empty'))&&(selection.accepts(event)||draggedKey(event));
   grid.addEventListener('dragover',event=>{if(takes(event)){event.preventDefault();event.dataTransfer.dropEffect='move'}});
   grid.addEventListener('drop',event=>{if(takes(event)){event.preventDefault();event.stopPropagation();transfer(event,openTarget(),selection)}});
  },
  name:id=>placeName(id),
  children:packId=>{const m=model(),parent=packId?.startsWith(userFolderPackPrefix)?packId.slice(userFolderPackPrefix.length):isSystemFolder(packId)?packId:null;return parent||packId===assetRootFolder?folderChildren(m,parent).slice().sort((a,b)=>a.name.localeCompare(b.name,'fr',{numeric:true})):[]},
  destinations:moving=>{const m=model(),inside=new Set(moving.flatMap(id=>descendantIds(m,id)));return [[assetRootFolder,'Racine d’Assets'],...availableSystems(),...folderTree(m).filter(({folder})=>!inside.has(folder.id)).map(({folder})=>[folder.id,folderPath(m,folder.id)])]},
  // A folder row accepts any asset card dropped on it.
  bindFolderRow(button,folderId,selection=null){
   const takes=event=>!state.playing&&(selection?.accepts(event)||draggedKey(event));
   button.addEventListener('dragover',event=>{if(!takes(event))return;event.preventDefault();event.dataTransfer.dropEffect='move';button.classList.add('drop-target')});
   button.addEventListener('dragleave',()=>button.classList.remove('drop-target'));
   button.addEventListener('drop',event=>{button.classList.remove('drop-target');if(!takes(event))return;event.preventDefault();
    event.stopPropagation();transfer(event,folderId,selection)});
  },
  // Every asset card can be dragged onto a folder; this does not replace the card's own drag behaviour.
  bindCard(preview,packId,asset){
   const key=assetKey(packId,asset.id);dragNames.set(key,asset.name);
   if(!state.playing&&!preview.draggable)preview.draggable=true;
   preview.addEventListener('dragstart',event=>{if(state.playing)return;if(event.dataTransfer){event.dataTransfer.effectAllowed='copyMove';event.dataTransfer.setData(folderItemType,key)}});
  }};
}
const dragNames=new Map();
