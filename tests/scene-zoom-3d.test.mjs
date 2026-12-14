import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {zoomAnchor3d,zoomAboutAnchor3d,createZoomSmoother3d} from '../js/core/scene-zoom-3d.js';
import {cameraRay3d,project3d} from '../js/core/viewport-3d-picking.js';
import {sceneCamera3d} from '../js/core/viewport-3d-shared.js';

const W=1280,H=720;
const rig=()=>({target:[4,2,-7],radius:40,yaw:-.68,pitch:.62});
const cam=v=>({...sceneCamera3d(v.target,v.yaw,v.pitch,v.radius),fieldOfView:60});
const pixel=(v,world)=>project3d(world,cam(v),W,H);

test('zoom keeps the point under the pointer on the same pixel',()=>{
 for(const [px,py,factor] of [[300,200,.5],[1000,600,.7],[640,360,2],[50,700,.2]]){
  const v=rig(),ray=cameraRay3d(px,py,cam(v),W,H),anchor=zoomAnchor3d(ray,v);
  const before=pixel(v,[...anchor]);
  assert.ok(Math.abs(before.x-px)<1e-6&&Math.abs(before.y-py)<1e-6,'anchor projects onto the pointer');
  zoomAboutAnchor3d(v,anchor,factor,.05,750);
  const after=pixel(v,[...anchor]);
  assert.ok(Math.abs(after.x-px)<1e-4&&Math.abs(after.y-py)<1e-4,`pixel drift ${after.x-px},${after.y-py}`);
 }
});

test('zoom clamps to the radius limits and the anchor still holds',()=>{
 const v=rig(),ray=cameraRay3d(900,150,cam(v),W,H),anchor=zoomAnchor3d(ray,v);
 const f=zoomAboutAnchor3d(v,anchor,1e-9,5,750);
 assert.equal(v.radius,5);assert.ok(f>0&&f<1);
 const after=pixel(v,[...anchor]);assert.ok(Math.abs(after.x-900)<1e-3&&Math.abs(after.y-150)<1e-3);
 assert.equal(zoomAboutAnchor3d(v,anchor,1e-9,5,750),1,'already at the limit: nothing moves');
 const w=rig();zoomAboutAnchor3d(w,anchor,1e9,.05,750);assert.equal(w.radius,750);
});

test('a ray that misses the plane falls back to a point at orbit distance',()=>{
 const v=rig(),ray={origin:[0,10,0],direction:[0,1,0]};
 const a=zoomAnchor3d(ray,v);assert.deepEqual(a.map(n=>Math.round(n*1000)/1000),[0,50,0]);
 const b=zoomAnchor3d({origin:[0,10,0],direction:[1,0,0]},v);assert.deepEqual(b.map(n=>Math.round(n*1000)/1000),[40,10,0]);
});

test('smoother reaches the requested zoom whatever the frame rate, without overshoot',()=>{
 const total=(fps)=>{const s=createZoomSmoother3d();s.push(-.3,[0,0,0]);s.push(-.2,[0,0,0]);let log=0,frames=0;
  while(s.advance(1/fps,f=>{const l=Math.log(f);assert.ok(l<=0,'never reverses');log+=l})){if(++frames>2000)assert.fail('does not converge')}return {log,frames}};
 for(const fps of [30,60,144]){const r=total(fps);assert.ok(Math.abs(r.log+.5)<1e-9,`fps ${fps}: ${r.log}`)}
 assert.ok(total(144).frames>total(30).frames,'more frames at a higher rate, same distance');
 const s=createZoomSmoother3d();assert.equal(s.advance(.016,()=>assert.fail('idle')),false);
 s.push(.4,[1,1,1]);s.cancel();assert.equal(s.active,false);
});

test('the Scene View wheel zooms toward the pointer, the Game view path is unchanged',()=>{
 const src=readFileSync(new URL('../js/core/viewport-3d-game-flow.js',import.meta.url),'utf8');
 const wheel=src.slice(src.indexOf("canvas.addEventListener('wheel'"),src.indexOf('// Third-person yaw'));
 assert.match(wheel,/!gameView&&!globalThis\.__WARLIKE_BUILD__&&editorViewActive\(\)/);
 assert.match(wheel,/zoomSmoother\.push\(/);
 assert.match(wheel,/gameView\?1\.2:!globalThis\.__WARLIKE_BUILD__&&editorViewActive\(\)\?EDITOR_MIN_RADIUS_3D:3,gameView\?16:EDITOR_MAX_RADIUS_3D/,'game view keeps its 1.2–16 range and the other branches their limits');
 assert.match(wheel,/STRATEGY_MODES_3D\.includes/,'RTS camera guard stays');
});
