// Host page of the GODOT.02 proof. ?scene=2d|3d is read by the prototype project itself; ?runtime=<folder> points
// the loader at another runtime folder (the tests use it for broken copies).
import {loadGodotRuntime} from './loader.js';
const title=document.getElementById('bootTitle'),detail=document.getElementById('bootDetail'),box=document.getElementById('boot'),retry=document.getElementById('bootRetry');
const steps={manifest:'Lecture de la description du moteur…',download:'Téléchargement du moteur…',verify:'Vérification de l’intégrité…',engine:'Chargement du script du moteur…',start:'Décompression et démarrage…',ready:'Moteur démarré'};
const base=new URLSearchParams(location.search).get('runtime')||'./runtime';
globalThis.warlikeGodotBoot={state:'loading'};
try{
 const {manifest,metrics}=await loadGodotRuntime({base,canvas:document.getElementById('canvas'),onStatus:step=>{title.textContent=steps[step]||step}});
 globalThis.warlikeGodotBoot={state:'ready',godot:manifest.godot,...metrics};
 detail.textContent='Godot '+manifest.godot+'\ncompressé '+metrics.compressedBytes+' octets · décompressé '+metrics.rawBytes+' octets\n'+(metrics.fromCache?'depuis le cache du navigateur':'transféré '+metrics.transferBytes+' octets')+'\ndescription '+metrics.manifestMs+' ms · téléchargement '+metrics.downloadMs+' ms · vérification '+metrics.verifyMs+' ms · démarrage '+metrics.startMs+' ms · total '+metrics.totalMs+' ms';
}catch(error){
 globalThis.warlikeGodotBoot={state:'error',code:error.code||'UNKNOWN',message:error.message};
 box.classList.add('error');title.textContent='Le moteur n’a pas démarré';detail.textContent=(error.code||'UNKNOWN')+' · '+error.message;retry.hidden=false;retry.onclick=()=>location.reload();
 console.warn('[WarLike Godot]',error);
}
