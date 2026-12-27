import test from 'node:test';
import assert from 'node:assert/strict';
import {get3dAsset} from '../js/assets/catalog-3d.js';
import {initializeEditableTerrain} from '../js/core/gaia-terrain-sculpt.js';
import {validBiomeMap,ensureBiomeMap,addBiome,updateBiome,removeBiome,setBiomeTransition,paintBiome,fillBiome,biomeSampler,paintBiomeGround,BIOME_LIMIT} from '../js/core/gaia-biome-map.js';
import {defaultGaiaSpawner,spawnerEntity,spawnerItemFor,spawnerInstances,SPAWNER_STRIDE} from '../js/core/gaia-spawner.js';
const terrain=(size=120)=>{const o={id:1,name:'T',type:'mesh3d',x:-size*32,y:-size*32,w:size*64,h:16,depth3d:size*64,elevation3d:0};initializeEditableTerrain(o,{maxHeight:40});return o};
const plants=(biome,more={})=>spawnerEntity(2,'S',{...defaultGaiaSpawner(3),rules:{...defaultGaiaSpawner(1).rules,density:12,spacing:0},items:[spawnerItemFor(get3dAsset('warlike-kit2-oak-tree'))],...(biome?{biome}:{}),...more});
const points=(s,list)=>spawnerInstances(s,list).chunks.flatMap(c=>Array.from({length:c.count},(_,i)=>[c.data[i*SPAWNER_STRIDE],c.data[i*SPAWNER_STRIDE+2]]));

test('several biomes on one terrain: shares add up to 1 and a border is progressive',()=>{
 const t=terrain(),a=addBiome(t,{name:'Forêt',preset:'pine'}),b=addBiome(t,{name:'Désert',preset:'desert'});fillBiome(t,a.id);for(let z=-60;z<=60;z+=8)paintBiome(t,{biome:b.id,x:70,z,radius:70});
 setBiomeTransition(t,20);const s=biomeSampler(t),line=[-40,-10,-5,0,5,10,40].map(x=>s.weights(x,0));for(const w of line)assert.ok(Math.abs(w.reduce((x,y)=>x+y,0)-1)<1e-5);
 const desert=line.map(w=>w[2]);assert.ok(desert[0]<1e-6);assert.ok(desert.at(-1)>1-1e-5);assert.ok(desert.every((v,i)=>!i||v>=desert[i-1]-1e-6));assert.ok(desert.filter(v=>v>.05&&v<.95).length>=2,'a zone where both live');
 setBiomeTransition(t,0);assert.ok([0,1].includes(Math.round(biomeSampler(t).weight(b.id,-20,0)*1000)/1000));
});
test('plants follow their biome, and the base vegetation gives way to a painted one',()=>{
 const t=terrain(),b=addBiome(t,{name:'Forêt',preset:'pine'});setBiomeTransition(t,6);assert.equal(points(plants(b.id),[t]).length,0,'nothing before painting');
 paintBiome(t,{biome:b.id,x:20,z:0,radius:25});const inside=points(plants(b.id),[t]),base=points(plants(''),[t]);
 assert.ok(inside.length>100&&inside.every(p=>Math.hypot(p[0]-20,p[1])<33));assert.ok(base.length>200&&base.every(p=>Math.hypot(p[0]-20,p[1])>17));
 assert.ok(points(plants('',{everywhere:true}),[t]).some(p=>Math.hypot(p[0]-20,p[1])<10));
});
test('another draw replants the brushed zone only',()=>{
 const t=terrain(),b=addBiome(t,{name:'Forêt',preset:'pine'});fillBiome(t,b.id);const key=p=>p.join(':'),before=points(plants(b.id),[t]);paintBiome(t,{mode:'redraw',x:-30,z:0,radius:15});const after=new Set(points(plants(b.id),[t]).map(key));
 assert.ok(before.filter(p=>Math.hypot(p[0]+30,p[1])>20).every(p=>after.has(key(p))),'untouched outside');assert.ok(before.filter(p=>Math.hypot(p[0]+30,p[1])<10).filter(p=>after.has(key(p))).length<3,'new places inside');
});
test('the ground is recoloured where a biome is painted, inside the brushed area only',()=>{
 const t=terrain(),h=t.terrainHeightfield,b=addBiome(t,{name:'Désert',preset:'desert'});setBiomeTransition(t,4);const before=[...h.paint],revision=t.terrainRevision3d||0;paintBiome(t,{biome:b.id,x:0,z:0,radius:20});
 assert.ok(paintBiomeGround(t,{x:0,z:0,radius:20})>50);assert.equal(t.terrainRevision3d,revision+1);const n=h.resolution,at=(x,z)=>h.paint[Math.round((z/h.size+.5)*(n-1))*n+Math.round((x/h.size+.5)*(n-1))];
 assert.ok(['sand','soil'].includes(at(0,0)));assert.equal(at(50,50),before[0]);h.paint=h.paint.map(()=>'rock');paintBiomeGround(t,{x:0,z:0,radius:5});assert.equal(at(18,0),'rock','outside the area nothing moves');
 updateBiome(t,b.id,{ground:{base:'snow',patches:0}});paintBiomeGround(t);assert.equal(at(0,0),'snow');
});
test('saved, erased and removed biomes; limits; unreadable data kept',()=>{
 const t=terrain(),a=addBiome(t,{name:'A',preset:'pine'});paintBiome(t,{biome:a.id,x:0,z:0,radius:30});const copy=JSON.parse(JSON.stringify(t));assert.ok(validBiomeMap(copy.gaiaBiomes3d));assert.deepEqual(biomeSampler(copy).weights(3,4),biomeSampler(t).weights(3,4));
 paintBiome(t,{mode:'erase',x:0,z:0,radius:60});assert.equal(biomeSampler(t).weight(a.id,0,0),0);paintBiome(t,{biome:a.id,x:0,z:0,radius:30});removeBiome(t,a.id);assert.ok(!/[A-L]/.test(t.gaiaBiomes3d.cells));
 for(let i=0;i<BIOME_LIMIT;i++)addBiome(t,{name:'B'+i});assert.throws(()=>addBiome(t,{name:'trop'}),/au plus/);assert.throws(()=>paintBiome(t,{biome:'absent',x:0,z:0}));
 const odd=terrain();odd.gaiaBiomes3d={schema:'later',x:1};assert.throws(()=>ensureBiomeMap(odd),/illisible/);assert.deepEqual(odd.gaiaBiomes3d,{schema:'later',x:1});assert.equal(biomeSampler(odd),null);
});
