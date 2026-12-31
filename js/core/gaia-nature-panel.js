// Scene View panel of Gaia nature: relief generator, automatic paint by slope and
// altitude, the stylised look, and filling the vegetation and rock scatter.
// Every action edits the selected terrain entity and is one Undo step.
import {terrainBiomePresets,terrainBiomeSettings,terrainReliefPresets,terrainReliefLabels,generateTerrainRelief,autoPaintTerrain,terrainNatureLook,keepObjectsOnTerrain} from './gaia-terrain-generator.js';
import {scatterKinds,scatterKindIds,fillTerrainScatter,validTerrainScatter} from './gaia-scatter.js';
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
export function createGaiaNaturePanel({selectedTerrain,record,notify,isPlaying,entities=()=>[],pages,status}){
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
 section.append(make('p',{className:'gaia-hint',textContent:'Choisis un biome et la forme du terrain. Générer remplace le relief ; Annuler permet de revenir en arrière.'}));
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
  const t=terrain.terrainHeightfield,lookData=terrain.terrainNature3d;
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
