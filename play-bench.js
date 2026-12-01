// In-game benchmark of the player page: play.html?game=vitrine-2d&bench=1 (or vitrine-3d).
// The diagnostic page (diagnostic.html) measures the parts of the engine on small test scenes; a
// test scene is not a game, and a browser does not treat the two alike. This one starts the real
// game — same runtime, same renderer, same scene as « Tester » in the editor — lets it run, and
// counts the pace it really reaches: images per second, time between two images, script time of
// the render pass (from the profiler of the engine, F7).
//   2D : the scene without its atmosphere (Sky, Weather and Volume switched off, then on again),
//        the engine left to itself (it compares its post-processing paths, then keeps one), then
//        each of the three paths forced: canvas, layers of the page, WebGL pass copied back.
//   3D : the scene as it is.
// Nothing is read back from the canvas and nothing is stored. The hero is left standing.
// A tool of the site, at its root like diagnostic.js, loaded only when the address asks for it: not
// shipped with exported games.
import {state} from './js/core/state.js';
import {usePost2dPath,resetPost2dTrial,post2dPath} from './js/core/atmosphere-2d.js';
import {postLayersShown2d} from './js/core/post-2d-layers.js';
import {runtimeProfiler,startProfiler} from './js/core/runtime-profiler.js';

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
const PATHS={canvas:'canvas',layers:'calques de la page',gpu:'carte graphique puis recopie'};

// Times between two images for a number of seconds, and what the profiler of the engine saw meanwhile.
const watch=seconds=>new Promise(resolve=>{
 const gaps=[];let first=0,last=0;startProfiler();
 const tick=now=>{if(!first)first=now;else gaps.push(now-last);last=now;if(now-first<seconds*1000)requestAnimationFrame(tick);else{const report=runtimeProfiler.report(),render=report.stages?.render2d||report.stages?.render3d;resolve({...paceOf(gaps),script:render?.calls?round(render.inclusiveMs/render.calls):null,cpu:Number.isFinite(report.cpuMeasuredMs?.p50)?round(report.cpuMeasuredMs.p50):null})}};
 requestAnimationFrame(tick)});
const visible=()=>document.visibilityState==='visible'?Promise.resolve():new Promise(resolve=>{const wake=()=>{if(document.visibilityState==='visible'){document.removeEventListener('visibilitychange',wake);resolve()}};document.addEventListener('visibilitychange',wake)});

export async function runBench({game='',mode='2d'}={}){
 const lines=[],results={},chip=document.createElement('div');
 chip.id='warlikeBench';chip.setAttribute('role','status');chip.style.cssText='position:fixed;left:12px;bottom:12px;z-index:90;max-width:min(92vw,560px);padding:8px 12px;border-radius:8px;background:#0b1017ee;color:#e6eef8;font:13px/1.4 system-ui,sans-serif;pointer-events:none';
 const say=text=>{chip.textContent='Banc d’essai · '+text+' · garde cet onglet affiché.'};document.body.append(chip);
 let hidden=false;const seen=()=>{if(document.visibilityState!=='visible')hidden=true};
 const line=(name,detail)=>{lines.push(name+' : '+detail)};
 try{
  say('en attente de l’affichage de l’onglet');await visible();document.addEventListener('visibilitychange',seen);
  // Start the game as a player does: the « Jouer » button of its menu.
  say('démarrage du jeu');
  for(let i=0;i<100&&!state.playing;i++){document.querySelector('.game-menu-card button.bp-primary')?.click();await wait(100)}
  if(!state.playing)throw Error('le jeu n’a pas démarré');
  await wait(1500);
  const canvas=document.getElementById(mode==='3d'?'canvas3d':'canvas'),dpr=Math.min(2,globalThis.devicePixelRatio||1);
  line('Jeu',game+' · '+mode.toUpperCase()+' · '+state.entities.length+' objets · canvas de '+canvas.width+' × '+canvas.height+' (densité '+round(dpr,100)+') · héros immobile');
  const measured=(name,key,r,extra='')=>{results[key]=r;line(name,paceText(r)+(r.script!=null?' · script du rendu '+r.script+' ms par image':'')+extra)};
  if(mode==='2d'){
   const air=state.entities.filter(o=>o&&(o.sky||o.weather||o.volume)).flatMap(o=>[o.sky,o.weather,o.volume].filter(Boolean)),was=air.map(c=>c.enabled);
   line('Atmosphère de la scène',air.length?state.entities.filter(o=>o?.sky).length+' Sky · '+state.entities.filter(o=>o?.weather).length+' Weather · '+state.entities.filter(o=>o?.volume).length+' Volume':'aucune');
   // The scene alone: the reference.
   say('mesure 1 sur 5, la scène sans son atmosphère');usePost2dPath('canvas');for(const c of air)c.enabled=false;await wait(700);
   try{measured('Sans atmosphère (Sky, Weather, Volume coupés)','plain',await watch(4))}finally{air.forEach((c,i)=>{c.enabled=was[i]})}
   // The engine left to itself, as for a player.
   say('mesure 2 sur 5, le moteur laissé à lui-même');resetPost2dTrial();usePost2dPath('auto');
   for(let i=0;i<120&&post2dPath()==='';i++)await wait(100);
   const kept=post2dPath();measured('Moteur laissé à lui-même','auto',await watch(5),' · chemin gardé : '+(PATHS[kept]||'aucune comparaison (rien à post-traiter, ou comparaison inachevée)'));results.auto.kept=kept;
   let step=2;
   for(const path of ['canvas','layers','gpu']){
    step++;say('mesure '+step+' sur 5, chemin « '+PATHS[path]+' »');usePost2dPath(path);await wait(1000);
    const shown=postLayersShown2d(canvas);
    measured('Chemin '+PATHS[path]+(path==='layers'?(shown?' (calques affichés)':' (calques non affichés : cette image garde un autre chemin)'):''),path,await watch(4));results[path].layersShown=shown;
   }
   usePost2dPath('auto');
  }else{
   say('mesure du jeu');measured('Le jeu tel quel','auto',await watch(6));
  }
  line('Onglet',hidden?'masqué pendant la mesure — à refaire, onglet affiché du début à la fin':'affiché du début à la fin');
 }catch(error){line('Erreur',error?.message||String(error))}
 finally{document.removeEventListener('visibilitychange',seen);usePost2dPath('auto');chip.remove()}
 const text=['Banc d’essai WarLike Engine — '+new Date().toISOString(),'Navigateur : '+navigator.userAgent,...lines].join('\n');
 globalThis.__WARLIKE_BENCH__={game,mode,lines:[...lines],results,hidden,text};
 // The report, over the game, to be copied.
 const panel=document.createElement('section');panel.id='warlikeBenchReport';panel.setAttribute('role','dialog');panel.setAttribute('aria-label','Rapport du banc d’essai');
 panel.style.cssText='position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:95;width:min(92vw,820px);padding:16px;border-radius:10px;background:#10161ff5;color:#e6eef8;font:14px/1.45 system-ui,sans-serif;box-shadow:0 12px 40px #000a';
 const title=document.createElement('strong');title.textContent='Banc d’essai terminé';
 const area=document.createElement('textarea');area.readOnly=true;area.rows=Math.min(16,lines.length+3);area.value=text;area.style.cssText='display:block;width:100%;box-sizing:border-box;margin:10px 0;background:#0b1017;color:#cfd9e6;border:1px solid #263243;border-radius:8px;padding:10px;font:12px/1.4 ui-monospace,Consolas,monospace';
 const button=(label,run)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.style.cssText='font:inherit;margin-right:8px;padding:7px 14px;border-radius:7px;border:1px solid #3a4a60;background:#1c2736;color:#e6eef8;cursor:pointer';b.addEventListener('click',run);return b};
 const copied=document.createElement('span');copied.hidden=true;copied.textContent='Copié.';
 panel.append(title,area,button('Copier le rapport',async()=>{try{await navigator.clipboard.writeText(text)}catch{area.select();try{document.execCommand('copy')}catch{}}copied.hidden=false}),button('Fermer et jouer',()=>panel.remove()),copied);
 document.body.append(panel);
 return globalThis.__WARLIKE_BENCH__;
}
