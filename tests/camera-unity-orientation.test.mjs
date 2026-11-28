import test from 'node:test';
import assert from 'node:assert/strict';
import {defaultSceneCamera,sceneCameraView,cameraBasis3d,cameraLens3d,migrateSceneCamera3d,migrateSceneCameras3d,unityCameraEuler} from '../js/core/scene-camera-3d.js';
import {sceneCameraFrustum3d,nativeCameraFrustumSettings} from '../js/core/editor-camera-frustum-3d.js';
import {rotationQuaternion3d} from '../js/core/collider-3d.js';
import {quaternionRotate3} from '../js/core/math-kernel.js';
import {restoreWorkspaces,workspace} from '../js/core/workspaces.js';
import {state} from '../js/core/state.js';
import {buildGodotImport} from '../js/core/godot-scene-import.js';
import {composeTransformMatrix} from '../js/core/scene-graph-v2.js';
globalThis.document ??={dispatchEvent:()=>true};

const r3=v=>v.map(n=>Math.round(n*1e4)/1e4+0);
const close=(a,b,msg)=>a.forEach((v,i)=>assert.ok(Math.abs(v-b[i])<1e-6,msg+' '+JSON.stringify([a,b])));
const camera=(rotation,extra={},settings={})=>({id:1,type:'object',x:0,y:0,w:32,h:32,elevation3d:2,rotation,rotationX3d:0,rotationZ3d:0,...extra,sceneCamera3d:{...defaultSceneCamera(),mode:'fixed',...settings}});
const objectFront=o=>{const q=rotationQuaternion3d(o);return quaternionRotate3([q.x,q.y,q.z,q.w],[0,0,1])};
// Legacy fixed-camera formula (before this change), kept here as the reference to preserve.
const legacyForward=(yaw,pitch)=>{const y=yaw*Math.PI/180,p=pitch*Math.PI/180;return [-Math.sin(y)*Math.cos(p),-Math.sin(p),-Math.cos(y)*Math.cos(p)]};

test('a camera and a GameObject with the same rotation face the same way (Unity rule)',()=>{
 for(const [rotation,rotationX3d,rotationZ3d] of [[0,0,0],[90,0,0],[180,0,0],[-90,0,0],[37,20,0],[120,-35,15]]){
  const cam=camera(rotation,{rotationX3d,rotationZ3d});
  close(cameraBasis3d(cam).forward,objectFront({rotation,rotationX3d,rotationZ3d}),'facing '+rotation);
  close(sceneCameraView(cam,[cam]).forward,objectFront({rotation,rotationX3d,rotationZ3d}),'render '+rotation);
 }
});

test('Unity semantics: +Y turns right, +X looks down, Z rolls the image',()=>{
 const base=cameraBasis3d(camera(0)),turned=cameraBasis3d(camera(90));
 // Turning right means the new forward is the old camera right.
 close(turned.forward,base.right,'+Y turns toward the camera right');
 assert.ok(cameraBasis3d(camera(0,{rotationX3d:30})).forward[1]<-.49,'+X looks down');
 const rolled=sceneCameraView(camera(0,{rotationZ3d:90}),[]);
 assert.ok(Math.abs(rolled.up[1])<1e-6,'roll is applied in Play');
 close(rolled.forward,base.forward,'roll keeps the view direction');
});

test('migration rewrites legacy values without changing the rendered view, once',()=>{
 for(const [yaw,pitch] of [[0,0],[90,0],[200,30],[-45,-20],[10,60]]){
  const legacy={id:2,x:64,y:640,w:16,h:16,elevation3d:3,rotation:yaw,rotationX3d:pitch,rotationZ3d:0,sceneCamera3d:{mode:'fixed',fieldOfView:60,nearClip:.1,farClip:1000}};
  close(sceneCameraView(legacy,[legacy]).forward,legacyForward(yaw,pitch),'legacy render before migration');
  assert.equal(migrateSceneCamera3d(legacy),true);
  assert.equal(legacy.sceneCamera3d.orientation,'unity');
  close(sceneCameraView(legacy,[legacy]).forward,legacyForward(yaw,pitch),'same render after migration');
  const once=structuredClone(legacy);
  assert.equal(migrateSceneCamera3d(legacy),false,'idempotent');
  assert.deepEqual(legacy,once);
 }
 const rolled={id:3,x:0,y:0,rotation:0,rotationX3d:0,rotationZ3d:25,sceneCamera3d:{mode:'fixed'}};
 migrateSceneCamera3d(rolled);
 assert.deepEqual([rolled.rotation,rolled.rotationZ3d,rolled.sceneCamera3d.legacyIgnoredRoll],[180,0,25],'legacy Play ignored roll: kept, not applied');
 assert.equal(migrateSceneCameras3d([{id:4},{id:5,camera2d:{}},rolled]),0,'non-camera entities untouched');
});

test('opening an old project migrates its cameras and leaves everything else intact',()=>{
 const legacyCamera={id:1,name:'Cam',type:'object',x:0,y:640,w:16,h:16,elevation3d:2,rotation:30,rotationX3d:10,sceneCamera3d:{mode:'fixed',priority:1}};
 const prop={id:2,name:'Caisse',type:'mesh3d',x:5,y:6,w:64,h:64,rotation:30,rotationX3d:10,legacyExtension:{value:7}};
 const project={workspaceMode:'3d',workspaces:{'3d':{entities:[legacyCamera,prop],selected:[],nextId:3,camera:{x:0,y:0,zoom:1}},'2d':{entities:[],selected:[],nextId:1,camera:{x:0,y:0,zoom:1}}}};
 const before=structuredClone(project);
 assert.equal(restoreWorkspaces(project),true);
 assert.deepEqual(project,before,'input payload is not mutated');
 const cam=state.entities.find(e=>e.id===1),box=state.entities.find(e=>e.id===2);
 assert.deepEqual([cam.rotation,cam.rotationX3d,cam.sceneCamera3d.orientation],[150,10,'unity']);
 assert.deepEqual(box,prop,'GameObjects keep their rotation');
 close(sceneCameraView(cam,state.entities).forward,legacyForward(30,10),'same view as before');
 // Re-opening the migrated project is a no-op.
 const again={workspaceMode:'3d',workspaces:{'3d':{...workspace.scenes['3d'],entities:structuredClone(state.entities)},'2d':workspace.scenes['2d']}};
 assert.equal(restoreWorkspaces(again),true);
 assert.equal(state.entities.find(e=>e.id===1).rotation,150);
});

test('one lens: Play, Scene frustum and Inspector use the same Unity ranges',()=>{
 const odd={fieldOfView:10,nearClip:50,farClip:5};
 const lens=cameraLens3d(odd),frustum=nativeCameraFrustumSettings(odd);
 assert.deepEqual([lens.fieldOfView,lens.nearClip,lens.farClip],[10,50,50.01]);
 assert.deepEqual([frustum.fieldOfView,frustum.near,frustum.far],[lens.fieldOfView,lens.nearClip,lens.farClip]);
 assert.equal(cameraLens3d({fieldOfView:179.5}).fieldOfView,179);
 assert.equal(cameraLens3d({fieldOfView:.2}).fieldOfView,1);
 assert.equal(cameraLens3d({}).nearClip,.1,'legacy missing near keeps the old fallback');
 assert.equal(defaultSceneCamera().nearClip,.3,'new cameras use Unity default near');
});

test('Scene frustum points exactly where Play looks, roll included',()=>{
 const cam=camera(65,{x:128,y:256,rotationX3d:25,rotationZ3d:30},{previewDistance:10});
 const pose=sceneCameraView(cam,[cam]),f=sceneCameraFrustum3d(cam,16/9);
 const center=[0,1,2].map(i=>f.far.reduce((t,p)=>t+p[i],0)/4);
 const dir=center.map((v,i)=>v-pose.eye[i]),len=Math.hypot(...dir);
 close(dir.map(v=>v/len),pose.forward,'frustum axis = render forward');
 const top=[0,1,2].map(i=>(f.far[2][i]+f.far[3][i])/2-center[i]),tl=Math.hypot(...top);
 close(top.map(v=>v/tl),pose.up,'frustum top = render up (roll)');
});

test('Godot Camera3D import keeps the Godot view direction',()=>{
 for(const angles of [[0,0,0],[0,40,0],[20,-70,0]]){
  const m=composeTransformMatrix([0,1,0],angles,[1,1,1]);
  const basis=`Transform3D(${[m[0],m[4],m[8],m[1],m[5],m[9],m[2],m[6],m[10]].join(', ')}, 0, 1, 0)`;
  const source=`[gd_scene format=3]\n[node name="Root" type="Node3D"]\n[node name="Cam" type="Camera3D" parent="."]\ntransform = ${basis}\ncurrent = true`;
  const r=buildGodotImport(source,{mode:'3d'});
  const cam=r.entities.find(e=>e.sceneCamera3d);
  // Godot cameras look along their local -Z axis (third basis column, negated).
  const godotForward=[-m[2],-m[6],-m[10]];
  close(r3(sceneCameraView(cam,[cam]).forward),r3(godotForward),'Godot '+angles);
 }
});
