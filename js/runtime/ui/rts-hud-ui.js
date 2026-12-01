// RTS extension · in-game HUD. Same module in the editor Game view, play.html
// and exported games. Appears only when the scene uses the RTS extension:
//   · stock and population of the player's team (top),
//   · command panel of the selection (bottom): production, research, construction,
//   · marks drawn over the game: selection, building sites, building being placed,
//   · minimap, when an object carries the Minimap component (click = move the camera).
import {state,notify} from '../../core/state.js';
import {workspace} from '../../core/workspaces.js';
import {sequenceRuntime} from '../../core/logic-sequences.js';
import {gameSession} from '../../core/game-session.js';
import {view3d} from '../../core/viewport-3d-shared.js';
import {project3d} from '../../core/viewport-3d-picking.js';
import {orderRtsMove,isRtsUnit} from '../../core/rts-orders.js';
import {rtsTeamOf,rtsKey,rtsStock,rtsSupply,rtsQueueUnits,rtsCancelUnits,rtsProductionProgress,rtsAlive,rtsBuilt,rtsHasTech,rtsWorldBounds,rtsMinimapDots,rtsPlayerTeamOf,rtsOrderableIds,isRtsBuilding} from '../../core/rts-economy.js';
import {rtsBuildOptions,rtsBeginPlacement,rtsCancelPlacement,rtsPlacing,rtsPlacement,rtsFootprint,rtsCancelSite,rtsSiteProgress,isRtsSite} from '../../core/rts-build.js';
import {rtsTechsAt,rtsTechState,rtsStartResearch,rtsCancelResearch} from '../../core/rts-tech.js';
import {rtsView2d,centerRtsCamera2d,centerRtsCamera3d} from '../../core/rts-camera.js';
import {rtsCamera2dActive} from '../../core/rts-play-2d.js';

const on=c=>!!c&&typeof c==='object'&&c.enabled!==false;
// Editor themes restyle every button with !important: inline priority wins.
const paint=(element,styles)=>{for(const [key,value] of Object.entries(styles))element.style.setProperty(key,value,'important')};
export const rtsPlayerTeam=rtsPlayerTeamOf;
// Stock lines of a team, from the Blueprint variables the economy writes.
export function rtsStockLines(globals,team){
 const prefix=rtsKey(team,'x').slice(0,-1),lines=[];
 for(const key of Object.keys(globals||{})){if(!key.startsWith(prefix))continue;const resource=key.slice(prefix.length);if(['ready','supply','supplyCap'].includes(resource)||resource.startsWith('tech_'))continue;lines.push({resource,amount:Math.floor(rtsStock(globals,team,resource))})}
 return lines.sort((a,b)=>a.resource.localeCompare(b.resource));
}
export const rtsHudActive=entities=>entities.some(o=>o.rtsHeadquarters||o.rtsProduction||o.rtsHarvester||o.rtsMinimap);

// What the command panel shows for the current selection: a title, an optional progress,
// and buttons. Pure: the DOM below only draws it. `run` is called on click.
export function rtsPanelModel(entities,selectedIds,team,globals={}){
 if(rtsPlacing()){
  const model=entities.find(o=>o.id===rtsPlacement.modelId);
  return {title:'Construire · '+String(model?.rtsBuildable?.label||model?.name||'bâtiment'),note:rtsPlacement.point&&!rtsPlacement.ok?rtsPlacement.reason:'Clic gauche : poser · clic droit ou Échap : annuler',progress:null,actions:[{key:'place-cancel',label:'Annuler',kind:'cancel',run:()=>rtsCancelPlacement()}]};
 }
 const mine=entities.filter(o=>selectedIds.includes(o.id)&&rtsAlive(o)&&rtsTeamOf(o)===team);
 const site=mine.find(isRtsSite);
 if(site)return {title:site.name+' · chantier',note:Math.round(rtsSiteProgress(site)*100)+' %',progress:rtsSiteProgress(site),actions:[{key:'site-cancel-'+site.id,label:'Annuler le chantier',title:'Le prix est rendu.',kind:'cancel',run:()=>rtsCancelSite(site,globals)}]};
 const building=mine.find(o=>isRtsBuilding(o)&&rtsBuilt(o)&&(on(o.rtsProduction)||rtsTechsAt(entities,o).length));
 if(building){
  const actions=[],c=on(building.rtsProduction)?building.rtsProduction:null;let note='',progress=null;
  if(c){
   const template=entities.find(o=>o.id===Math.trunc(Number(c.unitSourceId)||0)),name=String(c.unitName||template?.name||'unité'),resource=c.costResource||'gold',cost=Number(c.cost)||0;
   const affordable=rtsStock(globals,team,resource)>=cost,full=(Number(c.queue)||0)>=(Number(c.maxQueue)||5),locked=!rtsHasTech(globals,team,c.requires);
   actions.push({key:'train',label:'Former · '+name+' ('+cost+' '+resource+')',kind:'train',disabled:!template||full||locked,dim:!affordable,
    title:!template?'Aucune unité modèle : régler « Unité modèle » sur le composant Production.':locked?'Technologie requise : '+String(c.requires).trim():full?'File pleine':affordable?'':'Pas assez de '+resource+' : la production attendra.',run:()=>rtsQueueUnits(building,1)});
   actions.push({key:'train-cancel',label:'Annuler',kind:'cancel',run:()=>rtsCancelUnits(building,globals)});
   note='File '+(Number(c.queue)||0);progress=rtsProductionProgress(building);
  }
  for(const tech of rtsTechsAt(entities,building)){
   const info=rtsTechState(tech,entities,globals);
   if(info.status==='done')actions.push({key:'tech-'+tech.id,label:'✓ '+info.name,kind:'done',disabled:true,title:'Technologie acquise'});
   else if(info.status==='researching')actions.push({key:'tech-'+tech.id,label:'Recherche · '+info.name+' '+Math.round(info.progress*100)+' % (annuler)',kind:'cancel',title:'Annuler la recherche : le prix est rendu.',run:()=>rtsCancelResearch(tech,globals)});
   else actions.push({key:'tech-'+tech.id,label:'Rechercher · '+info.name+' ('+info.cost+' '+info.resource+')',kind:'research',disabled:!!info.locked,dim:!info.affordable,title:info.locked||(info.affordable?'':'Pas assez de '+info.resource),run:()=>rtsStartResearch(tech,entities,globals)});
  }
  return {title:building.name,note,progress,actions};
 }
 const builders=mine.filter(o=>on(o.rtsBuilder));
 if(builders.length){
  const options=rtsBuildOptions(entities,builders[0],globals);
  if(options.length)return {title:builders.length>1?builders.length+' bâtisseurs':builders[0].name,note:'',progress:null,actions:options.map(option=>({key:'build-'+option.model.id,label:'Construire · '+option.label+' ('+option.cost+' '+option.resource+')',kind:'build',disabled:!!option.locked,dim:!option.affordable,title:option.locked||(option.affordable?'':'Pas assez de '+option.resource),run:()=>{if(option.affordable)rtsBeginPlacement(option.model,builders)}}))};
 }
 return null;
}

// Screen position of a scene point (scene units; height in metres for 3D), relative to the HUD.
function projector(root){
 const three=workspace.mode==='3d',canvas=document.getElementById(three?'canvas3d':'canvas');if(!canvas)return null;
 const r=canvas.getBoundingClientRect(),h=root.getBoundingClientRect(),dx=r.left-h.left,dy=r.top-h.top;
 if(three){const cam=view3d.lastCamera,size=view3d.lastViewport;if(!cam||!size)return null;return (x,y,height=0)=>{const at=project3d([x/64,height,y/64],cam,size.width,size.height);return at?{x:at.x+dx,y:at.y+dy}:null}}
 const camera=state.camera,zoom=camera.zoom||1,sx=r.width/(canvas.clientWidth||r.width||1),sy=r.height/(canvas.clientHeight||r.height||1);
 return (x,y)=>({x:(x*zoom+camera.x)*sx+dx,y:(y*zoom+camera.y)*sy+dy});
}
const depthOf=o=>Number(workspace.mode==='3d'?o.depth3d??o.h:o.h)||32;
function outline(ctx,at,rect,stroke,fill=null,width=2){
 const points=[at(rect.x,rect.y),at(rect.x+rect.w,rect.y),at(rect.x+rect.w,rect.y+rect.h),at(rect.x,rect.y+rect.h)];if(points.some(p=>!p))return null;
 ctx.beginPath();points.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.closePath();
 if(fill){ctx.fillStyle=fill;ctx.fill()}ctx.lineWidth=width;ctx.strokeStyle=stroke;ctx.stroke();return points;
}
// Marks over the game: selected units and buildings, sites in progress, building being placed.
function drawMarks(overlay,root,entities,team){
 const width=root.clientWidth,height=root.clientHeight;if(!(width>0)||!(height>0))return;
 if(overlay.width!==width||overlay.height!==height){overlay.width=width;overlay.height=height}
 const ctx=overlay.getContext('2d');ctx.clearRect(0,0,width,height);
 const at=projector(root);if(!at)return;const chosen=new Set(state.selected);
 for(const o of entities){
  if(!chosen.has(o.id)&&!o.rtsConstruction)continue;
  if(!rtsAlive(o)||o._fogHidden||o.visible===false)continue;
  const selected=chosen.has(o.id)&&(isRtsUnit(o)||isRtsBuilding(o)),site=isRtsSite(o);if(!selected&&!site)continue;
  const rect={x:o.x,y:o.y,w:Number(o.w)||32,h:depthOf(o)};
  if(selected)outline(ctx,at,{x:rect.x-3,y:rect.y-3,w:rect.w+6,h:rect.h+6},rtsTeamOf(o)===team?'#4ade80':'#f87171');
  if(site){
   const top=workspace.mode==='3d'?at(rect.x+rect.w/2,rect.y+rect.h/2,(Number(o.elevation3d)||0)+(Number(o.h)||64)/64+.35):at(rect.x+rect.w/2,rect.y-10);if(!top)continue;
   const w=54,progress=rtsSiteProgress(o);ctx.fillStyle='#0b1220cc';ctx.fillRect(top.x-w/2-1,top.y-4,w+2,8);ctx.fillStyle='#f2c94c';ctx.fillRect(top.x-w/2,top.y-3,w*progress,6);
  }
 }
 if(rtsPlacing()&&rtsPlacement.point){
  const model=entities.find(o=>o.id===rtsPlacement.modelId);
  if(model)outline(ctx,at,rtsFootprint(model,rtsPlacement.point,workspace.mode==='3d'?'3d':'2d'),rtsPlacement.ok?'#4ade80':'#f87171',rtsPlacement.ok?'#4ade8055':'#f8717155');
 }
}

export function initRtsHudUi(){
 if(document.getElementById('rtsHud'))return;
 const host=document.getElementById('viewport')||document.body;
 const root=document.createElement('div');root.id='rtsHud';root.hidden=true;
 paint(root,{position:'absolute',inset:'0','pointer-events':'none','z-index':'41',font:'600 13px/1.3 system-ui,"Segoe UI",sans-serif',color:'#f4f6fb'});
 const overlay=document.createElement('canvas');overlay.dataset.rtsOverlay='true';
 paint(overlay,{position:'absolute',inset:'0',width:'100%',height:'100%','pointer-events':'none'});
 const bar=document.createElement('div');bar.dataset.rtsStock='true';
 paint(bar,{position:'absolute',top:'50px',left:'50%',transform:'translateX(-50%)',display:'flex',gap:'14px',padding:'6px 14px','border-radius':'999px',background:'#0f172acc',border:'1px solid #334155','white-space':'nowrap'});
 const panel=document.createElement('div');panel.dataset.rtsProduction='true';panel.hidden=true;
 paint(panel,{position:'absolute',bottom:'64px',left:'50%',transform:'translateX(-50%)',display:'none','flex-wrap':'wrap','justify-content':'center','max-width':'min(92%,760px)',gap:'8px','align-items':'center',padding:'8px 12px','border-radius':'10px',background:'#0f172ae6',border:'1px solid #475569','pointer-events':'auto'});
 const title=document.createElement('span'),buttons=document.createElement('span'),note=document.createElement('span'),meter=document.createElement('progress');
 title.dataset.rtsTitle='true';note.dataset.rtsNote='true';meter.max=1;
 paint(buttons,{display:'flex','flex-wrap':'wrap',gap:'6px','justify-content':'center'});paint(meter,{width:'90px',height:'10px'});
 panel.append(title,buttons,note,meter);
 const map=document.createElement('canvas');map.dataset.rtsMinimap='true';map.hidden=true;
 paint(map,{position:'absolute','border-radius':'8px',background:'#0b1220d9',border:'1px solid #475569','pointer-events':'auto',cursor:'pointer','touch-action':'none'});
 root.append(overlay,bar,panel,map);host.append(root);
 // Clicks on the HUD are not game input.
 for(const type of ['pointerdown','pointerup','mousedown','mouseup','click','contextmenu','wheel'])for(const element of [panel,map])element.addEventListener(type,event=>{event.stopPropagation();if(type==='contextmenu')event.preventDefault()});
 const base={all:'unset','box-sizing':'border-box',padding:'6px 12px','border-radius':'6px',cursor:'pointer',font:'600 13px system-ui,sans-serif',color:'#0b1220',background:'#4ade80'};
 const colours={train:'#4ade80',build:'#fbbf24',research:'#7dd3fc',cancel:'#cbd5e1',done:'#86efac'};
 let model=null,drawn='';
 buttons.addEventListener('click',event=>{
  const button=event.target.closest?.('button[data-rts-action]');if(!button||!state.playing||gameSession.phase!=='playing')return;
  const action=model?.actions.find(a=>a.key===button.dataset.rtsAction);if(!action||action.disabled||!action.run)return;
  action.run();notify();
 });
 // Minimap: left click or drag moves the camera there; right click sends the selected units.
 let mapView=null,dragging=false;
 const mapPoint=event=>{if(!mapView)return null;const r=map.getBoundingClientRect(),scale=mapView.size/Math.max(mapView.bounds.width,mapView.bounds.height);return {x:mapView.bounds.x+(event.clientX-r.left)*mapView.size/r.width/scale,y:mapView.bounds.y+(event.clientY-r.top)*mapView.size/r.height/scale}};
 const lookAt=point=>{
  if(!point||!mapView)return false;
  if(workspace.mode==='3d'){if(!view3d.rtsCamera)return false;view3d.target=centerRtsCamera3d(view3d.target,point,mapView.bounds);return true}
  if(!rtsCamera2dActive())return false;const canvas=document.getElementById('canvas');if(!canvas)return false;
  Object.assign(state.camera,centerRtsCamera2d(state.camera,point,{width:canvas.clientWidth,height:canvas.clientHeight},mapView.bounds));return true;
 };
 map.addEventListener('pointerdown',event=>{
  if(!state.playing||gameSession.phase!=='playing')return;const point=mapPoint(event);if(!point)return;
  if(event.button===2){orderRtsMove(state.entities,rtsOrderableIds(state.entities,state.selected),point);return}
  if(event.button===0&&lookAt(point)){dragging=true;map.setPointerCapture?.(event.pointerId)}
 });
 map.addEventListener('pointermove',event=>{if(dragging&&state.playing)lookAt(mapPoint(event))});
 for(const type of ['pointerup','pointercancel','lostpointercapture'])map.addEventListener(type,()=>{dragging=false});
 let last=0,shown='';
 const frame=now=>{
  requestAnimationFrame(frame);
  if(!state.playing){if(!root.hidden)root.hidden=true;shown='';model=null;drawn='';dragging=false;return}
  const entities=state.entities;
  // Title screen, pause menu, victory or defeat: the HUD steps aside.
  if(!rtsHudActive(entities)||gameSession.phase!=='playing'){if(!root.hidden)root.hidden=true;return}
  root.hidden=false;
  const team=rtsPlayerTeam(entities),globals=sequenceRuntime.globals;
  drawMarks(overlay,root,entities,team);
  if(now-last<120)return;last=now;
  const supply=rtsSupply(entities,team);
  const text=[...rtsStockLines(globals,team).map(line=>line.resource+' '+line.amount),supply.cap>0?'Population '+supply.used+' / '+supply.cap:''].filter(Boolean).join('   ·   ');
  if(text!==shown){bar.textContent=text||'RTS';shown=text}
  // Command panel of the selection.
  model=rtsPanelModel(entities,state.selected,team,globals);
  // The panel's display is set inline (themes): hide it the same way, the hidden attribute alone would lose.
  panel.hidden=!model;panel.style.setProperty('display',model?'flex':'none','important');
  if(model){
   const signature=JSON.stringify(model.actions.map(a=>[a.key,a.label,!!a.disabled,!!a.dim,a.title||'',a.kind]));
   if(signature!==drawn){
    drawn=signature;buttons.replaceChildren(...model.actions.map(action=>{
     const button=document.createElement('button');button.type='button';button.dataset.rtsAction=action.key;button.textContent=action.label;button.title=action.title||'';button.disabled=!!action.disabled;
     if(action.kind==='train')button.dataset.rtsTrain='true';if(action.key==='train-cancel')button.dataset.rtsCancel='true';
     paint(button,{...base,background:colours[action.kind]||'#4ade80',opacity:action.disabled?'.45':action.dim?'.75':'1',cursor:action.disabled?'default':'pointer'});return button;
    }));
   }
   if(title.textContent!==model.title)title.textContent=model.title;if(note.textContent!==model.note)note.textContent=model.note;
   meter.hidden=model.progress===null;meter.style.setProperty('display',model.progress===null?'none':'inline-block','important');if(model.progress!==null)meter.value=model.progress;
  }else drawn='';
  // Minimap.
  const owner=entities.find(o=>on(o.rtsMinimap)&&o.enabled!==false);
  map.hidden=!owner;if(!owner){mapView=null;return}
  const c=owner.rtsMinimap,size=Math.round(Math.max(96,Math.min(720,Number(c.size)||240))),corner=String(c.corner||'bottomRight');
  if(map.width!==size){map.width=size;map.height=size}
  paint(map,{width:size+'px',height:size+'px',top:corner.startsWith('top')?'48px':'auto',bottom:corner.startsWith('bottom')?'12px':'auto',left:corner.endsWith('Left')?'12px':'auto',right:corner.endsWith('Right')?'12px':'auto'});
  const ctx=map.getContext('2d'),bounds=rtsWorldBounds(entities,c),scale=size/Math.max(bounds.width,bounds.height);ctx.clearRect(0,0,size,size);mapView={bounds,size};
  for(const dot of rtsMinimapDots(entities,bounds,size,team)){ctx.fillStyle=dot.color;if(dot.shape==='square')ctx.fillRect(dot.x-dot.radius,dot.y-dot.radius,dot.radius*2,dot.radius*2);else{ctx.beginPath();ctx.arc(dot.x,dot.y,dot.radius,0,Math.PI*2);ctx.fill()}}
  // What the camera shows: exact rectangle in 2D, the area around the point looked at in 3D.
  ctx.strokeStyle='#e2e8f0';ctx.lineWidth=1;
  if(workspace.mode==='3d'){if(view3d.rtsCamera){const half=Math.max(4,view3d.radius*.55*64*scale);ctx.strokeRect((view3d.target[0]*64-bounds.x)*scale-half,(view3d.target[2]*64-bounds.y)*scale-half*.7,half*2,half*1.4)}}
  else{const canvas=document.getElementById('canvas');if(canvas&&rtsCamera2dActive()){const view=rtsView2d(state.camera,{width:canvas.clientWidth,height:canvas.clientHeight});ctx.strokeRect((view.x-bounds.x)*scale,(view.y-bounds.y)*scale,view.width*scale,view.height*scale)}}
 };
 requestAnimationFrame(frame);
}
