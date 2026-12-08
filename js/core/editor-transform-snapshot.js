// Editor gestures own only transform fields. Restore existing object references
// so cancellation cannot overwrite metadata or resurrect a replaced project.
const fields=['x','y','w','h','depth3d','elevation3d','rotation','rotationX3d','rotationZ3d','localMatrix3d','worldMatrix3d','matrixReference3d','_isoLift2d'];
export function captureEditorTransforms(entities,ids){
 const children=new Map();for(const o of entities){const rows=children.get(o.parentId)||[];rows.push(o.id);children.set(o.parentId,rows);}
 const selected=new Set(),pending=[...ids];
 while(pending.length){const id=pending.pop();if(selected.has(id))continue;selected.add(id);pending.push(...(children.get(id)||[]));}
 return entities.filter(o=>selected.has(o.id)).map(object=>({object,values:Object.fromEntries(fields.filter(k=>Object.hasOwn(object,k)).map(k=>[k,structuredClone(object[k])]))}));
}
export function restoreEditorTransforms(entities,snapshot){
 const existing=new Set(entities);
 for(const {object,values} of snapshot){if(!existing.has(object))continue;for(const key of fields){if(Object.hasOwn(values,key))object[key]=structuredClone(values[key]);else delete object[key];}}
}
