import {makeWindowResizable,bindPanelSplitter,dockedPanelWidths} from './resizable-window.js';
// WarLike Studio dockable and resizable editor windows.
const storageKey='warlike.workspace.layout.v1';
// UI-only upgrade, independent of saved projects and their entities.
// Preserve a copy of the previous layout once, then switch existing users to
// the Scene-first layout. Saved custom layouts remain recoverable.
const uiUpgradeKey='warlike.workspace.ui-schema.v2';
const previousLayoutKey='warlike.workspace.layout.before-scene-first.v2';
export function upgradeLegacyEditorLayout(storage=globalThis.localStorage){
 try {
  if(storage.getItem(uiUpgradeKey)==='done')return false;
  const oldLayout=storage.getItem(storageKey);
  const oldProjectHeight=storage.getItem('warlike.projectHeight');
  const previous={layout:oldLayout,projectHeight:oldProjectHeight};
  if(oldLayout!==null||oldProjectHeight!==null){
   storage.setItem(previousLayoutKey,JSON.stringify(previous));
  }
  // UI keys ONLY. Never touch warlike.hub.projects.v1 or warlike.hub.project.*.
  storage.removeItem(storageKey);
  storage.removeItem('warlike.projectHeight');
  storage.setItem(uiUpgradeKey,'done');
  return true;
 }catch{return false}
}
upgradeLegacyEditorLayout();
const clamp=(v,min,max)=>Math.min(max,Math.max(min,v));
const panelMap={hierarchy:'hierarchyPanel',inspector:'inspectorPanel',project:'projectPanel'};
// UI.DOCK — Unity-like docking: three dock slots (left column, right column, under the Scene), each a stack of
// tabs. A panel dragged by its title onto a docked panel joins its stack; dropped on the left or right edge of the
// workspace, or the bottom of the Scene area, it docks in that slot; anywhere else it floats (as before).
// Saved in the same layout key: `slots` (kind → slot) and `slotTabs` (slot → active kind). A layout saved before
// has no slots: every panel keeps its usual place (WL-COMPAT-001).
// UI.DOCK.03 — the Scene is a window too (Unity): its header (tabs and toolbar) and its view move together; its
// usual place is the centre of the workspace (`center` slot).
const HOME=Object.freeze({hierarchy:'left',inspector:'right',project:'bottom',scene:'center'}),SLOTS=Object.freeze(['left','right','bottom','center']);
const PANEL_LABELS=Object.freeze({hierarchy:'Hiérarchie',inspector:'Inspecteur',project:'Projet',scene:'Scène'});
const ROW_SLOTS=new Set(['bottom','center']),BEFORE_SLOTS=new Set(['left','center']);
const DROP_EDGE=40;
// UI.DOCK.02 — views of the Project panel's tab bar (Console, Animation, …) can be torn out into panels of their own:
// drag the tab out of the bar. Torn out, they dock, stack and float like the other panels; dropped back on the bar
// (or « ↩ »), they return to it. Saved as `torn` (list of views); their kinds only exist while torn out.
const TOOL_VIEWS=Object.freeze({console:'Console',animation:'Animation',timeline:'Timeline',spriteframes:'SpriteFrames',tilemap:'TileMap',tileset:'TileSet'});
// UI.DOCK.04 — windows owned by other modules but placed by this docking only (no window manager of their own):
// the Game view. Open, they dock, split, stack and float like the panels; closed, they keep their place for next time.
// UI.DOCK.05 — the tool windows too (Unity: every editor window docks): the docking is the only window manager.
// Each is found by its element; it opens and closes as before (its module sets `hidden`, or `open` for a dialog), the
// docking places it: floating where it was the first time, then wherever it was dropped, saved with the layout.
const TOOL_WINDOWS=Object.freeze({
 blueprint:{label:'Blueprint',selector:'#blueprintDialog'},
 csharp:{label:'C# Runtime',selector:'#csharpRuntimePanel'},
 scriptstudio:{label:'Script Studio',selector:'#scriptStudioPanel'},
 skeletal:{label:'Squelette',selector:'#skeletalAnimationStudio'},
 animator:{label:'Animator',selector:'#animatorGraphStudio'},
 fx:{label:'FX',selector:'#fxStudio'},
 lighting:{label:'Lighting',selector:'#lightingWindow'},
 graphics:{label:'Qualité graphique',selector:'#graphicsQualityWindow'},
 mcp:{label:'MCP',selector:'#warlikeMcpBridge'},
 packages:{label:'Package Manager',selector:'#warlikeCommunityManager'}
});
const DOCK_WINDOWS=Object.freeze({game:'Jeu',...Object.fromEntries(Object.entries(TOOL_WINDOWS).map(([kind,w])=>[kind,w.label]))});
const knownKind=kind=>Object.hasOwn(panelMap,kind)||Object.hasOwn(TOOL_VIEWS,kind)||Object.hasOwn(HOME,kind)||Object.hasOwn(DOCK_WINDOWS,kind);
const panelLabel=kind=>PANEL_LABELS[kind]||TOOL_VIEWS[kind]||DOCK_WINDOWS[kind]||kind;
function normalizeSlots(value){const src=value&&typeof value==='object'&&!Array.isArray(value)?value:{},out={};for(const kind of [...Object.keys(TOOL_VIEWS),...Object.keys(DOCK_WINDOWS)])if(SLOTS.includes(src[kind]))out[kind]=src[kind];for(const kind of Object.keys(HOME))out[kind]=SLOTS.includes(src[kind])?src[kind]:HOME[kind];return out}
function plainObject(value){return value&&typeof value==='object'&&!Array.isArray(value)?value:{}}
function normalizeCells(value){const out={};for(const [kind,index] of Object.entries(plainObject(value)))if(knownKind(kind)&&Number.isInteger(index)&&index>=0&&index<16)out[kind]=index;return out}
function normalizeCellTabs(value){const out={};for(const [key,kind] of Object.entries(plainObject(value)))if(/^(left|right|bottom|center):\d{1,2}$/.test(key)&&knownKind(kind))out[key]=kind;return out}
function normalizeCellSizes(value){const out={};for(const [slot,sizes] of Object.entries(plainObject(value)))if(SLOTS.includes(slot)&&Array.isArray(sizes)&&sizes.length<=16&&sizes.every(n=>Number.isFinite(n)&&n>0))out[slot]=sizes.map(n=>Math.min(Math.max(n,.05),20));return out}
function normalizeSlotTabs(value){const src=value&&typeof value==='object'&&!Array.isArray(value)?value:{},out={};for(const slot of SLOTS)if(knownKind(src[slot]))out[slot]=src[slot];return out}
const defaults={leftWidth:205,rightWidth:325,float:{}};
let layout;
try{layout={...defaults,...JSON.parse(localStorage.getItem(storageKey)||'{}')}}catch{layout={...defaults,float:{}}}
layout.float=layout.float&&typeof layout.float==='object'&&!Array.isArray(layout.float)?layout.float:{};
layout.tabGroups=Array.isArray(layout.tabGroups)?layout.tabGroups.filter(g=>Array.isArray(g)&&g.every(knownKind)).map(g=>[...new Set(g)]).filter(g=>g.length>1):[];
layout.activeTabs=layout.activeTabs&&typeof layout.activeTabs==='object'&&!Array.isArray(layout.activeTabs)?layout.activeTabs:{};
layout.slots=normalizeSlots(layout.slots);layout.slotTabs=normalizeSlotTabs(layout.slotTabs);
// UI.DOCK.03 — Unity splits: a slot holds several areas (stacked in a side column, side by side under the Scene),
// each a stack of tabs. `cells`: kind → area index in its slot; `cellTabs`: 'slot:index' → active kind;
// `cellSizes`: slot → relative size of each area. Missing (older layouts): one area per slot, as before.
layout.cells=normalizeCells(layout.cells);layout.cellTabs=normalizeCellTabs(layout.cellTabs);layout.cellSizes=normalizeCellSizes(layout.cellSizes);
layout.torn=Array.isArray(layout.torn)?[...new Set(layout.torn.filter(kind=>Object.hasOwn(TOOL_VIEWS,kind)))]:[];

for(const kind of Object.keys(layout.float)){
 const f=layout.float[kind];
 if(!knownKind(kind)||!f||!['x','y','width','height'].every(key=>Number.isFinite(f[key])))delete layout.float[kind];
}
layout.tabGroups=normalizeDockGroups(layout.tabGroups,layout.float);
layout.activeTabs=normalizeDockTabs(layout.activeTabs,layout.float,layout.tabGroups);
if(!Number.isFinite(layout.leftWidth))layout.leftWidth=defaults.leftWidth;
if(!Number.isFinite(layout.rightWidth))layout.rightWidth=defaults.rightWidth;
// Preserve user-customized layouts. Upgrade only untouched legacy defaults once.
try{if(!localStorage.getItem('warlike.layout.v3.2.migrated')){if(!Object.keys(layout.float).length&&[220,245].includes(layout.leftWidth)&&[275,350].includes(layout.rightWidth)){layout.leftWidth=245;layout.rightWidth=350;}localStorage.setItem('warlike.layout.v3.2.migrated','1')}}catch{}
const $=id=>document.getElementById(id);
const uiScale=()=>Number.parseFloat(getComputedStyle(document.body).zoom)||1;
const viewportSize=()=>({width:innerWidth/uiScale(),height:innerHeight/uiScale()});
const save=()=>{try{localStorage.setItem(storageKey,JSON.stringify(layout))}catch{}};
const compactWorkspace=()=>document.body.classList.contains('compact-workspace');
/** The docked panels of a slot, in a stable order. */
function dockedIn(slot){return Object.keys(panelMap).filter(kind=>!layout.float[kind]&&(compactWorkspace()?HOME[kind]:layout.slots[kind])===slot)}
const slotEmpty=slot=>!dockedIn(slot).length;
const cellOf=kind=>compactWorkspace()?0:(layout.cells[kind]||0);
/** The areas of a slot, in order: each a list of docked kinds (a tab stack). */
function areasOf(slot){
 const byCell=new Map();
 for(const kind of dockedIn(slot)){const cell=cellOf(kind);if(!byCell.has(cell))byCell.set(cell,[]);byCell.get(cell).push(kind)}
 return [...byCell.keys()].sort((a,b)=>a-b).map(cell=>byCell.get(cell));
}
/** Renumbers the areas of every slot 0..n-1 (after a panel left), keeping their active tabs and sizes. */
/** Every window placed in a slot (open, or remembered while closed), not floating. */
function slotMembers(slot){return Object.keys(layout.slots).filter(kind=>layout.slots[kind]===slot&&!layout.float[kind]&&knownKind(kind)&&(Object.hasOwn(panelMap,kind)||!Object.hasOwn(TOOL_VIEWS,kind)))}
function compactAreas(){
 if(compactWorkspace())return;
 for(const slot of SLOTS){
  // Every window remembered in the slot keeps its area, open or not (a main panel made later in the start-up, a
  // tool window closed for now): areas and their sizes are numbered over all of them.
  const members=slotMembers(slot);
  const cells=[...new Set(members.map(kind=>layout.cells[kind]||0))].sort((a,b)=>a-b);
  const tabs={},sizes=[],old=layout.cellSizes[slot]||[];
  cells.forEach((cell,index)=>{
   for(const kind of members)if((layout.cells[kind]||0)===cell)layout.cells[kind]=index;
   const active=layout.cellTabs[slot+':'+cell]??(cell===0?layout.slotTabs[slot]:undefined);if(active)tabs[slot+':'+index]=active;
   sizes.push(old[cell]||1);
  });
  for(const key of Object.keys(layout.cellTabs))if(key.startsWith(slot+':'))delete layout.cellTabs[key];
  Object.assign(layout.cellTabs,tabs);
  if(cells.length>1)layout.cellSizes[slot]=sizes;else delete layout.cellSizes[slot];
  if(tabs[slot+':0'])layout.slotTabs[slot]=tabs[slot+':0'];
 }
}
function areaMembers(kind){const slot=compactWorkspace()?HOME[kind]:layout.slots[kind],cell=cellOf(kind);return dockedIn(slot).filter(member=>cellOf(member)===cell)}
function activeInArea(kind){const members=areaMembers(kind),slot=layout.slots[kind],cell=cellOf(kind),wanted=layout.cellTabs[slot+':'+cell]??(cell===0?layout.slotTabs[slot]:undefined);return members.includes(wanted)?wanted:members[0]}
function setActiveInArea(kind){const slot=layout.slots[kind],cell=cellOf(kind);layout.cellTabs[slot+':'+cell]=kind;if(cell===0)layout.slotTabs[slot]=kind}
function widths(prefer='right',values={}){return dockedPanelWidths({width:document.querySelector('.workspace')?.clientWidth||viewportSize().width,left:layout.leftWidth,right:layout.rightWidth,leftFloating:slotEmpty('left'),rightFloating:slotEmpty('right'),prefer,...values})}
function applyWidths(prefer){
 const {left,right}=widths(prefer);
 document.documentElement.style.setProperty('--left-pane-width',left+'px');
 document.documentElement.style.setProperty('--right-pane-width',right+'px');
 // These classes release a slot's track: historically named after the panel that lived there, they now mean
 // « nothing is docked in this slot » (the left column, the right column, under the Scene).
 document.body.classList.toggle('hierarchy-floating',slotEmpty('left'));
 document.body.classList.toggle('inspector-floating',slotEmpty('right'));
 document.body.classList.toggle('project-floating',slotEmpty('bottom'));
 // The Scene moved away: the centre column belongs to what is docked under it (inline: beats every theme rule).
 const centerStack=document.querySelector('.center-stack'),centerEmpty=Object.hasOwn(panelMap,'scene')&&slotEmpty('center');
 document.body.classList.toggle('scene-slot-empty',centerEmpty);
 if(centerStack){if(centerEmpty)centerStack.style.setProperty('grid-template-rows','0 0 0 minmax(0,1fr)','important');else centerStack.style.removeProperty('grid-template-rows')}
 $('projectSplitter')?.style.setProperty('visibility',centerEmpty?'hidden':'visible');
}
function groupFor(kind){return layout.tabGroups.find(group=>group.includes(kind))}
function ungroup(kind){
 const original=groupFor(kind);
 if(!original)return;
 layout.tabGroups=layout.tabGroups.filter(g=>g!==original);
 const left=original.filter(id=>id!==kind);
 if(left.length>1)layout.tabGroups.push(left);
 if(layout.activeTabs[original[0]]===kind)layout.activeTabs[original[0]]=left[0];
 for(const id of original)if(id!==kind)layout.activeTabs[id]=left[0];
 delete layout.activeTabs[kind];
}
function groupPanels(source,target){
 if(source===target||!panelMap[source]||!panelMap[target])return false;
 if(!layout.float[source])floatPanel(source);
 if(!layout.float[target])floatPanel(target);
 const members=[...new Set([...(groupFor(target)||[target]),...(groupFor(source)||[source])])];
 layout.tabGroups=layout.tabGroups.filter(group=>!group.includes(source)&&!group.includes(target));
 layout.tabGroups.push(members);
 const bounds={...layout.float[target]};for(const id of members){layout.float[id]={...bounds};layout.activeTabs[id]=source}
 applyLayout();save();return true;
}
function showGroupedTabs(){
 for(const [kind,id] of Object.entries(panelMap)){
  const panel=$(id);if(!panel)continue;
  const group=groupFor(kind),host=document.querySelector('[data-dock-handle="'+kind+'"]');
  if(!host)continue;
  host.querySelector('.warlike-dock-tabs')?.remove();host.classList.remove('dock-stacked');
  const floating=!!layout.float[kind],members=floating?(group||[]).filter(member=>Object.hasOwn(panelMap,member)):areaMembers(kind),stack=members.length>1?members:null;
  if(!stack){panel.style.removeProperty('display');continue}
  const selected=floating?(stack.includes(layout.activeTabs[kind])?layout.activeTabs[kind]:stack[0]):activeInArea(kind);
  if(kind!==selected){panel.style.display='none';continue}
  panel.style.removeProperty('display');
  // Unity: a stack's tabs take the place of the title, on one row.
  if(!document.getElementById('warlikeDockTabsStyle')){const st=document.createElement('style');st.id='warlikeDockTabsStyle';st.textContent='.dock-stacked>.warlike-dock-tabs+span:not([class]),.dock-stacked>.warlike-dock-tabs~:is(strong,h2,h3):first-of-type{display:none!important}.dock-panel .warlike-dock-tabs>button,body.reference-engine .dock-panel .warlike-dock-tabs>button{white-space:nowrap;flex:0 1 auto;min-width:2.5em;overflow:hidden;text-overflow:ellipsis;padding:2px 5px!important;margin:0!important;min-height:0!important;height:auto!important;font-size:11px!important;line-height:16px!important;border:1px solid var(--wl-theme-border,#3a414b)!important;border-bottom:none!important;border-radius:3px 3px 0 0!important;background:transparent!important;color:var(--wl-button-normal-fg,#b8c4be)!important;box-shadow:none!important}body.reference-engine .dock-panel .warlike-dock-tabs>button[aria-pressed=true],.dock-panel .warlike-dock-tabs>button[aria-pressed=true]{background:var(--wl-theme-panel,#2a3038)!important;color:var(--wl-button-selected-fg,#fff)!important;border-top:2px solid #4fa3ff!important}.dock-stacked>.dock-title-actions small{display:none}.dock-stacked::after{display:none!important}.dock-panel:not(.floating-panel) .dock-stacked .dock-size-button{display:none!important}';document.head.append(st)}
  const bar=document.createElement('span');bar.className='warlike-dock-tabs';
  bar.style.cssText='flex:1 1 auto;display:inline-flex;align-self:stretch;align-items:flex-end;gap:0;flex-wrap:nowrap;min-width:0;max-width:100%;overflow:hidden;margin:0 6px 0 0';
  bar.dataset.dockStack=floating?'floating':layout.slots[kind];
  for(const member of stack){
   const tab=document.createElement('button');tab.type='button';tab.dataset.dockTab=member;tab.textContent=panelLabel(member);tab.title='Glisser l’onglet pour déplacer '+panelLabel(member);
   // Unity: tear a tab out of its stack by dragging it.
   tab.addEventListener('pointerdown',e=>{if(e.button===0)panelDrags.get(member)?.(e)});
   tab.addEventListener('contextmenu',e=>{e.preventDefault();e.stopPropagation();openTabMenu(member,e.clientX,e.clientY)});
   tab.setAttribute('aria-pressed',String(member===selected));tab.title='Afficher '+member;
   // Inline !important: the editor themes style every pressed button with stronger selectors.
   const on=member===selected;
   for(const [property,value] of Object.entries({cursor:'pointer','border-top':on?'2px solid #4fa3ff':'1px solid var(--wl-theme-border,#3a414b)',background:on?'var(--wl-theme-panel-light,#3d4652)':'transparent',color:on?'#ffffff':'var(--wl-button-normal-fg,#9aa5b1)','font-weight':on?'600':'400','outline':'none'}))tab.style.setProperty(property,value,'important');
   tab.onclick=e=>{e.stopPropagation();if(floating){for(const id of stack)layout.activeTabs[id]=member}else setActiveInArea(member);applyLayout();save();if(floating)bringToFront($(panelMap[member]))};
   bar.append(tab);
  }
  host.classList.add('dock-stacked');host.prepend(bar);
 }
}
function floatPanel(kind){
 const element=$(panelMap[kind]);if(!element)return;const rect=element.getBoundingClientRect();
 const scale=uiScale(),viewport=viewportSize();
 layout.float[kind]={x:clamp(Math.round(rect.x/scale+18),0,Math.max(0,viewport.width-260)),y:clamp(Math.round(rect.y/scale+16),35,Math.max(35,viewport.height-210)),width:clamp(Math.round(rect.width/scale),260,Math.max(260,viewport.width-24)),height:clamp(Math.round(rect.height/scale),210,Math.max(210,viewport.height-50))};
 applyLayout();save();
}
function dockPanel(kind){ungroup(kind);delete layout.float[kind];layout.slots[kind]??='bottom';if(!dockedIn(layout.slots[kind]).some(other=>other!==kind&&cellOf(other)===cellOf(kind)))layout.cells[kind]=Math.min(cellOf(kind),areasOf(layout.slots[kind]).length);setActiveInArea(kind);applyLayout();save()}
/** Docks a panel in an area of a slot (default: the first), as the active tab of that area's stack. */
function dockInto(kind,slot,cell=0){
 if(!Object.hasOwn(panelMap,kind)||!SLOTS.includes(slot))return false;
 const panel=$(panelMap[kind]);if(panel?.hasAttribute('data-window-maximized'))panel.removeAttribute('data-window-maximized');
 ungroup(kind);delete layout.float[kind];layout.slots[kind]=slot;layout.cells[kind]=cell;setActiveInArea(kind);applyLayout();save();return true;
}
/** Unity split: a new area for `kind`, before or after the area `cell` of `slot`; the two share its size. */
function dockSplit(kind,slot,cell,before){
 if(!Object.hasOwn(panelMap,kind)||!SLOTS.includes(slot))return false;
 const panel=$(panelMap[kind]);if(panel?.hasAttribute('data-window-maximized'))panel.removeAttribute('data-window-maximized');
 ungroup(kind);delete layout.float[kind];delete layout.slots[kind];delete layout.cells[kind];
 compactAreas();
 const members=slotMembers(slot),count=new Set(members.map(cellOf)).size,index=Math.max(0,Math.min(count,before?cell:cell+1));
 const sizes=layout.cellSizes[slot]?.length===count?[...layout.cellSizes[slot]]:Array(count).fill(1);
 const shared=(sizes[Math.min(cell,count-1)]??1)/2;if(count)sizes[Math.min(cell,count-1)]=shared;
 sizes.splice(index,0,count?shared:1);
 for(const other of members)if(cellOf(other)>=index)layout.cells[other]=cellOf(other)+1;
 const shifted={};for(const [key,value] of Object.entries(layout.cellTabs)){const [s,i]=key.split(':');shifted[s===slot&&Number(i)>=index?s+':'+(Number(i)+1):key]=value}layout.cellTabs=shifted;
 layout.slots[kind]=slot;layout.cells[kind]=index;layout.cellSizes[slot]=sizes;setActiveInArea(kind);
 applyLayout();save();return true;
}
// Grid placement of a panel docked away from its usual place (its own CSS places it at home).
const SLOT_GRID={left:{'grid-column':'1','grid-row':'1'},right:{'grid-column':'5','grid-row':'1'},bottom:{'grid-column':'1','grid-row':'4'},center:{'grid-column':'1','grid-row':'1 / 3'}};
const SLOT_PROPS=['grid-column','grid-row','grid-area'];
function placeSlots(){
 const anchors={left:$('leftSplitter'),right:$('rightSplitter'),bottom:$('projectSplitter'),center:$('projectSplitter')};
 compactAreas();
 const splitSlots=new Set();
 for(const slot of SLOTS){
  const areas=compactWorkspace()?[]:areasOf(slot),anchor=anchors[slot];
  let box=document.getElementById('dockSplit-'+slot);
  if(areas.length>1&&anchor){
   splitSlots.add(slot);
   if(!box){box=document.createElement('div');box.id='dockSplit-'+slot;box.className='dock-split';box.dataset.slot=slot}
   if(BEFORE_SLOTS.has(slot)){if(box.nextElementSibling!==anchor)anchor.before(box)}else if(anchor.nextElementSibling!==box)anchor.after(box);
   box.style.cssText='display:flex;flex-direction:'+(ROW_SLOTS.has(slot)?'row':'column')+';min-width:0;min-height:0;overflow:hidden';
   for(const [property,value] of Object.entries(SLOT_GRID[slot]))box.style.setProperty(property,value,'important');
   // Floating panels never stay inside a split.
   for(const child of [...box.children])if(child.classList.contains('floating-panel'))(document.querySelector('.workspace')||document.body).append(child);
   // Sizes are kept per area number (closed windows keep theirs).
   const cellSizes=layout.cellSizes[slot]||[],sizeOf=members=>cellSizes[cellOf(members[0])]||1;
   const order=[];
   areas.forEach((members,index)=>{
    if(index)order.push(areaSplitter(slot,cellOf(areas[index-1][0]),cellOf(members[0])));
    for(const kind of members){
     const el=$(panelMap[kind]);if(!el)continue;
     el.dataset.dockSlot=slot;for(const property of SLOT_PROPS)el.style.removeProperty(property);
     el.style.setProperty('flex',sizeOf(members)+' 1 0px','important');el.style.setProperty('min-width','0','important');el.style.setProperty('min-height','0','important');
     el.dataset.dockCell=String(cellOf(kind));el.classList.toggle('dock-away-from-home',true);order.push(el);
    }
   });
   box.replaceChildren(...order);
  }else if(box){
   for(const child of [...box.children])if(child.classList.contains('dock-panel'))(document.querySelector('.workspace')||document.body).append(child);
   box.remove();
  }
 }
 for(const [kind,id] of Object.entries(panelMap)){
  const el=$(id);if(!el)continue;
  const slot=compactWorkspace()?HOME[kind]:layout.slots[kind];
  if(layout.float[kind]&&!compactWorkspace())continue;
  if(splitSlots.has(slot))continue;
  el.style.removeProperty('flex');el.style.removeProperty('min-width');el.style.removeProperty('min-height');delete el.dataset.dockCell;
  const anchor=anchors[slot];if(!anchor)continue;
  if((el.dataset.dockSlot||HOME[kind])!==slot||el.parentElement!==anchor.parentElement){if(BEFORE_SLOTS.has(slot))anchor.before(el);else anchor.after(el)}
  el.dataset.dockSlot=slot;
  for(const property of SLOT_PROPS)el.style.removeProperty(property);
  if(slot!==HOME[kind])for(const [property,value] of Object.entries(SLOT_GRID[slot]))el.style.setProperty(property,value,'important');
  el.classList.toggle('dock-away-from-home',slot!==HOME[kind]);
 }
}
/** The bar between two areas of a split slot: drag to share the space. */
function areaSplitter(slot,before,after){
 const bar=document.createElement('div');bar.className='dock-area-splitter';bar.dataset.slot=slot;bar.dataset.index=String(after);
 const row=ROW_SLOTS.has(slot);bar.setAttribute('role','separator');bar.setAttribute('aria-orientation',row?'vertical':'horizontal');bar.tabIndex=0;
 bar.style.cssText='flex:0 0 5px;background:var(--wl-theme-border,#2c3440);cursor:'+(row?'col-resize':'row-resize');
 bar.addEventListener('pointerdown',e=>{
  if(e.button!==0)return;e.preventDefault();bar.setPointerCapture(e.pointerId);
  const box=bar.parentElement,boxRect=box.getBoundingClientRect(),total=row?boxRect.width:boxRect.height;
  const sizes=[...(layout.cellSizes[slot]||[])];sizes[before]??=1;sizes[after]??=1;
  // The shown areas only (closed windows keep their sizes aside).
  const shown=[...new Set([...box.children].filter(el=>el.dataset.dockCell).map(el=>Number(el.dataset.dockCell)))];
  const sum=shown.reduce((a,cell)=>a+(sizes[cell]||1),0)||1,pair=sizes[before]+sizes[after],start=row?e.clientX:e.clientY,first=sizes[before];
  const move=ev=>{
   const delta=((row?ev.clientX:ev.clientY)-start)/total*sum,min=pair*.12;
   sizes[before]=Math.min(pair-min,Math.max(min,first+delta));sizes[after]=pair-sizes[before];
   for(const el of box.children)if(el.dataset.dockCell)el.style.setProperty('flex',(sizes[Number(el.dataset.dockCell)]||1)+' 1 0px','important');
  };
  const up=()=>{bar.removeEventListener('pointermove',move);bar.removeEventListener('pointerup',up);bar.removeEventListener('pointercancel',up);layout.cellSizes[slot]=Array.from(sizes,v=>v||1);save()};
  bar.addEventListener('pointermove',move);bar.addEventListener('pointerup',up);bar.addEventListener('pointercancel',up);
 });
 return bar;
}
// ---- Drop target while a panel is dragged by its title ----------------------------------------------------------
/** What a drop at (x, y) does: join a docked panel's stack, dock in an edge slot, or nothing (float). */
function dropTarget(kind,x,y,dragged){
 if(compactWorkspace())return null;
 if(dragged)dragged.style.pointerEvents='none';
 const under=document.elementFromPoint(x,y);
 if(dragged)dragged.style.removeProperty('pointer-events');
 const bar=Object.hasOwn(TOOL_VIEWS,kind)?under?.closest?.('#projectPanel .bottom-tabs'):null;
 if(bar)return {restore:true,element:bar};
 // A window dropped on the Scene's tab strip joins the Scene's tab group (the Game: « Scène | Jeu »).
 const sceneStrip=kind==='game'?under?.closest?.('#scenePanel .scene-tabs'):null;
 if(sceneStrip)return {restore:true,element:sceneStrip};
 // An empty centre (the Scene moved away) takes a window again by its top edge, whatever now covers it.
 const middle=document.querySelector('.center-stack')?.getBoundingClientRect();
 if(middle&&Object.hasOwn(panelMap,'scene')&&slotEmpty('center')&&x>=middle.left&&x<=middle.right&&y>=middle.top&&y<=middle.top+DROP_EDGE)return {slot:'center',rect:{left:middle.left,top:middle.top,width:middle.width,height:Math.min(260,middle.height/2)}};
 const other=Object.keys(panelMap).find(key=>key!==kind&&under?.closest('#'+panelMap[key]));
 if(other&&layout.float[other])return {group:other,element:$(panelMap[other])};
 if(other){
  // Unity: the edges of an area split it (above/below in a side column, left/right under the Scene); its middle
  // adds a tab.
  const element=$(panelMap[other]),r=element.getBoundingClientRect(),slot=layout.slots[other],cell=cellOf(other),row=ROW_SLOTS.has(slot);
  // The Scene's area (centre): its tab strip adds a tab, its left/right quarters split it, its bottom quarter docks
  // under it; elsewhere over the Scene a window keeps floating (moving a floating window over the Scene).
  if(slot==='center'){
   const strip=element.querySelector('.scene-tabs')?.getBoundingClientRect();
   if(strip&&x>=strip.left&&x<=strip.right+60&&y>=strip.top&&y<=strip.bottom)return {slot,cell,element};
   const edge=Math.min(80,r.width/5),bottom=Math.min(80,r.height/5),before=x<=r.left+edge;
   if(before||x>=r.right-edge)return {slot,split:before?'before':'after',cell,rect:{left:before?r.left:r.left+r.width/2,top:r.top,width:r.width/2,height:r.height}};
   if(y>=r.bottom-bottom)return {slot:'bottom',rect:{left:r.left,top:r.bottom-Math.min(200,r.height/3),width:r.width,height:Math.min(200,r.height/3)}};
   return null;
  }
  const t=row?(x-r.left)/r.width:(y-r.top)/r.height;
  const alone=areaMembers(other).length===1&&areaMembers(other)[0]===other&&layout.slots[kind]===slot&&cellOf(kind)===cell&&!layout.float[kind];
  if(!alone&&(t<.25||t>.75)){
   const before=t<.25,rect=row?{left:before?r.left:r.left+r.width/2,top:r.top,width:r.width/2,height:r.height}:{left:r.left,top:before?r.top:r.top+r.height/2,width:r.width,height:r.height/2};
   return {slot,split:before?'before':'after',cell,rect};
  }
  return {slot,cell,element};
 }
 const ws=document.querySelector('.workspace')?.getBoundingClientRect();
 if(!ws||y<ws.top||y>ws.bottom||x<ws.left||x>ws.right)return null;
 if(x<=ws.left+DROP_EDGE)return {slot:'left',rect:{left:ws.left,top:ws.top,width:Math.min(240,ws.width/4),height:ws.height}};
 if(x>=ws.right-DROP_EDGE)return {slot:'right',rect:{left:ws.right-Math.min(300,ws.width/4),top:ws.top,width:Math.min(300,ws.width/4),height:ws.height}};
 const center=document.querySelector('.center-stack')?.getBoundingClientRect();
 if(center&&x>=center.left&&x<=center.right&&y>=center.bottom-DROP_EDGE&&y<=center.bottom)return {slot:'bottom',rect:{left:center.left,top:center.bottom-Math.min(200,center.height/3),width:center.width,height:Math.min(200,center.height/3)}};
 return null;
}
let dropHint=null;
function showDropHint(target){
 if(!target){dropHint?.remove();dropHint=null;return}
 if(!dropHint){dropHint=document.createElement('div');dropHint.id='dockDropHint';dropHint.setAttribute('aria-hidden','true');dropHint.style.cssText='position:fixed;z-index:9800;pointer-events:none;border:2px solid #4fa3ff;background:#4fa3ff26;border-radius:3px;box-sizing:border-box';document.body.append(dropHint)}
 const r=target.element?target.element.getBoundingClientRect():target.rect,k=uiScale();
 Object.assign(dropHint.style,{left:r.left/k+'px',top:r.top/k+'px',width:r.width/k+'px',height:r.height/k+'px'});
 dropHint.dataset.slot=target.slot||(target.restore?'restore':'');dropHint.dataset.group=target.group||'';dropHint.dataset.split=target.split||'';
}
function applyLayout(){
 placeSlots();
 applyWidths();
 for(const [kind,id] of Object.entries(panelMap)){
  const el=$(id),f=layout.float[kind],button=document.querySelector('[data-dock-toggle="'+kind+'"]');
  if(!el)continue;
  el.classList.toggle('floating-panel',!!f);placeToolWindow(el,!!f);if(f&&Number(el.style.zIndex||0)<1000)bringToFront(el);
  if(f&&!el.hasAttribute('data-window-maximized')&&!el.dataset.dockPresentation){
   const viewport=viewportSize();
   const width=Math.min(Math.max(260,viewport.width-16),Math.max(260,f.width));
   const height=Math.min(Math.max(210,viewport.height-52),Math.max(210,f.height));
   Object.assign(f,{x:clamp(f.x,8,Math.max(8,viewport.width-width-8)),
    y:clamp(f.y,35,Math.max(35,viewport.height-height-8)),width,height});
   // Floating panels must override their dock-only grid bounds and min sizes.
   // In particular, Project keeps its dock height unless explicitly reset here.
   for(const [key,value] of Object.entries({left:f.x,top:f.y,width,height})){
    el.style.setProperty(key,value+'px','important');
   }
   el.style.setProperty('right','auto','important');
   el.style.setProperty('bottom','auto','important');
   el.style.setProperty('max-width','calc(100vw - 16px)','important');
   el.style.setProperty('max-height','calc(100dvh - 43px)','important');
  }
  else if(!f){for(const property of ['left','top','width','height','min-width','min-height','max-width','max-height','right','bottom'])el.style.removeProperty(property)}
  if(button){button.textContent=f?'↧':'▣';button.title=f?'Ancrer '+kind:'Détacher '+kind}
 }
 for(const group of layout.tabGroups){
  const active=group.includes(layout.activeTabs[group[0]])?layout.activeTabs[group[0]]:group[0];
  const f=layout.float[active];if(!f)continue;
  for(const id of group)if(layout.float[id])layout.float[id]={...f};
 }
 showGroupedTabs();
}
function bindColumnSplitter(splitterId,side){
 const handle=$(splitterId);if(!handle)return;
 const property=side==='left'?'leftWidth':'rightWidth';
 let startingWidths;
 const splitter=bindPanelSplitter(handle,{direction:side==='left'?1:-1,getValue:()=>parseFloat(document.documentElement.style.getPropertyValue(side==='left'?'--left-pane-width':'--right-pane-width'))||layout[property],setValue:value=>{const next=widths(side,{[side]:Math.round(value)});if(!slotEmpty('left'))layout.leftWidth=next.left;if(!slotEmpty('right'))layout.rightWidth=next.right;applyWidths(side)},getLimits:()=>({min:widths(side,{[side]:0})[side],max:widths(side,{[side]:10000})[side]}),defaultValue:defaults[property],onStart:()=>startingWidths={leftWidth:layout.leftWidth,rightWidth:layout.rightWidth},onCancel:()=>{Object.assign(layout,startingWidths);applyWidths()},onEnd:save});
 window.addEventListener('resize',splitter.refresh);
}
let frontZ=1000;
function bringToFront(panel){
 // Keep floating windows within a bounded layer below contextual overlays.
 if(frontZ>=1900){
  const panels=[...document.querySelectorAll('.dock-panel.floating-panel')].filter(el=>el!==panel).sort((a,b)=>Number(a.style.zIndex||0)-Number(b.style.zIndex||0));
  frontZ=1000;
  for(const el of panels)el.style.setProperty('z-index',String(++frontZ),'important');
 }
 panel.style.setProperty('z-index',String(++frontZ),'important');
}
/** kind → start a drag of that panel (from its title, its stack tab or a torn-out tab). */
const panelDrags=new Map();
// ---- Views torn out of the Project panel's tab bar ---------------------------------------------------------------
/** @type {Map<string,{tab:HTMLElement,content:HTMLElement,marker:Comment,onTear?:()=>void,onRestore?:()=>void}>} */
const dockViews=new Map();
const viewPanelId=kind=>'dockView-'+kind;
function ensureTabStyle(){
 if(document.getElementById('warlikeDockViewStyle'))return;
 const st=document.createElement('style');st.id='warlikeDockViewStyle';
 st.textContent='.bottom-tab.dock-view-torn{display:none!important}.dock-view-panel{display:flex;flex-direction:column;min-width:0;min-height:0;overflow:hidden}'+
  '.dock-view-panel>.dock-view-body{flex:1;min-height:0;overflow:auto}.dock-view-panel>.dock-view-body>*{min-height:100%}'+
  '.bottom-tab[data-dock-view]{touch-action:none}';
 document.head.append(st);
}
function buildViewPanel(kind){
 const view=dockViews.get(kind);if(!view)return null;
 const panel=document.createElement('section');panel.id=viewPanelId(kind);panel.className='panel dock-panel dock-view-panel';panel.dataset.dockView=kind;
 const title=document.createElement('div');title.className='panel-title dock-title';title.dataset.dockHandle=kind;title.title='Glisser pour déplacer la fenêtre · double-clic pour ancrer/détacher';
 const name=document.createElement('span');name.textContent=panelLabel(kind);
 const actions=document.createElement('span');actions.className='dock-title-actions';
 const toggle=document.createElement('button');toggle.type='button';toggle.className='dock-toggle';toggle.dataset.dockToggle=kind;toggle.textContent='▣';toggle.title='Détacher / ancrer '+panelLabel(kind);
 actions.append(toggle);title.append(name,actions);
 const body=document.createElement('div');body.className='dock-view-body';
 view.content.hidden=false;body.append(view.content);
 panel.append(title,body);
 (document.querySelector('.workspace')||document.body).append(panel);
 panelMap[kind]=panel.id;
 bindFloating(kind);
 return panel;
}
/** Tears a view out of the Project bar into a floating panel under the pointer, then drags it. */
function tearOut(kind,e){
 const view=dockViews.get(kind);if(!view||Object.hasOwn(panelMap,kind))return;
 const k=uiScale(),width=Math.round(Math.min(640,viewportSize().width*.5)),height=Math.round(Math.min(360,viewportSize().height*.45));
 layout.float[kind]={x:Math.max(8,e.clientX/k-70),y:Math.max(35,e.clientY/k-12),width,height};
 if(!layout.torn.includes(kind))layout.torn.push(kind);
 view.tab.classList.add('dock-view-torn');
 buildViewPanel(kind);view.onTear?.();
 applyLayout();save();
 panelDrags.get(kind)?.(e,{started:true});
}
/** Unity « Add Tab »: opens a view as a tab of the area of `target`. */
function addTabTo(kind,target){
 if(target==='project'){if(Object.hasOwn(panelMap,kind))restoreView(kind);return}
 const view=dockViews.get(kind);if(!view)return;
 if(!Object.hasOwn(panelMap,kind)){
  if(!layout.torn.includes(kind))layout.torn.push(kind);
  view.tab.classList.add('dock-view-torn');buildViewPanel(kind);view.onTear?.();
 }
 if(layout.float[target]){const f=layout.float[target];layout.float[kind]={...f};groupPanels(kind,target);for(const member of groupFor(kind)||[])layout.activeTabs[member]=kind;applyLayout();save()}
 else dockInto(kind,layout.slots[target]||HOME[target]||'bottom',cellOf(target));
}
// ---- Unity's tab menu (« ⋮ » of an area, or right click on a tab): Maximize, Close Tab, Add Tab ----------------
let tabMenu=null;
function closeTabMenu(){tabMenu?.remove();tabMenu=null}
function openTabMenu(kind,x,y){
 closeTabMenu();
 const k=uiScale(),menu=document.createElement('div');menu.id='dockTabMenu';menu.setAttribute('role','menu');menu.dataset.dockMenuFor=kind;
 menu.style.cssText='position:fixed;z-index:9900;min-width:200px;padding:4px 0;background:var(--wl-theme-panel,#2b2f36);border:1px solid var(--wl-theme-border,#555c66);box-shadow:0 6px 18px #0008;font-size:12px';
 const item=(label,action,{disabled=false,id=''}={})=>{const b=document.createElement('button');b.type='button';b.setAttribute('role','menuitem');b.textContent=label;if(id)b.dataset.dockMenu=id;b.disabled=disabled;
  b.style.cssText='display:block;width:100%;text-align:left;padding:4px 16px;border:0;border-radius:0;background:transparent;min-height:0';
  b.onclick=e=>{e.stopPropagation();closeTabMenu();action()};menu.append(b);return b};
 const separator=()=>{const hr=document.createElement('hr');hr.style.cssText='margin:4px 0;border:0;border-top:1px solid var(--wl-theme-border,#555c66)';menu.append(hr)};
 const panel=$(panelMap[kind]);
 item(panel?.hasAttribute('data-window-maximized')?'Restaurer':'Agrandir',()=>panel?.querySelector('.dock-size-button')?.click(),{id:'maximize'});
 // Close Tab: a view goes back among the Project tabs (where Window › … opens it); the three main panels stay.
 item('Fermer l’onglet',()=>{if(dockWindows.has(kind))dockWindows.get(kind).onClose?.();else restoreView(kind)},{disabled:!Object.hasOwn(TOOL_VIEWS,kind)&&!dockWindows.has(kind),id:'close'});
 separator();
 const head=document.createElement('div');head.textContent='Ajouter un onglet';head.style.cssText='padding:4px 16px;opacity:.7';menu.append(head);
 const choices=[...dockViews.keys()].filter(view=>kind==='project'?Object.hasOwn(panelMap,view):view!==kind&&!sameArea(view,kind));
 for(const view of choices)item('   '+panelLabel(view),()=>addTabTo(view,kind),{id:'add-'+view});
 if(!choices.length)item('   (aucun)',()=>{},{disabled:true});
 document.body.append(menu);
 const r=menu.getBoundingClientRect(),vp=viewportSize();
 menu.style.left=Math.min(x/k,vp.width-r.width/k-4)+'px';menu.style.top=Math.min(y/k,vp.height-r.height/k-4)+'px';
 tabMenu=menu;
}
function sameArea(a,b){
 if(!Object.hasOwn(panelMap,a))return false;
 if(layout.float[a]||layout.float[b])return !!groupFor(a)?.includes(b);
 return layout.slots[a]===layout.slots[b];
}
document.addEventListener('pointerdown',e=>{if(tabMenu&&!tabMenu.contains(e.target))closeTabMenu()},true);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&tabMenu)closeTabMenu()});
// ---- Dock windows (the Game view) ---------------------------------------------------------------------------------
/** @type {Map<string,{panel:HTMLElement,onClose?:()=>void}>} */
const dockWindows=new Map();
const pendingWindows=new Set();
/** @type {Map<string,Comment>} */
const homes=new Map();
const shownWindow=el=>el.tagName==='DIALOG'?el.hasAttribute('open'):!el.hidden;
/** A tool window found in the page: the docking follows its `hidden` / `open` and places it. */
function adoptToolWindow(kind,el){
 if(!el?.id||el.dataset.dockWindow)return;
 // Its title bar: a header of its own, or of its first wrapper (a dialog's shell), else its first child.
 const handle=el.querySelector(':scope>header')||el.querySelector(':scope>*>header')||el.firstElementChild;if(!handle)return;
 el.dataset.dockWindow=kind;el.classList.add('dock-tool-window');handle.dataset.dockHandle=kind;
 const hide=()=>{if(el.tagName==='DIALOG')/** @type {HTMLDialogElement} */(el).close();else el.hidden=true};
 const follow=()=>{
  if(shownWindow(el)){
   if(Object.hasOwn(panelMap,kind))return;
   const k=uiScale(),r=el.getBoundingClientRect(),vp=viewportSize();
   const width=clamp(Math.round(r.width/k)||640,320,Math.max(320,vp.width-24)),height=clamp(Math.round(r.height/k)||420,220,Math.max(220,vp.height-60));
   const firstFloat={x:clamp(Math.round(r.left/k)||240,8,Math.max(8,vp.width-width-8)),y:clamp(Math.round(r.top/k)||120,35,Math.max(35,vp.height-height-8)),width,height};
   openDockWindow(kind,el,{onClose:hide,firstFloat});
   if(layout.float[kind])bringToFront(el);
  }else closeDockWindow(kind);
 };
 new MutationObserver(follow).observe(el,{attributes:true,attributeFilter:['hidden','open']});
 follow();
}
// A tool window's own CSS can place it with id rules and !important (fixed, full screen, centred): the docking's
// place is written inline, which nothing overrides; cleared when the window closes.
const TOOL_DOCKED={position:'relative',inset:'auto',left:'auto',top:'auto',right:'auto',bottom:'auto',width:'auto',height:'auto','max-width':'none','max-height':'none','min-width':'0','min-height':'0',transform:'none',translate:'none','z-index':'auto',margin:'0'};
const TOOL_FLOATING={right:'auto',bottom:'auto',inset:'',transform:'none',translate:'none',margin:'0','max-width':'none','max-height':'none'};
function placeToolWindow(el,floating){
 if(!el?.dataset.dockWindow||!Object.hasOwn(TOOL_WINDOWS,el.dataset.dockWindow))return;
 if(floating){for(const key of ['position','width','height','min-width','min-height','z-index'])if(el.style.getPropertyValue(key)===TOOL_DOCKED[key])el.style.removeProperty(key);for(const [key,value] of Object.entries(TOOL_FLOATING))if(value)el.style.setProperty(key,value,'important');else el.style.removeProperty(key)}
 else for(const [key,value] of Object.entries(TOOL_DOCKED))if(!(key==='min-width'||key==='min-height')||!el.style.getPropertyValue(key))el.style.setProperty(key,value,'important');
}
function adoptToolWindows(){for(const [kind,w] of Object.entries(TOOL_WINDOWS))adoptToolWindow(kind,/** @type {HTMLElement|null} */(document.querySelector(w.selector)))}
/** First place of a window: beside the Scene (edge left/right/top), or in the row under it (bottom). */
function firstPlace(kind,edge='right'){
 if(edge==='bottom'){const cells=dockedIn('bottom').map(cellOf);layout.slots[kind]='bottom';layout.cells[kind]=cells.length?Math.max(...cells)+1:0;return}
 const sceneSlot=layout.slots.scene||'center',sceneCell=layout.cells.scene||0;
 layout.slots[kind]=sceneSlot;
 if(edge==='left'||edge==='top'){for(const other of Object.keys(layout.cells))if(layout.slots[other]===sceneSlot&&other!==kind&&(layout.cells[other]||0)>=sceneCell)layout.cells[other]=(layout.cells[other]||0)+1;layout.cells.scene=sceneCell+1;layout.cells[kind]=sceneCell}
 else{for(const other of Object.keys(layout.cells))if(layout.slots[other]===sceneSlot&&other!==kind&&(layout.cells[other]||0)>sceneCell)layout.cells[other]=(layout.cells[other]||0)+1;layout.cells[kind]=sceneCell+1}
 delete layout.cellSizes[sceneSlot];
}
/**
 * Opens a window in the docking: at its last place, else beside the Scene (`place.edge`), or floating at
 * `place.float` (a window torn out of the Scene's tab strip). Does nothing if it is already open.
 * @param {string} kind @param {HTMLElement} panel @param {{onClose?:()=>void,firstEdge?:string,firstFloat?:{x:number,y:number,width:number,height:number},place?:{edge?:string,float?:{x:number,y:number,width:number,height:number}}}} [options]
 */
export function openDockWindow(kind,panel,{onClose,place,firstEdge,firstFloat}={}){
 if(!Object.hasOwn(DOCK_WINDOWS,kind)||!panel?.id)return false;
 dockWindows.set(kind,{panel,onClose});
 if(Object.hasOwn(panelMap,kind)&&!place)return true;
 panel.classList.add('dock-panel');panel.hidden=false;
 // Where it lives when closed (its module's place): it goes back there.
 if(!homes.has(kind)){const home=document.createComment('dock-home:'+kind);panel.before(home);homes.set(kind,home)}
 panelMap[kind]=panel.id;
 if(!panel.dataset.dockBound){panel.dataset.dockBound='true';bindFloating(kind)}
 if(place?.float){ungroup(kind);layout.float[kind]={...place.float}}
 else if(place?.edge){ungroup(kind);delete layout.float[kind];firstPlace(kind,place.edge)}
 else if(!layout.float[kind]&&!SLOTS.includes(layout.slots[kind])){if(firstFloat)layout.float[kind]={...firstFloat};else firstPlace(kind,firstEdge)}
 if(!layout.float[kind])layout.cellTabs[(layout.slots[kind])+':'+cellOf(kind)]=kind;
 if(initialized){applyLayout();save()}else pendingWindows.add(kind);
 return true;
}
/** Closes a window (it keeps its place for next time). */
export function closeDockWindow(kind){
 if(!Object.hasOwn(panelMap,kind)||!dockWindows.has(kind))return false;
 const panel=dockWindows.get(kind).panel;
 ungroup(kind);delete panelMap[kind];
 panel.classList.remove('floating-panel','moving-panel','dock-away-from-home');
 for(const property of [...SLOT_PROPS,'flex','min-width','min-height','left','top','width','height','z-index',...Object.keys(TOOL_DOCKED)])panel.style.removeProperty(property);
 delete panel.dataset.dockSlot;delete panel.dataset.dockCell;
 const home=homes.get(kind);if(home?.isConnected)home.after(panel);else document.body.append(panel);
 if(initialized){applyLayout();save()}
 return true;
}
/** The window becomes the active tab of its area (or comes to the front when floating). */
export function focusDockWindow(kind){
 if(!Object.hasOwn(panelMap,kind))return false;
 const panel=$(panelMap[kind]);
 if(layout.float[kind]){for(const member of groupFor(kind)||[])layout.activeTabs[member]=kind;bringToFront(panel)}else setActiveInArea(kind);
 applyLayout();return true;
}
/** Floats a window, at `bounds` (CSS px) when given — never over the side panels by accident. */
export function floatDockWindow(kind,bounds){
 if(!Object.hasOwn(panelMap,kind))return false;
 if(bounds){ungroup(kind);layout.float[kind]={...bounds};applyLayout();save()}else floatPanel(kind);
 bringToFront($(panelMap[kind]));return true;
}
export function dockDockWindow(kind,edge){
 if(!Object.hasOwn(panelMap,kind))return false;
 ungroup(kind);delete layout.float[kind];
 if(edge||!SLOTS.includes(layout.slots[kind]))firstPlace(kind,edge);
 setActiveInArea(kind);applyLayout();save();return true;
}
export function dockWindowState(kind){return {open:Object.hasOwn(panelMap,kind),floating:!!layout.float[kind],slot:layout.slots[kind]||null,cell:cellOf(kind)}}
/** Starts dragging a window (already open and floating under the pointer). */
export function startDockDrag(kind,event){panelDrags.get(kind)?.(event,{started:true})}
/** The active tabs of every area (to give them back after Play). */
export function rememberDockTabs(){return JSON.parse(JSON.stringify({slotTabs:layout.slotTabs,cellTabs:layout.cellTabs,activeTabs:layout.activeTabs}))}
export function restoreDockTabs(snapshot){
 if(!snapshot)return;
 layout.slotTabs=normalizeSlotTabs(snapshot.slotTabs);layout.cellTabs=normalizeCellTabs(snapshot.cellTabs);layout.activeTabs={...snapshot.activeTabs};
 applyLayout();save();
}
export function refreshDockLayout(){applyLayout()}
/** Returns a torn-out view to the Project bar. */
export function restoreView(kind){
 const view=dockViews.get(kind);if(!view)return false;
 const panel=document.getElementById(viewPanelId(kind));
 ungroup(kind);
 view.marker.before(view.content);
 panel?.remove();
 delete panelMap[kind];panelDrags.delete(kind);delete layout.float[kind];delete layout.slots[kind];delete layout.cells[kind];
 for(const slot of SLOTS)if(layout.slotTabs[slot]===kind)delete layout.slotTabs[slot];
 layout.torn=layout.torn.filter(k=>k!==kind);
 view.tab.classList.remove('dock-view-torn');
 view.onRestore?.();
 applyLayout();save();return true;
}
/**
 * Registers a view of the Project panel's tab bar that can be torn out (Console, Animation, …).
 * @param {string} kind one of TOOL_VIEWS @param {{tab:HTMLElement,content:HTMLElement,onTear?:()=>void,onRestore?:()=>void}} view
 */
export function registerDockView(kind,view){
 if(!Object.hasOwn(TOOL_VIEWS,kind)||!view?.tab||!view?.content||dockViews.has(kind))return false;
 ensureTabStyle();
 const marker=document.createComment('dock-view:'+kind);view.content.after(marker);
 dockViews.set(kind,{...view,marker});
 view.tab.dataset.dockView=kind;view.tab.title='Glisser hors de la barre pour détacher '+panelLabel(kind);
 let press=null;
 view.tab.addEventListener('pointerdown',e=>{if(e.button===0&&!compactWorkspace())press={id:e.pointerId,x:e.clientX,y:e.clientY}});
 window.addEventListener('pointermove',e=>{
  if(!press||press.id!==e.pointerId)return;
  const bar=view.tab.parentElement?.getBoundingClientRect();
  // Out of the bar (up or down), or a long sideways pull: the tab becomes a window.
  const out=bar?(e.clientY<bar.top-6||e.clientY>bar.bottom+10):Math.abs(e.clientY-press.y)>18;
  if(out||Math.hypot(e.clientX-press.x,e.clientY-press.y)>140){press=null;tearOut(kind,e)}
 });
 window.addEventListener('pointerup',()=>{press=null});
 // A view saved as torn out comes back where it was.
 if(layout.torn.includes(kind)){view.tab.classList.add('dock-view-torn');buildViewPanel(kind);view.onTear?.();if(initialized)applyLayout()}
 return true;
}
let initialized=false;
/** Wraps the Scene header and view into a window of the docking (editor only, never in an exported game). */
function ensureScenePanel(){
 if(Object.hasOwn(panelMap,'scene')||document.body.classList.contains('warlike-game-build')||!document.body.classList.contains('reference-engine'))return;
 const center=document.querySelector('.center-stack'),header=center?.querySelector(':scope>.scene-header'),splitter=$('projectSplitter');
 if(!center||!header||!splitter)return;
 const panel=document.createElement('section');panel.id='scenePanel';panel.className='dock-panel scene-dock-panel';panel.setAttribute('aria-label','Scène');
 header.before(panel);
 const parts=[];for(let node=header;node&&node!==splitter;node=node.nextElementSibling)parts.push(node);
 panel.append(...parts);
 header.dataset.dockHandle='scene';
 if(!document.getElementById('warlikeScenePanelStyle')){const st=document.createElement('style');st.id='warlikeScenePanelStyle';
  st.textContent='#scenePanel{display:flex;flex-direction:column;min-width:0;min-height:0;overflow:hidden}.center-stack>#scenePanel{grid-row:1/3;grid-column:1}'+
   '#scenePanel>.scene-header{flex:none}#scenePanel>:not(.scene-header){flex:1 1 0;min-height:0;min-width:0}'+
   'body.reference-engine .center-stack>#projectSplitter{grid-row:3}body.reference-engine .center-stack>#projectPanel{grid-row:4}'+
   '#scenePanel .scene-header details[open]>:not(summary){z-index:9800!important}'+
   '#scenePanel.floating-panel{min-width:360px;min-height:260px}.dock-stacked #sceneTab{display:none!important}';
  document.head.append(st)}
 panelMap.scene='scenePanel';
}
function bindFloating(kind){
 const panel=$(panelMap[kind]);
 const handle=document.querySelector('[data-dock-handle="'+kind+'"]');
 const button=document.querySelector('[data-dock-toggle="'+kind+'"]');
 if(!panel||!handle)return;
 const resizer=makeWindowResizable(panel,{owner:'docking',enabled:()=>!!layout.float[kind],minWidth:260,minHeight:210,controls:false,onResize:rect=>{if(layout.float[kind]){Object.assign(layout.float[kind],rect);for(const member of groupFor(kind)||[])if(layout.float[member])Object.assign(layout.float[member],rect)}},onEnd:save});
 const maximize=document.createElement('button');maximize.type='button';maximize.className='window-size-button dock-size-button';if(kind==='scene')maximize.hidden=true;maximize.textContent='⛶';maximize.setAttribute('aria-label','Agrandir '+kind);maximize.title='Agrandir / restaurer '+kind;maximize.setAttribute('aria-pressed','false');(handle.querySelector('.dock-title-actions')||handle).append(maximize);
 maximize.onclick=e=>{e.stopPropagation();if(!layout.float[kind])floatPanel(kind);bringToFront(panel);resizer.toggleMaximize()};
 const more=document.createElement('button');more.type='button';more.className='dock-tab-menu-button';more.dataset.dockMenuButton=kind;more.textContent='⋮';more.title='Options de l’onglet';more.setAttribute('aria-label','Options de l’onglet '+panelLabel(kind));
 (handle.querySelector('.dock-title-actions')||handle).append(more);
 more.onclick=e=>{e.stopPropagation();const r=more.getBoundingClientRect();if(tabMenu?.dataset.dockMenuFor===kind)closeTabMenu();else openTabMenu(kind,r.left,r.bottom)};
 handle.addEventListener('contextmenu',e=>{if(e.target.closest('input,select,textarea'))return;e.preventDefault();openTabMenu(kind,e.clientX,e.clientY)});
 new MutationObserver(()=>{const active=panel.hasAttribute('data-window-maximized');maximize.textContent=active?'❐':'⛶';maximize.setAttribute('aria-pressed',String(active));maximize.setAttribute('aria-label',(active?'Restaurer ':'Agrandir ')+kind)}).observe(panel,{attributes:true,attributeFilter:['data-window-maximized']});
 const toggleDock=()=>{if(layout.float[kind]){if(panel.hasAttribute('data-window-maximized'))resizer.toggleMaximize();dockPanel(kind);}else{floatPanel(kind);bringToFront(panel);}};
 button?.addEventListener('click',e=>{e.stopPropagation();toggleDock()});
 panel.addEventListener('pointerdown',()=>{if(layout.float[kind])bringToFront(panel)},true);
 handle.addEventListener('dblclick',e=>{if(e.target.closest('button,input,select,a'))return;toggleDock()});
 let drag=null;
 // A drag starts from the title, from the panel's tab in a stack, or from a tab torn out of the Project bar
 // (started: the panel already floats under the pointer). Moves and release are followed on the window.
 const begin=(e,options={})=>{
  if(drag)return;
  const rect=panel.getBoundingClientRect(),f=layout.float[kind];
  drag={id:e.pointerId,startX:e.clientX,startY:e.clientY,x:options.started&&f?f.x:rect.left/uiScale(),y:options.started&&f?f.y:rect.top/uiScale(),started:false,wasFloating:!!layout.float[kind]};
  window.addEventListener('pointermove',move);window.addEventListener('pointerup',stop);window.addEventListener('pointercancel',stop);
  if(options.started){drag.started=true;panel.classList.add('moving-panel');document.body.classList.add('dragging-window');bringToFront(panel)}
 };
 panelDrags.set(kind,begin);
 handle.addEventListener('pointerdown',e=>{
  if(e.button!==0||e.target.closest('button,input,select,textarea,a,label,summary,details,[role="button"],[role="menu"],canvas'))return;
  begin(e);handle.setPointerCapture(e.pointerId);
 });
 const move=e=>{
  if(!drag||drag.id!==e.pointerId)return;
  const dx=e.clientX-drag.startX,dy=e.clientY-drag.startY;
  if(!drag.started){
   if(Math.hypot(dx,dy)<6)return;
   if(!layout.float[kind]){
    // Dragging a docked title automatically detaches the panel.
    floatPanel(kind);
    layout.float[kind].x=drag.x;
    layout.float[kind].y=drag.y;
    applyLayout();
   }
   drag.started=true;panel.classList.add('moving-panel');
   document.body.classList.add('dragging-window');
   bringToFront(panel);
  }
  // Match applyLayout's viewport margins exactly. Otherwise a tall floating
  // window can be dragged outside the restorable area and jump on reload.
  const viewport=viewportSize();
  const left=clamp(drag.x+dx/uiScale(),8,Math.max(8,viewport.width-panel.offsetWidth-8));
  const top=clamp(drag.y+dy/uiScale(),35,Math.max(35,viewport.height-panel.offsetHeight-8));
  // applyLayout() uses important positioning. Assignment via style.left/top
  // cannot override those declarations, so dragging must use setProperty too.
  panel.style.setProperty('left',left+'px','important');
  panel.style.setProperty('top',top+'px','important');
  const f=layout.float[kind];if(f){f.x=left;f.y=top}
  showDropHint(dropTarget(kind,e.clientX,e.clientY,panel));
 };
 const stop=e=>{
  if(!drag)return;
  window.removeEventListener('pointermove',move);window.removeEventListener('pointerup',stop);window.removeEventListener('pointercancel',stop);
  if(drag.started){
   const target=e?.clientX!==undefined?dropTarget(kind,e.clientX,e.clientY,panel):null;
   showDropHint(null);
   panel.classList.remove('moving-panel');document.body.classList.remove('dragging-window');
   if(target?.restore){drag=null;if(dockWindows.has(kind))dockWindows.get(kind).onClose?.();else restoreView(kind);return}
   if(target?.group)groupPanels(kind,target.group);
   else if(target?.split)dockSplit(kind,target.slot,target.cell,target.split==='before');
   else if(target?.slot)dockInto(kind,target.slot,target.cell??0);
   else{const group=groupFor(kind);if(group){for(const member of group)if(layout.float[member])Object.assign(layout.float[member],layout.float[kind]);applyLayout()}save()}
  }
  drag=null;
 };
 handle.addEventListener('lostpointercapture',e=>{if(drag&&!drag.started)stop(e)});
 if(typeof ResizeObserver!=='undefined'){
  let pending=false;
  new ResizeObserver(()=>{
   // A temporary presentation (Maximize on Play) is not the window's size.
   if(!layout.float[kind]||panel.hasAttribute('data-window-maximized')||panel.dataset.dockPresentation||panel.classList.contains('moving-panel')||pending)return;
   const rect=panel.getBoundingClientRect();
   if(rect.width>0&&rect.height>0){
    layout.float[kind].width=Math.round(rect.width/uiScale());
    layout.float[kind].height=Math.round(rect.height/uiScale());
    save();
   }
  }).observe(panel)
 }
}
const layoutPresets={
 default:{leftWidth:205,rightWidth:325,projectHeight:205},
 scene:{leftWidth:175,rightWidth:210,projectHeight:180},
 inspector:{leftWidth:165,rightWidth:420,projectHeight:235},
 assets:{leftWidth:175,rightWidth:230,projectHeight:460}
};
export function applyLayoutPreset(name){
 const preset=layoutPresets[name];
 if(!Object.hasOwn(layoutPresets,name)||!preset)return false;
 if(maximizedScene)toggleMaximizeScene(false);
 for(const kind of [...layout.torn])restoreView(kind);
 layout={leftWidth:preset.leftWidth,rightWidth:preset.rightWidth,float:{},tabGroups:[],activeTabs:{},slots:{...HOME},slotTabs:{},torn:[],cells:{},cellTabs:{},cellSizes:{}};
 for(const kind of dockWindows.keys())if(Object.hasOwn(panelMap,kind))firstPlace(kind);
 const center=document.querySelector('.center-stack');
 if(center)center.style.setProperty('--project-height',preset.projectHeight+'px');
 try{localStorage.setItem('warlike.projectHeight',String(preset.projectHeight))}catch{}
 applyLayout();save();
 window.dispatchEvent(new Event('resize'));
 return true;
}
function normalizeDockGroups(groups,floating){
 const used=new Set(),result=[];
 for(const group of Array.isArray(groups)?groups:[]){
  if(!Array.isArray(group))continue;
  const members=[...new Set(group)].filter(id=>typeof id==='string'&&Object.hasOwn(floating,id)&&!used.has(id));
  if(members.length<2)continue;
  members.forEach(id=>used.add(id));result.push(members);
 }
 return result;
}
function normalizeDockTabs(tabs,floating,groups=normalizeDockGroups([],floating)){
 const source=tabs&&typeof tabs==='object'&&!Array.isArray(tabs)?tabs:{};
 const result={};
 for(const group of groups){const active=group.find(id=>group.includes(source[id])) ;const selected=active?source[active]:group[0];for(const id of group)result[id]=selected;}
 return result;
}
const customLayoutKey='warlike.workspace.layout.custom.v1';
export function saveCustomLayout(){
 const center=document.querySelector('.center-stack');
 const height=center?parseInt(getComputedStyle(center).getPropertyValue('--project-height'),10)||320:320;
 const snapshot={leftWidth:layout.leftWidth,rightWidth:layout.rightWidth,float:JSON.parse(JSON.stringify(layout.float)),tabGroups:layout.tabGroups.map(g=>[...g]),activeTabs:{...layout.activeTabs},slots:{...layout.slots},slotTabs:{...layout.slotTabs},cells:{...layout.cells},cellTabs:{...layout.cellTabs},cellSizes:JSON.parse(JSON.stringify(layout.cellSizes)),projectHeight:height};
 try{localStorage.setItem(customLayoutKey,JSON.stringify(snapshot));return true}catch{return false}
}
export function loadCustomLayout(){
 let saved;
 try{saved=JSON.parse(localStorage.getItem(customLayoutKey)||'null')}catch{return false}
 if(!saved||!Number.isFinite(saved.leftWidth)||!Number.isFinite(saved.rightWidth))return false;
 if(maximizedScene)toggleMaximizeScene(false);
 const safeFloat={};
 if(saved.float&&typeof saved.float==='object'&&!Array.isArray(saved.float)){
  for(const kind of Object.keys(panelMap)){
   const panel=saved.float[kind];
   if(panel&&['x','y','width','height'].every(key=>Number.isFinite(panel[key])))safeFloat[kind]=panel;
  }
 }
 layout={leftWidth:clamp(saved.leftWidth,160,640),rightWidth:clamp(saved.rightWidth,190,880),float:safeFloat,tabGroups:normalizeDockGroups(saved.tabGroups,safeFloat),activeTabs:normalizeDockTabs(saved.activeTabs,safeFloat,normalizeDockGroups(saved.tabGroups,safeFloat)),slots:normalizeSlots(saved.slots),slotTabs:normalizeSlotTabs(saved.slotTabs),torn:layout.torn,cells:normalizeCells(saved.cells),cellTabs:normalizeCellTabs(saved.cellTabs),cellSizes:normalizeCellSizes(saved.cellSizes)};
 const center=document.querySelector('.center-stack');
 if(center&&Number.isFinite(saved.projectHeight)){const height=clamp(saved.projectHeight,120,650);center.style.setProperty('--project-height',height+'px');try{localStorage.setItem('warlike.projectHeight',String(height))}catch{}}
 applyLayout();save();window.dispatchEvent(new Event('resize'));return true;
}
let maximizedScene=false;
export function toggleMaximizeScene(force){
 maximizedScene=typeof force==='boolean'?force:!maximizedScene;
 document.body.classList.toggle('scene-maximized',maximizedScene);
 for(const button of document.querySelectorAll('[data-maximize-scene],#layoutMaximizeScene')){button.textContent=maximizedScene?'❐ Restaurer':'⛶ Agrandir la scène';button.setAttribute('aria-pressed',String(maximizedScene))}
 window.dispatchEvent(new Event('resize'));
 return maximizedScene;
}
export function initDocking(){
 const saveButton=document.querySelector('#layoutSaveCustom'),loadButton=document.querySelector('#layoutLoadCustom'),maxButton=document.querySelector('#layoutMaximizeScene');
 if(saveButton)saveButton.onclick=()=>{saveButton.textContent=saveCustomLayout()?'✓ Disposition enregistrée':'Enregistrement impossible'};
 if(loadButton)loadButton.onclick=()=>{loadButton.textContent=loadCustomLayout()?'✓ Disposition restaurée':'Aucune disposition enregistrée'};
 if(maxButton)maxButton.onclick=()=>toggleMaximizeScene();
 const sceneSize=document.createElement('button');sceneSize.type='button';sceneSize.className='scene-size-button';sceneSize.dataset.maximizeScene='';sceneSize.textContent='⛶ Agrandir la scène';sceneSize.title='Agrandir / restaurer la scène · Double-clic sur Scene ou Game';sceneSize.setAttribute('aria-pressed','false');sceneSize.onclick=()=>toggleMaximizeScene();document.querySelector('.scene-actions')?.append(sceneSize);
 for(const tab of ['sceneTab','gameTab'])$(tab)?.addEventListener('dblclick',()=>toggleMaximizeScene());
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&maximizedScene&&!document.querySelector('dialog[open]')){e.preventDefault();e.stopImmediatePropagation();toggleMaximizeScene(false)}},true);
 document.querySelectorAll('[data-warlike-layout]').forEach(button=>{
  button.addEventListener('click',()=>{
   applyLayoutPreset(button.dataset.warlikeLayout);
   button.closest('details')?.removeAttribute('open');
  });
 });
 bindColumnSplitter('leftSplitter','left');bindColumnSplitter('rightSplitter','right');
 for(const kind of Object.keys(panelMap))if(kind!=='scene'&&Object.hasOwn(HOME,kind))bindFloating(kind);
 // The Scene window is made once the reference workspace is set up (its class comes later in the start-up).
 const sceneWindow=()=>{if(Object.hasOwn(panelMap,'scene')||!document.body.classList.contains('reference-engine'))return false;ensureScenePanel();if(!Object.hasOwn(panelMap,'scene'))return false;bindFloating('scene');if(initialized)applyLayout();return true};
 if(!sceneWindow()){const watch=new MutationObserver(()=>{if(sceneWindow())watch.disconnect()});watch.observe(document.body,{attributes:true,attributeFilter:['class']})}
 // Unity: the Scene tab drags the Scene window (a click still shows the Scene).
 $('sceneTab')?.addEventListener('pointerdown',e=>{if(e.button===0&&Object.hasOwn(panelMap,'scene'))panelDrags.get('scene')?.(e)});
 // The bottom dock owns Animation Studio's bounds. Treating its overflowing
 // content as a floating window recursively reapplies impossible coordinates.
 const bindWindows=()=>document.querySelectorAll('.blueprint-window,.warlike-animation-studio,.csharp-runtime-panel,.render-quality-panel').forEach(panel=>makeWindowResizable(panel,{enabled:()=>!panel.closest('#animationDockContent')&&(panel.id!=='blueprintDialog'||!document.body.classList.contains('reference-engine')),minWidth:panel.classList.contains('blueprint-window')?480:300,minHeight:240,storageKey:panel.id?'warlike.window.bounds.'+panel.id:undefined}));
 bindWindows();
 adoptToolWindows();
 new MutationObserver(()=>{bindWindows();adoptToolWindows()}).observe(document.body,{childList:true,subtree:true});
 // Unity: each area's title ends with the « ⋮ » tab menu; the old « ⋮⋮ » grip would repeat it.
 if(!document.getElementById('warlikeDockToolStyle')){const st=document.createElement('style');st.id='warlikeDockToolStyle';
  st.textContent='.dock-tool-window.dock-panel{margin:0!important;box-sizing:border-box;transform:none!important;translate:none!important}'+
   '.dock-tool-window.dock-panel:not(.floating-panel){position:relative!important;inset:auto!important;left:auto!important;top:auto!important;right:auto!important;bottom:auto!important;width:auto!important;height:auto!important;max-width:none!important;max-height:none!important;min-width:0!important;min-height:0!important;transform:none!important;z-index:auto!important;resize:none!important;box-shadow:none!important;border-radius:0!important;overflow:auto!important}'+
   '.dock-tool-window.dock-panel>[data-dock-handle]{cursor:move}'+
   // Docked, the title bar (with its tabs) stays at the top while the content scrolls; the content takes the area's width.
   '.dock-tool-window [data-dock-handle]{position:sticky!important;top:0;z-index:3;background:var(--wl-theme-panel,#2a3038)}'+
   '.dock-tool-window.dock-panel:not(.floating-panel)>*{max-width:100%!important;min-width:0!important;box-sizing:border-box}'+
   '.dock-tool-window.dock-panel:not(.floating-panel) :where(article,section,div,pre,p,ul,form){max-width:100%;min-width:0;box-sizing:border-box}'+
   '.dock-tool-window.dock-panel:not(.floating-panel) :is(p,small,strong,h2,h3,pre){overflow-wrap:anywhere}';
  document.head.append(st)}
 if(!document.getElementById('warlikeDockMenuStyle')){const st=document.createElement('style');st.id='warlikeDockMenuStyle';st.textContent='[data-dock-handle]::after{display:none!important}.dock-tab-menu-button{min-width:0!important;padding:0 6px!important;background:transparent!important;border:0!important;box-shadow:none!important}#dockTabMenu button:not(:disabled):hover{background:var(--wl-theme-accent,#3b6ea5)!important;color:#fff}';document.head.append(st)}
 initialized=true;
 pendingWindows.clear();
 applyLayout();window.addEventListener('resize',()=>applyLayout());
}
export function resetLayout(){
 // Reset every part of the docking state, not just the three window bounds.
 // Otherwise stale tabGroups make later re-docking/grouping inconsistent.
 for(const kind of [...layout.torn])restoreView(kind);
 layout={leftWidth:defaults.leftWidth,rightWidth:defaults.rightWidth,float:{},tabGroups:[],activeTabs:{},slots:{...HOME},slotTabs:{},torn:[],cells:{},cellTabs:{},cellSizes:{}};
 for(const kind of dockWindows.keys())if(Object.hasOwn(panelMap,kind))firstPlace(kind);
 const center=document.querySelector('.center-stack');
 center?.style.removeProperty('--project-height');
 try{localStorage.removeItem('warlike.projectHeight')}catch{}
 applyLayout();save();document.dispatchEvent(new Event('warlike:layout-reset'));window.dispatchEvent(new Event('resize'));
}
