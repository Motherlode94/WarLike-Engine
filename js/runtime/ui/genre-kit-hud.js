// One status strip for the genre extensions (action-platformer, battle royale, simulation):
// shown at the top of the view while their game runs, hidden everywhere else.
import {state} from '../../core/state.js';
import {gameSession} from '../../core/game-session.js';
import {platformerHud} from '../../core/platformer-action.js';
import {battleRoyaleHud} from '../../core/battle-royale.js';
import {simulationHud,simToggle,simRepair,simUpgrade} from '../../core/simulation-factory.js';
import {findPlayerActor} from '../../core/gameplay-components.js';
import {workspace} from '../../core/workspaces.js';

// Lines to show: [{label, value, tone}], or [] when no extension is in the scene.
export function genreKitHudModel(entities,{player=null}={}){
 const items=[],p=platformerHud(entities,player);
 if(p){
  if(p.lives!==null)items.push({label:'Vies',value:'♥'.repeat(Math.max(0,Math.min(9,p.lives)))||'0',tone:p.lives<=1?'alert':'good'});
  items.push({label:'Santé',value:p.health+' / '+p.maxHealth,tone:p.invulnerable?'alert':''},{label:'Score',value:String(p.score),tone:''},{label:'Ennemis',value:String(p.enemies),tone:''});
 }
 const f=simulationHud(entities);
 if(f){
  items.push({label:'Argent',value:String(f.money),tone:'good'});
  if(f.goal)items.push({label:'Objectif',value:f.goal.amount+' / '+f.goal.target+' '+f.goal.good,tone:f.won?'good':''});
  if(f.goods.length)items.push({label:'Stock',value:f.goods.map(g=>g.good+' '+g.amount).join(' · '),tone:''});
  const broken=f.machines.filter(m=>m.status==='panne').length;if(broken)items.push({label:'En panne',value:String(broken),tone:'alert'});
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
 // To the right of the game's own status box (top left), above the panel of the simulation.
 strip.style.cssText='position:absolute;top:10px;right:92px;z-index:18;display:flex;gap:14px;padding:7px 14px;border-radius:10px;background:rgba(10,18,30,.82);border:1px solid rgba(120,160,200,.35);color:#e6eef8;font:600 13px/1.2 Inter,Segoe UI,system-ui,sans-serif;pointer-events:none;white-space:nowrap';
 host.append(strip);let last='';
 const tick=()=>{
  const items=state.playing&&gameSession.phase==='playing'?genreKitHudModel(state.entities,{player:workspace.mode==='3d'?findPlayerActor(state.entities,{mode:'3d'}):null}):[],text=JSON.stringify(items);
  if(text!==last){last=text;strip.hidden=!items.length;strip.replaceChildren(...items.map(item=>{const cell=document.createElement('span'),label=document.createElement('span'),value=document.createElement('strong');label.textContent=item.label+' ';label.style.opacity='.7';value.textContent=item.value;value.style.color=item.tone==='alert'?'#ff8f7a':item.tone==='good'?'#ff6f91':'#ffffff';cell.dataset.label=item.label;cell.append(label,value);return cell}))}
 };
 // Simulation: the panel of the machines, with the manager's three gestures.
 const panel=document.createElement('div');panel.id='simPanel';panel.hidden=true;
 panel.style.cssText='position:absolute;top:56px;right:12px;z-index:18;width:300px;max-height:70%;overflow:auto;padding:10px;border-radius:10px;background:rgba(10,18,30,.9);border:1px solid rgba(120,160,200,.35);color:#e6eef8;font:500 12px/1.35 Inter,Segoe UI,system-ui,sans-serif';
 host.append(panel);let shown='';
 const labels={marche:'En marche',entrée:'Attend son entrée',plein:'Entrepôt plein',panne:'En panne',arrêt:'À l’arrêt'},tones={marche:'#7ee2a0',entrée:'#f0c15a',plein:'#7fb4f0',panne:'#ff8f7a',arrêt:'#aab4c0'};
 panel.addEventListener('click',event=>{
  const button=event.target.closest('button[data-sim]');if(!button||!state.playing)return;const o=state.entities.find(e=>e.id===Number(button.dataset.id));if(!o)return;
  if(button.dataset.sim==='toggle')simToggle(o);else if(button.dataset.sim==='repair')simRepair(o,state.entities);else if(button.dataset.sim==='upgrade')simUpgrade(o,state.entities);shown='';
 });
 const button=(action,id,text,enabled)=>{const b=document.createElement('button');b.type='button';b.dataset.sim=action;b.dataset.id=String(id);b.textContent=text;b.disabled=!enabled;b.style.cssText='font:inherit;padding:3px 7px;margin:4px 4px 0 0;border-radius:6px';return b};
 const machines=()=>{
  const f=state.playing&&gameSession.phase==='playing'?simulationHud(state.entities):null,text=f?JSON.stringify(f.machines.map(m=>[m.id,m.name,m.status,m.level,m.wear,f.money>=m.repairCost,f.money>=m.upgradeCost])):'';
  // Only the cycle bars move between two changes: buttons stay in place under the pointer.
  if(text===shown){if(f)for(const m of f.machines){const bar=panel.querySelector('[data-machine="'+m.id+'"] progress');if(bar)bar.value=m.progress}return}
  shown=text;panel.hidden=!f||!f.machines.length;if(panel.hidden){panel.replaceChildren();return}
  panel.replaceChildren(...f.machines.map(m=>{const row=document.createElement('div'),title=document.createElement('strong'),status=document.createElement('span'),detail=document.createElement('div'),bar=document.createElement('progress');bar.max=100;bar.value=m.progress;bar.style.cssText='width:100%;height:6px;display:block;margin-top:3px';row.dataset.machine=String(m.id);row.dataset.status=m.status;row.style.cssText='padding:6px 0;border-bottom:1px solid rgba(120,160,200,.2)';
   title.textContent=m.name;status.textContent=' · '+labels[m.status];status.style.color=tones[m.status];detail.textContent=m.recipe+' · niveau '+m.level+' / '+m.maxLevel+' · usure '+m.wear+' %';detail.style.opacity='.8';
   row.append(title,status,detail,bar,button('toggle',m.id,m.status==='arrêt'?'Mettre en marche':'Arrêter',m.status!=='panne'),button('repair',m.id,'Réparer ('+m.repairCost+')',m.wear>0&&f.money>=m.repairCost),button('upgrade',m.id,m.level>=m.maxLevel?'Niveau maximum':'Améliorer ('+m.upgradeCost+')',m.level<m.maxLevel&&f.money>=m.upgradeCost));return row}));
 };
 setInterval(()=>{tick();machines()},120);
}
