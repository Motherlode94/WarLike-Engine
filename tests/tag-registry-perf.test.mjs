// @ts-check
// Tranche perf « scans WarScript » : registre de groupes par tag partagé (script-api-unity.js),
// cache entriesOn (war-script-runtime.js) et countReachable sans allocation (script-api-oop.js).
// Le comportement visible des scripts ne change pas : mêmes résultats, mêmes ordres, mêmes erreurs.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createUnityApi} from '../js/core/script-api-unity.js';
import {setActiveSelf} from '../js/core/active-hierarchy.js';
import {addTag,removeTag} from '../js/core/object-tags.js';
import {WarScriptRuntime} from '../js/core/war-script-runtime.js';
import {countReachable,MAX_REACHABLE_OBJECTS} from '../js/core/script-api-oop.js';

const ent=(id,tags=[],extra={})=>({id,name:'o'+id,tags,...extra});
function apiFor(entities,frame=0){
 const ctx={entities,mode:'3d',time:{frame},globals:{}};
 return {ctx,api:createUnityApi({entity:entities[0],ctx,component:{},clock:{delta:.05,elapsed:0}})};
}
const ids=result=>result.items.map(r=>r.id);

test('tag registry: same results as a scene walk, in scene order',()=>{
 const list=[ent(1,['Red']),ent(2,['Blue']),ent(3,['Red','Blue']),ent(4,['Red'],{_sequenceDestroyed:true}),ent(5,['Red'],{enabled:false}),ent(6,['Red','Red'])];
 const {api}=apiFor(list);
 assert.deepEqual(ids(api.call('GameObject.FindGameObjectsWithTag',['Red'])),[1,3,6],'destroyed, disabled and duplicated tags handled like the old filter');
 assert.deepEqual(ids(api.call('GameObject.FindGameObjectsWithTag',['Blue'])),[2,3]);
 assert.equal(api.call('GameObject.FindWithTag',['Red']).id,1,'first match in scene order');
 assert.equal(api.call('GameObject.FindWithTag',['Vert']),null);
 assert.deepEqual(ids(api.call('GameObject.FindGameObjectsWithTag',['Vert'])),[]);
});

test('tag registry: an inactive parent hides the whole branch, as before',()=>{
 const list=[ent(1,[],{enabled:false}),ent(2,['Red'],{parentId:1}),ent(3,['Red'])];
 const {api}=apiFor(list);
 assert.deepEqual(ids(api.call('GameObject.FindGameObjectsWithTag',['Red'])),[3]);
});

test('tag registry: built once per frame, rebuilt on a world mutation in the same frame',()=>{
 const list=[ent(1,['Red']),ent(2,['Blue'])];
 const {ctx,api}=apiFor(list,7);
 assert.deepEqual(ids(api.call('GameObject.FindGameObjectsWithTag',['Red'])),[1]);
 // A direct write that bypasses the API does not leak into the current frame's index…
 list[1].tags=['Red'];
 assert.deepEqual(ids(api.call('GameObject.FindGameObjectsWithTag',['Red'])),[1],'same frame: the shared index is not rebuilt per call');
 // …but the next frame sees it.
 ctx.time.frame=8;
 assert.deepEqual(ids(api.call('GameObject.FindGameObjectsWithTag',['Red'])),[1,2],'next frame: rebuilt');
 // An API mutation (SetActive, Tags) rebuilds at once, in the same frame.
 setActiveSelf(list[0],false);
 assert.deepEqual(ids(api.call('GameObject.FindGameObjectsWithTag',['Red'])),[2],'SetActive in the same frame: rebuilt');
 setActiveSelf(list[0],true);
 addTag(list[1],'Green');
 assert.equal(api.call('GameObject.FindWithTag',['Green']).id,2,'Tags.Add in the same frame: rebuilt');
 removeTag(list[1],'Green');
 assert.equal(api.call('GameObject.FindWithTag',['Green']),null,'Tags.Remove in the same frame: rebuilt');
});

test('entriesOn cache: cross-script reads stay correct across adopt and dispose',()=>{
 const source=`using UnityEngine; public class Cible : MonoBehaviour { public int life = 3; public int Get(){ return life; } }`;
 const target={id:2,name:'cible',warScripts:[{scriptId:'c',name:'Cible.wls',source}]};
 const other={id:1,name:'autre',warScripts:[]};
 const entities=[other,target];
 const ctx={entities,project:{scripts:[]},mode:'3d',globals:{},keys:new Set(),pressedKeys:new Set(),log(){},signal(){}};
 const runtime=new WarScriptRuntime();
 runtime.sync(ctx);
 const api=runtime.scriptsApi();
 assert.equal(api.getField(2,'Cible','life'),3);
 assert.equal(api.call(2,'Cible','Get',[]),3,'cached entries still resolve methods');
 assert.ok(runtime.entriesCache.has(2),'the per-object list is cached after the first resolution');
 // Dispose (component removed, then sync): the cached list must not resurrect the script.
 target.warScripts=[];
 runtime.sync(ctx);
 assert.throws(()=>api.getField(2,'Cible','life'),/n’est plus sur l’objet/,'disposed script is no longer resolved');
 // Adopt again: a fresh component is resolved.
 target.warScripts=[{scriptId:'c',name:'Cible.wls',source}];
 runtime.sync(ctx);
 assert.equal(api.getField(2,'Cible','life'),3,'re-adopted script resolves again');
 runtime.stop();
});

test('countReachable: same counts, same limit error, scratch reused safely',()=>{
 assert.equal(countReachable(null),0);
 assert.equal(countReachable({a:1,b:'x'}),1,'flat field table');
 const shared={v:1};assert.equal(countReachable({a:shared,b:[shared]}),3,'root, array and shared object; the shared one counted once');
 const cyclic={};cyclic.self=cyclic;assert.equal(countReachable(cyclic),1,'cycles terminate');
 assert.equal(countReachable({a:{b:{c:{}}}}),4);
 // The limit error is the historical one, and the scratch is clean afterwards.
 const big={};let cur=big;for(let i=0;i<50;i++){cur.next={};cur=cur.next}
 assert.throws(()=>countReachable(big,10),new RegExp('Trop d’objets en mémoire \\(10 maximum\\)'));
 assert.equal(countReachable({a:{}}),2,'a later call still works after the limit error');
 // Re-entrancy through a getter: the inner call allocates its own pair, the outer count is exact.
 const inner={leaf:1};
 const root={a:inner};
 Object.defineProperty(root,'b',{enumerable:true,get(){return countReachable({x:{y:{}}})===3?inner:null}});
 assert.equal(countReachable(root),2,'re-entrant call does not corrupt the outer traversal');
 assert.ok(MAX_REACHABLE_OBJECTS===4096);
});
