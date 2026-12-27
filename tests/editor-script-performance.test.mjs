import test from 'node:test';
import assert from 'node:assert/strict';
import {compileAttachedScript} from '../js/core/war-script-runtime.js';
import {entityById} from '../js/core/entity-lookup.js';
import {transformBefore3d,transformAfter3d,flushTouchedTransforms3d,syncTransformHierarchy3d} from '../js/core/transform-hierarchy.js';
import {affineCorrection3d,updateEditorEntityHierarchy3d} from '../js/core/scene-graph-v2.js';

const source=n=>`using UnityEngine; public class Unit${n} : MonoBehaviour { public int life = ${n}; void Update(){ life = life + 1; } }`;
test('a script is compiled once per version of its text, and each caller has its own program',()=>{
 const component={scriptId:'a',name:'Unit.wls',source:source(1)},a=compileAttachedScript(component,null),b=compileAttachedScript({...component},null);
 assert.ok(a.ok);assert.equal(a.methods,b.methods,'same compiled methods');assert.notEqual(a,b);a.$statics.x=1;assert.equal(compileAttachedScript(component,null).$statics.x,undefined,'static values are not shared');
 const edited=compileAttachedScript({...component,source:source(2)},null);assert.notEqual(edited.methods,a.methods,'an edited script is compiled again');
 assert.equal(compileAttachedScript({...component,source:'class {'},null).ok,false);
});
test('entityById gives what find gives, after moves, removals and additions',()=>{
 const list=[1,2,3,4].map(id=>({id})),same=()=>{for(const id of [1,2,3,4,5,9])assert.equal(entityById(list,id),list.find(o=>o.id===id))};
 same();list.reverse();same();list.splice(1,1);same();list.push({id:5});same();list[0]={id:list[0].id,again:true};same();
});
const part=(id,parentId,x)=>({id,name:'o'+id,type:'object',x,y:0,w:64,h:64,depth3d:64,elevation3d:0,rotation:0,parentId});
test('after a script call, only an object that moved brings its branch along',()=>{
 const list=[part(1,null,0),part(2,1,64),part(3,2,128),part(4,null,0),part(5,4,64)];updateEditorEntityHierarchy3d(list);
 transformAfter3d(list,transformBefore3d(list,1));assert.equal(flushTouchedTransforms3d(list),false,'nothing moved: nothing computed');
 const before=transformBefore3d(list,2);list[1].x+=640;transformAfter3d(list,before);const other=list[4].worldMatrix3d;
 assert.equal(flushTouchedTransforms3d(list),true);assert.equal(list[2].x,768,'the child follows at once');assert.equal(list[4].worldMatrix3d,other,'another branch is left alone');
 assert.equal(flushTouchedTransforms3d(list),false);const x=list.map(o=>o.x);syncTransformHierarchy3d(list);assert.deepEqual(list.map(o=>o.x),x,'the whole hierarchy agrees');
});
test('the affine correction is kept while the object stands still and follows a change in place',()=>{
 const list=[part(1,null,0),part(2,1,64)];updateEditorEntityHierarchy3d(list);const o=list[1],a=affineCorrection3d(o);
 assert.equal(affineCorrection3d(o),a);o.worldMatrix3d[12]+=1;const b=affineCorrection3d(o);assert.notEqual(b,a);assert.equal(b[12]-a[12],1);
});
