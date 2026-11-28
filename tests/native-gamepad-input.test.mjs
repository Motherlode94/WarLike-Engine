import test from 'node:test';
import assert from 'node:assert/strict';
import {pollGamepadInput,resetGamepadInput,createGameInputProfile,inspectInputActions,resolveInputKeys} from '../js/core/input-actions.js';
const input=()=>({keys:new Set(['k']),keyPresses:new Set()});
const pad=(pressed=false,axes=[0,0])=>({index:0,connected:true,buttons:[{pressed,value:pressed?1:0}],axes});
test('buttons and axes project through the same native serialized bindings',()=>{
 const i=input(),owner={inputActions:createGameInputProfile('slime','gamepad')};assert.deepEqual(inspectInputActions(owner.inputActions),[]);pollGamepadInput(i,{pads:[pad(true,[0,-.8])]});const keys=resolveInputKeys(owner,i.keys);assert(keys.has('space'));assert(keys.has('w'));assert(i.keyPresses.has('gamepad0:button0'));assert(i.keys.has('k'));
 i.keyPresses.clear();pollGamepadInput(i,{pads:[pad(true,[0,-.8])]});assert.equal(i.keyPresses.size,0);
});
test('disconnect clears held and pending device tokens without touching keyboard keys',()=>{
 const i=input();pollGamepadInput(i,{pads:[pad(true)]});pollGamepadInput(i,{pads:[]});assert.deepEqual([...i.keys],['k']);assert.equal(i.keyPresses.size,0);resetGamepadInput(i);assert(i.keys.has('k'));
});
test('dead zone, malformed values and disconnected pads cannot produce drift',()=>{
 const i=input();pollGamepadInput(i,{pads:[pad(false,[.2,NaN]),{...pad(true),connected:false}]});assert.deepEqual([...i.keys],['k']);
});
test('paused input must return to neutral before generating new actions',()=>{
 const i=input();pollGamepadInput(i,{pads:[pad(true)],enabled:false});pollGamepadInput(i,{pads:[pad(true)]});assert(!i.keys.has('gamepad0:button0'));pollGamepadInput(i,{pads:[pad(false)]});pollGamepadInput(i,{pads:[pad(true)]});assert(i.keyPresses.has('gamepad0:button0'));
});
test('Horror and vehicle profiles keep their native semantic actions',()=>{
 const horror={inputActions:createGameInputProfile('horror','gamepad')};assert(!resolveInputKeys(horror,new Set(['gamepad0:button11'])).has('control'));assert(resolveInputKeys(horror,new Set(['gamepad0:button11'])).has('c'));
 const car={inputActions:createGameInputProfile('racing','gamepad')};assert(resolveInputKeys(car,new Set(['gamepad0:button1']),{context:'vehicle'}).has('space'));
});
