import test from 'node:test';
import assert from 'node:assert/strict';
import {configurableJointKind,applySpringJoints3d,resetUnityMisc,navBlockers,navLinks,routeThroughLinks,lodScreenHeight,lodCulled,billboardRotation,applyWindZones} from '../js/core/unity-misc-components.js';
import {safeVideoUrl} from '../js/core/unity-media-events.js';
import {findPath} from '../js/core/pathfinding.js';
import {componentChoices} from '../js/core/component-definitions.js';
import {playerModules} from '../js/core/player-modules.js';
import {rotationQuaternion3d} from '../js/core/collider-3d.js';
import {quaternionRotate3} from '../js/core/math-kernel.js';

test('batch 5 components are registered and shipped',()=>{
 for(const id of ['springJoint3d','characterJoint3d','configurableJoint3d','lodGroup','billboard','physicsRaycaster'])assert.ok(componentChoices('3d').some(d=>d.id===id),id);
 for(const id of ['navMeshObstacle','navMeshSurface','navMeshLink','windZone','videoPlayer','eventTrigger'])for(const m of ['2d','3d'])assert.ok(componentChoices(m).some(d=>d.id===id),id+m);
 for(const f of ['js/core/unity-misc-components.js','js/core/unity-media-events.js','js/core/video-frames.js','js/core/unity-media-defs.js'])assert.ok(playerModules.includes(f),f);
});

test('Configurable Joint maps Locked/Free axes to Rapier joints',()=>{
 const L='locked',F='free';
 assert.deepEqual(configurableJointKind({xMotion:L,yMotion:L,zMotion:L,angularXMotion:L,angularYMotion:L,angularZMotion:L}),{kind:'fixed'});
 assert.deepEqual(configurableJointKind({angularXMotion:F,angularYMotion:F,angularZMotion:F}),{kind:'ball'});
 assert.deepEqual(configurableJointKind({angularYMotion:F}),{kind:'hinge',axis:[0,1,0]});
 assert.deepEqual(configurableJointKind({yMotion:F}),{kind:'prismatic',axis:[0,1,0]});
 assert.equal(configurableJointKind({xMotion:F,angularYMotion:F}).kind,'unsupported');
});

test('Spring Joint pulls back beyond Max Distance and damps',()=>{
 resetUnityMisc();
 const anchor={id:2,x:0,y:0,w:64,h:64,elevation3d:5};
 const ball={id:1,x:0,y:0,w:64,h:64,elevation3d:0,rigidbody3d:{enabled:true,mass:1,vx:0,vy:0,vz:0},springJoint3d:{enabled:true,connectedId:2,spring:50,damper:0,minDistance:0,maxDistance:2}};
 applySpringJoints3d([ball,anchor],.1);assert.ok(ball.rigidbody3d.vy>0,'pulled up: '+ball.rigidbody3d.vy);
 ball.elevation3d=4;ball.rigidbody3d.vy=0;applySpringJoints3d([ball,anchor],.1);assert.equal(ball.rigidbody3d.vy,0,'inside max distance: no force');
});

test('Nav Mesh Obstacle carves, Surface bounds, Link bridges two islands',()=>{
 const wall={id:5,x:100,y:-200,w:20,h:600,navMeshObstacle:{enabled:true,carve:true,sizeX:0,sizeZ:0,centerX:0,centerZ:0}};
 const blockers=navBlockers([wall]);assert.equal(blockers.length,1);
 const path=findPath({x:0,y:100},{x:300,y:100},blockers,{cellSize:24,maxNodes:4000});
 assert.ok(path.length&&path.every(p=>!(p.x>100&&p.x<120&&p.y>-200&&p.y<400)),'route avoids the carved area');
 const surface={id:6,x:0,y:0,w:200,h:200,navMeshSurface:{enabled:true,useObjectBounds:true}};
 const fence=navBlockers([surface]);assert.equal(fence.length,4,'outside of surfaces is blocked');
 const gap={id:7,x:180,y:80,w:40,h:40,navMeshObstacle:{enabled:true,carve:true,sizeX:40,sizeZ:4000,centerX:0,centerZ:0}};
 const blocked=navBlockers([gap]),find=(a,b)=>findPath(a,b,blocked,{cellSize:24,maxNodes:3000});
 const link={id:8,x:140,y:80,w:40,h:40,navMeshLink:{enabled:true,startX:0,startZ:0,endX:120,endZ:0,bidirectional:true}};
 const route=routeThroughLinks({x:20,y:100},{x:360,y:100},navLinks([link]),find);
 assert.ok(route&&route.some(p=>p.offMeshLink===8),'crosses through the link');
});

test('LOD Group culls by screen height; Billboard faces the camera',()=>{
 const cam={eye:[0,1,0],forward:[0,0,1],right:[-1,0,0],up:[0,1,0],fieldOfView:60};
 const near={x:-32,y:5*64-32,w:64,h:64,elevation3d:0,lodGroup:{enabled:true,cullScreenHeight:.05}},far={...near,y:500*64};
 assert.ok(lodScreenHeight(near,cam,600)>.05);assert.equal(lodCulled(near,cam,600),false);assert.equal(lodCulled(far,cam,600),true);
 const tree={x:300,y:300,w:64,h:64};const r=billboardRotation(tree,{eye:[0,1,0]});
 const q=rotationQuaternion3d({rotation:r}),front=quaternionRotate3([q.x,q.y,q.z,q.w],[0,0,1]);
 const toCam=[0-(300+32)/64,0,0-(300+32)/64],len=Math.hypot(...toCam);
 assert.ok(Math.abs(front[0]-toCam[0]/len)<1e-6&&Math.abs(front[2]-toCam[2]/len)<1e-6,'front points at the camera');
});

test('Wind Zone pushes particles; Video source safety',()=>{
 resetUnityMisc();
 const p={mode:'2d',x:0,y:0,vx:0,vy:0};
 applyWindZones([p],[{id:1,x:0,y:0,w:0,h:0,rotation:0,windZone:{enabled:true,mode:'directional',windMain:100,turbulence:0,pulseMagnitude:0}}],1,'2d');
 assert.equal(Math.round(p.vx),100);
 assert.equal(safeVideoUrl('assets/video/intro.mp4'),'assets/video/intro.mp4');
 assert.equal(safeVideoUrl('javascript:alert(1)'),null);assert.equal(safeVideoUrl('../secret.mp4'),null);assert.equal(safeVideoUrl('http://x/a.mp4'),null);
 assert.equal(safeVideoUrl('https://cdn.example/a.mp4'),'https://cdn.example/a.mp4');
});
