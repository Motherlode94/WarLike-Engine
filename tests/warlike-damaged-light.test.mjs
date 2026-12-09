// Intermediate damage: every master built with the vehicle kit has a damaged-light variant between it and its wreck.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {parseGlb} from '../js/assets/real-models-3d.js';
import {modelMaterials} from '../js/core/model-material-colors.js';
const file=p=>new URL('../'+p.replace(/^\.\//,''),import.meta.url),load=url=>{const b=readFileSync(file(url));return parseGlb(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength))};
const sha=url=>createHash('sha256').update(readFileSync(file(url))).digest('hex');
import * as catalogue from '../js/assets/real-models-3d.js';
import {assetStateGroups} from '../js/core/asset-browser.js';
// Masters per collection. A collection that is not on the branch under test is skipped, so the same test serves every lot.
const EXPECTED={'military-aircraft':5,'military-drones':8,'military-ships':5,'military-artillery':4,'military-structures':30,'military-vehicles':26,rail:15,airport:8,'civilian-vehicles':15,'racing-vehicles':15,motorcycles:15,'logistics-vehicles':15,'construction-vehicles':15,'agricultural-vehicles':15,'emergency-vehicles':15,'civilian-aircraft':15,'civilian-ships':15,'rail-expansion':15,'military-expansion':15,'sci-fi-vehicles':15};
const FOLDERS=Object.keys(EXPECTED).filter(f=>existsSync(file('assets/free/warlike/'+f+'/metadata.json'))),TOTAL=FOLDERS.reduce((s,f)=>s+EXPECTED[f],0);

test('damaged-light: same nodes, pivots, sockets and clips as the master; impacts and missing parts; no fire',async()=>{
 let total=0,lighter=0;
 for(const folder of FOLDERS){const meta=JSON.parse(readFileSync(file('assets/free/warlike/'+folder+'/metadata.json'),'utf8')),models=meta.models||meta.vehicles;assert.equal(models?.length,EXPECTED[folder],folder);
  for(const m of models){total++;const light=m.damagedLight,masterUrl=(m.glb||m.file).url,wreckUrl=(m.destroyed||m.wreck).url;assert.ok(light,m.id+' damagedLight');assert.match(light.url,new RegExp('/'+folder+'/damaged-light/[a-z0-9-]+\\.glb$'));assert.ok(existsSync(file(light.url)),light.url);
   assert.equal(light.sha256,sha(light.url),m.id+' sha256');assert.notEqual(light.sha256,sha(masterUrl),m.id+' differs from the master');assert.notEqual(light.sha256,sha(wreckUrl),m.id+' differs from the wreck');
   const a=load(masterUrl),b=load(light.url),nodes=g=>g.rig.nodes.map(n=>[n.name,n.parent??-1,(n.translation||[0,0,0]).map(v=>+v.toFixed(4)).join(',')].join('|'));
   assert.deepEqual(nodes(b),nodes(a),m.id+' hierarchy and pivots');assert.deepEqual(b.rig.nodes.filter(n=>n.name.startsWith('Socket_')).map(n=>n.name),a.rig.nodes.filter(n=>n.name.startsWith('Socket_')).map(n=>n.name),m.id+' sockets');
   assert.deepEqual(b.rig.animations.map(c=>c.name+':'+c.duration.toFixed(3)),a.rig.animations.map(c=>c.name+':'+c.duration.toFixed(3)),m.id+' clips');
   // Same recolourable materials as the master: a palette made for the master still applies.
   const paints=g=>modelMaterials(g).map(x=>x.name).filter(x=>/^Paint[123]$|^Insignia$/.test(x)).sort();assert.deepEqual(paints(b),paints(a),m.id+' recolourable materials');
   // One reference for the three states, in the manifest.
   assert.equal(m.states.master.sha256,sha(masterUrl));assert.equal(m.states.damagedLight.sha256,light.sha256);assert.equal(m.states.damaged.sha256,sha(wreckUrl));
   const mats=modelMaterials(b).map(x=>x.name);assert.ok(mats.some(x=>['Burnt','Rust','Hole'].includes(x)),m.id+' shows impacts');assert.ok(!mats.some(x=>/fire|smoke|flame/i.test(x)),m.id+' no fire, no smoke');
   assert.ok(light.triangles<=m.glb?.triangles||!m.glb,m.id+' never heavier than the master');if(m.glb&&light.triangles<m.glb.triangles)lighter++}}
 // Exactly the masters of the collections present: 101 for the eight collections of the base (5 + 8 + 5 + 4 + 30 + 26 + 15 + 8).
 assert.equal(total,TOTAL);assert.ok(TOTAL>=101);assert.ok(lighter>=total*.4,'parts are torn off on a good share of the models ('+lighter+' of '+total+')');
});

test('the three visual states share one browser card and retain distinct runtime references',()=>{
 // The Kit 2 models carry their three states too (rebuilt in place, no metadata.json): they are counted with the collections.
 const all=catalogue.realModels3d.filter(e=>e.states),KIT2=all.filter(e=>e.pack==='originals-kit2').length;assert.ok(KIT2===0||KIT2===125,'Kit 2: '+KIT2);assert.equal(all.length,TOTAL+KIT2);
 for(const e of all){assert.equal(e.states.master.url,e.url);assert.equal(e.states.master.sha256,e.sha256);assert.equal(e.states.damagedLight.url,e.damagedLight.url);assert.equal(e.states.damaged.url,e.damaged.url);assert.ok(!e.variantOf,e.id)}
 const rows=catalogue.realModels3d,groups=assetStateGroups(rows),byId=new Map(groups.map(g=>[g.asset.id,g]));
 const lights=rows.filter(e=>/\/damaged-light\//.test(e.url||''));
 assert.equal(lights.length,TOTAL+KIT2,'one registered intermediate state per master');
 for(const e of all){
  const light=lights.find(v=>v.stateOf===e.id);
  assert.ok(light,e.id+' intermediate runtime reference');
  assert.equal(light.url,e.states.damagedLight.url);
  assert.equal(catalogue.model3dById(light.id),light);
  const group=byId.get(e.id);assert.ok(group,e.id+' master card');
  assert.deepEqual(group.variants.map(v=>v.key),['master','damagedLight','damaged']);
  assert.equal(group.variants[1].asset.id,light.id);
  assert.equal(group.variants[2].asset.id,e.damaged.id);
  assert.ok(!byId.has(light.id),light.id+' hidden as separate card');
  assert.ok(!byId.has(e.damaged.id),e.damaged.id+' hidden as separate card');
 }
 // The wreck entries that already existed keep their identifiers (older projects may reference them).
 // The Kit 2 never had wreck entries of its own: its damaged state is the reference expanded from `states`.
 for(const e of all.filter(e=>e.pack!=='originals-kit2'))assert.ok(catalogue.realModels3d.some(w=>w.id===e.damaged.id&&w.variantOf===e.id),e.id+' wreck entry kept')
});
