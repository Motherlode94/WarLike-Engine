// Host page of the GODOT.02 proof. ?scene=2d|3d is read by the prototype project itself; ?runtime=<folder> points
// the loader at another runtime folder (the tests use it for broken copies).
import {loadGodotRuntime} from './loader.js';
const title=document.getElementById('bootTitle'),detail=document.getElementById('bootDetail'),box=document.getElementById('boot'),retry=document.getElementById('bootRetry');
const steps={manifest:'Lecture de la description du moteur…',download:'Téléchargement du moteur…',verify:'Vérification de l’intégrité…',engine:'Chargement du script du moteur…',start:'Décompression et démarrage…',ready:'Moteur démarré'};
const base=new URLSearchParams(location.search).get('runtime')||'./runtime';
// Godot reports a fatal start-up problem (no WebGL 2, for example) with alert(): keep the text on the page instead.
const alerts=[];globalThis.alert=message=>{alerts.push(String(message));report()};
const webgl2=(()=>{try{return !!document.createElement('canvas').getContext('webgl2')}catch{return false}})();
let summary='';
function report(){
 const probe=globalThis.warlikeGodotProbe;
 detail.textContent=[summary,'WebGL 2 dans ce navigateur : '+(webgl2?'oui':'non'),
  probe?'scène '+probe.mode+' · '+probe.nodes+' nœuds · image '+probe.frames+' · '+probe.adapter:'scène : aucun état reçu de Godot',
  ...alerts.map(text=>'message de Godot : '+text)].filter(Boolean).join('\n');
}
addEventListener('warlike:godot',report);
globalThis.warlikeGodotBoot={state:'loading'};
try{
 const {manifest,metrics}=await loadGodotRuntime({base,canvas:document.getElementById('canvas'),onStatus:step=>{title.textContent=steps[step]||step}});
 globalThis.warlikeGodotBoot={state:'ready',godot:manifest.godot,...metrics};
 const served=metrics.served||{};
 summary='Godot '+manifest.godot+'\ncompressé '+metrics.compressedBytes+' octets · décompressé '+metrics.rawBytes+' octets\n'+(metrics.fromCache?'depuis le cache du navigateur':'transféré '+metrics.transferBytes+' octets')+'\nen-têtes : '+served.contentType+' · '+served.cacheControl+(served.contentEncoding?' · encodage '+served.contentEncoding:'')+(served.cfCacheStatus?' · cf-cache '+served.cfCacheStatus:'')+'\ndescription '+metrics.manifestMs+' ms · téléchargement '+metrics.downloadMs+' ms · vérification '+metrics.verifyMs+' ms · démarrage '+metrics.startMs+' ms · total '+metrics.totalMs+' ms';
 report();
}catch(error){
 globalThis.warlikeGodotBoot={state:'error',code:error.code||'UNKNOWN',message:error.message};
 box.classList.add('error');title.textContent='Le moteur n’a pas démarré';detail.textContent=(error.code||'UNKNOWN')+' · '+error.message;retry.hidden=false;retry.onclick=()=>location.reload();
 console.warn('[WarLike Godot]',error);
}
