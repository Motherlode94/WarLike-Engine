// WarLike Engine player page (play.html): runs a scene with the Engine runtime,
// exactly as « Tester » does in the editor. No editor module is started.
//   play.html?game=warlike-one          official scene (same builder as the editor)
//   play.html?game=warlike-one&live=1   the scene currently open in the editor,
//                                       handed over by the page that embeds or opened us.
import './core/safe-storage.js'; // first: storage refused by the browser must not stop the game
import {registerBuildModels} from './core/portable-models.js';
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
 if(!data){say('Chargement du jeu…');data=gameDefinitionFor(await playableGames[id](),id)}
 document.title=String(data.project?.title||'WarLike Engine');
 registerBuildModels(data.importedModels);
 // Storage refused to the embedded game: ask the embedding page to keep the saves.
 {const {connectHostStorage}=await import('./core/host-storage.js');globalThis.__WARLIKE_STORAGE__={...globalThis.__WARLIKE_STORAGE__,saves:await connectHostStorage({trusted:trustedGameOrigin})}}
 const {startPlayer}=await import('./runtime/bootstrap.js');
 startPlayer(data);
 if(notice)notice.hidden=true;
 globalThis.__WARLIKE_PLAYER__={game:id,live,entities:data.project.scenes.find(s=>s.id===data.project.startupSceneId)?.entities.length??0};
 try{(window.parent!==window?window.parent:window.opener)?.postMessage({type:'warlike-player:started',game:id,live},'*')}catch{}
}
if(globalThis.document&&document.getElementById('viewport'))main().catch(error=>{console.error('[WarLike player]',error);say('Le jeu n’a pas pu démarrer.',error.message)});
