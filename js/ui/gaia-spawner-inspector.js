// Inspector of a Gaia spawner (js/core/gaia-spawner.js): what it plants, where, and under which rules; and the actions of
// GameObject > Gaia. Every change is one Undo step. No gameplay: a spawner is scene data.
import {state,notify} from '../core/state.js';
import {record} from '../core/history.js';
import {get3dAsset,allAssets3d} from '../assets/catalog-3d.js';
import {view3d} from '../core/viewport-3d-shared.js';
import {gaiaPlanting,emptyRejections} from '../core/gaia-planting.js';
import {gaiaSpawnerSettings,defaultGaiaSpawner,spawnerItemFor,spawnerEntity,spawnerCenter,biomeSpawners,gaiaBiomes,SPAWNER_LAYERS,SPAWNER_ITEMS} from '../core/gaia-spawner.js';
import {biomeOf} from '../core/gaia-biome-map.js';
import {createGaiaWorld,gaiaWorlds} from '../core/gaia-world-presets.js';

const element=(tag,className,text)=>{const node=document.createElement(tag);if(className)node.className=className;if(text!==undefined)node.textContent=text;return node};
const layerLabels={grass:'Herbe',soil:'Terre',rock:'Roche',sand:'Sable',snow:'Neige'};
const where=()=>{const t=view3d.target;return Array.isArray(t)&&Number.isFinite(t[0])&&Number.isFinite(t[2])?[t[0],t[2]]:[0,0]};
const newSeed=()=>1+Math.floor(Math.random()*999998);
const add=(entities,label,selected)=>{state.entities.push(...entities);state.selected=[selected??entities[0].id];record('Gaia · '+label);notify()};
export const hasGaiaTerrain=()=>state.entities.some(o=>o?.terrainHeightfield);

export function createGaiaBiome(id){
 if(state.playing)return false;const at=where(),group={...spawnerEntity(state.nextId++,'Biome · '+gaiaBiomes[id].label,null,at)};delete group.gaiaSpawner3d;
 add([group,...biomeSpawners(id,get3dAsset,newSeed()).map(s=>spawnerEntity(state.nextId++,s.name,s.spawner,at,group.id))],'semer '+gaiaBiomes[id].label,group.id);return true;
}
export function createEmptySpawner(){
 if(state.playing)return false;const spawner=defaultGaiaSpawner(newSeed()),oak=get3dAsset('warlike-kit2-oak-tree');if(oak)spawner.items=[spawnerItemFor(oak)];
 add([spawnerEntity(state.nextId++,'Semeur Gaia',{...spawner,shape:'circle'},where())],'semeur');return true;
}
export function createWorld(id,size=240){
 if(state.playing)return false;const world=createGaiaWorld(id,{size,seed:newSeed(),firstId:state.nextId,assetFor:get3dAsset});state.nextId=world.nextId;
 // One atmosphere per scene: an existing one stays in charge.
 const entities=state.entities.some(o=>o?.volume?.fog===true)?world.entities.filter(o=>!o.volume):world.entities;
 add(entities,'monde '+gaiaWorlds[id].label,world.terrain.id);document.getElementById('focusObject')?.click();return true;
}

export function renderGaiaSpawnerInspector(parent,object){
 if(!object?.gaiaSpawner3d)return;
 const details=element('details','inspector-component gaia-road-inspector');details.open=true;details.dataset.componentKey='gaiaSpawner3d';details.dataset.componentTitle='🌱 Semeur Gaia';
 const fields=element('div','component-content gaia-road-fields');details.append(element('summary','','🌱 Semeur Gaia'),fields);parent.append(details);
 const s=gaiaSpawnerSettings(object.gaiaSpawner3d),locked=state.playing;
 if(!s){fields.append(element('p','gaia-road-hint','Données d’une autre version : conservées sans modification.'));return}
 if(!locked)gaiaPlanting.sync(state.entities);const plan=gaiaPlanting.plan(object.id),planted=plan?gaiaPlanting.estimate(plan):{total:0,exact:true,limited:false,rejected:emptyRejections()},lost=Object.entries({biome:'hors du biome',slope:'pente',height:'altitude',layer:'type de sol',cluster:'bosquets',occupied:'place occupée',spacing:'espacement'}).map(([k,l])=>[planted.rejected[k],l]).filter(([n])=>n).sort((a,b)=>b[0]-a[0]);
 const info=element('p','gaia-road-hint',!hasGaiaTerrain()?'Aucun terrain Gaia dans la scène : rien à semer. Crée un monde avec GameObject › Gaia.':(planted.exact?'':'environ ')+planted.total.toLocaleString('fr-FR')+' éléments plantés'+(planted.limited?' (maximum atteint)':'')+(lost.length?' · écartés surtout par : '+lost.slice(0,2).map(l=>l[1]).join(', '):''));info.dataset.gaia='count';fields.append(info);
 const edit=(label,change)=>{if(locked)return;const next=gaiaSpawnerSettings(object.gaiaSpawner3d);change(next);object.gaiaSpawner3d=gaiaSpawnerSettings(next);record('Semeur Gaia · '+label);notify()};
 const row=(label,input,box=fields)=>{const r=element('label','gaia-road-property');input.setAttribute('aria-label','Semeur Gaia · '+label);input.disabled=locked;r.append(element('span','',label),input);box.append(r);return input};
 const number=(label,value,min,max,step,change,box)=>{const input=element('input');Object.assign(input,{type:'number',min:String(min),max:String(max),step:String(step),value:String(Math.round(value*1000)/1000)});
  input.onchange=()=>{const v=Number(input.value);if(!input.value.trim()||!Number.isFinite(v)||v<min||v>max){input.setCustomValidity('Entre '+min+' et '+max+'.');input.reportValidity();return}edit(label,n=>change(n,v))};input.oninput=()=>input.setCustomValidity('');return row(label,input,box)};
 const select=(label,value,options,change,box)=>{const input=element('select');for(const [v,t] of options){const o=element('option','',t);o.value=v;o.selected=v===value;input.append(o)}input.onchange=()=>edit(label,n=>change(n,input.value));return row(label,input,box)};
 const button=(text,run,title)=>{const b=element('button','',text);b.type='button';b.disabled=locked;b.title=title||'';b.onclick=run;return b};
 const heading=text=>fields.append(element('h4','',text)),r=s.rules;

 heading('Modèles ('+s.items.length+')');
 s.items.forEach((item,i)=>{
  const asset=get3dAsset(item.assetId),box=element('details','gaia-spawner-item');box.append(element('summary','',(asset?.name||item.assetId+' (absent)')+' · '+Math.round(item.weight*100)/100));fields.append(box);
  number('Fréquence',item.weight,0,100,.1,(n,v)=>{n.items[i].weight=v},box);number('Hauteur (m)',item.height,.05,200,.1,(n,v)=>{n.items[i].height=v;n.items[i].draw=null},box);number('Variation de taille',item.variation,0,.9,.05,(n,v)=>{n.items[i].variation=v},box);
  number('Suivre la pente',item.align,0,1,.1,(n,v)=>{n.items[i].align=v},box);number('Vent',item.wind,0,2,.05,(n,v)=>{n.items[i].wind=v},box);number('Visible jusqu’à (m)',item.draw,10,4000,10,(n,v)=>{n.items[i].draw=v},box);
  const leaf=element('input');leaf.type='color';leaf.value=item.leaf||'#579a3f';leaf.onchange=()=>edit('couleur du feuillage',n=>{n.items[i].leaf=leaf.value});row('Couleur du feuillage'+(item.leaf?'':' (d’origine)'),leaf,box);
  select('Collision',item.collide,[['none','Aucune'],['trunk','Tronc'],['full','Entière']],(n,v)=>{n.items[i].collide=v},box);box.append(button('Retirer ce modèle',()=>edit('retirer un modèle',n=>n.items.splice(i,1))));
 });
 if(s.items.length<SPAWNER_ITEMS){
  // The Library has thousands of models: found by typing, as in its own search.
  const search=element('input');search.type='search';search.placeholder='Ajouter : arbre, rock, ruin…';row('Ajouter un modèle',search);const list=element('div','gaia-spawner-results');fields.append(list);
  search.oninput=()=>{const words=search.value.toLowerCase().split(/\s+/).filter(Boolean);list.replaceChildren();if(!words.length||words.join('').length<2)return;const seen=new Set(s.items.map(i=>i.assetId));
   for(const a of allAssets3d().filter(a=>a.shape==='glb'&&!seen.has(a.id)&&!/damaged/.test(a.id)&&words.every(w=>(a.name+' '+a.id+' '+(a.packName||'')).toLowerCase().includes(w))).slice(0,12))list.append(button('＋ '+a.name+(a.packName?' · '+a.packName:''),()=>edit('ajouter '+a.name,n=>n.items.push(spawnerItemFor(a)))))};
 }
 heading('Zone');
 if(s.biome){const b=state.entities.map(t=>biomeOf(t,s.biome)).find(Boolean);fields.append(element('p','gaia-road-hint','Plante dans le biome peint : '+(b?.name||'supprimé')+'. Il se peint depuis l’Inspector du terrain.'))}
 else{const every=element('input');every.type='checkbox';every.checked=s.everywhere===true;every.onchange=()=>edit('biomes peints',n=>{n.everywhere=every.checked});row('Aussi dans les biomes peints',every)}
 select('Forme',s.shape,[['terrain','Tout le terrain'],['circle','Cercle'],['rect','Rectangle']],(n,v)=>{n.shape=v});
 if(s.shape==='circle')number('Rayon (m)',s.radius,1,2000,1,(n,v)=>{n.radius=v});
 if(s.shape==='rect'){number('Largeur (m)',s.width,1,4000,1,(n,v)=>{n.width=v});number('Profondeur (m)',s.depth,1,4000,1,(n,v)=>{n.depth=v})}
 if(s.shape!=='terrain'){number('Bord progressif (m)',r.edge,0,200,.5,(n,v)=>{n.rules.edge=v});fields.append(element('p','gaia-road-hint','Le centre est la position de cet objet ('+spawnerCenter(object).map(v=>v.toFixed(0)).join(' ; ')+' m).'))}
 heading('Règles de placement');
 number('Densité (par 100 m²)',r.density,0,200,.1,(n,v)=>{n.rules.density=v});number('Espacement minimum (m)',r.spacing,0,200,.1,(n,v)=>{n.rules.spacing=v});
 number('Pente minimum (°)',r.slopeMin,0,90,1,(n,v)=>{n.rules.slopeMin=v});number('Pente maximum (°)',r.slopeMax,0,90,1,(n,v)=>{n.rules.slopeMax=v});
 number('Altitude minimum (m)',r.heightMin,-1000,9000,1,(n,v)=>{n.rules.heightMin=v});number('Altitude maximum (m)',r.heightMax,-1000,9000,1,(n,v)=>{n.rules.heightMax=v});
 const ground=element('div','gaia-spawner-layers');for(const l of SPAWNER_LAYERS){const label=element('label'),box=element('input');box.type='checkbox';box.checked=r.layers.includes(l);box.disabled=locked;box.setAttribute('aria-label','Semeur Gaia · Sol '+layerLabels[l]);box.onchange=()=>edit('type de sol',n=>{n.rules.layers=box.checked?[...n.rules.layers,l]:n.rules.layers.filter(x=>x!==l)});label.append(box,layerLabels[l]);ground.append(label)}fields.append(ground);
 number('Couverture en bosquets (0 à 1)',r.coverage,0,1,.05,(n,v)=>{n.rules.coverage=v});number('Taille des bosquets (m)',r.clusterSize,2,2000,1,(n,v)=>{n.rules.clusterSize=v});
 heading('Laisser libre (m)');
 number('Bord des routes',r.roadMargin,0,50,.5,(n,v)=>{n.rules.roadMargin=v});number('Bord de l’eau',r.waterMargin,0,50,.5,(n,v)=>{n.rules.waterMargin=v});number('Autour des objets',r.objectMargin,0,50,.5,(n,v)=>{n.rules.objectMargin=v});
 heading('Tirage');number('Graine',s.seed,1,999999,1,(n,v)=>{n.seed=v});
 const actions=element('div','gaia-spawner-actions');actions.append(button('🎲 Autre tirage',()=>edit('autre tirage',n=>{n.seed=newSeed()}),'Mêmes règles, autres places'));
 actions.append(button(s.enabled?'Masquer les plantations':'Afficher les plantations',()=>edit(s.enabled?'masquer':'afficher',n=>{n.enabled=!n.enabled})));fields.append(actions);
}
