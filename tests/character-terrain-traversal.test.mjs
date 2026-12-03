import test from 'node:test';
import assert from 'node:assert/strict';
import {moveCharacter,characterState,defaultCharacterController,CollisionFlags} from '../js/core/character-controller-3d.js';
const box=(id,x,w,h,elevation3d=0)=>({id,type:'object',x,y:-64,w,h,depth3d:128,elevation3d,solid3d:true});
const actor=()=>({id:9,type:'player',x:0,y:0,w:16,h:64,depth3d:16,elevation3d:0,characterController:defaultCharacterController()});
test('GAME.02 step retry uses only remaining horizontal movement',()=>{
 const o=actor(),floor=box(1,-128,512,32,-.5),step=box(2,32,128,12);
 characterState(o).isGrounded=true;
 moveCharacter(o,1,-.01,0,[floor,step,o]);
 assert.ok(o.x>32,'character crosses low step');
 assert.ok(o.x<=64.001,'step retry must not add movement already consumed');
 assert.ok(o.elevation3d<=.3);
});
test('GAME.02 high obstacle cannot be climbed by a low step offset',()=>{
 const o=actor(),floor=box(1,-128,512,32,-.5),wall=box(2,32,128,64);
 characterState(o).isGrounded=true;
 const flags=moveCharacter(o,1,-.01,0,[floor,wall,o]);
 assert.ok(o.x<=16.001);assert.ok(flags&CollisionFlags.Sides);
});
