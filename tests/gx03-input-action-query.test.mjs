import test from 'node:test';
import assert from 'node:assert/strict';
import {inputActionPressed,inputActionState,resolveInputKeys,createGameInputProfile} from '../js/core/input-actions.js';
test('custom actions and edges share serialized input bindings',()=>{
 const owner={inputActions:{forward:'i',replaceDefaults:true,customActions:{flashlight:'f,gamepad0:button2'}}};
 assert.equal(inputActionPressed(owner,'forward',['i']),true);
 assert.equal(inputActionPressed(owner,'forward',['w']),false);
 assert.equal(resolveInputKeys(owner,['i']).has('w'),true);
 assert.deepEqual(inputActionState(owner,'flashlight',['f'],[]),{held:true,pressed:true,released:false});
 assert.deepEqual(inputActionState(owner,'flashlight',[],['f']),{held:false,pressed:false,released:true});
 assert.equal(inputActionPressed(owner,'flashlight',['gamepad0:button2']),true);
 assert.equal(inputActionPressed(owner,'unknown',['f']),false);
 assert.equal(inputActionPressed({inputActions:{enabled:false}},'forward',['w']),false);
});

test('Horror native actions and named queries share old custom and new explicit bindings',()=>{
 const legacy={inputActions:{replaceDefaults:true,customActions:{flashlight:'f,gamepad0:button2'}}};
 for(const keys of [['f'],['gamepad0:button2']]){
  assert.equal(inputActionPressed(legacy,'flashlight',keys),true);
  assert.equal(resolveInputKeys(legacy,keys).has('l'),true);
 }
 const owner={inputActions:{...legacy.inputActions,flashlight:'g',crouch:'x',dodge:'alt'}};
 assert.equal(inputActionPressed(owner,'flashlight',['f']),false);
 assert.equal(inputActionPressed(owner,'flashlight',['g']),true);
 const raw=['g','x'],before=JSON.stringify(owner),projected=resolveInputKeys(owner,raw);
 assert(projected.has('l')&&projected.has('c'));assert(!projected.has('control'));
 assert.deepEqual(raw,['g','x']);assert.equal(JSON.stringify(owner),before);
 assert.deepEqual(inputActionState(owner,'crouch',['x'],[]),{held:true,pressed:true,released:false});
 assert.deepEqual(inputActionState(owner,'flashlight',[],['g']),{held:false,pressed:false,released:true});
});
test('projection reads the original array or Set before replacing default keys',()=>{
 const owner={inputActions:{replaceDefaults:true,forward:'i',left:'w'}};
 for(const keys of [['w'],new Set(['w'])]){
  const projected=resolveInputKeys(owner,keys);assert(projected.has('a'));assert(!projected.has('w'));
  assert.equal(inputActionPressed(owner,'left',keys),true);
 }
});
test('Horror profiles crouch without spending dodge and retain flashlight queries',()=>{
 for(const layout of ['azerty','qwerty']){
  const owner={inputActions:createGameInputProfile('horror',layout)};
  const projected=resolveInputKeys(owner,['control']);assert(projected.has('c'));assert(!projected.has('control'));
  assert(inputActionPressed(owner,'flashlight',['l']));assert(!inputActionPressed(owner,'dodge',['control']));
 }
});
