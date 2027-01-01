import test from 'node:test';
import assert from 'node:assert/strict';
import {defaultSceneCamera,sceneCameraView,cinematicSettings3d} from '../js/core/scene-camera-3d.js';
import {blendCameraPose3d} from '../js/core/camera-transition-3d.js';
import {sceneCameraFrustum3d} from '../js/core/editor-camera-frustum-3d.js';
import {solidBody3d} from '../js/core/collision-3d.js';
import {makePrefabHierarchy,instantiatePrefabHierarchy} from '../js/core/prefab-library.js';
import {project3d} from '../js/core/viewport-3d-picking.js';

const close=(v,w)=>assert.ok(Math.abs(v-w)<1e-6,v+' != '+w);
const same=(v,w)=>v.forEach((n,i)=>close(n,w[i]));
function rig(settings={}){
 const cam={id:1,type:'object',x:64,y:128,elevation3d:3,sceneCamera3d:{...defaultSceneCamera(),
  mode:'cinematic',targetId:2,cinematic:{distance:10,pitch:0,...settings}}};
 const a={id:2,type:'object',x:-32,y:-32,h:128,w:64,depth3d:64};
 const b={...a,id:3,x:608};
 const entities=[cam,a,b],tracking={};
 const view=(dt=0,options={})=>sceneCameraView(cam,entities,{tracking,dt,...options});
 return {cam,a,b,view,entities};
}
test('follow damping is time based at 30, 60 and 120 Hz',()=>{
 for(const rate of [30,60,120]){
  const {view,a}=rig({damping:.5});
  view();a.x+=640;
  for(let i=0;i<rate;i++)view(1/rate);
  close(view().eye[0],10*(1-Math.exp(-2)));
 }
});
test('dead zone holds still, then tracks the excess and snaps after teleport',()=>{
 const {view,a}=rig({deadZone:.5,damping:0});
 view();a.x+=24;close(view(.01).eye[0],0);
 a.x+=40;close(view(.01).eye[0],.5);
 a.x+=6400;close(view(.01).eye[0],101);
});
test('anticipation leads motion, remains bounded and decays at rest',()=>{
 const {view,a}=rig({lookAhead:1,damping:0});
 view();a.x+=64;
 const x=view(.01).eye[0];assert.ok(x>1&&x<=6);
 close(view(3).eye[0],1);
});
test('orbit freezes in pause, preview reads do not advance it or change the scene',()=>{
 const {view,cam,entities}=rig({shot:'orbit',orbitSpeed:90});
 const before=JSON.stringify(entities);
 same(view().eye,[0,1,-10]);same(view(1).eye,[-10,1,0]);
 same(sceneCameraView(cam,entities).eye,[0,1,-10]);
 same(view().eye,[-10,1,0]);assert.equal(JSON.stringify(entities),before);
 cam.sceneCamera3d.targetId=3;same(view().eye,[10,1,-10]);
});
test('aim respects animated transforms and keeps the subject centered',()=>{
 const {view,cam}=rig({shot:'aim'});
 same(view().eye,[1,3,2]);cam.x=128;
 same(view(.1).eye,[2,3,2]);close(project3d([0,1,0],view(),1280,720).x,640);
});
test('lost or inactive target falls back to Transform even if a Player exists',()=>{
 const {cam,view,a,b}=rig();b.type='player';
 a.enabled=false;same(view().eye,[1,3,2]);
 cam.sceneCamera3d.targetId=999;same(view().eye,[1,3,2]);
 cam.sceneCamera3d.targetId=0;same(view().eye,[10,1,-10]);
});
for(const projection of ['perspective','orthographic'])test('duo framing, preview and subject loss in '+projection,()=>{
 for(const [w,h] of [[1280,720],[720,1280]]){
  const {view,cam,b,entities}=rig({shot:'duo',targetId:3,distance:2,pitch:25});
  cam.sceneCamera3d.projection=projection;
  const aspect=w/h,frame=view(0,{aspect});
  const frustum=sceneCameraFrustum3d(cam,aspect,entities);
  same(frustum.origin,frame.eye);close(frustum.settings.orthographicSize,frame.orthographicSize);
  for(const x of [10,17,28,2]){
   b.x=x*64-32;
   const pose=view(1/60,{aspect});
   for(const cx of [0,x])for(const dx of [-.5,.5])for(const y of [0,2])for(const z of [-.5,.5]){
    const p=project3d([cx+dx,y,z],pose,w,h);
    assert.ok(p&&p.x>0&&p.x<w&&p.y>0&&p.y<h);
   }
  }
  b.enabled=false;close(view(.1).eye[0],0);
 }
});
test('solid walls shorten the boom immediately, removal recovers gradually',()=>{
 const {view,entities,b}=rig();b.enabled=false;
 const frame=()=>view(1/60,{solid:solidBody3d});
 close(frame().eye[2],-10);
 const wall={id:4,type:'object',x:-128,y:-320,w:256,depth3d:64,h:192};
 entities.push(wall);const z=frame().eye[2];assert.ok(z>-4&&z<-3);
 wall.enabled=false;const restored=frame().eye[2];assert.ok(restored<z&&restored>-10);
 for(let i=0;i<150;i++)frame();close(frame().eye[2],-10);
});
test('disabled collision never queries colliders and settings tolerate corrupt input',()=>{
 const {view}=rig({collision:false});view(.1,{solid:()=>assert.fail()});
 assert.equal(cinematicSettings3d({pitch:500}).pitch,85);
 assert.equal(cinematicSettings3d({distance:NaN}).distance,8);
});
test('a prefab instance remaps both local targets',()=>{
 const {cam,a,b,entities}=rig({shot:'duo',targetId:3});a.parentId=b.parentId=cam.id;
 const copy=instantiatePrefabHierarchy(makePrefabHierarchy(cam,entities,{mode:'3d'}),101);
 const settings=copy.entities[0].sceneCamera3d;
 assert.equal(settings.targetId,102);assert.equal(settings.cinematic.targetId,103);
});
test('opposing views and 180° rolls retain an orthonormal basis during blends',()=>{
 const {cam,view}=rig(),start=view();
 for(const [rotation,rotationZ3d] of [[180,0],[0,180],[97,-120],[35,80]]){
  const end=sceneCameraView({...cam,rotation,rotationZ3d,sceneCamera3d:{mode:'fixed',orientation:'unity'}},[]);
  for(const t of [0,.25,.5,.75,1]){
   const pose=blendCameraPose3d(start,end,t);
   for(const key of ['forward','up','right']){
    close(Math.hypot(...pose[key]),1);
    if(t===1)same(pose[key],end[key]);
   }
   close(pose.forward.reduce((sum,v,i)=>sum+v*pose.up[i],0),0);
  }
 }
});
