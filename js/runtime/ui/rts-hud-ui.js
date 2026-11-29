// RTS extension · in-game HUD. Same module in the editor Game view, play.html
// and exported games. Appears only when the scene uses the RTS extension:
//   · stock and population of the player's team (top),
//   · production panel of the selected building (bottom),
//   · minimap, when an object carries the Minimap component.
import {state} from '../../core/state.js';
import {sequenceRuntime} from '../../core/logic-sequences.js';
import {gameSession} from '../../core/game-session.js';
import {rtsTeamOf,rtsKey,rtsStock,rtsSupply,rtsQueueUnits,rtsCancelUnits,rtsProductionProgress,rtsAlive,rtsWorldBounds,rtsMinimapDots} from '../../core/rts-economy.js';

const on=c=>!!c&&typeof c==='object'&&c.enabled!==false;
// Editor themes restyle every button with !important: inline priority wins.
const paint=(element,styles)=>{for(const [key,value] of Object.entries(styles))element.style.setProperty(key,value,'important')};
export const rtsPlayerTeam=entities=>{const player=entities.find(o=>o.playable3d||o.type==='player');return player?rtsTeamOf(player):'player'};
// Stock lines of a team, from the Blueprint variables the economy writes.
export function rtsStockLines(globals,team){
 const prefix=rtsKey(team,'x').slice(0,-1),lines=[];
 for(const key of Object.keys(globals||{})){if(!key.startsWith(prefix))continue;const resource=key.slice(prefix.length);if(['ready','supply','supplyCap'].includes(resource))continue;lines.push({resource,amount:Math.floor(rtsStock(globals,team,resource))})}
 return lines.sort((a,b)=>a.resource.localeCompare(b.resource));
}
export const rtsHudActive=entities=>entities.some(o=>o.rtsHeadquarters||o.rtsProduction||o.rtsHarvester||o.rtsMinimap);

export function initRtsHudUi(){
 if(document.getElementById('rtsHud'))return;
 const host=document.getElementById('viewport')||document.body;
 const root=document.createElement('div');root.id='rtsHud';root.hidden=true;
 paint(root,{position:'absolute',inset:'0','pointer-events':'none','z-index':'41',font:'600 13px/1.3 system-ui,"Segoe UI",sans-serif',color:'#f4f6fb'});
 const bar=document.createElement('div');bar.dataset.rtsStock='true';
 paint(bar,{position:'absolute',top:'10px',left:'50%',transform:'translateX(-50%)',display:'flex',gap:'14px',padding:'6px 14px','border-radius':'999px',background:'#0f172acc',border:'1px solid #334155','white-space':'nowrap'});
 const panel=document.createElement('div');panel.dataset.rtsProduction='true';panel.hidden=true;
 paint(panel,{position:'absolute',bottom:'64px',left:'50%',transform:'translateX(-50%)',display:'none',gap:'10px','align-items':'center',padding:'8px 12px','border-radius':'10px',background:'#0f172ae6',border:'1px solid #475569','pointer-events':'auto'});
 const title=document.createElement('span'),train=document.createElement('button'),cancel=document.createElement('button'),queue=document.createElement('span'),meter=document.createElement('progress');
 train.type='button';cancel.type='button';train.dataset.rtsTrain='true';cancel.dataset.rtsCancel='true';cancel.textContent='Annuler';meter.max=1;
 const button={all:'unset','box-sizing':'border-box',padding:'6px 12px','border-radius':'6px',cursor:'pointer',font:'600 13px system-ui,sans-serif',color:'#0b1220',background:'#4ade80'};
 paint(train,button);paint(cancel,{...button,background:'#cbd5e1'});paint(meter,{width:'90px',height:'10px'});
 panel.append(title,train,queue,meter,cancel);
 const map=document.createElement('canvas');map.dataset.rtsMinimap='true';map.hidden=true;
 paint(map,{position:'absolute','border-radius':'8px',background:'#0b1220d9',border:'1px solid #475569'});
 root.append(bar,panel,map);host.append(root);
 // Clicks on the HUD are not game input.
 for(const type of ['pointerdown','pointerup','mousedown','mouseup','click','contextmenu'])panel.addEventListener(type,event=>event.stopPropagation());
 let selected=null;
 train.addEventListener('click',()=>{if(selected&&state.playing)rtsQueueUnits(selected,1)});
 cancel.addEventListener('click',()=>{if(selected&&state.playing)rtsCancelUnits(selected,sequenceRuntime.globals)});
 let last=0,shown='';
 const frame=now=>{
  requestAnimationFrame(frame);
  if(!state.playing){if(!root.hidden)root.hidden=true;shown='';selected=null;return}
  if(now-last<120)return;last=now;
  const entities=state.entities;
  // Title screen, pause menu, victory or defeat: the HUD steps aside.
  if(!rtsHudActive(entities)||gameSession.phase!=='playing'){if(!root.hidden)root.hidden=true;return}
  root.hidden=false;
  const team=rtsPlayerTeam(entities),globals=sequenceRuntime.globals,supply=rtsSupply(entities,team);
  const text=[...rtsStockLines(globals,team).map(line=>line.resource+' '+line.amount),supply.cap>0?'Population '+supply.used+' / '+supply.cap:''].filter(Boolean).join('   ·   ');
  if(text!==shown){bar.textContent=text||'RTS';shown=text}
  // Production panel: the selected building of the player's team.
  selected=entities.find(o=>state.selected.includes(o.id)&&on(o.rtsProduction)&&rtsAlive(o)&&rtsTeamOf(o)===team)||null;
  // The panel's display is set inline (themes): hide it the same way, the hidden attribute alone would lose.
  panel.hidden=!selected;panel.style.setProperty('display',selected?'flex':'none','important');
  if(selected){
   const c=selected.rtsProduction,template=entities.find(o=>o.id===Math.trunc(Number(c.unitSourceId)||0)),name=String(c.unitName||template?.name||'unité');
   const affordable=rtsStock(globals,team,c.costResource||'gold')>=(Number(c.cost)||0),full=(Number(c.queue)||0)>=(Number(c.maxQueue)||5);
   title.textContent=selected.name;train.textContent='Former · '+name+' ('+(Number(c.cost)||0)+' '+(c.costResource||'gold')+')';
   train.disabled=!template||full;train.style.setProperty('opacity',!template||full?'.45':affordable?'1':'.75','important');
   train.title=!template?'Aucune unité modèle : régler « Unité modèle » sur le composant Production.':full?'File pleine':affordable?'':'Pas assez de '+(c.costResource||'gold')+' : la production attendra.';
   queue.textContent='File '+(Number(c.queue)||0);meter.value=rtsProductionProgress(selected);
  }
  // Minimap.
  const owner=entities.find(o=>on(o.rtsMinimap)&&o.enabled!==false);
  map.hidden=!owner;
  if(owner){
   const c=owner.rtsMinimap,size=Math.round(Math.max(96,Math.min(360,Number(c.size)||180))),corner=String(c.corner||'bottomRight');
   if(map.width!==size){map.width=size;map.height=size}
   paint(map,{width:size+'px',height:size+'px',top:corner.startsWith('top')?'48px':'auto',bottom:corner.startsWith('bottom')?'12px':'auto',left:corner.endsWith('Left')?'12px':'auto',right:corner.endsWith('Right')?'12px':'auto'});
   const ctx=map.getContext('2d'),bounds=rtsWorldBounds(entities,c);ctx.clearRect(0,0,size,size);
   for(const dot of rtsMinimapDots(entities,bounds,size,team)){ctx.fillStyle=dot.color;if(dot.shape==='square')ctx.fillRect(dot.x-dot.radius,dot.y-dot.radius,dot.radius*2,dot.radius*2);else{ctx.beginPath();ctx.arc(dot.x,dot.y,dot.radius,0,Math.PI*2);ctx.fill()}}
  }
 };
 requestAnimationFrame(frame);
}
