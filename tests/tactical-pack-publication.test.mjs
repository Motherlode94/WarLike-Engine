import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
const root=new URL('../',import.meta.url),dir='assets/free/warlike/tactical-pack/';
const provenance=JSON.parse(readFileSync(new URL(dir+'PROVENANCE.json',root)));
test('public Tactical Pack binaries require documented owner authorization, Pro evidence and model hashes',()=>{
 const tracked=execFileSync('git',['ls-files','--',dir],{cwd:root,encoding:'utf8'}).split('\n').filter(p=>p.endsWith('.glb'));
 if(!tracked.length)return;
 assert.equal(provenance.publicRedistributionApproved,true,'Binary publication is pending rights review');
 assert.equal(provenance.publicationAuthorization?.confirmed,true);
 assert.equal(provenance.evidence.subscriptionScreenshot.received,true);
 assert.equal(tracked.length,23);assert.equal(provenance.assets.length,23);
 for(const asset of provenance.assets)assert.match(asset.sha256,/^[a-f0-9]{64}$/,asset.id);
});
test('pack notices reserve rights and do not inherit the engine code license',()=>{
 assert.equal(provenance.licenseIdentifier,'LicenseRef-WarLike-Tactical-Pack-Reserved');
 const license=readFileSync(new URL(dir+'LICENSE.md',root),'utf8');
 assert.match(license,/droits réservés/);assert.match(license,/Aucune licence CC0, MIT/);
 assert.equal(provenance.assets.length,23);assert.equal(provenance.modifications.animationClips,127);
});
