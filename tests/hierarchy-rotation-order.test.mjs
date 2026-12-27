// MAN.02: the hierarchy composes the three angles in the order of the renderer and the physics (Y · X · Z).
// Projects saved before (X · Y · Z matrices) are converted once, and every object stays exactly where it was drawn.
import test from 'node:test';
import assert from 'node:assert/strict';
import {updateEditorEntityHierarchy3d,composeTransformMatrix,decomposeTransformMatrix,multiplyMatrix4,invertMatrix4,affineCorrection3d,legacyReferenceMatrix3d,pivotFrame3d,syncAffineReference3d} from '../js/core/scene-graph-v2.js';
import {rotationQuaternion3d} from '../js/core/collider-3d.js';
import {canonicalScene,runtimeEntities} from '../js/core/scene-contract.js';

const near=(a,b,label,t=1e-9)=>a.forEach((v,i)=>assert.ok(Math.abs(v-b[i])<=t,`${label}[${i}]: ${v} ≠ ${b[i]}`));
const quaternionMatrix=({x,y,z,w})=>[1-2*(y*y+z*z),2*(x*y+w*z),2*(x*z-w*y),0,2*(x*y-w*z),1-2*(x*x+z*z),2*(y*z+w*x),0,2*(x*z+w*y),2*(y*z-w*x),1-2*(x*x+y*y),0,0,0,0,1];
/** What the renderer draws: correction · (turn about the centre of the box). */
const drawn=o=>{const c=affineCorrection3d(o)||composeTransformMatrix(),turn=quaternionMatrix(rotationQuaternion3d(o));turn[12]=(o.x+o.w/2)/64;turn[13]=o.elevation3d+o.h/128;turn[14]=(o.y+o.depth3d/2)/64;return multiplyMatrix4(c,turn)};
const cube=(id,x,y,elevation3d,[rotationX3d,rotation,rotationZ3d],extra={})=>({id,name:'C'+id,type:'mesh3d',assetId:'primitive-cube',x,y,elevation3d,w:64,h:96,depth3d:48,rotation,rotationX3d,rotationZ3d,...extra});
const ANGLES=[[0,0,0],[20,35,10],[-40,110,65],[75,-160,-120],[90,30,0],[-90,0,45],[0,90,20]];

test('the reference matrix of an object is the turn the renderer and the physics apply',()=>{
 for(const a of ANGLES){const o=cube(1,0,0,0,a),m=legacyReferenceMatrix3d(o);near(m.slice(0,11),quaternionMatrix(rotationQuaternion3d(o)).slice(0,11),'angles '+a)}
});
test('compose and decompose are inverse in both orders, X = ±90° and Y beyond 90° included',()=>{
 for(const order of ['YXZ','XYZ'])for(const a of ANGLES){const m=composeTransformMatrix([1,2,3],a,[2,3,.5],order),p=decomposeTransformMatrix(m,order);assert.ok(p,order+' '+a);near(composeTransformMatrix(p.position,p.rotation,p.scale,order),m,order+' '+a,1e-7)}
 near(decomposeTransformMatrix(composeTransformMatrix([0,0,0],[-40,110,65])).rotation,[-40,110,65],'typed angles are given back',1e-9);
});
test('a child follows a parent turned about its three axes, rigidly',()=>{
 for(const turned of ANGLES.slice(1)){
  const parent=cube(1,-96,-64,.5,[20,35,10]),child=cube(2,40,-40,1.5,[0,25,-15],{parentId:1}),all=[parent,child];updateEditorEntityHierarchy3d(all);
  const before=[drawn(parent),drawn(child)];[parent.rotationX3d,parent.rotation,parent.rotationZ3d]=turned;updateEditorEntityHierarchy3d(all);
  near(drawn(child),multiplyMatrix4(multiplyMatrix4(drawn(parent),invertMatrix4(before[0])),before[1]),'turn '+turned,1e-9);
 }
});

/** The matrices the engine wrote before MAN.02. */
function savedBefore(entities){
 const byId=new Map(entities.map(o=>[o.id,o]));
 for(const o of entities){if(o.parentId==null)continue;const p=byId.get(o.parentId),world=legacyReferenceMatrix3d(o,'XYZ');
  o.worldMatrix3d=world;o.matrixReference3d=[...world];o.localMatrix3d=multiplyMatrix4(invertMatrix4(pivotFrame3d(p.worldMatrix3d||legacyReferenceMatrix3d(p,'XYZ'),p)),pivotFrame3d(world,o));o.localSpace3d='pivot'}
 return entities;
}
test('a project saved before: nothing moves when it is opened, twice, and the children then follow',()=>{
 const all=savedBefore([cube(1,-96,-64,.5,[20,35,10]),cube(2,40,-40,1.5,[0,25,-15],{parentId:1}),cube(3,90,20,2,[30,-50,70],{parentId:2}),cube(4,0,200,0,[0,45,0],{parentId:1})]);
 const before=all.map(drawn),fields=all.map(o=>[o.w,o.h,o.depth3d,o.name,o.parentId]);
 updateEditorEntityHierarchy3d(all);all.forEach((o,i)=>near(drawn(o),before[i],'first opening '+o.id,1e-9));
 assert.deepEqual(all.map(o=>[o.w,o.h,o.depth3d,o.name,o.parentId]),fields,'no other data changes');
 const locals=all.map(o=>structuredClone(o.localMatrix3d));
 for(const again of [all,JSON.parse(JSON.stringify(all))]){updateEditorEntityHierarchy3d(again);assert.deepEqual(again.map(o=>o.localMatrix3d),locals,'converted once: the local matrices are not computed again');again.forEach((o,i)=>near(drawn(o),before[i],'second opening '+o.id,1e-9))}
 all[0].rotationX3d=-35;updateEditorEntityHierarchy3d(all);const move=multiplyMatrix4(drawn(all[0]),invertMatrix4(before[0]));
 for(const i of [1,2,3])near(drawn(all[i]),multiplyMatrix4(move,before[i]),'follows '+all[i].id,1e-8);
});
test('a sheared object saved before keeps its shear and its place',()=>{
 const o=cube(1,30,60,1,[25,40,-30]);o.matrixReference3d=legacyReferenceMatrix3d(o,'XYZ');const shear=composeTransformMatrix([.4,0,.2],[0,0,30],[2,1,1]);o.worldMatrix3d=multiplyMatrix4(shear,o.matrixReference3d);
 const before=drawn(o);assert.equal(syncAffineReference3d(o),true);near(drawn(o),before,'sheared root');assert.equal(syncAffineReference3d(o),false,'once');
});
test('a canonical scene saved before is read in its own order; a new one says its order and round-trips',()=>{
 const build=()=>[cube(1,-96,-64,.5,[20,35,10]),cube(2,40,-40,1.5,[0,25,-15],{parentId:1})];
 const now=build();updateEditorEntityHierarchy3d(now);const scene=canonicalScene(now);assert.equal(scene.rotationOrder,'YXZ');
 const back=runtimeEntities(JSON.parse(JSON.stringify(scene)));near(drawn(back[1]),drawn(now[1]),'new scene',1e-7);
 // The scene the engine exported before: same objects, X · Y · Z local rotations, no `rotationOrder`.
 const old=savedBefore(build()),world=old[1].worldMatrix3d,previous=canonicalScene(old),t=previous.objects[1].components[0],p=previous.objects[0].components[0];delete previous.rotationOrder;
 const local=multiplyMatrix4(invertMatrix4(composeTransformMatrix(p.position,p.rotation,p.scale,'XYZ')),world),pose=decomposeTransformMatrix(local,'XYZ');delete t.matrix;delete t.matrixMode;Object.assign(t,pose);
 const read=runtimeEntities(JSON.parse(JSON.stringify(previous)));near(drawn(read[1]),drawn(old[1]),'old scene',1e-7);
});
