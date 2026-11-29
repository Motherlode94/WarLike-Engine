import test from 'node:test';
import assert from 'node:assert/strict';
import {spiritIntent} from '../js/core/paranormal-spirit.js';
test('spirit intent depends on range and sanity',()=>{assert.equal(spiritIntent({kind:'ghost'},{distance:100,visible:true,sanity:20}),'hunt');assert.equal(spiritIntent({kind:'ghost'},{distance:500}),'dormant');assert.equal(spiritIntent({enabled:false},{}),'idle');});
