import test from 'node:test';
import assert from 'node:assert/strict';
import {updateStandardComponents,resetStandardComponents,lookAtPose,skipDirector} from '../js/core/unity-standard-components.js';
import {poseSplineAt,splinePathLength,parseSplinePoints,completeSplines} from '../js/core/cinematics.js';
import {directorTracks,TimelinePreview,formatSignals,formatClips} from '../js/core/timeline-preview.js';

// Robustness: garbage component settings (wrong types, NaN, Infinity, huge or
// empty tracks, self / missing targets) must never throw nor produce
// non-finite transforms in Play, Timeline preview or skipping.
test('cinematic components survive malformed settings (deterministic fuzz)',()=>{
 let seed=7;const r=()=>(seed=(seed*16807)%2147483647)/2147483647;
 const garbage=()=>[undefined,null,NaN,Infinity,-Infinity,-5,0,1e9,'abc','',' ; ;','1,2','0,0;0,0','5:x;;:;','0-1:abc ; 3-1:2',{},[],true,false,'1e400,2',  '0,0 ; 1e308,1e308'][Math.floor(r()*22)];
 const keys={splineAnimate:['enabled','points','speed','loopMode','alignToPath','bank','playOnAwake','startSignal','completeSignal','smooth'],timelineTrigger:['enabled','directorId','radius','target','once','signal'],vehiclePursuit:['enabled','targetId','startSignal','stopSignal','maxSpeed','acceleration','turnRate','followDistance','altitude','avoidObstacles','contactDistance','contactSignal'],playableDirector:['enabled','playOnAwake','duration','speed','wrapMode','signals','activation','cameras','letterbox','lockInput','skippable'],lookAtConstraint:['enabled','sourceId','weight','rotationOffset','maxDegreesPerSecond'],positionConstraint:['enabled','sourceId','weight','maintainOffset']};
 const bad=[];
 for(let iter=0;iter<500;iter++){
  resetStandardComponents();
  const entities=[];
  for(let i=1;i<=8;i++){
   const o={id:i,type:r()<.5?'object':'mesh3d',x:r()*2000,y:r()*2000,w:64,h:64,depth3d:64,elevation3d:0,rotation:0};
   for(const [comp,fields] of Object.entries(keys))if(r()<.35){const c={enabled:true};for(const f of fields)c[f]=r()<.5?garbage():(f.endsWith('Id')?Math.ceil(r()*9):f==='points'?'0,0 ; 10,5 ; 20,0':f==='signals'?'0:a ; 1:b':f==='cameras'||f==='activation'?'0-2:'+Math.ceil(r()*8):1);o[comp]=c}
   if(r()<.3)o.sceneCamera3d={mode:'fixed'};
   entities.push(o);
  }
  const player=entities[0];
  try{
   for(let f=0;f<40;f++)updateStandardComponents(r()<.1?garbage():1/30,{playing:true,mode:'3d',entities,player,signals:['a','b','go']},{emitSignal:()=>{},vehicleOf:()=>null});
   for(const o of entities){if(o.splineAnimate){splinePathLength(o.splineAnimate);poseSplineAt(o,o.splineAnimate,garbage())}skipDirector(o)}
   completeSplines(entities);
   const d=entities.find(o=>o.playableDirector);
   if(d){directorTracks(d,entities);const p=new TimelinePreview();p.seek(d,garbage(),entities);p.seek(d,3,entities);const snap=JSON.stringify(entities);p.stop();}
  }catch(e){bad.push('throw '+e.stack.split('\n').slice(0,3).join(' | '));continue}
  for(const o of entities)for(const k of ['x','y','elevation3d','rotation','rotationX3d','rotationZ3d'])if(typeof o[k]==='number'&&!Number.isFinite(o[k])){
   // only flag if it was finite before? we gave garbage starting values, so mark created NaN only when comps exist
   bad.push(`NaN ${k} on #${o.id} comps=${Object.keys(keys).filter(c=>o[c]).join(',')}`);break}
 }
 assert.deepEqual(bad,[]);
});
