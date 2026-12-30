import test from 'node:test';
import assert from 'node:assert/strict';
import {AnimationPreview} from '../js/core/animation-clips.js';
import {planPrefabDeletion,replayPrefabDeletes} from '../js/core/prefab-deletion.js';
import {savePrefab,savePrefabVariant,savePrefabHierarchy,instantiatePrefabHierarchy,storedPrefabs,mutatePrefabLibrary} from '../js/core/prefab-library.js';
import {collectProjectPrefabs} from '../js/core/project-prefabs.js';

const memory=()=>{const data=new Map();return {getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)}};
const make=(store,id)=>savePrefab({id,name:'Objet '+id,type:'object',x:10,y:15},store);
for(const mode of ['2d','3d'])test(mode+' deletion counts roots per scene and preserves hierarchy, overrides and folders',()=>{
 const store=memory(),root={id:1,type:'object',name:'Root',x:1,y:2};
 const p=savePrefabHierarchy(root,[root,{...root,id:2,parentId:1,name:'Child'}],store,{mode});
 const {entities}=instantiatePrefabHierarchy(p,10,40,90);
 entities[1].hp=37;
 const project={activeSceneId:'main',prefabs:[p],scenes:['main','other'].map(id=>({id,entities:structuredClone(entities)})),
  assetFolders:{items:{['project-prefabs::'+p.id]:'folder',other:'folder'}}};
 const before=JSON.stringify({entities,project});
 const plan=planPrefabDeletion([p.id],entities,project,store);
 assert.equal(plan.instances,2);
 assert.equal(JSON.stringify({entities,project}),before);
 assert.equal(plan.entities[1].hp,37);assert.equal(plan.entities[1].parentId,10);
 assert.equal(plan.entities[0].x,40);assert.deepEqual(plan.items,{other:'folder'});
 for(const o of [...plan.entities,...plan.scenes.flatMap(s=>s.entities)])assert.ok(!o.prefabSourceId&&!o.prefabLinks);
 replayPrefabDeletes([plan.removed],false,store);
 assert.deepEqual(collectProjectPrefabs(plan.entities,plan,store,{keep:true}),[]);
 replayPrefabDeletes([plan.removed],true,store);
 assert.equal(storedPrefabs(store)[0].id,p.id);
});
test('variants, nested sources and script references block accidental deletion',()=>{
 const store=memory(),root={id:1,type:'object',name:'Root',x:1,y:2},p=savePrefabHierarchy(root,[root],store);
 const del=(project={})=>planPrefabDeletion([p.id],[],project,store);
 assert.throws(()=>del({scenes:[{id:'b',entities:[{warScripts:[{values:{unit:{$prefab:p.id}}}]}]}]}),/script/);
 assert.throws(()=>del({prefabs:[{id:'other',nodes:[{nested:{prefabId:p.id}}]}]}),/dépend/);
 savePrefabVariant(p,{},store);assert.throws(()=>del(),/dépend/);
 assert.equal(storedPrefabs(store).length,2);
});
test('deleting an outer prefab retains the nested source and the socket target',()=>{
 const store=memory(),p=make(store,1),q=make(store,2);
 const nested={prefabId:q.id,nodeKey:'child',rootId:5};
 const plan=planPrefabDeletion([p.id],[{id:5,prefabSourceId:q.id,prefabLinks:[{prefabId:p.id,rootId:1},nested],socket3d:{targetId:3}}],{},store);
 assert.deepEqual(plan.entities[0].prefabLinks,[nested]);assert.equal(plan.entities[0].prefabSourceId,q.id);
 assert.equal(plan.entities[0].socket3d.targetId,3);
});
test('multi-delete, undo and redo keep unrelated entries and reject conflicting writes',()=>{
 const store=memory(),a=make(store,1),b=make(store,2),c=make(store,3);
 const step=planPrefabDeletion([a.id,c.id],[],{},store).removed;
 const ids=()=>storedPrefabs(store).map(p=>p.id);
 replayPrefabDeletes([step],false,store);assert.deepEqual(ids(),[b.id]);
 const d=make(store,4);
 replayPrefabDeletes([step],true,store);assert.deepEqual(ids(),[a.id,b.id,c.id,d.id]);
 replayPrefabDeletes([step],false,store);assert.deepEqual(ids(),[b.id,d.id]);
 replayPrefabDeletes([step],true,store);
 mutatePrefabLibrary(store,list=>{list[2].name='Changed'});
 assert.throws(()=>replayPrefabDeletes([step],false,store),/changé/);
 assert.deepEqual(ids(),[a.id,b.id,c.id,d.id]);
});
test('storage failure keeps source and linked objects intact',()=>{
 const store=memory(),p=make(store,1),entities=[{id:1,prefabSourceId:p.id}];
 const plan=planPrefabDeletion([p.id],entities,{},store);
 store.setItem=()=>{throw Error('quota')};
 assert.throws(()=>replayPrefabDeletes([plan.removed],false,store),/quota/);
 assert.equal(entities[0].prefabSourceId,p.id);assert.equal(storedPrefabs(store).length,1);
});

test('unused prefab deletion and arbitrary history jumps preserve order',()=>{
 const store=memory(),a=make(store,1),b=make(store,2),c=make(store,3);
 const del=id=>{
  const plan=planPrefabDeletion([id],[],{},store);assert.equal(plan.instances,0);
  replayPrefabDeletes([plan.removed],false,store);return plan.removed;
 };
 const first=del(a.id),second=del(b.id);
 replayPrefabDeletes([second,first],true,store);
 assert.deepEqual(storedPrefabs(store).map(p=>p.id),[a.id,b.id,c.id]);
 replayPrefabDeletes([first,second],false,store);
 assert.deepEqual(storedPrefabs(store).map(p=>p.id),[c.id]);
});

test('deletion restores the authored transform before detaching a previewed instance',()=>{
 const store=memory(),p=make(store,1),owner={id:1,x:10,prefabSourceId:p.id};
 const preview=new AnimationPreview({editor:true});
 try{
  preview.seek(owner,{duration:1,keys:[{time:1,x:150}]},1);
  assert.equal(owner.x,150);
  const plan=planPrefabDeletion([p.id],[owner],{},store);
  assert.equal(owner.x,10);
  assert.equal(preview.owner,null);
  assert.equal(plan.entities[0].x,10);
  assert.equal(plan.entities[0].prefabSourceId,undefined);
 }finally{preview.stop()}
});
test('only the live active scene and saved inactive scenes determine script dependencies',()=>{
 const store=memory(),p=make(store,1);
 const linked={id:1,warScripts:[{values:{unit:{$prefab:p.id}}}]};
 const live={id:1,warScripts:[{values:{unit:null}}]};
 const project={activeSceneId:'main',scenes:[{id:'main',entities:[linked]},{id:'other',entities:[]}]};
 const plan=planPrefabDeletion([p.id],[live],project,store);
 assert.deepEqual(plan.scenes[0].entities,[live]);
 assert.notEqual(plan.scenes[0].entities[0].warScripts,live.warScripts);
 assert.equal(project.scenes[0].entities[0],linked);
 project.scenes[0].entities=[];
 assert.throws(()=>planPrefabDeletion([p.id],[linked],project,store),/script/);
 project.scenes[1].entities=[linked];
 assert.throws(()=>planPrefabDeletion([p.id],[live],project,store),/script/);
});
