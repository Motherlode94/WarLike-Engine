// Timeline window model (Unity Window › Sequencing › Timeline).
// Reads a Playable Director into tracks, writes edited tracks back to the same
// plain-text fields the Inspector shows, and previews a time in Edit mode.
// The preview only changes transform/visibility fields of the bound objects and
// restores them on stop; it joins the Animation preview registry so autosave
// pauses and Play / Save / scene changes always restore the authored scene.
import {parseDirectorSignals,parseDirectorActivation,lookAtPose,constraintSource} from './unity-standard-components.js';
import {parseCameraTrack,poseSplineAt,splinePathLength,splineDistanceAtTime,splineTravelTime} from './cinematics.js';
import {registerEditorPreview,unregisterEditorPreview} from './animation-clips.js';
import {parseSubtitleTrack,subtitleAt,parseKeyTrack,applyDirectorKeys,parseShakeTrack,formatSubtitles,formatKeys,formatShake} from './director-tracks.js';
export {formatSubtitles,formatKeys,formatShake};

const n=(value,fallback=0)=>Number.isFinite(Number(value))?Number(value):fallback;
const round=value=>Math.round(n(value)*100)/100;
const nameOf=(entities,id)=>String(entities.find(o=>o?.id===id)?.name||('#'+id));
export const PREVIEW_FIELDS=Object.freeze(['x','y','elevation3d','rotation','rotationX3d','rotationY3d','rotationZ3d','w','h','depth3d','visible']);

export const directorDuration=director=>Math.max(.01,n(director?.playableDirector?.duration,5));

// Signal times of a Director, extended with the arrival signals of the Spline
// Animate paths it starts (chains of paths resolve in a few passes).
export function signalTimeline(director,entities=[]){
 const c=director?.playableDirector;if(!c)return {markers:[],times:new Map(),splines:[]};
 const markers=parseDirectorSignals(c.signals);
 const times=new Map();for(const m of markers)if(!times.has(m.signal))times.set(m.signal,m.time);
 const splines=[];
 const candidates=entities.filter(o=>o?.splineAnimate&&o.splineAnimate.enabled!==false&&o!==director);
 for(let pass=0;pass<4;pass++){
  let changed=false;
  for(const o of candidates){
   if(splines.some(s=>s.id===o.id))continue;
   const sa=o.splineAnimate,signal=String(sa.startSignal||'').trim();
   const start=signal?times.get(signal):(sa.playOnAwake!==false?0:undefined);
   if(start==null)continue;
   const length=splinePathLength(sa),speed=Math.max(1e-3,n(sa.speed,8));
   const end=sa.loopMode==='once'?start+splineTravelTime(sa,length):Infinity;
   splines.push({id:o.id,name:String(o.name||('#'+o.id)),start,end,signal,length,speed});changed=true;
   const done=String(sa.completeSignal||'').trim();
   if(done&&Number.isFinite(end)&&!times.has(done))times.set(done,end);
  }
  if(!changed)break;
 }
 return {markers,times,splines};
}

export function directorTracks(director,entities=[]){
 const c=director?.playableDirector;if(!c)return null;
 const {markers,splines}=signalTimeline(director,entities);
 const clip=item=>({...item,name:nameOf(entities,item.id)});
 return {
  duration:directorDuration(director),
  signals:markers.map(m=>({time:m.time,signal:m.signal})),
  cameras:parseCameraTrack(c.cameras).map(clip),
  activation:parseDirectorActivation(c.activation).map(clip),
  subtitles:parseSubtitleTrack(c.subtitles).map(line=>({...line,name:(line.speaker?line.speaker+' · ':'')+line.text})),
  shake:parseShakeTrack(c.shake).map(item=>({...item,name:item.amplitude+' m'})),
  keys:parseKeyTrack(c.keys),
  // One lane per keyed object, in the order of their first key.
  keyed:[...new Set(parseKeyTrack(c.keys).map(key=>key.id))].map(id=>({id,name:nameOf(entities,id),missing:!entities.some(o=>o?.id===id)})),
  splines
 };
}

// Writers: the Inspector text formats, times rounded to 1/100 s.
export const formatSignals=list=>list.slice().sort((a,b)=>a.time-b.time).map(m=>round(m.time)+':'+String(m.signal).replace(/;/g,',').trim()).join(' ; ');
// A camera clip keeps its blend time (« ~1.5 ») when it has one.
export const formatClips=list=>list.slice().sort((a,b)=>a.start-b.start).map(c=>round(c.start)+'-'+round(Math.max(c.start,c.end))+':'+Math.trunc(n(c.id))+(Number.isFinite(c.blend)?'~'+round(Math.max(0,Math.min(5,c.blend))):'')).join(' ; ');

// Edit-mode preview ---------------------------------------------------------
export class TimelinePreview{
 constructor(){this.owner=null;this.owners=[];this.original=new Map();this.time=0;this.cameraId=0;this.subtitle=null}
 get active(){return !!this.owner}
 save(o){if(!this.original.has(o)){this.original.set(o,Object.fromEntries(PREVIEW_FIELDS.map(f=>[f,{exists:Object.hasOwn(o,f),value:o[f]}])));this.owners.push(o)}}
 restore(){for(const [o,saved] of this.original)for(const [f,s] of Object.entries(saved)){if(s.exists)o[f]=s.value;else delete o[f]}}
 seek(director,time,entities=[]){
  if(!director?.playableDirector)return null;
  if(this.owner&&this.owner!==director)this.stop();
  if(!this.owner){this.owner=director;registerEditorPreview(this)}
  this.restore();
  const duration=directorDuration(director);time=Math.max(0,Math.min(duration,n(time)));this.time=time;
  const c=director.playableDirector,{splines}=signalTimeline(director,entities);
  // Paths bound to the Director's signals.
  for(const s of splines){
   const o=entities.find(e=>e.id===s.id);if(!o)continue;this.save(o);
   poseSplineAt(o,o.splineAnimate,splineDistanceAtTime(o.splineAnimate,Math.max(0,time-s.start),s.length));
  }
  // Key track: transform and visibility of the keyed objects at this time.
  applyDirectorKeys(entities,parseKeyTrack(c.keys),time,{before:o=>this.save(o)});
  this.subtitle=subtitleAt(parseSubtitleTrack(c.subtitles),time);
  // Activation track: an object is shown only inside its clips.
  const activation=parseDirectorActivation(c.activation);
  for(const id of new Set(activation.map(a=>a.id))){
   const o=entities.find(e=>e.id===id);if(!o||o===director)continue;this.save(o);
   o.visible=activation.some(a=>a.id===id&&time>=a.start&&time<=a.end);
  }
  // Camera track: the shot at this time, aimed by its Look At like in Play.
  const shot=parseCameraTrack(c.cameras).find(a=>time>=a.start&&time<=a.end);
  const camera=shot&&entities.find(e=>e.id===shot.id&&e.sceneCamera3d);
  this.cameraId=camera?camera.id:0;
  for(const o of entities){
   if(!o?.sceneCamera3d||!o.lookAtConstraint||o.lookAtConstraint.enabled===false)continue;
   if(!parseCameraTrack(c.cameras).some(a=>a.id===o.id))continue;
   const source=constraintSource(o,o.lookAtConstraint,{entities,player:null});if(!source)continue;
   this.save(o);const pose=lookAtPose(o,o.lookAtConstraint,source);if(pose)Object.assign(o,pose);
  }
  return {time,cameraId:this.cameraId};
 }
 stop(){this.restore();this.original.clear();this.owners=[];this.owner=null;this.cameraId=0;this.time=0;this.subtitle=null;unregisterEditorPreview(this)}
}
export const timelinePreview=new TimelinePreview();
