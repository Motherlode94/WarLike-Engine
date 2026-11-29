import test from 'node:test';
import assert from 'node:assert/strict';
import {stepHunt} from '../js/core/paranormal-hunt.js';
test('hunt transitions and cooldown prevent repeat activation',()=>{let r=stepHunt(null,.1,{warning:.1},{trigger:true});assert.equal(r.event,'huntWarning');r=stepHunt(r.state,.1,{duration:.1});assert.equal(r.event,'huntStart');r=stepHunt(r.state,.1,{cooldown:1},{trigger:true});assert.equal(r.event,'huntEnd');assert.equal(stepHunt(r.state,.1,{}, {trigger:true}).event,null);});
