// Discreet performance counter of the Scene and Game views (Affichage › Statistiques).
// It reuses the runtime profiler: Play starts and stops its own capture as before; in the editor
// the counter keeps a capture running only while it is shown. Frames recorded in the editor have
// the phase « editor », so the Play report (F7 profiler) never mixes them. No project data is written.
import {runtimeProfiler,startProfiler,stopProfiler} from '../core/runtime-profiler.js';
import {state} from '../core/state.js';
import {view3d} from '../core/viewport-3d-shared.js';
import {editorPacing,editorPacer} from '../core/frame-pacing.js';
import {PERF_COUNTER_KEY,perfCounterStats,formatPerfCounter} from '../core/perf-counter.js';

export function initPerfCounter(){
 if(document.getElementById('perfCounter'))return;
 const viewport=document.getElementById('viewport');if(!viewport)return;
 const box=document.createElement('div');box.id='perfCounter';box.className='perf-counter';box.hidden=true;
 box.setAttribute('role','status');box.setAttribute('aria-live','off');box.setAttribute('aria-label','Compteur de performances');
 const lines=[0,1,2].map(()=>box.appendChild(document.createElement('span')));
 viewport.append(box);
 const label=document.createElement('label');label.className='lighting-control perf-counter-toggle';label.title='Afficher FPS, temps d’image, triangles, draw calls et objets visibles dans les vues Scene et Game';
 const toggle=document.createElement('input');toggle.type='checkbox';toggle.id='perfCounterToggle';
 label.append(toggle,document.createTextNode(' Statistiques'));
 // The « Affichage » menu of the Scene header (the reference layout moves its items into its own menu).
 const place=()=>{if(label.isConnected)return;(document.querySelector('.reference-scene-options')||document.querySelector('.scene-view-options-menu'))?.append(label)};place();
 let shown=false,ours=false,last=0,rafFrames=[],previous=null;
 try{shown=localStorage.getItem(PERF_COUNTER_KEY)==='1'}catch{}
 const apply=()=>{toggle.checked=shown;box.hidden=!shown;if(!shown&&ours&&!state.playing&&runtimeProfiler.enabled)stopProfiler();if(!shown)ours=false;last=0};
 toggle.addEventListener('change',()=>{shown=toggle.checked;try{localStorage.setItem(PERF_COUNTER_KEY,shown?'1':'0')}catch{}apply()});
 apply();
 const tick=now=>{
  requestAnimationFrame(tick);place();
  if(!shown)return;
  // Browser frames, for the 2D view (the profiler records 3D images only).
  if(previous!=null){rafFrames.push({frameMs:now-previous});if(rafFrames.length>120)rafFrames.shift()}previous=now;
  if(state.playing)ours=false;// Play owns the capture (play-session starts and stops it).
  else if(!runtimeProfiler.enabled){startProfiler();ours=true}
  if(now-last<500)return;last=now;
  const frames=runtimeProfiler.recent(120),fresh=frames.length&&now-frames.at(-1).timestamp<1000&&view3d.enabled;
  const stats=fresh?perfCounterStats(frames,{cull:view3d.lastCullStats}):perfCounterStats(rafFrames);
  const idle=!state.playing&&editorPacing.enabled&&editorPacer.quiet(now)&&stats.frameMs>=90;
  formatPerfCounter(stats,{idle}).forEach((text,i)=>{if(lines[i].textContent!==text)lines[i].textContent=text});
  box.dataset.source=fresh?'3d':'browser';
 };
 requestAnimationFrame(tick);
}
initPerfCounter();
