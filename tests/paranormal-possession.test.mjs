import test from 'node:test';
import assert from 'node:assert/strict';
import {stepPossession} from '../js/core/paranormal-possession.js';
test('possession starts and releases with hysteresis',()=>{let s=stepPossession({progress:.99},.1,{exposure:1});assert.equal(s.possessed,true);for(let i=0;i<20;i++)s=stepPossession(s,.1,{resistance:1});assert.equal(s.possessed,false);});
