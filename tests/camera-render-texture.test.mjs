import test from 'node:test';
import assert from 'node:assert/strict';
import {defaultSceneCamera,activeSceneCamera,renderingCameras3d,cameraRenderTextureSettings3d,cameraRenderTextureSource3d,publishCameraRenderTexture3d,clearCameraRenderTexture3d,cameraRenderTextureFrame3d} from '../js/core/scene-camera-3d.js';
const cam=(id,settings={})=>({id,sceneCamera3d:{...defaultSceneCamera(),...settings}});
test('target-only cameras are excluded from main output and selected deterministically',()=>{
 const main=cam(1),off=cam(2,{independent:true,renderTexture:true}),split=cam(3,{independent:true}),other=cam(4,{independent:true,renderTexture:true});
 const entities=[other,main,split,off];
 assert.equal(activeSceneCamera(entities),main);
 assert.deepEqual(renderingCameras3d(entities).map(c=>c.entity.id),[1,3]);
 assert.equal(cameraRenderTextureSource3d(entities),off);
 assert.equal(cameraRenderTextureSettings3d(main),null);
 assert.equal(cameraRenderTextureSettings3d(cam(5,{renderTexture:true})),null);
});
test('resolution and cadence are bounded, disabled targets rejected',()=>{
 const c=cam(1,{independent:true,renderTexture:true});
 assert.deepEqual(cameraRenderTextureSettings3d(c),{width:320,height:180,fps:5});
 Object.assign(c.sceneCamera3d,{renderTextureWidth:5000,renderTextureHeight:-8,renderTextureFps:100});
 assert.deepEqual(cameraRenderTextureSettings3d(c),{width:512,height:64,fps:10});
 c.enabled=false;assert.equal(cameraRenderTextureSettings3d(c),null);
});
test('frame registry refuses stale scene objects and disabled cameras',()=>{
 const c=cam(2,{independent:true,renderTexture:true}),canvas={width:320,height:180};
 try{
  const a=publishCameraRenderTexture3d(c,canvas);
  assert.equal(cameraRenderTextureFrame3d([c],2),a);
  assert.equal(cameraRenderTextureFrame3d([structuredClone(c)],2),null);
  assert.equal(cameraRenderTextureFrame3d([c],1),null);
  assert.ok(publishCameraRenderTexture3d(c,canvas).version>a.version);
  c.sceneCamera3d.renderTexture=false;assert.equal(cameraRenderTextureFrame3d([c],2),null);
 }finally{clearCameraRenderTexture3d()}
 assert.equal(cameraRenderTextureFrame3d([c],2),null);
});
