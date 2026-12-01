// WarLike Engine player page (play.html): runs a scene with the Engine runtime,
// exactly as « Tester » does in the editor. No editor module is started.
//   play.html?game=warlike-one          official scene (same builder as the editor)
//   play.html?game=warlike-one&live=1   the scene currently open in the editor,
//                                       handed over by the page that embeds or opened us.
//   play.html?game=vitrine-2d           the 2D showcase of the editor (Créer → Vitrine 2D), as a game
//   play.html?game=vitrine-3d           the 3D showcase
//   …&bench=1                           starts the game and measures the pace it really reaches (/play-bench.js);
//                                       …&bench=1&start=clean : the atmosphere switched off first, then part by part
//                                       …&bench=1&start=matrix : several ways of starting, one page load each
import './core/safe-storage.js'; // first: storage refused by the browser must not stop the game
import {registerBuildModels} from './core/portable-models.js';
import {ensureBundledModels,registerBundledModels} from './assets/real-models-3d.js';
import {freshGameProject} from './core/game-project.js';
import {prepareGameDefinition} from './core/game-build.js';

const notice=globalThis.document?.getElementById('playerNotice')??null;
const say=(text,detail='')=>{if(!notice)return;notice.hidden=false;notice.replaceChildren(document.createTextNode(text));if(detail){const small=document.createElement('small');small.textContent=detail;notice.append(small)}};

// Built-in games: the scene comes from the same module the editor uses, so the
// player can never drift from the editor's version.
export const playableGames=Object.freeze({
 'warlike-one':async()=>{
  // Same definition as the editor's WARLIKE ONE project: one game, no copy.
  const {createWarlikeOneGame}=await import('./core/warlike-one-game.js');
  return createWarlikeOneGame();
 },
 // The showcase scenes, built by the module the editor uses for « Créer → Vitrine » (same origin as there for the 2D run).
 'vitrine-2d':async()=>{
  const {showcasePlatformer2d}=await import('./core/showcase-kits.js'),built=showcasePlatformer2d(1,{x:-360,y:-420});
  return {mode:'2d',title:'Vitrine 2D · Plateforme',genre:'platformer',entities:built.entities,camera:{x:0,y:0,zoom:1},nextId:built.nextId};
 },
 'vitrine-3d':async()=>{
  const {showcaseValley3d}=await import('./core/showcase-kits.js'),built=showcaseValley3d(1,{x:0,y:0});
  return {mode:'3d',title:'Vitrine 3D · Vallée',genre:'sandbox',entities:built.entities,camera:{x:0,y:0,zoom:1},nextId:built.nextId};
 }
});
export function gameDefinitionFor({mode,title,genre,entities,camera},id){
 const project={...freshGameProject(),id,title,genre};
 return prepareGameDefinition({entities,camera,mode,project});
}
// Pages allowed to hand a live scene to the player: the WARLIKE ONE site (which
// relays what the editor sent it) and the Engine itself, including previews.
export const trustedGameOrigin=origin=>origin===globalThis.location?.origin
 ||origin==='https://warlike-one.pages.dev'||/^https:\/\/[a-z0-9-]+\.warlike-one\.pages\.dev$/.test(origin)
 ||/^https:\/\/([a-z0-9-]+\.)?warlike-engine\.pages\.dev$/.test(origin)
 ||/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
export const validGameData=data=>!!data&&data.format==='warlike.game.v1'&&['2d','3d'].includes(data.mode)&&Array.isArray(data.project?.scenes)&&data.project.scenes.length>0&&data.project.scenes.length<=64
 &&data.project.scenes.every(s=>s&&Array.isArray(s.entities)&&s.entities.length<=10000);

// Ask the embedding page (or the window that opened us) for the editor's scene.
export function receiveLiveGame({win=globalThis.window,timeout=12000}={}){
 const source=win.parent&&win.parent!==win?win.parent:win.opener;
 if(!source)return Promise.resolve(null);
 return new Promise(done=>{
  const ping=()=>{try{source.postMessage({type:'warlike-player:ready'},'*')}catch{}},repeat=setInterval(ping,1000);
  const stop=value=>{clearTimeout(timer);clearInterval(repeat);win.removeEventListener('message',on);done(value)},timer=setTimeout(()=>stop(null),timeout);
  function on(event){
   if(event.source!==source||!trustedGameOrigin(event.origin))return;
   if(event.data?.type==='warlike-player:none')return stop(null);
   if(event.data?.type!=='warlike-player:game')return;
   stop(validGameData(event.data.game)?event.data.game:null);
  }
  win.addEventListener('message',on);ping();
 });
}

async function main(){
 const params=new URLSearchParams(location.search),id=params.get('game')||'warlike-one';
 if(!Object.hasOwn(playableGames,id))throw Error('Jeu inconnu : '+id);
 let data=null,live=false;
 if(params.get('live')==='1'){say('En attente de la scène de l’éditeur…');data=await receiveLiveGame();live=!!data}
 // 3D model catalogs on demand: a live game from the editor names the models it uses;
 // a built-in game is built here and needs the full libraries.
 if(data&&Array.isArray(data.bundledModels))registerBundledModels(data.bundledModels);else await ensureBundledModels();
 if(!data){say('Chargement du jeu…');data=gameDefinitionFor(await playableGames[id](),id)}
 document.title=String(data.project?.title||'WarLike Engine');
 registerBuildModels(data.importedModels);
 // Storage refused to the embedded game: ask the embedding page to keep the saves.
 {const {connectHostStorage}=await import('./core/host-storage.js');globalThis.__WARLIKE_STORAGE__={...globalThis.__WARLIKE_STORAGE__,saves:await connectHostStorage({trusted:trustedGameOrigin})}}
 // In-game benchmark, only when the address asks for it: it prepares the scene before the first image.
 const bench=params.get('bench')==='1'?await import('../play-bench.js'):null,handle=bench?.prepareBench(data,{clean:params.get('start')==='clean',matrix:params.get('start')==='matrix'?Math.max(0,Number.parseInt(params.get('step')||'0',10)||0):null});
 const {startPlayer}=await import('./runtime/bootstrap.js');
 startPlayer(data);
 if(notice)notice.hidden=true;
 globalThis.__WARLIKE_PLAYER__={game:id,live,entities:data.project.scenes.find(s=>s.id===data.project.startupSceneId)?.entities.length??0};
 try{(window.parent!==window?window.parent:window.opener)?.postMessage({type:'warlike-player:started',game:id,live},'*')}catch{}
 if(bench)bench.runBench({game:id,mode:data.mode,handle});
}
if(globalThis.document&&document.getElementById('viewport'))main().catch(error=>{console.error('[WarLike player]',error);say('Le jeu n’a pas pu démarrer.',error.message)});
