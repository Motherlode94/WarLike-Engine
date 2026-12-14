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
import {VIRTUALIZE_MIN_ROWS,VIRTUAL_ROW_HEIGHT,flattenHierarchy,navigateFlat,rowIds,scrollTopToReveal,windowRange} from '../core/hierarchy-virtual.js';
const key='warlike.hierarchy.folds.v1';let folds={};try{folds=JSON.parse(localStorage.getItem(key)||'{}')}catch{}
const el=(tag,cls,text)=>{const node=document.createElement(tag);node.className=cls;if(text)node.textContent=text;return node};
// Object ids of the rows shown, top to bottom (folded children and filtered rows are not in the range).
// ED.UI.01: when the tree is virtualized, rows outside the window have no DOM; ids come from the flat model.
let virtualIds=null,virtualPaint=null,pendingFocus=null,scrollFrame=0;
const visibleHierarchyIds=root=>virtualIds||[...root.querySelectorAll('.unity-hierarchy-row[data-object-id]')].map(row=>Number(row.dataset.objectId));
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

 const focused=document.activeElement?.closest('.unity-hierarchy-row')?.dataset.objectId;
 root.setAttribute('role','tree');root.setAttribute('aria-label','Objets de la scène');root.setAttribute('aria-multiselectable','true');
 const scroll=root.scrollTop,query=(document.querySelector('#hierarchySearch')?.value||'').trim().toLocaleLowerCase('fr');root.replaceChildren();
 const toolbar=el('div','unity-hierarchy-quicktools');
 const command=(text,title,callback)=>{const b=el('button','',text);b.type='button';b.title=title;b.setAttribute('aria-label',title);b.onclick=callback;return b};
 toolbar.append(
  command('▾','Déplier tous les GameObjects',()=>foldsAll(true)),
  command('▸','Replier tous les GameObjects',()=>foldsAll(false))
 );
 const summary=el('span','unity-hierarchy-total',state.entities.length+(state.entities.length>1?' objets':' objet'));toolbar.append(summary);
 // While the game runs, the scene shown is the one the game is in: it may have left the scene being edited.
 const current=gameProject.scenes.find(scene=>scene.id===(state.playing?gameSession.currentSceneId:gameProject.activeSceneId));
 const scene=el('div','unity-scene-root'),title=el('strong','',current?.name||(workspace.mode==='3d'?'Scène 3D':'Scène 2D'));
 scene.append(el('span','unity-scene-icon','◇'),title,toolbar);root.append(scene);
 const byId=new Map(state.entities.map(o=>[o.id,o]));
 // Unity greys out the whole branch below an inactive GameObject.
 const inactiveByParent=inheritedInactiveIds(state.entities);
 const children=new Map(),top=[];
 for(const object of state.entities){
  if(object.parentId!==null&&object.parentId!==undefined&&object.parentId!==object.id&&byId.has(object.parentId)){
   if(!children.has(object.parentId))children.set(object.parentId,[]);
   children.get(object.parentId).push(object);
  }else top.push(object);
 }
 const matching=new Set();
 function mark(object,seen=new Set()){
  if(seen.has(object.id))return false;
  seen.add(object.id);
  // The filter also matches tags, so typing a group name lists its members.
  let ok=!query||(object.name+' '+(object.hierarchyGroup||'')+' '+(Array.isArray(object.tags)?object.tags.join(' '):'')).toLocaleLowerCase('fr').includes(query);
  for(const child of children.get(object.id)||[])ok=mark(child,seen)||ok;
  seen.delete(object.id);// the guard is the current path only (was a Set copy per child: O(n·depth))
  if(ok)matching.add(object.id);
  return ok;
 }
 top.forEach(object=>mark(object));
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
 const buildRow=(object,depth)=>{
  const row=el('div','unity-hierarchy-row');row.dataset.objectId=String(object.id);
  row.style.paddingLeft=Math.min(depth,20)*14+'px';row.setAttribute('role','treeitem');row.setAttribute('aria-level',String(depth+1));
  row.setAttribute('aria-selected',String(state.selected.includes(object.id)));
  row.classList.toggle('selected',state.selected.includes(object.id));row.classList.toggle('editor-hidden',object.editorHidden===true);row.classList.toggle('is-inactive',object.enabled===false||inactiveByParent.has(object.id));
  row.classList.toggle('hierarchy-static',object.isStatic===true||object.static===true);
  const eye=el('button','hierarchy-eye');eye.innerHTML='<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M1 8q7-9 14 0-7 9-14 0z"/><circle cx="8" cy="8" r="2"/></svg>';
  eye.type='button';eye.title=(object.editorHidden?'Afficher':'Masquer')+' dans la vue de travail';
  eye.setAttribute('aria-label',eye.title+' : '+object.name);eye.setAttribute('aria-pressed',String(object.editorHidden===true));eye.disabled=state.playing;
  eye.onclick=()=>{object.editorHidden=!object.editorHidden;record('Visibilité de travail : '+object.name);notify()};
  const button=el('button','hierarchy-object-label');
  button.type='button';button.title=object.name;button.append(objectIcon(object),el('span','hierarchy-object-name',object.name));
  // Unity: click selects one, Ctrl / Cmd adds or removes one, Shift selects the range from the last click
  // (in the order shown), Ctrl / Cmd + Shift adds that range.
  button.onclick=event=>{state.selected=hierarchyClickSelection(state.selected,object.id,visibleHierarchyIds(root),{toggle:event.ctrlKey||event.metaKey,range:event.shiftKey});notify()};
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
  const expanded=folds['object:'+object.id]!==false;
  if(children.get(object.id)?.length){
   const fold=el('button','hierarchy-tree-toggle',expanded?'▾':'▸');
   fold.type='button';fold.title=expanded?'Replier les enfants':'Déplier les enfants';fold.setAttribute('aria-expanded',String(expanded));
   fold.onclick=()=>{folds['object:'+object.id]=!expanded;try{localStorage.setItem(key,JSON.stringify(folds))}catch{}renderSceneHierarchy()};
   row.replaceChild(fold,branch);row.setAttribute('aria-expanded',String(expanded||!!query));
  }
  return {row,showChildren:Boolean(children.get(object.id)?.length)&&(expanded||!!query)};
 };
 const createRow=(object,depth,path)=>{
  if(path.has(object.id)||!matching.has(object.id))return null;
  const {row,showChildren}=buildRow(object,depth),wrapper=document.createDocumentFragment();wrapper.append(row);
  if(showChildren){path.add(object.id);for(const child of children.get(object.id)||[]){const node=createRow(child,depth+1,path);if(node)wrapper.append(node)}path.delete(object.id)}
  return wrapper;
 };
 const groups=new Map();
 for(const object of top){if(!matching.has(object.id))continue;const name=object.hierarchyGroup||'';if(!groups.has(name))groups.set(name,[]);groups.get(name).push(object)}
 const order=['Joueur','Environnement','Bâtiments','Végétation','Campement','Armurerie','Véhicules','Ennemis','Audio et lumière'];
 const sorted=[...groups].sort(([a],[b])=>{const rank=n=>order.includes(n)?order.indexOf(n):99;return rank(a)-rank(b)||a.localeCompare(b)});
 const flat=flattenHierarchy({groups:sorted,children,matching,folded:id=>folds['object:'+id]===false,groupOpen:name=>!!query||(folds[name]??name!=='Végétation'),query:!!query});
 // ED.UI.01: a large tree keeps only the rows around the visible window in the DOM.
 const virtual=flat.length>=VIRTUALIZE_MIN_ROWS;
 root.classList.toggle('hierarchy-virtualized',virtual);virtualIds=virtual?rowIds(flat):null;virtualPaint=null;
 const reveal=id=>{
  const index=flat.findIndex(entry=>entry.kind==='row'&&entry.id===id);if(index<0||!virtualPaint)return;
  const host=root.querySelector('.unity-hierarchy-virtual');if(!host)return;
  const offset=host.getBoundingClientRect().top-root.getBoundingClientRect().top+root.scrollTop;
  root.scrollTop=scrollTopToReveal(index,{scrollTop:root.scrollTop,viewport:root.clientHeight,offset,stickyHeight:toolbar.offsetHeight});virtualPaint();
 };
 const renderVirtual=()=>{
  const host=el('div','unity-hierarchy-virtual'),nodes=new Map();
  host.style.height=flat.length*VIRTUAL_ROW_HEIGHT+'px';root.append(host);
  const make=(entry,index)=>{
   let node;
   if(entry.kind==='row')node=buildRow(byId.get(entry.id),entry.depth).row;
   else{
    node=el('div','unity-hierarchy-group-title virtual-group');node.setAttribute('role','button');node.tabIndex=0;node.setAttribute('aria-expanded',String(entry.open));
    node.append(el('span','unity-folder-icon',entry.open?'▾':'▸'),el('span','',entry.name),el('small','',String(entry.count)));
    const toggle=()=>{if(query)return;folds[entry.name]=!entry.open;try{localStorage.setItem(key,JSON.stringify(folds))}catch{}renderSceneHierarchy()};
    node.onclick=toggle;node.onkeydown=event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();toggle()}};
   }
   node.dataset.flatIndex=String(index);
   Object.assign(node.style,{position:'absolute',left:'0',right:'0',top:index*VIRTUAL_ROW_HEIGHT+'px',height:VIRTUAL_ROW_HEIGHT+'px',minHeight:VIRTUAL_ROW_HEIGHT+'px'});
   return node;
  };
  virtualPaint=()=>{
   const top=host.getBoundingClientRect().top-root.getBoundingClientRect().top+root.scrollTop;
   const range=windowRange({scrollTop:root.scrollTop,viewport:root.clientHeight||600,total:flat.length,offset:top});
   for(const [index,node] of nodes)if(index<range.start||index>=range.end){node.remove();nodes.delete(index)}
   for(let index=range.start;index<range.end;index++){
    if(nodes.has(index))continue;
    const node=make(flat[index],index);let next=null;
    for(const [other,candidate] of nodes)if(other>index&&(!next||other<next.index))next={index:other,node:candidate};
    host.insertBefore(node,next?next.node:null);nodes.set(index,node);
   }
  };
  if(!root.dataset.hierarchyScroll){root.dataset.hierarchyScroll='1';root.addEventListener('scroll',()=>{if(!virtualPaint||scrollFrame)return;scrollFrame=requestAnimationFrame(()=>{scrollFrame=0;virtualPaint?.()})},{passive:true})}
 };
 if(virtual)renderVirtual();
 else for(const [name,objects] of sorted){
  let parent=root;
  if(name){const group=el('details','unity-hierarchy-group');group.open=!!query||(folds[name]??name!=='Végétation');
   const heading=el('summary','unity-hierarchy-group-title');heading.append(el('span','unity-folder-icon','▱'),el('span','',name),el('small','',String(objects.length)));group.append(heading);
   group.addEventListener('toggle',()=>{if(query)return;folds[name]=group.open;try{localStorage.setItem(key,JSON.stringify(folds))}catch{}});
   root.append(group);parent=group;
  }
  for(const object of objects){const node=createRow(object,0,new Set());if(node)parent.append(node)}
 }
 if(!groups.size){
  const empty=el('div','unity-hierarchy-empty');empty.append(el('p','',query?'Aucun objet correspondant.':'La scène est vide.'));
  // Empty scene: offer the first action instead of a dead end. Reuses the
  // existing create command, so the result is identical to the « + » button.
  const create=document.getElementById('quickCreateObject');
  if(!query&&create&&!state.playing){const add=el('button','unity-hierarchy-empty-action','＋ Créer un GameObject');add.type='button';add.onclick=()=>create.click();empty.append(add)}
  if(query){const clear=el('button','unity-hierarchy-empty-action','Effacer le filtre');clear.type='button';clear.onclick=()=>{const search=document.querySelector('#hierarchySearch');if(search){search.value='';search.dispatchEvent(new Event('input',{bubbles:true}));search.focus()}};empty.append(clear)}
  root.append(empty);
 }
 summary.textContent=state.entities.length+(state.entities.length>1?' objets':' objet')+(query?' · filtre actif':'');
 root.onkeydown=event=>{
  if(!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
  const row=event.target.closest('.unity-hierarchy-row');if(!row)return;
  if(virtual){
   // Offscreen rows have no DOM: navigate the flat model, scroll to the target, then select it as a click would.
   event.preventDefault();
   const action=navigateFlat(flat,Number(row.dataset.objectId),event.key,{parentOf:id=>byId.get(id)?.parentId});
   if(action?.toggle!==undefined)row.querySelector('.hierarchy-tree-toggle')?.click();
   else if(action?.select!==undefined){state.selected=hierarchyClickSelection(state.selected,action.select,virtualIds,{});pendingFocus=action.select;reveal(action.select);notify()}
   return;
  }
  const rows=[...root.querySelectorAll('.unity-hierarchy-row')].filter(node=>node.getClientRects().length),index=rows.indexOf(row);
  let target=null;
  if(event.key==='ArrowDown')target=rows[Math.min(index+1,rows.length-1)];
  if(event.key==='ArrowUp')target=rows[Math.max(0,index-1)];
  if(event.key==='Home')target=rows[0];if(event.key==='End')target=rows.at(-1);
  if(event.key==='ArrowRight'){if(row.getAttribute('aria-expanded')==='false')row.querySelector('.hierarchy-tree-toggle')?.click();else if(Number(rows[index+1]?.getAttribute('aria-level'))>Number(row.getAttribute('aria-level')))target=rows[index+1]}
  if(event.key==='ArrowLeft'){if(row.getAttribute('aria-expanded')==='true')row.querySelector('.hierarchy-tree-toggle')?.click();else{const parentId=byId.get(Number(row.dataset.objectId))?.parentId;target=rows.find(node=>Number(node.dataset.objectId)===parentId)}}
  event.preventDefault();if(target){const label=target.querySelector('.hierarchy-object-label');label?.click();root.querySelector('[data-object-id="'+target.dataset.objectId+'"] .hierarchy-object-label')?.focus()}
 };
 root.scrollTop=scroll;virtualPaint?.();
 const focusId=pendingFocus??focused;pendingFocus=null;
 if(focusId!==undefined&&focusId!==null)root.querySelector('[data-object-id="'+focusId+'"] .hierarchy-object-label')?.focus({preventScroll:true});
}
