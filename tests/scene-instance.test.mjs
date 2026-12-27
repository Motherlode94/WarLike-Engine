import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createSceneSet,openSceneInstance,allocateEntityIds,remapEntityReferences,entitiesOfScene,findByAuthoredId,unloadPlan,closeSceneInstance,danglingReferences,ENTITY_REFERENCE_KEYS,SCENE_KEY_FIELD,AUTHORED_ID_FIELD} from '../js/core/scene-instance.js';

const scene=()=>[
 {id:1,name:'Racine',x:0,y:0,w:10,h:10},
 {id:2,name:'Enfant',parentId:1,x:1,y:1,w:5,h:5,warScripts:[{scriptId:'s',values:{cible:{entityId:1}}}],collider2d:{shape:'box'}},
 {id:3,name:'Cible',targetId:2,aiTargetId:1,roadJunction3d:{roadIds:[1,2]},x:2,y:2,w:5,h:5,animatorController:{states:[{name:'Idle'}]}}];

test('Single keeps the authored ids and tags every entity with its scene',()=>{
 const set=createSceneSet(),def=scene(),before=JSON.stringify(def);
 const r=openSceneInstance(set,[],'a',def,'single');
 assert.equal(JSON.stringify(def),before,'the definition is never modified');
 assert.deepEqual(r.entities.map(o=>o.id),[1,2,3]);
 assert.ok(r.entities.every(o=>o[SCENE_KEY_FIELD]==='a#1'&&o[AUTHORED_ID_FIELD]===o.id));
 assert.equal(r.entities[1].parentId,1);assert.deepEqual(r.entities[2].roadJunction3d.roadIds,[1,2]);
 assert.equal(set.instances.length,1);assert.equal(set.instances[0].active,true);
});

test('Single replaces the whole session, closes the previous instances and restarts the ids',()=>{
 const set=createSceneSet();const a=openSceneInstance(set,[],'a',scene(),'single');
 const b=openSceneInstance(set,a.entities,'b',[{id:7,x:0,y:0,w:1,h:1}],'single');
 assert.deepEqual(b.closed,['a#1']);assert.equal(set.instances.length,1);assert.equal(set.nextId,8);
});

test('Additive renumbers a colliding scene as a whole and rewrites every reference inside it',()=>{
 const set=createSceneSet();const a=openSceneInstance(set,[],'a',scene(),'single');
 const b=openSceneInstance(set,a.entities,'b',scene(),'additive');
 assert.deepEqual(b.entities.map(o=>o.id),[4,5,6]);
 const [r,c,t]=b.entities;
 assert.equal(c.parentId,r.id);assert.equal(c.warScripts[0].values.cible.entityId,r.id);
 assert.equal(t.targetId,c.id);assert.equal(t.aiTargetId,r.id);assert.deepEqual(t.roadJunction3d.roadIds,[r.id,c.id]);
 assert.deepEqual(c.collider2d,{shape:'box'});assert.deepEqual(t.animatorController,{states:[{name:'Idle'}]});
 assert.deepEqual(b.entities.map(o=>o[AUTHORED_ID_FIELD]),[1,2,3]);
 // The first scene is untouched.
 assert.deepEqual(a.entities.map(o=>o.id),[1,2,3]);assert.equal(a.entities[1].parentId,1);
 assert.ok(!b.instance.active,'only the first instance is the active scene');
});

test('The same scene can be opened twice; each copy has its own key',()=>{
 const set=createSceneSet();const a=openSceneInstance(set,[],'a',scene(),'single');
 const b=openSceneInstance(set,a.entities,'a',scene(),'additive');
 assert.equal(b.instance.key,'a#2');const live=[...a.entities,...b.entities];
 assert.equal(new Set(live.map(o=>o.id)).size,6);
 assert.equal(findByAuthoredId(live,'a#2',2).id,5);assert.equal(findByAuthoredId(live,'a#1',2).id,2);
});

test('Ids freed by an unloaded scene are never reused in the session',()=>{
 const set=createSceneSet();const a=openSceneInstance(set,[],'a',scene(),'single');
 const b=openSceneInstance(set,a.entities,'b',scene(),'additive');
 let live=closeSceneInstance(set,[...a.entities,...b.entities],'b#1');
 assert.deepEqual(live.map(o=>o.id),[1,2,3]);
 const c=openSceneInstance(set,live,'c',scene(),'additive');
 assert.deepEqual(c.entities.map(o=>o.id),[7,8,9],'4-6 stay retired');
 assert.deepEqual(allocateEntityIds(set,[...live,...c.entities],2),[10,11]);
});

test('Non-colliding additive scenes keep their authored ids',()=>{
 const set=createSceneSet();const a=openSceneInstance(set,[],'a',scene(),'single');
 const b=openSceneInstance(set,a.entities,'b',[{id:10,x:0,y:0,w:1,h:1},{id:11,parentId:10,x:0,y:0,w:1,h:1}],'additive');
 assert.deepEqual(b.entities.map(o=>o.id),[10,11]);assert.equal(b.entities[1].parentId,10);
});

test('References pointing outside their scene stay as written; invalid input is rejected',()=>{
 const set=createSceneSet();
 const r=openSceneInstance(set,[],'a',[{id:1,targetId:99,x:0,y:0,w:1,h:1}],'single');assert.equal(r.entities[0].targetId,99);
 assert.throws(()=>openSceneInstance(createSceneSet(),[],'a',[{id:1},{id:1}],'single'),/dupliqué/);
 assert.throws(()=>openSceneInstance(createSceneSet(),[],'a',[{id:0}],'single'),/invalide/);
 assert.throws(()=>openSceneInstance(createSceneSet(),[],'a',[],'merge'),/Mode/);
 const full=createSceneSet();let live=[];for(let i=0;i<16;i++)live=[...live,...openSceneInstance(full,live,'s'+i,[{id:1,x:0,y:0,w:1,h:1}],i?'additive':'single').entities];
 assert.throws(()=>openSceneInstance(full,live,'x',[{id:1}],'additive'),/Limite/);
});

test('unloadPlan lists what goes and which other scenes still point into it; nothing is removed',()=>{
 const set=createSceneSet();const a=openSceneInstance(set,[],'a',scene(),'single');
 const b=openSceneInstance(set,a.entities,'b',[{id:1,x:0,y:0,w:1,h:1}],'additive');
 const live=[...a.entities,...b.entities];live[0].targetId=b.entities[0].id;
 const plan=unloadPlan(live,'b#1');
 assert.deepEqual(plan.remove,[b.entities[0].id]);assert.deepEqual(plan.dangling,[{ownerId:1,path:'.targetId',targetId:b.entities[0].id}]);
 assert.equal(entitiesOfScene(live,'b#1').length,1);assert.equal(live.length,4);
});

test('remapEntityReferences only touches reference fields and leaves runtime fields alone',()=>{
 const out=remapEntityReferences({id:1,name:'x',targetId:1,count:1,_runtime:{targetId:1},nested:[{ownerId:1}]},new Map([[1,9]]));
 assert.deepEqual(out,{id:1,name:'x',targetId:9,count:1,_runtime:{targetId:1},nested:[{ownerId:9}]});
});

test('the editor paste and the scene loader share one reference list',()=>{
 const src=readFileSync(new URL('../js/core/editor-clipboard.js',import.meta.url),'utf8');
 const graph=readFileSync(new URL('../js/core/scene-graph-v2.js',import.meta.url),'utf8');
 assert.match(src,/import \{relinkCopy\} from '\.\/scene-graph-v2\.js'/);assert.match(graph,/import \{remapEntityReferences\} from '\.\/scene-instance\.js'/);assert.match(graph,/relinkCopy[\s\S]{0,120}remapEntityReferences\(copy,idMap\)/);
 for(const key of ['connectedId','otherId','directorId','waterEntityId','sourceId','targetId'])assert.ok(ENTITY_REFERENCE_KEYS.includes(key),key);
});

test('joints, Blueprint actions, Timeline triggers and spawn actions follow a renumbered scene',()=>{
 const set=createSceneSet();const a=openSceneInstance(set,[],'a',[{id:1,x:0,y:0,w:1,h:1},{id:2,x:0,y:0,w:1,h:1}],'single');
 const def=[{id:1,x:0,y:0,w:1,h:1,distanceJoint2d:{enabled:true,connectedId:2},timelineTrigger:{directorId:2},navMesh:{waterEntityId:2}},
  {id:2,x:0,y:0,w:1,h:1,sequences:[{event:'start',instructions:[{type:'lookAtObject',otherId:1},{type:'spawnObject',value:1},{type:'setVariable',value:1}]}]}];
 const b=openSceneInstance(set,a.entities,'b',def,'additive'),[x,y]=b.entities;
 assert.deepEqual([x.id,y.id],[3,4]);assert.equal(x.distanceJoint2d.connectedId,4);assert.equal(x.timelineTrigger.directorId,4);assert.equal(x.navMesh.waterEntityId,4);
 const [look,spawn,other]=y.sequences[0].instructions;assert.equal(look.otherId,3);assert.equal(spawn.value,3,'the model to spawn is in the same scene');assert.equal(other.value,1,'an ordinary value is never an object id');
 const gone=new Set([x.id]);const live=[...a.entities,x,y];assert.deepEqual(danglingReferences(live,gone,false).map(d=>d.path).sort(),['.sequences[0].instructions[0].otherId','.sequences[0].instructions[1].value']);
});

test('a directorStopped signal follows a renumbered director and an unloaded one is reported, never cleared',()=>{
 const map=new Map([[3,13]]);
 const moved=remapEntityReferences({id:1,sequence:{event:'directorStopped',signal:'3'}},map);
 assert.equal(moved.sequence.signal,'13');
 assert.equal(remapEntityReferences({sequence:{event:'directorStopped',signal:3}},map).sequence.signal,13);
 assert.equal(remapEntityReferences({sequence:{event:'update',signal:3}},map).sequence.signal,3,'other events keep their signal text');
 const live=[{id:1,sequence:{event:'directorStopped',signal:'3'}},{id:3}];
 const found=danglingReferences(live,new Set([3]),true);
 assert.deepEqual(found.map(h=>[h.ownerId,h.targetId]),[[1,3]]);
 assert.equal(live[0].sequence.signal,'3','an empty signal would silently mean "my own director"');
});
