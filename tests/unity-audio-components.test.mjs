import test from 'node:test';
import assert from 'node:assert/strict';
import {componentChoices} from '../js/core/component-definitions.js';
import {unityComponentCategory} from '../js/ui/component-browser.js';
import {audioFilterParams,activeAudioFilters,createFilterChain,audioListenerEntity,reverbZoneMix,distortionCurve} from '../js/core/audio-filters.js';

// Minimal Web Audio graph recorder.
class Param{constructor(v=0){this.value=v}setTargetAtTime(v){this.value=v}}
class Node{constructor(type){this.type=type;this.out=[];this.gain=new Param(1);this.frequency=new Param(350);this.Q=new Param(1);this.delayTime=new Param(0);this.type2=null}connect(n){this.out.push(n);return n}disconnect(){this.out=[]}start(){}stop(){}}
const ctx={sampleRate:8000,createGain:()=>new Node('gain'),createBiquadFilter:()=>new Node('biquad'),createWaveShaper:()=>new Node('shaper'),createDelay:()=>new Node('delay'),createConvolver:()=>new Node('convolver'),createOscillator:()=>new Node('osc'),
 createBuffer:(c,l)=>({getChannelData:()=>new Float32Array(l)})};
const reaches=(from,to,seen=new Set())=>{if(from===to)return true;if(seen.has(from))return false;seen.add(from);return from.out.some(n=>reaches(n,to,seen))};
const path=(from,to,acc=[],seen=new Set())=>{if(from===to)return acc;if(seen.has(from))return null;seen.add(from);for(const n of from.out){const r=path(n,to,[...acc,n.type],seen);if(r)return r}return null};

test('8 Unity Audio components are real, listed under Audio',()=>{
 const ids=['audioListener','audioReverbZone','audioLowPassFilter','audioHighPassFilter','audioEchoFilter','audioDistortionFilter','audioReverbFilter','audioChorusFilter'];
 for(const mode of ['2d','3d'])for(const id of ids){const d=componentChoices(mode).find(x=>x.id===id);assert.ok(d,id);assert.equal(unityComponentCategory(d),'Audio');}
});

test('filters chain in component order and reach the master bus',()=>{
 const master=new Node('master');
 const o={id:1,audioEchoFilter:{enabled:true,delay:250,decayRatio:.4,dryMix:1,wetMix:.8},audioLowPassFilter:{enabled:true,cutoffFrequency:800,lowpassResonanceQ:2},audioChorusFilter:{enabled:false}};
 assert.deepEqual(activeAudioFilters(o),['audioEchoFilter','audioLowPassFilter']);
 const chain=createFilterChain(ctx,o,master);
 assert.ok(reaches(chain.input,master));
 const nodes=[...function*walk(n,seen=new Set()){if(seen.has(n))return;seen.add(n);yield n;for(const m of n.out)yield* walk(m,seen)}(chain.input)];
 const biquad=nodes.find(n=>n.type==='lowpass'),delay=nodes.find(n=>n.type==='delay');
 assert.ok(biquad&&delay,'low pass and echo delay present');
 assert.ok(reaches(delay,biquad)&&!reaches(biquad,delay),'echo before low pass (component order)');
 assert.deepEqual([biquad.frequency.value,biquad.Q.value,delay.delayTime.value],[800,2,.25]);
 o.audioLowPassFilter.cutoffFrequency=1200;chain.update(o);assert.equal(biquad.frequency.value,1200);
});

test('parameters use Unity ranges and defaults',()=>{
 assert.deepEqual(audioFilterParams('audioLowPassFilter',{cutoffFrequency:99999,lowpassResonanceQ:0}),{frequency:22000,Q:1});
 assert.deepEqual(audioFilterParams('audioEchoFilter',{}),{delay:.5,feedback:.5,dry:1,wet:1});
 assert.equal(audioFilterParams('audioChorusFilter',{}).delay,.04);
 const curve=distortionCurve(1,9);assert.ok(curve[8]>.99&&curve[0]<-.99&&Math.abs(curve[4])<1e-9);
});

test('Audio Listener overrides the player as the ear; Reverb Zone fades between min and max',()=>{
 const player={id:1,type:'player',x:0,y:0,w:32,h:32},cam={id:2,x:640,y:0,w:32,h:32,audioListener:{enabled:true}};
 assert.equal(audioListenerEntity([player,cam]),cam);
 cam.audioListener.enabled=false;assert.equal(audioListenerEntity([player,cam]),null);
 const zone={id:3,x:0,y:0,w:0,h:0,audioReverbZone:{enabled:true,minDistance:2,maxDistance:4,reverbLevel:1,decayTime:3}};
 assert.equal(reverbZoneMix([zone],[64,0]).mix,1);
 assert.equal(reverbZoneMix([zone],[3*64,0]).mix,.5);
 assert.equal(reverbZoneMix([zone],[5*64,0]).mix,0);
 assert.equal(reverbZoneMix([zone],[0,0]).decay,3);
});
