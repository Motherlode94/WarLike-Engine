import test from 'node:test';
import assert from 'node:assert/strict';
import {hauntObject} from '../js/core/paranormal-haunted-object.js';
test('haunted objects respect activation and cooldown',()=>{assert.equal(hauntObject({kind:'door'},{triggered:true,distance:10}).intent,'toggleDoor');assert.equal(hauntObject({kind:'mirror'},{triggered:true,distance:10,cooldown:1}),null);assert.equal(hauntObject({kind:'prop'},{triggered:true,distance:1000}),null);});
