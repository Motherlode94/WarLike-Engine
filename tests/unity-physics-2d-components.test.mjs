// Unity Physics 2D colliders on the WarLike 2D solver: Box, Circle, Capsule, Composite, Custom and
// Tilemap Collider 2D, their triggers and contact messages, older scenes unchanged, Add Component.
import test from 'node:test';
import assert from 'node:assert/strict';
import {stepPhysics2d,defaultRigidbody2d,defaultCollider2d,solidCollider2d,moveBody2d} from '../js/core/physics-2d.js';
import {collider2dOf,colliderShape2d} from '../js/core/collider-shapes-2d.js';
import {createUnityPhysics2dComponent as make,mergeRects2d,outlineEdges2d,parseCustomShapes2d,compositeParts2d} from '../js/core/unity-physics-2d.js';
import {ContactEvents2d} from '../js/core/physics-contact-events-2d.js';
import {addObjectComponent,componentChoices,webComponentDefinitions,componentRemovalBlockers} from '../js/core/component-definitions.js';

// Screen coordinates: y grows downwards; gravity 980 px/s².
const object=(id,props={})=>({id,name:'Object '+id,type:'object',x:0,y:0,w:32,h:32,...props});
const floor=(props={})=>object(1,{name:'Sol',x:-400,y:200,w:800,h:32,boxCollider2d:make('boxCollider2d'),...props});
const body=(props={})=>object(2,{name:'Caisse',x:0,y:0,rigidbody2d:{...defaultRigidbody2d(),restitution:0},...props});
const run=(entities,seconds)=>{for(let i=0;i<Math.round(seconds*60);i++)stepPhysics2d(entities,1/60)};

test('Box, Circle and Capsule Collider 2D give the body shape, fitted to the sprite when their size is 0',()=>{
 const o=object(5,{x:10,y:20,w:40,h:80,boxCollider2d:{...make('boxCollider2d'),offsetX:2,edgeRadius:4}});
 assert.deepEqual(colliderShape2d(o),{x:8,y:16,w:48,h:88,r:4,cx:32,cy:60},'Edge Radius grows the box and rounds it');
 const c=object(6,{w:40,h:80,circleCollider2d:make('circleCollider2d')});
 assert.equal(colliderShape2d(c).r,20);assert.equal(colliderShape2d(c).cy,40);
 const v=object(7,{w:20,h:60,capsuleCollider2d:make('capsuleCollider2d')}),h=object(8,{w:60,h:20,capsuleCollider2d:{...make('capsuleCollider2d'),direction:'horizontal'}});
 assert.equal(colliderShape2d(v).r,10);assert.equal(colliderShape2d(h).r,10);
 assert.equal(collider2dOf(object(9,{collider2d:defaultCollider2d()})).shape,'box','older Collider 2D is read as before');
 assert.equal(collider2dOf(object(10)),null);
});

test('a Rigidbody 2D with a Circle Collider 2D falls and rests on a Box Collider 2D floor',()=>{
 const ball=body({circleCollider2d:make('circleCollider2d')}),entities=[floor(),ball];
 run(entities,2);
 assert.ok(Math.abs(ball.y+32-200)<1,'on the floor: '+ball.y);assert.equal(ball.grounded2d,true);
});

test('Is Trigger lets the body through and sends OnTriggerEnter2D; the floor sends OnCollisionEnter2D',()=>{
 const zone=object(3,{name:'Zone',x:-50,y:80,w:150,h:40,boxCollider2d:{...make('boxCollider2d'),isTrigger:true}});
 const crate=body({boxCollider2d:make('boxCollider2d')}),entities=[floor(),zone,crate],events=new ContactEvents2d(),seen=new Set();
 for(let i=0;i<120;i++){stepPhysics2d(entities,1/60);for(const e of events.update(entities))if(e.ownerId===2&&e.stage==='enter')seen.add(e.kind+':'+e.otherName)}
 assert.ok(seen.has('trigger:Zone'),[...seen].join());assert.ok(seen.has('collision:Sol'),[...seen].join());
 assert.ok(Math.abs(crate.y+32-200)<1);
});

test('Composite Collider 2D merges the children marked Used By Composite (Polygons and Outlines)',()=>{
 assert.equal(mergeRects2d([{x:0,y:0,w:32,h:32},{x:32,y:0,w:32,h:32},{x:0,y:32,w:64,h:32}]).length,1,'a 2 × 2 block becomes one rectangle');
 assert.equal(outlineEdges2d([{x:0,y:0,w:32,h:32},{x:32,y:0,w:32,h:32}]).length,4,'two touching boxes have a 4-edge outline');
 for(const geometryType of ['polygons','outlines']){
  const level=object(10,{name:'Niveau',x:0,y:0,w:1,h:1,compositeCollider2d:{...make('compositeCollider2d'),geometryType},rigidbody2d:{...defaultRigidbody2d(),bodyType:'static'}});
  const pieces=[0,1,2].map(i=>object(11+i,{name:'Bloc '+i,parentId:10,x:-64+i*64,y:200,w:64,h:32,boxCollider2d:{...make('boxCollider2d'),usedByComposite:true}}));
  assert.equal(solidCollider2d(pieces[0]),false,'a merged collider has no shape of its own');
  if(geometryType==='polygons')assert.equal(compositeParts2d([level,...pieces]).length,1);
  const crate=body({boxCollider2d:make('boxCollider2d')}),entities=[level,...pieces,crate];
  run(entities,2);
  assert.ok(Math.abs(crate.y+32-200)<1.5,geometryType+': lands on the composite: '+crate.y);
 }
});

test('Tilemap Collider 2D: one collider per solid tile, disabled = no collision, Used By Composite merges them',()=>{
 const map=(props={})=>object(20,{name:'Tuiles',x:-64,y:200,w:1,h:1,tilemap2d:{tileSize:32,columns:6,rows:2,cells:{'0,0':'wall','1,0':'wall','2,0':'wall','3,0':'wall'},visible:true},...props});
 // Older tilemap without the component: collides as before.
 let crate=body({boxCollider2d:make('boxCollider2d')});run([map(),crate],2);assert.ok(Math.abs(crate.y+32-200)<1,'legacy tilemap collides');
 crate=body({boxCollider2d:make('boxCollider2d')});run([map({tilemapCollider2d:{...make('tilemapCollider2d'),enabled:false}}),crate],1);assert.ok(crate.y>260,'disabled Tilemap Collider 2D: falls through');
 const merged=map({tilemapCollider2d:{...make('tilemapCollider2d'),usedByComposite:true},compositeCollider2d:make('compositeCollider2d'),rigidbody2d:{...defaultRigidbody2d(),bodyType:'static'}});
 assert.equal(compositeParts2d([merged]).length,1,'4 tiles → 1 composite rectangle');
 crate=body({boxCollider2d:make('boxCollider2d')});run([merged,crate],2);assert.ok(Math.abs(crate.y+32-200)<1,'lands on the composite tiles');
});

test('Custom Collider 2D: authored box, circle, polygon and edges shapes collide',()=>{
 assert.deepEqual(parseCustomShapes2d('box 0,0 64,16 ; circle 8,8 4 ; nonsense ; edges 0,0 10,0').map(s=>s.kind),['box','circle','edges']);
 const shelf=object(30,{name:'Étagère',x:-64,y:200,w:1,h:1,customCollider2d:{...make('customCollider2d'),shapes:'box 0,0 160,16'}});
 const crate=body({boxCollider2d:make('boxCollider2d')}),entities=[shelf,crate],events=new ContactEvents2d(),seen=new Set();
 for(let i=0;i<120;i++){stepPhysics2d(entities,1/60);for(const e of events.update(entities))if(e.ownerId===2)seen.add(e.kind+':'+e.otherName)}
 assert.ok(Math.abs(crate.y+32-200)<1.5,'rests on the custom box: '+crate.y);
 assert.ok(seen.has('collision:Étagère'),[...seen].join());
});

test('Layer Mask on the Unity colliders filters collisions',()=>{
 const crate=body({boxCollider2d:{...make('boxCollider2d'),layer:3,mask:~(1<<5)>>>0}});
 run([floor({boxCollider2d:{...make('boxCollider2d'),layer:5}}),crate],1);
 assert.ok(crate.y>260,'layer 5 ignored by the crate: '+crate.y);
});

test('moveBody2d keeps older scenes identical (WarLike Collider 2D)',()=>{
 const wall={id:4,x:100,y:0,w:32,h:100,collider2d:defaultCollider2d()},mover={id:5,x:0,y:0,w:32,h:32,collider2d:defaultCollider2d()};
 const result=moveBody2d(mover,200,0,[wall,mover]);
 assert.equal(mover.x,68);assert.equal(result.blockedX,true);
});

test('Add Component: Unity 2D colliders offered, old WarLike ones hidden, Composite brings a static Rigidbody 2D',()=>{
 const ids=componentChoices('2d').filter(d=>!d.legacy).map(d=>d.id);
 for(const id of ['boxCollider2d','circleCollider2d','capsuleCollider2d','compositeCollider2d','customCollider2d','tilemapCollider2d','edgeCollider2d','polygonCollider2d'])assert.ok(ids.includes(id),id);
 for(const id of ['collider2d','joint2d','effector2d'])assert.ok(!ids.includes(id)&&webComponentDefinitions.find(d=>d.id===id)?.legacy,id);
 const crate={id:1};addObjectComponent(crate,'rigidbody2d','2d');assert.ok(crate.boxCollider2d&&!crate.collider2d);
 const old={id:2,collider2d:defaultCollider2d()};addObjectComponent(old,'rigidbody2d','2d');assert.equal(old.boxCollider2d,undefined,'an object with a collider gets no second one');
 const level={id:3};addObjectComponent(level,'compositeCollider2d','2d');assert.equal(level.rigidbody2d.bodyType,'static');
 assert.deepEqual(componentRemovalBlockers(level,'rigidbody2d'),['compositeCollider2d']);
 const tiles={id:4};addObjectComponent(tiles,'tilemapCollider2d','2d');assert.ok(tiles.tilemap2d,'Tilemap Collider 2D brings its Tilemap');
});
