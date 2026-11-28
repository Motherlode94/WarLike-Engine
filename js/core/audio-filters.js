// Unity Audio components with a real Web Audio implementation.
// Audio Listener · Audio Reverb Zone · Low Pass · High Pass · Echo · Distortion
// · Reverb · Chorus filters. Filters sit on an entity's Audio Source, in the
// order the components were added (like Unity's component order).
const n=(value,fallback=0)=>Number.isFinite(Number(value))?Number(value):fallback;
const clamp=(value,min,max)=>Math.max(min,Math.min(max,n(value,min)));

export const audioFilterIds=Object.freeze(['audioLowPassFilter','audioHighPassFilter','audioEchoFilter','audioDistortionFilter','audioReverbFilter','audioChorusFilter']);
// Defaults follow Unity's component defaults.
export const defaultAudioListener=()=>({enabled:true});
export const defaultAudioLowPassFilter=()=>({enabled:true,cutoffFrequency:5000,lowpassResonanceQ:1});
export const defaultAudioHighPassFilter=()=>({enabled:true,cutoffFrequency:5000,highpassResonanceQ:1});
export const defaultAudioEchoFilter=()=>({enabled:true,delay:500,decayRatio:.5,dryMix:1,wetMix:1});
export const defaultAudioDistortionFilter=()=>({enabled:true,distortionLevel:.5});
export const defaultAudioReverbFilter=()=>({enabled:true,decayTime:1.49,dryLevel:1,reverbLevel:.5});
export const defaultAudioChorusFilter=()=>({enabled:true,dryMix:.5,wetMix:.5,delay:40,rate:.8,depth:.03});
export const defaultAudioReverbZone=()=>({enabled:true,minDistance:10,maxDistance:15,decayTime:1.49,reverbLevel:.6});

export const audioComponentLabels=Object.freeze({
 audioListener:{enabled:'Actif · oreille du joueur (une seule par scène)'},
 audioLowPassFilter:{enabled:'Actif',cutoffFrequency:'Cutoff Frequency · Hz (10–22000)',lowpassResonanceQ:'Lowpass Resonance Q (1–10)'},
 audioHighPassFilter:{enabled:'Actif',cutoffFrequency:'Cutoff Frequency · Hz (10–22000)',highpassResonanceQ:'Highpass Resonance Q (1–10)'},
 audioEchoFilter:{enabled:'Actif',delay:'Delay · ms (10–5000)',decayRatio:'Decay Ratio (0–1)',dryMix:'Dry Mix (0–1)',wetMix:'Wet Mix (0–1)'},
 audioDistortionFilter:{enabled:'Actif',distortionLevel:'Distortion Level (0–1)'},
 audioReverbFilter:{enabled:'Actif',decayTime:'Decay Time · s (0,1–20)',dryLevel:'Dry Level (0–1)',reverbLevel:'Reverb Level (0–1)'},
 audioChorusFilter:{enabled:'Actif',dryMix:'Dry Mix (0–1)',wetMix:'Wet Mix (0–1)',delay:'Delay · ms (0,1–100)',rate:'Rate · Hz (0–20)',depth:'Depth (0–1)'},
 audioReverbZone:{enabled:'Actif',minDistance:'Min Distance · m (réverbération complète)',maxDistance:'Max Distance · m (fin de l’effet)',decayTime:'Decay Time · s',reverbLevel:'Reverb Level (0–1)'}
});

// Parameter normalisation shared by the runtime and tests.
export function audioFilterParams(id,c={}){
 switch(id){
 case 'audioLowPassFilter':return {frequency:clamp(c.cutoffFrequency??5000,10,22000),Q:clamp(c.lowpassResonanceQ??1,1,10)};
 case 'audioHighPassFilter':return {frequency:clamp(c.cutoffFrequency??5000,10,22000),Q:clamp(c.highpassResonanceQ??1,1,10)};
 case 'audioEchoFilter':return {delay:clamp(c.delay??500,10,5000)/1000,feedback:clamp(c.decayRatio??.5,0,.95),dry:clamp(c.dryMix??1,0,1),wet:clamp(c.wetMix??1,0,1)};
 case 'audioDistortionFilter':return {level:clamp(c.distortionLevel??.5,0,1)};
 case 'audioReverbFilter':return {decay:clamp(c.decayTime??1.49,.1,20),dry:clamp(c.dryLevel??1,0,1),wet:clamp(c.reverbLevel??.5,0,1)};
 case 'audioChorusFilter':return {dry:clamp(c.dryMix??.5,0,1),wet:clamp(c.wetMix??.5,0,1),delay:clamp(c.delay??40,.1,100)/1000,rate:clamp(c.rate??.8,0,20),depth:clamp(c.depth??.03,0,1)};
 default:return null;
 }
}
export const activeAudioFilters=entity=>Object.keys(entity||{}).filter(key=>audioFilterIds.includes(key)&&entity[key]&&typeof entity[key]==='object'&&entity[key].enabled!==false);
export function distortionCurve(level,samples=1024){
 const k=level*100,curve=new Float32Array(samples);
 for(let i=0;i<samples;i++){const x=i*2/(samples-1)-1;curve[i]=(1+k)*x/(1+k*Math.abs(x))}
 return curve;
}
const impulses=new Map();
export function reverbImpulse(ctx,seconds){
 const key=ctx.sampleRate+':'+Math.round(seconds*20);if(impulses.has(key))return impulses.get(key);
 const length=Math.max(1,Math.round(ctx.sampleRate*seconds)),buffer=ctx.createBuffer(2,length,ctx.sampleRate);
 for(let c=0;c<2;c++){const data=buffer.getChannelData(c);let seed=c?7919:104729;for(let i=0;i<length;i++){seed=(seed*16807)%2147483647;data[i]=((seed/2147483647)*2-1)*Math.pow(1-i/length,3)}}
 if(impulses.size>16)impulses.clear();impulses.set(key,buffer);return buffer;
}
// One node graph per filter: {input, output, update(params)}.
function wetDry(ctx,build){
 const input=ctx.createGain(),output=ctx.createGain(),dry=ctx.createGain(),wet=ctx.createGain();
 input.connect(dry);dry.connect(output);const fx=build(input,wet);wet.connect(output);
 return {input,output,dry,wet,...fx};
}
function createFilter(ctx,id){
 if(id==='audioLowPassFilter'||id==='audioHighPassFilter'){
  const f=ctx.createBiquadFilter();f.type=id==='audioLowPassFilter'?'lowpass':'highpass';
  return {input:f,output:f,update(p){f.frequency.value=p.frequency;f.Q.value=p.Q}};
 }
 if(id==='audioDistortionFilter'){
  const shaper=ctx.createWaveShaper();let last=-1;
  return {input:shaper,output:shaper,update(p){if(p.level!==last){shaper.curve=distortionCurve(p.level);last=p.level}}};
 }
 if(id==='audioEchoFilter'){
  let delay,feedback;
  const g=wetDry(ctx,(input,wet)=>{delay=ctx.createDelay(5);feedback=ctx.createGain();input.connect(delay);delay.connect(feedback);feedback.connect(delay);delay.connect(wet);return {}});
  return {...g,update(p){delay.delayTime.value=p.delay;feedback.gain.value=p.feedback;g.dry.gain.value=p.dry;g.wet.gain.value=p.wet}};
 }
 if(id==='audioReverbFilter'){
  let conv,last=-1;
  const g=wetDry(ctx,(input,wet)=>{conv=ctx.createConvolver();input.connect(conv);conv.connect(wet);return {}});
  return {...g,update(p){if(p.decay!==last){conv.buffer=reverbImpulse(ctx,p.decay);last=p.decay}g.dry.gain.value=p.dry;g.wet.gain.value=p.wet}};
 }
 if(id==='audioChorusFilter'){
  let delay,lfo,lfoGain;
  const g=wetDry(ctx,(input,wet)=>{delay=ctx.createDelay(.2);lfo=ctx.createOscillator();lfoGain=ctx.createGain();lfo.connect(lfoGain);lfoGain.connect(delay.delayTime);lfo.start();input.connect(delay);delay.connect(wet);return {stop(){try{lfo.stop()}catch{}}}});
  return {...g,update(p){delay.delayTime.value=p.delay;lfo.frequency.value=p.rate;lfoGain.gain.value=p.depth*p.delay;g.dry.gain.value=p.dry;g.wet.gain.value=p.wet}};
 }
 return null;
}
// Filter chain of an entity: input → filters (component order) → output.
export function createFilterChain(ctx,entity,destination){
 const ids=activeAudioFilters(entity),input=ctx.createGain();let tail=input;const filters=[];
 for(const id of ids){const f=createFilter(ctx,id);if(!f)continue;tail.connect(f.input);tail=f.output;filters.push({id,f})}
 tail.connect(destination);
 const chain={signature:ids.join(','),input,update(o){for(const {id,f} of filters)if(o[id])f.update(audioFilterParams(id,o[id]))},
  disconnect(){try{input.disconnect()}catch{}for(const {f} of filters){try{f.stop?.()}catch{}for(const node of [f.input,f.output,f.dry,f.wet])try{node?.disconnect()}catch{}}}};
 chain.update(entity);return chain;
}
// Audio Listener: like Unity, the listener is the GameObject carrying it
// (usually the camera). Without one, the player stays the listener.
export function audioListenerEntity(entities=[]){
 return entities.find(e=>e&&e.enabled!==false&&e.audioListener&&e.audioListener.enabled!==false)||null;
}
// Reverb zones: full effect inside Min Distance, fading to zero at Max Distance.
export function reverbZoneMix(entities=[],listener=[0,0]){
 let best=null;
 for(const o of entities){
  const z=o?.audioReverbZone;if(!z||z.enabled===false||o.enabled===false)continue;
  const min=Math.max(0,n(z.minDistance,10)),max=Math.max(min+.001,n(z.maxDistance,15));
  const d=Math.hypot(n(o.x)+n(o.w)/2-listener[0],n(o.y)+n(o.h)/2-listener[1])/64;
  const weight=d<=min?1:d>=max?0:1-(d-min)/(max-min);
  const mix=weight*clamp(z.reverbLevel??.6,0,1);
  if(mix>0&&(!best||mix>best.mix))best={mix,decay:clamp(z.decayTime??1.49,.1,20),entity:o};
 }
 return best||{mix:0,decay:1.49,entity:null};
}
