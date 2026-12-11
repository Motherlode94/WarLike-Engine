import {freeAudioAssets} from '../assets/free-2d-assets.js';
// Recorded Kenney CC0 sounds are shipped locally; legacy tones remain available.
// Browsers require a user gesture before AudioContext can play.
export const audio={enabled:true,volume:.48,ready:false,context:null,master:null,last:new Map(),editorMuted:false};
const masterGain=()=>audio.editorMuted?0:audio.volume;
/** Game view « Mute Audio »: silences the editor's game sound without changing its volume. */
export function setEditorAudioMuted(value){audio.editorMuted=!!value;if(audio.master)audio.master.gain.value=masterGain();return audio.editorMuted}
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function audioSettings(){return {enabled:audio.enabled,volume:audio.volume}}
export function setAudioEnabled(value){audio.enabled=!!value;return audio.enabled}
export function setAudioVolume(value){audio.volume=clamp(Number(value)||0,0,1);if(audio.master)audio.master.gain.value=masterGain();return audio.volume}
export function initAudio(){
 if(audio.context)return audio.ready;
 const Constructor=globalThis.AudioContext||globalThis.webkitAudioContext;
 if(!Constructor)return false;
 try{const ctx=new Constructor();audio.context=ctx;audio.master=ctx.createGain();audio.master.gain.value=masterGain();audio.master.connect(ctx.destination);audio.ready=true;return true}
 catch{return false}
}
export function unlockAudio(){
 if(!initAudio())return;
 const p=audio.context.resume();
 if(p?.catch)p.catch(()=>{});
}
const tones={
 shot:[145,53,.105,'sawtooth',.20],laser:[800,220,.18,'sine',.20],
 impact:[92,42,.14,'triangle',.16],hurt:[180,68,.25,'sawtooth',.16],
 pickup:[550,940,.19,'sine',.15],heal:[380,810,.34,'sine',.16],
 door:[175,90,.23,'triangle',.19],switch:[620,390,.08,'square',.07],
 vehicle:[110,165,.37,'sawtooth',.12],brake:[125,44,.18,'triangle',.12],
 step:[78,56,.055,'triangle',.04],checkpoint:[360,720,.30,'sine',.17],
 teleport:[240,1200,.48,'sine',.15],explosion:[95,28,.42,'sawtooth',.22],
 victory:[440,880,.48,'sine',.16],click:[650,420,.055,'sine',.06],
 horn:[392,370,.42,'square',.11],alarm:[880,440,.5,'square',.10],jump:[260,620,.16,'sine',.12],error:[220,110,.22,'square',.10]
};
// Names usable by the Blueprint instruction « playSound »: synthesized tones and recorded aliases.
export const soundNames=()=>[...new Set([...Object.keys(tones),...Object.keys(soundAliases)])].sort();
export const knownSound=name=>typeof name==='string'&&(Object.hasOwn(tones,name)||Object.hasOwn(soundAliases,name)||!!recordedSoundAsset(name));
const recordedBuffers=new Map(),recordedLoads=new Map();
const soundAliases={click:'kenney-interface-sounds-click_001',switch:'kenney-interface-sounds-select_001',pickup:'kenney-rpg-audio-handleCoins',step:'kenney-rpg-audio-footstep00',door:'kenney-rpg-audio-doorOpen_1',checkpoint:'kenney-interface-sounds-confirmation_001',victory:'kenney-interface-sounds-confirmation_002'};
export const recordedSoundAsset=name=>freeAudioAssets.find(asset=>asset.id===(soundAliases[name]||name))||null;
export const recordedSoundBuffer=name=>recordedBuffers.get(recordedSoundAsset(name)?.id)||null;
export async function loadRecordedSound(name){
 const asset=recordedSoundAsset(name);if(!asset)throw Error('Son enregistré introuvable : '+name);
 if(recordedBuffers.has(asset.id))return recordedBuffers.get(asset.id);
 if(recordedLoads.has(asset.id))return recordedLoads.get(asset.id);
 if(!initAudio())throw Error('Web Audio indisponible');
 const task=(async()=>{const url=new URL('../../'+asset.url.replace(/^\.\//,''),import.meta.url),response=await fetch(url);if(!response.ok)throw Error('Audio HTTP '+response.status);const buffer=await audio.context.decodeAudioData(await response.arrayBuffer());recordedBuffers.set(asset.id,buffer);return buffer})();recordedLoads.set(asset.id,task);
 try{return await task}finally{recordedLoads.delete(asset.id)}
}
export async function playRecordedSound(name,options={}){
 unlockAudio();if(!audio.enabled||!audio.context)return false;const buffer=await loadRecordedSound(name);if(!audio.enabled)return false;
 const source=audio.context.createBufferSource(),gain=audio.context.createGain();source.buffer=buffer;gain.gain.value=clamp(options.gain??.65,0,1);if(Number.isFinite(options.pitch)&&source.playbackRate)source.playbackRate.value=clamp(Math.abs(options.pitch),.05,3);source.connect(gain);
 const pan=Number.isFinite(options.pan)&&audio.context.createStereoPanner?audio.context.createStereoPanner():null;
 const out=options.destination||audio.master;if(pan){pan.pan.value=clamp(options.pan,-1,1);gain.connect(pan);pan.connect(out)}else gain.connect(out);
 source.onended=()=>{source.disconnect();gain.disconnect();pan?.disconnect()};source.start();return true;
}
export function playSound(name,options={}){
 if(!audio.enabled||!audio.ready||!audio.context||audio.context.state!=='running')return false;
 const preset=tones[name]||tones.click,now=audio.context.currentTime,limit=options.cooldown??(name==='step'?.16:.04);
 if(now-(audio.last.get(name)??-100)<limit)return false;
 audio.last.set(name,now);
 if(recordedSoundAsset(name)){playRecordedSound(name,options).catch(error=>console.warn('[WarLike Audio]',error.message));return true;}
 try{
  const [start,end,duration,type,amp]=preset;
  const osc=audio.context.createOscillator(),gain=audio.context.createGain();
  const pitch=Number.isFinite(options.pitch)?clamp(Math.abs(options.pitch),.05,3):1;
  osc.type=type;osc.frequency.setValueAtTime(start*pitch,now);
  osc.frequency.exponentialRampToValueAtTime(Math.max(20,end*pitch),now+duration);
  gain.gain.setValueAtTime(Math.max(.0001,amp*(options.gain??1)),now);
  gain.gain.exponentialRampToValueAtTime(.0001,now+duration);
  osc.connect(gain);
  const stereo=Number.isFinite(options.pan)&&audio.context.createStereoPanner?audio.context.createStereoPanner():null;
  const out=options.destination||audio.master;if(stereo){stereo.pan.value=clamp(options.pan,-1,1);gain.connect(stereo);stereo.connect(out)}else gain.connect(out);
  osc.start(now);osc.stop(now+duration+.01);
  osc.onended=()=>{osc.disconnect();gain.disconnect();stereo?.disconnect()};
  return true;
 }catch{return false}
}
export function bindAudioControls(toggle,volume){
 try{const saved=JSON.parse(localStorage.getItem('warlike.audio.v1')||'{}');if(typeof saved.enabled==='boolean')audio.enabled=saved.enabled;if(Number.isFinite(saved.volume))audio.volume=clamp(saved.volume,0,1)}catch{}
 const save=()=>{try{localStorage.setItem('warlike.audio.v1',JSON.stringify(audioSettings()))}catch{}};
 const update=()=>{toggle.textContent=audio.enabled?'🔊 Son':'🔇 Muet';toggle.setAttribute('aria-pressed',String(audio.enabled));volume.value=String(Math.round(audio.volume*100));toggle.title=audio.enabled?'Couper les sons':'Activer les sons'};
 update();
 toggle.addEventListener('click',()=>{setAudioEnabled(!audio.enabled);unlockAudio();update();save();if(audio.enabled)playSound('click')});
 volume.addEventListener('input',()=>{setAudioVolume(Number(volume.value)/100);update();save()});
 document.addEventListener('pointerdown',unlockAudio,{once:true});
 document.addEventListener('keydown',unlockAudio,{once:true});
}
