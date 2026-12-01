// One status strip for the genre extensions (action-platformer, battle royale, simulation):
// shown at the top of the view while their game runs, hidden everywhere else.
import {state} from '../../core/state.js';
import {gameSession} from '../../core/game-session.js';
import {platformerHud} from '../../core/platformer-action.js';
import {battleRoyaleHud} from '../../core/battle-royale.js';
import {findPlayerActor} from '../../core/gameplay-components.js';
import {workspace} from '../../core/workspaces.js';

// Lines to show: [{label, value, tone}], or [] when no extension is in the scene.
export function genreKitHudModel(entities,{player=null}={}){
 const items=[],p=platformerHud(entities,player);
 if(p){
  if(p.lives!==null)items.push({label:'Vies',value:'♥'.repeat(Math.max(0,Math.min(9,p.lives)))||'0',tone:p.lives<=1?'alert':'good'});
  items.push({label:'Santé',value:p.health+' / '+p.maxHealth,tone:p.invulnerable?'alert':''},{label:'Score',value:String(p.score),tone:''},{label:'Ennemis',value:String(p.enemies),tone:''});
 }
 const r=battleRoyaleHud(entities,player);
 if(r){
  items.push({label:'En vie',value:r.alive+' / '+r.total,tone:r.alive<=2?'alert':''},{label:'Zone',value:r.radius+' m · phase '+r.phase+' / '+r.phases,tone:''},
   {label:r.done?'Zone finale':r.shrinking?'Rétrécit encore':'Rétrécit dans',value:r.done?'—':r.countdown+' s',tone:r.shrinking?'alert':''});
  if(r.outside)items.push({label:'Hors zone',value:'reviens !',tone:'alert'});
  if(r.rank>0)items.push({label:'Classement',value:'n° '+r.rank,tone:r.rank===1?'good':'alert'});
 }
 return items;
}
export function initGenreKitHud(){
 if(document.getElementById('genreKitHud'))return;
 const host=document.getElementById('viewport')||document.body,strip=document.createElement('div');strip.id='genreKitHud';strip.hidden=true;strip.setAttribute('aria-live','off');
 strip.style.cssText='position:absolute;top:10px;left:50%;transform:translateX(-50%);z-index:18;display:flex;gap:14px;padding:7px 14px;border-radius:10px;background:rgba(10,18,30,.82);border:1px solid rgba(120,160,200,.35);color:#e6eef8;font:600 13px/1.2 Inter,Segoe UI,system-ui,sans-serif;pointer-events:none;white-space:nowrap';
 host.append(strip);let last='';
 const tick=()=>{
  const items=state.playing&&gameSession.phase==='playing'?genreKitHudModel(state.entities,{player:workspace.mode==='3d'?findPlayerActor(state.entities,{mode:'3d'}):null}):[],text=JSON.stringify(items);
  if(text!==last){last=text;strip.hidden=!items.length;strip.replaceChildren(...items.map(item=>{const cell=document.createElement('span'),label=document.createElement('span'),value=document.createElement('strong');label.textContent=item.label+' ';label.style.opacity='.7';value.textContent=item.value;value.style.color=item.tone==='alert'?'#ff8f7a':item.tone==='good'?'#ff6f91':'#ffffff';cell.dataset.label=item.label;cell.append(label,value);return cell}))}
 };
 setInterval(tick,120);
}
