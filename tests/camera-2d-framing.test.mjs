// Camera 2D follow framing (Cinemachine-like, every genre): dead zone, look-ahead and world bounds.
// All off by default: older scenes and cameras keep the plain follow, frame for frame.
import test from 'node:test';
import assert from 'node:assert/strict';
import {defaultSceneCamera2d,cameraView2d} from '../js/core/scene-camera-2d.js';
import {WarScriptRuntime} from '../js/core/war-script-runtime.js';
import {compileWarScript} from '../script-editor/warscript.js';
const viewport={width:800,height:600};
const camera=extra=>({id:2,type:'object',x:0,y:0,w:32,h:24,camera2d:{...defaultSceneCamera2d(),sizeMode:'legacyZoom',zoom:1,followSharpness:60,...extra}});
const hero=(x,y=100)=>({id:1,type:'player',x,y,w:20,h:20});
// World point at the centre of the view.
const focus=view=>({x:(400-view.x)/view.zoom,y:(300-view.y)/view.zoom});
const run=(cam,positions,dt=1/60)=>{let view=null;const out=[];for(const p of positions){view=cameraView2d(cam,[cam,hero(p)],viewport,dt,{snap:!view,previous:view});out.push(view)}return out};

test('defaults are neutral: same views as a camera saved before the framing settings',()=>{
 const old=camera();for(const key of ['deadZoneWidth','deadZoneHeight','lookAheadX','lookAheadY','lookAheadSharpness','boundsEnabled','boundsMinX','boundsMinY','boundsMaxX','boundsMaxY'])delete old.camera2d[key];
 const path=[100,104,110,130,160,160,160];
 assert.deepEqual(run(camera(),path),run(old,path));
 for(const v of run(camera(),path))assert.deepEqual(Object.keys(v),['x','y','zoom'],'views keep their shape');
});

test('dead zone: small moves inside the zone do not move the camera; leaving it drags the camera',()=>{
 const views=run(camera({deadZoneWidth:100}),[100,130,150,170,250]);
 const fx=views.map(v=>Math.round(focus(v).x));
 assert.equal(fx[0],110);assert.equal(fx[1],110,'inside the zone');assert.equal(fx[2],110,'still inside (±50)');
 assert.ok(fx[3]>110&&fx[3]<=130,'pushed by the edge: '+fx[3]);assert.ok(fx[4]>fx[3]);
});

test('look-ahead: the view leads in the direction of movement, then settles back when it stops',()=>{
 const cam=camera({lookAheadX:120,lookAheadSharpness:60});
 const moving=run(cam,Array.from({length:40},(_,i)=>100+i*10));
 const last=moving.at(-1),target=100+39*10+10;
 assert.ok(focus(last).x>target+100,'ahead of a hero moving right: '+focus(last).x);
 const left=run(cam,Array.from({length:40},(_,i)=>600-i*10));
 assert.ok(focus(left.at(-1)).x<600-39*10+10-100,'ahead of a hero moving left');
});

test('bounds keep the visible rectangle inside the world, and centre a smaller world',()=>{
 const cam=camera({boundsEnabled:true,boundsMinX:0,boundsMinY:0,boundsMaxX:2000,boundsMaxY:1000});
 const [atStart]=run(cam,[10]);
 assert.equal(focus(atStart).x,400,'left edge: half the view width');assert.equal(focus(atStart).y,300);
 const [atEnd]=run(cam,[1990]);assert.equal(focus(atEnd).x,1600);
 const small=camera({boundsEnabled:true,boundsMinX:0,boundsMinY:0,boundsMaxX:300,boundsMaxY:200});
 const [centred]=run(small,[250]);assert.deepEqual(focus(centred),{x:150,y:100});
 // Damping never shows outside either.
 const damped=camera({boundsEnabled:true,boundsMinX:0,boundsMinY:0,boundsMaxX:2000,boundsMaxY:1000,followSharpness:1});
 for(const v of run(damped,[1000,10,10,10]))assert.ok(focus(v).x>=400-1e-9);
 // Invalid bounds (max ≤ min) are ignored rather than freezing the camera.
 const [ignored]=run(camera({boundsEnabled:true,boundsMinX:500,boundsMaxX:100}),[10]);assert.equal(focus(ignored).x,20);
});

test('only the follow mode is framed',()=>{
 const fixed=camera({mode:'fixed',boundsEnabled:true,boundsMinX:0,boundsMinY:0,boundsMaxX:10,boundsMaxY:10,deadZoneWidth:500});
 const [v]=run(fixed,[100]);assert.deepEqual(focus(v),{x:16,y:12});
});

test('WarScript reads and sets the framing of a Camera 2D',()=>{
 const source='Start(){camera.deadZoneWidth=80;camera.lookAheadX=-40;camera.boundsEnabled=true;camera.boundsMaxX=4000;Set("dz",camera.deadZoneWidth);Set("on",camera.boundsEnabled);}';
 assert.equal(compileWarScript(source).ok,true,JSON.stringify(compileWarScript(source).errors||compileWarScript(source).error));
 const entity={id:1,name:'Cam',type:'object',x:0,y:0,w:32,h:24,camera2d:defaultSceneCamera2d(),warScripts:[{scriptId:'c',name:'Cam.wls',source}]};
 const ctx={mode:'2d',entities:[entity],project:{scripts:[]},globals:{},keys:new Set(),pressed:new Set(),released:new Set()};
 const runtime=new WarScriptRuntime();runtime.update(1/60,ctx);
 assert.equal(entity.camera2d.deadZoneWidth,80);assert.equal(entity.camera2d.lookAheadX,-40);assert.equal(entity.camera2d.boundsEnabled,true);assert.equal(entity.camera2d.boundsMaxX,4000);
 assert.equal(ctx.globals.dz,80);assert.equal(ctx.globals.on,true);
});
