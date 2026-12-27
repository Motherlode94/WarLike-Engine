// GameObject.activeInHierarchy: children of an inactive object are inactive in Play.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {editorHiddenInactiveIds,activeSelf,activeInHierarchy,inheritedInactiveIds,syncActiveHierarchy,setActiveSelf,editorHiddenIds,eyeHiddenIds,underInactiveParent} from '../js/core/active-hierarchy.js';
import {defaultCollider2d,defaultRigidbody2d,stepPhysics2d} from '../js/core/physics-2d.js';
const read=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');
const tree=()=>[{id:1,name:'Root'},{id:2,name:'Child',parentId:1},{id:3,name:'Grandchild',parentId:2},{id:4,name:'Sibling',parentId:1,enabled:false},{id:5,name:'Other'}];

test('scenes without inactive objects are untouched (old saves stay identical)',()=>{
 const scene=tree();delete scene[3].enabled;const before=JSON.stringify(scene);
 assert.equal(syncActiveHierarchy(scene),0);assert.equal(JSON.stringify(scene),before);
 assert.equal(inheritedInactiveIds(scene).size,0);
});

test('Editor query is pure: the branch below an inactive object is reported, data unchanged',()=>{
 const scene=tree();scene[0].enabled=false;const before=JSON.stringify(scene);
 assert.deepEqual([...inheritedInactiveIds(scene)].sort(),[2,3,4]);
 assert.equal(JSON.stringify(scene),before);
 assert.equal(activeInHierarchy(scene[2],scene),false);assert.equal(activeInHierarchy(scene[4],scene),true);
 assert.equal(activeSelf(scene[2]),true,'the child itself is still switched on');
});

test('Play: deactivating a parent switches off its descendants, reactivating restores only those',()=>{
 const scene=tree();scene[0].enabled=false;
 assert.equal(syncActiveHierarchy(scene),2);
 assert.deepEqual(scene.map(o=>o.enabled!==false),[false,false,false,false,true]);
 assert.equal(scene[1]._inactiveByParent,true);assert.equal(scene[3]._inactiveByParent,undefined,'already inactive on its own');
 assert.equal(syncActiveHierarchy(scene),0,'idempotent');
 setActiveSelf(scene[0],true);syncActiveHierarchy(scene);
 assert.deepEqual(scene.map(o=>o.enabled!==false),[true,true,true,false,true],'the self-inactive sibling stays off');
 assert.ok(!('_inactiveByParent' in scene[1])&&!('enabled' in scene[1]),'no trace left on restored children');
});

test('SetActive on a child under an inactive parent follows Unity semantics',()=>{
 const scene=tree();scene[0].enabled=false;syncActiveHierarchy(scene);
 setActiveSelf(scene[1],false);                       // child switched off on its own
 setActiveSelf(scene[0],true);syncActiveHierarchy(scene);
 assert.equal(scene[1].enabled,false,'stays off after the parent returns');
 assert.equal(scene[2].enabled,false,'grandchild is now blocked by the child');assert.equal(scene[2]._inactiveByParent,true);
 setActiveSelf(scene[1],true);syncActiveHierarchy(scene);
 assert.deepEqual(scene.slice(0,3).map(o=>o.enabled!==false),[true,true,true]);
 // SetActive(true) under an inactive parent: activeSelf true, still not active in the hierarchy.
 setActiveSelf(scene[0],false);syncActiveHierarchy(scene);setActiveSelf(scene[1],true);syncActiveHierarchy(scene);
 assert.equal(activeSelf(scene[1]),true);assert.equal(scene[1].enabled,false);
});

test('a corrupt parent cycle or a missing parent cannot hang or deactivate anything',()=>{
 const scene=[{id:1,parentId:2},{id:2,parentId:1},{id:3,parentId:99},{id:4,enabled:false}];
 assert.equal(inheritedInactiveIds(scene).size,0);assert.equal(syncActiveHierarchy(scene),0);
});

test('runtime effect: the child of an inactive parent no longer falls in 2D physics',()=>{
 const body=(id,extra)=>({id,type:'object',x:0,y:id*100,w:20,h:20,collider2d:defaultCollider2d(),rigidbody2d:defaultRigidbody2d(),...extra});
 const parent={id:1,type:'object',x:0,y:0,w:10,h:10,enabled:false},child=body(2,{parentId:1}),free=body(3,{x:500});
 const scene=[parent,child,free];syncActiveHierarchy(scene);
 const y=child.y;for(let i=0;i<20;i++)stepPhysics2d(scene,.02);
 assert.equal(child.y,y,'inactive branch is not simulated');assert.ok(free.y>300,'other bodies still fall');
});

test('Play, scripts and the Hierarchy are wired to the module',()=>{
 assert.match(read('js/core/play-session.js'),/replaceEntities\(JSON\.parse\(backup\),'play-session'\);\n[^\n]*\n\s*syncActiveHierarchy\(state\.entities\)/);
 assert.match(read('js/core/logic-sequences.js'),/if\(ctx\?\.playing\)syncActiveHierarchy\(ctx\.entities\)/);
 const war=read('js/core/war-script-runtime.js');assert.match(war,/setActiveSelf\(entity,value\)/);assert.match(war,/gameObject\.activeInHierarchy/);
 assert.match(read('js/ui/hierarchy-view.js'),/inactiveByParent\.has\(object\.id\)/);
});

test('inactive branch reparented to an active root restores descendants but not explicitly inactive children',()=>{const scene=tree();setActiveSelf(scene[0],false);syncActiveHierarchy(scene);scene[1].parentId=5;syncActiveHierarchy(scene);assert.equal(activeSelf(scene[1]),true);assert.equal(activeInHierarchy(scene[2],scene),true);assert.equal(scene[2].enabled!==false,true);assert.equal(scene[3].enabled,false);assert.equal(syncActiveHierarchy(scene),0)});

test('selection cannot reveal disabled parents or descendants, and reactivation preserves child switches',()=>{
 const scene=tree(),selected=[1,2,3,4];
 setActiveSelf(scene[0],false);
 const before=JSON.stringify(scene);
 assert.deepEqual([...editorHiddenInactiveIds(scene,selected)].sort(),[1,2,3,4]);
 assert.equal(JSON.stringify(scene),before);
 setActiveSelf(scene[0],true);
 assert.deepEqual([...editorHiddenInactiveIds(scene,selected)],[4]);
 setActiveSelf(scene[3],true);
 assert.equal(editorHiddenInactiveIds(scene,selected).size,0);
});

test('the eye of the Hierarchy hides an object and everything below it, in the editor only',()=>{
 const scene=[{id:1},{id:2,parentId:1,editorHidden:true},{id:3,parentId:2},{id:4,parentId:3},{id:5,parentId:1},{id:6,enabled:false},{id:7,parentId:6}];
 assert.deepEqual([...eyeHiddenIds(scene)].sort(),[2,3,4]);assert.deepEqual([...editorHiddenIds(scene)].sort(),[2,3,4,6,7]);
 assert.equal(editorHiddenIds([{id:1},{id:2,parentId:1,editorHidden:false}]).size,0);
 assert.deepEqual([...eyeHiddenIds([{id:1,parentId:2,editorHidden:true},{id:2,parentId:1}])].sort(),[1,2],'a corrupt parent cycle ends');
});
test('underInactiveParent: any inactive ancestor, never the object itself',()=>{
 const scene=[{id:1,enabled:false},{id:2,parentId:1},{id:3,parentId:2},{id:4,enabled:false},{id:5,parentId:99}];
 assert.deepEqual(scene.map(o=>underInactiveParent(o,scene)),[false,true,true,false,false]);assert.equal(underInactiveParent({id:8,parentId:9},[{id:8,parentId:9},{id:9,parentId:8}]),false);
});
