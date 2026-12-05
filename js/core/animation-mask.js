// Reusable transform masks. A more specific subtree wins over its ancestors,
// independently of row order; missing/ambiguous bones fail closed.
export function inspectTransformMask(mask,rig=null){
 if(!mask||mask.schema!=='warlike.avatar-mask.v1'||!Number.isFinite(mask.defaultWeight)||mask.defaultWeight<0||mask.defaultWeight>1||!Array.isArray(mask.transforms)||mask.transforms.length>128)return ['Masque de transformations invalide.'];
 const errors=[],seen=new Set(),counts=new Map();if(rig)for(const node of rig.nodes)counts.set(node.name,(counts.get(node.name)||0)+1);for(const row of mask.transforms){
  if(!row||typeof row.bone!=='string'||!row.bone||row.bone.length>160||!Number.isFinite(row.weight)||row.weight<0||row.weight>1||row.recursive!=null&&typeof row.recursive!=='boolean'||seen.has(row.bone)){errors.push('Os ou poids de masque invalide ou dupliqué.');continue}seen.add(row.bone);
  if(rig&&counts.get(row.bone)!==1)errors.push('Os du masque absent ou ambigu : '+row.bone);
 }return errors;
}
export function resolveTransformMask(mask,rig){
 const errors=[...inspectMaskHierarchy(rig),...inspectTransformMask(mask,rig)];if(errors.length)throw Error(errors.join(' '));
 // Resolve each inherited subtree weight once, even for unordered nodes.
 // Keep local-only overrides separate so children inherit the ancestor weight.
 const rows=new Map(mask.transforms.map(row=>[row.bone,row]));
 const inherited=new Array(rig.nodes.length),result=new Array(rig.nodes.length);
 for(let i=0;i<rig.nodes.length;i++){
  const pending=[];let current=i;
  while(current>=0&&inherited[current]===undefined){pending.push(current);current=rig.parents[current]}
  let weight=current<0?mask.defaultWeight:inherited[current];
  while(pending.length){
   const index=pending.pop(),row=rows.get(rig.nodes[index].name);
   if(row&&row.recursive!==false)weight=row.weight;
   inherited[index]=weight;result[index]=row?row.weight:weight;
  }
 }
 return result;
}
export const defaultTransformMask=()=>({schema:'warlike.avatar-mask.v1',defaultWeight:1,transforms:[]});

// Validate a mask's hierarchy even when an explicit row would hide a bad parent.
export function inspectMaskHierarchy(rig){
 const nodes=rig?.nodes,parents=rig?.parents;
 if(!Array.isArray(nodes)||!parents||parents.length!==nodes.length)return ['Hiérarchie du masque invalide.'];
 for(let i=0;i<nodes.length;i++){
  const p=parents[i];if(!Number.isInteger(p)||p< -1||p>=nodes.length||p===i)return ['Parent du masque invalide.'];
 }
 const done=new Set();
 for(let i=0;i<nodes.length;i++){
  const visited=new Set();let p=i;
  while(p>=0&&!done.has(p)){
   if(visited.has(p))return ['Hiérarchie du masque cyclique.'];
   visited.add(p);p=parents[p];
  }
  for(const j of visited)done.add(j);
 }
 return [];
}
