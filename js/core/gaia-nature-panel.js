// Scene View panel of Gaia nature: relief generator, automatic paint by slope and
// altitude, the stylised look, and filling the vegetation and rock scatter.
// Every action edits the selected terrain entity and is one Undo step.
import {terrainBiomePresets,terrainBiomeSettings,terrainReliefPresets,terrainReliefLabels,generateTerrainRelief,autoPaintTerrain,terrainNatureLook,keepObjectsOnTerrain} from './gaia-terrain-generator.js';
import {scatterInstances,ensureTerrainScatter,scatterKinds,scatterKindIds,fillTerrainScatter,validTerrainScatter} from './gaia-scatter.js';
import {planGaiaBuildings,settlementProfiles} from './gaia-city-builder.js';
import {validRiver,carveRiverBed} from './gaia-water.js';
import {validTerrainHeightfield} from './gaia-terrain-physics.js';

// The Inspector is rebuilt by renderInspector on notifications. Keep one live set of
// authoring controls and reattach it; never recreate a draft or write to a scene on mount.
let inspectorMount=null;
export function registerGaiaInspector(mount){inspectorMount=mount}
export function mountGaiaInspector(root,object){inspectorMount?.(root,object)}

const make=(tag,props={})=>Object.assign(document.createElement(tag),props);
export const gaiaCategories=Object.freeze([
 ['relief','Terrain'],['sculpt','Sculpture'],['surface','Textures'],
 ['vegetation','Végétation'],['water','Eau'],['roads','Routes']
]);
export function gaiaCategoriesFor(kind){
 return kind==='terrain'?gaiaCategories.map(([id])=>id):kind==='road'?['roads']:kind==='water'?['water']:[];
}
export function createGaiaInspectorPanel({onCategoryChange}){
 const panel=make('section',{className:'warlike-gaia-terrain-tools gaia-inspector-workspace'});
 panel.setAttribute('aria-label','Gaia · Création de terrain');
 const heading=make('div',{className:'gaia-inspector-heading',textContent:'Gaia · Création de terrain'});
 const context=make('small',{className:'gaia-context'});
 const nav=make('div',{className:'gaia-category-nav'});nav.setAttribute('role','group');nav.setAttribute('aria-label','Catégories Gaia');
 const content=make('div',{className:'gaia-category-content'});
 const status=make('p',{className:'gaia-tool-status'});status.setAttribute('role','status');
 const buttons={},pages={};let category=null,allowed=[];
 for(const [id,title] of gaiaCategories){
  const button=make('button',{type:'button',textContent:title});button.dataset.gaiaCategory=id;
  button.setAttribute('aria-pressed','false');
  const page=make('section',{className:'gaia-category-page',hidden:true});page.dataset.gaiaPage=id;
  page.setAttribute('aria-label',title);
  buttons[id]=button;pages[id]=page;nav.append(button);content.append(page);
  button.onclick=()=>select(id);
 }
 panel.append(heading,context,nav,content,status);
 function select(id){
  if(!allowed.includes(id)||id===category)return;
  const previous=category;category=id;
  for(const [key] of gaiaCategories){pages[key].hidden=key!==id;buttons[key].setAttribute('aria-pressed',String(key===id))}
  status.textContent='';onCategoryChange?.(id,previous);
 }
 function setContext(kind,label){
  allowed=gaiaCategoriesFor(kind);context.textContent=label||'';
  for(const [id] of gaiaCategories)buttons[id].hidden=!allowed.includes(id);
  if(!allowed.includes(category)){
   if(allowed.length)select(allowed[0]);
   else{category=null;for(const [id] of gaiaCategories){pages[id].hidden=true;buttons[id].setAttribute('aria-pressed','false')}}
  }
 }
 return {panel,pages,select,setContext,category:()=>category,status};
}

const suggestedHeight={hills:.08,mountains:.28,cliffs:.18,valley:.22,plateau:.14,island:.12};
// The preview owns its terrain and proposed buildings. No editor state, scene objects or history
// are written until Apply. The result uses the existing portable Gaia schemas.
const biomeCover={
 temperate:{grass:6,bush:4,tree:3,rock:2},savanna:{grass:5,bush:2,tree:1,rock:2},
 tropical:{grass:6,bush:8,tree:9,rock:2},desert:{rock:4},canyon:{rock:7,bush:1},
 alpine:{pine:6,rock:5,grass:2},tundra:{pine:1,rock:4},wetland:{grass:8,bush:6,tree:2},
 coast:{grass:5,tree:2,rock:4},volcanic:{rock:8},wasteland:{rock:6,bush:1},farmland:{grass:8,tree:1}
};
export function planGaiaTerrain(terrain,{biome='temperate',cover=1,profile='',limit=20,firstId,...options}={},entities=[]){
 if(!terrain||!Object.hasOwn(biomeCover,biome))throw Error('Choisir un biome');
 if(terrain.terrainScatter3d!=null&&!validTerrainScatter(terrain.terrainScatter3d))throw Error('Végétation existante illisible');
 const {x,y,w,depth3d,elevation3d,id,terrainRevision3d}=terrain;
 const draft={x,y,w,depth3d,elevation3d,id,terrainRevision3d};
 if(validTerrainHeightfield(terrain.terrainHeightfield)){
  const t=terrain.terrainHeightfield;
  draft.w=draft.depth3d=t.size*64;
  draft.x=(t.offsetX-t.size/2)*64;draft.y=(t.offsetZ-t.size/2)*64;
 }
 const preset=terrainBiomeSettings(biome,{size:options.size});
 const result=generateTerrainRelief(draft,{...preset.relief,...options});
 const seed=result.settings.seed;
 draft.terrainNature3d=terrainNatureLook({seed,blendRadius:1});
 autoPaintTerrain(draft,preset.paint);
 // Re-cut rivers that run across this tile. Never edit neighbouring tiles.
 for(const o of entities){
  if(o?.enabled!==false&&validRiver(o?.gaiaRiver3d))carveRiverBed(o.gaiaRiver3d,[draft],{allowOutside:true});
 }
 const scatter=ensureTerrainScatter(draft);
 scatter.seed=seed;
 for(const [kind,density] of Object.entries(biomeCover[biome])){
  const count=Math.round(density*cover);
  if(count>0)fillTerrainScatter(draft,{kind,density:count});
 }
 const scene=entities.map(o=>o===terrain?draft:o);
 const buildings=profile?planGaiaBuildings(draft,scene,{profile,limit,seed,firstId}):[];
 return {draft,buildings,instances:scatterInstances(draft,scene.concat(buildings))};
}

function drawGaiaPlan(canvas,{draft,instances,buildings}){
 const t=draft.terrainHeightfield,n=t.resolution,ctx=canvas.getContext('2d');
 const colors={grass:[121,158,78],soil:[157,120,87],sand:[222,198,144],rock:[137,139,145],snow:[234,243,250]};
 const px=canvas.width/n;
 for(let z=0;z<n;z++)for(let x=0;x<n;x++){
  const i=z*n+x,h=t.heights[i];
  const slope=(t.heights[i-(x?1:0)]+t.heights[i-(z?n:0)]-2*h)*t.height*(n-1)/t.size;
  const light=Math.max(.5,Math.min(1.3,.85+h*.25+slope*.4));
  ctx.fillStyle='rgb('+colors[t.paint[i]].map(c=>Math.round(c*light)).join(',')+')';
  ctx.fillRect(x*px,z*px,Math.ceil(px),Math.ceil(px));
 }
 for(const [kind,chunks] of Object.entries(instances.kinds)){
  if(kind==='grass')continue;
  ctx.fillStyle=kind==='rock'?'#514c46':kind==='bush'?'#476535':'#173e2c';
  const d=kind==='tree'||kind==='pine'?2:1;
  for(const {data} of chunks)for(let i=0;i<data.length;i+=14){
   ctx.fillRect(((data[i]-t.offsetX)/t.size+.5)*canvas.width,((data[i+2]-t.offsetZ)/t.size+.5)*canvas.height,d,d);
  }
 }
 for(const b of buildings){
  const scale=canvas.width/t.size;
  const x=((b.x+b.w/2)/64-t.offsetX+t.size/2)*scale;
  const z=((b.y+b.depth3d/2)/64-t.offsetZ+t.size/2)*scale;
  const w=Math.max(3,b.w/64*scale),d=Math.max(3,b.depth3d/64*scale);
  ctx.save();ctx.translate(x,z);ctx.rotate(-b.rotation*Math.PI/180);
  ctx.fillStyle='#372719';ctx.fillRect(-w/2-1,-d/2-1,w+2,d+2);
  ctx.fillStyle='#ffcb70';ctx.fillRect(-w/2,-d/2,w,d);ctx.restore();
 }
}

export function createGaiaNaturePanel({selectedTerrain,record,notify,isPlaying,sceneState,entities=()=>sceneState?.entities??[],pages,status}){
 let section=pages.relief;
 const heading=text=>{const h=make('h4',{textContent:text});section.append(h)};
 const row=(caption,control,key)=>{const label=make('label',{className:'gaia-field'});label.append(make('span',{textContent:caption}),control);control.dataset.gaiaNature=key;control.setAttribute('aria-label',caption);section.append(label);return control};
 const number=(caption,key,min,max,step,value)=>row(caption,make('input',{type:'number',min,max,step,value:String(value)}),key);
 const refreshRanges=[];
 const range=(caption,key,value)=>{
  const input=row(caption,make('input',{type:'range',min:'0',max:'1',step:'.05',value:String(value)}),key);
  const label=input.parentNode;
  label.className+=' gaia-range';
  const readout=make('span',{className:'gaia-range-value'});
  readout.setAttribute('aria-hidden','true');
  label.append(readout);
  const refresh=()=>{
   readout.textContent=Math.round(Number(input.value)*100)+' %';
   input.setAttribute('aria-valuetext',readout.textContent);
  };
  input.oninput=refresh;
  refreshRanges.push(refresh);
  refresh();
  return input;
 };
 const button=(text,key,title)=>{const b=make('button',{type:'button',textContent:text,title});b.dataset.gaiaNatureAction=key;section.append(b);return b};
 heading('Génération du relief');
 const mode=row('Mode',make('select'),'mode');
 mode.append(make('option',{value:'manual',textContent:'Manuel'}),make('option',{value:'procedural',textContent:'Procédural'}));
 const manualHint='Choisis un biome et la forme du terrain. Générer remplace le relief. Annuler permet de revenir en arrière.';
 const hintMode=make('p',{className:'gaia-hint',textContent:manualHint});section.append(hintMode);
 const biome=row('Biome',make('select'),'biome');
 biome.append(make('option',{value:'',textContent:'Personnalisé'}));
 for(const [id,b] of Object.entries(terrainBiomePresets))biome.append(make('option',{value:id,textContent:b.label}));
 const preset=row('Type',make('select'),'preset');
 for(const id of terrainReliefPresets)preset.append(make('option',{value:id,textContent:terrainReliefLabels[id]}));
 const size=number('Taille (m)','size',10,1000,10,200);
 const height=number('Hauteur max (m)','height',1,320,1,56);
 const seed=number('Graine','seed',1,999999,1,1);
 const detail=range('Détail','detail',.55);
 const erosion=range('Érosion','erosion',.4);
 const terraces=number('Strates (0 = auto)','terraces',0,16,1,0);
 const follow=row('Garder les objets sur le sol',make('input',{type:'checkbox',checked:true}),'follow');
 const generate=button('Générer le relief','generate','Remplace le relief du terrain sélectionné (Annuler pour revenir)');
 preset.onchange=()=>{snow.checked=preset.value==='mountains'||preset.value==='valley';height.value=String(Math.round(Math.min(320,Math.max(4,(Number(size.value)||200)*suggestedHeight[preset.value]))))};

 const procedural=make('div',{hidden:true,className:'gaia-fields'});
 section.append(procedural);
 section=procedural;
 const cover=range('Densité du décor','cover',.8);
 heading('Construction');
 const profile=row('Bâtiments',make('select'),'profile');
 profile.append(make('option',{value:'',textContent:'Aucun ajout'}));
 for(const [id,p] of Object.entries(settlementProfiles))profile.append(make('option',{value:id,textContent:p.label}));
 const limit=number('Maximum de bâtiments','limit',1,40,1,20);
 const cityHint=make('p',{className:'gaia-hint',textContent:'Les bâtiments en jaune suivent les routes ou forment un groupe si le terrain n’en a pas. Les bâtiments existants sont conservés.'});
 section.append(cityHint);
 profile.onchange=()=>{limit.parentNode.hidden=cityHint.hidden=!profile.value};
 profile.onchange();
 heading('Aperçu du terrain');
 const shuffle=button('Nouvelle graine','shuffle','Proposer un autre terrain sans modifier la scène');
 const preview=button('Aperçu','preview','Calculer une vue du dessus sans modifier la scène');
 const map=make('canvas',{width:256,height:256,hidden:true});
 map.setAttribute('aria-label','Aperçu du terrain, du décor et des bâtiments, vue du dessus');
 map.setAttribute('style','width:100%;max-width:256px;height:auto;aspect-ratio:1;border-radius:6px;align-self:center');
 const summary=make('p',{className:'gaia-hint'});
 section.append(map,summary);
 const apply=button('Appliquer le terrain','applyProcedural','Remplacer le relief, les textures et le décor du terrain sélectionné en une seule opération annulable');
 apply.disabled=true;
 let plan=null;
 const discard=()=>{plan=null;map.hidden=true;summary.textContent='';apply.disabled=true};
 const settings=()=>({biome:biome.value||'temperate',preset:preset.value,size:Number(size.value),height:Number(height.value),
  seed:Number(seed.value),detail:Number(detail.value),erosion:Number(erosion.value),terraces:Number(terraces.value),cover:Number(cover.value),
  profile:profile.value,limit:Number(limit.value),firstId:sceneState?.nextId});
 const version=t=>JSON.stringify([t.terrainRevision3d,t.terrainScatter3d?.revision,t.x,t.y,t.w,t.depth3d,t.elevation3d,
  entities().map(o=>[o.id,o.enabled,o.x,o.y,o.w,o.depth3d,o.h,o.rotation,o.collision3d,o.roadSpline,
   o.roadStreetscape3d?.sidewalkWidth,o.gaiaRiver3d,o.gaiaLake3d]),settings()]);
 for(const control of [biome,preset,size,height,seed,detail,erosion,terraces,cover,profile,limit]){
  control.addEventListener?.('input',discard);control.addEventListener?.('change',discard);
 }
 mode.onchange=()=>{
  discard();
  const active=mode.value==='procedural';
  procedural.hidden=!active;generate.hidden=active;
  hintMode.textContent=active?'Vérifie l’aperçu avant de remplacer le relief, les textures et le décor. Les rivières existantes seront recreusées.':manualHint;
  if(active&&!biome.value){biome.value='temperate';biome.onchange()}
 };
 const propose=()=>{
  discard();
  const terrain=selectedTerrain();
  if(!terrain||isPlaying()||mode.value!=='procedural')return;
  try{
   if(!Number.isInteger(Number(seed.value))||Number(seed.value)<1||Number(seed.value)>999999)throw Error('Graine attendue entre 1 et 999999');
   if(!(Number(size.value)>=10&&Number(size.value)<=1000&&Number(height.value)>=1&&Number(height.value)<=320))throw Error('Vérifier la taille et la hauteur');
   if(!biome.value)throw Error('Choisir un biome pour la génération procédurale');
   const result=planGaiaTerrain(terrain,settings(),entities());
   drawGaiaPlan(map,result);
   const t=result.draft.terrainHeightfield;
   map.hidden=false;summary.textContent=t.size+' × '+t.size+' m · '+result.instances.total+' éléments · graine '+seed.value;
   if(profile.value)summary.textContent+=result.buildings.length?' · '+result.buildings.length+(result.buildings.length===1?' bâtiment à ajouter':' bâtiments à ajouter'):' · Aucun emplacement libre compatible';
   plan={terrain,version:version(terrain),draft:result.draft,buildings:result.buildings};apply.disabled=false;
   status.textContent='Aperçu uniquement. La scène est inchangée.';
  }catch(error){status.textContent=String(error.message||error)}
 };
 preview.onclick=propose;
 shuffle.onclick=()=>{seed.value=String(1+Math.floor(Math.random()*999999));propose()};
 apply.onclick=()=>run('terrain procédural',terrain=>{
  if(!plan||terrain!==plan.terrain||version(terrain)!==plan.version){discard();throw Error('Actualiser l’aperçu')}
  const before=terrain.terrainHeightfield,{draft,buildings}=plan;
  if(buildings.length&&(!sceneState||sceneState.entities!==entities()))throw Error('Scène indisponible');
  for(const key of ['x','y','w','depth3d','terrainHeightfield','terrainRevision3d','terrainNature3d','terrainScatter3d','visible'])terrain[key]=draft[key];
  const moved=follow.checked?keepObjectsOnTerrain(terrain,entities().filter(o=>!o.gaiaRiver3d&&!o.gaiaLake3d),before):0;
  if(buildings.length){
   sceneState.entities.push(...buildings);
   sceneState.nextId=buildings.at(-1).id+1;
  }
  discard();sync(true);
  return 'Terrain appliqué · graine '+seed.value+' · '+moved+' objets ajustés'+(buildings.length?' · '+buildings.length+(buildings.length===1?' bâtiment ajouté':' bâtiments ajoutés'):'');
 });

 section=pages.surface;
 heading('Couleurs selon pente et altitude');
 const rockSlope=number('Roche au-delà de (°)','rockSlope',5,89,1,38);
 const snow=row('Neige au sommet',make('input',{type:'checkbox',checked:true}),'snow');
 const sand=number('Sable sous (m)','sandHeight',0,320,.5,0);
 const paint=button('Peindre automatiquement','autoPaint','Herbe, terre, roche, sable et neige selon la pente et la hauteur');

 biome.onchange=()=>{if(!biome.value)return;const b=terrainBiomeSettings(biome.value,{size:Number(size.value)});preset.value=b.relief.preset;height.value=String(b.relief.height);rockSlope.value=String(b.paint.rockSlope);snow.checked=b.paint.snowLine<=1;sand.value=String(b.paint.sandHeight);};
 heading('Style');
 const look=row('Style nature',make('input',{type:'checkbox',checked:true}),'look');
 const variation=range('Variation des couleurs','variation',.6);
 const strata=range('Strates des falaises','strata',.7);
 const blend=number('Transition (échantillons)','blendRadius',0,4,1,0);blend.title='0 : couleurs historiques ; 1 à 4 : mélange des couches voisines';

 section=pages.vegetation;
 heading('Répartition automatique');
 const kind=row('Élément',make('select'),'kind');
 for(const id of scatterKindIds)kind.append(make('option',{value:id,textContent:scatterKinds[id].label}));
 const density=number('Densité (1 à 9)','density',1,9,1,6);
 const fill=button('Remplir tout le terrain','fill','Place l’élément partout où la pente et la couleur du sol le permettent');
 const clear=button('Retirer cet élément','clear','Vide la densité de cet élément sur tout le terrain');
 const hint=make('p',{className:'gaia-hint',textContent:'Les routes et objets restent dégagés.'});section.append(hint);

 const run=(label,action)=>{
  const terrain=selectedTerrain();
  if(!terrain||isPlaying()){status.textContent='Sélectionner un terrain Gaia (hors Play)';return}
  try{const message=action(terrain);record('Gaia Nature · '+label);notify();status.textContent=message}
  catch(error){status.textContent=label+' : '+String(error.message||error)}
 };
 generate.onclick=()=>run('relief',terrain=>{
  const before=validTerrainHeightfield(terrain.terrainHeightfield)?structuredClone(terrain.terrainHeightfield):null;
  const result=generateTerrainRelief(terrain,{preset:preset.value,size:Number(size.value),height:Number(height.value),seed:Number(seed.value),detail:Number(detail.value),erosion:Number(erosion.value),terraces:Number(terraces.value)});
  const painted=autoPaintTerrain(terrain,{...(biome.value?terrainBiomeSettings(biome.value).paint:{}),rockSlope:Number(rockSlope.value),snowLine:snow.checked?(biome.value?Math.min(.82,terrainBiomeSettings(biome.value).paint.snowLine):.82):1.01,sandHeight:Number(sand.value)});
  const moved=follow.checked?keepObjectsOnTerrain(terrain,entities(),before):0;
  return terrainReliefLabels[result.settings.preset]+' · '+result.size+' m · '+result.resolution+'² échantillons · '+painted+' couleurs'+(moved?' · '+moved+' objet(s) reposé(s)':'');
 });
 paint.onclick=()=>run('couleurs',terrain=>autoPaintTerrain(terrain,{...(biome.value?terrainBiomeSettings(biome.value).paint:{}),rockSlope:Number(rockSlope.value),snowLine:snow.checked?(biome.value?Math.min(.82,terrainBiomeSettings(biome.value).paint.snowLine):.82):1.01,sandHeight:Number(sand.value)})+' échantillons repeints');
 const applyLook=()=>run('style',terrain=>{
  if(!validTerrainHeightfield(terrain.terrainHeightfield))throw Error('sculpter ou générer le terrain d’abord');
  terrain.terrainNature3d=look.checked?terrainNatureLook({...(terrain.terrainNature3d||{}),enabled:true,variation:Number(variation.value),strata:Number(strata.value),blendRadius:Number(blend.value)}):{...(terrain.terrainNature3d||{}),enabled:false};
  terrain.terrainRevision3d=(Number(terrain.terrainRevision3d)||0)+1;
  return look.checked?'Style nature actif':'Couleurs simples';
 });
 look.onchange=applyLook;variation.onchange=applyLook;strata.onchange=applyLook;blend.onchange=applyLook;
 fill.onclick=()=>run('remplir '+kind.value,terrain=>{
  if(!validTerrainHeightfield(terrain.terrainHeightfield))throw Error('sculpter ou générer le terrain d’abord');
  fillTerrainScatter(terrain,{kind:kind.value,density:Number(density.value)});return scatterKinds[kind.value].label+' : densité '+density.value+' partout';
 });
 clear.onclick=()=>run('retirer '+kind.value,terrain=>{
  if(!validTerrainScatter(terrain.terrainScatter3d))return 'Aucune végétation';
  fillTerrainScatter(terrain,{kind:kind.value,density:0});return scatterKinds[kind.value].label+' retiré(s)';
 });
 // Reflect the selected terrain's saved settings in the panel.
 function sync(initial=false){
  const terrain=selectedTerrain();
  if(!terrain||isPlaying())return;
  if(plan&&(terrain!==plan.terrain||version(terrain)!==plan.version))discard();
  const t=terrain.terrainHeightfield,lookData=terrain.terrainNature3d;
  if(initial&&lookData?.seed)seed.value=String(lookData.seed);
  if(initial&&t?.size){size.value=String(Math.round(t.size));height.value=String(Math.round(t.height));}
  else if(initial&&!t)size.value=String(Math.max(10,Math.round((Number(terrain.w)||1280)/64)));
  if(!initial)return;
  look.checked=!lookData||lookData.enabled!==false;
  blend.value=String(terrainNatureLook(lookData)?.blendRadius??0);
  if(lookData&&lookData.enabled!==false){variation.value=String(lookData.variation??.6);strata.value=String(lookData.strata??.7)}
  for(const refresh of refreshRanges)refresh();
 }
 return {sync,scatterKind:()=>kind.value,scatterDensity:()=>Number(density.value)||6};
}
