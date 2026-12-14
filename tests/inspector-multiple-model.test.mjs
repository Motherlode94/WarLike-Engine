import test from 'node:test';
import assert from 'node:assert/strict';
import {readMultipleTransforms,mixedMultipleTransformValue,applyMultipleTransform,applyMultipleScalar,applyMultipleComponent} from '../js/ui/inspector-multiple-model.js';
import {localPose2d} from '../js/core/local-transform-editor.js';
import {composeTransformMatrix,updateEditorEntityHierarchy3d} from '../js/core/scene-graph-v2.js';
import {defaultCollider3d} from '../js/core/collider-3d.js';
import {defaultRigidbody3d} from '../js/core/physics-3d.js';
import {registerWarLikeComponent} from '../js/core/component-definitions.js';
import {unregisterComponentManifest} from '../js/core/component-registry.js';
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,a+' != '+b);
const fixture=()=>[{id:1,name:'Parent',type:'object',x:0,y:0,w:64,h:64,depth3d:64,rotation:0,elevation3d:0,unknown:{retained:['a',7]}},{id:2,name:'Child',type:'object',parentId:1,x:128,y:0,w:32,h:32,depth3d:32,rotation:0,elevation3d:0},{id:3,name:'Grandchild',parentId:2,x:160,y:0,w:16,h:16,depth3d:16},{id:4,name:'Other',x:400,y:300,w:64,h:64,custom:{keep:true}}];
for(const mode of ['2d','3d']){
 test(mode+': displaying local values never normalizes or changes the authored document',()=>{const all=fixture(),before=JSON.stringify(all),views=readMultipleTransforms(all,[1,2],mode);near(views.get(1).x,0);near(views.get(2).x,112);assert.equal(JSON.stringify(all),before)});
 test(mode+': parent + child edits are local, ordered independently of the selection',()=>{
  const a=fixture(),b=fixture(),other=JSON.stringify(a[3]),metadata=a[0].unknown;
  const oldGrand=readMultipleTransforms(a,[3],mode).get(3);
  assert.equal(applyMultipleTransform(a,[2,1],mode,['x'],40),true);applyMultipleTransform(b,[1,2],mode,['x'],40);
  assert.deepEqual(a,b);const views=readMultipleTransforms(a,[1,2,3],mode);near(views.get(1).x,40);near(views.get(2).x,40);near(views.get(3).x,oldGrand.x);
  assert.equal(JSON.stringify(a[3]),other);assert.equal(a[0].unknown,metadata);near(a[2].x,128);
 });
 test(mode+': rotating both selected levels keeps the unselected grandchild local pose',()=>{
  const all=fixture(),old=readMultipleTransforms(all,[3],mode).get(3);applyMultipleTransform(all,[2,1],mode,['rotation'],30);
  const view=readMultipleTransforms(all,[1,2,3],mode);near(view.get(1).rotation,30);near(view.get(2).rotation,30);near(view.get(3).rotation,old.rotation);near(view.get(3).x,old.x);near(view.get(3).y,old.y);
 });
 test(mode+': local scale is applied once at each selected level and preserves pivots',()=>{
  const all=fixture(),old=readMultipleTransforms(all,[2,3],mode);applyMultipleTransform(all,[2,1],mode,['scale','w'],2);
  const view=readMultipleTransforms(all,[1,2,3],mode);near(view.get(1).scale.w,2);near(view.get(2).scale.w,2);near(view.get(3).scale.w,old.get(3).scale.w);near(view.get(2).x,old.get(2).x*(mode==='3d'?2:1));
  const reversed=fixture();applyMultipleTransform(reversed,[1,2],mode,['scale','w'],2);assert.deepEqual(all,reversed);
  const saved=JSON.parse(JSON.stringify(all));near(readMultipleTransforms(saved,[2],mode).get(2).scale.w,2);
 });
 test(mode+': invalid edits reject the whole transaction without adding any matrix fields',()=>{
  for(const [path,value] of [[['x'],NaN],[['x'],Infinity],[['scale','w'],0],[['w'],-1],[['__proto__'],1],[['bad','w'],4]]){const all=fixture(),before=JSON.stringify(all);assert.throws(()=>applyMultipleTransform(all,[1,2],mode,path,value));assert.equal(JSON.stringify(all),before)}
  const all=fixture();all[1].w=NaN;const before=structuredClone(all);assert.throws(()=>applyMultipleTransform(all,[1,2],mode,['x'],30));assert.deepEqual(all,before);
 });
 test(mode+': cycles and disappeared targets cannot partially edit valid selected objects',()=>{
  const all=fixture();all[0].parentId=2;const before=JSON.stringify(all);assert.throws(()=>applyMultipleTransform(all,[4,2],mode,['x'],10));assert.equal(JSON.stringify(all),before);
  assert.throws(()=>applyMultipleTransform(all,[4,999],mode,['x'],10));assert.equal(JSON.stringify(all),before);
 });
}
test('2D custom sprite pivots remain fixed during a bulk dimension edit',()=>{
 const all=fixture();all[0].spriteRenderer2d={pivotX:0,pivotY:1};all[1].spriteRenderer2d={pivotX:.25,pivotY:.75};const view=readMultipleTransforms(all,[2], '2d').get(2);
 const px=all[0].x,py=all[0].y+all[0].h;applyMultipleTransform(all,[1],'2d',['h'],128);near(all[0].x,px);near(all[0].y+all[0].h,py);
 const now=localPose2d(all[1],all[0]);near(now.x,view.x);near(now.y,view.y);
});
test('3D root mesh display and edits keep the authored centre/ground pivot',()=>{
 const a={id:1,type:'mesh3d',assetId:'primitive-cube',x:128,y:0,w:64,h:64,depth3d:64,elevation3d:3},b={...a,id:2,x:256};const all=[a,b];const before=JSON.stringify(all);
 const read=readMultipleTransforms(all,[1,2],'3d');near(read.get(1).x,160);assert.equal(JSON.stringify(all),before);
 applyMultipleTransform(all,[1,2],'3d',['x'],0);near(readMultipleTransforms(all,[1,2],'3d').get(1).x,0);near(a.x,-32);
 applyMultipleTransform(all,[1,2],'3d',['scale','w'],2);near(a.x,-64);near(readMultipleTransforms(all,[1,2],'3d').get(2).x,0);
});
test('3D sheared local position is editable without decomposing or flattening its linear matrix',()=>{
 const all=fixture(),m=composeTransformMatrix([2,0,0]);m[4]=.25;all[1].localMatrix3d=m;all[1].localSpace3d='pivot';updateEditorEntityHierarchy3d(all);
 const before=JSON.stringify(all),linear=m.slice(0,12);assert.equal(readMultipleTransforms(all,[2],'3d').get(2).rotationUnavailable,true);assert.equal(JSON.stringify(all),before);
 applyMultipleTransform(all,[2],'3d',['x'],32);assert.deepEqual(all[1].localMatrix3d.slice(0,12),linear);near(all[1].localMatrix3d[12],.5);
 const changed=JSON.stringify(all);assert.throws(()=>applyMultipleTransform(all,[2,4],'3d',['rotation'],30),/cisaillement/);assert.equal(JSON.stringify(all),changed);
});
test('3D bone-space offsets are edited instead of the sampled world position',()=>{
 const all=fixture();for(const o of all.slice(0,2))o.socket3d={targetId:4,bone:'hand',enabled:true,offset:[1,2,3],rotationOffset:[10,20,30],unknown:'kept'};
 applyMultipleTransform(all,[2,1],'3d',['x'],128);for(const o of all.slice(0,2)){assert.deepEqual(o.socket3d.offset,[2,2,3]);assert.equal(o.socket3d.unknown,'kept')}
 applyMultipleTransform(all,[1,2],'3d',['rotation'],45);for(const o of all.slice(0,2))assert.deepEqual(o.socket3d.rotationOffset,[10,45,30]);
});
test('component removal with a dependency on one target leaves every target unchanged',()=>{
 const a={id:1,name:'Free',collider3d:defaultCollider3d(),unknown:{data:[1]}},b={id:2,name:'Body',collider3d:defaultCollider3d(),rigidbody3d:defaultRigidbody3d()},all=[a,b],before=JSON.stringify(all);
 assert.throws(()=>applyMultipleComponent(all,'collider3d','remove','3d'),/bloqué/);assert.equal(JSON.stringify(all),before);
});
test('bulk add creates separate defaults and includes the required colliders, without replacing existing data',()=>{
 const all=fixture().slice(0,2),metadata=all[0].unknown;assert.equal(applyMultipleComponent(all,'rigidbody3d','add','3d'),true);
 assert.ok(all.every(o=>o.boxCollider&&o.rigidbody3d&&o.collision3d));assert.notEqual(all[0].rigidbody3d,all[1].rigidbody3d);assert.equal(all[0].unknown,metadata);
 all[0].rigidbody3d.mass=9;assert.equal(applyMultipleComponent(all,'rigidbody3d','add','3d'),false);assert.equal(all[0].rigidbody3d.mass,9);
 assert.equal(applyMultipleComponent(all,'rigidbody3d','reset','3d'),true);near(all[0].rigidbody3d.mass,1);
});
test('extension schema and every target are validated before a scalar multi-edit',()=>{
 const id=registerWarLikeComponent({id:'multiProbe',name:'Multi Probe',category:'Tests',supportedModes:['2d','3d'],defaults:{power:3},properties:{power:{type:'number',min:0,max:10}}});
 try{const all=[{multiProbe:{power:3,unknown:'a'}},{multiProbe:{power:5,unknown:'b'}}],before=JSON.stringify(all);assert.throws(()=>applyMultipleScalar(all,[id,'power'],20,'3d'));assert.equal(JSON.stringify(all),before);assert.equal(applyMultipleScalar(all,[id,'power'],7,'3d'),true);assert.deepEqual(all.map(o=>o.multiProbe.unknown),['a','b']);assert.equal(applyMultipleScalar(all,[id,'power'],7,'3d'),false)}finally{unregisterComponentManifest(id)}
});

test('a no-op multi-edit does not initialize presentation matrices or create changes',()=>{for(const mode of ['2d','3d']){const all=fixture(),before=JSON.stringify(all);assert.equal(applyMultipleTransform(all,[1],mode,['x'],0),false);assert.equal(JSON.stringify(all),before)}});
for(const mode of ['2d','3d'])test(mode+': local edits under different rotated/scaled parents leave the parents untouched',()=>{
 const all=fixture();all[0].rotation=90;all[0].w=128;all[3].rotation=-30;all[2].parentId=4;
 const parents=JSON.stringify([all[0],all[3]]);applyMultipleTransform(all,[3,2],mode,['x'],40);
 const view=readMultipleTransforms(all,[2,3],mode);near(view.get(2).x,40);near(view.get(3).x,40);assert.equal(JSON.stringify([all[0],all[3]]),parents);
});
test('bulk reset with a missing target is atomic',()=>{const all=[{id:1,rigidbody3d:{...defaultRigidbody3d(),mass:7}},{id:2}],before=JSON.stringify(all);assert.throws(()=>applyMultipleComponent(all,'rigidbody3d','reset','3d'));assert.equal(JSON.stringify(all),before)});
test('an inactive malformed bone socket is retained while unrelated transforms remain editable',()=>{const all=fixture();all[0].socket3d={enabled:false,offset:7,unknown:'kept'};applyMultipleTransform(all,[1],'3d',['x'],64);near(all[0].x,64);assert.deepEqual(all[0].socket3d,{enabled:false,offset:7,unknown:'kept'})});

test('equivalent Euler values after an affine round trip are not shown as mixed',()=>{const all=fixture();applyMultipleTransform(all,[1,2],'3d',['rotation'],30);const views=[...readMultipleTransforms(all,[1,2],'3d').values()];assert.equal(mixedMultipleTransformValue(views,['rotation']).mixed,false);assert.equal(mixedMultipleTransformValue([{x:1},{x:1.00001}],['x']).mixed,true)});
