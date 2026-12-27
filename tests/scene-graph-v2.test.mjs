import test from 'node:test';
import assert from 'node:assert/strict';
import {createScene,createGameObject,addGameObject,addComponent,reparent,validateScene,serializeScene,deserializeScene,duplicateGameObject,removeGameObject,initializeEditorChildHierarchy3d,updateEditorEntityHierarchy3d} from '../js/core/scene-graph-v2.js';
test('create, serialize and restore a versioned scene with components',()=>{
 const scene=createScene('Prototype');
 const player=addGameObject(scene,createGameObject('Player','player'));
 player.components[0].position=[1,2,3];
 addComponent(player,{type:'MeshRenderer',assetId:'soldier'});
 const saved=serializeScene(scene),restored=deserializeScene(saved);
 assert.deepEqual(restored,scene);
 assert.equal(restored.objects[0].components[1].assetId,'soldier');
});
test('reject duplicate IDs and invalid transforms',()=>{
 const scene=createScene();addGameObject(scene,createGameObject('One','one'));
 assert.throws(()=>addGameObject(scene,createGameObject('Other','one')),/double/);
 scene.objects[0].components[0].position=[NaN,0,0];
 assert.ok(validateScene(scene).some(e=>e.includes('position')));
 assert.throws(()=>serializeScene(scene),/position/);
});
test('reject hierarchy cycles and cascade deletion to children',()=>{
 const scene=createScene();
 addGameObject(scene,createGameObject('Parent','a'));
 addGameObject(scene,createGameObject('Child','b'),'a');
 assert.throws(()=>reparent(scene,'a','b'),/cyclique/);
 const duplicate=duplicateGameObject(scene,'b');
 assert.notEqual(duplicate.id,'b');
 assert.equal(removeGameObject(scene,'a'),3);
 assert.equal(scene.objects.length,0);
});


test('new 3D UI children are initialized before the first frame and survive a JSON Play/Stop snapshot',()=>{
 const canvas={id:1,name:'Canvas',x:0,y:0,w:64,h:64,depth3d:64,elevation3d:0,uiCanvas:{renderMode:'overlay'}};
 const neighbor={id:2,name:'neighbor',parentId:1,x:128,y:64,w:64,h:64,depth3d:64,elevation3d:0};
 const existing=[canvas,neighbor];updateEditorEntityHierarchy3d(existing);
 const before=structuredClone(existing),child={id:3,name:'Toggle',parentId:1,x:320,y:220,w:64,h:64,depth3d:64,elevation3d:0,uiRect:{anchoredPosition:[-300,-250]}};
 initializeEditorChildHierarchy3d(existing,child);
 assert.deepEqual(existing,before,'creation must not rewrite earlier objects');
 assert.equal(child.localSpace3d,'pivot-yxz');assert.equal(child.worldMatrix3d.length,16);assert.equal(child.localMatrix3d.length,16);
 const scene=[...existing,child],snapshot=JSON.stringify(scene),restored=JSON.parse(snapshot);
 updateEditorEntityHierarchy3d(restored);
 assert.deepEqual(restored,JSON.parse(snapshot),'the next hierarchy frame after Stop adds no matrices or rotations');
 assert.deepEqual(restored[2].uiRect,child.uiRect);
});
test('new child initialization only visits its own ancestor chain',()=>{
 const root={id:1,name:'Root',x:64,y:128,w:64,h:64,depth3d:64,rotation:30};
 const parent={id:2,name:'Canvas',parentId:1,x:128,y:192,w:64,h:64,depth3d:64};
 const unrelated={id:3,name:'Unrelated',parentId:3,x:0,y:0,w:64,h:64}; // intentionally invalid, must not be evaluated
 const child={id:4,name:'UI button',parentId:2,x:256,y:220,w:64,h:64,depth3d:64};
 const before=structuredClone([root,parent,unrelated]);
 initializeEditorChildHierarchy3d([root,parent,unrelated],child);
 assert.deepEqual([root,parent,unrelated],before);assert.ok(child.worldMatrix3d.every(Number.isFinite));
 assert.throws(()=>initializeEditorChildHierarchy3d([root,parent,unrelated],{...child,parentId:3}),/Cycle/);
});
