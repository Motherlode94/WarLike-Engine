import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {defaultSceneCamera,sceneCameraView,cameraLens3d} from '../js/core/scene-camera-3d.js';
import {sceneCameraFrustum3d} from '../js/core/editor-camera-frustum-3d.js';
import {cameraRay3d,project3d,groundHit3d} from '../js/core/viewport-3d.js';
import {blendCameraPose3d} from '../js/core/camera-transition-3d.js';
import {viewport3dSource} from './viewport-3d-source.mjs';

const camera=(settings={},extra={})=>({id:1,type:'object',x:0,y:640,w:16,h:16,elevation3d:10,rotation:180,rotationX3d:90,...extra,sceneCamera3d:{...defaultSceneCamera(),mode:'fixed',...settings}});
const close=(a,b,eps=1e-6)=>assert.ok(Math.abs(a-b)<eps,a+' ≠ '+b);

test('orthographic lens: Size is half the visible height in metres (Unity)',()=>{
 const lens=cameraLens3d({projection:'orthographic',orthographicSize:4});
 assert.deepEqual([lens.projection,lens.orthographicSize],['orthographic',4]);
 assert.equal(cameraLens3d({}).projection,'perspective','existing cameras stay perspective');
 const pose=sceneCameraView(camera({projection:'orthographic',orthographicSize:4}),[]);
 const [w,h]=[1600,900];
 // A point 4 m above the view axis lands exactly on the top edge, at any depth.
 for(const depth of [2,20,200]){
  const p=pose.eye.map((v,i)=>v+pose.forward[i]*depth+pose.up[i]*4);
  close(project3d(p,pose,w,h).y,0);
  const side=pose.eye.map((v,i)=>v+pose.forward[i]*depth+pose.right[i]*4*w/h);
  close(project3d(side,pose,w,h).x,w);
 }
});

test('orthographic rays are parallel; perspective rays converge on the eye',()=>{
 const ortho=sceneCameraView(camera({projection:'orthographic',orthographicSize:5}),[]);
 const a=cameraRay3d(0,0,ortho,800,600),b=cameraRay3d(800,600,ortho,800,600);
 assert.deepEqual(a.direction,b.direction);
 assert.notDeepEqual(a.origin,b.origin);
 // Ray ↔ projection round trip.
 const hit=groundHit3d(200,150,ortho,800,600),back=project3d(hit,ortho,800,600);
 close(back.x,200,1e-6);close(back.y,150,1e-6);
 const persp=sceneCameraView(camera(),[]);
 const c=cameraRay3d(0,0,persp,800,600),d=cameraRay3d(800,600,persp,800,600);
 assert.deepEqual(c.origin,d.origin);
 const g=groundHit3d(500,420,persp,800,600),pb=project3d(g,persp,800,600);
 close(pb.x,500,1e-6);close(pb.y,420,1e-6);
});

test('Scene frustum of an orthographic camera is a box',()=>{
 const f=sceneCameraFrustum3d(camera({projection:'orthographic',orthographicSize:3,previewDistance:30}),2);
 const size=quad=>[Math.hypot(...quad[0].map((v,i)=>v-quad[1][i])),Math.hypot(...quad[1].map((v,i)=>v-quad[2][i]))];
 const [nw,nh]=size(f.near),[fw,fh]=size(f.far);
 close(nw,fw);close(nh,fh);close(nh,6);close(nw,12);
});

test('blending between cameras keeps a valid lens',()=>{
 const a=sceneCameraView(camera(),[]),b=sceneCameraView(camera({projection:'orthographic',orthographicSize:8}),[]);
 const mid=blendCameraPose3d(a,b,.75);
 assert.equal(mid.projection,'orthographic');
 assert.ok(mid.orthographicSize>5&&mid.orthographicSize<8);
});

test('shaders and particles use the real lens (no hard-coded 60° / 0.1–300)',()=>{
 const viewport=viewport3dSource();
 const fx=readFileSync(new URL('../js/core/fx-renderer-3d.js',import.meta.url),'utf8');
 assert.match(viewport,/uniform bool uOrthographic/);
 assert.match(viewport,/function setProjectionUniforms/);
 assert.doesNotMatch(fx,/1\.7320508/);
 assert.match(fx,/uniform1f\(u\.Projection/);
});

test('Inspector separates Unity Camera from the virtual-camera controller',()=>{
 const inspector=readFileSync(new URL('../js/ui/editor-camera-inspector.js',import.meta.url),'utf8');
 assert.match(inspector,/section\('Camera'/);
 assert.match(inspector,/section\('Contrôleur virtuel'/);
 assert.match(inspector,/choice\('projection','Projection'/);
 assert.match(inspector,/'orthographicSize'/);
});
