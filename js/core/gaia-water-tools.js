// Scene View tools of Gaia water: trace a river point by point on the terrain, drop a
// lake in a basin, and edit the selected river or lake. Each change is one Undo step.
import {createRiver,editRiver,riverEntity,carveRiverBed,softenRiverBanks,createLake,lakeEntity,lakeMesh,riverMesh,validRiver,validLake,waterStyles,waterStyleIds,waterGroundAt,refreshWaterFootprint,waterTemperature,authoredWaterTemperature,globalTemperatureOfWater,waterPhase} from './gaia-water.js';

export function createGaiaWaterTools({host,canvas,toolbar,state,record,notify,pointerOnGaia,project,tiles,field,inputCss,beforeActivate=()=>{},canEdit=()=>true}){
 const ns='http://www.w3.org/2000/svg',svg=(tag,props={})=>{const node=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(props))node.setAttribute(k,String(v));return node};
 const make=(tag,props={})=>Object.assign(document.createElement(tag),props);
 const overlay=svg('svg',{class:'warlike-gaia-water-overlay','aria-label':'Tracé des rivières Gaia'});
 overlay.style.cssText='position:absolute;inset:0;width:100%;height:100%;z-index:11;pointer-events:none;overflow:visible';host.append(overlay);
 const riverButton=make('button',{type:'button',textContent:'＋ Rivière',title:'Cliquer sur le terrain de l’amont vers l’aval, puis Terminer : le lit est creusé'});
 const lakeButton=make('button',{type:'button',textContent:'＋ Lac',title:'Cliquer dans un creux du terrain : l’eau le remplit jusqu’au niveau choisi'});
 const finish=make('button',{type:'button',textContent:'Terminer la rivière',hidden:true});
 const width=make('input',{type:'number',min:'1',max:'80',step:'.5',value:'7'}),depth=make('input',{type:'number',min:'.2',max:'12',step:'.1',value:'1.6'});
 const flow=make('input',{type:'number',min:'0',max:'4',step:'.1',value:'1'}),level=make('input',{type:'number',step:'.1',value:'2'});
 const radius=make('input',{type:'number',min:'2',max:'1000',step:'1',value:'60'}),style=make('select');
 const temperature=make('input',{type:'number',min:'-60',max:'100',step:'1',value:'15'});
 for(const id of waterStyleIds)style.append(make('option',{value:id,textContent:waterStyles[id].label}));
 for(const [control,label] of [[width,'Largeur rivière (m)'],[depth,'Profondeur (m)'],[flow,'Courant'],[level,'Niveau / hauteur d’eau (m)'],[radius,'Étendue max du lac (m)'],[temperature,'Température de l’eau (°C)'],[style,'Style d’eau']]){control.style.cssText=inputCss;control.setAttribute('aria-label',label)}
 const carve=make('button',{type:'button',textContent:'Creuser le lit',title:'Recreuser le lit de la rivière sélectionnée dans le terrain'});
 const soften=make('button',{type:'button',textContent:'Adoucir les berges',title:'Raccorder les anciennes coupes au plateau sans recreuser le lit',hidden:true});
 const status=make('span',{role:'status'});status.dataset.gaiaWaterStatus='';status.style.maxWidth='240px';
 const group=make('div',{className:'gaia-fields'});
 const levelField=field('Hauteur d’eau (m)',level),riverFields=[field('Largeur (m)',width),field('Profondeur (m)',depth),field('Courant',flow)],lakeFields=[field('Étendue max (m)',radius)];
 const actions=make('div',{className:'gaia-actions'});actions.append(riverButton,lakeButton);
 const help=make('p',{className:'gaia-hint',textContent:'Choisis Rivière ou Lac pour préparer le tracé.'});
 const common=[field('Température (°C)',temperature),field('Style',style)];
 group.append(actions,help,...riverFields,levelField,...lakeFields,...common,finish,carve,soften,status);
 toolbar.append(group);

 let mode=null,draft=[];
 const selected=()=>state.entities.find(o=>state.selected.includes(o.id)&&(validRiver(o.gaiaRiver3d)||validLake(o.gaiaLake3d)));
 const say=text=>{status.textContent=text};
 const phaseText=data=>{const p=waterPhase(waterTemperature(data)),g=globalTemperatureOfWater();return (g!==null?' · température globale '+g+' °C (Weather)':'')+(p.frozen?' · gelé : glace praticable en Play':p.ice>0?' · plaques de glace au bord':p.steam>0?' · vapeur':'')};
 const sync=()=>{
  const o=selected(),river=o&&validRiver(o.gaiaRiver3d)?o.gaiaRiver3d:null,lake=o&&validLake(o.gaiaLake3d)?o.gaiaLake3d:null;
  riverButton.textContent=mode==='river'?'Annuler le tracé':'＋ Rivière';lakeButton.textContent=mode==='lake'?'Annuler':'＋ Lac';
  finish.hidden=mode!=='river';finish.disabled=draft.length<2;carve.hidden=!river;
  const riverActive=mode==='river'||(!mode&&!!river),lakeActive=mode==='lake'||(!mode&&!!lake);
  for(const f of riverFields)f.hidden=!riverActive;
  for(const f of lakeFields)f.hidden=!lakeActive;
  for(const f of common)f.hidden=!riverActive&&!lakeActive;
  levelField.hidden=!lakeActive;levelField.firstChild.textContent=lake&&!mode?'Niveau (m)':'Hauteur d’eau (m)';
  carve.hidden=!river||!!mode;
  soften.hidden=carve.hidden;soften.disabled=state.playing||!canEdit();
  help.textContent=mode==='river'?'Clique de l’amont vers l’aval, puis termine le tracé.':mode==='lake'?'Clique dans un creux pour créer le lac.':river?'Réglages de la rivière sélectionnée.':lake?'Réglages du lac sélectionné.':'Choisis Rivière ou Lac pour préparer le tracé.';
  const busy=document.activeElement;
  if(river&&!mode){if(busy!==width)width.value=String(river.width);if(busy!==depth)depth.value=String(river.depth);if(busy!==flow)flow.value=String(river.flow);if(busy!==style)style.value=river.style;if(busy!==temperature)temperature.value=String(authoredWaterTemperature(river))}
  if(lake&&!mode){if(busy!==level)level.value=String(Math.round(lake.level*10)/10);if(busy!==radius)radius.value=String(lake.radius);if(busy!==style)style.value=lake.style;if(busy!==temperature)temperature.value=String(authoredWaterTemperature(lake))}
  for(const b of [riverButton,lakeButton])b.disabled=state.playing||!canEdit()||!tiles().length;
 };
 const redraw=()=>{
  overlay.replaceChildren();overlay.style.display=state.playing?'none':'block';if(state.playing)return;
  const rect=canvas.getBoundingClientRect();overlay.setAttribute('viewBox','0 0 '+rect.width+' '+rect.height);
  const o=selected(),points=mode==='river'?draft:o&&validRiver(o.gaiaRiver3d)?o.gaiaRiver3d.points:[];
  const screen=points.map(p=>{const y=waterGroundAt(tiles(),p.x,p.z);return y===null?null:project([p.x,y+.3,p.z])}).filter(Boolean);
  if(screen.length>1)overlay.append(svg('polyline',{points:screen.map(p=>p.x+','+p.y).join(' '),fill:'none',stroke:'#5fd0ff','stroke-width':3,'stroke-dasharray':mode?'7 5':'none','stroke-linecap':'round'}));
  screen.forEach((p,i)=>overlay.append(svg('circle',{cx:p.x,cy:p.y,r:i===0?7:5,fill:i===0?'#bdf2ff':'#5fd0ff',stroke:'#16303d','stroke-width':2})));
 };
 const setMode=next=>{if(next)beforeActivate();mode=next;draft=[];say(next==='river'?'Cliquer de l’amont vers l’aval':next==='lake'?'Cliquer dans un creux du terrain':'');sync();redraw()};
 riverButton.onclick=()=>{if(canEdit())setMode(mode==='river'?null:'river')};
 lakeButton.onclick=()=>{if(canEdit())setMode(mode==='lake'?null:'lake')};
 const commit=(label,change)=>{
  // A field still focused from the creation settings would not show the new values.
  if(group.contains(document.activeElement))document.activeElement.blur();
  try{const message=change();record('Gaia Eau · '+label);notify();say(message)}
  catch(error){say(String(error.message||error))}
  sync();redraw();
 };
 finish.onclick=()=>{
  if(!canEdit()||mode!=='river'||draft.length<2)return;
  const points=draft.slice(),settings={width:Number(width.value),depth:Number(depth.value),flow:Number(flow.value),style:style.value,temperature:Number(temperature.value)};setMode(null);
  commit('rivière',()=>{
   const river=createRiver(points,settings);
   const carved=carveRiverBed(river,tiles());
   const entity=refreshWaterFootprint(riverEntity(state.nextId++,river),tiles());
   state.entities.push(entity);state.selected=[entity.id];
   const mesh=riverMesh(river,tiles());
   return 'Rivière de '+Math.round(mesh.length)+' m · '+carved+' points du lit creusés'+(mesh.falls?' · cascade sur '+mesh.falls+' points':'');
  });
 };
 soften.onclick=()=>{
  const o=selected();if(state.playing||!canEdit()||mode||!validRiver(o?.gaiaRiver3d))return;
  commit('berges',()=>softenRiverBanks(o.gaiaRiver3d,tiles())+' points de berge adoucis');
 };
 carve.onclick=()=>{const o=selected();if(!canEdit()||mode||!o||!validRiver(o.gaiaRiver3d))return;commit('lit',()=>carveRiverBed(o.gaiaRiver3d,tiles())+' points du lit creusés')};
 const editSelected=()=>{
  const o=selected();if(!o||mode||state.playing||!canEdit())return;
  commit('réglages',()=>{
   if(validRiver(o.gaiaRiver3d)){o.gaiaRiver3d=editRiver(o.gaiaRiver3d,{action:'settings',width:Number(width.value),depth:Number(depth.value),flow:Number(flow.value),style:style.value,temperature:Number(temperature.value)});refreshWaterFootprint(o,tiles());return 'Rivière modifiée'+phaseText(o.gaiaRiver3d)}
   const lake={...o.gaiaLake3d,level:Number(level.value),radius:Math.max(2,Math.min(1000,Number(radius.value)||60)),style:style.value,temperature:Math.max(-60,Math.min(100,Number.isFinite(Number(temperature.value))?Number(temperature.value):15))};
   if(!validLake(lake))throw Error('Réglage de lac invalide');
   o.gaiaLake3d=lake;refreshWaterFootprint(o,tiles());const mesh=lakeMesh(lake,tiles());
   return (mesh.flooded?'Lac : '+Math.round(mesh.area)+' m²'+(mesh.touchesEdge?' · déborde jusqu’au bord du terrain':''):'Niveau sous le sol : aucun creux rempli')+phaseText(lake);
  });
 };
 for(const control of [width,depth,flow,level,radius,style,temperature])control.addEventListener('change',editSelected);
 canvas.addEventListener('pointerdown',event=>{
  if(!mode||!canEdit()||state.playing||event.button!==0||event.altKey)return;
  const point=pointerOnGaia(event);
  event.preventDefault();event.stopImmediatePropagation();
  if(!point){say('Cliquer sur un terrain Gaia');return}
  if(mode==='river'){
   const last=draft[draft.length-1];if(last&&Math.hypot(last.x-point.x,last.z-point.z)<.5)return;
   draft.push(point);say(draft.length+' point(s) · Terminer pour créer la rivière');sync();redraw();return;
  }
  const ground=waterGroundAt(tiles(),point.x,point.z),settings={level:ground+Math.max(.2,Number(level.value)||2),radius:Number(radius.value)||60,style:style.value,temperature:Number(temperature.value)};setMode(null);
  commit('lac',()=>{
   const lake=createLake({x:point.x,z:point.z,...settings});
   const mesh=lakeMesh(lake,tiles());if(!mesh.flooded)throw Error('Aucun creux à remplir ici');
   const entity=refreshWaterFootprint(lakeEntity(state.nextId++,lake),tiles());
   state.entities.push(entity);state.selected=[entity.id];
   return 'Lac de '+Math.round(mesh.area)+' m²'+(mesh.touchesEdge?' · touche le bord du terrain':'');
  });
 },true);
 document.addEventListener('keydown',event=>{if(event.key==='Escape'&&mode){event.preventDefault();event.stopImmediatePropagation();setMode(null)}},true);
 return {sync:()=>{if(state.playing&&mode)setMode(null);sync();redraw()},selected,active:()=>!!mode,cancel:()=>{if(mode)setMode(null)}};
}
