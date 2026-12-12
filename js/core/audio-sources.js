import {freeAudioAssets} from '../assets/free-2d-assets.js';
// WarLike Audio Source Beta: attached emitter, listener distance and optional local WAV/MP3.
import {audio,initAudio,unlockAudio,playSound,recordedSoundAsset,recordedSoundBuffer,loadRecordedSound,syncAudioMixer,audioMixerDestination} from './audio.js';
import {state} from './state.js';
import {gameProject} from './game-project.js';
import {getAsset} from '../assets/catalog.js';
import {isProceduralLoop,proceduralLoopBuffer,PROCEDURAL_LOOPS} from './procedural-loops.js';
import {activeAudioFilters,createFilterChain,audioListenerEntity,reverbZoneMix,reverbImpulse} from './audio-filters.js';
const chains=new Map(); // entity id → filter chain (Unity Audio Filters)
let zone=null; // Audio Reverb Zone send on the master bus
function chainFor(o,destination){
 const signature=activeAudioFilters(o).join(',');const existing=chains.get(o.id);
 if(!signature){if(existing){existing.disconnect();chains.delete(o.id)}return null}
 if(existing&&existing.signature===signature&&existing.destination===destination){existing.update(o);return existing}
 existing?.disconnect();const chain=createFilterChain(audio.context,o,destination);chain.destination=destination;chains.set(o.id,chain);return chain;
}
function updateReverbZone(listener){
 const mix=reverbZoneMix(state.entities,listener);
 if(!zone&&mix.mix<=0)return;
 if(!zone){const conv=audio.context.createConvolver(),wet=audio.context.createGain();wet.gain.value=0;audio.master.connect(conv);conv.connect(wet);wet.connect(audio.context.destination);zone={conv,wet,decay:-1}}
 if(mix.decay!==zone.decay){zone.conv.buffer=reverbImpulse(audio.context,mix.decay);zone.decay=mix.decay}
 zone.wet.gain.setTargetAtTime(mix.mix,audio.context.currentTime,.08);
}
export const audioClips=new Map(); // Runtime only: blobs are intentionally not serialized in JSON.
const active=new Map();
const last=new Map();
const dopplerState=new Map();
export const soundChoices=[...PROCEDURAL_LOOPS.map(([id])=>id),'vehicle','shot','laser','door','step','pickup','heal','checkpoint','teleport','switch','explosion','victory',...freeAudioAssets.map(asset=>asset.id)];
export const distanceGain=(d,range)=>Math.pow(Math.max(0,1-d/Math.max(.1,range)),2);
export async function importSoundFile(file,o){
 if(!file||!o||!file.type.startsWith('audio/')&&!/\.(wav|mp3|ogg)$/i.test(file.name))throw Error('Choisis un fichier WAV, MP3 ou OGG.');
 if(file.size>18*1024*1024)throw Error('Fichier audio supérieur à 18 Mo.');
 unlockAudio();if(!initAudio())throw Error('Web Audio non pris en charge.');
 const data=await file.arrayBuffer();
 const buffer=await audio.context.decodeAudioData(data.slice(0));
 audioClips.set(o.id,{buffer,name:file.name});
 o.audioFileName=file.name;o.audioClip='imported';o.audioEnabled=true;
 return file.name;
}
import {findPlayerActor} from './player-actor.js';
export const listenerPoint=()=>{
 // During a Timeline camera shot the ear is the shot camera, like Unity's
 // Audio Listener on the active camera (a camera's x/y is its eye).
 const shot=state.entities.find(e=>e?._timelineShot&&e.sceneCamera3d);if(shot)return [Number(shot.x)||0,Number(shot.y)||0];
 const ear=audioListenerEntity(state.entities);if(ear)return [ear.x+ear.w/2,ear.y+ear.h/2];
 const player=findPlayerActor(state.entities)||state.entities.find(e=>e.type==='character'||e.type==='prefab'&&getAsset(e.assetId)?.category==='Characters');
 return player?[player.x+player.w/2,player.y+player.h/2]:[0,0];
};
export function stopSources(){dopplerState.clear();for(const [id,a] of active){try{a.source.stop()}catch{}try{a.source.disconnect();a.gain.disconnect();a.panner?.disconnect()}catch{}}active.clear();last.clear();for(const chain of chains.values())chain.disconnect();chains.clear();if(zone)zone.wet.gain.value=0}
export function updateAudioSources(now=performance.now()/1000){
 if(!state.playing||!audio.enabled||!audio.context||audio.context.state!=='running'){if(active.size)stopSources();return}
 syncAudioMixer(gameProject.audioMixerGroups);
 const listener=listenerPoint(),liveIds=new Set();updateReverbZone(listener);
 for(const o of state.entities){
  if(o.enabled===false||!o.audioEnabled||o.audioClip==='none')continue;
  liveIds.add(o.id);
  const x=o.x+o.w/2,y=o.y+o.h/2,dist=Math.hypot(x-listener[0],y-listener[1])/64;
  const radius=Math.max(1,Number(o.audioRange)||18),level=Math.min(1,Math.max(0,Number.isFinite(Number(o.audioGain))?Number(o.audioGain):.7));
  const spatial=o.audioSpatial!==false;
  const factor=spatial?distanceGain(dist,radius):1;
  let clip=audioClips.get(o.id);const loopClip=isProceduralLoop(o.audioClip);if(loopClip)clip={buffer:proceduralLoopBuffer(audio.context,o.audioClip)};const recorded=!loopClip&&recordedSoundAsset(o.audioClip);if(recorded){const buffer=recordedSoundBuffer(o.audioClip);if(buffer)clip={buffer};else{loadRecordedSound(o.audioClip).catch(error=>console.warn('[WarLike Audio Source]',error.message));continue}}
  const destination=audioMixerDestination(o.audioMixerGroup),chain=chainFor(o,destination),out=chain?.input||destination;
  const existing=active.get(o.id);
  // Adding or removing a filter rebuilds the route on the next frame.
  if(existing&&existing.out!==out){try{existing.source.stop()}catch{}active.delete(o.id);last.delete(o.id);continue}
  // AudioSource.pitch (Unity): playback rate of the clip, times Doppler when it is on.
  const pitch=Number.isFinite(Number(o.audioPitch))?Math.max(.05,Math.min(3,Math.abs(Number(o.audioPitch)))):1;
  if(existing){
   existing.gain.gain.setTargetAtTime(level*factor,audio.context.currentTime,.035);
   if(o.audioDoppler!==true&&existing.source.playbackRate&&Math.abs(existing.source.playbackRate.value-pitch)>1e-4)existing.source.playbackRate.setTargetAtTime(pitch,audio.context.currentTime,.02);
   // Doppler (opt-in per source): pitch follows the approach / recession speed.
   if(o.audioDoppler===true&&existing.source.playbackRate){const prev=dopplerState.get(o.id),dt=prev?now-prev.t:0;let rate=1;if(prev&&dt>0&&dt<.5){const vr=(dist-prev.d)/dt;rate=Math.max(.7,Math.min(1.4,343/(343+vr*Math.max(0,Number(o.audioDopplerLevel??1)))))}const smooth=prev?prev.rate+(rate-prev.rate)*.25:1;existing.source.playbackRate.setTargetAtTime(smooth*pitch,audio.context.currentTime,.05);dopplerState.set(o.id,{t:now,d:dist,rate:smooth})}
   if(existing.panner)existing.panner.pan.setTargetAtTime(Math.max(-1,Math.min(1,(x-listener[0])/(radius*64))),audio.context.currentTime,.04);
   continue;
  }
  if((o.audioClip==='imported'||recorded||loopClip)&&clip?.buffer){
   if(!o.audioLoop&&last.has(o.id))continue;
   const source=audio.context.createBufferSource(),gain=audio.context.createGain();
   source.buffer=clip.buffer;source.loop=loopClip||o.audioLoop!==false;gain.gain.value=level*factor;if(source.playbackRate)source.playbackRate.value=pitch;
   let panner=null;
   if(spatial&&audio.context.createStereoPanner){panner=audio.context.createStereoPanner();panner.pan.value=Math.max(-1,Math.min(1,(x-listener[0])/(radius*64)))}
   source.connect(gain);if(panner){gain.connect(panner);panner.connect(out)}else gain.connect(out);
   active.set(o.id,{source,gain,panner,out});last.set(o.id,now);
   source.onended=()=>{if(active.get(o.id)?.source===source)active.delete(o.id);source.disconnect();gain.disconnect();panner?.disconnect()};
   source.start();
  }else if(o.audioClip!=='imported'&&!loopClip&&factor>.03){
   const interval=o.audioLoop===false?Infinity:Math.max(.8,Number(o.audioInterval)||3);
   if(!last.has(o.id)||now-last.get(o.id)>=interval){playSound(o.audioClip||'vehicle',{gain:level*factor,pan:spatial?Math.max(-1,Math.min(1,(x-listener[0])/(radius*64))):0,cooldown:0,destination:out});last.set(o.id,now)}
  }
 }
 for(const [id,a] of active){if(!liveIds.has(id)){try{a.source.stop()}catch{}active.delete(id)}}
 for(const [id,chain] of chains){if(!liveIds.has(id)){chain.disconnect();chains.delete(id)}}
}
export function previewSound(o){unlockAudio();
 if(isProceduralLoop(o?.audioClip)&&audio.context){const s=audio.context.createBufferSource(),g=audio.context.createGain();s.buffer=proceduralLoopBuffer(audio.context,o.audioClip);s.loop=true;g.gain.value=.6;s.connect(g);g.connect(audio.master);s.start();s.stop(audio.context.currentTime+2.5);s.onended=()=>{s.disconnect();g.disconnect()};return true}if(o?.audioClip==='imported'){const clip=audioClips.get(o.id);if(!clip)return false;
 const s=audio.context.createBufferSource();s.buffer=clip.buffer;s.connect(audio.master);s.start();return true}
 return playSound(o?.audioClip||'click',{cooldown:0});
}
