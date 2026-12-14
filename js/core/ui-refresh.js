// ED.UI.02 — reactive Inspector / Hierarchy refresh helpers (pure, no import of editor state).

/**
 * Coalesces many requests made in the same task into one run in a microtask, before the browser can
 * paint or handle another event. `flush()` runs a pending refresh immediately (callers that must read the
 * DOM right after a change); `cancel()` drops it.
 */
export function createRefreshCoalescer(run,schedule=queueMicrotask){
 let pending=false,runs=0,requests=0;
 const execute=()=>{if(!pending)return;pending=false;runs++;run()};
 return {
  request(){requests++;if(pending)return;pending=true;schedule(execute)},
  flush(){execute()},
  cancel(){pending=false},
  get pending(){return pending},get runs(){return runs},get requests(){return requests}
 };
}

const FIELD='input,select,textarea';
/** What to put back after a rebuild: which field had the focus, its caret and the scroll offsets. */
export function captureInspectorFocus(root,active=root?.ownerDocument?.activeElement){
 const state={scrollTop:root.scrollTop,scrollLeft:root.scrollLeft,field:null};
 if(!active||!root.contains(active)||!active.matches?.(FIELD))return state;
 const fields=[...root.querySelectorAll(FIELD)],index=fields.indexOf(active);
 if(index<0)return state;
 let start=null,end=null,direction='none';
 try{start=active.selectionStart;end=active.selectionEnd;direction=active.selectionDirection||'none'}catch{}// number/select inputs have no caret
 state.field={index,tag:active.tagName,type:active.type||'',name:active.name||active.dataset?.field||'',start,end,direction,scrollLeft:active.scrollLeft||0};
 return state;
}
/** Restores focus, caret and scroll onto the rebuilt fields. Returns true when a field got its focus back. */
export function restoreInspectorFocus(root,saved){
 if(!saved)return false;
 root.scrollTop=saved.scrollTop;root.scrollLeft=saved.scrollLeft;
 const want=saved.field;if(!want)return false;
 const fields=[...root.querySelectorAll(FIELD)];
 // Prefer the same position; fall back to the same named field when the layout shifted.
 let target=fields[want.index];
 const same=node=>node&&node.tagName===want.tag&&(node.type||'')===want.type&&(!want.name||(node.name||node.dataset?.field||'')===want.name);
 if(!same(target))target=want.name?fields.find(same):null;
 if(!target||target.disabled||target.readOnly&&want.start===null)return false;
 target.focus({preventScroll:true});
 if(want.start!==null){try{const max=target.value.length;target.setSelectionRange(Math.min(want.start,max),Math.min(want.end,max),want.direction)}catch{}}
 if(want.scrollLeft)target.scrollLeft=want.scrollLeft;
 root.scrollTop=saved.scrollTop;// focus() may have scrolled
 return true;
}
