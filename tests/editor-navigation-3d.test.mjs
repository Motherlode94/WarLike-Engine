import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {applyNavigationMove3d,orbitAngles3d,lookTarget3d,dollyRadius3d,panTarget3d} from '../js/core/editor-navigation-3d.js';

const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const rng=seed=>()=>(seed=(seed*16807)%2147483647)/2147483647;
const limits={min:.05,max:750};
const makeDrag=(r,nav)=>({nav,cx:Math.round(300+r()*500),cy:Math.round(200+r()*300),x:0,y:0,yaw:(r()-.5)*7,pitch:(r()-.5)*2.6,radius:.1+r()*600,eye:[(r()-.5)*90,r()*40,(r()-.5)*90],target:[1,2,3],moved:false});
// The historical formulas, verbatim; the pitch limit is a quarter turn since MAN.06.
const legacy=(drag,dx,dy)=>{const out={yaw:drag.yaw,pitch:drag.pitch,radius:drag.radius,target:null};
 if(drag.nav==='look'||drag.nav==='orbit'){out.yaw=drag.yaw-dx*.009;out.pitch=clamp(drag.pitch+dy*.009,-Math.PI/2,Math.PI/2);
  if(drag.nav==='look'){const radius=drag.radius;out.target=[drag.eye[0]-radius*Math.cos(out.pitch)*Math.sin(out.yaw),drag.eye[1]-radius*Math.sin(out.pitch),drag.eye[2]-radius*Math.cos(out.pitch)*Math.cos(out.yaw)]}}
 else if(drag.nav==='dolly')out.radius=clamp(drag.radius*Math.exp(dy*.01),.05,750);
 return out};

test('orbit, look and dolly reproduce the historical formulas exactly',()=>{
 const r=rng(9);
 for(const nav of ['orbit','look','dolly'])for(let i=0;i<300;i++){
  const drag=makeDrag(r,nav),dx=Math.round((r()-.5)*900),dy=Math.round((r()-.5)*900),view={yaw:drag.yaw,pitch:drag.pitch,radius:drag.radius,target:[1,2,3]};
  const expected=legacy(drag,dx,dy);
  assert.equal(applyNavigationMove3d(drag,drag.cx+dx,drag.cy+dy,view,limits),true);
  assert.equal(view.yaw,expected.yaw);assert.equal(view.pitch,expected.pitch);assert.equal(view.radius,expected.radius);
  if(expected.target)assert.deepEqual(view.target,expected.target);else assert.deepEqual(view.target,[1,2,3]);
 }
});

test('other gestures are left to the general handler and nothing moves',()=>{
 for(const nav of ['marquee','move']){
  const drag=makeDrag(rng(1),nav),view={yaw:1,pitch:.5,radius:20,target:[0,0,0]};
  assert.equal(applyNavigationMove3d(drag,drag.cx+50,drag.cy+50,view,limits),false);
  assert.deepEqual(view,{yaw:1,pitch:.5,radius:20,target:[0,0,0]});assert.equal(drag.moved,false);
 }
});

test('the moved flag turns on past four pixels, as before',()=>{
 const drag=makeDrag(rng(2),'orbit'),view={yaw:0,pitch:0,radius:10,target:[0,0,0]};
 applyNavigationMove3d(drag,drag.cx+3,drag.cy+2,view,limits);assert.equal(drag.moved,false);
 applyNavigationMove3d(drag,drag.cx+4,drag.cy+3,view,limits);assert.equal(drag.moved,true);
});

test('pitch stays inside ±90° and the dolly honours the radius limits',()=>{
 const start={yaw:0,pitch:0};
 assert.equal(orbitAngles3d(start,0,1e6).pitch,Math.PI/2);assert.equal(orbitAngles3d(start,0,-1e6).pitch,-Math.PI/2);
 assert.equal(dollyRadius3d(10,1e4,.05,750),750);assert.equal(dollyRadius3d(10,-1e4,.05,750),.05);
 const out=[0,0,0];assert.equal(lookTarget3d([1,2,3],5,0,0,out),out,'writes into the buffer it is given');
});

test('pointermove no longer reads layout or builds the camera for orbit, look and dolly',()=>{
 const src=readFileSync(new URL('../js/core/viewport-3d-editor-camera.js',import.meta.url),'utf8');
 const move=src.slice(src.indexOf("canvas.addEventListener('pointermove'"),src.indexOf('function cancelEditorDrag'));
 const fast=move.indexOf('applyNavigationMove3d('),general=move.indexOf('vp.rectPoint(e)');
 assert.ok(fast>0&&general>fast,'the fast path returns before rectPoint / camera');
 assert.ok(move.indexOf('vp.camera()')>fast);
 assert.match(src,/cx:e\.clientX,cy:e\.clientY/);
});

test('pan reproduces the historical vector maths exactly',()=>{
 const V={add:(a,b)=>a.map((x,i)=>x+b[i]),mul:(a,n)=>a.map(v=>v*n)};
 const r=rng(21);
 for(let i=0;i<300;i++){
  const drag=makeDrag(r,'pan'),norm=v=>{const d=Math.hypot(...v);return v.map(x=>x/d)};
  drag.target=[(r()-.5)*500,r()*30,(r()-.5)*500];drag.right=norm([r()-.5,0,r()-.5]);drag.up=norm([r()-.5,r()+.1,r()-.5]);drag.h=Math.round(100+r()*1200);
  const dx=Math.round((r()-.5)*900),dy=Math.round((r()-.5)*900),view={yaw:0,pitch:0,radius:.5+r()*500,target:[0,0,0]};
  const amount=view.radius/Math.max(180,drag.h)*1.9,expected=V.add(drag.target,V.add(V.mul(drag.right,-dx*amount),V.mul(drag.up,dy*amount)));
  assert.equal(applyNavigationMove3d(drag,drag.cx+dx,drag.cy+dy,view,limits),true);
  assert.deepEqual(view.target,expected);
 }
 const out=[0,0,0];assert.equal(panTarget3d([0,0,0],[1,0,0],[0,1,0],10,0,2,out),out);assert.deepEqual(out,[-20,0,0]);
});

test('pan without captured camera vectors falls back to the general path',()=>{
 const drag={...makeDrag(rng(4),'pan')},view={yaw:0,pitch:0,radius:10,target:[0,0,0]};
 assert.equal(applyNavigationMove3d(drag,drag.cx+9,drag.cy,view,limits),false);
});
