import {state,notify} from '../core/state.js';
import {workspace} from '../core/workspaces.js';
import {createSceneItem} from '../core/editor-create-catalog.js';
import {deleteSelected,duplicateSelected} from '../core/scene.js';
import {get3dAsset} from '../assets/catalog-3d.js';
import {getAsset} from '../assets/catalog.js';
import {view3d,sceneCamera3d,groundHit3d} from '../core/viewport-3d.js';
import {copySelectedObjects,pasteObjectsFromClipboard} from './clipboard-controls.js';
import {isTypingTarget} from '../core/editor-clipboard.js';
import {zoomAt} from '../core/camera.js';
import {openComponentBrowser} from './component-browser.js';
import {frameCanvasView,canvasViewOpen,writeInCanvasView,stackUi} from './ui-canvas-view.js';
import {record} from '../core/history.js';
import {spriteBounds2d} from '../core/sprite-pivot-2d.js';
export function frameEditorSelection(){
 if(state.playing||frameCanvasView())return;
 if(workspace.mode==='3d'){document.getElementById('view3dFocus')?.click();return}
 // As in 3D: the selection, or the whole scene when nothing is selected.
 const chosen=state.entities.filter(o=>state.selected.includes(o.id)),objects=(chosen.length?chosen:state.entities.filter(o=>o.enabled!==false)).map(spriteBounds2d);if(!objects.length)return;
 const minX=Math.min(...objects.map(o=>o.x)),minY=Math.min(...objects.map(o=>o.y)),maxX=Math.max(...objects.map(o=>o.x+o.w)),maxY=Math.max(...objects.map(o=>o.y+o.h)),host=document.getElementById('viewport');
 // What does not fit in the view is zoomed out to four fifths of it; the zoom stays otherwise.
 const fit=Math.min(host.clientWidth*.8/Math.max(1,maxX-minX),host.clientHeight*.8/Math.max(1,maxY-minY));
 if(fit<state.camera.zoom)zoomAt(fit/state.camera.zoom,{x:0,y:0});
 state.camera.x=host.clientWidth/2-(minX+maxX)/2*state.camera.zoom;state.camera.y=host.clientHeight/2-(minY+maxY)/2*state.camera.zoom;
}
export function initDesktopInteractions(){
 if(globalThis.__WARLIKE_BUILD__||document.body.dataset.desktopInteractions)return;document.body.dataset.desktopInteractions='true';document.body.classList.add('warlike-desktop');
 document.addEventListener('warlike:frame-selection',()=>frameEditorSelection());
 for(const id of ['canvas','canvas3d']){const c=document.getElementById(id);c.tabIndex=0;c.setAttribute('aria-keyshortcuts','F Q W E R T');c.addEventListener('pointerdown',()=>c.focus({preventScroll:true}))}
 const menu=document.createElement('div');menu.id='warlikeDesktopMenu';menu.className='desktop-context-menu';menu.hidden=true;menu.setAttribute('role','menu');document.body.append(menu);
 let anchor=null,right=null,lastRight=null,pan=null;
 const close=()=>{menu.hidden=true;menu.replaceChildren();document.body.classList.remove('desktop-menu-open')};
 const action=(label,run,disabled=false,key='')=>({label,run,disabled,key});
 // These panels own their context menus (including Blueprint's wire/drop menu).
 // Never open a second menu over them, including the deferred right-button release.
 const specialized=target=>!document.body.classList.contains('hub-open')&&!!target.closest?.('#blueprintDialog,#projectPanel,#objects,.inspector-component>summary');

 function open(event){
  const target=event.target;if(specialized(target)){close();return}anchor=target;let items=[];const inHub=document.body.classList.contains('hub-open');
  if(inHub){const row=target.closest('.hub-project-card');if(row){items=[...row.querySelectorAll('.hub-project-commands button,.hub-project-favorite')].map(b=>action(b.classList.contains('hub-project-favorite')?'Épingler / détacher':b.textContent,()=>b.click(),b.disabled))}else items=[action('Nouveau projet',()=>document.getElementById('hubNewProject').click()),action('Apparence',()=>document.querySelector('[data-hub-tab="appearance"]').click())]}
  else if(target.closest('.free-asset-card')){const card=target.closest('.free-asset-card'),preview=card.querySelector('.free-asset-preview'),asset=get3dAsset(preview?.dataset.assetId)||getAsset(preview?.dataset.assetId);items=[action(preview?.title||'Ouvrir la ressource',()=>preview?.click(),state.playing||preview?.disabled)];if(asset?.author)items.push(action('Auteur, licence et pack',()=>{document.dispatchEvent(new Event('warlike:open-sources'));const search=document.querySelector('#hubAboutSources input[type=search]');search.value=asset.packName||asset.author;search.dispatchEvent(new Event('input'))}));}
  else if(target.closest('.inspector-component>summary')){const card=target.closest('.inspector-component');items=[...card.querySelectorAll('.unity-component-menu button')].map(b=>action(b.textContent,()=>b.click(),b.disabled));}
  else if(target.closest('#objects,#viewport,#properties,#projectContent')){
   const row=target.closest('[data-object-id]');if(row&&!state.selected.includes(Number(row.dataset.objectId))){state.selected=[Number(row.dataset.objectId)];notify()}
   if(!row&&workspace.mode==='3d'&&!canvasViewOpen()&&target.closest('#viewport')){const picked=view3d.pickAt?.(event.clientX,event.clientY);if(picked&&!state.selected.includes(picked.id)){state.selected=[picked.id];notify()}}
   const has=state.selected.length>0,canvas=document.getElementById(workspace.mode==='3d'?'canvas3d':'canvas'),r=canvas.getBoundingClientRect(),zoom=Number.parseFloat(getComputedStyle(document.body).zoom)||1;
   let point=null;if(target.closest('#viewport')){if(workspace.mode==='3d'){const hit=groundHit3d(event.clientX-r.left,event.clientY-r.top,sceneCamera3d(view3d.target,view3d.yaw,view3d.pitch,view3d.radius),r.width,r.height);if(hit)point={x:hit[0]*64,y:hit[2]*64}}else point={x:((event.clientX-r.left)/zoom-state.camera.x)/state.camera.zoom,y:((event.clientY-r.top)/zoom-state.camera.y)/state.camera.zoom}}
   items=[action('Créer un GameObject',()=>createSceneItem('empty',{point})),null,action('Cadrer la sélection',frameEditorSelection,!has,'F'),action('Copier',copySelectedObjects,!has,'Ctrl+C'),action('Coller',pasteObjectsFromClipboard,false,'Ctrl+V'),action('Dupliquer',duplicateSelected,!has,'Ctrl+D'),null,action('Ajouter un composant…',openComponentBrowser,!has),action('Ouvrir Blueprint',()=>document.getElementById('openBlueprint').click(),!has),action('Supprimer',deleteSelected,!has,'Suppr')];
   // On the interface: what one does with an element of the interface.
   if(canvasViewOpen()&&target.closest('#viewport')){const o=state.entities.find(e=>e.id===state.selected.at(-1)),element=!!o?.uiRect&&!o.uiCanvas,stack=front=>{if(stackUi(state.entities,o,front)){record((front?'Mettre devant ':'Mettre derrière ')+o.name);notify()}};
    items=[...[['Bouton','ui-button'],['Texte','ui-text'],['WarTextMesh','ui-text-pro'],['Image','ui-image'],['Panneau','ui-panel']].map(([label,kind])=>action('Ajouter · '+label,()=>createSceneItem(kind))),null,action('Écrire le texte',()=>writeInCanvasView(o.id),!element||!['text','button'].includes(o.uiElement?.kind),'double-clic'),action('Mettre devant',()=>stack(true),!element),action('Mettre derrière',()=>stack(false),!element),null,action('Cadrer',frameEditorSelection,false,'F'),action('Copier',copySelectedObjects,!has,'Ctrl+C'),action('Coller',pasteObjectsFromClipboard,false,'Ctrl+V'),action('Dupliquer',duplicateSelected,!has,'Ctrl+D'),action('Supprimer',deleteSelected,!has,'Suppr')]}
  }
  if(!items.length){close();return}close();for(const item of items){if(!item){menu.append(document.createElement('hr'));continue}const b=document.createElement('button');b.type='button';b.setAttribute('role','menuitem');b.disabled=item.disabled;b.append(document.createTextNode(item.label));if(item.key){const k=document.createElement('kbd');k.textContent=item.key;b.append(k)}b.onclick=()=>{close();item.run()};menu.append(b)}
  const scale=Number.parseFloat(getComputedStyle(document.body).zoom)||1;menu.style.zoom=String(1/scale);menu.hidden=false;menu.style.left=event.clientX+'px';menu.style.top=event.clientY+'px';const bounds=menu.getBoundingClientRect();menu.style.left=Math.max(4,Math.min(event.clientX,innerWidth-bounds.width-5))+'px';menu.style.top=Math.max(4,Math.min(event.clientY,innerHeight-bounds.height-5))+'px';document.body.classList.add('desktop-menu-open');menu.querySelector('button:not(:disabled)')?.focus({preventScroll:true});
 }
 document.addEventListener('contextmenu',event=>{
  // Scene canvas handlers suppress the native browser menu, not the editor menu.\n  if(event.defaultPrevented&&!event.target.closest('#canvas,#canvas3d')||specialized(event.target)||isTypingTarget(event.target)||event.target.closest('a[href]'))return;event.preventDefault();if(state.playing)return;
  if(right){right.event={target:event.target,clientX:event.clientX,clientY:event.clientY};return}
  if(lastRight?.moved&&performance.now()-lastRight.time<500)return;open(event);
 });
 document.addEventListener('pointerdown',event=>{
  if(!menu.contains(event.target))close();
  if(event.button===2)right={x:event.clientX,y:event.clientY,moved:false,event:null};
  if(event.button===1){event.preventDefault();const board=event.target.closest('.bp-canvas');if(board){pan={board,x:event.clientX,y:event.clientY,left:board.scrollLeft,top:board.scrollTop};board.setPointerCapture(event.pointerId)}}
 },true);
 document.addEventListener('pointermove',event=>{if(right&&Math.hypot(event.clientX-right.x,event.clientY-right.y)>4)right.moved=true;if(pan){pan.board.scrollLeft=pan.left-(event.clientX-pan.x);pan.board.scrollTop=pan.top-(event.clientY-pan.y)}},true);
 document.addEventListener('pointerup',()=>{pan=null;if(!right)return;const finished=right;right=null;lastRight={moved:finished.moved,time:performance.now()};if(finished.event&&!finished.moved&&!state.playing)open(finished.event)},true);
 document.addEventListener('warlike:scene-navigation',()=>{if(right)right.moved=true});document.addEventListener('pointercancel',()=>{right=null;pan=null;close()});window.addEventListener('blur',()=>{close();right=null;pan=null});window.addEventListener('resize',close);document.addEventListener('wheel',()=>{if(!menu.hidden)close()},{capture:true,passive:true});
 document.addEventListener('keydown',event=>{
  if(!menu.hidden){const buttons=[...menu.querySelectorAll('button:not(:disabled)')];if(event.key==='Escape'){event.preventDefault();event.stopPropagation();close();anchor?.focus?.({preventScroll:true});return}if(['ArrowDown','ArrowUp','Home','End'].includes(event.key)){event.preventDefault();event.stopPropagation();const index=buttons.indexOf(document.activeElement),next=event.key==='Home'?0:event.key==='End'?buttons.length-1:(index+(event.key==='ArrowDown'?1:-1)+buttons.length)%buttons.length;buttons[next]?.focus();return}}
  if(document.body.classList.contains('hub-open')||document.querySelector('#blueprintDialog:not([hidden])'))return;
  const key=event.key.toLowerCase();if((event.ctrlKey||event.metaKey)&&key==='s'){event.preventDefault();if(state.playing)return;if(document.activeElement?.id==='csharpScriptSource')document.getElementById('csharpScriptSave')?.click();else document.activeElement?.blur();document.getElementById(event.shiftKey?'save':'hubSave')?.click();return}
  if(isTypingTarget(event.target)||isTypingTarget(document.activeElement))return;
  if((event.ctrlKey||event.metaKey)&&!event.shiftKey&&!event.altKey&&key==='p'){event.preventDefault();document.getElementById('play').click();return}
  if(key==='f'&&!event.ctrlKey&&!event.metaKey&&!event.altKey&&!state.playing&&!view3d.drag){event.preventDefault();frameEditorSelection()}
 });
 document.addEventListener('wheel',event=>{if(event.ctrlKey){event.preventDefault();event.stopPropagation();if(document.body.classList.contains('hub-open'))return;const scale=document.getElementById('editorScale');scale.value=String(Math.max(75,Math.min(140,Number(scale.value)+(event.deltaY<0?5:-5))));scale.dispatchEvent(new Event('input'))}},{capture:true,passive:false});
 const windowMenu=[...document.querySelectorAll('#studioMenus>details')].find(d=>d.querySelector('summary')?.textContent.trim()==='Window')?.querySelector('.studio-dropdown');
 if(windowMenu){const full=document.createElement('button');full.type='button';full.textContent='Plein écran';full.onclick=()=>{full.closest('details').open=false;if(document.fullscreenElement)document.exitFullscreen?.();else document.documentElement.requestFullscreen?.().catch(()=>{})};windowMenu.append(full)}
 document.addEventListener('dblclick',event=>{if(event.target.closest('.hierarchy-object-label'))frameEditorSelection()});
}
