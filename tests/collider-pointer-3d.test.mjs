import test from 'node:test';
import assert from 'node:assert/strict';
import {colliderComponentKey3d,defaultCollider3d,queryCollider3d} from '../js/core/collider-3d.js';
import {defaultBoxCollider,defaultSphereCollider,defaultCapsuleCollider} from '../js/core/unity-physics-3d.js';
import {mouseTarget,mouseDown,mouseUp,takeMouseEvents,resetMouseEvents} from '../js/core/mouse-events.js';
import {pickMouseCollider3d,createUnityMediaRuntime} from '../js/core/unity-media-events.js';
import {queryRoundedBoxes3d} from '../js/core/physics-queries.js';
import {createUnityApi} from '../js/core/script-api-unity.js';
import {solidBody3d} from '../js/core/collision-3d.js';
import {view3d} from '../js/core/viewport-3d-shared.js';
import {workspace} from '../js/core/workspaces.js';

const cam={eye:[0,1,0],forward:[0,0,1],right:[1,0,0],up:[0,1,0],fieldOfView:60,farClip:300};
const point={x:400,y:300,w:800,h:600};
const box=(id,z,fields={})=>({id,type:'mesh3d',name:'Box '+id,x:-32,y:z*64-32,elevation3d:.5,w:64,h:64,depth3d:64,collision3d:true,...fields});
const origin={x:0,y:1,z:0},direction={x:0,y:0,z:1};
const api=(entity,entities)=>createUnityApi({entity,ctx:{mode:'3d',entities},component:{unityAxes:true},clock:{delta:0,elapsed:0}});
const ray=(objects,policy)=>{const a=api({id:99},objects),out={$out:true};return a.call('Physics.Raycast',[origin,direction,out,100,-1,...(policy?[{$enum:'QueryTriggerInteraction',value:policy}]:[])],undefined,[null,null,out])?out.value:null};

test('legacy implicit Box Collider is physical, selectable and accessible without mutation',()=>{
 const o=box(1,5),before=structuredClone(o);
 assert.equal(solidBody3d(o),true);
 assert.equal(mouseTarget(o,'3d'),true);
 assert.equal(colliderComponentKey3d(o,'BoxCollider'),'collider3d');
 const a=api(o,[o]),c=a.call('GetComponent',[],'BoxCollider');
 assert.equal(c.key,'collider3d');assert.equal(a.get(c,'enabled'),true);
 assert.equal(a.call('GetComponent',[],'Collider').key,c.key);
 assert.equal(pickMouseCollider3d([o],point,cam),o);
 assert.equal(ray([o]).otherId,1);
 assert.deepEqual(o,before);
});

test('typed WarLike and Unity colliders work with a single component',()=>{
 for(const data of [{collider3d:defaultCollider3d()},{boxCollider:defaultBoxCollider()},{sphereCollider:defaultSphereCollider()},{capsuleCollider:defaultCapsuleCollider()}]){
  const o=box(1,5,data),before=structuredClone(o);
  assert.equal(pickMouseCollider3d([o],point,cam),o);
  assert.equal(ray([o]).otherId,1);
  assert.deepEqual(o,before);
 }
 for(const [shape,type] of [['box','BoxCollider'],['sphere','SphereCollider'],['capsule','CapsuleCollider']]){
  const o=box(1,5,{collider3d:{...defaultCollider3d(),shape}});
  assert.equal(api(o,[o]).call('GetComponent',[],type).key,'collider3d');
 }
});

test('decorative, disabled, destroyed and inactive-parent objects cannot mask the hit',()=>{
 const target=box(1,8),parent={id:10,type:'object',collision3d:false,enabled:false};
 const objects=[box(2,2,{collision3d:false}),box(3,3,{collider3d:{...defaultCollider3d(),enabled:false}}),box(4,4,{boxCollider:{...defaultBoxCollider(),enabled:false}}),box(5,5,{enabled:false}),box(6,6,{_sequenceDestroyed:true}),box(7,7,{parentId:10}),parent,target];
 assert.equal(pickMouseCollider3d(objects,point,cam),target);
 assert.equal(ray(objects).otherId,1);
});

test('hit uses authored Box Collider offset and dimensions rather than visual bounds',()=>{
 const near=box(1,3,{boxCollider:{...defaultBoxCollider(),centerX:3,sizeX:1,sizeY:1,sizeZ:1}}),far=box(2,6);
 assert.equal(pickMouseCollider3d([near,far],point,cam),far);
 assert.equal(ray([near,far]).otherId,2);
 near.boxCollider.centerX=0;near.boxCollider.sizeZ=2;
 assert.equal(pickMouseCollider3d([near,far],point,cam),near);
 assert.equal(ray([near,far]).otherId,1);
});

test('closest enabled collider wins, including invisible collider-only objects',()=>{
 const near=box(1,4,{type:'object',visible:false}),far=box(2,8);
 assert.equal(pickMouseCollider3d([far,near],point,cam),near);
 assert.equal(ray([far,near]).otherId,1);
 near.layer='Ignore Raycast';
 assert.equal(pickMouseCollider3d([far,near],point,cam),far);
});

test('trigger policy and dimensions stay distinct',()=>{
 const trigger=box(1,3,{boxCollider:{...defaultBoxCollider(),isTrigger:true}}),solid=box(2,6);
 assert.equal(queryCollider3d(trigger,false),false);
 assert.equal(queryCollider3d(trigger,true),true);
 assert.equal(pickMouseCollider3d([trigger,solid],point,cam),trigger);
 assert.equal(ray([trigger,solid]).otherId,2);
 assert.equal(ray([trigger,solid],'Collide').otherId,1);
 const two={boxCollider2d:{enabled:true}};
 assert.equal(mouseTarget(two,'3d'),false);assert.equal(mouseTarget(two,'2d'),true);
});

test('script can disable and re-enable the implicit component without adding another collider',()=>{
 const o=box(1,5),a=api(o,[o]),ref=a.call('GetComponent',[],'BoxCollider');
 a.set(ref,'enabled',false);assert.equal(mouseTarget(o,'3d'),false);assert.equal(ray([o]),null);
 a.set(ref,'enabled',true);assert.equal(mouseTarget(o,'3d'),true);
 assert.equal(o.boxCollider,undefined);assert.equal(queryRoundedBoxes3d(o).length,1);
 a.set(ref,'isTrigger',true);assert.equal(queryCollider3d(o,false),false);
});

test('native mouse lifecycle uses the exact hit id',()=>{
 const o=box(1,5);
 resetMouseEvents();mouseDown(pickMouseCollider3d([o],point,cam).id);mouseUp(o.id);
 assert.deepEqual(takeMouseEvents().filter(([,name])=>name!=='OnMouseOver'),[[1,'OnMouseEnter'],[1,'OnMouseDown'],[1,'OnMouseUp'],[1,'OnMouseUpAsButton']]);
 resetMouseEvents();
});

test('actual Play pointer listeners select a single implicit collider; 2D still works',()=>{
 const previousDocument=globalThis.document,previousMode=workspace.mode,previousCamera=view3d.lastCamera,previousSize=view3d.lastViewport;
 globalThis.document={createElement:()=>({style:{}})};
 class Host extends EventTarget{append(){} contains(){return true}getBoundingClientRect(){return {width:400,height:300,left:20,top:30}}}
 const host=new Host(),media=createUnityMediaRuntime(host);
 const send=(kind,x,y)=>host.dispatchEvent(Object.assign(new Event(kind),{clientX:x,clientY:y,button:0}));
 try{
  workspace.mode='3d';view3d.lastCamera=cam;view3d.lastViewport={width:800,height:600};
  const o=box(1,5),decor=box(2,2,{collision3d:false});
  media.update([decor,o],{playing:true});
  send('pointerdown',220,180);send('pointerup',220,180);
  const hits=takeMouseEvents().filter(([,m])=>m==='OnMouseDown'||m==='OnMouseUpAsButton');
  assert.deepEqual(hits,[[1,'OnMouseDown'],[1,'OnMouseUpAsButton']]);
  assert.equal(o.collider3d,undefined);
  media.update([],{playing:false});workspace.mode='2d';
  // No viewport/camera changes needed for 2D's existing explicit Collider2D.
  media.update([{id:88,type:'object',x:0,y:0,w:10000,h:10000,boxCollider2d:{enabled:true}}],{playing:true});
  send('pointerdown',220,180);send('pointerup',220,180);
  assert.ok(takeMouseEvents().some(([id,m])=>id===88&&m==='OnMouseDown'));
 }finally{
  media.update([],{playing:false});workspace.mode=previousMode;view3d.lastCamera=previousCamera;view3d.lastViewport=previousSize;
  if(previousDocument===undefined)delete globalThis.document;else globalThis.document=previousDocument;
 }
});

test('AddComponent and Destroy do not duplicate or resurrect a legacy collider',()=>{
 const o=box(1,5),a=api(o,[o]);
 const c=a.call('AddComponent',[],'BoxCollider');
 assert.equal(c.key,'collider3d');assert.equal(o.boxCollider,undefined);
 a.call('AddComponent',[],'Rigidbody');assert.equal(o.boxCollider,undefined);
 a.call('Destroy',[c]);assert.equal(o.collision3d,false);assert.equal(mouseTarget(o,'3d'),false);
});
