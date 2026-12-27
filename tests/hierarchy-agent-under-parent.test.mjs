import test from 'node:test';
import assert from 'node:assert/strict';
import {updateEditorEntityHierarchy3d,syncAffineReference3d} from '../js/core/scene-graph-v2.js';

const scene=()=>[
 {id:1,name:'Group',type:'object',x:194,y:784,w:64,h:64,depth3d:64,elevation3d:0,rotation:0,parentId:null},
 {id:2,name:'Unit',type:'mesh3d',x:-208,y:1083,w:147,h:119,depth3d:28,elevation3d:.625,rotation:0,parentId:1}
];
const near=(a,b,label)=>assert.ok(Math.abs(a-b)<1e-6,`${label}: ${a} instead of ${b}`);

test('a child moved by its agent keeps its move when the physics reads its collider before the hierarchy',()=>{
 const entities=scene(),unit=entities[1],start=unit.x;updateEditorEntityHierarchy3d(entities);
 for(let frame=1;frame<=5;frame++){
  unit.x+=4;                                  // updateNavMeshAgents
  syncAffineReference3d(unit);                // rapier-physics-3d, before its step
  updateEditorEntityHierarchy3d(entities,{physicsOwnsDynamics:true});
  near(unit.x,start+4*frame,'frame '+frame);
 }
});

test('the child still follows its parent afterwards, and an unmoved child is not detached',()=>{
 const entities=scene(),[group,unit]=entities;updateEditorEntityHierarchy3d(entities);
 unit.x+=40;syncAffineReference3d(unit);updateEditorEntityHierarchy3d(entities);
 const x=unit.x;group.x+=128;syncAffineReference3d(group);syncAffineReference3d(unit);updateEditorEntityHierarchy3d(entities);
 near(unit.x,x+128,'follows the group');
});
