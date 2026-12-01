// Extra Playable Director tracks (Play Web, exported games and the Timeline preview):
//  · Subtitles — timed lines, « début-fin:Qui|Texte ; … »
//  · Keys      — keyframed transform and visibility, « ID@temps:champ=valeur,…,ease=… ; … »
//  · Shake     — camera shake, « début-fin:amplitude ; … » (metres)
// Like every Director track they are plain text on the component, so a project saved
// before these tracks existed simply has none: no migration.
const num='(\\d+(?:\\.\\d+)?)';
const finite=value=>Number.isFinite(Number(value))?Number(value):0;
const round=value=>Math.round(finite(value)*100)/100;
const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));

// Subtitles ----------------------------------------------------------------
export const MAX_SUBTITLES=128,MAX_SUBTITLE_TEXT=240,MAX_SPEAKER=40;
const subtitlePart=new RegExp('^\\s*'+num+'\\s*-\\s*'+num+'\\s*:\\s*(.+?)\\s*$');
export function parseSubtitleTrack(text){
 return String(text??'').split(';').slice(0,MAX_SUBTITLES).map(part=>{
  const match=subtitlePart.exec(part);if(!match||Number(match[2])<Number(match[1]))return null;
  const bar=match[3].indexOf('|'),speaker=bar<0?'':match[3].slice(0,bar).trim().slice(0,MAX_SPEAKER),line=(bar<0?match[3]:match[3].slice(bar+1)).trim().slice(0,MAX_SUBTITLE_TEXT);
  return line?{start:Number(match[1]),end:Number(match[2]),speaker,text:line}:null;
 }).filter(Boolean);
}
const plain=value=>String(value??'').replace(/;/g,',').replace(/\s+/g,' ').trim();
export const formatSubtitles=list=>list.slice().sort((a,b)=>a.start-b.start).map(line=>{
 const speaker=plain(line.speaker).replace(/\|/g,'/').slice(0,MAX_SPEAKER),text=plain(line.text).slice(0,MAX_SUBTITLE_TEXT);
 return text?round(line.start)+'-'+round(Math.max(line.start,line.end))+':'+(speaker?speaker+'|':'')+text:'';
}).filter(Boolean).join(' ; ');
/** The line on screen at this time (the last one written wins when two overlap), or null. */
export function subtitleAt(lines,time){
 let found=null;for(const line of Array.isArray(lines)?lines:[])if(time>=line.start&&time<=line.end)found=line;
 return found;
}

// Keys ---------------------------------------------------------------------
export const MAX_KEYS=512;
export const KEY_FIELDS=Object.freeze(['x','y','elevation3d','rotation','rotationX3d','rotationY3d','rotationZ3d','w','h','depth3d']);
export const KEY_EASES=Object.freeze(['linear','in','out','inOut','step']);
export const KEY_EASE_LABELS=Object.freeze({linear:'Linéaire',in:'Départ doux',out:'Arrivée douce',inOut:'Départ et arrivée doux',step:'Saut (sans interpolation)'});
const sizes=new Set(['w','h','depth3d']);
const keyPart=new RegExp('^\\s*(\\d+)\\s*@\\s*'+num+'\\s*:\\s*(.*?)\\s*$');
export function parseKeyTrack(text){
 const keys=[];
 for(const part of String(text??'').split(';').slice(0,MAX_KEYS)){
  const match=keyPart.exec(part);if(!match)continue;
  const key={id:Number(match[1]),time:Number(match[2]),ease:'linear',values:{}};let valid=true;
  for(const token of match[3].split(',')){
   const pair=/^\s*([A-Za-z0-9]+)\s*=\s*(\S+)\s*$/.exec(token);if(!pair){if(token.trim())valid=false;continue}
   const [,name,raw]=pair;
   if(name==='ease'){if(KEY_EASES.includes(raw))key.ease=raw;else valid=false}
   else if(name==='visible'){if(raw==='0'||raw==='1')key.values.visible=raw==='1';else valid=false}
   else if(KEY_FIELDS.includes(name)&&raw.trim()!==''&&Number.isFinite(Number(raw))&&Math.abs(Number(raw))<=1e7&&(!sizes.has(name)||Number(raw)>0))key.values[name]=Number(raw);
   else valid=false;
  }
  if(valid&&key.id>0&&Object.keys(key.values).length)keys.push(key);
 }
 return keys.sort((a,b)=>a.time-b.time||a.id-b.id);
}
export const formatKeys=list=>list.slice().sort((a,b)=>a.time-b.time||a.id-b.id).slice(0,MAX_KEYS).map(key=>{
 const values=[...KEY_FIELDS.filter(field=>Number.isFinite(key.values?.[field])).map(field=>field+'='+round(key.values[field])),...(typeof key.values?.visible==='boolean'?['visible='+(key.values.visible?1:0)]:[])];
 return values.length?Math.trunc(finite(key.id))+'@'+round(key.time)+':'+values.join(',')+(key.ease&&key.ease!=='linear'&&KEY_EASES.includes(key.ease)?',ease='+key.ease:''):'';
}).filter(Boolean).join(' ; ');
export function easeKey(ease,u){
 u=clamp(u,0,1);
 switch(ease){case 'in':return u*u;case 'out':return 1-(1-u)*(1-u);case 'inOut':return u*u*(3-2*u);case 'step':return u>=1?1:0;default:return u}
}
/** Values of one object at this time: {field:value}. A field holds its first key before it and its last key after it. */
export function sampleKeys(keys,id,time){
 const own=(Array.isArray(keys)?keys:[]).filter(key=>key.id===id),out={};
 for(const field of [...KEY_FIELDS,'visible']){
  const list=own.filter(key=>key.values[field]!==undefined);if(!list.length)continue;
  if(time<=list[0].time){out[field]=list[0].values[field];continue}
  const last=list.at(-1);if(time>=last.time){out[field]=last.values[field];continue}
  let index=0;while(list[index+1].time<=time)index++;
  const a=list[index],b=list[index+1];
  if(field==='visible'){out[field]=a.values[field];continue}
  const u=easeKey(b.ease,(time-a.time)/Math.max(1e-6,b.time-a.time));
  out[field]=a.values[field]+(b.values[field]-a.values[field])*u;
 }
 return out;
}
/** Poses every keyed object at this time. Returns the objects it touched. */
export function applyDirectorKeys(entities,keys,time,{before}={}){
 const touched=[];
 for(const id of new Set((Array.isArray(keys)?keys:[]).map(key=>key.id))){
  const object=(Array.isArray(entities)?entities:[]).find(entity=>entity?.id===id);if(!object)continue;
  before?.(object);Object.assign(object,sampleKeys(keys,id,time));touched.push(object);
 }
 return touched;
}
/** A key holding the object's current transform (and visibility), ready to add to the track. */
export function captureKey(object,time,{mode='2d',ease='inOut'}={}){
 const fields=mode==='3d'?['x','y','elevation3d','rotation','rotationX3d','rotationZ3d']:['x','y','rotation'],values={};
 for(const field of fields)values[field]=round(object?.[field]);
 values.visible=object?.visible!==false;
 return {id:object.id,time:round(time),ease,values};
}

// Camera shake ---------------------------------------------------------------
const shakePart=new RegExp('^\\s*'+num+'\\s*-\\s*'+num+'\\s*:\\s*'+num+'\\s*$');
export const MAX_SHAKE=2;
export function parseShakeTrack(text){
 return String(text??'').split(';').slice(0,64).map(part=>{
  const match=shakePart.exec(part);
  return match&&Number(match[2])>=Number(match[1])&&Number(match[3])>0?{start:Number(match[1]),end:Number(match[2]),amplitude:Math.min(MAX_SHAKE,Number(match[3]))}:null;
 }).filter(Boolean);
}
export const formatShake=list=>list.slice().sort((a,b)=>a.start-b.start).map(clip=>round(clip.start)+'-'+round(Math.max(clip.start,clip.end))+':'+round(clamp(finite(clip.amplitude),.01,MAX_SHAKE))).join(' ; ');
/** Shake amplitude in metres at this time; each clip swells in and dies out over 0.15 s. */
export function shakeAt(clips,time){
 let amplitude=0;
 for(const clip of Array.isArray(clips)?clips:[]){
  if(time<clip.start||time>clip.end)continue;
  const ramp=Math.min(.15,(clip.end-clip.start)/2)||1e-6,envelope=clamp(Math.min(time-clip.start,clip.end-time)/ramp,0,1);
  amplitude=Math.max(amplitude,clip.amplitude*envelope);
 }
 return amplitude;
}
/** Moves a camera pose sideways and up by a bounded wobble; the look direction is kept. */
export function shakeCameraPose3d(pose,amplitude,seconds){
 if(!pose?.eye||!(amplitude>0))return pose;
 const t=finite(seconds),a=Math.min(MAX_SHAKE,amplitude);
 const sx=(Math.sin(t*37.1)+Math.sin(t*61.7+1.3)*.6)/1.6*a,sy=(Math.sin(t*43.3+2.1)+Math.sin(t*71.9+.4)*.6)/1.6*a;
 const right=pose.right||[1,0,0],up=pose.up||[0,1,0];
 return {...pose,eye:pose.eye.map((value,i)=>value+right[i]*sx+up[i]*sy)};
}

export function inspectDirectorTracks(config){
 const errors=[],parts=text=>String(text??'').split(';').filter(part=>part.trim()).length;
 if(parts(config?.subtitles)!==parseSubtitleTrack(config?.subtitles).length)errors.push('Piste de sous-titres : format « début-fin:Qui|Texte », séparés par « ; ».');
 if(parts(config?.keys)!==parseKeyTrack(config?.keys).length)errors.push('Piste de clés : format « ID@temps:x=…,y=…,ease=inOut », séparées par « ; ».');
 if(parts(config?.shake)!==parseShakeTrack(config?.shake).length)errors.push('Piste de tremblement : format « début-fin:amplitude en mètres », séparés par « ; ».');
 return errors;
}
