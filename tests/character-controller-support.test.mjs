import test from 'node:test';
import assert from 'node:assert/strict';
import {loadRapier3d,createRapierScene,disposeRapierScene,moveRapierCharacter3d} from '../js/core/rapier-physics-3d.js';
import {createCleanStarterScene3d} from '../js/core/clean-starter-scene.js';
import {addObjectComponent} from '../js/core/component-definitions.js';

// A Character Controller added as in the editor, 0.5 m above the starter ground (top at 0.25 m).
function walker(){
 const o={id:10,name:'Marcheur',type:'mesh3d',x:0,y:0,w:129,h:135,depth3d:90,elevation3d:.5};
 addObjectComponent(o,'characterController','3d');return o;
}

test('a large downward move of a Character Controller stops on a flat support instead of going through it',async()=>{
 const api=await loadRapier3d(),entities=[...createCleanStarterScene3d(),walker()],o=entities.at(-1);
 assert.equal(o.collision3d,true,'Add Component › Character Controller makes the object collide');
 const scene=createRapierScene(api,entities);
 try{
  // The first move of a game, before any physics step, and a slow frame: 0.3 m down at once.
  moveRapierCharacter3d(scene,o,0,0,-.3*64,{entities});
  assert.ok(Math.abs(o.elevation3d-.25)<.01,'stopped on the ground top (0.25 m), not inside: '+o.elevation3d);
  // It stays there: walking with gravity never sinks it.
  for(let i=0;i<30;i++)moveRapierCharacter3d(scene,o,.05*64,0,-.15*64,{entities});
  assert.ok(o.elevation3d>.24&&o.elevation3d<.26,'still on the ground after walking: '+o.elevation3d);
  assert.ok(o.x>1.4*64,'it walked: '+o.x/64+' m');
 }finally{disposeRapierScene(scene)}
});
