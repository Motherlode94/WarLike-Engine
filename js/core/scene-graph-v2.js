import {glbVisualScale3d} from './glb-visual-transform-3d.js';
import {rotationQuaternion3d} from './collider-3d.js';
import {remapEntityReferences} from './scene-instance.js';
import {multiplyMatrix4Math,invertMatrix4Math} from './math-kernel.js';
// WarLike Core V2 — independent, versioned scene graph. No browser dependency.
const clone=value=>structuredClone(value);
const finite=n=>typeof n==='number'&&Number.isFinite(n);
const vector=(input,defaultValue)=>Array.isArray(input)&&input.length===3&&input.every(finite)?[...input]:[...defaultValue];
export function createScene(name='Untitled'){
 return {schema:'warlike.scene.v2',rotationOrder:ROTATION_ORDER_3D,id:'scene-'+crypto.randomUUID(),name,objects:[]};
}
export function createGameObject(name='GameObject',id=crypto.randomUUID()){
 return {id,name,parentId:null,active:true,components:[
  {type:'Transform',position:[0,0,0],rotation:[0,0,0],scale:[1,1,1]}
 ]};
}
export function addGameObject(scene,object,parentId=null){
 if(!scene?.objects||!object?.id||scene.objects.some(o=>o.id===object.id))throw Error('GameObject invalide ou identifiant en double');
 if(parentId!==null&&!scene.objects.some(o=>o.id===parentId))throw Error('Parent introuvable');
 object.parentId=parentId;scene.objects.push(object);return object;
}
export function addComponent(object,component){
 if(!object?.components||!component?.type||typeof component.type!=='string')throw Error('Composant invalide');
 if(component.type==='Transform'&&object.components.some(c=>c.type==='Transform'))throw Error('Transform unique par GameObject');
 const entry=clone(component);object.components.push(entry);return entry;
}
// Column-major affine Matrix4 (metres, Euler degrees composed Y · X · Z) for the canonical
// scene graph. Matrix overrides preserve affine shear after Keep World reparent.
export const identityMatrix4=()=>[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];
export function multiplyMatrix4(a,b){
 try{return multiplyMatrix4Math(a,b)}catch{throw Error('Matrices invalides')}
}
export function invertMatrix4(input){
 try{return invertMatrix4Math(input)}catch{throw Error('Transform parent non inversible (échelle nulle ou matrice singulière)')}
}
// Rotation order of the three angles: Y · X · Z, the order of the renderer, the physics, the cameras and the scripts
// (rotationQuaternion3d, Unity). Until MAN.02 the hierarchy alone composed X · Y · Z: the children of a parent turned
// about two axes were drawn away from it. 'XYZ' only reads what was saved before (syncAffineReference3d, scenes
// without `rotationOrder`).
export const ROTATION_ORDER_3D='YXZ';
export function composeTransformMatrix(position=[0,0,0],rotation=[0,0,0],scale=[1,1,1],order=ROTATION_ORDER_3D){
 if(![position,rotation,scale].every(v=>Array.isArray(v)&&v.length===3&&v.every(finite)))throw Error('Transform TRS invalide');
 const [x,y,z]=rotation.map(v=>v*Math.PI/360),cx=Math.cos(x),sx=Math.sin(x),cy=Math.cos(y),sy=Math.sin(y),cz=Math.cos(z),sz=Math.sin(z);
 const s=order==='XYZ'?1:-1,qx=sx*cy*cz+cx*sy*sz,qy=cx*sy*cz-sx*cy*sz,qz=cx*cy*sz+s*sx*sy*cz,qw=cx*cy*cz-s*sx*sy*sz;
 const x2=qx*2,y2=qy*2,z2=qz*2,xx=qx*x2,xy=qx*y2,xz=qx*z2,yy=qy*y2,yz=qy*z2,zz=qz*z2,wx=qw*x2,wy=qw*y2,wz=qw*z2;
 return [
  (1-yy-zz)*scale[0],(xy+wz)*scale[0],(xz-wy)*scale[0],0,
  (xy-wz)*scale[1],(1-xx-zz)*scale[1],(yz+wx)*scale[1],0,
  (xz+wy)*scale[2],(yz-wx)*scale[2],(1-xx-yy)*scale[2],0,
  ...position,1
 ];
}
export function decomposeTransformMatrix(m,order=ROTATION_ORDER_3D){
 if(!Array.isArray(m)||m.length!==16||!m.every(finite))throw Error('Matrice de transformation invalide');
 const position=[m[12],m[13],m[14]],scale=[Math.hypot(m[0],m[1],m[2]),Math.hypot(m[4],m[5],m[6]),Math.hypot(m[8],m[9],m[10])];
 if(scale.some(v=>v<1e-10))return null;
 const determinant=m[0]*(m[5]*m[10]-m[6]*m[9])-m[4]*(m[1]*m[10]-m[2]*m[9])+m[8]*(m[1]*m[6]-m[2]*m[5]);
 if(determinant<0)scale[0]=-scale[0];
 const a=m.map((v,i)=>i<12?v/scale[Math.floor(i/4)]:v);
 let x,y,z;
 if(order==='XYZ'){
  const free=Math.abs(a[8])<.9999999;y=Math.asin(Math.max(-1,Math.min(1,a[8])));
  x=free?Math.atan2(-a[9],a[10]):Math.atan2(a[6],a[5]);z=free?Math.atan2(-a[4],a[0]):0;
 }else{
  // Looking straight up or down (X = ±90°), Y and Z turn about the same axis: Z is given as 0.
  const flat=Math.hypot(a[1],a[5]),free=flat>1e-7;x=Math.atan2(-a[9],flat);
  y=free?Math.atan2(a[8],a[10]):Math.atan2(-a[2],a[0]);z=free?Math.atan2(a[1],a[5]):0;
 }
 // Rounded at 1e-11°: a quarter turn is given back as 90, not 89.99999999999999.
 const rotation=[x,y,z].map(v=>Math.round(v*180/Math.PI*1e11)/1e11),reconstructed=composeTransformMatrix(position,rotation,scale,order);
 if(reconstructed.some((v,i)=>Math.abs(v-m[i])>1e-7*Math.max(1,Math.abs(m[i]))))return null;
 return {position,rotation,scale};
}
/** Rotation order of a canonical scene; a scene saved before MAN.02 has no `rotationOrder`. */
export const sceneRotationOrder3d=scene=>scene?.rotationOrder===ROTATION_ORDER_3D?ROTATION_ORDER_3D:'XYZ';
export const localTransformMatrix=(object,order=ROTATION_ORDER_3D)=>{
 const t=object?.components?.find(c=>c.type==='Transform');
 if(!t)throw Error('Transform requis');
 if(t.matrix!==undefined){
  if(!Array.isArray(t.matrix)||t.matrix.length!==16||!t.matrix.every(finite))throw Error('Matrice affine invalide');
  return [...t.matrix];
 }
 return composeTransformMatrix(t.position,t.rotation,t.scale,order);
};
export function worldTransformMatrices(scene){
 const errors=validateScene(scene);if(errors.length)throw Error(errors.join('; '));
 const byId=new Map(scene.objects.map(o=>[o.id,o])),cache=new Map(),order=sceneRotationOrder3d(scene);
 const compute=id=>{
  if(cache.has(id))return cache.get(id);
  const o=byId.get(id);if(!o)throw Error('GameObject absent');
  const local=localTransformMatrix(o,order),parent=o.parentId===null||o.parentId===undefined?null:compute(o.parentId);
  const world=parent?multiplyMatrix4(parent,local):local;
  cache.set(id,world);return world;
 };
 for(const o of scene.objects)compute(o.id);
 return cache;
}
export function setLocalTransform(scene,id,{position,rotation,scale}){
 const object=scene.objects.find(o=>o.id===id);if(!object)throw Error('GameObject introuvable');
 const t=object.components.find(c=>c.type==='Transform');
 const next={position:position??t.position,rotation:rotation??t.rotation,scale:scale??t.scale};
 const m=composeTransformMatrix(next.position,next.rotation,next.scale,sceneRotationOrder3d(scene));
 if(next.scale.some(v=>Math.abs(v)<1e-10))throw Error('Échelle nulle interdite');
 Object.assign(t,next);delete t.matrix;delete t.matrixMode;
 return m;
}
export function reparent(scene,id,parentId,{keepWorld=true}={}){
 const object=scene.objects.find(o=>o.id===id);
 if(!object||parentId!==null&&!scene.objects.some(o=>o.id===parentId))throw Error('Objet ou parent inconnu');
 let next=parentId;const seen=new Set([id]);
 while(next!==null){if(seen.has(next))throw Error('Parentage cyclique');seen.add(next);next=scene.objects.find(o=>o.id===next)?.parentId??null}
 if((object.parentId??null)===(parentId??null))return object;
 let local=null;
 if(keepWorld){
  const worlds=worldTransformMatrices(scene);
  local=parentId===null?[...worlds.get(id)]:multiplyMatrix4(invertMatrix4(worlds.get(parentId)),worlds.get(id));
  const decomposition=decomposeTransformMatrix(local,sceneRotationOrder3d(scene));
  const t=object.components.find(c=>c.type==='Transform');
  if(decomposition){Object.assign(t,decomposition);delete t.matrix;delete t.matrixMode}
  else{t.matrix=local;t.matrixMode='affine';t.position=[local[12],local[13],local[14]]}
 }
 object.parentId=parentId;return object;
}

export function validateScene(scene){
 const errors=[];if(scene?.schema!=='warlike.scene.v2'||!Array.isArray(scene.objects))return ['Schéma de scène invalide'];
 const ids=new Set();
 for(const object of scene.objects){
  if(!object||typeof object.id!=='string'||!object.id||ids.has(object.id)){errors.push('ID manquant ou dupliqué');continue}
  ids.add(object.id);
  if(!Array.isArray(object.components)||object.components.filter(c=>c?.type==='Transform').length!==1){errors.push(object.id+': Transform requis et unique');continue}
  const t=object.components.find(c=>c.type==='Transform');
  for(const field of ['position','rotation','scale'])if(!Array.isArray(t[field])||t[field].length!==3||!t[field].every(finite))errors.push(object.id+': '+field+' invalide');
  if(Array.isArray(t.scale)&&t.scale.some(n=>n===0))errors.push(object.id+': échelle nulle');
  if(t.matrix!==undefined&&(!Array.isArray(t.matrix)||t.matrix.length!==16||!t.matrix.every(finite)))errors.push(object.id+': matrice affine invalide');
 }
 for(const object of scene.objects){
  if(!object?.id||!ids.has(object.id))continue;
  if(object.parentId!==null&&object.parentId!==undefined&&!ids.has(object.parentId))errors.push(object.id+': parent absent');
  const visited=new Set([object.id]);let parent=object.parentId;
  while(parent!==null&&parent!==undefined){if(visited.has(parent)){errors.push(object.id+': cycle de parentage');break}visited.add(parent);parent=scene.objects.find(o=>o.id===parent)?.parentId}
 }
 return errors;
}
export function serializeScene(scene){const errors=validateScene(scene);if(errors.length)throw Error(errors.join('; '));return JSON.stringify(scene,null,2)}
export function deserializeScene(json){const scene=JSON.parse(json);const errors=validateScene(scene);if(errors.length)throw Error(errors.join('; '));return clone(scene)}
export function duplicateGameObject(scene,id){
 const original=scene.objects.find(o=>o.id===id);if(!original)throw Error('GameObject introuvable');
 const copy=clone(original);copy.id=crypto.randomUUID();copy.name+=' Copy';if(copy.sourceEntityId!==undefined){copy.sourceEntityId=Math.max(0,...scene.objects.map(o=>o.sourceEntityId||0))+1;const legacy=copy.components.find(c=>c.type==='LegacyEntity');if(legacy?.data)legacy.data.id=copy.sourceEntityId;}scene.objects.push(copy);return copy;
}
export function removeGameObject(scene,id){
 const removed=new Set([id]);let size;
 do{size=removed.size;for(const object of scene.objects)if(removed.has(object.parentId))removed.add(object.id)}while(size!==removed.size);
 scene.objects=scene.objects.filter(o=>!removed.has(o.id));return removed.size;
}

// Hierarchy operations also support the legacy editor entity format.
// parentId only; children are derived. Does not mutate incoming collections.
export function hierarchyIndex(entities){
 const byId=new Map(entities.map(o=>[o.id,o])),children=new Map([[null,[]]]);
 for(const item of entities){
  const parent=byId.has(item.parentId)&&item.parentId!==item.id?item.parentId:null;
  if(!children.has(parent))children.set(parent,[]);
  children.get(parent).push(item);
 }
 return {byId,children};
}
export function descendants(entities,id){
 const {children,byId}=hierarchyIndex(entities);
 if(!byId.has(id))return new Set();
 const seen=new Set(),stack=[id];
 while(stack.length){
  const next=stack.pop();
  if(seen.has(next))continue;
  seen.add(next);
  for(const item of children.get(next)||[])stack.push(item.id);
 }
 return seen;
}
export function validateReparent(entities,id,parentId){
 const {byId}=hierarchyIndex(entities);
 if(!byId.has(id))throw Error('GameObject introuvable');
 if(parentId===id)throw Error('Un objet ne peut pas être son propre parent');
 if(parentId!==null&&!byId.has(parentId))throw Error('Parent inexistant');
 if(parentId!==null&&descendants(entities,id).has(parentId))throw Error('Parentage cyclique interdit');
 return true;
}
export function reparentEntities(entities,id,parentId){
 validateReparent(entities,id,parentId);
 return entities.map(o=>o.id===id?{...o,parentId}:o);
}
export function deleteEntitySubtrees(entities,ids){
 const removed=new Set();
 for(const id of ids)for(const child of descendants(entities,id))removed.add(child);
 // Junctions depend on every source road, independently of hierarchy parenting.
 // Iterate to closure because a removed junction can itself own a road subtree.
 let changed=true;
 while(changed){
  changed=false;
  const removedRoads=new Set(entities.filter(o=>removed.has(o.id)&&o.roadSpline).map(o=>o.id));
  for(const o of entities){
   if(removed.has(o.id)||!Array.isArray(o.roadJunction3d?.roadIds)||!o.roadJunction3d.roadIds.some(id=>removedRoads.has(id)))continue;
   for(const child of descendants(entities,o.id))removed.add(child);
   changed=true;
  }
 }
 return {entities:entities.filter(o=>!removed.has(o.id)),removed};
}
// Unity naming for duplicates: "Cube" -> "Cube (1)", "Cube (1)" -> "Cube (2)",
// always the next number not already used by an object of the same base name.
// `used` (one Map per batch) keeps the last number of each name: names are only added, the search never starts again.
export function unityDuplicateName(name,taken,used=null){
 const base=String(name??'GameObject').replace(/\s\(\d+\)$/,'');
 let n=used?.get(base)||1;while(taken.has(base+' ('+n+')'))n++;used?.set(base,n);
 return base+' ('+n+')';
}
/**
 * What a copy of these objects is made of: the chosen roots (an object inside another chosen one is not a root), their
 * children, and what is attached to them by a Bone or Sprite Socket (the weapon in a hand), wherever it is in the hierarchy.
 */
export function copiedObjects(entities,ids){
 const {byId,children}=hierarchyIndex(entities),chosen=new Set(ids.filter(id=>byId.has(id)));
 const roots=[...chosen].filter(id=>{const seen=new Set([id]);for(let p=byId.get(id).parentId;p!=null&&byId.has(p)&&!seen.has(p);p=byId.get(p).parentId){if(chosen.has(p))return false;seen.add(p)}return true});
 const attached=new Map();for(const o of entities)for(const socket of [o.socket3d,o.socket2d])if(socket?.targetId!=null){if(!attached.has(socket.targetId))attached.set(socket.targetId,[]);attached.get(socket.targetId).push(o)}
 const all=new Set(),todo=[...roots];while(todo.length){const id=todo.pop();if(all.has(id))continue;all.add(id);for(const list of [children.get(id),attached.get(id)])if(list)for(const o of list)todo.push(o.id)}
 return {roots,all};
}
/** An independent copy: every reference to an object copied with it follows, any other reference (a Manager…) is kept. */
export function relinkCopy(copy,idMap){
 const {id,parentId}=copy,out=remapEntityReferences(copy,idMap);Object.assign(out,{id,parentId});
 delete out.sceneObjectId; // identity of the original in the scene file: two objects cannot share it
 // A copied prefab instance is an instance of its own; a piece copied out of an instance is no longer part of it.
 if(copy.prefabInstanceRootId!=null||copy.prefabLinks){
  const links=(copy.prefabLinks||[]).filter(l=>idMap.has(l.rootId)).map(l=>({...l,rootId:idMap.get(l.rootId)}));
  if(links.length){const closest=links.at(-1);Object.assign(out,{prefabLinks:links,prefabSourceId:closest.prefabId,prefabNodeKey:closest.nodeKey,prefabInstanceRootId:closest.rootId})}
  else if(idMap.has(copy.prefabInstanceRootId))out.prefabInstanceRootId=idMap.get(copy.prefabInstanceRootId);
  else for(const field of ['prefabSourceId','prefabNodeKey','prefabInstanceRootId','prefabLinks','prefabOverrides'])delete out[field];
 }
 return out;
}
export function duplicateEntitySubtrees(entities,ids,nextId,{offset=24}={}){
 const {roots:chosen,all}=copiedObjects(entities,ids),roots={includes:id=>top.has(id)},top=new Set(chosen);
 const idMap=new Map(),used=new Map();let serial=nextId;for(const o of entities)if(o.id>=serial)serial=o.id+1;
 const taken=new Set(entities.map(o=>o.name));
 for(const o of entities)if(all.has(o.id))idMap.set(o.id,serial++);
 const copies=entities.filter(o=>all.has(o.id)).map(o=>{
  const clone=structuredClone(o);
  clone.id=idMap.get(o.id);
  // Roots get Unity's numbered name; children keep their names, like Unity.
  if(roots.includes(o.id)){clone.name=unityDuplicateName(o.name,taken,used);taken.add(clone.name)}
  clone.parentId=idMap.get(o.parentId)??(o.parentId??null);
  // An object held by a character that is copied with it is held by the copy, not by the original.
  for(const socket of [clone.socket3d,clone.socket2d])if(socket&&idMap.has(socket.targetId))socket.targetId=idMap.get(socket.targetId);
  if(roots.includes(o.id)){if(Number.isFinite(clone.x))clone.x+=offset;if(Number.isFinite(clone.y))clone.y+=offset;}
  return clone;
 });
 return {entities:[...entities,...copies.map(copy=>relinkCopy(copy,idMap))],selected:chosen.map(id=>idMap.get(id)),nextId:serial};
}

// WebGL affine bridge. Keep in canonical scene graph so packaged editor runtimes include it.
// Affine bridge between canonical (column-major) scene matrices and the
// existing WebGL renderer. Legacy geometry already has a world-space origin;
// the correction converts that reference pose into its exact affine pose.
const finiteMatrix=m=>Array.isArray(m)&&m.length===16&&m.every(Number.isFinite);
export const hasAffinePose=o=>finiteMatrix(o?.worldMatrix3d)&&finiteMatrix(o?.matrixReference3d);
// Negative zero is a number like any other, but JSON drops its sign. The Play
// snapshot, the project file and the saves are JSON: a child left at `-0` here
// would differ from the same scene once reloaded (the editor and the tests
// compare both). Everything the hierarchy writes back is therefore normalised:
// `v+0` turns -0 into 0 and changes nothing else.
const positiveZeros=matrix=>{for(let i=0;i<matrix.length;i++)matrix[i]+=0;return matrix};
// The renderer asks for these several times per object and per pass, and most objects do not move between two images:
// the last result is kept with the numbers it came from (compared, not assumed), and shared frozen.
/** @type {WeakMap<object,{world:number[],reference:number[],value:number[]}>} */
const corrections=new WeakMap();
const sameMatrix=(a,b)=>{for(let i=0;i<16;i++)if(a[i]!==b[i])return false;return true};
export function affineCorrection3d(o){
 const world=o?.worldMatrix3d,reference=o?.matrixReference3d;
 const kept=o&&typeof o==='object'?corrections.get(o):null;
 if(kept&&Array.isArray(world)&&Array.isArray(reference)&&world.length===16&&reference.length===16&&sameMatrix(world,kept.world)&&sameMatrix(reference,kept.reference))return kept.value;
 if(!hasAffinePose(o))return null;
 const value=Object.freeze(multiplyMatrix4(world,invertMatrix4(reference)));
 corrections.set(o,{world:[...world],reference:[...reference],value});return value;
}
/** @type {WeakMap<object,number[]>} */
const normals=new WeakMap();
export function normalMatrix3d(m){
 const kept=m&&typeof m==='object'?normals.get(m):null;if(kept)return kept;
 if(!finiteMatrix(m))throw Error('Matrice affine invalide');
 const inv=invertMatrix4(m);
 // Column-major inverse-transpose of linear 3x3.
 const normal=[inv[0],inv[4],inv[8],inv[1],inv[5],inv[9],inv[2],inv[6],inv[10]];
 if(Object.isFrozen(m))normals.set(m,Object.freeze(normal));
 return normal;
}
export function legacyReferenceMatrix3d(o,order=ROTATION_ORDER_3D){
 return positiveZeros(composeTransformMatrix([
  (Number(o.x)||0)/64,Number(o.elevation3d)||0,(Number(o.y)||0)/64
 ],[Number(o.rotationX3d)||0,-(Number(o.rotation)||0),Number(o.rotationZ3d)||0],[1,1,1],order));
}
// Moving the editor gizmo must not discard authored affine shear.
// This updates the world matrix with an exact delta in the editor's world frame.
export function moveAffinePose3d(o,delta){
 if(!hasAffinePose(o))return false;
 if(!Array.isArray(delta)||delta.length!==3||!delta.every(Number.isFinite))throw Error('Déplacement 3D invalide');
 const world=[...o.worldMatrix3d];for(let axis=0;axis<3;axis++)world[12+axis]+=delta[axis];
 o.worldMatrix3d=world;return true;
}
// Kinematic/dynamic physics cannot represent shear in rigid body orientations.
// Keep the visual affine matrix intact, moving its origin along with the body.
export function followPhysicsPosition3d(o,newPosition,oldPosition){
 if(!hasAffinePose(o))return false;
 if(![newPosition,oldPosition].every(p=>Array.isArray(p)&&p.length===3&&p.every(Number.isFinite)))throw Error('Position physique invalide');
 return moveAffinePose3d(o,newPosition.map((n,i)=>n-oldPosition[i]));
}

export function updateAffineEditorPose3d(o,previousWorld=o.worldMatrix3d,previousReference=o.matrixReference3d){
 if(!Array.isArray(previousWorld)||previousWorld.length!==16||!previousWorld.every(finite)||!Array.isArray(previousReference)||previousReference.length!==16||!previousReference.every(finite))return false;
 const reference=legacyReferenceMatrix3d(o);
 const change=multiplyMatrix4(reference,invertMatrix4(previousReference));
 o.worldMatrix3d=positiveZeros(multiplyMatrix4(change,previousWorld));
 o.matrixReference3d=reference;
 return true;
}

/**
 * Bring the matrices of an object up to its x / y / elevation / rotation fields, written directly by the Inspector,
 * scripts, physics or animation. Returns true when they were behind.
 * Matrices saved before MAN.02 have their reference in the X · Y · Z order: they are converted once so that the object
 * stays exactly where it was drawn (its correction, world · reference⁻¹, is the same before and after).
 * The physics calls it before the hierarchy of the same frame: the move is kept in worldMoved3d until the hierarchy has
 * turned it into a local matrix. Without it a child (a NavMeshAgent under a group) was put back in place every frame.
 */
const worldMoved3d=new WeakSet();
export function syncAffineReference3d(o){
 if(!hasAffinePose(o))return false;
 const reference=legacyReferenceMatrix3d(o),behind=m=>m.some((v,i)=>Math.abs(v-o.matrixReference3d[i])>1e-8);
 if(!behind(reference))return false;
 if(!behind(legacyReferenceMatrix3d(o,'XYZ'))){
  o.worldMatrix3d=positiveZeros(multiplyMatrix4(affineCorrection3d(o),reference));o.matrixReference3d=reference;worldMoved3d.add(o);return true;
 }
 const moved=updateAffineEditorPose3d(o,[...o.worldMatrix3d],[...o.matrixReference3d]);
 if(moved)worldMoved3d.add(o);
 return moved;
}

// ---- Pivot frames (Unity's transform) --------------------------------------------------------------------------------
// An object's world matrix is built at x/elevation/y with its rotation (legacyReferenceMatrix3d), while the renderer draws
// it around its centre: x + w/2, elevation + h/2, y + depth/2, turning about that centre. Unity's transform is that pivot.
// A child must follow the pivot of its parent: rotating a large table about its centre keeps the cup that stands on it
// in place, scaling it keeps the cup's relative place. Local matrices are therefore expressed between pivot frames:
// F = W · T(R⁻¹·h), with h the half size (axis-aligned, as the renderer offsets it) and R the rotation of W.
const halfSize3d=o=>[(Number(o.w??32)||0)/128,(Number(o.h??32)||0)/128,(Number(o.depth3d??o.h??32)||0)/128];
// Linear part of m applied to R⁻¹·h (R: m's rotation, columns normalised): the pivot's offset from m's origin, scale included.
function pivotShift3d(m,o){
 const h=halfSize3d(o),cols=[0,4,8].map(i=>[m[i],m[i+1],m[i+2]]);
 const local=cols.map(c=>{const l=Math.hypot(c[0],c[1],c[2])||1;return (c[0]*h[0]+c[1]*h[1]+c[2]*h[2])/l});
 return [0,1,2].map(r=>m[r]*local[0]+m[r+4]*local[1]+m[r+8]*local[2]);
}
/** The pivot frame of an object whose world matrix is `m`. */
export function pivotFrame3d(m,o){const s=pivotShift3d(m,o),f=[...m];f[12]+=s[0];f[13]+=s[1];f[14]+=s[2];return f}
/** The world matrix of an object whose pivot frame is `f`. */
export function worldFromPivotFrame3d(f,o){const s=pivotShift3d(f,o),m=[...f];m[12]-=s[0];m[13]-=s[1];m[14]-=s[2];return m}

// Sync the legacy editor's world-space coordinates with canonical parent/child
// matrices. A child's localMatrix3d is authoritative after its first attach.
// Physics-driven dynamic children remain world-authoritative during Play.
// What the last calculation left on each object. An object that differs was moved since, whoever moved it: script,
// physics, agent, animation, JavaScript, Inspector. Only its branch has to be calculated again.
const hierarchyPose=['x','y','elevation3d','rotation','rotationX3d','rotationZ3d','w','h','depth3d','parentId','worldMatrix3d','matrixReference3d','localMatrix3d','localSpace3d'];
/** @type {WeakMap<object,any[]>} */
const calculatedPoses=new WeakMap();
const keepHierarchyPose3d=o=>{let kept=calculatedPoses.get(o);if(!kept)calculatedPoses.set(o,kept=new Array(hierarchyPose.length));for(let i=0;i<hierarchyPose.length;i++)kept[i]=o[hierarchyPose[i]]};
/** Was this object moved since the hierarchy was last calculated (or never calculated)? @param {any} o */
export function movedSinceHierarchy3d(o){
 const kept=calculatedPoses.get(o);if(!kept)return true;
 for(let i=0;i<hierarchyPose.length;i++)if(o[hierarchyPose[i]]!==kept[i])return true;
 return worldMoved3d.has(o);
}
const LOCAL_SPACE_3D='pivot-yxz';
export function updateEditorEntityHierarchy3d(entities,{physicsOwnsDynamics=false,worldOverrideIds=null}={}){
 if(!Array.isArray(entities))throw Error('Entités invalides');
 const byId=new Map(entities.map(o=>[o.id,o])),cache=new Map(),visiting=new Set();
 const calculate=id=>{
  if(cache.has(id))return cache.get(id);
  const o=byId.get(id);if(!o)throw Error('GameObject absent');
  if(visiting.has(id))throw Error('Cycle de parentage 3D');
  visiting.add(id);
  const parent=o.parentId!==null&&o.parentId!==undefined?byId.get(o.parentId):null;
  const parentWorld=parent?calculate(parent.id):null;
  const reference=legacyReferenceMatrix3d(o);
  // Inspector, scripts and legacy controllers may mutate x/y/rotation directly.
  // Convert those world-space edits into an affine delta before propagating.
  syncAffineReference3d(o);const externalEdit=worldMoved3d.delete(o);
  // Articulation Body links are simulated bodies too (the immovable root excepted).
  const articulated=!!o.articulationBody&&o.articulationBody.enabled!==false&&o.articulationBody.immovable!==true
   // A Wheel Collider object is placed by its vehicle (suspension, steering, spin).
   ||!!o.wheelCollider&&o.wheelCollider.enabled!==false;
  const worldDriven=externalEdit||(physicsOwnsDynamics&&(o.rigidbody3d?.enabled&&!o.rigidbody3d.kinematic||articulated))||worldOverrideIds?.has(o.id);
  let world;
  if(parentWorld){
   // Local matrix between the parent's and the child's pivot frames (LOCAL_SPACE_3D). A local matrix saved before
   // (between corners, no marker; or 'pivot', parent turned in the X · Y · Z order) is computed again from the saved world pose: nothing moves, once (idempotent).
   const parentFrame=pivotFrame3d(parentWorld,parent);
   if(worldDriven||!Array.isArray(o.localMatrix3d)||o.localSpace3d!==LOCAL_SPACE_3D){
    const absolute=hasAffinePose(o)?o.worldMatrix3d:reference;
    o.localMatrix3d=positiveZeros(multiplyMatrix4(invertMatrix4(parentFrame),pivotFrame3d(absolute,o)));o.localSpace3d=LOCAL_SPACE_3D;
    world=positiveZeros([...absolute]);
   }else{
    if(o.localMatrix3d.length!==16||!o.localMatrix3d.every(finite))throw Error('Transformation locale de '+o.name+' invalide');
    world=positiveZeros(worldFromPivotFrame3d(multiplyMatrix4(parentFrame,o.localMatrix3d),o));
   }
   const pose=decomposeTransformMatrix(world);
   o.x=world[12]*64+0;o.elevation3d=world[13]+0;o.y=world[14]*64+0;
   // `0-yaw`, not `-yaw`: a yaw of 0 used to leave the child at -0.
   if(pose){o.rotation=0-pose.rotation[1];o.rotationX3d=pose.rotation[0]+0;o.rotationZ3d=pose.rotation[2]+0}
   o.worldMatrix3d=world;
   o.matrixReference3d=legacyReferenceMatrix3d(o);
  }else{
   // Root poses still follow existing editor controls.
   if(o.localMatrix3d!==undefined)delete o.localMatrix3d;
   if(o.localSpace3d!==undefined)delete o.localSpace3d;
   world=hasAffinePose(o)?o.worldMatrix3d:reference;
  }
  keepHierarchyPose3d(o);
  cache.set(id,world);visiting.delete(id);return world;
 };
 for(const o of entities)calculate(o.id);
 return cache;
}

// A newly authored child must have its legacy affine fields before history, save or Play
// can observe it. Resolve only its ancestor chain, on copies: never rewrite siblings
// or other authored objects, and do not wait for a renderer frame.
export function initializeEditorChildHierarchy3d(entities,child){
 if(child.parentId==null)return child;
 const byId=new Map(entities.map(o=>[o.id,o])),chain=[child],seen=new Set([child.id]);
 for(let id=child.parentId;id!=null;){
  if(seen.has(id))throw Error('Cycle de parentage 3D');
  const parent=byId.get(id);if(!parent)break;
  seen.add(id);chain.push(structuredClone(parent));id=parent.parentId;
 }
 updateEditorEntityHierarchy3d(chain);
 return child;
}

// Snap in world metres. Keep one quantization implementation for project-drop
// placement, gizmos and Inspector editing.
export function snap3d(value,step=0){
 if(!Number.isFinite(value)||!Number.isFinite(step)||step<0)throw Error('Valeur de snapping invalide');
 return step>0?Math.round(value/step)*step:value;
}
// Minimum signed support along the contacted plane, using the same rotation as WebGL.
export function placementSupport3d(entity,normal,{box,parts,normalizedSize}={}){
 const b=box||{w:(Number(entity.w)||64)/64,h:(Number(entity.h)||64)/64,d:(Number(entity.depth3d??entity.h)||64)/64};
 const q=rotationQuaternion3d(entity),len=Math.hypot(...normal),n=normal.map(x=>x/len);
 // Rotate normal into object space; project vertices without allocating per vertex.
 const r={x:-q.x,y:-q.y,z:-q.z,w:q.w},t=[2*(r.y*n[2]-r.z*n[1]),2*(r.z*n[0]-r.x*n[2]),2*(r.x*n[1]-r.y*n[0])];
 const local=[n[0]+r.w*t[0]+r.y*t[2]-r.z*t[1],n[1]+r.w*t[1]+r.z*t[0]-r.x*t[2],n[2]+r.w*t[2]+r.x*t[1]-r.y*t[0]];
 let minimum=Infinity;
 if(parts?.length&&normalizedSize?.length===3&&normalizedSize.every(v=>Number.isFinite(v)&&v>=0)&&normalizedSize.some(v=>v>0)){
  const scale=glbVisualScale3d(b,normalizedSize);
  for(const part of parts){const v=part.vertices;if(!v)continue;for(let i=0;i+2<v.length;i+=6){const dot=v[i]*scale[0]*local[0]+v[i+1]*scale[1]*local[1]+v[i+2]*scale[2]*local[2];if(Number.isFinite(dot)&&dot<minimum)minimum=dot}}
 }
 if(!Number.isFinite(minimum))minimum=-(Math.abs(local[0])*b.w+Math.abs(local[1])*b.h+Math.abs(local[2])*b.d)/2;
 return {minimum,height:b.h,normal:n};
}
export function placeEntityOnSurface3d(entity,hit,{snap=0,alignNormal=false,smartContact=false,geometry=null}={}){
 if(!entity||!hit||!Array.isArray(hit.point)||hit.point.length!==3||!hit.point.every(Number.isFinite))throw Error('Point de placement 3D invalide');
 const [x,y,z]=hit.point;
 const width=(Number(entity.w)||64)/64,depth=(Number(entity.depth3d??entity.h)||64)/64;
 entity.x=(snap3d(x,snap)-width/2)*64;
 entity.y=(snap3d(z,snap)-depth/2)*64;
 entity.elevation3d=snap3d(y,snap);
 if(alignNormal&&Array.isArray(hit.normal)&&hit.normal.length===3&&hit.normal.every(Number.isFinite)){
  const n=hit.normal,len=Math.hypot(...n);
  if(len>1e-8){
   // Rotate local up towards surface normal (editor Euler yaw/pitch convention).
   entity.rotationX3d=Math.atan2(n[2],n[1])*180/Math.PI;
   const roll=-Math.atan2(n[0],Math.hypot(n[1],n[2]))*180/Math.PI;entity.rotationZ3d=roll===0?0:roll;
  }
 }
 if(smartContact){
  const n=Array.isArray(hit.normal)&&hit.normal.length===3&&hit.normal.every(Number.isFinite)&&Math.hypot(...hit.normal)>1e-8?hit.normal:[0,1,0];
  const support=placementSupport3d(entity,n,geometry||{}),unit=support.normal;
  // Start at snapped horizontal position but retain exact plane contact, even on slopes.
  const center=[entity.x/64+width/2,y+support.height/2,entity.y/64+depth/2];
  const signed=center.reduce((a,v,i)=>a+(v-hit.point[i])*unit[i],0)+support.minimum;
  // Prefer vertical correction on floors; use normal displacement on walls.
  if(Math.abs(unit[1])>.2){center[1]-=signed/unit[1]}else{for(let i=0;i<3;i++)center[i]-=signed*unit[i]}
  entity.x=(center[0]-width/2)*64;entity.y=(center[2]-depth/2)*64;entity.elevation3d=center[1]-support.height/2;
 }
 return entity;
}

export function gizmoAxis3d(axis,quaternion,{local=false}={}){
 const axes={x:[1,0,0],y:[0,1,0],z:[0,0,1]};
 if(!Object.hasOwn(axes,axis))throw Error('Axe Gizmo inconnu');
 const v=axes[axis];if(!local)return [...v];
 if(!quaternion||![quaternion.x,quaternion.y,quaternion.z,quaternion.w].every(Number.isFinite))throw Error('Quaternion invalide');
 const {x,y,z,w}=quaternion,mag=Math.hypot(x,y,z,w);
 if(mag<1e-10)throw Error('Quaternion nul');
 const qx=x/mag,qy=y/mag,qz=z/mag,qw=w/mag;
 const t=[2*(qy*v[2]-qz*v[1]),2*(qz*v[0]-qx*v[2]),2*(qx*v[1]-qy*v[0])];
 return [v[0]+qw*t[0]+qy*t[2]-qz*t[1],v[1]+qw*t[1]+qz*t[0]-qx*t[2],v[2]+qw*t[2]+qx*t[1]-qy*t[0]];
}

/**
 * Resolve an animated glTF bone socket to a world position. Input boneWorld is
 * the actual sampled bone world matrix (before geometry normalization).
 * Offsets are in metres along the normalized model axes.
 */
export function boneSocketPoint3d(parent,boneWorld,geometry,renderBox,quaternion,offset=[0,0,0]){
 if(!Array.isArray(boneWorld)||boneWorld.length!==16||!boneWorld.every(finite))throw Error('Pose osseuse invalide');
 const scale=geometry?.normalizationScale,center=geometry?.normalizationCenter,size=geometry?.normalizedSize;
 if(!Number.isFinite(scale)||scale<=0||!Array.isArray(center)||center.length!==3||!Array.isArray(size))throw Error('Normalisation GLB indisponible');
 const factors=glbVisualScale3d(renderBox,size);
 if(!factors.every(v=>Number.isFinite(v)&&v>0))throw Error('Échelle de rendu GLB invalide');
 const point=[0,1,2].map(i=>((boneWorld[12+i]-center[i])/scale)*factors[i]+([0,1,2].reduce((total,axis)=>total+boneWorld[axis*4+i]*(Number(offset[axis])||0),0))*factors[i]/scale);
 const q=quaternion,mag=Math.hypot(q.x,q.y,q.z,q.w);
 if(mag<1e-9)throw Error('Rotation parent invalide');
 const [x,y,z,w]=[q.x/mag,q.y/mag,q.z/mag,q.w/mag];
 const t=[2*(y*point[2]-z*point[1]),2*(z*point[0]-x*point[2]),2*(x*point[1]-y*point[0])];
 const world=[point[0]+w*t[0]+y*t[2]-z*t[1]+renderBox.x,point[1]+w*t[1]+z*t[0]-x*t[2]+renderBox.y,point[2]+w*t[2]+x*t[1]-y*t[0]+renderBox.z];
 const affine=affineCorrection3d(parent);
 return affine?[
  affine[0]*world[0]+affine[4]*world[1]+affine[8]*world[2]+affine[12],
  affine[1]*world[0]+affine[5]*world[1]+affine[9]*world[2]+affine[13],
  affine[2]*world[0]+affine[6]*world[1]+affine[10]*world[2]+affine[14]
 ]:world;
}

/** A complete socket pose derived from the SAME bone world matrix used by skinning.
 * Position offsets follow the bone's local axes, not the scene's XYZ axes.
 * Inherited affine shear is orthogonalized into a renderable quaternion.
 */
export function boneSocketTransform3d(parent,boneWorld,geometry,renderBox,quaternion,offset=[0,0,0]){
 const point=boneSocketPoint3d(parent,boneWorld,geometry,renderBox,quaternion,offset);
 const axes=[0,1,2].map(axis=>{
  const moved=[...offset];moved[axis]=(Number(moved[axis])||0)+1;
  const at=boneSocketPoint3d(parent,boneWorld,geometry,renderBox,quaternion,moved);
  return at.map((v,i)=>v-point[i]);
 });
 const normalized=vector=>{const length=Math.hypot(...vector);if(!Number.isFinite(length)||length<1e-10)throw Error('Orientation du socket singulière');return vector.map(n=>n/length)};
 const dot=(a,b)=>a.reduce((t,n,i)=>t+n*b[i],0);
 const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 const x=normalized(axes[0]),y=normalized(axes[1].map((v,i)=>v-dot(axes[1],x)*x[i]));
 let z=normalized(cross(x,y));
 if(dot(z,axes[2])<0){z=z.map(n=>-n);y.splice(0,3,...cross(z,x))}
 const [m00,m01,m02,m10,m11,m12,m20,m21,m22]=[x[0],y[0],z[0],x[1],y[1],z[1],x[2],y[2],z[2]];
 const trace=m00+m11+m22;
 let qx,qy,qz,qw;
 if(trace>0){const k=Math.sqrt(trace+1)*2;qw=k/4;qx=(m21-m12)/k;qy=(m02-m20)/k;qz=(m10-m01)/k}
 else if(m00>m11&&m00>m22){const k=Math.sqrt(1+m00-m11-m22)*2;qw=(m21-m12)/k;qx=k/4;qy=(m01+m10)/k;qz=(m02+m20)/k}
 else if(m11>m22){const k=Math.sqrt(1+m11-m00-m22)*2;qw=(m02-m20)/k;qx=(m01+m10)/k;qy=k/4;qz=(m12+m21)/k}
 else{const k=Math.sqrt(1+m22-m00-m11)*2;qw=(m10-m01)/k;qx=(m02+m20)/k;qy=(m12+m21)/k;qz=k/4}
 const len=Math.hypot(qx,qy,qz,qw);
 return {point,quaternion:{x:qx/len,y:qy/len,z:qz/len,w:qw/len}};
}
/** Choose the closest actual GLB vertex or edge inside a world-space snap radius. */
export function snapSurfaceFeature3d(hit,mode='surface',{radius=.15}={}){
 if(!hit||!Array.isArray(hit.point)||!['surface','vertex','edge'].includes(mode))return hit;
 if(mode==='surface'||!Array.isArray(hit.vertices)||hit.vertices.length!==3||!Number.isFinite(radius)||radius<=0)return hit;
 const distance=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
 const points=hit.vertices;
 let best=null,bestDistance=radius;
 if(mode==='vertex'){
  for(const p of points){const d=distance(p,hit.point);if(d<bestDistance){bestDistance=d;best=p}}
 }else{
  for(let i=0;i<3;i++){
   const a=points[i],b=points[(i+1)%3],diff=a.map((v,j)=>b[j]-v),length=diff.reduce((t,v)=>t+v*v,0);
   if(length<1e-12)continue;
   const t=Math.max(0,Math.min(1,diff.reduce((sum,v,j)=>sum+v*(hit.point[j]-a[j]),0)/length));
   const p=a.map((v,j)=>v+diff[j]*t),d=distance(p,hit.point);
   if(d<bestDistance){bestDistance=d;best=p}
  }
 }
 return best?{...hit,point:[...best],snapKind:mode,snapDistance:bestDistance}:hit;
}

// ---- Snapping the move handle (MAN.05) ----
/** The eight corners of the box an object is drawn in (its turn, then its hierarchy correction), in metres. */
export function drawnBoxCorners3d(o,box){
 const q=rotationQuaternion3d(o),c=affineCorrection3d(o),corners=[];
 for(const i of [-.5,.5])for(const j of [-.5,.5])for(const k of [-.5,.5]){
  const v=[i*box.w,j*box.h,k*box.d],t=[2*(q.y*v[2]-q.z*v[1]),2*(q.z*v[0]-q.x*v[2]),2*(q.x*v[1]-q.y*v[0])];
  const p=[box.x+v[0]+q.w*t[0]+q.y*t[2]-q.z*t[1],box.y+v[1]+q.w*t[1]+q.z*t[0]-q.x*t[2],box.z+v[2]+q.w*t[2]+q.x*t[1]-q.y*t[0]];
  corners.push(c?[0,1,2].map(r=>c[r]*p[0]+c[r+4]*p[1]+c[r+8]*p[2]+c[r+12]):p);
 }
 return corners;
}
// Corner numbers of drawnBoxCorners3d that differ by one side of the box.
const BOX_EDGES_3D=[[0,1],[2,3],[4,5],[6,7],[0,2],[1,3],[4,6],[5,7],[0,4],[1,5],[2,6],[3,7]];
/** Corner or edge of a native primitive near a hit on it; the hit itself when none is within `radius`. */
export function boxSnapFeature3d(hit,corners,mode,{radius=.15}={}){
 if(!hit||!['vertex','edge'].includes(mode)||corners?.length!==8)return hit;
 let point=null,best=radius;
 const keep=p=>{const d=Math.hypot(...p.map((v,i)=>v-hit.point[i]));if(d<best){best=d;point=p}};
 if(mode==='vertex')corners.forEach(keep);
 else for(const [a,b] of BOX_EDGES_3D){
  const from=corners[a],side=corners[b].map((v,i)=>v-from[i]),length=side.reduce((s,v)=>s+v*v,0);if(length<1e-12)continue;
  const t=Math.max(0,Math.min(1,side.reduce((s,v,i)=>s+v*(hit.point[i]-from[i]),0)/length));keep(from.map((v,i)=>v+side[i]*t));
 }
 return point?{...hit,point:[...point],snapKind:mode,snapDistance:best}:hit;
}
/**
 * How far to move along `axis` (unit) so that the object meets what is under the pointer; null = follow the pointer.
 * Surface: its corners come into contact with the plane, on the visible side. A surface parallel to the axis cannot be
 * reached. Corner / edge: the corner of the object nearest to the pointer's move (`free`) comes level with it.
 */
export function axisSnapDistance3d(corners,axis,hit,mode,free=0){
 if(!hit||!corners?.length)return null;
 const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
 if(mode==='surface'){
  const facing=Array.isArray(hit.normal)?dot(hit.normal,axis):0;if(Math.abs(facing)<.05)return null;
  return (dot(hit.normal,hit.point)-Math.min(...corners.map(p=>dot(hit.normal,p))))/facing;
 }
 if(hit.snapKind!==mode)return null;
 const level=dot(hit.point,axis),distances=corners.map(p=>level-dot(p,axis));
 return distances.reduce((best,d)=>Math.abs(d-free)<Math.abs(best-free)?d:best);
}

/** Prevent Bone Socket and GameObject parenting loops before creating an attachment. */
export function validateBoneSocketTarget3d(entities,sourceId,targetId){
 if(targetId===null||targetId===undefined)return true;
 const byId=new Map(entities.map(e=>[e.id,e]));
 if(!byId.has(sourceId)||!byId.has(targetId))throw Error('GameObject du socket introuvable');
 const seen=new Set([sourceId]);
 let current=targetId;
 while(current!==null&&current!==undefined){
  if(seen.has(current))throw Error('Attachement Bone Socket cyclique interdit');
  seen.add(current);
  const item=byId.get(current);
  if(!item)throw Error('Parent du socket introuvable');
  const socketParent=item.socket3d?.enabled!==false?item.socket3d?.targetId:null;
  current=socketParent??item.parentId??null;
 }
 return true;
}


/**
 * World-space spatial hash for snapping to ANY neighbouring GLB triangle,
 * including triangles not directly hit by the pointer ray.
 * The index is constructed from the same positions used to render the mesh.
 * Distinct vertex positions and undirected edges are deduplicated.
 */
export function buildMeshSnapIndex3d(parts,transform,{cellSize=.25,maxVertices=250000}={}){
 if(!Array.isArray(parts)||typeof transform!=='function'||!Number.isFinite(cellSize)||cellSize<=0)throw Error('Paramètres de l’index de snapping invalides');
 const vertices=[],edges=[],vertexIds=new Map(),edgeIds=new Set();
 const buckets=new Map(),key=(x,y,z)=>x+','+y+','+z;
 const hash=p=>p.map(n=>Math.floor(n/cellSize));
 const put=(kind,index,p)=>{
  const [x,y,z]=hash(p),label=key(x,y,z);
  let bucket=buckets.get(label);if(!bucket){bucket={vertices:[],edges:[]};buckets.set(label,bucket)}
  bucket[kind].push(index);
 };
 const pointKey=p=>p.map(n=>Math.round(n*1e6)).join(',');
 let limited=false;
 for(const part of parts){
  const data=part?.vertices??part;
  if(!data||data.length%18!==0)continue;
  for(let i=0;i<data.length;i+=18){
   const ids=[];
   for(let k=0;k<3;k++){
    const at=i+6*k,p=transform([data[at],data[at+1],data[at+2]]);
    if(!Array.isArray(p)||p.length!==3||!p.every(Number.isFinite))throw Error('Sommet GLB non fini');
    const signature=pointKey(p);
    let id=vertexIds.get(signature);
    if(id===undefined){
     if(vertices.length>=maxVertices){limited=true;break}
     id=vertices.length;vertices.push(p);vertexIds.set(signature,id);put('vertices',id,p);
    }
    ids.push(id);
   }
   if(ids.length<3)break;
   for(let k=0;k<3;k++){
    const a=ids[k],b=ids[(k+1)%3];if(a===b)continue;
    const signature=Math.min(a,b)+':'+Math.max(a,b);if(edgeIds.has(signature))continue;
    edgeIds.add(signature);
    const pa=vertices[a],pb=vertices[b],id=edges.length;edges.push([a,b]);
    // Every occupied cell of an edge is indexed, so a long edge whose
    // endpoints are far away can still snap near its middle.
    const distance=Math.hypot(...pa.map((n,j)=>n-pb[j]));
    const steps=Math.max(1,Math.ceil(distance/cellSize));
    if(steps>2048){limited=true;continue}
    const visited=new Set();
    for(let t=0;t<=steps;t++){
     const p=pa.map((n,j)=>n+(pb[j]-n)*t/steps),cell=hash(p),label=key(...cell);
     if(visited.has(label))continue;visited.add(label);
     put('edges',id,p);
    }
   }
  }
  if(limited)break;
 }
 return {vertices,edges,buckets,cellSize,limited};
}
export function nearestMeshSnapFeature3d(index,point,mode,{radius=.15}={}){
 if(!index||!['vertex','edge'].includes(mode)||!Array.isArray(point)||point.length!==3||!point.every(Number.isFinite)||!Number.isFinite(radius)||radius<=0)return null;
 const {cellSize,vertices,edges,buckets}=index;
 const low=point.map(n=>Math.floor((n-radius)/cellSize)),high=point.map(n=>Math.floor((n+radius)/cellSize));
 let nearest=null,best=radius;
 const checked=new Set();
 for(let x=low[0];x<=high[0];x++)for(let y=low[1];y<=high[1];y++)for(let z=low[2];z<=high[2];z++){
  const bucket=buckets.get(x+','+y+','+z);if(!bucket)continue;
  for(const id of mode==='vertex'?bucket.vertices:bucket.edges){
   if(checked.has(id))continue;checked.add(id);
   let p;
   if(mode==='vertex')p=vertices[id];
   else{
    const [a,b]=edges[id],pa=vertices[a],pb=vertices[b],delta=pb.map((n,j)=>n-pa[j]);
    const length=delta.reduce((v,n)=>v+n*n,0);if(length<1e-14)continue;
    const t=Math.max(0,Math.min(1,delta.reduce((v,n,j)=>v+n*(point[j]-pa[j]),0)/length));
    p=pa.map((n,j)=>n+delta[j]*t);
   }
   const d=Math.hypot(...point.map((n,j)=>n-p[j]));
   if(d<best){best=d;nearest={point:[...p],snapKind:mode,snapDistance:d,featureId:id}}
  }
 }
 return nearest;
}

// Explicit authoring of an equipment socket; resolve a semantic slot against
// the actual imported rig, without changing the model or hierarchy.
export function configureHumanoidSocket3d(entities,sourceId,targetId,rig,{slot,offset=[0,0,0],rotationOffset=[0,0,0],followRotation=true,replace=false}={}){
 validateBoneSocketTarget3d(entities,sourceId,targetId);
 const source=entities.find(e=>e.id===sourceId),target=entities.find(e=>e.id===targetId);
 if(!source||!target||source===target)throw Error('GameObject du socket invalide.');
 const avatar=target.animationRig?.avatar;
 if(!avatar||avatar.enabled===false||avatar.schema!=='warlike.avatar.v1'||typeof slot!=='string'||!Object.hasOwn(avatar.bones||{},slot))throw Error('Correspondance Avatar du socket absente.');
 const bone=avatar.bones[slot];
 if(typeof bone!=='string'||!bone||rig?.nodes?.filter(n=>n.name===bone).length!==1)throw Error('Os du socket absent ou ambigu.');
 const validVector=v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite);
 if(!validVector(offset)||!validVector(rotationOffset)||typeof followRotation!=='boolean')throw Error('Transform du socket invalide.');
 if(source.socket3d&&!replace)throw Error('Socket existant : remplacement explicite requis.');
 const socket={enabled:true,targetId,bone,offset:[...offset],rotationOffset:[...rotationOffset],followRotation};
 source.socket3d=socket;
 return socket;
}


// Bind a separate scene object to an explicitly marked Modeliser node.
// Reuse the existing name-based socket renderer and serialized component.
export function configureImportedSocket3d(entities,sourceId,targetId,rig,{name,offset=[0,0,0],rotationOffset=[0,0,0],followRotation=true,replace=false}={}){
 validateBoneSocketTarget3d(entities,sourceId,targetId);
 const source=entities.find(e=>e.id===sourceId),target=entities.find(e=>e.id===targetId);
 if(!source||!target||source===target)throw Error('GameObject du socket invalide.');
 const matches=(rig?.sockets||[]).filter(s=>s.name===name);
 if(typeof name!=='string'||!name||matches.length!==1||rig.nodes?.filter(n=>n.name===name).length!==1||rig.nodes[matches[0].node]?.name!==name)throw Error('Socket importé absent ou ambigu.');
 const validVector=v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite);
 if(!validVector(offset)||!validVector(rotationOffset)||typeof followRotation!=='boolean')throw Error('Transform du socket invalide.');
 if(source.socket3d&&!replace)throw Error('Socket existant : remplacement explicite requis.');
 return source.socket3d={enabled:true,targetId,bone:name,offset:[...offset],rotationOffset:[...rotationOffset],followRotation};
}

// Per-image hierarchy sync for the renderer: when no object's pose inputs changed since the previous sync (same
// objects, same x/y/elevation/rotations/size/parent, same matrix arrays), the sync would recompute the same
// matrices, so it is skipped. Any change, any added or removed object, or a different option set runs it again.
const hierarchyPoseFields=['x','y','elevation3d','rotation','rotationX3d','rotationZ3d','w','h','depth3d','parentId'];
export function createHierarchySyncGuard3d(update=updateEditorEntityHierarchy3d){
 let previous=null,optionsKey='';
 const signature=entities=>{
  const rows=new Array(entities.length);
  for(let i=0;i<entities.length;i++){
   const o=entities[i],row=new Array(hierarchyPoseFields.length+4);
   for(let k=0;k<hierarchyPoseFields.length;k++)row[k]=o[hierarchyPoseFields[k]];
   row[hierarchyPoseFields.length]=o;row[hierarchyPoseFields.length+1]=o.worldMatrix3d;row[hierarchyPoseFields.length+2]=o.localMatrix3d;row[hierarchyPoseFields.length+3]=o.localSpace3d;
   rows[i]=row;
  }
  return rows;
 };
 const same=(a,b)=>{
  if(!a||a.length!==b.length)return false;
  for(let i=0;i<a.length;i++){const x=a[i],y=b[i];for(let k=0;k<x.length;k++)if(x[k]!==y[k])return false}
  return true;
 };
 return {
  run(entities,options={}){
   const key=options.physicsOwnsDynamics?'p':'e';
   if(!options.worldOverrideIds&&key===optionsKey&&same(previous,signature(entities))){return false}
   update(entities,options);
   previous=signature(entities);optionsKey=key;
   return true;
  },
  reset(){previous=null}
 };
}
