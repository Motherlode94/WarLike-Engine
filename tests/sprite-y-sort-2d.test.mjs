import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {sortRenderers2d,ySortDepth2d} from '../js/core/sprite-2d-unity.js';
import {defaultSceneCamera2d,ySortActive2d,spriteSortModes2d} from '../js/core/scene-camera-2d.js';
import {componentChoices} from '../js/core/component-definitions.js';

const box=(id,y,h=64,extra={})=>({id,x:0,y,w:64,h,...extra});
const ids=list=>list.map(o=>o.id);

test('without Y-sort the draw order is exactly the scene order, as before',()=>{
 const hero=box(1,300),tree=box(2,100,200),rock=box(3,500);
 assert.deepEqual(ids(sortRenderers2d([hero,tree,rock])),[1,2,3]);
 assert.deepEqual(ids(sortRenderers2d([hero,tree,rock],{})),[1,2,3]);
 assert.deepEqual(ids(sortRenderers2d([hero,tree,rock],{ySort:false})),[1,2,3]);
});

test('with Y-sort the object standing lower on screen is drawn in front',()=>{
 // The tree's foot is at y=300. A hero whose feet are above it is behind the tree, below it is in front.
 const tree=box(2,100,200),behind=box(1,200,64),front=box(3,290,64);
 assert.equal(ySortDepth2d(tree),300);assert.equal(ySortDepth2d(behind),264);assert.equal(ySortDepth2d(front),354);
 assert.deepEqual(ids(sortRenderers2d([front,tree,behind],{ySort:true})),[1,2,3]);
 // Walking down past the foot of the tree brings the same hero to the front.
 behind.y=250;
 assert.deepEqual(ids(sortRenderers2d([behind,tree],{ySort:true})),[2,1]);
 behind.y=200;
 assert.deepEqual(ids(sortRenderers2d([behind,tree],{ySort:true})),[1,2]);
 // Same depth: scene order decides, so the result is stable from one frame to the next.
 const a=box(7,10),b=box(8,10);
 assert.deepEqual(ids(sortRenderers2d([b,a],{ySort:true})),[8,7]);
 assert.deepEqual(ids(sortRenderers2d([a,b],{ySort:true})),[7,8]);
});

test('Order in Layer still wins over Y-sort, and the ground tilemap stays underneath',()=>{
 const ground={id:1,type:'tilemap',x:0,y:0,w:640,h:640,tilemap2d:{cells:{}}};
 const hero=box(2,100),tree=box(3,300);
 const cloud=box(4,-500,64,{spriteRenderer2d:{sortingOrder:5}}),shadow=box(5,900,64,{spriteRenderer2d:{sortingOrder:-1}});
 assert.equal(ySortDepth2d(ground),-Infinity);
 // The tilemap is listed last and reaches far down the screen, yet it is drawn before the characters.
 assert.deepEqual(ids(sortRenderers2d([hero,tree,cloud,shadow,ground],{ySort:true})),[5,1,2,3,4]);
 const second={id:6,type:'object',x:0,y:0,w:10,h:10,tilemap2d:{cells:{}}};
 assert.deepEqual(ids(sortRenderers2d([second,hero,ground],{ySort:true})),[6,1,2],'two tilemaps keep their scene order');
 assert.deepEqual(ids(sortRenderers2d([hero,ground],{ySort:false})),[2,1],'unchanged when Y-sort is off');
});

test('a Sorting Group moves as one unit, sorted by its root',()=>{
 const group={id:1,x:0,y:400,w:64,h:64,sortingGroup:{enabled:true,sortingOrder:0}};
 const arm={id:2,parentId:1,x:0,y:0,w:8,h:8,spriteRenderer2d:{sortingOrder:1}},body={id:3,parentId:1,x:0,y:900,w:8,h:8,spriteRenderer2d:{sortingOrder:0}};
 const rock=box(4,420);
 // Root depth 464 < rock depth 484: the whole character is behind the rock, its parts in their own order.
 assert.deepEqual(ids(sortRenderers2d([rock,arm,body,group],{ySort:true})),[1,3,2,4]);
 group.y=500;
 assert.deepEqual(ids(sortRenderers2d([rock,arm,body,group],{ySort:true})),[4,1,3,2]);
});

test('sorting never reorders or mutates the scene list, and tolerates incomplete objects',()=>{
 const list=[box(1,50),{id:2},box(3,-20),{id:4,y:'x',h:null}];
 const before=JSON.stringify(list);
 const sorted=sortRenderers2d(list,{ySort:true});
 assert.equal(JSON.stringify(list),before);
 assert.notEqual(sorted,list);
 assert.deepEqual(ids(sorted).sort(),[1,2,3,4]);
 assert.deepEqual(sortRenderers2d([],{ySort:true}),[]);
});

test('Y-sort is a setting of the active Camera 2D and is off for every existing scene',()=>{
 assert.equal(defaultSceneCamera2d().sortMode,'default');
 assert.deepEqual([...spriteSortModes2d],['default','yAxis','sceneOrder']);
 const camera=(id,camera2d)=>({id,x:0,y:0,w:32,h:24,camera2d});
 assert.equal(ySortActive2d([]),false);
 assert.equal(ySortActive2d(),false);
 assert.equal(ySortActive2d([box(1,0)]),false,'no camera: scene order');
 // A camera saved before the setting existed has no sortMode.
 assert.equal(ySortActive2d([camera(1,{enabled:true,priority:0,mode:'follow'})]),false);
 assert.equal(ySortActive2d([camera(1,{...defaultSceneCamera2d(),sortMode:'yAxis'})]),true);
 assert.equal(ySortActive2d([camera(1,{...defaultSceneCamera2d(),sortMode:'other'})]),false);
 // Only the camera that Play uses decides.
 const main=camera(1,{...defaultSceneCamera2d(),priority:5}),second=camera(2,{...defaultSceneCamera2d(),priority:1,sortMode:'yAxis'});
 assert.equal(ySortActive2d([main,second]),false);
 main.camera2d.enabled=false;
 assert.equal(ySortActive2d([main,second]),true);
});

test('the setting is editable in the Camera 2D component and used by the renderer and by clicks',()=>{
 const definition=componentChoices('2d').find(d=>d.id==='camera2d');
 assert.equal(definition.fieldLabels.sortMode,'Tri des sprites');
 assert.deepEqual(definition.fieldOptions.sortMode.map(([value])=>value),['default','yAxis','sceneOrder']);
 const read=path=>readFileSync(new URL(path,import.meta.url),'utf8');
 assert.match(read('../js/core/renderer.js'),/ySort2d=ySortActive2d\(state\.entities\)[\s\S]*drawn2d=[^;\n]*state\.entities[\s\S]*sortRenderers2d\(drawn2d,\{ySort:ySort2d\}\)/);
 assert.match(read('../js/core/unity-media-events.js'),/\{ySort:ySortActive2d\(entities\|\|\[\]\)\}/);
});
