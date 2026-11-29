import test from 'node:test';
import assert from 'node:assert/strict';
import {defaultSanity,stepSanity} from '../js/core/paranormal-sanity.js';
test('exposure drains and recovery restores sanity',()=>{const c=defaultSanity(),a=stepSanity(c,.1,1);assert.ok(a.value<c.value);assert.ok(a.stress>0);assert.ok(stepSanity(a,.1,0).value>a.value);assert.equal(c.value,100);});
