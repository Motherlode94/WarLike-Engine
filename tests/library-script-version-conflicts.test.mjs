import test from 'node:test';
import assert from 'node:assert/strict';
import {planBundleScripts} from '../js/core/library-bundle.js';
const script=(id,hash,filename='Test.wls')=>({id,sha256:hash.repeat(64),filename,text:'Update(){}'});
test('new, unchanged and conflicting script versions are distinguished',()=>{const installed=[script('same','a'),script('changed','a'),script('renamed','b')];const bundle={scripts:[script('same','a'),script('changed','b'),script('renamed','b','Other.wls'),script('new','c')]};const snapshot=JSON.stringify(installed);const p=planBundleScripts(bundle,installed);assert.deepEqual(p.unchanged,['same']);assert.deepEqual(p.conflicts.map(x=>x.new.id),['changed','renamed']);assert.equal(JSON.stringify(installed),snapshot)});
