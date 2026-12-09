// Scene View panel of Gaia nature: relief generator, automatic paint by slope and
// altitude, the stylised look, and filling the vegetation and rock scatter.
// Every action edits the selected terrain entity and is one Undo step.
import {terrainBiomePresets,terrainBiomeSettings,terrainReliefPresets,terrainReliefLabels,generateTerrainRelief,autoPaintTerrain,terrainNatureLook,keepObjectsOnTerrain} from './gaia-terrain-generator.js';
import {scatterKinds,scatterKindIds,fillTerrainScatter,validTerrainScatter} from './gaia-scatter.js';
import {validTerrainHeightfield} from './gaia-terrain-physics.js';

const suggestedHeight={hills:.08,mountains:.28,cliffs:.18,valley:.22,plateau:.14,island:.12};
export function createGaiaNaturePanel({selectedTerrain,record,notify,isPlaying,entities=()=>[],anchor=null}){
 const css='background:#293c43;color:inherit;border:1px solid #66837a;padding:3px 4px;border-radius:3px';
 const make=(tag,props={})=>Object.assign(document.createElement(tag),props);
 const toggle=make('button',{type:'button',textContent:'⛰ Nature…',title:'Relief, couleurs automatiques, style et végétation du terrain sélectionné'});
 toggle.setAttribute('aria-expanded','false');toggle.dataset.gaiaNatureToggle='';
 const panel=make('div',{className:'warlike-gaia-nature-panel',hidden:true});
 panel.setAttribute('role','group');panel.setAttribute('aria-label','Gaia Nature');
 panel.style.cssText='position:absolute;left:12px;bottom:112px;z-index:16;display:none;grid-template-columns:auto 1fr;gap:5px 8px;align-items:center;width:min(340px,86%);max-height:calc(100% - 140px);overflow:auto;background:#1c2a30f2;border:1px solid #5d827c;border-radius:7px;padding:9px 10px;color:#eaf5ed;font:12px system-ui;box-shadow:0 6px 22px #0008';
 const heading=text=>{const h=make('div',{textContent:text});h.style.cssText='grid-column:1/-1;font-weight:600;margin-top:4px;color:#b8e6c9;border-bottom:1px solid #3d5a55;padding-bottom:2px';panel.append(h)};
 const row=(caption,control,key)=>{const label=make('label',{textContent:caption});label.style.whiteSpace='nowrap';control.style.cssText=css+';min-width:0';control.dataset.gaiaNature=key;control.setAttribute('aria-label',caption);panel.append(label,control);return control};
 const number=(caption,key,min,max,step,value)=>row(caption,make('input',{type:'number',min,max,step,value:String(value)}),key);
 const range=(caption,key,value)=>row(caption,make('input',{type:'range',min:'0',max:'1',step:'.05',value:String(value)}),key);
 const button=(text,key,title)=>{const b=make('button',{type:'button',textContent:text,title});b.dataset.gaiaNatureAction=key;b.style.cssText=css+';grid-column:1/-1;cursor:pointer;padding:5px';panel.append(b);return b};
 const status=make('div',{role:'status'});status.style.cssText='grid-column:1/-1;min-height:16px;color:#cfe9dc';

 heading('Relief');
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

 heading('Végétation et rochers');
 const kind=row('Élément',make('select'),'kind');
 for(const id of scatterKindIds)kind.append(make('option',{value:id,textContent:scatterKinds[id].label}));
 const density=number('Densité (1 à 9)','density',1,9,1,6);
 const fill=button('Remplir tout le terrain','fill','Place l’élément partout où la pente et la couleur du sol le permettent');
 const clear=button('Retirer cet élément','clear','Vide la densité de cet élément sur tout le terrain');
 const hint=make('div',{textContent:'Pinceau : outil Gaia « Végétation » ou « Effacer végétation ». Les routes et objets restent dégagés.'});
 hint.style.cssText='grid-column:1/-1;color:#9fbfb3;font-size:11px';
 panel.append(hint,status);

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
 const open=value=>{if(value&&anchor)panel.style.bottom=(anchor.offsetHeight+66)+'px';panel.hidden=!value;panel.style.display=value?'grid':'none';toggle.setAttribute('aria-expanded',String(value))};
 toggle.onclick=()=>{open(panel.hidden);if(!panel.hidden)sync(true)};
 // Reflect the selected terrain's saved settings in the panel.
 function sync(initial=false){
  const terrain=selectedTerrain();
  if(!terrain||isPlaying()){open(false);return}
  const t=terrain.terrainHeightfield,lookData=terrain.terrainNature3d;
  if(initial&&t?.size)size.value=String(Math.max(Math.round(t.size),t.size<100?200:0));
  else if(initial&&!t)size.value=String(Math.max(200,Math.round((Number(terrain.w)||1280)/64)));
  if(!initial)return;
  look.checked=!lookData||lookData.enabled!==false;
  blend.value=String(terrainNatureLook(lookData)?.blendRadius??0);
  if(lookData&&lookData.enabled!==false){variation.value=String(lookData.variation??.6);strata.value=String(lookData.strata??.7)}
 }
 return {toggle,panel,sync,close:()=>open(false),scatterKind:()=>kind.value,scatterDensity:()=>Number(density.value)||6};
}
