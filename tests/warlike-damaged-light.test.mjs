// Intermediate damage: every master built with the vehicle kit has a damaged-light variant between it and its wreck.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {parseGlb} from '../js/assets/real-models-3d.js';
import {modelMaterials} from '../js/core/model-material-colors.js';
const file=p=>new URL('../'+p.replace(/^\.\//,''),import.meta.url),load=url=>{const b=readFileSync(file(url));return parseGlb(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength))};
const sha=url=>createHash('sha256').update(readFileSync(file(url))).digest('hex');
// Priority lots first: aircraft, drones, ships.
const FOLDERS=['military-aircraft','military-drones','military-ships','military-artillery','military-structures','military-vehicles','rail','airport'];

test('damaged-light: same nodes, pivots, sockets and clips as the master; impacts and missing parts; no fire',async()=>{
 let total=0,lighter=0;
 for(const folder of FOLDERS){const meta=JSON.parse(readFileSync(file('assets/free/warlike/'+folder+'/metadata.json'),'utf8')),models=meta.models||meta.vehicles;assert.ok(models?.length,folder);
  for(const m of models){total++;const light=m.damagedLight,masterUrl=(m.glb||m.file).url,wreckUrl=(m.destroyed||m.wreck).url;assert.ok(light,m.id+' damagedLight');assert.match(light.url,new RegExp('/'+folder+'/damaged-light/[a-z0-9-]+\\.glb$'));assert.ok(existsSync(file(light.url)),light.url);
   assert.equal(light.sha256,sha(light.url),m.id+' sha256');assert.notEqual(light.sha256,sha(masterUrl),m.id+' differs from the master');assert.notEqual(light.sha256,sha(wreckUrl),m.id+' differs from the wreck');
   const a=load(masterUrl),b=load(light.url),nodes=g=>g.rig.nodes.map(n=>[n.name,n.parent??-1,(n.translation||[0,0,0]).map(v=>+v.toFixed(4)).join(',')].join('|'));
   assert.deepEqual(nodes(b),nodes(a),m.id+' hierarchy and pivots');assert.deepEqual(b.rig.nodes.filter(n=>n.name.startsWith('Socket_')).map(n=>n.name),a.rig.nodes.filter(n=>n.name.startsWith('Socket_')).map(n=>n.name),m.id+' sockets');
   assert.deepEqual(b.rig.animations.map(c=>c.name+':'+c.duration.toFixed(3)),a.rig.animations.map(c=>c.name+':'+c.duration.toFixed(3)),m.id+' clips');
   const mats=modelMaterials(b).map(x=>x.name);assert.ok(mats.some(x=>['Burnt','Rust','Hole'].includes(x)),m.id+' shows impacts');assert.ok(!mats.some(x=>/fire|smoke|flame/i.test(x)),m.id+' no fire, no smoke');
   assert.ok(light.triangles<=m.glb?.triangles||!m.glb,m.id+' never heavier than the master');if(m.glb&&light.triangles<m.glb.triangles)lighter++}}
 assert.ok(total>=100,String(total));assert.ok(lighter>=total*.4,'parts are torn off on a good share of the models ('+lighter+' of '+total+')');
});
