// « ⛰ Monde 2D » panel of the TileMap tools: generates a side-view or top-view world in the
// selected tilemap (or a new one), switches the painted look and the parallax mountains, and
// fills or paints the vegetation. Every action is one Undo step.
import {state,notify} from '../core/state.js';
import {record} from '../core/history.js';
import {WORLD_2D_VIEWS,WORLD_2D_PRESETS,generateWorld2d,SCATTER_KINDS_2D,SCATTER_KIND_IDS_2D,fillScatter2d,paintScatter2d,validScatter2d} from '../core/gaia-2d.js';
import {terrainBiomePresets,terrainBiomeSettings} from '../core/gaia-terrain-generator.js';
import {look2d,cellCenter2d} from '../core/gaia-2d-look.js';
import {tileSizeFor} from '../core/tilemap-2d.js';

export function mountGaia2dPanel({container,bar,canvas,selected,pointerWorld,createTilemap}){
 const make=(tag,props={})=>Object.assign(document.createElement(tag),props);
 const toggle=make('button',{type:'button',textContent:'⛰ Monde 2D…',title:'Générer un monde vue de côté ou vue de dessus, son style et sa végétation'});
 toggle.dataset.gaia2dToggle='';toggle.setAttribute('aria-expanded','false');bar.prepend(toggle);
 const panel=make('div',{className:'warlike-gaia-2d-panel',hidden:true});panel.setAttribute('role','group');panel.setAttribute('aria-label','Monde 2D');
 panel.style.cssText='display:none;grid-template-columns:auto minmax(0,1fr);gap:5px 8px;align-items:center;max-width:420px;padding:8px 10px;margin:4px;background:#17283a;border:1px solid #50647a;border-radius:8px;color:#e7f2ff;font:12px system-ui';
 const css='background:#22374d;color:inherit;border:1px solid #50647a;border-radius:3px;padding:3px 4px;min-width:0';
 const heading=text=>{const h=make('div',{textContent:text});h.style.cssText='grid-column:1/-1;font-weight:600;color:#a9dcff;border-bottom:1px solid #35506a;margin-top:3px';panel.append(h)};
 const row=(caption,control)=>{const label=make('label',{textContent:caption});label.style.whiteSpace='nowrap';control.style.cssText=css;control.setAttribute('aria-label',caption);panel.append(label,control);return control};
 const button=(text,title)=>{const b=make('button',{type:'button',textContent:text,title});b.style.cssText=css+';grid-column:1/-1;cursor:pointer;padding:5px';panel.append(b);return b};
 const status=make('div',{role:'status'});status.dataset.gaia2dStatus='';status.style.cssText='grid-column:1/-1;min-height:15px;color:#cfe7ff';

 heading('Monde');
 const view=row('Vue',make('select'));for(const [id,label] of Object.entries(WORLD_2D_VIEWS))view.append(make('option',{value:id,textContent:label}));
 const biome=row('Biome',make('select'));biome.append(make('option',{value:'',textContent:'Personnalisé'}));for(const [id,b] of Object.entries(terrainBiomePresets))biome.append(make('option',{value:id,textContent:b.label}));
 const preset=row('Type',make('select'));
 const columns=row('Colonnes',make('input',{type:'number',min:'16',max:'1024',value:'240'})),rows=row('Lignes',make('input',{type:'number',min:'12',max:'1024',value:'64'}));
 const seed=row('Graine',make('input',{type:'number',min:'1',max:'999999',value:'1'}));
 const water=row('Part d’eau',make('input',{type:'range',min:'0',max:'1',step:'.05',value:'.35'}));
 const caves=row('Grottes',make('input',{type:'checkbox'})),rivers=row('Rivières',make('input',{type:'checkbox',checked:true}));
 const levels=row('Niveaux de relief (iso, 0 = plat)',make('input',{type:'number',min:'0',max:'8',value:'3'}));levels.title='Vue isométrique : le relief en niveaux de hauteur, reliés par des escaliers (256 × 256 tuiles au plus).';
 const temperature=row('Température (°C)',make('input',{type:'number',min:'-40',max:'60',value:'15'}));
 const generate=button('Générer le monde','Remplace la couche de base du Tilemap sélectionné (ou en crée un)');
 heading('Style');
 const look=row('Style nature',make('input',{type:'checkbox',checked:true})),parallax=row('Montagnes en fond',make('input',{type:'checkbox',checked:true}));
 heading('Végétation et rochers');
 const kind=row('Élément',make('select'));for(const id of SCATTER_KIND_IDS_2D)kind.append(make('option',{value:id,textContent:SCATTER_KINDS_2D[id].label}));
 const density=row('Densité (1 à 9)',make('input',{type:'number',min:'1',max:'9',value:'6'}));
 const radius=row('Rayon du pinceau (tuiles)',make('input',{type:'number',min:'0',max:'20',value:'2'}));
 const fill=button('Remplir tout le monde','Place l’élément partout où le sol le permet');
 const clear=button('Retirer cet élément','Retire l’élément de tout le monde');
 const brush=button('Pinceau végétation : non','Peindre la densité de l’élément à la souris'),eraser=button('Gomme végétation : non','Effacer l’élément à la souris');
 panel.append(status);
 bar.after(panel);
 const presetsFor=()=>{const current=preset.value;preset.replaceChildren(...Object.entries(WORLD_2D_PRESETS[view.value]).map(([id,label])=>make('option',{value:id,textContent:label})));if([...preset.options].some(o=>o.value===current))preset.value=current;
  caves.disabled=view.value!=='side';rivers.disabled=view.value==='side';parallax.disabled=view.value!=='side'};
 const applyBiome=()=>{if(!biome.value)return;const b=terrainBiomeSettings(biome.value,{view:view.value}).world;preset.value=b.preset;water.value=String(b.water);temperature.value=String(b.temperature);};
 biome.onchange=applyBiome;
 view.onchange=()=>{presetsFor();applyBiome();if(view.value==='top'){columns.value='128';rows.value='128'}else if(view.value==='iso'){columns.value='64';rows.value='64'}else{columns.value='240';rows.value='64'}};
 presetsFor();
 const say=t=>{status.textContent=t};
 const run=(label,action)=>{
  if(state.playing){say('Arrêter Play d’abord');return}
  try{const message=action();if(message===null)return;record('Gaia 2D · '+label);notify();say(message)}
  catch(error){say(label+' : '+String(error.message||error))}
 };
 // The camera shows the start of a side world (left, around the ground) or the centre of a top world.
 const frame=(entity,result)=>{
  const size=tileSizeFor(entity.tilemap2d),w=canvas.clientWidth||960,h=canvas.clientHeight||540,c=state.camera;
  if(result.view==='iso'){const p=cellCenter2d(entity.tilemap2d,Number(entity.x)||0,Number(entity.y)||0,result.columns/2,result.rows/2);c.zoom=Math.max(.15,Math.min(1,Math.min(w,h)/(size*40)));c.x=w/2-p.x*c.zoom;c.y=h/2-p.y*c.zoom;return}
  const zoom=Math.max(.15,Math.min(1,result.view==='side'?h/(size*28):Math.min(w,h)/(size*48)));
  const col=result.view==='side'?Math.max(10,result.surface?.findIndex(t=>t<result.sea-1)??10):result.columns/2;
  const rowY=result.view==='side'?(result.surface?.[Math.min(result.surface.length-1,col)]??result.rows/2):result.rows/2;
  c.zoom=zoom;c.x=w/2-((Number(entity.x)||0)+col*size)*zoom;c.y=h/2-((Number(entity.y)||0)+rowY*size)*zoom;
 };
 generate.onclick=()=>run('monde',()=>{
  let entity=selected();if(!entity){entity=createTilemap();if(!entity)throw Error('Passer en scène 2D pour créer un Tilemap');}
  const result=generateWorld2d(entity,{view:view.value,preset:preset.value,columns:Number(columns.value),rows:Number(rows.value),seed:Number(seed.value),water:Number(water.value),caves:caves.checked,rivers:rivers.checked,temperature:Number(temperature.value),levels:Number(levels.value)});
  entity.tilemap2d.look2d={...entity.tilemap2d.look2d,enabled:look.checked,parallax:parallax.checked};
  frame(entity,result);
  return WORLD_2D_VIEWS[result.view]+' · '+WORLD_2D_PRESETS[result.view][result.preset]+' · '+result.columns+' × '+result.rows+' tuiles'+(result.rivers?' · '+result.rivers+' rivière(s)':'')+(result.levels?' · '+result.levels+' niveaux, '+result.stairs+' escalier(s)':'');
 });
 const restyle=()=>run('style',()=>{
  const map=selected()?.tilemap2d;if(!map)throw Error('Sélectionner un Tilemap');
  map.look2d={...(map.look2d||{view:view.value,seed:Number(seed.value)||1}),enabled:look.checked,parallax:parallax.checked};
  return look.checked?'Style nature actif':'Couleurs simples';
 });
 look.onchange=restyle;parallax.onchange=restyle;
 fill.onclick=()=>run('remplir '+kind.value,()=>{const map=selected()?.tilemap2d;if(!map)throw Error('Sélectionner un Tilemap');if(!look2d(map.look2d))throw Error('Activer le style nature ou générer un monde');fillScatter2d(map,kind.value,Number(density.value));return SCATTER_KINDS_2D[kind.value].label+' : densité '+density.value});
 clear.onclick=()=>run('retirer '+kind.value,()=>{const map=selected()?.tilemap2d;if(!map)throw Error('Sélectionner un Tilemap');if(!validScatter2d(map.scatter2d))return 'Aucune végétation';fillScatter2d(map,kind.value,0);return SCATTER_KINDS_2D[kind.value].label+' retiré(s)'});
 let paintMode=null,stroke=null;
 const syncBrush=()=>{brush.textContent='Pinceau végétation : '+(paintMode==='paint'?'oui':'non');eraser.textContent='Gomme végétation : '+(paintMode==='erase'?'oui':'non');brush.setAttribute('aria-pressed',String(paintMode==='paint'));eraser.setAttribute('aria-pressed',String(paintMode==='erase'))};
 brush.onclick=()=>{paintMode=paintMode==='paint'?null:'paint';syncBrush()};eraser.onclick=()=>{paintMode=paintMode==='erase'?null:'erase';syncBrush()};
 const paintAt=e=>{const entity=selected();if(!entity)return 0;const w=pointerWorld(e);try{return paintScatter2d(entity,{kind:kind.value,x:w.x,y:w.y,radius:Number(radius.value),density:Number(density.value),erase:paintMode==='erase'})}catch(error){say(String(error.message||error));return 0}};
 canvas.addEventListener('pointerdown',e=>{
  if(!paintMode||state.playing||e.button!==0||e.altKey||!selected()||panel.hidden)return;
  e.preventDefault();e.stopImmediatePropagation();
  if(!look2d(selected().tilemap2d.look2d)){say('Activer le style nature ou générer un monde');return}
  stroke={pointer:e.pointerId,changed:paintAt(e)>0};canvas.setPointerCapture?.(e.pointerId);if(stroke.changed)notify();
 },true);
 canvas.addEventListener('pointermove',e=>{if(!stroke||e.pointerId!==stroke.pointer)return;e.preventDefault();e.stopImmediatePropagation();if(paintAt(e)){stroke.changed=true;notify()}},true);
 const end=e=>{if(!stroke||e.pointerId!==stroke.pointer)return;e.stopImmediatePropagation();if(stroke.changed){record('Gaia 2D · '+(paintMode==='erase'?'gomme':'pinceau')+' végétation');notify();say(SCATTER_KINDS_2D[kind.value].label+' : '+(paintMode==='erase'?'effacé':'peint'))}stroke=null};
 canvas.addEventListener('pointerup',end,true);canvas.addEventListener('pointercancel',end,true);
 const open=value=>{panel.hidden=!value;panel.style.display=value?'grid':'none';toggle.setAttribute('aria-expanded',String(value));if(!value){paintMode=null;syncBrush()}};
 toggle.onclick=()=>{open(panel.hidden);if(!panel.hidden)sync()};
 // Reflect the selected tilemap's world and look.
 function sync(){
  const map=selected()?.tilemap2d,w=map?.world2d,l=map?.look2d;
  if(w&&WORLD_2D_VIEWS[w.view]){view.value=w.view;presetsFor();preset.value=w.preset;columns.value=String(w.columns);rows.value=String(w.rows);seed.value=String(w.seed);water.value=String(w.water);caves.checked=!!w.caves;rivers.checked=w.rivers!==false;temperature.value=String(w.temperature);levels.value=String(w.levels??0)}
  if(l){look.checked=l.enabled!==false;parallax.checked=l.parallax!==false}
 }
 document.addEventListener('warlike:change',()=>{if(state.playing&&!panel.hidden)open(false)});
 return {close:()=>open(false),panel,toggle};
}
