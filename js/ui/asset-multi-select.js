// Project window: select several files and folders together, as in Unity and the desktop's file explorers.
//   click           one item            Ctrl / Cmd + click   add or remove one
//   Shift + click   the range           Ctrl / Cmd + A       everything in the open folder, other pages included
//   Escape          nothing
// The selection can then be dragged into a folder, filed from the bar above the grid, or deleted at once. The keys are
// 'a:' + packId::assetId for an asset and 'f:' + id for one of my folders; nothing here is stored in the project.
import {state} from '../core/state.js';
export const folderItemsType='application/x-warlike-folder-items';
export const assetItem=key=>'a:'+key,folderItem=id=>'f:'+id;
/** @param {Iterable<string>} keys */
export function splitItems(keys){const assets=[],folders=[];for(const k of keys)(k.startsWith('f:')?folders:assets).push(k.slice(2));return {assets,folders}}
/** Pure: the selection after a click. `order` lists the items as shown; the anchor is where a range starts. */
export function clickSelection(selected,key,order,{toggle=false,range=false,anchor=null}={}){
 if(range&&anchor&&order.includes(anchor)&&order.includes(key)){
  const a=order.indexOf(anchor),b=order.indexOf(key),span=order.slice(Math.min(a,b),Math.max(a,b)+1);
  return {selected:new Set(toggle?[...selected,...span]:span),anchor};
 }
 if(toggle){const next=new Set(selected);next.has(key)?next.delete(key):next.add(key);return {selected:next,anchor:key}}
 return {selected:new Set([key]),anchor:key};
}
let active=null;
/** For the context menu of the Project window. */
export const assetSelection=()=>active;

export function createAssetMultiSelect({folders,grid,bar,destinations,file,remove,say}){
 let selected=new Set(),anchor=null,all=[],place=null;
 const nodes=()=>[...folders.querySelectorAll('[data-item-key]'),...grid.querySelectorAll('[data-item-key]')];
 // The range follows the list the click is in: the tree of folders, or the grid.
 const orderOf=node=>[...(folders.contains(node)?folders:grid).querySelectorAll('[data-item-key]')].map(n=>n.dataset.itemKey);
 function paint(){
  for(const node of nodes()){const on=selected.has(node.dataset.itemKey);
   if(grid.contains(node))node.setAttribute('aria-pressed',String(on));else node.classList.toggle('is-selected',on)}
  const {assets,folders:mine}=splitItems(selected),count=selected.size;
  bar.hidden=count<2&&!mine.length;if(bar.hidden){bar.replaceChildren();return}
  const text=document.createElement('strong');text.textContent=count+' sélectionné'+(count>1?'s':'')+(mine.length&&assets.length?' ('+mine.length+' dossier'+(mine.length>1?'s':'')+')':'');
  const where=document.createElement('select');where.id='assetSelectionTarget';where.setAttribute('aria-label','Ranger la sélection dans un dossier');
  for(const [value,label] of [['','Ranger dans…'],...destinations(mine)]){const o=document.createElement('option');o.value=value;o.textContent=label;where.append(o)}
  where.onchange=()=>{if(where.value)file(splitItems(selected),where.value)};
  const button=(id,label,title,run)=>{const b=document.createElement('button');b.type='button';b.id=id;b.textContent=label;b.title=title;b.onclick=run;return b};
  const erase=button('assetSelectionDelete','Supprimer','Supprimer la sélection (Suppr)',()=>remove(splitItems(selected))),none=button('assetSelectionClear','✕','Tout désélectionner (Échap)',clear);
  where.disabled=erase.disabled=state.playing;bar.replaceChildren(text,where,erase,none);
 }
 function clear(){selected=new Set();anchor=null;paint()}
 function press(event,node){
  const key=node.dataset.itemKey,r=clickSelection(selected,key,orderOf(node),{toggle:event.ctrlKey||event.metaKey,range:event.shiftKey,anchor});
  selected=r.selected;anchor=r.anchor;paint();
 }
 const api={
  get size(){return selected.size},has:key=>selected.has(key),clear,items:()=>splitItems(selected),remove:()=>remove(splitItems(selected)),
  /** Returns true when the click only changed the selection: the caller then neither inspects nor opens the item. */
  click(event,node){const several=event.ctrlKey||event.metaKey||event.shiftKey;if(several)event.preventDefault();press(event,node);return several},
  /** A row of the tree: a plain click still opens the folder; Ctrl and Shift select it. */
  bindRow(node,key,open){node.dataset.itemKey=key;node.onclick=event=>{if(event.ctrlKey||event.metaKey||event.shiftKey){event.preventDefault();press(event,node)}else{selected=new Set();anchor=key;open()}};api.bindDrag(node,key)},
  bindDrag(node,key){
   if(!state.playing&&!node.draggable)node.draggable=true;
   // Dragging a selected item takes the whole selection; another item is dragged alone.
   node.addEventListener('dragstart',event=>{if(state.playing)return;if(event.dataTransfer){event.dataTransfer.effectAllowed='copyMove';event.dataTransfer.setData(folderItemsType,JSON.stringify(selected.has(key)?[...selected]:[key]))}});
  },
  accepts:event=>!state.playing&&Array.from(event.dataTransfer?.types||[]).includes(folderItemsType),
  dropped(event){try{const keys=JSON.parse(event.dataTransfer.getData(folderItemsType));return Array.isArray(keys)?splitItems(keys.filter(k=>typeof k==='string'&&/^[af]:./.test(k))):null}catch{return null}},
  /** After each render: `items` are all the items of the open folder, every page included. */
  refresh(items,where){all=items;// Another folder is opened: nothing stays selected out of sight. A folder also lists the files of its sub-folders.
   if(place!==where){place=where;anchor=null;selected=new Set()}
   selected=new Set([...selected].filter(k=>k.startsWith('f:')?destinations([]).some(([id])=>id===k.slice(2)):true));paint()},
 };
 const keys=event=>{
  if(event.target.closest?.('input,select,textarea')||state.playing)return;
  if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='a'){event.preventDefault();event.stopPropagation();selected=new Set(all);paint();say(all.length+' élément'+(all.length>1?'s':'')+' sélectionné'+(all.length>1?'s':'')+'.')}
  else if(event.key==='Escape'&&selected.size){event.stopPropagation();clear()}
  else if((event.key==='Delete'||event.key==='Backspace')&&(selected.size>1||splitItems(selected).folders.length)){event.preventDefault();event.stopPropagation();remove(splitItems(selected))}
 };
 // Capture: before the card's own Suppr (one item) and the scene's shortcuts.
 grid.addEventListener('keydown',keys,true);folders.addEventListener('keydown',keys,true);
 grid.addEventListener('click',event=>{if(event.target===grid)clear()});
 active=api;return api;
}
