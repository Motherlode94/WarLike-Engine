import test from 'node:test';
import assert from 'node:assert/strict';
import {audioSpatialBlend,audioSourceSpatialMix} from '../js/core/audio.js';
import {distanceGain,audioPosition3d,sourceSpatialMix} from '../js/core/audio-sources.js';
import {WarScriptRuntime} from '../js/core/war-script-runtime.js';
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} != ${b}`);
test('legacy defaults preserve XY falloff and pan',()=>{
 for(const d of [0,2,9,18,24]){
  const m=audioSourceSpatialMix({audioRange:18},[d,0,0]);
  near(m.gain,distanceGain(d,18));near(m.pan,Math.min(1,d/18));
 }
 assert.deepEqual(audioSourceSpatialMix({audioSpatial:false},[30,0,0]),{distance:30,gain:1,pan:0});
});
test('fractional blend, minimum distance and mute are independent',()=>{
 assert.equal(audioSpatialBlend({audioSpatialBlend:.25}),.25);
 assert.equal(audioSpatialBlend({audioSpatialBlend:9}),1);
 const m=audioSourceSpatialMix({audioRange:10,audioSpatialBlend:.5},[5,0,0]);
 near(m.gain,.625);near(m.pan,.25);
 near(audioSourceSpatialMix({audioRange:10,audioMinDistance:2},[1,0,0]).gain,1);
 near(audioSourceSpatialMix({audioRange:10,audioMinDistance:2},[6,0,0]).gain,.25);
 assert.equal(audioSourceSpatialMix({audioMuted:true,audioSpatialBlend:0},[0,0,0]).gain,0);
});
test('3D height and listener right axis are used only for opted-in sources',()=>{
 const o={x:-32,y:-32,w:64,h:64,depth3d:64,elevation3d:4.5,audioRange:10,audioSpatialModel:'world3d'};
 assert.deepEqual(audioPosition3d(o),[0,5,0]);
 const pose={position:[0,0,0],right:[1,0,0]};
 near(sourceSpatialMix(o,{mode:'3d',pose,listener:[0,0]}).gain,.25);
 near(sourceSpatialMix(o,{mode:'2d',pose,listener:[0,0]}).gain,1);
 const right={...o,x:288,elevation3d:-.5};
 near(sourceSpatialMix(right,{mode:'3d',pose,listener:[0,0]}).pan,.5);
 near(sourceSpatialMix(right,{mode:'3d',pose:{...pose,right:[-1,0,0]},listener:[0,0]}).pan,-.5);
});
test('WarScript AudioSource retains fractional spatialBlend',()=>{
 const source=`using UnityEngine;
public class SpatialDemo : MonoBehaviour {
 public float blend;
 void Start() {
  AudioSource a = GetComponent<AudioSource>();
  a.spatialBlend = 0.35f;
  blend = a.spatialBlend;
 }
}`;
 const entity={id:1,name:'Sound',type:'object',x:0,y:0,w:64,h:64,audioEnabled:true,warScripts:[{scriptId:'spatial',name:'SpatialDemo.wls',enabled:true,unityAxes:true,values:{}}]};
 const ctx={mode:'3d',entities:[entity],project:{id:'spatial-test',scripts:[{id:'spatial',name:'SpatialDemo.wls',language:'warscript',source}]},globals:{},keys:new Set(),pressedKeys:new Set()};
 const r=new WarScriptRuntime();
 try{r.update(.02,ctx);assert.deepEqual(r.errors,[]);near(entity.audioSpatialBlend,.35);near(entity.warScripts[0].runtime.fields.blend,.35)}finally{r.stop()}
});
