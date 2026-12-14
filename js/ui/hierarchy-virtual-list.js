import {hierarchyWindow} from '../core/hierarchy-rows.js';
// One controller per panel, disposed before a scene/selection/filter rebuild.
const controllers=new WeakMap();
export function disposeHierarchyList(root){controllers.get(root)?.destroy();controllers.delete(root)}
export function revealHierarchyRow(root,index){controllers.get(root)?.reveal(index)}
export function mountHierarchyList(root,rows,createRow,scrollTop=0){
 const host=document.createElement('div');host.className='hierarchy-virtual-list';host.setAttribute('role','presentation');root.append(host);
 const rendered=new Map();let frame=0,dragged=null,rowHeight=24,disposed=false;
 const metrics=()=>{
  const configured=parseFloat(getComputedStyle(root).getPropertyValue('--wl-editor-size-hierarchy-row'))||24;
  rowHeight=Math.max(24,configured,document.body.classList.contains('compact-workspace')?40:0);
  host.style.setProperty('--hierarchy-virtual-row-height',rowHeight+'px');host.style.height=rows.length*rowHeight+'px';
 };
 const offset=()=>host.getBoundingClientRect().top-root.getBoundingClientRect().top+root.scrollTop-root.clientTop;
 const render=()=>{
  if(disposed)return;
  const {start,end}=hierarchyWindow(rows.length,root.scrollTop-offset(),root.clientHeight,rowHeight),wanted=new Set();
  for(let i=start;i<end;i++)wanted.add(i);
  // Keep the native drag source and keyboard focus alive when scrolling them
  // outside the window. At most two extra rows; never mount the rest of the tree.
  for(const [i,node] of rendered)if(node.contains(document.activeElement)||i===dragged)wanted.add(i);
  for(const [i,node] of rendered)if(!wanted.has(i)){node.remove();rendered.delete(i)}
  for(const i of wanted){
   let node=rendered.get(i);
   if(!node){node=createRow(rows[i]);node.classList.add('hierarchy-virtual-entry');rendered.set(i,node);host.append(node)}
   node.style.top=i*rowHeight+'px';
  }
  // DOM traversal and assistive technologies retain logical order, including
  // when a focused row is pinned or the viewport scrolls backwards.
  let next=null;for(const i of [...rendered.keys()].sort((a,b)=>b-a)){const node=rendered.get(i);if(node.nextSibling!==next)host.insertBefore(node,next);next=node}
 };
 const schedule=()=>{if(!frame)frame=requestAnimationFrame(()=>{frame=0;render()})};
 const resize=()=>{metrics();schedule()};
 const dragStart=event=>{const node=event.target.closest('.hierarchy-virtual-entry');dragged=[...rendered].find(([,row])=>row===node)?.[0]??null};
 const dragEnd=()=>{dragged=null;schedule()};
 metrics();root.scrollTop=scrollTop;render();root.addEventListener('scroll',schedule,{passive:true});host.addEventListener('dragstart',dragStart);document.addEventListener('dragend',dragEnd);
 const observer=typeof ResizeObserver==='function'?new ResizeObserver(resize):null;observer?.observe(root);window.addEventListener('resize',resize);
 const controller={
  reveal(index){
   const top=offset()+index*rowHeight,bottom=top+rowHeight;
   if(top<root.scrollTop)root.scrollTop=top;else if(bottom>root.scrollTop+root.clientHeight)root.scrollTop=bottom-root.clientHeight;
   render();
  },
  destroy(){disposed=true;if(frame)cancelAnimationFrame(frame);observer?.disconnect();root.removeEventListener('scroll',schedule);host.removeEventListener('dragstart',dragStart);document.removeEventListener('dragend',dragEnd);window.removeEventListener('resize',resize)}
 };
 controllers.set(root,controller);return controller;
}
