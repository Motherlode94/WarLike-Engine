// In-game benchmark of the player page, on the scene the editor hands over: play.html?game=<name>&live=1&bench=1.
// The diagnostic page (diagnostic.html) measures the parts of the engine on small test scenes; this
// one starts the real game — same runtime, same renderer, same scene as « Tester » in the editor —
// lets it run, and counts the pace it really reaches: images per second, time between two images,
// script time of the render pass (from the profiler of the engine, F7).
// 2D, as a player gets it (the default): the game starts with its atmosphere, and
//   · the whole atmosphere is measured, the engine left to itself (it compares its
//     post-processing paths and keeps one);
//   · the scene alone (Sky, Weather and Volume switched off while it runs);
//   · the layers of the page: everything, then with one part taken away at a time — what still keeps
//     that path from the pace of the screen;
//   · the canvas path with everything; the scene alone a last time.
// 2D, &start=clean: the game is started with its Sky, Weather and Volume switched off — its canvas
// has never seen them — and each part of the atmosphere is switched on alone (sky, cloud veil, fog,
// vignette, grade, bloom), measured, switched off, and the scene alone is measured again; then the
// whole atmosphere, and the canvas path with one part taken away at a time.
// 2D, &start=matrix: several ways of starting the game, each on a page loaded afresh (the address carries the
// lines already measured): how long the atmosphere is held back, the sky first, the layers of the page from the
// first image, no post-processing — and after each start, the whole atmosphere then the scene alone. For a
// browser that settles, at the start, on how it will draw a canvas for the whole session.
// 3D: the scene as it is.
// Nothing is read back from the canvas and nothing is stored. The hero is left standing. The scene
// has its own settings back at the end.
// A tool of the site, at its root like diagnostic.js, loaded only when the address asks for it: not
// shipped with exported games.
import {state} from './js/core/state.js';
import {usePost2dPath,resetPost2dTrial,post2dPath,post2dPathUsed} from './js/core/atmosphere-2d.js';
import {postLayersShown2d} from './js/core/post-2d-layers.js';
import {runtimeProfiler,startProfiler} from './js/core/runtime-profiler.js';
import {atmosphereHold2d,setAtmosphereHold2d} from './js/core/atmosphere-hold.js';

const round=(v,p=10)=>Math.round(v*p)/p;
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const quantile=(values,q)=>{if(!values.length)return 0;const sorted=[...values].sort((a,b)=>a-b);return sorted[Math.min(sorted.length-1,Math.ceil(q*sorted.length)-1)]};
// What a list of times between two images says. Pure: tested without a browser.
export function paceOf(gaps){
 const real=gaps.filter(v=>v>0),total=real.reduce((a,b)=>a+b,0);
 if(!real.length||!(total>0))return {fps:0,median:0,p95:0,worst:0,images:0};
 return {fps:round(real.length*1000/total),median:round(quantile(real,.5)),p95:round(quantile(real,.95)),worst:round(Math.max(...real)),images:real.length};
}
export const paceText=p=>p.images?Math.round(p.fps)+' images par seconde · entre deux images : '+p.median+' ms le plus souvent, 95 % sous '+p.p95+' ms, au pire '+p.worst+' ms':'aucune image comptée';
const brief=r=>r.images?Math.round(r.fps)+' images/s'+(r.script!=null?' · script du rendu '+r.script+' ms':''):'aucune image comptée';
const PATHS={canvas:'canvas',layers:'calques de la page',gpu:'carte graphique puis recopie'};
const KEYS=['sky','weather','volume'];

// The starts tried by &start=matrix. hold: images drawn without the atmosphere; first: the only part shown for two
// seconds before the rest; path: a post-processing path forced from the first image; set: settings of the scene.
export const MATRIX=Object.freeze([
 {key:'h45',name:'Retenue de 45 images',hold:45},
 {key:'h300',name:'Retenue de 300 images',hold:300},
 {key:'sky',name:'Retenue de 300 images, le ciel seul deux secondes, puis tout',hold:300,first:'sky'},
 {key:'layers',name:'Retenue de 45 images, calques de la page dès la première image',hold:45,path:'layers'},
 {key:'nopost',name:'Retenue de 45 images, ciel et brouillard sans post-traitement',hold:45,set:{volume:{bloom:false,colorAdjustments:false,whiteBalance:false,vignette:false,chromaticAberration:false,filmGrain:false}}},
 {key:'again',name:'Retenue de 45 images, de nouveau',hold:45}
]);
// The address of a step of the matrix, carrying what the steps before it measured; and the way back. Pure.
export const matrixAddress=(href,step,carried)=>{const address=new URL(href);address.searchParams.set('step',String(step));address.hash='r='+encodeURIComponent(JSON.stringify(carried));return address.href};
export function matrixCarried(hash){try{const value=JSON.parse(decodeURIComponent(String(hash||'').replace(/^#?r=/,'')));const count=v=>Number.isInteger(v)&&v>0?Math.min(v,99):0;return {lines:Array.isArray(value?.lines)?value.lines.filter(l=>typeof l==='string').slice(0,40):[],redone:count(value?.redone),spoiled:count(value?.spoiled)}}catch{return {lines:[],redone:0,spoiled:0}}}
// Before the game starts: notes the atmosphere of a 2D game, to switch its parts off and on later and to put it
// back. clean: also switches it off in the scene the player is about to load, so that its canvas never draws it
// until the benchmark asks. Pure.
// matrix: the step of &start=matrix — its settings go into the scene, its hold and its path are set, and with
// « first » the other parts wait switched off.
export function prepareBench(data,{clean=false,matrix=null}={}){
 const kept=[];if(data?.mode!=='2d')return {kept,clean:false,matrix:null};
 const variant=Number.isInteger(matrix)?MATRIX[matrix]||null:null;
 for(const scene of data.project?.scenes||[])for(const o of scene.entities||[])for(const key of KEYS)if(o&&o[key]&&typeof o[key]==='object'){
  if(variant?.set?.[key])Object.assign(o[key],variant.set[key]);
  kept.push({id:o.id,key,original:structuredClone(o[key])});
  if(clean||variant?.first&&key!==variant.first)o[key].enabled=false;
 }
 if(variant){setAtmosphereHold2d(variant.hold);usePost2dPath(variant.path||'auto')}
 return {kept,clean:!!clean,matrix:variant?matrix:null};
}
// The parts of the atmosphere that can be switched on alone: what each one sets on the components of the scene.
const OFF={bloom:false,colorAdjustments:false,whiteBalance:false,vignette:false,chromaticAberration:false,filmGrain:false,fog:false};
export const BENCH_PARTS=Object.freeze([
 {key:'sky',name:'Ciel seul',set:{sky:{}}},
 {key:'clouds',name:'Voile des nuages seul',set:{weather:{type:'cloudy',intensity:.6,auto:false,transition:.1}}},
 {key:'fog',name:'Brouillard seul',set:{volume:{...OFF,fog:true}}},
 {key:'vignette',name:'Vignette seule (chemin canvas)',set:{volume:{...OFF,vignette:true}}},
 {key:'grade',name:'Étalonnage seul (chemin canvas)',set:{volume:{...OFF,colorAdjustments:true}}},
 {key:'bloom',name:'Bloom seul (chemin canvas)',set:{volume:{...OFF,bloom:true}}}
]);
// What each part is when it is the only one taken away from the whole atmosphere.
export const BENCH_DROPS=Object.freeze([
 {key:'sky',name:'sans le ciel',drop:{sky:{enabled:false}}},
 {key:'fog',name:'sans le brouillard',drop:{volume:{fog:false}}},
 {key:'bloom',name:'sans le bloom',drop:{volume:{bloom:false}}},
 {key:'grade',name:'sans l’étalonnage',drop:{volume:{colorAdjustments:false}}},
 {key:'vignette',name:'sans la vignette',drop:{volume:{vignette:false}}}
]);
// Applies a setting: null switches everything off, 'all' gives the scene its own settings back, a part switches
// its components on with its values and the others off, a drop keeps everything but what it takes away.
export function setAir(entities,kept,part){
 for(const {id,key,original} of kept){
  const component=entities.find(o=>o?.id===id)?.[key];if(!component)continue;
  for(const name of Object.keys(component))if(!(name in original))delete component[name];
  Object.assign(component,structuredClone(original));
  if(part==='all')continue;
  if(part?.drop){if(part.drop[key])Object.assign(component,part.drop[key]);continue}
  if(part&&part.set[key])Object.assign(component,part.set[key],{enabled:original.enabled!==false});else component.enabled=false;
 }
}

// Times between two images for a number of seconds, and what the profiler of the engine saw meanwhile.
// dirty: the tab was hidden at some point — a browser slows a hidden tab on purpose, the numbers say nothing.
const watchOnce=seconds=>new Promise(resolve=>{
 const gaps=[];let first=0,last=0,dirty=document.visibilityState!=='visible';const mark=()=>{if(document.visibilityState!=='visible')dirty=true};
 document.addEventListener('visibilitychange',mark);startProfiler();
 const tick=now=>{if(!first)first=now;else gaps.push(now-last);last=now;if(now-first<seconds*1000)requestAnimationFrame(tick);else{document.removeEventListener('visibilitychange',mark);const report=runtimeProfiler.report(),render=report.stages?.render2d||report.stages?.render3d;resolve({...paceOf(gaps),script:render?.calls?round(render.inclusiveMs/render.calls):null,dirty})}};
 requestAnimationFrame(tick)});
// A measurement taken while the tab was hidden is made again once the tab is shown, three times at most.
const tab={redone:0,spoiled:0};
const watch=async seconds=>{for(let attempt=0;;attempt++){await visible();const {dirty,...r}=await watchOnce(seconds);if(!dirty)return r;if(attempt>=3){tab.spoiled++;return r}tab.redone++;await wait(500)}};
// What the report says of the tab. Pure.
export const tabText=({redone=0,spoiled=0}={})=>spoiled>0?'masqué pendant la mesure — '+spoiled+' mesure(s) n’ont pas pu être refaites : à refaire, onglet affiché du début à la fin':redone>0?'masqué par moments — les '+redone+' mesure(s) touchées ont été refaites, onglet affiché':'affiché du début à la fin';
const visible=()=>document.visibilityState==='visible'?Promise.resolve():new Promise(resolve=>{const wake=()=>{if(document.visibilityState==='visible'){document.removeEventListener('visibilitychange',wake);resolve()}};document.addEventListener('visibilitychange',wake)});

export async function runBench({game='',mode='2d',handle={kept:[],clean:false,matrix:null}}={}){
 const step=Number.isInteger(handle?.matrix)?handle.matrix:null,variant=step==null?null:MATRIX[step],carried=variant?matrixCarried(location.hash):{lines:[],redone:0,spoiled:0};
 const lines=[...carried.lines],results={},chip=document.createElement('div'),kept=handle?.kept||[],clean=!!handle?.clean;
 tab.redone=carried.redone;tab.spoiled=carried.spoiled;
 chip.id='warlikeBench';chip.setAttribute('role','status');chip.style.cssText='position:fixed;left:12px;bottom:12px;z-index:90;max-width:min(92vw,560px);padding:8px 12px;border-radius:8px;background:#0b1017ee;color:#e6eef8;font:13px/1.4 system-ui,sans-serif;pointer-events:none';
 const say=text=>{chip.textContent='Banc d’essai · '+text+' · garde cet onglet affiché.'};document.body.append(chip);
 const line=(name,detail)=>{lines.push(name+' : '+detail)};
 try{
  say('en attente de l’affichage de l’onglet');await visible();
  // Start the game as a player does: the « Jouer » button of its menu.
  say('démarrage du jeu');
  for(let i=0;i<100&&!state.playing;i++){document.querySelector('.game-menu-card button.bp-primary')?.click();await wait(100)}
  if(!state.playing)throw Error('le jeu n’a pas démarré');
  await wait(1500);
  const canvas=document.getElementById(mode==='3d'?'canvas3d':'canvas'),dpr=Math.min(2,globalThis.devicePixelRatio||1);
  if(!variant||step===0)line('Jeu',game+' · '+mode.toUpperCase()+' · '+state.entities.length+' objets · canvas de '+canvas.width+' × '+canvas.height+' (densité '+round(dpr,100)+') · héros immobile');
  if(variant){
   // One start of the matrix: the atmosphere comes in as this start says, the engine settles, then two measurements.
   say('démarrage '+(step+1)+' sur '+MATRIX.length+', '+variant.name.toLowerCase());
   for(let i=0;i<400&&!atmosphereHold2d().done;i++)await wait(100);
   if(variant.first){await wait(2000);setAir(state.entities,kept,'all')}
   if(variant.path)await wait(2500);else{for(let i=0;i<100&&post2dPath()==='';i++)await wait(100);await wait(500)}
   const path=post2dPath(),whole=await watch(2);setAir(state.entities,kept,null);await wait(600);const alone=await watch(1.5);
   line(variant.name,'toute l’atmosphère '+brief(whole)+' · chemin '+(variant.path?'forcé':'gardé')+' : '+(PATHS[path]||'aucun')+' → scène seule '+brief(alone));
   if(step+1<MATRIX.length){location.replace(matrixAddress(location.href,step+1,{lines,redone:tab.redone,spoiled:tab.spoiled}));await new Promise(()=>{})}
  }else if(mode==='2d'){
   for(let i=0;i<100&&!atmosphereHold2d().done;i++)await wait(100);
   const count=key=>kept.filter(k=>k.key===key).length,held=atmosphereHold2d();
   line('Atmosphère de la scène',kept.length?count('sky')+' Sky · '+count('weather')+' Weather · '+count('volume')+' Volume'+(clean?', coupés avant la première image':', dessinés comme pour un joueur (le moteur les a retenus pendant les '+held.frames+' premières images)'):'aucune');
   if(clean){
    const total=BENCH_PARTS.length+BENCH_DROPS.length+5;let step=0;
    const alone=async(key,seconds=1.2)=>{setAir(state.entities,kept,null);usePost2dPath('canvas');await wait(400);return results[key]=await watch(seconds)};
    // The scene alone, on a canvas that has never drawn the atmosphere.
    say('mesure '+(++step)+' sur '+total+', la scène seule');const first=await alone('first',1.6);
    line('Scène seule, canvas où l’atmosphère n’a jamais été dessinée',brief(first));
    // Each part alone, then the scene alone again.
    for(const part of BENCH_PARTS){
     say('mesure '+(++step)+' sur '+total+', '+part.name.toLowerCase());setAir(state.entities,kept,part);usePost2dPath('canvas');await wait(600);
     const withPart=results[part.key]=await watch(1.6),after=await alone(part.key+'After');
     line(part.name,brief(withPart)+' → puis scène seule : '+brief(after));
    }
    // The whole atmosphere of the scene: the engine left to itself, then the layers of the page.
    say('mesure '+(++step)+' sur '+total+', toute l’atmosphère, le moteur laissé à lui-même');setAir(state.entities,kept,'all');resetPost2dTrial();usePost2dPath('auto');
    for(let i=0;i<120&&post2dPath()==='';i++)await wait(100);
    const keptPath=post2dPath();results.auto={...await watch(2.5),kept:keptPath};
    line('Toute l’atmosphère, moteur laissé à lui-même',paceText(results.auto)+' · script du rendu '+results.auto.script+' ms · chemin gardé : '+(PATHS[keptPath]||'aucune comparaison (rien à post-traiter, ou comparaison inachevée)'));
    say('mesure '+(++step)+' sur '+total+', toute l’atmosphère, calques de la page');usePost2dPath('layers');await wait(1000);
    const shown=postLayersShown2d(canvas);results.layers={...await watch(2),layersShown:shown};
    line('Toute l’atmosphère, calques de la page'+(shown?'':' (calques non affichés : cette image garde un autre chemin)'),brief(results.layers));
    // On the canvas path (the reference): everything, then everything but one part.
    say('mesure '+(++step)+' sur '+total+', toute l’atmosphère, chemin canvas');setAir(state.entities,kept,'all');usePost2dPath('canvas');await wait(700);results.canvas=await watch(1.6);
    line('Toute l’atmosphère, chemin canvas',brief(results.canvas));
    const without=[];
    for(const drop of BENCH_DROPS){say('mesure '+(++step)+' sur '+total+', toute l’atmosphère '+drop.name);setAir(state.entities,kept,drop);usePost2dPath('canvas');await wait(600);const r=results['no'+drop.key[0].toUpperCase()+drop.key.slice(1)]=await watch(1.6);without.push(drop.name+' '+brief(r))}
    line('Toute l’atmosphère moins une partie (chemin canvas)',without.join(' · '));
    say('mesure '+(++step)+' sur '+total+', la scène seule, à la fin');const last=await alone('last',1.6);
    line('Scène seule, à la fin',brief(last));
    setAir(state.entities,kept,'all');usePost2dPath('auto');
   }else{
    const drops=BENCH_DROPS,total=drops.length+5;let step=0;
    const alone=async key=>{setAir(state.entities,kept,null);usePost2dPath('canvas');await wait(500);return results[key]=await watch(1.6)};
    // As a player gets it: the game has started with its atmosphere, the engine compares its paths and keeps one.
    say('mesure '+(++step)+' sur '+total+', le jeu tel qu’un joueur l’a');
    for(let i=0;i<300&&post2dPath()==='';i++)await wait(100);
    const keptPath=post2dPath();results.auto={...await watch(3),kept:keptPath};
    line('Toute l’atmosphère, moteur laissé à lui-même',paceText(results.auto)+' · script du rendu '+results.auto.script+' ms · chemin gardé : '+(PATHS[keptPath]||'aucun encore (chemin en cours : '+(PATHS[post2dPathUsed()]||'aucun')+')'));
    say('mesure '+(++step)+' sur '+total+', la scène seule');line('Scène seule (atmosphère coupée)',brief(await alone('plain')));
    // The layers of the page: everything, then everything but one part.
    say('mesure '+(++step)+' sur '+total+', calques de la page');setAir(state.entities,kept,'all');usePost2dPath('layers');await wait(900);
    const shown=postLayersShown2d(canvas);results.layers={...await watch(1.6),layersShown:shown};const parts=['tout '+brief(results.layers)];
    for(const drop of drops){say('mesure '+(++step)+' sur '+total+', calques de la page '+drop.name);setAir(state.entities,kept,drop);usePost2dPath('layers');await wait(600);const r=results['layersNo'+drop.key[0].toUpperCase()+drop.key.slice(1)]=await watch(1.6);parts.push(drop.name+' '+brief(r))}
    line('Calques de la page'+(shown?'':' (calques non affichés : cette image garde un autre chemin)'),parts.join(' · '));
    say('mesure '+(++step)+' sur '+total+', chemin canvas');setAir(state.entities,kept,'all');usePost2dPath('canvas');await wait(700);results.canvas=await watch(1.6);
    line('Chemin canvas, toute l’atmosphère',brief(results.canvas));
    say('mesure '+(++step)+' sur '+total+', la scène seule, à la fin');line('Scène seule, à la fin',brief(await alone('last')));
    setAir(state.entities,kept,'all');usePost2dPath('auto');
   }
  }else{
   say('mesure du jeu');results.auto=await watch(6);line('Le jeu tel quel',paceText(results.auto)+(results.auto.script!=null?' · script du rendu '+results.auto.script+' ms par image':''));
  }
  line('Onglet',tabText(tab)+(variant?' (chaque démarrage sur une page rechargée)':''));
 }catch(error){line('Erreur',error?.message||String(error))}
 finally{try{setAir(state.entities,kept,'all')}catch{}usePost2dPath('auto');chip.remove()}
 const text=['Banc d’essai WarLike Engine — '+new Date().toISOString(),'Navigateur : '+navigator.userAgent,...lines].join('\n');
 globalThis.__WARLIKE_BENCH__={game,mode,lines:[...lines],results,tab:{...tab},text};
 // The report, over the game, to be copied.
 const panel=document.createElement('section');panel.id='warlikeBenchReport';panel.setAttribute('role','dialog');panel.setAttribute('aria-label','Rapport du banc d’essai');
 panel.style.cssText='position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:95;width:min(92vw,860px);padding:16px;border-radius:10px;background:#10161ff5;color:#e6eef8;font:14px/1.45 system-ui,sans-serif;box-shadow:0 12px 40px #000a';
 const title=document.createElement('strong');title.textContent='Banc d’essai terminé';
 const area=document.createElement('textarea');area.readOnly=true;area.rows=Math.min(18,lines.length+3);area.value=text;area.style.cssText='display:block;width:100%;box-sizing:border-box;margin:10px 0;background:#0b1017;color:#cfd9e6;border:1px solid #263243;border-radius:8px;padding:10px;font:12px/1.4 ui-monospace,Consolas,monospace';
 const button=(label,run)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.style.cssText='font:inherit;margin-right:8px;padding:7px 14px;border-radius:7px;border:1px solid #3a4a60;background:#1c2736;color:#e6eef8;cursor:pointer';b.addEventListener('click',run);return b};
 const copied=document.createElement('span');copied.hidden=true;copied.textContent='Copié.';
 panel.append(title,area,button('Copier le rapport',async()=>{try{await navigator.clipboard.writeText(text)}catch{area.select();try{document.execCommand('copy')}catch{}}copied.hidden=false}),button('Fermer et jouer',()=>{const address=new URL(location.href);address.searchParams.delete('bench');location.replace(address)}),copied);
 document.body.append(panel);
 return globalThis.__WARLIKE_BENCH__;
}
