// Inspector of a terrain's biomes (js/core/gaia-biome-map.js) and the brush that paints them in the Scene view.
// A stroke is one Undo step. The ground is recoloured under the brush, and the chunks of plants it touches follow at once.
import {state,notify,keepEntities} from '../core/state.js';
import {record} from '../core/history.js';
import {get3dAsset} from '../assets/catalog-3d.js';
import {view3d} from '../core/viewport-3d-shared.js';
import {project3d} from '../core/viewport-3d-picking.js';
import {validTerrainHeightfield,heightfieldAt3d} from '../core/gaia-terrain-physics.js';
import {BIOME_LIMIT,validBiomeMap,addBiome,updateBiome,removeBiome,setBiomeTransition,paintBiome,fillBiome,paintBiomeGround,biomeOf,biomeSampler} from '../core/gaia-biome-map.js';
import {gaiaBiomes,biomeSpawners,spawnerEntity,defaultGaiaSpawner,gaiaSpawnerSettings} from '../core/gaia-spawner.js';
import {exportBiome,importBiome,biomeLibrary,keepBiome,forgetBiome} from '../core/gaia-biome-library.js';

const element=(tag,className,text)=>{const node=document.createElement(tag);if(className)node.className=className;if(text!==undefined)node.textContent=text;return node};
/** The tool in hand: null, or what one press paints. Never saved. @type {{terrain:number,mode:string,biome:string}|null} */
let brush=null;let radius=14;
const terrainOf=id=>state.entities.find(o=>o.id===id&&validTerrainHeightfield(o.terrainHeightfield))||null;
export const biomeBrush=()=>brush;
export function setBiomeBrush(next){brush=next&&state.playing?null:next;install();notify()}
const spawnersOf=biome=>state.entities.filter(o=>o?.gaiaSpawner3d&&o.gaiaSpawner3d.biome===biome);

let installed=false;
function install(){
 const canvas=document.getElementById('canvas3d');if(installed||!canvas)return;installed=true;
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg'),ring=document.createElementNS('http://www.w3.org/2000/svg','polygon');svg.classList.add('gaia-biome-ring');svg.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:12;display:none';ring.setAttribute('fill','none');ring.setAttribute('stroke-width','2');svg.append(ring);canvas.parentElement?.append(svg);
 let stroke=null,last=0;
 const point=event=>{const hit=view3d.surfaceAt?.(event.clientX,event.clientY,{groundFallback:false});return hit?.point?{x:hit.point[0],z:hit.point[2]}:null};
 const usable=()=>{const t=brush&&!state.playing&&view3d.enabled?terrainOf(brush.terrain):null;if(brush&&!t&&!state.playing)brush=null;return t};
 const show=p=>{
  const terrain=usable();svg.style.display=terrain&&p?'block':'none';if(!terrain||!p||!view3d.lastCamera)return;
  const box=canvas.getBoundingClientRect(),t=terrain.terrainHeightfield,base=Number(terrain.elevation3d)||0,points=[];
  for(let i=0;i<48;i++){const a=i/48*Math.PI*2,x=p.x+Math.cos(a)*radius,z=p.z+Math.sin(a)*radius,y=heightfieldAt3d(t,x,z);if(y===null)continue;const q=project3d([x,y+base+.15,z],view3d.lastCamera,box.width,box.height);if(q)points.push(q.x.toFixed(1)+','+q.y.toFixed(1))}
  ring.setAttribute('points',points.join(' '));ring.setAttribute('stroke',brush.mode==='paint'?biomeOf(terrain,brush.biome)?.color||'#fff':brush.mode==='erase'?'#ff7a6b':'#ffd76b');
 };
 const dab=p=>{const terrain=usable();if(!terrain||!p)return;try{if(paintBiome(terrain,{mode:brush.mode,biome:brush.biome,...p,radius})){stroke.changed=true;if(brush.mode==='paint')paintBiomeGround(terrain,{...p,radius})}}catch(error){console.warn('[WarLike] Biome :',error)}};
 canvas.addEventListener('pointerdown',event=>{
  if(event.button!==0||event.altKey||!usable())return;const p=point(event);if(!p)return;
  event.preventDefault();event.stopImmediatePropagation();stroke={id:event.pointerId,changed:false};try{canvas.setPointerCapture(event.pointerId)}catch{}dab(p);show(p);
 },true);
 canvas.addEventListener('pointermove',event=>{
  if(!usable()){svg.style.display='none';return}const p=point(event);show(p);if(!stroke||stroke.id!==event.pointerId)return;
  event.stopImmediatePropagation();const now=performance.now();if(now-last>40){last=now;dab(p)}
 },true);
 const end=event=>{
  if(!stroke||stroke.id!==event.pointerId)return;if(event.type==='pointerup')dab(point(event));const {changed}=stroke;stroke=null;event.stopImmediatePropagation();
  if(changed){record('Gaia · '+(brush?.mode==='erase'?'effacer un biome':brush?.mode==='redraw'?'autre tirage local':'peindre un biome'));notify()}
 };
 canvas.addEventListener('pointerup',end,true);canvas.addEventListener('pointercancel',end,true);canvas.addEventListener('pointerleave',()=>{if(!stroke)svg.style.display='none'});
 document.addEventListener('keydown',event=>{if(event.key==='Escape'&&brush){event.stopImmediatePropagation();setBiomeBrush(null)}},true);
 document.addEventListener('warlike:change',()=>{if(!usable()||!state.selected.includes(brush.terrain)){brush=null;svg.style.display='none'}});
}

/** One line under the card after a library action; it survives the redraw that follows. */
let message='';
function download(doc){const url=URL.createObjectURL(new Blob([JSON.stringify(doc,null,1)],{type:'application/json'})),a=element('a');a.href=url;a.download='biome-'+(doc.name.normalize('NFD').replace(/[^a-z0-9]+/gi,'-').replace(/^-|-$/g,'').toLowerCase()||'gaia')+'.warlike-biome.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1500)}
/** Draws the biome map from above, north up, over the relief. */
function drawMap(canvas,terrain){
 const g=canvas.getContext('2d'),map=terrain.gaiaBiomes3d,sampler=biomeSampler(terrain),t=terrain.terrainHeightfield,n=96;canvas.width=canvas.height=n;const image=g.createImageData(n,n),colors=[[86,98,90],...map.biomes.map(b=>[1,3,5].map(i=>parseInt(b.color.slice(i,i+2),16)))];
 for(let z=0;z<n;z++)for(let x=0;x<n;x++){const wx=t.offsetX+((x+.5)/n-.5)*t.size,wz=t.offsetZ+((z+.5)/n-.5)*t.size,w=sampler.weights(wx,wz),h=heightfieldAt3d(t,wx,wz)||0,h2=heightfieldAt3d(t,wx+2,wz+2)??h,light=Math.max(.55,Math.min(1.35,1+(h2-h)*.18)),i=(z*n+x)*4;for(let k=0;k<3;k++)image.data[i+k]=Math.min(255,w.reduce((s,v,j)=>s+v*colors[j][k],0)*light);image.data[i+3]=255}
 g.putImageData(image,0,0);
}

export function renderGaiaBiomeInspector(parent,terrain){
 if(!validTerrainHeightfield(terrain?.terrainHeightfield))return;install();
 const details=element('details','inspector-component gaia-road-inspector');details.open=true;details.dataset.componentKey='gaiaBiomes3d';details.dataset.componentTitle='🌍 Biomes du terrain';
 const fields=element('div','component-content gaia-road-fields');details.append(element('summary','','🌍 Biomes du terrain'),fields);parent.append(details);
 const locked=state.playing;if(terrain.gaiaBiomes3d!=null&&!validBiomeMap(terrain.gaiaBiomes3d)){fields.append(element('p','gaia-road-hint','Carte des biomes d’une autre version : conservée sans modification.'));return}
 const map=terrain.gaiaBiomes3d,commit=(label,change)=>{if(locked)return;try{change()}catch(error){info.textContent=String(error.message||error);return}record('Gaia · '+label);notify()};
 const button=(text,run,{title='',pressed=false}={})=>{const b=element('button','',text);b.type='button';b.disabled=locked;b.title=title;if(pressed)b.classList.add('active');b.setAttribute('aria-pressed',String(pressed));b.onclick=run;return b};
 const row=(label,input,box=fields)=>{const r=element('label','gaia-road-property');input.setAttribute('aria-label','Biomes · '+label);input.disabled=locked;r.append(element('span','',label),input);box.append(r);return input};
 const number=(label,value,min,max,step,change,box)=>{const input=element('input');Object.assign(input,{type:'number',min:String(min),max:String(max),step:String(step),value:String(Math.round(value*100)/100)});input.onchange=()=>{const v=Number(input.value);if(!input.value.trim()||!Number.isFinite(v)||v<min||v>max){input.setCustomValidity('Entre '+min+' et '+max+'.');input.reportValidity();return}change(v)};input.oninput=()=>input.setCustomValidity('');return row(label,input,box)};
 const info=element('p','gaia-road-hint',!map?.biomes.length?'Ajoute un biome, puis peins-le dans la vue Scène.':brush?'Peins dans la vue Scène. Échap pour terminer.':'Choisis « Peindre » sur un biome, puis glisse dans la vue Scène.');fields.append(info);
 if(map?.biomes.length){const view=element('canvas','gaia-biome-map');view.setAttribute('aria-label','Carte des biomes');drawMap(view,terrain);fields.append(view)}
 const tool=(mode,biome='')=>!!brush&&brush.terrain===terrain.id&&brush.mode===mode&&(mode!=='paint'||brush.biome===biome),toggle=(mode,biome='')=>()=>setBiomeBrush(tool(mode,biome)?null:{terrain:terrain.id,mode,biome});
 for(const b of map?.biomes||[]){
  const box=element('details','gaia-spawner-item gaia-biome'),head=element('div','gaia-biome-row'),swatch=element('span','gaia-biome-swatch');swatch.style.background=b.color;head.append(swatch,element('span','gaia-biome-name',b.name),button('🖌 Peindre',toggle('paint',b.id),{pressed:tool('paint',b.id),title:'Peindre « '+b.name+' » dans la vue Scène'}));fields.append(head);
  const name=element('input');name.value=b.name;name.maxLength=60;name.onchange=()=>commit('nom du biome',()=>updateBiome(terrain,b.id,{name:name.value}));
  const color=element('input');color.type='color';color.value=b.color;color.onchange=()=>commit('couleur du biome',()=>updateBiome(terrain,b.id,{color:color.value}));
  box.append(element('summary','','Réglages · '+b.name));row('Nom',name,box);row('Couleur sur la carte',color,box);
  const rule=(label,key,min,max,step)=>number(label,b.ground[key],min,max,step,v=>commit('sol de '+b.name,()=>{updateBiome(terrain,b.id,{ground:{[key]:v}});paintBiomeGround(terrain)}),box),kind=(label,key)=>{const s=element('select');for(const [v,l] of [['grass','Herbe'],['soil','Terre'],['rock','Roche'],['sand','Sable'],['snow','Neige']]){const o=element('option','',l);o.value=v;o.selected=b.ground[key]===v;s.append(o)}s.onchange=()=>commit('sol de '+b.name,()=>{updateBiome(terrain,b.id,{ground:{[key]:s.value}});paintBiomeGround(terrain)});row(label,s,box)};
  kind('Sol principal','base');kind('Taches de','patch');rule('Quantité de taches (0 à 1)','patches',0,1,.05);rule('Roche au-delà de (°)','rockSlope',5,90,1);rule('Neige au-dessus de (m)','snowHeight',-1000,9000,1);rule('Sable au-dessous de (m)','sandHeight',-1000,9000,1);
  const planted=spawnersOf(b.id);for(const s of planted)box.append(button('🌱 '+s.name+' ›',()=>{state.selected=[s.id];notify()},{title:'Régler ce semeur'}));
  box.append(button('＋ Ajouter un semeur',()=>commit('semeur de '+b.name,()=>{const id=state.nextId++,group=planted[0]?.parentId??null;state.entities.push(spawnerEntity(id,'Semeur · '+b.name,{...defaultGaiaSpawner(id*13),biome:b.id},[0,0],group));state.selected=[id]})),button('Étendre à tout le terrain',()=>commit('étendre '+b.name,()=>{fillBiome(terrain,b.id);paintBiomeGround(terrain)})),
   button('⭐ Garder dans mes biomes',()=>{try{message=keepBiome(exportBiome(terrain,b.id,state.entities))==='added'?'« '+b.name+' » est disponible dans tous tes projets.':'« '+b.name+' » mis à jour dans tes biomes.'}catch(error){message=String(error.message||error)}notify()},{title:'Le retrouver dans tous les projets de ce navigateur'}),button('⬇ Exporter',()=>download(exportBiome(terrain,b.id,state.entities)),{title:'Fichier à garder ou à partager'}),
   button('Supprimer ce biome',()=>commit('supprimer '+b.name,()=>{const ids=new Set(planted.map(s=>s.id)),groups=new Set(planted.map(s=>s.parentId));removeBiome(terrain,b.id);keepEntities(o=>!ids.has(o.id));const parents=new Set(state.entities.map(o=>o.parentId));keepEntities(o=>!(groups.has(o.id)&&/^Biome · /.test(o.name)&&!parents.has(o.id)))})));fields.append(box);
 }
 const tools=element('div','gaia-spawner-actions');if(map?.biomes.length)tools.append(button('Effacer',toggle('erase'),{pressed:tool('erase'),title:'Rend la zone au terrain de base'}),button('🎲 Autre tirage ici',toggle('redraw'),{pressed:tool('redraw'),title:'Replante la zone peinte autrement, sans toucher au reste'}));fields.append(tools);
 if(map?.biomes.length){number('Rayon du pinceau (m)',radius,1,500,1,v=>{radius=v});number('Transition (m)',map.transition,0,80,1,v=>commit('transition',()=>{setBiomeTransition(terrain,v);paintBiomeGround(terrain)}))}
 let mine=/** @type {ReturnType<typeof biomeLibrary>} */([]);try{mine=biomeLibrary()}catch(error){message=String(error.message||error)}
 const bring=(label,doc)=>commit(label,()=>{const made=importBiome(terrain,doc,{nextId:state.nextId,assetFor:get3dAsset});state.nextId=made.nextId;state.entities.push(...made.entities);brush={terrain:terrain.id,mode:'paint',biome:made.biome.id};message=made.missing.length?made.missing.length+' modèle(s) absent(s) de ce projet : '+made.missing.slice(0,3).join(', ')+'. Ils apparaîtront une fois importés.':'« '+made.biome.name+' » ajouté : peins-le dans la vue Scène.'});
 if((map?.biomes.length||0)<BIOME_LIMIT){
  const add=element('select');for(const [v,l] of [['','Ajouter un biome…'],...Object.entries(gaiaBiomes).map(([id,b])=>[id,b.label]),['custom','Biome personnalisé (vide)'],...mine.map(m=>['mine:'+m.key,'⭐ '+m.doc.name])]){const o=element('option','',l);o.value=v;add.append(o)}
  add.onchange=()=>{const id=add.value;if(!id)return;if(id.startsWith('mine:')){const own=mine.find(m=>'mine:'+m.key===id);if(own)bring('ajouter un de mes biomes',own.doc);return}commit('ajouter un biome',()=>{
   const preset=id==='custom'?'':id,biome=addBiome(terrain,{name:preset?gaiaBiomes[preset].label:'Mon biome',preset}),group=spawnerEntity(state.nextId++,'Biome · '+biome.name,null);delete group.gaiaSpawner3d;state.entities.push(group);
   const list=preset?biomeSpawners(preset,get3dAsset,1+Math.floor(Math.random()*999000)):[{name:'Semeur · '+biome.name,spawner:defaultGaiaSpawner(1+Math.floor(Math.random()*999000))}];
   for(const s of list)state.entities.push(spawnerEntity(state.nextId++,s.name,{...gaiaSpawnerSettings(s.spawner),biome:biome.id},[0,0],group.id));brush={terrain:terrain.id,mode:'paint',biome:biome.id}})};
  row('Ajouter',add);
  const file=element('input');file.type='file';file.accept='.json,application/json';file.onchange=async()=>{const picked=file.files?.[0];if(!picked)return;const text=picked.size>400000?'x':await picked.text();bring('importer un biome',text)};row('Importer un fichier',file);
 }
 if(mine.length){const box=element('details','gaia-spawner-item');box.append(element('summary','','Mes biomes ('+mine.length+')'));for(const m of mine)box.append(button('Oublier « '+m.doc.name+' »',()=>{forgetBiome(m.key);message='« '+m.doc.name+' » retiré de tes biomes. Les terrains qui l’utilisent ne changent pas.';notify()}));fields.append(box)}
 if(message){const note=element('p','gaia-road-hint',message);note.dataset.gaia='library';note.setAttribute('role','status');fields.append(note);message=''}
}
