import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {defaultSceneCamera,activeSceneCamera,renderingCameras3d,cameraOutput3d,viewportPixels3d,subtractRect,isFullViewport3d} from '../js/core/scene-camera-3d.js';
import {viewport3dSource} from './viewport-3d-source.mjs';

const cam=(id,settings={})=>({id,type:'object',x:0,y:0,rotation:0,sceneCamera3d:{...defaultSceneCamera(),mode:'fixed',...settings}});

test('legacy scenes: several virtual cameras, only the highest priority renders',()=>{
 const a=cam(1,{priority:1}),b=cam(2,{priority:5});
 // Old data without the new fields.
 for(const c of [a,b])for(const k of ['independent','viewportRect','backgroundColor'])delete c.sceneCamera3d[k];
 const stack=renderingCameras3d([a,b]);
 assert.deepEqual(stack.map(c=>c.entity.id),[2]);
 assert.equal(isFullViewport3d(stack[0].rect),true);
 assert.equal(stack[0].clearFlags,'skybox');
});

test('independent cameras render in addition, in Unity Depth order, and never steal the view',()=>{
 const main=cam(1,{priority:0,depth:0});
 const overlay=cam(2,{independent:true,priority:99,depth:5,clearFlags:'depthOnly'});
 const back=cam(3,{independent:true,depth:-3});
 assert.equal(activeSceneCamera([main,overlay,back]),main,'priority ignores independent cameras');
 assert.deepEqual(renderingCameras3d([main,overlay,back]).map(c=>c.entity.id),[3,1,2]);
 overlay.sceneCamera3d.enabled=false;
 assert.deepEqual(renderingCameras3d([main,overlay,back]).map(c=>c.entity.id),[3,1]);
});

test('Viewport Rect follows Unity: normalized, origin bottom-left, clamped to the screen',()=>{
 const left=cameraOutput3d(cam(1,{viewportRect:{x:0,y:0,w:.5,h:1}}));
 assert.deepEqual(viewportPixels3d(left.rect,1920,1080),{x:0,y:0,width:960,height:1080});
 const top=cameraOutput3d(cam(2,{viewportRect:{x:.75,y:.75,w:.5,h:.5}}));
 assert.deepEqual(top.rect,{x:.75,y:.75,w:.25,h:.25});
 assert.deepEqual(viewportPixels3d(top.rect,1000,800),{x:750,y:600,width:250,height:200});
 assert.deepEqual(cameraOutput3d(cam(3,{clearFlags:'nope',backgroundColor:'#ff0000'})).background,[1,0,0]);
 assert.equal(cameraOutput3d(cam(3,{clearFlags:'nope'})).clearFlags,'skybox');
 assert.equal(renderingCameras3d([cam(4,{viewportRect:{x:1,y:0,w:.5,h:1}})]).length,0,'empty rect is not rendered');
});

test('lower-Depth cameras only fill what the live camera leaves uncovered',()=>{
 const full={x:0,y:0,width:100,height:100};
 assert.deepEqual(subtractRect(full,{x:0,y:0,width:100,height:100}),[]);
 assert.deepEqual(subtractRect(full,{x:200,y:0,width:10,height:10}),[full]);
 const bands=subtractRect(full,{x:25,y:25,width:50,height:50});
 assert.equal(bands.reduce((t,r)=>t+r.width*r.height,0),100*100-50*50);
});

test('renderer and Inspector wire Viewport Rect, Clear Flags, Depth and the camera stack',()=>{
 const viewport=viewport3dSource();
 assert.match(viewport,/renderingCameras3d\(state\.entities\)/);
 assert.match(viewport,/function clearCameraAreaWith/);
 assert.match(viewport,/gl\.scissor\(/);
 const inspector=readFileSync(new URL('../js/ui/editor-camera-inspector.js',import.meta.url),'utf8');
 for(const label of ['Clear Flags','Viewport Rect','Depth · ordre de dessin','Caméra indépendante'])assert.ok(inspector.includes(label),label);
});
