// Gaia planting by chunks: a local change plants again only the ground it touched, and gives exactly what a full
// planting would; physics and NavMesh read the chunks they need; lighter meshes keep the silhouette.
import test from 'node:test';
import assert from 'node:assert/strict';
import {defaultGaiaSpawner,spawnerItemFor,spawnerEntity} from '../js/core/gaia-spawner.js';
import {createGaiaPlanting,gaiaPlanting,natureColliders} from '../js/core/gaia-planting.js';
import {addBiome,paintBiome,setBiomeTransition,paintBiomeGround} from '../js/core/gaia-biome-map.js';
import {get3dAsset} from '../js/assets/catalog-3d.js';
import {loadRapier3d,createRapierScene,stepRapierScene,raycastRapierScene3d,disposeRapierScene} from '../js/core/rapier-physics-3d.js';
import {initializeEditableTerrain} from '../js/core/gaia-terrain-sculpt.js';
import {calculateAgentPath,defaultNavMeshAgent} from '../js/core/nav-mesh-agent.js';
import {clusterCorners3d,mergedLod3d} from '../js/core/mesh-lod.js';
import {plantLodDistances,plantShare} from '../js/core/gaia-planting-view.js';

const terrain=(size=200,f=()=>.2)=>{const o={id:1,name:'Terrain',type:'mesh3d',x:-size*32,y:-size*32,w:size*64,h:16,depth3d:size*64,elevation3d:0,enabled:true,collision3d:true,solid3d:true,terrainRevision3d:1};const t=initializeEditableTerrain(o,{maxHeight:40}),n=t.resolution;for(let i=0;i<n*n;i++)t.heights[i]=f(i%n/(n-1),Math.floor(i/n)/(n-1));t.paint=Array(n*n).fill('grass');return o};
/** Changes the samples of a square of the ground, in metres. */
const patch=(o,x,z,half,change)=>{const t=o.terrainHeightfield,n=t.resolution,step=t.size/(n-1);for(let i=0;i<n*n;i++)if(Math.abs(i%n*step-t.size/2-x)<=half&&Math.abs(Math.floor(i/n)*step-t.size/2-z)<=half)change(t,i);o.terrainRevision3d++};
const spawner=(id=2,rules={},change={})=>{const d=defaultGaiaSpawner(7);return spawnerEntity(id,'Trees',{...d,rules:{...d.rules,density:6,spacing:2.5,edge:0,...rules},items:[spawnerItemFor(get3dAsset('free-nature-kit-tree-oak'))],...change})};
const all=(planting,plan)=>plan.chunkKeys().map(([x,z])=>planting.chunk(plan,x,z).parts.map(p=>[p.item,p.count,Buffer.from(p.data.buffer).toString('base64')]));
/** What the kept planting gives after a change, how many chunks were planted again, and what a fresh planting gives. */
const compare=(planting,entities,change)=>{const plan=()=>planting.plan(2);planting.sync(entities);all(planting,plan());const before=planting.stats.computed;change();planting.sync(entities);const kept=all(planting,plan()),fresh=createGaiaPlanting();fresh.sync(entities);return {again:planting.stats.computed-before,kept,full:all(fresh,fresh.plan(2)),chunks:plan().chunkKeys().length}};

test('a local change plants again only the chunks it touches, exactly as a full planting would',()=>{
 const ground=terrain(200,(x,z)=>.02*Math.sin(x*9)*Math.cos(z*7)+.1),biomed=addBiome(ground,{name:'A',preset:'pine'}),s=spawner(2,{slopeMax:25},{everywhere:true}),entities=[ground,s],planting=createGaiaPlanting();setBiomeTransition(ground,6);
 const check=(label,most,change)=>{const r=compare(planting,entities,change);assert.deepEqual(r.kept,r.full,label+': same as a full planting');assert.ok(r.again>0&&r.again<=most,`${label}: ${r.again} of ${r.chunks} chunks`)};
 check('sculpt',4,()=>patch(ground,-54,6,4,(t,i)=>{t.heights[i]+=.05}));
 check('paint',4,()=>patch(ground,66,66,4,(t,i)=>{t.paint[i]='rock'}));
 check('building',4,()=>entities.push({id:5,name:'House',type:'mesh3d',x:30*64,y:-40*64,w:640,h:320,depth3d:640,elevation3d:0,enabled:true,collision3d:true,solid3d:true}));
 check('building moved',8,()=>{entities[2].x=-70*64});
 check('redraw',4,()=>paintBiome(ground,{mode:'redraw',x:-60,z:60,radius:6}));
 s.gaiaSpawner3d.everywhere=false;s.gaiaSpawner3d.biome=biomed.id;planting.sync(entities);
 check('biome',9,()=>paintBiome(ground,{biome:biomed.id,x:40,z:40,radius:14}));
 check('biome and its ground',9,()=>{paintBiome(ground,{biome:biomed.id,x:-50,z:-50,radius:14});paintBiomeGround(ground,{x:-50,z:-50,radius:14})});
 const before=planting.stats.computed;planting.sync(entities);all(planting,planting.plan(2));assert.equal(planting.stats.computed,before,'nothing changed: nothing planted');
});
test('chunks planted in any order meet without a gap or a double',()=>{
 const ground=terrain(),s=spawner(2,{density:20,spacing:3}),one=createGaiaPlanting(),two=createGaiaPlanting();one.sync([ground,s]);two.sync([ground,s]);const a=one.plan(2),b=two.plan(2),keys=a.chunkKeys();
 for(const k of keys)one.chunk(a,...k);for(const k of [...keys].reverse())two.chunk(b,...k);assert.deepEqual(all(one,a),all(two,b));
 const points=keys.flatMap(k=>one.chunk(a,...k).parts.flatMap(p=>Array.from({length:p.count},(_,i)=>[p.data[i*10],p.data[i*10+2]])));points.sort((p,q)=>p[0]-q[0]);
 for(let i=0;i<points.length;i++)for(let j=i+1;j<points.length&&points[j][0]-points[i][0]<3;j++)assert.ok(Math.hypot(points[i][0]-points[j][0],points[i][1]-points[j][1])>=2.999,'spacing kept across chunks');
});
test('a running game keeps its plants when objects move, and follows a crater',()=>{
 const ground=terrain(),s=spawner(),unit={id:6,name:'Tank',type:'mesh3d',x:0,y:0,w:300,h:120,depth3d:300,elevation3d:0,enabled:true,collision3d:true,solid3d:true},entities=[ground,s,unit],p=createGaiaPlanting();p.follow(entities,[s]);const plan=p.plan(2),before=all(p,plan),n=p.stats.computed;
 for(let k=0;k<20;k++){unit.x+=200;p.follow(entities,[s],{playing:true})}assert.deepEqual(all(p,p.plan(2)),before);assert.equal(p.stats.computed,n);
 patch(ground,10,10,3,(t,i)=>{t.heights[i]-=.1});p.follow(entities,[s],{playing:true});all(p,p.plan(2));assert.ok(p.stats.computed-n>0&&p.stats.computed-n<=9,"replanted "+(p.stats.computed-n));
});
test('the physics holds the trunks around the bodies only, and a ray still meets a far tree',async()=>{
 const RAPIER=await loadRapier3d();gaiaPlanting.clear();const ground=terrain(600),s=spawner(2,{density:4,spacing:4}),ball={id:3,name:'Ball',type:'mesh3d',x:0,y:0,w:64,h:64,depth3d:64,elevation3d:9,rotation:0,enabled:true,collision3d:true,solid3d:true,collider3d:{enabled:true,shape:'sphere'},rigidbody3d:{enabled:true,mass:1,vx:0,vy:0,vz:0}},entities=[ground,s,ball];
 const scene=createRapierScene(RAPIER,entities),total=natureColliders(entities).length,count=()=>[...scene.nature.chunks.values()].reduce((n,c)=>n+c.colliders.length,0);
 assert.ok(count()>5&&count()<total/20,`${count()} of ${total} trunks`);
 // Shot at the foot of a tree 200 m away, over ground nobody has walked.
 const far=natureColliders(entities).find(c=>c.x>200&&c.z>100),from=[far.x-8,far.y+1,far.z],hit=raycastRapierScene3d(scene,from,[1,0,0],entities,{maxDistance:20});assert.ok(hit&&hit.entity===ground&&hit.distance<=8-far.radius+.01,'the tree stops the ray');
 // The ball rolls onto a trunk.
 const near=scene.nature.chunks.values().next().value.colliders[0],actor=scene.actors.get(3);actor.body.setTranslation({x:near.x-3,y:near.low+.6,z:near.z},true);actor.body.setLinvel({x:9,y:0,z:0},true);let furthest=-Infinity;for(let k=0;k<60;k++){stepRapierScene(scene,1/60);furthest=Math.max(furthest,actor.body.translation().x)}
 assert.ok(furthest<near.x+.2,'stopped by the trunk');
 // Far away, the old chunks leave and new ones come.
 actor.body.setTranslation({x:250,y:9,z:250},true);for(let k=0;k<12*60;k++)stepRapierScene(scene,1/60);assert.ok([...scene.nature.chunks.values()].every(c=>c.x>=5&&c.z>=5));assert.deepEqual(scene.errors,[]);disposeRapierScene(scene);
});
test('a path reads the forest it crosses, and walks around its trunks',()=>{
 gaiaPlanting.clear();const ground=terrain(600),s=spawner(2,{density:3,spacing:5}),agent={id:9,name:'A',type:'mesh3d',x:-40*64,y:0,w:32,h:64,depth3d:32,elevation3d:0,navMeshAgent:{...defaultNavMeshAgent(),radius:.3}},entities=[ground,s,agent];
 const path=calculateAgentPath(entities,agent,{x:40*64,y:0},'3d');assert.ok(path.success);assert.ok(gaiaPlanting.plan(2).chunks.size<60,gaiaPlanting.plan(2).chunks.size+' of 361 chunks planted');
 const trunks=natureColliders(entities,[-60,-40,60,40]);let previous={x:-40*64+16,y:16};for(const p of path.points){for(let k=0;k<=40;k++){const x=(previous.x+(p.x-previous.x)*k/40)/64,z=(previous.y+(p.y-previous.y)*k/40)/64;assert.ok(trunks.every(c=>Math.hypot(c.x-x,c.z-z)>=c.radius),'never through a trunk')}previous=p}
});
test('lighter meshes: fewer triangles, same outline, thin parts kept',()=>{
 const sphere=[];const at=(a,b)=>[Math.sin(a)*Math.cos(b),Math.cos(a),Math.sin(a)*Math.sin(b)];for(let i=0;i<16;i++)for(let j=0;j<32;j++){const [a,b,c,d]=[[i,j],[i+1,j],[i+1,j+1],[i,j+1]].map(([u,v])=>at(u/16*Math.PI,v/32*2*Math.PI));for(const p of [a,b,c,a,c,d])sphere.push(...p,...p)}
 const trunk=[];for(const f of [[0,0,1],[1,0,0]])for(const p of [[0,0,0],[.02,0,0],[.02,1,.02],[0,0,0],[.02,1,.02],[0,1,.02]])trunk.push(...p,...f);
 const full=sphere.length/18,light=clusterCorners3d(sphere,5).length/3,lod=mergedLod3d([{vertices:sphere},{vertices:trunk}],3,()=>[1,1,1,1]);assert.ok(light<full*.4,`${full} then ${light}`);
 const span=k=>{let a=Infinity,b=-Infinity;for(let i=k;i<lod.vertices.length;i+=6){a=Math.min(a,lod.vertices[i]);b=Math.max(b,lod.vertices[i])}return b-a};assert.ok([0,1,2].every(k=>span(k)>1.7),'the outline stays');assert.ok(lod.colors.length/4===lod.vertices.length/6);
 assert.ok(mergedLod3d([{vertices:trunk}],3,()=>[1,1,1,1]).triangles>0,'a thin trunk does not vanish');
 assert.ok(plantLodDistances(6)[0]<plantLodDistances(6)[1]);assert.equal(plantShare({height:6},500,600),1);assert.ok(plantShare({height:.3},55,60)<.5);
});
