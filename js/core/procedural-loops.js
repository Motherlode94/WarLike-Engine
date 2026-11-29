// Seamless procedural ambience loops for Audio Sources (engine, rotor, siren,
// jet, wind). Generated once per AudioContext from deterministic synthesis, so
// they ship with every project and export without any audio file. Every periodic
// part has a whole number of cycles in the loop, so the loop point is inaudible.
export const PROCEDURAL_LOOPS=Object.freeze([
 ['loop-engine','Boucle · Moteur de voiture'],
 ['loop-siren','Boucle · Sirène de police'],
 ['loop-rotor','Boucle · Rotor d’hélicoptère'],
 ['loop-jet','Boucle · Réacteur d’avion'],
 ['loop-wind','Boucle · Vent']
]);
const ids=new Set(PROCEDURAL_LOOPS.map(([id])=>id));
export const isProceduralLoop=id=>ids.has(id);
export const proceduralLoopLabel=id=>PROCEDURAL_LOOPS.find(([value])=>value===id)?.[1]||id;

const TAU=Math.PI*2;
function noise(seed){let s=seed>>>0||1;return ()=>{s^=s<<13;s>>>=0;s^=s>>17;s^=s<<5;s>>>=0;return s/2147483648-1}}
// One-pole low-pass, run over the loop twice so its state is continuous at the seam.
function lowpass(data,cut,sr){const a=1-Math.exp(-TAU*cut/sr);let y=0;for(let pass=0;pass<2;pass++)for(let i=0;i<data.length;i++){y+=a*(data[i]-y);if(pass)data[i]=y}return data}
// Low-pass-filtered loop seeded with the end of the loop: wraps the filter memory.
function filtered(n,cut,sr,seed){const r=noise(seed),raw=new Float32Array(n);for(let i=0;i<n;i++)raw[i]=r();return lowpass(raw,cut,sr)}
function normalize(data,peak=.8){let m=0;for(const v of data)m=Math.max(m,Math.abs(v));if(m>0)for(let i=0;i<data.length;i++)data[i]*=peak/m;return data}

export function synthLoop(id,sampleRate=44100,seconds=2){
 const sr=Math.max(8000,Math.round(sampleRate)),n=Math.round(sr*seconds),out=new Float32Array(n);
 if(id==='loop-engine'){
  const body=filtered(n,180,sr,11);
  for(let i=0;i<n;i++){const t=i/sr,ph=(55*t)%1,saw=2*ph-1,wob=1+.18*Math.sin(TAU*6*t);out[i]=(saw*.55+Math.sin(TAU*110*t)*.35+body[i]*2.2)*wob}
  lowpass(out,900,sr);
 }else if(id==='loop-siren'){
  // European two-tone (hi-lo): 1 s per tone, whole cycles per tone.
  let phase=0;for(let i=0;i<n;i++){const t=i/sr,f=(t%2)<1?660:880;phase+=f/sr;const s=Math.sin(TAU*phase);out[i]=Math.tanh(s*2.4)*.8+Math.sin(TAU*phase*2)*.12}
  lowpass(out,3200,sr);
 }else if(id==='loop-rotor'){
  const hiss=filtered(n,1400,sr,23),low=filtered(n,120,sr,29);
  for(let i=0;i<n;i++){const t=i/sr,blade=Math.pow(.5+.5*Math.cos(TAU*18*t),6);out[i]=blade*(hiss[i]*1.6+Math.sin(TAU*36*t)*.6)+low[i]*1.2+Math.sin(TAU*72*t)*.05}
 }else if(id==='loop-jet'){
  const roar=filtered(n,700,sr,37),air=filtered(n,4200,sr,41);
  for(let i=0;i<n;i++){const t=i/sr;out[i]=roar[i]*3+air[i]*.9+Math.sin(TAU*2200*t)*.04+Math.sin(TAU*1100*t)*.03}
 }else if(id==='loop-wind'){
  const air=filtered(n,420,sr,53);
  for(let i=0;i<n;i++){const t=i/sr,swell=.55+.45*Math.sin(TAU*.5*t);out[i]=air[i]*swell}
 }else return null;
 return normalize(out);
}

const cache=new WeakMap();
export function proceduralLoopBuffer(context,id){
 if(!context||!isProceduralLoop(id))return null;
 let map=cache.get(context);if(!map){map=new Map();cache.set(context,map)}
 if(!map.has(id)){
  const data=synthLoop(id,context.sampleRate,id==='loop-siren'||id==='loop-wind'?2:1);
  const buffer=context.createBuffer(1,data.length,context.sampleRate);
  if(buffer.copyToChannel)buffer.copyToChannel(data,0);else buffer.getChannelData(0).set(data);
  map.set(id,buffer);
 }
 return map.get(id);
}
