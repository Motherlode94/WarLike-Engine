// Unity parity lot (29 Nov 2026): Aim Constraint, Area Effector 2D, Distance
// and Spring Joint 2D (Engine) ; Directional Light, uGUI controls, Create
// Empty Parent, Invert Selection (Editor).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {componentChoices,addObjectComponent} from '../js/core/component-definitions.js';
import {componentMenuPath} from '../js/ui/component-menu-tree.js';
import {updateStandardComponents,resetStandardComponents,defaultAimConstraint,constraintComponentIds} from '../js/core/unity-standard-components.js';
import {defaultCollider2d,defaultRigidbody2d,stepPhysics2d} from '../js/core/physics-2d.js';
import {resetPhysics2dUnity,unityJoint2dIds} from '../js/core/physics-2d-unity.js';
import {createSceneItem,sceneCreateItems,uiControlCreateKinds} from '../js/core/editor-create-catalog.js';
import {state} from '../js/core/state.js';
import {workspace} from '../js/core/workspaces.js';
import {uiLayoutTree} from '../js/core/ui-canvas-layout.js';

const box=(id,x,y,extra={})=>({id,type:'object',x,y,w:20,h:20,depth3d:20,elevation3d:0,rotation:0,...extra});
const frame=(entities,mode='2d',dt=.1)=>updateStandardComponents(dt,{playing:true,mode,entities,player:null});
const body=(extra={})=>({id:1,type:'object',x:0,y:0,w:20,h:20,collider2d:defaultCollider2d(),rigidbody2d:{...defaultRigidbody2d(),gravityScale:0,...extra.rb},...extra});
const run=(entities,seconds)=>{for(let t=0;t<seconds;t+=.02)stepPhysics2d(entities,.02)};

test('new Unity components are registered in the right modes and menus',()=>{
 for(const mode of ['2d','3d'])assert.ok(componentChoices(mode).some(d=>d.id==='aimConstraint'),'aimConstraint '+mode);
 assert.ok(constraintComponentIds.includes('aimConstraint'));
 for(const id of ['areaEffector2d','distanceJoint2d','springJoint2d']){
  const def=componentChoices('2d').find(d=>d.id===id);assert.ok(def,id);
  assert.ok(!componentChoices('3d').some(d=>d.id===id),id+' is 2D only');
  assert.equal(componentMenuPath(def,'Physics 2D')[0],'Physics 2D');
  assert.deepEqual(Object.keys(def.create()).sort(),Object.keys(def.fieldLabels).sort(),id+' : every field has a label');
 }
 assert.ok(unityJoint2dIds.includes('distanceJoint2d')&&unityJoint2dIds.includes('springJoint2d'));
 const o=box(1,0,0);assert.ok(addObjectComponent(o,'aimConstraint','3d'));assert.deepEqual(o.aimConstraint,defaultAimConstraint());
});

test('Aim Constraint: chosen axis points at the source, axes can be frozen',()=>{
 resetStandardComponents();
 const target=box(2,100,0),turret=box(1,0,0,{aimConstraint:{...defaultAimConstraint(),sourceId:2}});
 frame([turret,target]);assert.ok(Math.abs(turret.rotation-90)<1e-6,'forward faces +X: '+turret.rotation);
 resetStandardComponents();
 const side=box(1,0,0,{aimConstraint:{...defaultAimConstraint(),sourceId:2,aimAxis:'right'}});
 frame([side,target]);assert.ok(Math.abs(side.rotation)<1e-6,'right axis already points at +X: '+side.rotation);
 resetStandardComponents();
 const frozen=box(1,0,0,{rotation:12,aimConstraint:{...defaultAimConstraint(),sourceId:2,affectYaw:false}});
 frame([frozen,target]);assert.equal(frozen.rotation,12,'yaw frozen');
 resetStandardComponents();
 const slow=box(1,0,0,{aimConstraint:{...defaultAimConstraint(),sourceId:2,maxDegreesPerSecond:90}});
 frame([slow,target]);assert.ok(Math.abs(slow.rotation-9)<1e-6,'90°/s for 0.1 s: '+slow.rotation);
 resetStandardComponents();
 const half=box(1,0,0,{aimConstraint:{...defaultAimConstraint(),sourceId:2,weight:.5}});
 frame([half,target]);assert.ok(Math.abs(half.rotation-45)<1e-6,'weight blends from the rest pose');
});

test('Aim Constraint 3D: pitch follows the target height, disabled component does nothing',()=>{
 resetStandardComponents();
 // 64 px = 1 m on the ground: target 1.5625 m away and 1.5625 m higher = 45°.
 const target=box(2,100,0,{elevation3d:100/64}),gun=box(1,0,0,{rotationX3d:0,aimConstraint:{...defaultAimConstraint(),sourceId:2}});
 frame([gun,target],'3d');
 assert.ok(Math.abs(gun.rotation+90)<1e-6,'forward +X is rotation -90 for a +Z model: '+gun.rotation);assert.ok(Math.abs(gun.rotationX3d+45)<1e-6,'aiming up is a negative pitch for a +Z forward: '+gun.rotationX3d);
 resetStandardComponents();
 const noPitch=box(1,0,0,{rotationX3d:0,aimConstraint:{...defaultAimConstraint(),sourceId:2,affectPitch:false}});
 frame([noPitch,target],'3d');assert.equal(noPitch.rotationX3d,0);
 const off=box(1,0,0,{aimConstraint:{...defaultAimConstraint(),sourceId:2,enabled:false}});
 frame([off,target],'3d');assert.equal(off.rotation,0);
 const missing=box(1,0,0,{aimConstraint:{...defaultAimConstraint(),sourceId:99}});
 frame([missing,target],'3d');assert.equal(missing.rotation,0,'missing source is ignored, data kept');
});

test('Area Effector 2D pushes dynamic bodies inside its trigger only',()=>{
 resetPhysics2dUnity();
 const wind={id:2,type:'object',x:-50,y:-50,w:200,h:200,collider2d:{...defaultCollider2d(),isTrigger:true},areaEffector2d:{enabled:true,forceAngle:0,forceMagnitude:400,forceVariation:0,useGlobalAngle:true,drag:0}};
 const inside=body({x:0,y:0}),outside=body({id:3,x:0,y:900});
 run([inside,outside,wind],.2);
 assert.ok(inside.x>.5,'pushed right: '+inside.x);assert.ok(Math.abs(inside.y)<1e-6,'angle 0 has no vertical force');assert.equal(outside.x,0);
 resetPhysics2dUnity();
 const lift={...wind,areaEffector2d:{...wind.areaEffector2d,forceAngle:90}},up=body({x:0,y:0});
 run([up,lift],.2);assert.ok(up.y<-.5,'angle 90 pushes up on screen: '+up.y);
 resetPhysics2dUnity();
 const disabled={...wind,areaEffector2d:{...wind.areaEffector2d,enabled:false}},still=body({x:0,y:0});
 run([still,disabled],.2);assert.equal(still.x,0);
});

test('Distance Joint 2D keeps the rod length; Max Distance Only acts as a rope',()=>{
 resetPhysics2dUnity();
 const anchor={id:2,type:'object',x:0,y:0,w:20,h:20};
 const bob=body({x:100,y:0,rb:{gravityScale:1},distanceJoint2d:{enabled:true,connectedId:2,autoConfigureDistance:true,distance:64,maxDistanceOnly:false}});
 run([bob,anchor],1.5);
 assert.ok(Math.abs(Math.hypot(bob.x-anchor.x,bob.y-anchor.y)-100)<1.5,'rod length kept: '+Math.hypot(bob.x,bob.y));
 assert.ok(bob.y>20,'swings down under gravity: '+bob.y);
 resetPhysics2dUnity();
 const rope=body({x:30,y:0,rb:{gravityScale:1},distanceJoint2d:{enabled:true,connectedId:2,autoConfigureDistance:false,distance:120,maxDistanceOnly:true}});
 run([rope,anchor],3);
 const length=Math.hypot(rope.x-anchor.x,rope.y-anchor.y);
 assert.ok(length<=121.5,'never longer than the rope: '+length);assert.ok(length>60,'free to fall until taut: '+length);
});

test('Spring Joint 2D oscillates around its rest distance and settles with damping',()=>{
 resetPhysics2dUnity();
 const anchor={id:2,type:'object',x:0,y:0,w:20,h:20};
 const mass=body({x:200,y:0,springJoint2d:{enabled:true,connectedId:2,autoConfigureDistance:false,distance:100,frequency:2,dampingRatio:1}});
 run([mass,anchor],.1);assert.ok(mass.x<200,'pulled toward the rest distance');
 run([mass,anchor],4);
 assert.ok(Math.abs(mass.x-100)<3,'settles at the rest distance: '+mass.x);
});

test('old scenes are untouched: components are only added on request',()=>{
 const old={id:7,type:'object',x:1,y:2,w:3,h:4,rotation:5,legacyUnknown:{a:1},rigidbody2d:defaultRigidbody2d(),collider2d:defaultCollider2d()};
 const before=JSON.stringify(old);resetStandardComponents();
 updateStandardComponents(0,{playing:true,mode:'2d',entities:[old],player:null});
 assert.equal(JSON.stringify(old),before);
});

test('Editor catalog: Directional Light and uGUI controls use existing serialized formats',()=>{
 const saved={entities:state.entities,selected:state.selected,nextId:state.nextId,playing:state.playing,mode:workspace.mode},previousDocument=globalThis.document;
 const element=()=>({replaceChildren(){},append(){},setAttribute(){},classList:{add(){},remove(){},toggle(){}},style:{},dataset:{}});
 globalThis.document={querySelector:element,querySelectorAll:()=>[],createElement:element,dispatchEvent(){},getElementById:()=>null};
 try{
  workspace.mode='3d';state.entities=[];state.selected=[];state.nextId=1;state.playing=false;
  const labels=sceneCreateItems.flatMap(g=>g.items.map(i=>i[0]));
  for(const kind of ['directional-light',...uiControlCreateKinds])assert.ok(labels.includes(kind),kind);
  // Unity: a control without a Canvas creates the Canvas and an EventSystem, then the control under the Canvas.
  assert.ok(createSceneItem('ui-toggle'));
  assert.deepEqual(state.entities.map(e=>e.name),['Canvas','EventSystem','Toggle']);assert.equal(state.entities[2].parentId,state.entities[0].id);
  state.entities=[];state.selected=[];state.nextId=1;
  assert.ok(createSceneItem('directional-light'));
  const light=state.entities.at(-1);
  assert.equal(light.lightType,'directional');assert.equal(light.lightDirectionMode,'transform');assert.equal(light.name,'Directional Light');
  assert.ok(createSceneItem('canvas'));const canvas=state.entities.at(-1);
  const expected={'ui-toggle':'uiToggle','ui-slider':'uiSlider','ui-dropdown':'uiDropdown','ui-input-field':'uiInputField','ui-scroll-view':'uiScrollRect','ui-scrollbar':'uiScrollbar'};
  for(const kind of uiControlCreateKinds){
   state.selected=[canvas.id];assert.ok(createSceneItem(kind),kind);
   const o=state.entities.at(-1);
   assert.equal(o.parentId,canvas.id);assert.ok(o.uiRect&&o.uiElement&&o[expected[kind]],kind+' carries its control component');
   assert.deepEqual(state.selected,[o.id]);
  }
  // The runtime layout sees each new object as its control kind.
  const kinds=uiLayoutTree(state.entities,1280,720).map(i=>i.element?.kind);
  for(const kind of ['toggle','slider','dropdown','inputField','scrollRect'])assert.ok(kinds.includes(kind),'layout kind '+kind);
  state.playing=true;assert.equal(createSceneItem('directional-light'),false,'no creation during Play');
 }finally{Object.assign(state,{entities:saved.entities,selected:saved.selected,nextId:saved.nextId,playing:saved.playing});workspace.mode=saved.mode;globalThis.document=previousDocument}
});

test('Editor menus expose the new Unity entries and shortcuts',()=>{
 const js=readFileSync(new URL('../js/ui/unity-menubar.js',import.meta.url),'utf8');
 for(const entry of ['Directional Light','Créer un parent vide','Inverser la sélection','Sélectionner les enfants','Toggle','Slider','Dropdown','Input Field','Scroll View'])assert.ok(js.includes("'"+entry+"'"),entry);
 for(const key of ['Ctrl+Shift+G','Ctrl+I','Shift+C','Shift+D'])assert.ok(js.includes("'"+key+"'"),key);
 // Selection shortcuts never fire while flying the Scene view.
 assert.match(js,/const flying=view3d\?\.drag\?\.nav==='look'/);
 assert.doesNotMatch(js,/state\.entities\s*=/);
});
