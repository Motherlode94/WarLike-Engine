// Verify the 61 Iron Defiance source records against existing GLBs.
// 55 records must resolve to a real GLB + catalogue entry; the 6 remaining
// sources stay explicitly review-required. Nothing is deleted or renamed.
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {parseGlb} from '../js/assets/real-models-3d.js';
import {warlikeOriginalModels3d} from '../js/assets/warlike-original-models.js';
import {warlikeRealisticModels3d} from '../js/assets/warlike-realistic-assets.js';
import {createHumanoidAvatar,inspectHumanoidAvatar,humanoidBones} from '../js/core/humanoid-avatar.js';

const root=new URL('../',import.meta.url);
const inventoryPath='assets/free/warlike/source-imports/iron-defiance/inventory.json';
assert.ok(existsSync(new URL(inventoryPath,root)),'Inventaire des sources Iron Defiance absent');
const inventory=JSON.parse(readFileSync(new URL(inventoryPath,root),'utf8'));
const records=inventory.records||[];
assert.equal(records.length,61,'61 sources attendues');
const catalogue=new Map([...warlikeOriginalModels3d,...warlikeRealisticModels3d].map(a=>[a.id,a]));
const moving=/wheel|rotor|turret|ramp|door|track|propeller|bank|mast|sensor|gun|launcher|leg|stride/i;
const report={status:'PASS',records:records.length,verifiedGlb:0,reviewRequired:[],characters:[],vehicles:[],visualCertification:false};

for(const record of records){
 if(record.classification==='review-required'){
  assert.ok(!record.referenceGlb,record.name+' ne doit pas annoncer de GLB vérifié');
  report.reviewRequired.push({name:record.name,type:record.type,reason:'Aucune correspondance GLB vérifiée : inspection et conversion éventuelle requises'});
  continue;
 }
 assert.ok(record.referenceGlb,record.name+' sans GLB de référence');
 const path='assets/free/warlike/'+record.referenceGlb;
 assert.ok(existsSync(new URL(path,root)),record.name+' GLB absent : '+path);
 const raw=readFileSync(new URL(path,root));
 const geometry=parseGlb(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.length));
 assert.ok(geometry.triangleCount>0,record.name+' géométrie vide');
 for(const id of record.catalogIds||[])assert.ok(catalogue.has(id),record.name+' id catalogue absent : '+id);
 report.verifiedGlb++;
 if(record.type.startsWith('characters/')){
  const avatar=createHumanoidAvatar(geometry.rig);
  const mapped=humanoidBones.filter(slot=>avatar.bones[slot]).length;
  report.characters.push({name:record.name,mappedSlots:mapped,totalSlots:humanoidBones.length,
   avatarErrors:inspectHumanoidAvatar(avatar,geometry.rig),clips:(geometry.rig?.animations||[]).map(c=>c.name)});
 }
 if(record.type.startsWith('vehicles/')){
  const clips=(geometry.rig?.animations||[]).map(c=>c.name);
  const catalogueClips=[...new Set((record.catalogIds||[]).flatMap(id=>catalogue.get(id)?.animationClips||[]))];
  report.vehicles.push({name:record.name,clips,movingPartClips:[...new Set([...clips,...catalogueClips].filter(c=>moving.test(c)))],
   needsMovingPartAuthoring:![...clips,...catalogueClips].some(c=>moving.test(c))});
 }
}
assert.equal(report.verifiedGlb,55,'55 correspondances GLB vérifiées attendues');
assert.equal(report.reviewRequired.length,6,'6 sources à examiner attendues');
console.log(JSON.stringify(report,null,2));
