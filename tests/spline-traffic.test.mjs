// Spline Animate · Yield: traffic that follows a loop, keeps its distance and
// brakes for the player (recreated from the classic WARLIKE ONE traffic).
import test from 'node:test';
import assert from 'node:assert/strict';
import {defaultSplineAnimate,cinematicComponentLabels,inspectSplineAnimate,updateCinematics,resetCinematics,splineState,entityPivot3d} from '../js/core/cinematics.js';
import {createWarlikeOneScene} from '../js/core/warlike-one-scene.js';

const square='0,0 ; 40,0 ; 40,40 ; 0,40';
const car=(id,x,z,extra={})=>({id,x:x*64-32,y:z*64-32,w:64,h:64,depth3d:64,elevation3d:0,rotation:0,splineAnimate:{...defaultSplineAnimate(),points:square,speed:8,loopMode:'loop',smooth:false,startAtNearest:true,...extra}});
const run=(entities,seconds,{player=null,emit=()=>{}}={})=>{for(let t=0;t<seconds;t+=.05)updateCinematics(.05,{playing:true,entities,player,signals:[]},{emit})};

test('new options have labels and existing splines keep their behaviour',()=>{
 assert.deepEqual(Object.keys(defaultSplineAnimate()).sort(),Object.keys(cinematicComponentLabels.splineAnimate).sort());
 assert.deepEqual([defaultSplineAnimate().yieldDistance,defaultSplineAnimate().startAtNearest],[0,false]);
 assert.deepEqual(inspectSplineAnimate({points:square,speed:5,loopMode:'loop'}),[],'a config saved before these options is valid');
 assert.ok(inspectSplineAnimate({points:square,speed:5,loopMode:'loop',yieldDistance:-2}).length);
 resetCinematics();const legacy={id:1,x:900,y:900,w:64,h:64,depth3d:64,splineAnimate:{enabled:true,points:square,speed:8,loopMode:'loop',alignToPath:true,bank:0,playOnAwake:true,startSignal:'',completeSignal:'',smooth:false}};
 run([legacy],1);assert.ok(Math.abs(splineState(legacy).distance-8)<1e-6,'starts at the first point, constant speed');
});

test('Start At Nearest: each car starts from its own place on the loop',()=>{
 resetCinematics();const a=car(1,20,0),b=car(2,40,25),c=car(3,10,41);
 run([a,b,c],.05);
 assert.ok(Math.abs(splineState(a).distance-20.4)<.01);assert.ok(Math.abs(splineState(b).distance-65.4)<.01);assert.ok(Math.abs(splineState(c).distance-110.4)<.01,'projected onto the nearest segment');
});

test('Yield: brakes for the player ahead, honks once, drives on when the road is clear',()=>{
 resetCinematics();const c=car(1,5,0,{yieldDistance:5,yieldSignal:'horn'}),player={id:9,x:13*64-32,y:-32,w:64,h:64,depth3d:64,elevation3d:0};
 const horns=[];run([c],.05);run([c],3,{player,emit:s=>horns.push(s)});
 const stopped=entityPivot3d(c)[0];assert.ok(stopped<13&&stopped>7,'stops before the player: '+stopped);
 assert.equal(splineState(c).yielding,'player');assert.deepEqual(horns,['horn'],'one honk, then a cooldown');
 run([c],.5,{player});assert.ok(Math.abs(entityPivot3d(c)[0]-stopped)<.05,'stays stopped');
 player.y=30*64;run([c],4,{player});assert.ok(entityPivot3d(c)[0]>stopped+10||entityPivot3d(c)[1]!==0||entityPivot3d(c)[2]>1,'drives on once the player has left');
 assert.equal(splineState(c).yielding,null);
 // A player behind or far to the side does not stop the car.
 resetCinematics();const free=car(2,20,0,{yieldDistance:5}),behind={id:9,x:17*64-32,y:-32,w:64,h:64,depth3d:64,elevation3d:0};
 run([free],.05);run([free],1,{player:behind});assert.ok(entityPivot3d(free)[0]>26,'not blocked from behind');
});

test('Yield: cars on the same loop keep their distance and never overtake',()=>{
 resetCinematics();const fast=car(1,2,0,{speed:12,yieldDistance:5}),slow=car(2,12,0,{speed:4,yieldDistance:5});
 const cars=[fast,slow],gap=()=>{const t=splineState(fast).path.total;return ((splineState(slow).distance-splineState(fast).distance)%t+t)%t};
 run(cars,.05);let min=Infinity;for(let i=0;i<400;i++){run(cars,.05);min=Math.min(min,gap())}
 assert.ok(min>1.5,'never closer than a car length: '+min.toFixed(2));assert.ok(gap()<20,'the fast car stays behind the slow one');
});

test('WARLIKE ONE hub: four cars drive the road loop from their own places',()=>{
 resetCinematics();const scene=createWarlikeOneScene('3d').entities,cars=scene.filter(o=>(o.tags||[]).includes('warlike-one-traffic'));
 assert.equal(cars.length,4);for(const c of cars){assert.deepEqual(inspectSplineAnimate(c.splineAnimate),[]);assert.equal(c.splineAnimate.loopMode,'loop');assert.equal(c.splineAnimate.yieldSignal,'one:horn')}
 const start=cars.map(c=>entityPivot3d(c));run(scene,.05);
 cars.forEach((c,i)=>{const p=entityPivot3d(c);assert.ok(Math.hypot(p[0]-start[i][0],p[2]-start[i][2])<3.5,c.name+' starts near its authored place')});
 run(scene,6);
 cars.forEach((c,i)=>{const p=entityPivot3d(c),x=p[0]-40,z=p[2]-40;assert.ok(Math.hypot(p[0]-start[i][0],p[2]-start[i][2])>5,c.name+' moved');
  assert.ok(Math.abs(x)<=13.5&&z>=-22.5&&z<=26.5&&(Math.abs(Math.abs(x)-12)<2.2||Math.abs(z+21)<2.2||Math.abs(z-25)<2.2),c.name+' stays on the road loop: '+x.toFixed(1)+','+z.toFixed(1))});
});
