// ED.UI.01 — virtualisation of large Hierarchies. Pure helpers: the view keeps its DOM, drag and
// selection code and only asks which rows exist and which of them are inside the visible window.
// Below VIRTUALIZE_MIN_ROWS the Hierarchy keeps its historical DOM (every row), unchanged.
export const VIRTUALIZE_MIN_ROWS=300;
export const OVERSCAN_ROWS=8;
export const VIRTUAL_ROW_HEIGHT=24;

/**
 * The rows the tree shows, top to bottom, flattened. Same rules as the historical recursive build:
 * a filtered-out object is skipped, folded children are skipped unless a filter is active, a cycle
 * is cut on the current path, a closed group hides its objects.
 * @param {{groups:Array<[string,any[]]>,children:Map<any,any[]>,matching:Set<any>,folded:(id:any)=>boolean,groupOpen:(name:string)=>boolean,query:boolean}} model
 */
export function flattenHierarchy({groups,children,matching,folded,groupOpen,query}){
 const flat=[],path=new Set();
 const walk=(object,depth)=>{
  if(path.has(object.id)||!matching.has(object.id))return;
  const kids=children.get(object.id)||[],open=!folded(object.id);
  flat.push({kind:'row',id:object.id,depth,childCount:kids.length,expanded:open,showChildren:kids.length>0&&(open||query)});
  if(kids.length&&(open||query)){path.add(object.id);for(const child of kids)walk(child,depth+1);path.delete(object.id)}
 };
 for(const [name,objects] of groups){
  if(name){
   const open=groupOpen(name);
   flat.push({kind:'group',name,count:objects.length,open});
   if(!open)continue;
  }
  for(const object of objects)walk(object,0);
 }
 return flat;
}
export const rowIds=flat=>{const ids=[];for(const entry of flat)if(entry.kind==='row')ids.push(entry.id);return ids};

/** Half-open [start,end) range of flat indexes to keep in the DOM. `offset` = height above the list. */
export function windowRange({scrollTop,viewport,rowHeight=VIRTUAL_ROW_HEIGHT,total,overscan=OVERSCAN_ROWS,offset=0}){
 if(total<=0)return {start:0,end:0};
 const first=Math.min(total-1,Math.floor(Math.max(0,scrollTop-offset)/rowHeight)),count=Math.ceil(Math.max(0,viewport)/rowHeight)+1;
 const start=Math.min(total,Math.max(0,first-overscan));
 return {start,end:Math.min(total,Math.max(start,first+count+overscan))};
}

/** The scrollTop that brings flat row `index` fully into view (unchanged when already visible). */
export function scrollTopToReveal(index,{scrollTop,viewport,rowHeight=VIRTUAL_ROW_HEIGHT,offset=0,stickyHeight=0}){
 const top=offset+index*rowHeight,bottom=top+rowHeight;
 if(top<scrollTop+stickyHeight)return Math.max(0,top-stickyHeight);
 if(bottom>scrollTop+viewport)return bottom-viewport;
 return scrollTop;
}

/**
 * Keyboard navigation over the flat rows (offscreen rows included).
 * Returns {select:id} | {toggle:id} | null.
 */
export function navigateFlat(flat,currentId,key,{parentOf}={}){
 const rows=flat.filter(entry=>entry.kind==='row');
 if(!rows.length)return null;
 const index=rows.findIndex(entry=>entry.id===currentId),current=rows[index];
 if(key==='Home')return {select:rows[0].id};
 if(key==='End')return {select:rows.at(-1).id};
 if(!current)return null;
 if(key==='ArrowDown')return {select:rows[Math.min(index+1,rows.length-1)].id};
 if(key==='ArrowUp')return {select:rows[Math.max(0,index-1)].id};
 if(key==='ArrowRight'){
  if(current.childCount&&!current.showChildren)return {toggle:current.id};
  const next=rows[index+1];return next&&next.depth>current.depth?{select:next.id}:null;
 }
 if(key==='ArrowLeft'){
  if(current.childCount&&current.showChildren&&current.expanded)return {toggle:current.id};
  const parentId=parentOf?.(current.id);
  return parentId!=null&&rows.some(entry=>entry.id===parentId)?{select:parentId}:null;
 }
 return null;
}
