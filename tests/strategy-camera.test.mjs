import test from 'node:test';
import assert from 'node:assert/strict';
import {strategyZoomOffset3d,strategyInput,ISO_PITCHES,defaultStrategyCamera3d,strategySettings3d,strategyState3d,updateStrategyCamera3d,strategyView3d,strategyState2d,updateStrategyCamera2d,strategySettings2d} from '../js/core/strategy-camera.js';
import {sceneCameraView,defaultSceneCamera} from '../js/core/scene-camera-3d.js';
import {cameraView2d,defaultSceneCamera2d} from '../js/core/scene-camera-2d.js';

const cam3d=(mode,strategy={})=>({id:1,x:0,y:0,elevation3d:0,sceneCamera3d:{...defaultSceneCamera(),mode,strategy:{...defaultStrategyCamera3d(mode),...strategy}}});
const close=(a,b,e=1e-6)=>assert.ok(Math.abs(a-b)<e,a+' ≠ '+b);
const pointer=()=>({x:0,y:0,w:1,h:1,inside:false,wheel:0});

test('ISO.01 — angles: dimetric 30°, true isometric 35.26°, custom clamped; old cameras keep their modes', () => {
 assert.equal(strategySettings3d({angle:'dimetric'}).pitch,30);
 assert.equal(strategySettings3d({angle:'isometric'}).pitch,ISO_PITCHES.isometric);
 assert.equal(strategySettings3d({angle:'custom',pitch:120}).pitch,89);
 assert.equal(strategySettings3d({angle:'bogus'}).angle,'dimetric');
 assert.equal(strategySettings3d({zoom:9999,zoomMax:40}).zoom,40);
 // A camera saved before this lot (no strategy field) is untouched by the rig.
 const old={id:2,x:64,y:0,elevation3d:2,sceneCamera3d:{...defaultSceneCamera(),mode:'fixed'}};
 const before=JSON.stringify(old);sceneCameraView(old,[old]);assert.equal(JSON.stringify(old),before);
 assert.equal(updateStrategyCamera3d(old,{keys:new Set(['d']),dt:.1}),false);
});

test('ISO.01 — the isometric view is orthographic, looks down at the pitch from a 45° heading', () => {
 const c=cam3d('isometric',{zoom:12});
 const v=sceneCameraView(c,[c]);
 assert.equal(v.projection,'orthographic');assert.equal(v.orthographicSize,12);
 close(Math.asin(-v.forward[1])*180/Math.PI,30,1e-4);
 close(Math.atan2(v.forward[0],v.forward[2])*180/Math.PI,45,1e-4);
 assert.ok(v.farClip>Math.hypot(...v.eye));
 // The runtime state never reaches the saved JSON.
 assert.ok(c._strategy3d);assert.equal(JSON.stringify(c).includes('_strategy3d'),false);
 assert.equal(JSON.parse(JSON.stringify(c)).sceneCamera3d.mode,'isometric');
});

test('ISO.01 — with its controls off, the isometric camera follows its target', () => {
 const c=cam3d('isometric',{controls:false});c.sceneCamera3d.targetId=5;
 const hero={id:5,x:640,y:320,w:64,h:64,elevation3d:1};
 const v=sceneCameraView(c,[c,hero]);
 const target=v.eye.map((e,i)=>e+v.forward[i]*Math.max(60,10*6));
 close(target[0],10.5,1e-6);close(target[2],5.5,1e-6);
});

test('ISO.08 — pan relative to the heading, wheel zoom, Q/E rotation step, R/F tilt, bounds', () => {
 const c=cam3d('strategy');const st=strategyState3d(c);const p=pointer();
 const yaw0=st.yaw;
 updateStrategyCamera3d(c,{keys:new Set(['d']),dt:.1,pointer:p});
 {const r=sceneCameraView(c,[c]).right;assert.ok(st.pivot[0]*r[0]+st.pivot[2]*r[2]>0,'D pans to screen right')}
 st.pivot=[0,0,0];updateStrategyCamera3d(c,{keys:new Set(['w']),dt:.1,pointer:p});
 // Up the screen = the heading on the ground (45°): x and z grow equally.
 assert.ok(st.pivot[0]>0&&st.pivot[2]>0);close(st.pivot[0],st.pivot[2]);
 p.wheel=-400;const z0=st.zoom;updateStrategyCamera3d(c,{keys:new Set(),dt:.016,pointer:p});
 assert.ok(st.zoom<z0);assert.equal(p.wheel,0);
 updateStrategyCamera3d(c,{keys:new Set(['e']),dt:.016,pointer:p});
 assert.equal(st.targetYaw,yaw0+90);
 // Holding E does not repeat the step.
 updateStrategyCamera3d(c,{keys:new Set(['e']),dt:.016,pointer:p});assert.equal(st.targetYaw,yaw0+90);
 for(let i=0;i<120;i++)updateStrategyCamera3d(c,{keys:new Set(),dt:.05,pointer:p});
 assert.equal(st.yaw,yaw0+90);
 const pitch=st.pitch;updateStrategyCamera3d(c,{keys:new Set(['r']),dt:.1,pointer:p});assert.ok(st.pitch>pitch);
 updateStrategyCamera3d(c,{keys:new Set(['d']),dt:.1,pointer:p,bounds:{minX:-1,maxX:1,minZ:-1,maxZ:1}});
 assert.ok(Math.abs(st.pivot[0])<=1&&Math.abs(st.pivot[2])<=1);
 const v=strategyView3d(c);assert.equal(v.orthographic,false);close(Math.hypot(...v.eye.map((e,i)=>e-v.target[i])),st.zoom);
});

test('ISO.08 — edge scrolling only while the pointer is inside the canvas and enabled', () => {
 const c=cam3d('strategy');const st=strategyState3d(c);
 updateStrategyCamera3d(c,{keys:new Set(),dt:.1,pointer:{x:2,y:50,w:100,h:100,inside:true,wheel:0}});
 // Left edge: the pivot moves against the view's right vector (screen left).
 const right=sceneCameraView(c,[c]).right;assert.ok(st.pivot[0]*right[0]+st.pivot[2]*right[2]<0);
 const d=cam3d('strategy',{edgeScroll:false});const sd=strategyState3d(d);
 updateStrategyCamera3d(d,{keys:new Set(),dt:.1,pointer:{x:2,y:50,w:100,h:100,inside:true,wheel:0}});
 assert.deepEqual(sd.pivot,[0,0,0]);
});

test('ISO.08 — an Inspector edit (or Stop restoring the Transform) rebuilds the rig state', () => {
 const c=cam3d('isometric',{zoom:10});const st=strategyState3d(c);st.zoom=30;
 assert.equal(strategyState3d(c).zoom,30);
 c.sceneCamera3d.strategy={...c.sceneCamera3d.strategy,zoom:14};
 assert.equal(strategyState3d(c).zoom,14);
 c.x=128;assert.deepEqual(strategyState3d(c).pivot,[2,0,0]);
});

test('ISO.08 2D — Camera 2D « Stratégie » pans, zooms and stays over the map', () => {
 const cam={id:3,x:100,y:100,w:32,h:24,camera2d:{...defaultSceneCamera2d(),mode:'strategy'}};
 assert.equal(strategySettings2d(cam.camera2d).controls,true);
 const viewport={width:800,height:600,pixelRatio:1};
 const v0=cameraView2d(cam,[cam],viewport,0,{snap:true});
 const p=pointer();
 updateStrategyCamera2d(cam,{keys:new Set(['arrowright']),dt:.1,pointer:p,zoom:v0.zoom});
 const v1=cameraView2d(cam,[cam],viewport,0,{snap:true});
 assert.ok(v1.x<v0.x,'the world moves left when the camera pans right');
 p.wheel=-500;updateStrategyCamera2d(cam,{keys:new Set(),dt:.016,pointer:p,zoom:v0.zoom});
 const v2=cameraView2d(cam,[cam],viewport,0,{snap:true});assert.ok(v2.zoom>v1.zoom);
 updateStrategyCamera2d(cam,{keys:new Set(['arrowleft']),dt:.1,pointer:p,zoom:1,bounds:{minX:0,maxX:50,minY:0,maxY:50}});
 const st=strategyState2d(cam);assert.ok(st.x<=50&&st.y<=50);
 assert.equal(JSON.stringify(cam).includes('_strategy2d'),false);
 // Older Camera 2D modes ignore the strategy fields.
 const follow={...cam,id:4,camera2d:{...cam.camera2d,mode:'fixed'}};
 assert.equal(updateStrategyCamera2d(follow,{keys:new Set(['d']),dt:.1,pointer:p}),false);
});

test('review #469 — target 0 (« Auto · joueur ») follows the player', () => {
 const c=cam3d('isometric',{controls:false});
 const hero={id:7,x:1280,y:640,w:64,h:64,elevation3d:0,type:'player'};
 const v=sceneCameraView(c,[c,hero]);
 const target=v.eye.map((e,i)=>e+v.forward[i]*60);
 close(target[0],20.5,1e-6);close(target[2],10.5,1e-6);
});

test('review #469 — wheel input from Edit mode never zooms the next Play view', () => {
 strategyInput.wheel=0;strategyInput.lastUpdate=-Infinity;
 // Scrolling while no strategy camera is driven: discarded at the first update.
 strategyInput.wheel=-600;
 const c=cam3d('strategy');const z=strategyState3d(c).zoom;
 updateStrategyCamera3d(c,{keys:new Set(),dt:.016});
 assert.equal(strategyState3d(c).zoom,z);assert.equal(strategyInput.wheel,0);
 // While it is driven, the wheel zooms.
 strategyInput.wheel=-600;updateStrategyCamera3d(c,{keys:new Set(),dt:.016});
 assert.ok(strategyState3d(c).zoom<z);
 strategyInput.lastUpdate=-Infinity;strategyInput.wheel=0;
});

test('CAM.03 — perspective and isometric zoom preserve cursor anchor on pivot plane',()=>{
 for(const mode of ['strategy','isometric']){
  const c=cam3d(mode,{controls:true,edgeScroll:false,yaw:37,pitch:60,angle:'custom',zoom:30,zoomMin:5,zoomMax:80});
  const st=strategyState3d(c),p={x:690,y:400,w:1000,h:700,inside:true,wheel:-300};
  const world=()=>{const offset=strategyZoomOffset3d(st,mode,c.sceneCamera3d,p,st.zoom);return [st.pivot[0]+offset[0],st.pivot[2]+offset[1]]};
  const before=world();
  updateStrategyCamera3d(c,{dt:.016,pointer:p});
  const after=world();close(after[0],before[0]);close(after[1],before[1]);assert.ok(st.zoom<30);
  p.wheel=10000;updateStrategyCamera3d(c,{dt:.016,pointer:p});assert.equal(st.zoom,80);
  const max=world();close(max[0],before[0]);close(max[1],before[1]);
  const pivot=st.pivot.slice();p.wheel=1000;updateStrategyCamera3d(c,{dt:.016,pointer:p});assert.deepEqual(st.pivot,pivot);
 }
});
test('CAM.03 — missing pointer and near-horizon rays retain centred zoom',()=>{
 const c=cam3d('strategy',{edgeScroll:false,pitch:20,zoom:30});
 const st=strategyState3d(c),p={x:500,y:0,w:1000,h:700,inside:true,wheel:-300};
 assert.equal(strategyZoomOffset3d(st,'strategy',c.sceneCamera3d,p,30),null);
 updateStrategyCamera3d(c,{dt:.016,pointer:p});assert.deepEqual(st.pivot,[0,0,0]);assert.ok(st.zoom<30);
 p.inside=false;p.wheel=-100;updateStrategyCamera3d(c,{dt:.016,pointer:p});assert.deepEqual(st.pivot,[0,0,0]);
});
