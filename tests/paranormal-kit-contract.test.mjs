import test from 'node:test';
import assert from 'node:assert/strict';
// Merge PH.01–PH.09 before this acceptance suite. No mocks of the gameplay helpers.
import {defaultSanity,stepSanity} from '../js/core/paranormal-sanity.js';
import {spiritIntent} from '../js/core/paranormal-spirit.js';
import {stepManifestation} from '../js/core/paranormal-manifestation.js';
import {readDetector} from '../js/core/paranormal-detector.js';
import {stepPossession} from '../js/core/paranormal-possession.js';
import {paranormalAtmosphere} from '../js/core/paranormal-atmosphere.js';
import {recordEvidence,evidenceProgress} from '../js/core/paranormal-evidence.js';
import {hauntObject} from '../js/core/paranormal-haunted-object.js';
import {stepHunt} from '../js/core/paranormal-hunt.js';
test('investigation to hunt: explicit caller orchestration and JSON state roundtrip',()=>{
 let sanity={...defaultSanity(),value:36};
 for(let i=0;i<10;i++)sanity=stepSanity(sanity,.1,1);
 assert.equal(spiritIntent({kind:'ghost'},{distance:20,visible:true,sanity:sanity.value}),'hunt');
 const detector=readDetector({active:true,battery:100,range:100},[{strength:1}],()=>20,.1);
 assert.ok(detector.reading>.5);
 const {journal}=recordEvidence([],{id:'emf-1',kind:'emf',time:1});
 assert.equal(evidenceProgress(JSON.parse(JSON.stringify(journal)),['emf']).complete,true);
 const manifestation=stepManifestation({elapsed:.95,index:0},.1,{interval:1});
 assert.equal(paranormalAtmosphere(manifestation.event).cue,'door');
 assert.equal(hauntObject({kind:'door'},{triggered:true,distance:10}).intent,'toggleDoor');
 assert.equal(stepPossession({progress:.99},.1,{exposure:1}).possessed,true);
 assert.equal(stepHunt(null,.1,{}, {trigger:true}).event,'huntWarning');
 assert.deepEqual(JSON.parse(JSON.stringify(sanity)),sanity);
});
