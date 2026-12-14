import {createHierarchySearch} from './hierarchy-search.js';
import {hierarchyClickSelection} from '../core/hierarchy-selection.js';
import {inheritedInactiveIds} from '../core/active-hierarchy.js';
import {state,notify,replaceEntities} from '../core/state.js';
import {gameProject} from '../core/game-project.js';
import {gameSession} from '../core/game-session.js';
import {workspace} from '../core/workspaces.js';
import {get3dAsset} from '../assets/catalog-3d.js';
import {getAsset} from '../assets/catalog.js';
import {record} from '../core/history.js';
import {installAnimatorControllerDrop,installNativeClipDrop} from './project-animator-assets.js';
import {moveHierarchyEntities} from '../core/editor-hierarchy-drop.js';
import {hierarchyRows,HIERARCHY_VIRTUAL_THRESHOLD,parseHierarchyFolds} from '../core/hierarchy-rows.js';
import {disposeHierarchyList,mountHierarchyList,revealHierarchyRow} from './hierarchy-virtual-list.js';
const presentations=new WeakMap();
const key='warlike.hierarchy.folds.v1';let folds=Object.create(null);try{folds=parseHierarchyFolds(localStorage.getItem(key)||'{}')}catch{}
const el=(tag,cls,text)=>{const node=document.createElement(tag);node.className=cls;if(text)node.textContent=text;return node};
export function hierarchyRowMetadata(object){
 const tag=Array.isArray(object?.tags)&&object.tags.length?String(object.tags[0]):'Untagged';
 const layer=typeof object?.layer==='string'&&object.layer.trim()?object.layer.trim():'Default';
 const scripts=Number(Boolean(object?.csharpScript))+(object?.warScripts?.length||0)+(object?.webScripts?.length||0);
 return {tag,layer,scripts,static:object?.isStatic===true||object?.static===true};
}
const foldsAll=value=>{
 const keys=state.entities.map(o=>'object:'+o.id);
 for(const key of keys)folds[key]=value;
 try{localStorage.setItem(key,JSON.stringify(folds))}catch{}
 renderSceneHierarchy();
};
function objectIcon(object){
 const icon=document.createElementNS('http://www.w3.org/2000/svg','svg');
 icon.setAttribute('viewBox','0 0 16 16');icon.setAttribute('aria-hidden','true');icon.classList.add('hierarchy-object-icon');
 const character=(workspace.mode==='3d'?get3dAsset(object.model3dId||object.assetId):getAsset(object.assetId))?.category==='Characters';
 const path=object.sceneCamera3d||object.camera2d?'M2 4h8v8H2z M10 6l4-2v8l-4-2':(object.lightType||object.light2d)?'M8 1v2 M8 13v2 M1 8h2 M13 8h2 M3 3l1 1 M12 12l1 1 M3 13l1-1 M12 4l1-1 M11 8a3 3 0 1 1-6 0 3 3 0 0 1 6 0':object.audioEnabled?'M3 6h3l4-3v10l-4-3H3z M12 5q4 3 0 6':character?'M10 3a2 2 0 1 1-4 0 2 2 0 0 1 4 0 M4 8l4-2 4 2 M8 6v5 M5 15l3-4 3 4':'M8 1l6 3v8l-6 3-6-3V4z M2 4l6 3 6-3 M8 7v8';
 const line=document.createElementNS(icon.namespaceURI,'path');line.setAttribute('d',path);line.setAttribute('fill','none');line.setAttribute('stroke','currentColor');line.setAttribute('stroke-width','1.2');line.setAttribute('stroke-linejoin','round');icon.append(line);return icon;
}
export function renderSceneHierarchy(){
 const root=document.querySelector('#objects');if(!root)return;
 const panel=document.getElementById('hierarchyPanel');
 // Keep History available from the Hierarchy header instead of reserving an
 // unrelated full-width row below the GameObject tree.
 const history=panel?.querySelector('.hierarchy-history');
 const headerActions=panel?.querySelector('.dock-title-actions');
 if(history&&headerActions&&history.parentElement!==headerActions){
  history.open=false;
  headerActions.insertBefore(history,headerActions.firstChild);
 }

 // Only presentation properties invalidate rows. Transform/runtime changes do
 // not rebuild the tree, but replacement owners must rebind the row callbacks.
 const current=gameProject.scenes.find(scene=>scene.id===(state.playing?gameSession.currentSceneId:gameProject.activeSceneId));
 const context=JSON.stringify([gameProject.id,gameProject.activeSceneId,workspace.mode]),previous=presentations.get(root),search=document.querySelector('#hierarchySearch');
 if(previous&&previous.context!==context&&search)search.value='';
 const query=(search?.value||'').trim().toLocaleLowerCase('fr'),matcher=query?createHierarchySearch(query,workspace.mode,gameProject):null;
 const direct=query?new Set(state.entities.filter(matcher).map(object=>object.id)):null;
 const signature=JSON.stringify([workspace.mode,gameProject.id,gameProject.activeSceneId,gameSession.currentSceneId,current?.name,state.playing,state.selected,query,folds,direct?[...direct]:null,
  state.entities.map(object=>[object.id,object.parentId,object.name,object.hierarchyGroup,object.tags,object.layer,object.enabled,object.editorHidden,hierarchyRowMetadata(object),
   object.model3dId,object.assetId,!!object.sceneCamera3d,!!object.camera2d,object.lightType,!!object.light2d,!!object.audioEnabled,!!object.sequence,!!object.ai,!!object.controller3d,!!object.csharpScript])]);
 if(previous?.signature===signature&&previous.first===root.firstElementChild&&previous.owners.length===state.entities.length&&state.entities.every((object,index)=>object===previous.owners[index]))return;

 const focused=document.activeElement?.closest('.unity-hierarchy-row')?.dataset.objectId;
 const focusedGroup=document.activeElement?.closest('[data-hierarchy-group]')?.dataset.hierarchyGroup;
 root.setAttribute('role','tree');root.setAttribute('aria-label','Objets de la scène');root.setAttribute('aria-multiselectable','true');
 const scroll=root.scrollTop;disposeHierarchyList(root);root.replaceChildren();
 const toolbar=el('div','unity-hierarchy-quicktools');
 const command=(text,title,callback)=>{const b=el('button','',text);b.type='button';b.disabled=!!query;b.title=title;b.setAttribute('aria-label',title);b.onclick=callback;return b};
 toolbar.append(
  command('▾','Déplier tous les GameObjects',()=>foldsAll(true)),
  command('▸','Replier tous les GameObjects',()=>foldsAll(false))
 );
 const summary=el('span','unity-hierarchy-total',state.entities.length+(state.entities.length>1?' objets':' objet'));toolbar.append(summary);
 // The title follows the game scene while Play is running.
 const scene=el('div','unity-scene-root'),title=el('strong','',current?.name||(workspace.mode==='3d'?'Scène 3D':'Scène 2D'));
 scene.append(el('span','unity-scene-icon','◇'),title,toolbar);root.append(scene);
 const view=hierarchyRows(state.entities,{folds,query,matches:direct?object=>direct.has(object.id):null}),{byId,children,matching}=view;
 const selectedIds=new Set(state.selected);
 // Unity greys out the whole branch below an inactive GameObject.
 const inactiveByParent=inheritedInactiveIds(state.entities);
 const dragContext=()=>JSON.stringify([gameProject.id,gameProject.activeSceneId,workspace.mode]);
 const clearDrop=()=>root.querySelectorAll('[data-hierarchy-drop]').forEach(node=>delete node.dataset.hierarchyDrop);
 const objectDrag=event=>!state.playing&&Array.from(event.dataTransfer?.types||[]).includes('application/x-warlike-object');
 const dropPosition=(event,host,targetId)=>{
  if(targetId===null)return 'root';
  const rect=host.getBoundingClientRect(),ratio=(event.clientY-rect.top)/rect.height;
  return ratio<.25?'before':ratio>.75?'after':'inside';
 };
 const performDrop=(event,targetId,placement)=>{
  if(!objectDrag(event))return;
  event.preventDefault();event.stopPropagation();clearDrop();
  try{
   const raw=event.dataTransfer.getData('application/x-warlike-object');
   const payload=JSON.parse(raw);
   const ids=typeof payload==='number'?[payload]:payload.ids;
   if(typeof payload!=='number'&&payload.context!==dragContext())throw Error('Le projet ou la scène a changé.');
   const result=moveHierarchyEntities(state.entities,ids,{targetId,placement,mode:workspace.mode});
   if(JSON.stringify(state.entities)===JSON.stringify(result.entities))return;
   replaceEntities(result.entities,'hierarchy-view');state.selected=result.selected;
   if(placement==='inside')folds['object:'+targetId]=true;
   record('Déplacer '+result.selected.length+' objet(s) dans la Hiérarchie');notify();
  }catch(error){window.alert('Hiérarchie : '+error.message)}
 };
 const dropTarget=(host,targetId)=>{
  host.addEventListener('dragover',event=>{
   if(!objectDrag(event))return;
   event.preventDefault();event.stopPropagation();event.dataTransfer.dropEffect='move';clearDrop();
   host.dataset.hierarchyDrop=dropPosition(event,host,targetId);
   const bounds=root.getBoundingClientRect();
   if(event.clientY<bounds.top+28)root.scrollTop-=12;
   else if(event.clientY>bounds.bottom-28)root.scrollTop+=12;
  });
  host.addEventListener('drop',event=>performDrop(event,targetId,dropPosition(event,host,targetId)));
  host.addEventListener('dragleave',event=>{if(!host.contains(event.relatedTarget))delete host.dataset.hierarchyDrop});
 };
 dropTarget(scene,null);
 // Blank space is also a root drop target; property handlers are replaced on
 // render rather than accumulating listeners on this persistent DOM node.
 root.ondragover=event=>{if(!objectDrag(event)||event.target.closest('.unity-hierarchy-row'))return;event.preventDefault();event.dataTransfer.dropEffect='move';clearDrop();scene.dataset.hierarchyDrop='root'};
 root.ondrop=event=>{if(!event.target.closest('.unity-hierarchy-row'))performDrop(event,null,'root')};
 root.ondragend=clearDrop;
 root.ondragleave=event=>{if(!root.contains(event.relatedTarget))clearDrop()};
 const createRow=(object,depth,visited,{flat=false}={})=>{
  if(visited.has(object.id)||!matching.has(object.id))return null;
  const row=el('div','unity-hierarchy-row');row.dataset.objectId=String(object.id);
  if(query)row.dataset.searchMatch=String(view.directMatches.has(object.id));
  row.style.paddingLeft=Math.min(depth,20)*14+'px';row.setAttribute('role','treeitem');row.setAttribute('aria-level',String(depth+1));
  row.setAttribute('aria-selected',String(selectedIds.has(object.id)));
  row.classList.toggle('selected',selectedIds.has(object.id));row.classList.toggle('editor-hidden',object.editorHidden===true);row.classList.toggle('is-inactive',object.enabled===false||inactiveByParent.has(object.id));
  row.classList.toggle('hierarchy-static',object.isStatic===true||object.static===true);
  const eye=el('button','hierarchy-eye');eye.innerHTML='<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M1 8q7-9 14 0-7 9-14 0z"/><circle cx="8" cy="8" r="2"/></svg>';
  eye.type='button';eye.title=(object.editorHidden?'Afficher':'Masquer')+' dans la vue de travail';
  eye.setAttribute('aria-label',eye.title+' : '+object.name);eye.setAttribute('aria-pressed',String(object.editorHidden===true));eye.disabled=state.playing;
  eye.onclick=()=>{object.editorHidden=!object.editorHidden;record('Visibilité de travail : '+object.name);notify()};
  const button=el('button','hierarchy-object-label');
  button.type='button';button.title=object.name;button.append(objectIcon(object),el('span','hierarchy-object-name',object.name));
  // Unity: click selects one, Ctrl / Cmd adds or removes one, Shift selects the range from the last click
  // (in the order shown), Ctrl / Cmd + Shift adds that range.
  button.onclick=event=>{state.selected=hierarchyClickSelection(state.selected,object.id,view.ids,{toggle:event.ctrlKey||event.metaKey,range:event.shiftKey});notify()};
  button.setAttribute('aria-label','Sélectionner '+object.name);
  // Unity: double-click frames the object in the Scene view (2D and 3D).
  button.ondblclick=()=>{state.selected=[object.id];notify();document.dispatchEvent(new CustomEvent('warlike:frame-selection'))};
  button.onkeydown=event=>{if(event.key==='F2'){event.preventDefault();const field=document.querySelector('.inspector-object-name');field?.focus();field?.select()}};
  button.draggable=!state.playing;
  button.addEventListener('dragstart',event=>{if(state.playing){event.preventDefault();return}const ids=state.selected.includes(object.id)?[...state.selected]:[object.id];event.dataTransfer.setData('application/x-warlike-object',JSON.stringify({ids,context:dragContext()}));event.dataTransfer.effectAllowed='copyMove'});
  const branch=el('span','hierarchy-tree-spacer');branch.setAttribute('aria-hidden','true');row.append(eye,branch,button);
  const meta=hierarchyRowMetadata(object),markers=el('span','hierarchy-row-metadata');
  if(meta.scripts){const mark=el('span','hierarchy-script-icon','⌗');mark.title=meta.scripts+' script(s)';markers.append(mark)}
  const tag=el('span','hierarchy-row-tag',meta.tag);tag.title='Tag : '+meta.tag;markers.append(tag);
  const layer=el('span','hierarchy-row-layer',meta.layer);layer.title='Layer : '+meta.layer;markers.append(layer);
  if(meta.static){const staticBadge=el('span','hierarchy-row-static','S');staticBadge.title='Objet statique';markers.append(staticBadge)}
  row.append(markers);
  if(children.has(object.id)){const count=el('small','hierarchy-component-mark',String(children.get(object.id).length));count.title='Objets enfants';row.append(count)}
  if(object.sequence||object.ai||object.controller3d||object.csharpScript){const badge=el('span','hierarchy-component-mark',object.csharpScript?'C#':object.sequence?'⬡':object.ai?'AI':'▣');row.append(badge)}
  dropTarget(row,object.id);
  installAnimatorControllerDrop(row,()=>state.entities.find(entity=>entity.id===object.id));
  installNativeClipDrop(row,()=>state.entities.find(entity=>entity.id===object.id));
  const wrapper=document.createDocumentFragment();wrapper.append(row);
  const expanded=!!query||folds['object:'+object.id]!==false;
  if(children.get(object.id)?.length){
   const fold=el('button','hierarchy-tree-toggle',expanded?'▾':'▸');
   fold.type='button';fold.disabled=!!query;fold.title=query?'Parents dépliés pendant la recherche':expanded?'Replier les enfants':'Déplier les enfants';fold.setAttribute('aria-expanded',String(expanded));
   fold.onclick=()=>{if(query)return;folds['object:'+object.id]=!expanded;try{localStorage.setItem(key,JSON.stringify(folds))}catch{}renderSceneHierarchy()};
   row.replaceChild(fold,branch);row.setAttribute('aria-expanded',String(expanded||!!query));
   if(!flat&&(expanded||query)){const next=new Set(visited);next.add(object.id);for(const child of children.get(object.id)||[]){const node=createRow(child,depth+1,next);if(node)wrapper.append(node)}}
  }
  return flat?row:wrapper;
 };
 const sorted=view.groups,virtual=state.entities.length>HIERARCHY_VIRTUAL_THRESHOLD;
 const rowIndex=new Map(view.rows.flatMap((entry,index)=>entry.kind==='object'?[[entry.object.id,index]]:[]));
 if(virtual)mountHierarchyList(root,view.rows,entry=>{
  if(entry.kind==='object')return createRow(entry.object,entry.depth,new Set(),{flat:true});
  const heading=el('button','unity-hierarchy-group-title');heading.type='button';heading.dataset.hierarchyGroup=entry.name;
  heading.setAttribute('aria-expanded',String(entry.expanded));heading.setAttribute('aria-label',(entry.expanded?'Replier':'Déplier')+' le groupe '+entry.name);
  heading.append(el('span','',entry.expanded?'▾':'▸'),el('span','unity-folder-icon','▱'),el('span','',entry.name),el('small','',String(entry.count)));
  heading.onclick=()=>{if(query)return;folds[entry.name]=!entry.expanded;try{localStorage.setItem(key,JSON.stringify(folds))}catch{}renderSceneHierarchy()};
  return heading;
 },scroll);
 else for(const [name,objects] of sorted){
  let parent=root;
  if(name){const group=el('details','unity-hierarchy-group');group.dataset.hierarchyGroup=name;group.open=!!query||(folds[name]??name!=='Végétation');
   const heading=el('summary','unity-hierarchy-group-title');heading.append(el('span','unity-folder-icon','▱'),el('span','',name),el('small','',String(objects.length)));group.append(heading);
   group.addEventListener('toggle',()=>{if(!group.isConnected||query||folds[name]===group.open)return;folds[name]=group.open;try{localStorage.setItem(key,JSON.stringify(folds))}catch{}renderSceneHierarchy()});
   root.append(group);parent=group;
  }
  for(const object of objects){const node=createRow(object,0,new Set());if(node)parent.append(node)}
 }
 if(!sorted.length){
  const empty=el('div','unity-hierarchy-empty');empty.append(el('p','',query?'Aucun objet correspondant.':'La scène est vide.'));
  // Empty scene: offer the first action instead of a dead end. Reuses the
  // existing create command, so the result is identical to the « + » button.
  const create=document.getElementById('quickCreateObject');
  if(!query&&create&&!state.playing){const add=el('button','unity-hierarchy-empty-action','＋ Créer un GameObject');add.type='button';add.onclick=()=>create.click();empty.append(add)}
  if(query){const clear=el('button','unity-hierarchy-empty-action','Effacer le filtre');clear.type='button';clear.onclick=()=>{const search=document.querySelector('#hierarchySearch');if(search){search.value='';search.dispatchEvent(new Event('input',{bubbles:true}));search.focus()}};empty.append(clear)}
  root.append(empty);
 }
 summary.textContent=state.entities.length+(state.entities.length>1?' objets':' objet')+(query?' · '+view.directMatches.size+' résultat'+(view.directMatches.size>1?'s':''):'');
 root.onkeydown=event=>{
  if(!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
  const row=event.target.closest('.unity-hierarchy-row');if(!row)return;
  const ids=view.ids,index=ids.indexOf(Number(row.dataset.objectId));
  let target=null;
  if(event.key==='ArrowDown')target=ids[Math.min(index+1,ids.length-1)];
  if(event.key==='ArrowUp')target=ids[Math.max(0,index-1)];
  if(event.key==='Home')target=ids[0];if(event.key==='End')target=ids.at(-1);
  if(event.key==='ArrowRight'){if(row.getAttribute('aria-expanded')==='false')row.querySelector('.hierarchy-tree-toggle')?.click();else{const child=children.get(Number(row.dataset.objectId))?.find(child=>rowIndex.has(child.id))?.id;if(ids.includes(child))target=child}}
  if(event.key==='ArrowLeft'){if(row.getAttribute('aria-expanded')==='true')row.querySelector('.hierarchy-tree-toggle')?.click();else{const parentId=byId.get(Number(row.dataset.objectId))?.parentId;if(ids.includes(parentId))target=parentId}}
  event.preventDefault();if(target!=null){revealHierarchyRow(root,rowIndex.get(target));root.querySelector('[data-object-id="'+target+'"] .hierarchy-object-label')?.click();revealHierarchyRow(root,rowIndex.get(target));root.querySelector('[data-object-id="'+target+'"] .hierarchy-object-label')?.focus({preventScroll:virtual})}
 };
 if(!virtual)root.scrollTop=scroll;
 if(focused&&rowIndex.has(Number(focused))){revealHierarchyRow(root,rowIndex.get(Number(focused)));root.querySelector('[data-object-id="'+focused+'"] .hierarchy-object-label')?.focus({preventScroll:true})}
 else if(focusedGroup){const group=[...root.querySelectorAll('[data-hierarchy-group]')].find(node=>node.dataset.hierarchyGroup===focusedGroup);(group?.matches('button')?group:group?.querySelector('summary'))?.focus({preventScroll:true})}
 if(search)search.onkeydown=event=>{
  if(event.key==='Escape'&&search.value){event.preventDefault();event.stopPropagation();search.value='';notify();return}
  if(event.key==='Enter'&&query){const id=view.ids.find(id=>view.directMatches.has(id));if(id!=null){event.preventDefault();revealHierarchyRow(root,rowIndex.get(id));root.querySelector('[data-object-id="'+id+'"] .hierarchy-object-label')?.click();root.querySelector('[data-object-id="'+id+'"] .hierarchy-object-label')?.focus({preventScroll:true})}}
 };
 presentations.set(root,{signature,context,owners:[...state.entities],first:root.firstElementChild});
}
