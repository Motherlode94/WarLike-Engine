import test from 'node:test';
import assert from 'node:assert/strict';
import {defaultSceneCamera2d,defaultPixelPerfectCamera2d,cameraView2d,cameraLayout2d,cameraWorldSize2d,orthographicSizeForLegacyZoom,applyCameraOutput2d,setCameraOutput2d,clearCameraOutput2d} from '../js/core/scene-camera-2d.js';
import {componentChoices} from '../js/core/component-definitions.js';
import {unityComponentCategory} from '../js/ui/component-browser.js';

const cam=(camera2d={},extra={})=>({id:1,type:'object',x:0,y:0,w:32,h:24,camera2d:{...defaultSceneCamera2d(),mode:'fixed',...camera2d},...extra});

test('Orthographic Size: visible height is 2 × Size whatever the window, width follows aspect (Unity)',()=>{
 const c=cam({orthographicSize:180});
 for(const [w,h] of [[1280,720],[1920,1080],[800,1000],[390,844]]){
  const size=cameraWorldSize2d(c,{width:w,height:h});
  assert.ok(Math.abs(size.height-360)<1e-9,w+'x'+h);
  assert.ok(Math.abs(size.width-360*w/h)<1e-9);
 }
});

test('legacy zoom cameras keep the old window-dependent framing',()=>{
 const legacy=cam({sizeMode:undefined,zoom:2});delete legacy.camera2d.sizeMode;
 assert.deepEqual(cameraWorldSize2d(legacy,{width:1280,height:720}),{width:640,height:360});
 assert.deepEqual(cameraWorldSize2d(legacy,{width:1920,height:1080}),{width:960,height:540});
 // Explicit conversion reproduces the current framing at the current height.
 const size=orthographicSizeForLegacyZoom(2,720);
 assert.equal(size,180);
 assert.deepEqual(cameraWorldSize2d(cam({orthographicSize:size}),{width:1280,height:720}),{width:640,height:360});
});

test('new cameras use Orthographic Size; the camera stays centred on its target',()=>{
 assert.equal(defaultSceneCamera2d().sizeMode,'orthographic');
 const c=cam({mode:'follow',orthographicSize:100});
 const player={id:2,type:'player',x:500,y:300,w:20,h:40};
 const view=cameraView2d(c,[c,player],{width:1000,height:500},0,{snap:true});
 assert.equal(view.zoom,2.5);
 assert.deepEqual([view.x+510*view.zoom,view.y+320*view.zoom],[500,250],'target at screen centre');
});

test('Pixel Perfect Camera: integer pixel ratio from the Reference Resolution',()=>{
 const c=cam({},{pixelPerfectCamera2d:{...defaultPixelPerfectCamera2d(),refResolutionX:320,refResolutionY:180,cropFrame:'none'}});
 const cases=[[1280,720,1,4],[1366,768,1,4],[1920,1080,1,6],[1280,720,2,8],[300,170,1,1]];
 for(const [w,h,dpr,ratio] of cases){
  const l=cameraLayout2d(c,{width:w,height:h,pixelRatio:dpr});
  assert.equal(l.pixelRatio,ratio,w+'x'+h+'@'+dpr);
  assert.equal(l.zoom*dpr,ratio,'screen device pixels per art pixel is an integer');
 }
 // Crop None shows more world than the reference on a bigger screen, like Unity.
 assert.deepEqual(cameraWorldSize2d(c,{width:1366,height:768}),{width:1366/4,height:768/4});
});

test('Crop Frame: letterbox, pillarbox, windowbox and stretch fill',()=>{
 const pp=cropFrame=>cam({},{pixelPerfectCamera2d:{...defaultPixelPerfectCamera2d(),cropFrame}});
 const view={width:1366,height:768};
 assert.deepEqual(cameraLayout2d(pp('windowbox'),view).rect,{x:(1366-1280)/2,y:(768-720)/2,width:1280,height:720});
 assert.deepEqual(cameraLayout2d(pp('letterbox'),view).rect,{x:0,y:24,width:1366,height:720});
 assert.deepEqual(cameraLayout2d(pp('pillarbox'),view).rect,{x:43,y:0,width:1280,height:768});
 const stretch=cameraLayout2d(pp('stretchFill'),view);
 assert.ok(Math.abs(stretch.rect.width-1365.333)<.01&&Math.abs(stretch.zoom-4.2667)<.001,'non-integer fit, aspect kept');
 assert.deepEqual(cameraWorldSize2d(pp('windowbox'),view),{width:320,height:180},'exactly the reference resolution');
});

test('Pixel snapping moves the camera by whole art pixels only',()=>{
 const c=cam({mode:'fixed'},{x:10.3,y:7.7,pixelPerfectCamera2d:{...defaultPixelPerfectCamera2d(),gridSnapping:'pixelSnapping'}});
 for(const x of [0,.3,1.7,10.25]){
  c.x=x;const v=cameraView2d(c,[c],{width:1280,height:720,pixelRatio:1},0,{snap:true});
  assert.equal(v.x%4,0,'4 screen px per art px');assert.equal(v.y%4,0);
 }
});

test('renderer output: crop bars and Upscale Render Texture are drawn in Play',()=>{
 const calls=[];
 const ctx={canvas:{width:1366,height:768},save(){},restore(){},setTransform(){},fillRect(...a){calls.push(['fill',...a])},drawImage(...a){calls.push(['draw',a.length])},set fillStyle(v){},set imageSmoothingEnabled(v){}};
 const lowCtx={clearRect(){},drawImage(...a){calls.push(['low',a.length])},set imageSmoothingEnabled(v){}};
 const documentRef={createElement:()=>({width:0,height:0,getContext:()=>lowCtx})};
 const c=cam({},{pixelPerfectCamera2d:{...defaultPixelPerfectCamera2d(),cropFrame:'windowbox',gridSnapping:'upscaleRenderTexture'}});
 setCameraOutput2d(c,cameraLayout2d(c,{width:1366,height:768}));
 assert.equal(applyCameraOutput2d(ctx,1366,768,{documentRef}),true);
 assert.ok(calls.some(x=>x[0]==='low')&&calls.some(x=>x[0]==='draw'),'downsample then integer upscale');
 assert.equal(calls.filter(x=>x[0]==='fill').length,4,'four crop bars');
 clearCameraOutput2d();assert.equal(applyCameraOutput2d(ctx,1366,768,{documentRef}),false);
});

test('Pixel Perfect Camera is a real component in Rendering › Cameras',()=>{
 const d=componentChoices('2d').find(x=>x.id==='pixelPerfectCamera2d');
 assert.ok(d&&!componentChoices('3d').some(x=>x.id==='pixelPerfectCamera2d'));
 assert.equal(unityComponentCategory(d),'Rendering');
 assert.deepEqual(d.fieldOptions.gridSnapping.map(x=>x[0]),['none','pixelSnapping','upscaleRenderTexture']);
});
