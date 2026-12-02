import test from 'node:test';
import assert from 'node:assert/strict';
import {defaultInputActions} from '../js/core/input-actions.js';
import {resetSequences,updateSequences,sequenceRuntime,queueSequenceInteraction} from '../js/core/logic-sequences.js';
const setup=(key='e',config={})=>{resetSequences();const p={id:10,type:'player',x:0,y:0,w:24,h:64,inputActions:{...defaultInputActions(),replaceDefaults:true,interact:'u',...config}},door={id:20,type:'object',x:20,y:0,w:24,h:24,sequence:{event:'interact',key,radius:96,instructions:[{type:'addVariable',key:'used',value:1}]}};return {p,door,tick:(keys=[],pressed=[])=>updateSequences(.02,{playing:true,entities:[p,door],player:p,keys:new Set(keys),pressedKeys:new Set(pressed)})}};
test('default interaction follows player remapping, taps and held state',()=>{const {tick}=setup();tick(['e'],['e']);assert.equal(sequenceRuntime.globals.used,undefined);tick();tick([],['u']);assert.equal(sequenceRuntime.globals.used,1);tick();tick(['u'],['u']);tick(['u']);assert.equal(sequenceRuntime.globals.used,2)});
test('explicit old keys and additive defaults stay usable',()=>{let f=setup('k');f.tick(['u'],['u']);assert.equal(sequenceRuntime.globals.used,undefined);f.tick(['k'],['k']);assert.equal(sequenceRuntime.globals.used,1);f=setup('e',{replaceDefaults:false});f.tick(['e'],['e']);assert.equal(sequenceRuntime.globals.used,1)});
test('range still gates a remapped interaction',()=>{const f=setup();f.p.x=1000;f.tick(['u'],['u']);assert.equal(sequenceRuntime.globals.used,undefined);f.tick();f.p.x=0;f.tick(['u'],['u']);assert.equal(sequenceRuntime.globals.used,1)});

test('explicit UI/coop interaction requests still work',()=>{const f=setup();f.tick();assert.equal(sequenceRuntime.globals.used,undefined,'nothing without a request');queueSequenceInteraction(f.p.id,f.door.id);f.tick();assert.equal(sequenceRuntime.globals.used,1)});
