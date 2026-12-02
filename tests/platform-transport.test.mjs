import test from 'node:test';
import assert from 'node:assert/strict';
import {stepPhysics2d} from '../js/core/physics-2d.js';
import {transportMovedPlatforms2d,rememberPlatforms2d,transportMovedPlatforms3d,rememberPlatforms3d} from '../js/core/platform-transport.js';

const box2d=(id,x,y,w,h,rb)=>({id,name:'o'+id,type:'object',x,y,w,h,boxCollider2d:{enabled:true,sizeX:0,sizeY:0},...(rb?{rigidbody2d:{enabled:true,gravity:980,gravityScale:1,vx:0,vy:0,...rb}}:{})});

test('2D: a kinematic platform moved by its velocity carries the bodies on it, stacks included',()=>{
 const platform=box2d(1,0,100,200,20,{bodyType:'kinematic',vx:60,vy:0});
 const crate=box2d(2,20,68,32,32,{bodyType:'dynamic'}),top=box2d(3,24,36,24,32,{bodyType:'dynamic'});
 const entities=[platform,crate,top];
 for(let i=0;i<60;i++)stepPhysics2d(entities,1/60);
 assert.ok(Math.abs(platform.x-60)<1e-6,'platform travelled 60 px');
 assert.ok(Math.abs(crate.x-80)<.5,'crate travelled with it: '+crate.x);
 assert.ok(Math.abs(top.x-84)<.5,'stacked crate too: '+top.x);
 assert.ok(Math.abs(crate.y+crate.h-platform.y)<1.5,'crate still on the platform');
});

test('2D: a platform rising under a body lifts it instead of being stopped by it',()=>{
 const platform=box2d(1,0,100,200,20,{bodyType:'kinematic',vx:0,vy:-40});
 const crate=box2d(2,20,68,32,32,{bodyType:'dynamic'});const entities=[platform,crate];
 for(let i=0;i<30;i++)stepPhysics2d(entities,1/60);
 assert.ok(Math.abs(platform.y-80)<1e-6,'platform rose 20 px: '+platform.y);
 assert.ok(Math.abs(crate.y+crate.h-platform.y)<1.5,'crate rides on top: '+(crate.y+crate.h)+' vs '+platform.y);
});

test('2D: a platform moved by a script (transform) carries its riders; walls still stop them',()=>{
 const platform=box2d(1,0,100,200,20,{bodyType:'kinematic'}),crate=box2d(2,20,68,32,32,{bodyType:'dynamic'});
 const wall=box2d(3,70,0,20,90,null);const entities=[platform,crate,wall];
 rememberPlatforms2d(entities);
 platform.x+=10;transportMovedPlatforms2d(entities);rememberPlatforms2d(entities);
 assert.equal(crate.x,30,'carried 10 px');
 platform.x+=40;transportMovedPlatforms2d(entities);rememberPlatforms2d(entities);
 assert.equal(crate.x,70-32,'stopped by the wall');
 // A body in the air (jumping) is not carried.
 crate.rigidbody2d.vy=-300;const x=crate.x;platform.x-=5;transportMovedPlatforms2d(entities);assert.equal(crate.x,x);
});

test('2D: a teleported platform, a body beside it and the platform\'s children are left alone',()=>{
 const platform=box2d(1,0,100,200,20,{bodyType:'kinematic'}),beside=box2d(2,260,68,32,32,{bodyType:'dynamic'});
 const child=box2d(3,20,68,32,32,{bodyType:'dynamic'});child.parentId=1;
 const entities=[platform,beside,child];rememberPlatforms2d(entities);
 platform.x+=10;transportMovedPlatforms2d(entities);assert.equal(beside.x,260);assert.equal(child.x,20,'children follow through the hierarchy, not twice');
 rememberPlatforms2d(entities);const on=box2d(4,20,68,32,32,{bodyType:'dynamic'});entities.push(on);on.x=30;
 platform.x+=5000;transportMovedPlatforms2d(entities);assert.equal(on.x,30,'teleport: nothing carried');
});

test('3D: a kinematic platform moved by a script carries Character Controllers and dynamic Rigidbodies on it',()=>{
 const platform={id:1,name:'Platform',type:'object',x:0,y:0,w:256,h:32,depth3d:256,elevation3d:0,rigidbody3d:{enabled:true,kinematic:true},boxCollider:{enabled:true}};
 const hero={id:2,name:'Hero',type:'object',x:64,y:64,w:32,h:64,depth3d:32,elevation3d:.5,characterController:{enabled:true},boxCollider:{enabled:true}};
 const crate={id:3,name:'Crate',type:'object',x:150,y:64,w:32,h:32,depth3d:32,elevation3d:.5,rigidbody3d:{enabled:true,kinematic:false,vx:0,vy:0,vz:0},boxCollider:{enabled:true}};
 const entities=[platform,hero,crate];rememberPlatforms3d(entities);
 platform.x+=64;platform.elevation3d+=.25;transportMovedPlatforms3d(entities);
 assert.equal(hero.x,128);assert.equal(hero.elevation3d,.75);assert.equal(crate.x,214);assert.equal(crate.elevation3d,.75);
});

test('Rapier 2D: a scripted descending platform carries its stacked riders down (the platform and riders do not block the carry)',async()=>{
 const {loadRapier2d,createRapierScene2d,stepRapierScene2d,synchronizeRapierScene2d,disposeRapierScene2d,activateRapierQueries2d}=await import('../js/core/rapier-physics-2d.js');
 const {createUnityPhysics2dComponent:make}=await import('../js/core/unity-physics-2d.js');
 const {defaultRigidbody2d}=await import('../js/core/physics-2d.js');
 const R=await loadRapier2d();assert.ok(R);
 const platform={id:1,name:'Platform',type:'object',x:0,y:200,w:320,h:20,rotation:0,rigidbody2d:{...defaultRigidbody2d(),bodyType:'kinematic'},boxCollider2d:make('boxCollider2d')};
 const crate=(id,x,y)=>({id,name:'Crate '+id,type:'object',x,y,w:32,h:32,rotation:0,rigidbody2d:{...defaultRigidbody2d(),restitution:0,friction:1},boxCollider2d:make('boxCollider2d')});
 const a=crate(2,40,168),b=crate(3,40,136),entities=[platform,a,b];
 const scene=createRapierScene2d(R,entities);activateRapierQueries2d(scene);
 const frame=move=>{move?.();transportMovedPlatforms2d(entities);assert.ok(synchronizeRapierScene2d(scene,entities));stepRapierScene2d(scene,entities,1/60);rememberPlatforms2d(entities)};
 try{
  for(let i=0;i<30;i++)frame();
  const start={p:[platform.x,platform.y],a:[a.x,a.y],b:[b.x,b.y]};
  // The script moves the platform 2 px right and 2 px down per frame (faster than gravity alone at first).
  for(let i=0;i<30;i++)frame(()=>{platform.x+=2;platform.y+=2});
  const moved=platform.y-start.p[1];assert.equal(moved,60);
  assert.ok(Math.abs(a.y-start.a[1]-moved)<3,'lower crate went down with it: '+(a.y-start.a[1]));
  assert.ok(Math.abs(b.y-start.b[1]-moved)<3,'upper crate too: '+(b.y-start.b[1]));
  assert.ok(Math.abs(a.x-start.a[0]-60)<3&&Math.abs(b.x-start.b[0]-60)<3,'and sideways: '+[a.x-start.a[0],b.x-start.b[0]]);
  assert.ok(Math.abs(a.y+a.h-platform.y)<2,'lower crate still on the platform');
 }finally{disposeRapierScene2d(scene)}
});
