// The 3D hierarchy must never leave a negative zero in the scene: JSON (the Play
// snapshot, project files, saves) drops the sign, so the live scene and the same
// scene reloaded would differ. That difference made the browser test « Stop
// restores the authored scene » fail now and then: right after Stop the scene
// comes from JSON (0), and the next editor frame wrote -0 again.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {updateEditorEntityHierarchy3d,legacyReferenceMatrix3d,updateAffineEditorPose3d} from '../js/core/scene-graph-v2.js';

const negativeZeros=(value,path='',found=[])=>{
 if(Object.is(value,-0))found.push(path);
 else if(Array.isArray(value))value.forEach((v,i)=>negativeZeros(v,path+'['+i+']',found));
 else if(value&&typeof value==='object')for(const key of Object.keys(value))negativeZeros(value[key],path+'.'+key,found);
 return found;
};
const box=(id,x,y,extra={})=>({id,name:'o'+id,type:'mesh3d',x,y,w:64,h:64,depth3d:64,elevation3d:0,rotation:0,...extra});
const scenes={
 'child of an unrotated parent':()=>[box(1,100,50),box(2,300,-20,{parentId:1})],
 'children at the origin and on the axes':()=>[box(1,0,0),box(2,0,0,{parentId:1}),box(3,-64,0,{parentId:1}),box(4,0,-64,{parentId:1,elevation3d:-1})],
 'rotated parent, three levels':()=>[box(1,10,20,{rotation:90}),box(2,74,20,{parentId:1,rotation:90}),box(3,74,84,{parentId:2,rotation:-180,rotationX3d:0,rotationZ3d:0})],
 'parent turned on every axis':()=>[box(1,-128,64,{rotation:45,rotationX3d:-30,rotationZ3d:15,elevation3d:2}),box(2,0,0,{parentId:1}),box(3,64,64,{parentId:2,rotation:-45})],
 'half turns (sines that round to zero)':()=>[box(1,0,0,{rotation:180}),box(2,64,0,{parentId:1,rotation:180}),box(3,0,64,{parentId:1,rotation:360})]
};
test('3D hierarchy: no negative zero, and the scene equals itself after a JSON round trip',()=>{
 for(const [name,make] of Object.entries(scenes)){
  const live=make();
  // First attach, then the steady state the editor reaches frame after frame.
  for(let frame=0;frame<4;frame++){
   updateEditorEntityHierarchy3d(live);
   assert.deepEqual(negativeZeros(live),[],name+', frame '+frame+': negative zero in '+negativeZeros(live).join(', '));
  }
  // What Play does: JSON snapshot, restore, and the editor frame that follows Stop.
  const snapshot=JSON.stringify(live),restored=JSON.parse(snapshot);
  assert.deepEqual(restored,live,name+': the JSON snapshot is the live scene, strictly');
  updateEditorEntityHierarchy3d(restored);
  assert.deepEqual(restored,live,name+': still the same after the first editor frame');
  assert.equal(JSON.stringify(restored),snapshot);
 }
});
test('3D hierarchy: a yaw of zero stays zero, other poses are unchanged',()=>{
 const parent=box(1,100,50),child=box(2,300,-20,{parentId:1});
 updateEditorEntityHierarchy3d([parent,child]);
 assert.ok(Object.is(child.rotation,0),'rotation is 0, not -0');assert.ok(Object.is(child.rotationX3d,0)&&Object.is(child.rotationZ3d,0));
 assert.deepEqual([child.x,child.y,child.elevation3d],[300,-20,0]);
 // A child keeps following its parent exactly as before.
 parent.x=164;parent.rotation=90;updateEditorEntityHierarchy3d([parent,child]);
 // Its offset (200, -70) turns a quarter with the parent: (70, 200) from the parent's new place (164, 50).
 assert.ok(Math.abs(child.rotation-90)<1e-9);assert.ok(Math.abs(child.x-234)<1e-6&&Math.abs(child.y-250)<1e-6,'turned with its parent: '+child.x+', '+child.y);
 // Reference and affine matrices are normalised too.
 assert.deepEqual(negativeZeros(legacyReferenceMatrix3d(box(9,0,0,{rotation:0}))),[]);assert.deepEqual(negativeZeros(legacyReferenceMatrix3d(box(9,-64,0,{rotation:180,rotationX3d:-0}))),[]);
 const sheared=box(5,0,0);sheared.worldMatrix3d=[1,0,0,0,.2,1,0,0,0,0,1,0,0,0,0,1];sheared.matrixReference3d=legacyReferenceMatrix3d(sheared);
 const before=[...sheared.worldMatrix3d],reference=[...sheared.matrixReference3d];sheared.rotation=180;
 assert.equal(updateAffineEditorPose3d(sheared,before,reference),true);assert.deepEqual(negativeZeros(sheared),[]);
 assert.match(readFileSync(new URL('../js/core/scene-graph-v2.js',import.meta.url),'utf8'),/o\.rotation=0-pose\.rotation\[1\]/);
});
