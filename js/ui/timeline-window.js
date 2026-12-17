// Timeline window (Unity: Window › Sequencing › Timeline), docked next to
// Project / Console / Animation. It edits the selected Playable Director:
// signal markers, Cinemachine camera clips and activation clips can be moved,
// resized, added and removed; Spline Animate paths started by the Director's
// signals appear as read-only animation tracks. Scrubbing previews the time in
// the Scene view (paths, activation, camera shot) and the scene is restored as
// soon as the preview stops — before any other edit, save or Play.
import {state,notify,select} from '../core/state.js';
import {record} from '../core/history.js';
import {workspace} from '../core/workspaces.js';
import {directorTracks,directorDuration,formatSignals,formatClips,formatSubtitles,formatKeys,formatShake,timelinePreview} from '../core/timeline-preview.js';
import {captureKey,KEY_EASES,KEY_EASE_LABELS,MAX_KEYS,MAX_SUBTITLES} from '../core/director-tracks.js';
import {directorState} from '../core/unity-standard-components.js';
import {addObjectComponent} from '../core/component-definitions.js';
import {openUnityContextMenu} from './unity-menubar.js';

const HEADER=176,SNAP=.05;
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e};
const fmt=t=>(Math.round(t*100)/100).toFixed(2);
const capture=(node,e)=>{try{capture(node,e)}catch{/* synthetic or finished pointer */}};
const snap=(t,free)=>free?t:Math.round(t/SNAP)*SNAP;

let panel=null,visible=false,directorId=0,locked=false,time=0,playing=false,raf=0,last=0;
let picked=null; // {kind:'signal'|'cameras'|'activation'|'subtitles'|'shake'|'keys', index}
let drag=null;
// Double-click actions of the current drawing, resolved by the panel (see initTimelineWindow).
let doubles=new Map(),laneDouble=null;

const directors=()=>state.entities.filter(o=>o?.playableDirector);
function currentDirector(){
 const list=directors();
 if(!locked){const sel=state.entities.find(o=>o.id===state.selected.at(-1));if(sel?.playableDirector)directorId=sel.id}
 return list.find(o=>o.id===directorId)||(locked?null:list.length===1?list[0]:null);
}

// Preview ------------------------------------------------------------------
function seek(t){
 const d=currentDirector();if(!d||state.playing)return;
 time=Math.max(0,Math.min(directorDuration(d),t));
 timelinePreview.seek(d,time,state.entities);
 notify();
}
function stopPreview({render=true}={}){
 playing=false;if(raf)cancelAnimationFrame(raf);raf=0;
 if(timelinePreview.active){timelinePreview.stop();if(render)notify()}
}
function tick(now){
 if(!playing)return;const d=currentDirector();if(!d){stopPreview();return}
 const dt=Math.min(.1,(now-last)/1000);last=now;
 const speed=Math.max(.05,Number(d.playableDirector.speed)||1),end=directorDuration(d);
 const next=time+dt*speed;
 if(next>=end){seek(end);playing=false;draw();return}
 seek(next);draw();raf=requestAnimationFrame(tick);
}

// Edits --------------------------------------------------------------------
function commit(director,label,mutate){
 // Restore the authored scene first so the undo snapshot never holds preview poses.
 const wasPreviewing=timelinePreview.active;if(wasPreviewing)timelinePreview.stop();
 mutate(director.playableDirector);
 record('Timeline · '+label);
 if(wasPreviewing)timelinePreview.seek(director,time,state.entities);
 notify();
}
const writers={signal:formatSignals,cameras:formatClips,activation:formatClips,subtitles:formatSubtitles,shake:formatShake,keys:formatKeys};
const writeTrack=(c,kind,list)=>{c[kind==='signal'?'signals':kind]=writers[kind](list)};
function trackList(tracks,kind){return kind==='signal'?tracks.signals.map(s=>({...s})):kind==='keys'?tracks.keys.map(k=>({...k,values:{...k.values}})):tracks[kind].map(({name,...clip})=>clip)}
const kindLabels={cameras:'un plan caméra',activation:'un clip d’activation',subtitles:'un sous-titre',shake:'un tremblement'};

function removePicked(director){
 if(!picked)return;const tracks=directorTracks(director,state.entities),list=trackList(tracks,picked.kind);
 if(!list[picked.index])return;list.splice(picked.index,1);const kind=picked.kind;picked=null;
 commit(director,kind==='signal'?'Supprimer le signal':kind==='keys'?'Supprimer la clé':'Supprimer le clip',c=>writeTrack(c,kind,list));
}
function addSignal(director,at){
 const name=prompt('Nom du signal',`signal:${Math.round(at*10)/10}`);if(!name||!name.trim())return;
 const list=directorTracks(director,state.entities).signals;list.push({time:at,signal:name.trim().slice(0,60)});
 commit(director,'Ajouter un signal',c=>{c.signals=formatSignals(list)});
}
function addClip(director,kind,at,extra){
 const tracks=directorTracks(director,state.entities),list=trackList(tracks,kind),end=Math.min(tracks.duration,at+Math.max(.5,tracks.duration/6));
 list.push({start:at,end,...(typeof extra==='object'?extra:{id:extra})});commit(director,'Ajouter '+kindLabels[kind],c=>writeTrack(c,kind,list));
}
// « Qui|Texte » typed in one box: the part before the bar is the speaker.
const splitLine=value=>{const text=String(value||''),bar=text.indexOf('|');return bar<0?{speaker:'',text:text.trim()}:{speaker:text.slice(0,bar).trim(),text:text.slice(bar+1).trim()}};
const joinLine=line=>(line.speaker?line.speaker+' | ':'')+line.text;
function addSubtitle(director,at){
 if(directorTracks(director,state.entities).subtitles.length>=MAX_SUBTITLES){alert(MAX_SUBTITLES+' sous-titres au plus par Director.');return}
 const typed=prompt('Sous-titre · « Qui | Texte » (le nom est facultatif)','');if(typed==null)return;const line=splitLine(typed);if(!line.text)return;
 addClip(director,'subtitles',at,line);
}
function addShake(director,at){
 const typed=prompt('Tremblement de la caméra · amplitude en mètres (0.05 = léger, 0.3 = fort)','0.1');if(typed==null)return;
 const amplitude=Number(String(typed).replace(',','.'));if(!(amplitude>0&&amplitude<=2)){alert('Amplitude entre 0.01 et 2 m.');return}
 addClip(director,'shake',at,{amplitude});
}
// Keys: the transform of the selected objects, as they are in the authored scene, at the playhead.
function addKeys(director,at){
 const targets=state.entities.filter(o=>state.selected.includes(o.id)&&o!==director);
 if(!targets.length){alert('Sélectionne d’abord dans la Hierarchy l’objet à animer (pas le Director lui-même).');return}
 const list=trackList(directorTracks(director,state.entities),'keys');
 commit(director,'Poser une clé',c=>{
  for(const o of targets){const key=captureKey(o,at,{mode:workspace.mode}),same=list.findIndex(k=>k.id===o.id&&Math.abs(k.time-key.time)<.005);if(same>=0){key.ease=list[same].ease;list[same]=key}else list.push(key)}
  if(list.length>MAX_KEYS){alert(MAX_KEYS+' clés au plus par Director.');return}
  c.keys=formatKeys(list);
 });
}
function cameraMenu(director,x,y,at){
 const cams=state.entities.filter(o=>o.sceneCamera3d);
 const items=cams.length?cams.map(cam=>({label:String(cam.name||'Camera #'+cam.id),enabled:()=>true,run:()=>addClip(director,'cameras',at,cam.id)})):[{label:'Aucune Camera dans la scène',enabled:()=>false,run:()=>{}}];
 openUnityContextMenu(x,y,items,'Ajouter un plan caméra');
}
function activationMenu(director,x,y,at){
 const sel=state.entities.filter(o=>state.selected.includes(o.id)&&o!==director);
 const items=sel.length?sel.map(o=>({label:'Ajouter « '+String(o.name||'#'+o.id)+' »',enabled:()=>true,run:()=>addClip(director,'activation',at,o.id)})):[{label:'Sélectionne d’abord un objet dans la Hierarchy',enabled:()=>false,run:()=>{}}];
 openUnityContextMenu(x,y,items,'Ajouter un clip d’activation');
}

// Rendering ----------------------------------------------------------------
function emptyState(message,withCreate){
 const box=el('div','tl-empty');box.append(el('p',null,message));
 if(withCreate){
  const owner=state.entities.find(o=>o.id===state.selected.at(-1));
  const b=el('button',null,'Créer un Playable Director sur « '+String(owner?.name||'')+' »');b.type='button';
  b.onclick=()=>{if(owner&&addObjectComponent(owner,'playableDirector',workspace.mode)){directorId=owner.id;record('Timeline · Créer un Director');notify()}};
  box.append(b);
 }
 return box;
}

function draw(){
 if(!panel||!visible)return;
 const d=currentDirector();
 panel.replaceChildren();doubles=new Map();laneDouble=null;
 const bar=el('div','tl-toolbar');panel.append(bar);
 // Director picker + lock (Unity locks the window to one Director).
 const pick=el('select');pick.setAttribute('aria-label','Playable Director');
 const list=directors();
 pick.append(new Option(list.length?'— Director —':'Aucun Director',''));
 for(const o of list)pick.append(new Option(String(o.name||'Director #'+o.id),String(o.id)));
 pick.value=d?String(d.id):'';pick.disabled=!list.length;
 pick.onchange=()=>{stopPreview({render:false});directorId=Number(pick.value)||0;locked=!!directorId;time=0;picked=null;draw();notify()};
 const lock=el('button','tl-lock',locked?'🔒':'🔓');lock.type='button';lock.title=locked?'Déverrouiller : suivre la sélection':'Verrouiller sur ce Director';lock.setAttribute('aria-pressed',String(locked));
 lock.onclick=()=>{locked=!locked;if(locked&&d)directorId=d.id;draw()};
 bar.append(pick,lock);
 if(!d){
  const sel=state.entities.find(o=>o.id===state.selected.at(-1));
  panel.append(state.playing?emptyState('Aucun Director suivi pendant le Play.',false):emptyState(sel?'Pour créer une Timeline, ajoute un Playable Director au GameObject sélectionné.':'Sélectionne un GameObject avec un Playable Director pour éditer sa Timeline.',!!sel));
  return;
 }
 const tracks=directorTracks(d,state.entities),duration=tracks.duration;
 const live=state.playing?directorState(d):null;
 const shown=live?Math.min(duration,Number(live.time)||0):time;
 const editable=!state.playing;
 const start=el('button',null,'⏮');start.type='button';start.title='Début';start.disabled=!editable;start.onclick=()=>{playing=false;seek(0);draw()};
 const play=el('button',null,playing?'❚❚':'▶');play.type='button';play.title=playing?'Pause de l’aperçu':'Lire l’aperçu dans la Scene';play.disabled=!editable;
 play.onclick=()=>{if(playing){playing=false;draw();return}if(time>=duration-1e-3)time=0;playing=true;last=performance.now();seek(time);draw();raf=requestAnimationFrame(tick)};
 const stop=el('button',null,'■');stop.type='button';stop.title='Arrêter l’aperçu et rétablir la scène';stop.disabled=!editable||!timelinePreview.active;stop.onclick=()=>{stopPreview();time=0;draw()};
 const clock=el('span','tl-clock',fmt(shown)+' / '+fmt(duration)+' s');
 const dur=el('label','tl-duration','Durée ');const durIn=el('input');durIn.type='number';durIn.min='.1';durIn.max='600';durIn.step='.1';durIn.value=fmt(duration);durIn.disabled=!editable;
 durIn.onchange=()=>{const v=Number(durIn.value);if(!(v>=.1&&v<=600)){durIn.value=fmt(duration);return}commit(d,'Durée',c=>{c.duration=Math.round(v*100)/100});time=Math.min(time,v);draw()};
 dur.append(durIn);
 const addSig=el('button',null,'＋ Signal');addSig.type='button';addSig.title='Ajouter un signal à la tête de lecture';addSig.disabled=!editable;addSig.onclick=()=>addSignal(d,snap(time));
 const addKey=el('button',null,'＋ Clé');addKey.type='button';addKey.title='Poser une clé : enregistre la position, la rotation et la visibilité des objets sélectionnés à la tête de lecture';addKey.disabled=!editable;addKey.onclick=()=>{addKeys(d,snap(time));draw()};
 bar.append(start,play,stop,clock,dur,addSig,addKey);
 if(state.playing)bar.append(el('span','tl-status','Play · lecture seule'));
 else if(timelinePreview.active)bar.append(el('span','tl-status tl-previewing','Aperçu · la scène sera rétablie'));
 if(editable&&timelinePreview.subtitle)bar.append(el('span','tl-status tl-subtitle-now','💬 '+(timelinePreview.subtitle.speaker?timelinePreview.subtitle.speaker+' : ':'')+timelinePreview.subtitle.text));

 const body=el('div','tl-body');panel.append(body);
 const width=Math.max(240,(panel.clientWidth||900)-HEADER-18),pps=width/duration;
 const x=t=>t*pps,tAt=clientX=>{const r=lanesBox.getBoundingClientRect();return Math.max(0,Math.min(duration,(clientX-r.left)/pps))};
 const heads=el('div','tl-heads'),lanesBox=el('div','tl-lanes');lanesBox.style.width=width+'px';body.append(heads,lanesBox);
 // Ruler
 heads.append(el('div','tl-head tl-ruler-head',''));
 const ruler=el('div','tl-ruler');lanesBox.append(ruler);
 const step=[.1,.25,.5,1,2,5,10,30,60].find(s=>s*pps>=48)||60;
 for(let t=0;t<=duration+1e-6;t+=step){const tick=el('span','tl-tick',(Math.round(t*100)/100)+'s');tick.style.left=x(t)+'px';ruler.append(tick)}
 const scrub=e=>{if(!editable)return;playing=false;seek(snap(tAt(e.clientX),e.shiftKey));draw()};
 ruler.onpointerdown=e=>{scrub(e);capture(ruler,e);ruler.onpointermove=m=>{if(m.buttons&1)scrub(m)};ruler.onpointerup=()=>{ruler.onpointermove=null}};
 // Tracks
 const row=(label,cls,kind)=>{
  const h=el('div','tl-head '+cls,label);heads.append(h);
  const lane=el('div','tl-lane '+cls);lane.dataset.track=kind||'';lanesBox.append(lane);return lane;
 };
 const sigLane=row('◆ Signaux','tl-signal','signal');
 tracks.signals.forEach((m,i)=>{
  const k=el('button','tl-marker');k.type='button';k.style.left=x(m.time)+'px';k.title=fmt(m.time)+' s · '+m.signal;k.setAttribute('aria-label','Signal '+m.signal+' à '+fmt(m.time)+' s');
  k.append(el('span','tl-marker-label',m.signal));
  if(picked?.kind==='signal'&&picked.index===i)k.classList.add('is-picked');
  if(editable){
   k.onpointerdown=e=>{e.stopPropagation();picked={kind:'signal',index:i};drag={kind:'signal',index:i,startX:e.clientX,origin:m.time,moved:false};capture(k,e);
    k.onpointermove=mv=>{if(!drag)return;const dt=(mv.clientX-drag.startX)/pps;if(Math.abs(mv.clientX-drag.startX)>2)drag.moved=true;const t=snap(Math.max(0,Math.min(duration,drag.origin+dt)),mv.shiftKey);k.style.left=x(t)+'px';drag.value=t};
    k.onpointerup=()=>{k.onpointermove=null;const g=drag;drag=null;if(g?.moved&&g.value!=null){const list=trackList(tracks,'signal');list[i].time=g.value;commit(d,'Déplacer le signal',c=>{c.signals=formatSignals(list)})}draw()}};
   k.dataset.double='signal:'+i;doubles.set(k.dataset.double,()=>{const name=prompt('Nom du signal (vide = supprimer)',m.signal);if(name==null)return;const list=trackList(tracks,'signal');if(!name.trim())list.splice(i,1);else list[i].signal=name.trim().slice(0,60);commit(d,'Renommer le signal',c=>{c.signals=formatSignals(list)});draw()});
   k.oncontextmenu=e=>{e.preventDefault();e.stopPropagation();picked={kind:'signal',index:i};openUnityContextMenu(e.clientX,e.clientY,[{label:'Supprimer le signal',enabled:()=>true,run:()=>{removePicked(d);draw()}}],'Signal')};
  }
  sigLane.append(k);
 });
 const clipRow=(label,cls,kind)=>{
  const lane=row(label,cls,kind);
  tracks[kind].forEach((clip,i)=>{
   const b=el('div','tl-clip');b.tabIndex=0;b.style.left=x(clip.start)+'px';b.style.width=Math.max(6,x(clip.end-clip.start))+'px';
   b.title=clip.name+' · '+fmt(clip.start)+' → '+fmt(clip.end)+' s'+(Number.isFinite(clip.blend)?' · fondu d’entrée '+fmt(clip.blend)+' s':'');b.append(el('span','tl-clip-label',clip.name+(clip.blend>0?' ⟋'+fmt(clip.blend)+'s':'')));
   // The blend into a camera shot is drawn as a ramp at the start of its clip.
   if(clip.blend>0){const ramp=el('span','tl-blend');ramp.style.width=Math.min(x(clip.end-clip.start),x(clip.blend))+'px';b.append(ramp)}
   if(picked?.kind===kind&&picked.index===i)b.classList.add('is-picked');
   if(kind==='cameras'&&timelinePreview.cameraId===clip.id&&shown>=clip.start&&shown<=clip.end)b.classList.add('is-live');
   if(state.playing&&shown>=clip.start&&shown<=clip.end)b.classList.add('is-live');
   if(editable){
    b.onpointerdown=e=>{
     e.stopPropagation();picked={kind,index:i};const r=b.getBoundingClientRect(),edge=e.clientX-r.left<7?'start':r.right-e.clientX<7?'end':'move';
     drag={kind,index:i,edge,startX:e.clientX,start:clip.start,end:clip.end,moved:false};capture(b,e);
     b.onpointermove=mv=>{if(!drag)return;const dt=(mv.clientX-drag.startX)/pps;if(Math.abs(mv.clientX-drag.startX)>2)drag.moved=true;let s=drag.start,en=drag.end;
      if(edge==='move'){const len=en-s;s=snap(Math.max(0,Math.min(duration-len,s+dt)),mv.shiftKey);en=s+len}
      else if(edge==='start')s=snap(Math.max(0,Math.min(en-.05,s+dt)),mv.shiftKey);
      else en=snap(Math.max(s+.05,Math.min(duration,en+dt)),mv.shiftKey);
      b.style.left=x(s)+'px';b.style.width=Math.max(6,x(en-s))+'px';drag.value={start:s,end:en}};
     b.onpointerup=()=>{b.onpointermove=null;const g=drag;drag=null;if(g?.moved&&g.value){const list=trackList(tracks,kind);Object.assign(list[i],g.value);commit(d,edge==='move'?'Déplacer le clip':'Redimensionner le clip',c=>writeTrack(c,kind,list))}draw()};
    };
    const edit=(label,change)=>{const list=trackList(tracks,kind);if(change(list[i])===false)return;commit(d,label,c=>writeTrack(c,kind,list));draw()};
    const editText=()=>{const typed=prompt('Sous-titre · « Qui | Texte »',joinLine(clip));if(typed==null)return;const line=splitLine(typed);if(!line.text)return;edit('Modifier le sous-titre',item=>{Object.assign(item,line)})};
    const editShake=()=>{const typed=prompt('Amplitude en mètres (0.05 = léger, 0.3 = fort)',String(clip.amplitude));if(typed==null)return;const amplitude=Number(String(typed).replace(',','.'));if(!(amplitude>0&&amplitude<=2)){alert('Amplitude entre 0.01 et 2 m.');return}edit('Amplitude du tremblement',item=>{item.amplitude=amplitude})};
    const editBlend=()=>{const typed=prompt('Fondu d’entrée vers ce plan · secondes (0 = coupe franche, vide = réglage de la caméra)',Number.isFinite(clip.blend)?String(clip.blend):'');if(typed==null)return;
     if(!typed.trim()){edit('Fondu du plan',item=>{delete item.blend});return}const blend=Number(typed.replace(',','.'));if(!(blend>=0&&blend<=5)){alert('Fondu entre 0 et 5 s.');return}edit('Fondu du plan',item=>{item.blend=blend})};
    b.dataset.double=kind+':'+i;doubles.set(b.dataset.double,()=>{if(kind==='subtitles')editText();else if(kind==='shake')editShake();else{const target=state.entities.find(o=>o.id===clip.id);if(target)select([target.id])}});
    b.oncontextmenu=e=>{e.preventDefault();e.stopPropagation();picked={kind,index:i};openUnityContextMenu(e.clientX,e.clientY,[
     ...(kind==='subtitles'?[{label:'Modifier le texte…',enabled:()=>true,run:editText}]:kind==='shake'?[{label:'Amplitude…',enabled:()=>true,run:editShake}]:[{label:'Sélectionner « '+clip.name+' »',enabled:()=>state.entities.some(o=>o.id===clip.id),run:()=>select([clip.id])}]),
     ...(kind==='cameras'?[{label:'Fondu d’entrée…',enabled:()=>true,run:editBlend}]:[]),
     {label:'Supprimer le clip',enabled:()=>true,run:()=>{removePicked(d);draw()}}],'Clip')};
   }
   lane.append(b);
  });
  return lane;
 };
 const camLane=clipRow('🎥 Cinemachine','tl-camera','cameras');
 const actLane=clipRow('● Activation','tl-activation','activation');
 const subLane=clipRow('💬 Sous-titres','tl-subtitles','subtitles');
 const shakeLane=clipRow('〰 Tremblement','tl-shake','shake');
 // One lane per keyed object: a diamond per key, draggable in time.
 for(const target of tracks.keyed){
  const lane=row('◇ '+target.name,'tl-keys'+(target.missing?' tl-missing':''),'keys');lane.title=target.missing?'Objet #'+target.id+' introuvable : ces clés sont ignorées':'Clés de « '+target.name+' » · double-clic sur une clé : aller à ce temps';
  if(editable)lane.onpointerdown=e=>{if(e.target!==lane)return;picked=null;scrub(e)};
  tracks.keys.forEach((key,i)=>{
   if(key.id!==target.id)return;
   const k=el('button','tl-marker tl-key');k.type='button';k.style.left=x(Math.min(duration,key.time))+'px';
   k.title=fmt(key.time)+' s · '+KEY_EASE_LABELS[key.ease]+' · '+Object.keys(key.values).join(', ');k.setAttribute('aria-label','Clé de '+target.name+' à '+fmt(key.time)+' s');
   if(picked?.kind==='keys'&&picked.index===i)k.classList.add('is-picked');
   if(key.time>duration)k.classList.add('tl-overflow');
   if(editable){
    k.onpointerdown=e=>{e.stopPropagation();picked={kind:'keys',index:i};drag={kind:'keys',index:i,startX:e.clientX,origin:key.time,moved:false};capture(k,e);
     k.onpointermove=mv=>{if(!drag)return;if(Math.abs(mv.clientX-drag.startX)>2)drag.moved=true;const t=snap(Math.max(0,Math.min(duration,drag.origin+(mv.clientX-drag.startX)/pps)),mv.shiftKey);k.style.left=x(t)+'px';drag.value=t};
     k.onpointerup=()=>{k.onpointermove=null;const g=drag;drag=null;if(g?.moved&&g.value!=null){const list=trackList(tracks,'keys');list[i].time=g.value;picked=null;commit(d,'Déplacer la clé',c=>{c.keys=formatKeys(list)})}draw()}};
    k.dataset.double='keys:'+i;doubles.set(k.dataset.double,()=>{playing=false;seek(key.time);draw()});
    k.oncontextmenu=e=>{e.preventDefault();e.stopPropagation();picked={kind:'keys',index:i};const object=state.entities.find(o=>o.id===key.id);openUnityContextMenu(e.clientX,e.clientY,[
     ...KEY_EASES.map(ease=>({label:(key.ease===ease?'✓ ':'')+'Arrivée sur cette clé · '+KEY_EASE_LABELS[ease],enabled:()=>true,run:()=>{const list=trackList(tracks,'keys');list[i].ease=ease;commit(d,'Courbe de la clé',c=>{c.keys=formatKeys(list)});draw()}})),
     {label:'Remplacer par la pose actuelle de l’objet',enabled:()=>!!object,run:()=>{const list=trackList(tracks,'keys');commit(d,'Mettre à jour la clé',c=>{list[i]={...captureKey(object,key.time,{mode:workspace.mode}),ease:key.ease};c.keys=formatKeys(list)});draw()}},
     {label:'Sélectionner « '+target.name+' »',enabled:()=>!!object,run:()=>select([key.id])},
     {label:'Supprimer la clé',enabled:()=>true,run:()=>{removePicked(d);draw()}}],'Clé')};
   }
   lane.append(k);
  });
 }
 for(const s of tracks.splines){
  const lane=row('↝ '+s.name,'tl-spline','');lane.title='Spline Animate · démarre sur « '+(s.signal||'Play On Awake')+' »';
  const end=Number.isFinite(s.end)?Math.min(duration,s.end):duration;
  const b=el('div','tl-clip tl-clip-readonly');b.style.left=x(Math.min(duration,s.start))+'px';b.style.width=Math.max(6,x(Math.max(0,end-s.start)))+'px';
  b.append(el('span','tl-clip-label',(s.signal?s.signal+' · ':'')+fmt(s.length/s.speed)+' s'));b.title='Double-clic : sélectionner « '+s.name+' »';
  b.ondblclick=()=>select([s.id]);
  if(Number.isFinite(s.end)&&s.end>duration)b.classList.add('tl-overflow');
  lane.append(b);
 }
 if(editable){
  const laneClick=(lane,kind)=>{
   lane.onpointerdown=e=>{if(e.target!==lane)return;picked=null;scrub(e)};
  };
  laneDouble=(kind,e)=>{const at=snap(tAt(e.clientX),e.shiftKey);if(kind==='signal')addSignal(d,at);else if(kind==='cameras')cameraMenu(d,e.clientX,e.clientY,at);else if(kind==='activation')activationMenu(d,e.clientX,e.clientY,at);else if(kind==='subtitles')addSubtitle(d,at);else if(kind==='shake')addShake(d,at);draw()};
  laneClick(sigLane,'signal');laneClick(camLane,'cameras');laneClick(actLane,'activation');laneClick(subLane,'subtitles');laneClick(shakeLane,'shake');
 }
 // Playhead over every lane.
 const head=el('div','tl-playhead');head.style.left=x(shown)+'px';lanesBox.append(head);
 const hint=el('p','tl-hint',editable?'Glisser : déplacer · bords d’un clip : redimensionner · Maj : sans magnétisme · double-clic sur une piste : ajouter · clic droit : options (fondu, courbe, texte) · ＋ Clé : enregistrer la pose des objets sélectionnés · Suppr : supprimer':'Lecture du Director en cours (Play).');
 panel.append(hint);
}

export function initTimelineWindow(host){
 panel=host;panel.classList.add('timeline-window');panel.tabIndex=-1;
 document.addEventListener('warlike:bottom-tab',e=>{const show=Array.isArray(e.detail?.visible)?e.detail.visible.includes('timeline'):e.detail?.tab==='timeline';if(!show&&visible)stopPreview();visible=show;if(show)draw()});
 document.addEventListener('warlike:change',()=>{if(visible&&!drag)draw()});
 // A press redraws the Timeline, so the browser never sees two clicks on the same element and
 // sends no « dblclick ». Two presses at the same place within 400 ms are a double-click here.
 let lastPress={time:0,x:0,y:0};
 panel.addEventListener('pointerdown',e=>{
  if(e.button!==0)return;
  const twice=e.timeStamp-lastPress.time<400&&Math.hypot(e.clientX-lastPress.x,e.clientY-lastPress.y)<5;
  lastPress=twice?{time:0,x:0,y:0}:{time:e.timeStamp,x:e.clientX,y:e.clientY};
  if(!twice||state.playing)return;
  const under=e.target instanceof Element?e.target:null;if(!under)return;
  const item=under.closest('[data-double]'),lane=!item&&under.classList.contains('tl-lane')&&under.dataset.track&&under.dataset.track!=='keys'?under:null;
  if(!item&&!lane)return;
  e.preventDefault();e.stopPropagation();
  if(item)doubles.get(item.dataset.double)?.();else laneDouble?.(lane.dataset.track,e);
 },true);

 // Any action outside the Timeline restores the authored scene first, so an edit,
 // a save, an undo or Play never sees the preview poses.
 const guard=e=>{if(!timelinePreview.active||!panel)return;const t=e.target;if(t&&(panel.contains(t)||t.closest?.('.unity-context-host')))return;stopPreview()};
 document.addEventListener('pointerdown',guard,true);
 document.addEventListener('keydown',e=>{
  if(visible&&panel.contains(document.activeElement)&&(e.key==='Delete'||e.key==='Backspace')&&picked&&!state.playing&&!/^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement.tagName)){e.preventDefault();const d=currentDirector();if(d){removePicked(d);draw()}return}
  guard(e);
 },true);
 // The playhead follows a playing Director in Play mode.
 const follow=()=>{if(visible&&state.playing&&currentDirector())draw();setTimeout(follow,120)};follow();
 if(typeof ResizeObserver==='function')new ResizeObserver(()=>{if(visible&&!drag)draw()}).observe(panel);
}
export const timelineWindowState=()=>({visible,directorId,locked,time,playing,previewing:timelinePreview.active});
