import test from 'node:test';
import assert from 'node:assert/strict';
import {stepManifestation} from '../js/core/paranormal-manifestation.js';
test('scheduler emits only after interval',()=>{assert.equal(stepManifestation({elapsed:0,index:0},.1,{interval:1}).event,null);assert.equal(stepManifestation({elapsed:.95,index:0},.1,{interval:1}).event,'knock');});
