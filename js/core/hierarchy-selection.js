// Hierarchy selection by click, as in Unity: plain click = this object only; Ctrl / Cmd = add or remove
// it; Shift = every row from the anchor (the last object clicked without Shift) to this one, in the order
// shown; Ctrl / Cmd + Shift = that range added to the selection. Pure: the view gives the rows' ids.
let anchor=null;
export function hierarchyClickSelection(selected,id,visible,{toggle=false,range=false}={}){
 const current=Array.isArray(selected)?selected:[];
 if(range){
  const from=visible.indexOf(anchor??current.at(-1)),to=visible.indexOf(id);
  if(from>=0&&to>=0){const span=visible.slice(Math.min(from,to),Math.max(from,to)+1);return toggle?[...new Set([...current,...span])]:span}
 }
 anchor=id;
 if(toggle)return current.includes(id)?current.filter(x=>x!==id):[...current,id];
 return [id];
}
export function resetHierarchyAnchor(){anchor=null}
