// Authoring transactions for the multi-object Inspector. Presentation reads use
// copies; a failed batch never writes its partially calculated transforms back.
import {localPose2d,snapshotPose2d,propagatePose2d,setLocalPose2d,usesRootMeshPivot3d,rootMeshInspectorPose3d,setLocalInspectorPose,setHierarchySize3d} from '../core/local-transform-editor.js';
import {updateEditorEntityHierarchy3d,decomposeTransformMatrix} from '../core/scene-graph-v2.js';
import {scaleBase,sizeOf} from '../core/transform-scale.js';
import {spritePivotUnit2d} from '../core/sprite-pivot-2d.js';
import {setInspectorValue,inspectValue} from '../core/inspector-model.js';
import {componentChoices,addObjectComponent,resetObjectComponent,removeObjectComponent,componentRemovalBlockers,validateEditorProperty} from '../core/component-definitions.js';

export const multipleTransformKeys=['x','y','w','h','depth3d','elevation3d','rotation','rotationX3d','rotationZ3d','localMatrix3d','worldMatrix3d','matrixReference3d','localSpace3d','socket3d'];
const dimensions=['w','h','depth3d'],rotations=['rotation','rotationX3d','rotationZ3d'],positions=['x','elevation3d','y'];
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const boneSocket=o=>o.socket3d?.enabled!==false&&o.socket3d?.targetId!=null&&o.socket3d?.bone?o.socket3d:null;
function copies(entities){return entities.map(o=>{
 const copy={...o};for(const key of ['localMatrix3d','worldMatrix3d','matrixReference3d'])if(Array.isArray(o[key]))copy[key]=[...o[key]];
 if(o.socket3d)copy.socket3d={...o.socket3d,offset:Array.isArray(o.socket3d.offset)?[...o.socket3d.offset]:o.socket3d.offset,rotationOffset:Array.isArray(o.socket3d.rotationOffset)?[...o.socket3d.rotationOffset]:o.socket3d.rotationOffset};
 return copy;
})}
function selection(entities,ids){
 const byId=new Map(entities.map(o=>[o.id,o]));if(byId.size!==entities.length)throw Error('IDs de GameObjects dupliqués.');
 const objects=[...new Set(ids)].map(id=>{const o=byId.get(id);if(!o)throw Error('GameObject absent : '+id);return o});
 if(!objects.length)throw Error('Sélection vide.');
 const depths=new Map();
 for(const object of objects){const chain=[],seen=new Set();let next=object;
  while(next&&!depths.has(next.id)){if(seen.has(next.id))throw Error('Parentage cyclique : '+object.name);seen.add(next.id);chain.push(next);next=byId.get(next.parentId)}
  let depth=next?depths.get(next.id):0;for(const o of chain.reverse())depths.set(o.id,++depth);
 }
 return {byId,objects:objects.sort((a,b)=>depths.get(a.id)-depths.get(b.id)||a.id-b.id)};
}
function validateTransforms(entities){
 for(const o of entities){
  for(const key of ['x','y','w','h','depth3d','elevation3d',...rotations])if(o[key]!==undefined&&(!Number.isFinite(o[key])||dimensions.includes(key)&&o[key]<=0))throw Error('Transform invalide : '+(o.name||o.id)+' · '+key);
  for(const key of ['localMatrix3d','worldMatrix3d','matrixReference3d'])if(o[key]!==undefined&&(!Array.isArray(o[key])||o[key].length!==16||!o[key].every(Number.isFinite)))throw Error('Matrice invalide : '+(o.name||o.id));
  if(boneSocket(o))for(const field of ['offset','rotationOffset'])if(o.socket3d[field]!==undefined&&(!Array.isArray(o.socket3d[field])||o.socket3d[field].length!==3||!o.socket3d[field].every(Number.isFinite)))throw Error('Décalage osseux invalide : '+(o.name||o.id));
 }
}
function viewsOf(entities,objects,mode){
 const byId=new Map(entities.map(o=>[o.id,o])),result=new Map();
 for(const o of objects){
  const parent=byId.get(o.parentId);let pose;
  if(mode==='2d')pose=localPose2d(o,parent);
  else if(!parent)pose=usesRootMeshPivot3d(o)?rootMeshInspectorPose3d(o):{x:o.x,y:o.y,elevation3d:o.elevation3d??0,...Object.fromEntries(rotations.map(key=>[key,o[key]??0]))};
  else{
   const matrix=o.localMatrix3d,trs=decomposeTransformMatrix(matrix);
   pose={x:matrix[12]*64,elevation3d:matrix[13],y:matrix[14]*64,rotationUnavailable:!trs};
   if(trs)Object.assign(pose,{rotationX3d:trs.rotation[0],rotation:-trs.rotation[1],rotationZ3d:trs.rotation[2]});
  }
  const view={id:o.id,name:o.name,...pose,w:sizeOf(o,'w'),h:sizeOf(o,'h'),...(mode==='3d'?{depth3d:sizeOf(o,'depth3d')}:{})},base=scaleBase(o,mode),parentBase=parent&&scaleBase(parent,mode);
  view.scale=Object.fromEntries(Object.keys(base).map(key=>[key,sizeOf(o,key)/base[key]/(mode==='2d'&&parent?sizeOf(parent,key)/parentBase[key]:1)]));
  const socket=mode==='3d'&&boneSocket(o);
  if(socket){for(const [i,key] of positions.entries())view[key]=(socket.offset?.[i]??0)*(key==='elevation3d'?1:64);
   if(socket.followRotation!==false){delete view.rotationUnavailable;for(const [i,key] of ['rotationX3d','rotation','rotationZ3d'].entries())view[key]=socket.rotationOffset?.[i]??0;}
  }
  result.set(o.id,view);
 }
 return result;
}
// Affine/Euler round trips introduce tiny numeric noise; that must not turn a
// uniform Transform edit into a mixed-value placeholder in the Inspector.
export function mixedMultipleTransformValue(views,path){
 const values=views.map(view=>inspectValue(view,path)),value=values[0];
 return {value,mixed:values.some(next=>typeof value==='number'&&typeof next==='number'?Math.abs(value-next)>1e-7:!Object.is(value,next))};
}
export function readMultipleTransforms(entities,ids,mode){
 if(!['2d','3d'].includes(mode))throw Error('Dimension invalide.');
 const work=copies(entities),{objects}=selection(work,ids);validateTransforms(work);
 if(mode==='3d')updateEditorEntityHierarchy3d(work);
 return viewsOf(work,objects,mode);
}
function affectedIds(entities,ids){
 const children=new Map();for(const o of entities){if(!children.has(o.parentId))children.set(o.parentId,[]);children.get(o.parentId).push(o.id)}
 const result=new Set(),pending=[...ids];while(pending.length){const id=pending.pop();if(result.has(id))continue;result.add(id);pending.push(...(children.get(id)||[]))}return result;
}
export function applyMultipleTransform(entities,ids,mode,path,value){
 if(!Number.isFinite(value)||!['2d','3d'].includes(mode))throw Error('Valeur de Transform invalide.');
 const scale=path.length===2&&path[0]==='scale',key=path.at(-1),allowed=mode==='3d'?[...positions,...rotations,...dimensions]:['x','y','rotation','w','h'];
 if(!(scale?dimensions.includes(key)&&!(mode==='2d'&&key==='depth3d'):path.length===1&&allowed.includes(key))||(scale||dimensions.includes(key))&&value<=0)throw Error('Propriété ou dimension de Transform invalide.');
 const work=copies(entities),{objects,byId}=selection(work,ids);validateTransforms(work);
 if(mode==='3d')updateEditorEntityHierarchy3d(work);
 const original=viewsOf(work,objects,mode),affected=affectedIds(work,ids);
 const children=new Map();for(const o of work){if(!children.has(o.parentId))children.set(o.parentId,[]);children.get(o.parentId).push(o)}
 const scopeFor=o=>{const rows=[],seen=new Set(),pending=[o];let parent=byId.get(o.parentId);while(parent&&!seen.has(parent.id)){seen.add(parent.id);rows.push(parent);parent=byId.get(parent.parentId)}while(pending.length){const next=pending.pop();if(seen.has(next.id))continue;seen.add(next.id);rows.push(next);pending.push(...(children.get(next.id)||[]))}return rows};
 if(objects.every(o=>Math.abs(inspectValue(original.get(o.id),path)-value)<1e-9))return false;
 for(const o of objects){
  const scope=scopeFor(o);
  const initial=original.get(o.id),socket=mode==='3d'&&boneSocket(o);
  if(socket&&(positions.includes(key)||rotations.includes(key)&&socket.followRotation!==false)){
   const field=positions.includes(key)?'offset':'rotationOffset',index=(field==='offset'?positions:['rotationX3d','rotation','rotationZ3d']).indexOf(key),vector=socket[field]?[...socket[field]]:[0,0,0];
   if(vector.length!==3||!vector.every(Number.isFinite))throw Error('Décalage osseux invalide : '+o.name);
   vector[index]=value/(field==='offset'&&key!=='elevation3d'?64:1);socket[field]=vector;continue;
  }
  if(scale||dimensions.includes(key)){
   const parent=byId.get(o.parentId),base=scaleBase(o,mode),parentBase=parent&&scaleBase(parent,mode);
   const size=scale?value*base[key]*(mode==='2d'&&parent?sizeOf(parent,key)/parentBase[key]:1):value;
   if(mode==='3d')setHierarchySize3d(scope,o,{[key]:size},{keepRootPivot:true});
   else{const before=snapshotPose2d(o),pivot=spritePivotUnit2d(o);o[key]=size;o.x=before.x-o.w*pivot.x;o.y=before.y-o.h*pivot.y;propagatePose2d(scope,o,before)}
  }else if(mode==='2d')setLocalPose2d(scope,o,{x:initial.x,y:initial.y,rotation:initial.rotation,[key]:value});
  else if(byId.has(o.parentId)){
   if(positions.includes(key)){
    // Translation can be edited without decomposing a sheared affine matrix.
    o.localMatrix3d=[...o.localMatrix3d];o.localMatrix3d[12+positions.indexOf(key)]=value/(key==='elevation3d'?1:64);updateEditorEntityHierarchy3d(scope);
   }else{
    if(initial.rotationUnavailable)throw Error('Rotation multiple indisponible pour une matrice avec cisaillement : '+o.name);
    setLocalInspectorPose(scope,o,mode,{...initial,[key]:value});
   }
  }else if(positions.includes(key)&&usesRootMeshPivot3d(o))setLocalInspectorPose(scope,o,mode,{...initial,[key]:value});
  else{o[key]=value;updateEditorEntityHierarchy3d(scope,{worldOverrideIds:new Set([o.id])})}
 }
 validateTransforms(work);
 const source=new Map(entities.map(o=>[o.id,o])),patches=[];
 for(const o of work)if(affected.has(o.id)){const target=source.get(o.id);for(const field of multipleTransformKeys)if(!same(target[field],o[field]))patches.push({target,field,value:o[field],present:Object.hasOwn(o,field)})}
 for(const patch of patches){if(patch.present)patch.target[patch.field]=patch.value;else delete patch.target[patch.field]}
 return patches.length>0;
}
export function applyMultipleScalar(objects,path,value,mode){
 const definition=componentChoices(mode).find(d=>d.id===path[0]),meta=path.length===2&&definition?.properties?.[path[1]];
 if(meta)value=validateEditorProperty(meta,value);
 if(['rigidbody2d','rigidbody3d'].includes(path[0])&&path[1]==='mass'&&value<=0)throw Error('La masse doit être positive.');
 if(objects.every(o=>Object.is(inspectValue(o,path),value)))return false;
 if(!setInspectorValue(objects,path,value))throw Error('Propriété incompatible avec la sélection.');
 return true;
}
export function applyMultipleComponent(objects,id,operation,mode){
 if(!objects.length||!['add','reset','remove'].includes(operation))throw Error('Opération de composant invalide.');
 const work=objects.map(o=>structuredClone(o));
 for(const o of work){
  if(operation==='add'&&o[id]!=null)continue;
  const ok=operation==='add'?addObjectComponent(o,id,mode):operation==='reset'?resetObjectComponent(o,id):removeObjectComponent(o,id);
  if(!ok){const blockers=operation==='remove'?componentRemovalBlockers(o,id):[];throw Error((o.name||'#'+o.id)+' : '+(blockers.length?'retrait bloqué par '+blockers.join(', '):'opération impossible sur '+id));}
 }
 const patches=[];work.forEach((o,index)=>{const target=objects[index];for(const field of new Set([...Object.keys(target),...Object.keys(o)]))if(!same(target[field],o[field]))patches.push({target,field,value:o[field],present:Object.hasOwn(o,field)})});
 for(const patch of patches){if(patch.present)patch.target[patch.field]=patch.value;else delete patch.target[patch.field]}
 return patches.length>0;
}
