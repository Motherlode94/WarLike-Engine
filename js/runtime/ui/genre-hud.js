import {updateThreatScanner} from './threat-scanner.js';
import {updateEngineDiagnosticsPanel} from './engine-diagnostics-panel.js';
import {gameProject} from '../../core/game-project.js';
import {lanState,isLanGuest} from '../../core/lan-state.js';
// Lightweight status overlay for genre-specific playable prototypes.
import {sequenceRuntime} from '../../core/logic-sequences.js';
import {isRtsUnit} from '../../core/rts-orders.js';
let hud;
const clock=seconds=>{
 const s=Math.max(0,Number(seconds)||0),m=Math.floor(s/60);
 return String(m).padStart(2,'0')+':'+String(Math.floor(s%60)).padStart(2,'0')+'.'+String(Math.floor(s*10)%10);
};
export function updateGenreHud(state){
 updateThreatScanner(state);
 updateEngineDiagnosticsPanel(state);
 if(!hud){const host=document.getElementById('viewport');if(!host)return;hud=document.createElement('div');hud.className='warlike-genre-hud';hud.setAttribute('aria-live','off');host.append(hud)}
 if(!state.playing){hud.hidden=true;return}
 const globals=isLanGuest()?lanState.variables||{}:sequenceRuntime.globals;
 if(state.entities.some(o=>o.company?.enabled)){hud.hidden=true;return}
 const racing=Number(globals.raceStarted)===1;
 const units=state.entities.filter(o=>state.selected.includes(o.id)&&isRtsUnit(o)).length;
 const genre=(isLanGuest()?lanState.genre:gameProject.genre)||'sandbox';
 if(!racing&&!units&&!['platformer','rp','simulation','rpg','fourx','fieldlab'].includes(genre)){hud.hidden=true;return}
 const pieces=[];
 if(racing)pieces.push('🏁 '+(Number(globals.raceFinished)===1?'Arrivée':'Course')+' · '+clock(globals.raceElapsed)+' · CP '+(Number(globals.raceCheckpoint)||0));
 if(units)pieces.push('RTS · '+units+' unité'+(units>1?'s':'')+' · Clic droit : déplacer · Ctrl+clic droit : attaque-déplacement · Maj : file d’ordres · Ctrl+1-9 : groupe · Alt+F : formation');
 const stat=(key,fallback=0)=>Number.isFinite(Number(globals[key]))?Number(globals[key]):fallback;
 if(genre==='platformer')pieces.push('PLATEFORME · Q/D ou flèches : marcher · Espace/Z/W : sauter · Maj : courir');
 if(genre==='fieldlab')pieces.push('FIELD LAB · '+(stat('labWalk')+stat('labInteract')+stat('labDrive'))+'/3 · '+(stat('labWalk')?'✓ Marche':'○ Marche')+' · '+(stat('labInteract')?'✓ Console':'○ Console')+' · '+(stat('labDrive')?'✓ Conduite':'○ Conduite')+(stat('labCompleted')?' · DIAGNOSTIC TERMINÉ':''));
 if(genre==='rp')pieces.push('RP · '+stat('money')+' crédits · réputation '+stat('reputation')+' · E interagir');
 if(genre==='simulation')pieces.push('SIM · '+stat('money')+' crédits · '+stat('materials')+' matériaux · maintenance '+stat('maintenance'));
 if(genre==='rpg')pieces.push('RPG · '+stat('gold')+' or · '+stat('experience')+' XP · quête '+(stat('questCompleted')?'terminée':stat('questActive')?'active':'à découvrir'));
 if(genre==='fourx')pieces.push('4X · tour '+stat('turn',1)+' · nourriture '+stat('food')+' · industrie '+stat('industry')+' · science '+stat('science')+' · territoires '+stat('territory')+' · armées '+stat('army'));
 hud.textContent=pieces.join('     |     ');
 hud.hidden=false;
}
