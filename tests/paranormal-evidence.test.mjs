import test from 'node:test';
import assert from 'node:assert/strict';
import {recordEvidence,evidenceProgress} from '../js/core/paranormal-evidence.js';
test('journal prevents duplicates and tracks objectives',()=>{const e={id:'1',kind:'emf',time:2};const r=recordEvidence([],e);assert.equal(r.added,true);assert.equal(recordEvidence(r.journal,e).added,false);assert.equal(evidenceProgress(r.journal,['emf']).complete,true);assert.equal(evidenceProgress(r.journal,['voice']).complete,false);});
