import test from 'node:test';
import assert from 'node:assert/strict';
import {paranormalAtmosphere} from '../js/core/paranormal-atmosphere.js';
test('blackout and cues are bounded',()=>{assert.deepEqual(paranormalAtmosphere('blackout'),{light:0,cue:null});assert.equal(paranormalAtmosphere('knock').cue,'door');assert.equal(paranormalAtmosphere('unknown').cue,null);});
