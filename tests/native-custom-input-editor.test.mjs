import test from 'node:test';
import assert from 'node:assert/strict';
import {editCustomInputAction,removeCustomInputAction} from '../js/ui/generic-component-inspector.js';
import {defaultInputActions,inputActionPressed} from '../js/core/input-actions.js';
test('custom actions are editable bindings consumed by the native action query',()=>{
 const config={...defaultInputActions(),unknown:{keep:42}};assert.equal(editCustomInputAction(config,'use','v,gamepad0:button2').ok,true);assert(inputActionPressed({inputActions:config},'use',['v']));assert.equal(editCustomInputAction(config,'useItem','k','use').ok,true);assert(!Object.hasOwn(config.customActions,'use'));assert(inputActionPressed({inputActions:config},'useItem',['k']));assert.deepEqual(config.unknown,{keep:42});assert.equal(removeCustomInputAction(config,'useItem'),true);
});
test('invalid names, duplicate native actions and invalid bindings never change project data',()=>{
 const config={...defaultInputActions(),customActions:{use:'v'}};
 for(const [name,binding] of [['forward','k'],['use','k'],['__proto__','v'],['constructor','v'],['bad name','v'],['newAction','invalid-key'],['newAction','']]){const before=structuredClone(config);assert.equal(editCustomInputAction(config,name,binding).ok,false);assert.deepEqual(config,before);}
});
test('unknown old registry formats survive inspection and failed edits',()=>{
 const config={customActions:['legacy']},before=structuredClone(config);assert.equal(editCustomInputAction(config,'use','v').ok,false);assert.deepEqual(config,before);
});
