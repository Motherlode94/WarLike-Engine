// A game that keeps the default camera (no Scene Camera driving the view) still gets the Timeline's
// camera work: a shot written with its own blend time glides from the view the player was looking at,
// and the shake track wobbles the camera that draws the image, whichever it is.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {CameraTransition3d} from '../js/core/camera-transition-3d.js';
import {sceneCameraView,defaultSceneCamera} from '../js/core/scene-camera-3d.js';
import {shakeCameraPose3d} from '../js/core/director-tracks.js';
import {viewport3dSource} from './viewport-3d-source.mjs';

const shot=(extra={},settings={})=>({id:7,name:'Plan A',type:'object',x:0,y:640,elevation3d:4,rotation:180,rotationX3d:20,w:24,h:24,sceneCamera3d:{...defaultSceneCamera(),mode:'fixed',enabled:false,...settings},...extra});
// The view the default camera was drawing: no lens of its own, like the engine's follow camera.
const drawn={eye:[-4,14,22],forward:[0,-.5547,-.8321],right:[1,0,0],up:[0,.8321,-.5547]};
const gap=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);

test('a shot with its own blend time glides from the view drawn until now',()=>{
 const camera=shot({_timelineShot:true,_timelineBlend:1}),target=sceneCameraView(camera,[camera]),transition=new CameraTransition3d();
 const first=transition.update(camera,target,.1,{previous:drawn});
 assert.ok(gap(first.eye,drawn.eye)<gap(first.eye,target.eye),'the first image is still close to the view that was drawn: '+first.eye);
 assert.ok(gap(first.eye,drawn.eye)>0,'and already on its way');
 let before=gap(first.eye,target.eye);for(let i=0;i<11;i++){const pose=transition.update(camera,target,.1,{previous:drawn}),left=gap(pose.eye,target.eye);assert.ok(left<=before+1e-9,'it never goes back');before=left}
 assert.deepEqual(transition.last.eye,target.eye,'after its blend time the view is the shot’s');assert.equal(transition.last.fieldOfView,60);
 assert.equal(transition.from,null,'the blend is over');
});
test('what does not ask for it still cuts: no blend time, a zero, the camera’s own setting, nothing drawn yet',()=>{
 const cases=[[shot({_timelineShot:true}),drawn,'a shot without « ~ »'],[shot({_timelineShot:true,_timelineBlend:0}),drawn,'« ~0 »'],
  [shot({_timelineShot:true},{transitionDuration:1}),drawn,'the camera’s own transition, from the default camera'],[shot({},{enabled:true,transitionDuration:1}),drawn,'a Scene Camera that takes over without the Timeline'],
  [shot({_timelineShot:true,_timelineBlend:1}),null,'the first image of the game'],[shot({_timelineShot:true,_timelineBlend:1}),{eye:[0,0,0]},'a view without direction']];
 for(const [camera,previous,what] of cases){const target=sceneCameraView(camera,[camera]),transition=new CameraTransition3d();assert.equal(transition.update(camera,target,.1,{previous}),target,what)}
 // update() without the fourth argument is the call every existing use makes.
 const camera=shot({_timelineShot:true,_timelineBlend:1}),target=sceneCameraView(camera,[camera]);assert.equal(new CameraTransition3d().update(camera,target,.1),target);
});
test('between two Scene Cameras nothing changes: the blend starts from the camera that was live, not from « previous »',()=>{
 const a=shot({id:8,x:640,_timelineShot:true}),b=shot({_timelineShot:true,_timelineBlend:1}),viewA=sceneCameraView(a,[a]),viewB=sceneCameraView(b,[b]),transition=new CameraTransition3d();
 transition.update(a,viewA,.1);const pose=transition.update(b,viewB,.1,{previous:drawn});
 assert.ok(gap(pose.eye,viewA.eye)<1,'it leaves from A: '+pose.eye);assert.ok(gap(pose.eye,drawn.eye)>5);
});
test('the shake moves the eye only, within its amplitude, and is the same for one instant',()=>{
 const pose={...drawn,fieldOfView:50},a=shakeCameraPose3d(pose,.3,12.34),b=shakeCameraPose3d(pose,.3,12.34);
 assert.deepEqual(a,b,'two readings of the camera in one image agree');assert.ok(gap(a.eye,pose.eye)>0&&gap(a.eye,pose.eye)<=.3*Math.SQRT2+1e-9);
 assert.deepEqual([a.forward,a.right,a.up,a.fieldOfView],[pose.forward,pose.right,pose.up,50]);
 assert.equal(shakeCameraPose3d(pose,0,1),pose);assert.equal(shakeCameraPose3d(null,.3,1),null);
});
test('the 3D view hands the drawn view to the blend and shakes the default camera too',()=>{
 const view=viewport3dSource();
 assert.match(view,/cameraTransition\.update\(selectedCamera,desired,dt,\{previous:(?:vp\.)?drawnPose\}\)/);
 assert.match(view,/view3d\.lastCamera=cam;(?:vp\.)?drawnPose=state\.playing\?\(scenePlayView\(\)\?vp\.drawnPose:cam\):null;/,'only a view drawn by the game counts');
 assert.match(view,/\}else\{cameraTransition\.reset\(\);transitionPose=null;frameShake=null;(?:vp\.)?drawnPose=null\}/,'nothing is carried into the editor or the next game');
 assert.match(view,/const camera=(?:vp\.camera=)?\(\)=>\{const pose=gameCamera\(\);return frameShake&&pose\?\.eye&&pose!==transitionPose\?shakeCameraPose3d\(pose,frameShake\.amplitude,frameShake\.seconds\):pose\};/,'the default camera is shaken once, a Scene Camera is not shaken twice');
 assert.match(view,/frameShake=cinematic\.shake>0&&gameIsRunning\(\)&&!\(typeof matchMedia==='function'&&matchMedia\('\(prefers-reduced-motion:reduce\)'\)\.matches\)\?/,'no shake while paused or when the player asks for reduced motion');
});
