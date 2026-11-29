import test from 'node:test';
import assert from 'node:assert/strict';
import {readDetector} from '../js/core/paranormal-detector.js';
test('active detector measures nearby sources and drains battery',()=>{const r=readDetector({active:true,battery:100,range:100},[{strength:1}],()=>50,.1);assert.equal(r.reading,.5);assert.ok(r.config.battery<100);assert.equal(readDetector({active:true,battery:0},[],()=>0,.1).reading,0);});
