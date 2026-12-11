import {catalog} from '../assets/catalog.js';
import {tileAtlasSource2d,tileAtlasFrame2d} from '../core/tile-atlas-2d.js';
// WarLike Editor-only 2D Tile Palette: paint/erase directly onto serialized scene entities.
// Pointer capture listeners run before the regular selection/transform tooling.
import {state,notify} from '../core/state.js';
import {workspace} from '../core/workspaces.js';
import {record} from '../core/history.js';
import {toWorld} from '../core/camera.js';
import {mountGaia2dPanel} from './gaia-2d-panel.js';
import {defaultTilemap2d,paintTile2d,paintTileArea2d,tileAt,TILE_TYPES,tilemapLayers2d,connectTerrain2d,captureTilePattern2d,stampTilePattern2d,paintRoad2d,stampDistrict2d,generateTerrainLayer2d,TERRAIN_LAYOUTS,terrains2d,addTerrain2d,removeTerrain2d,connectTerrains2d,terrainBrush2d,activeTileCells2d,terrainOf2d,mapBounds2d} from '../core/tilemap-2d.js';
import {tileTexture2d} from '../core/gaia-2d-look.js';
import {editIsoHeight2d} from '../core/iso-heights-2d.js';

// The four grass tiles shipped with the engine (Kenney, CC0), in the order of the `platform4` layout.
export const SAMPLE_TERRAIN_TILES=Object.freeze(['grassLeft','grassMid','grassRight','grassCenter'].map(name=>'./assets/free/kenney/platformer-art-deluxe/Tiles/'+name+'.png'));
// Builds one atlas row from separate tile images, so a terrain can be tried without preparing an atlas.
export async function buildTileAtlasRow(urls,size=70){
 const images=await Promise.all(urls.map(url=>new Promise((resolve,reject)=>{const image=new Image();image.onload=()=>resolve(image);image.onerror=()=>reject(Error('Tuile introuvable : '+url));image.src=url})));
 const canvas=document.createElement('canvas');canvas.width=size*images.length;canvas.height=size;const context=canvas.getContext('2d');
 images.forEach((image,index)=>context.drawImage(image,index*size,0,size,size));
 return {dataUrl:canvas.toDataURL('image/png'),columns:images.length,rows:1};
}

export function createTilemap2d(){
 if(state.playing||workspace.mode!=='2d')return null;
 const id=state.nextId++;
 const tilemap2d=defaultTilemap2d();
 const entity={id,name:'Tilemap 2D '+id,type:'tilemap',x:0,y:0,w:tilemap2d.tileSize*tilemap2d.columns,h:tilemap2d.tileSize*tilemap2d.rows,color:'#6e8194',visible:true,solid2d:false,collision3d:false,tilemap2d};
 state.entities.push(entity);state.selected=[id];record('Créer Tilemap 2D');notify();return entity;
}
export function initTilemapEditor2d(canvas){
 const host=document.querySelector('#viewport')||canvas.parentElement;
 if(!host)return;
 const bar=document.createElement('div');bar.className='warlike-tilemap-toolbar';
 bar.style.cssText='position:absolute;z-index:25;left:12px;bottom:12px;display:flex;gap:5px;align-items:center;flex-wrap:wrap;max-width:calc(100% - 24px);padding:7px;background:#162334ee;border:1px solid #50647a;border-radius:8px;color:#e7f2ff;font:12px system-ui';
 const create=document.createElement('button');create.type='button';create.textContent='＋ Tilemap';
 create.title='Créer un Tilemap2D éditable dans la Hierarchy';
 create.onclick=()=>{const entity=createTilemap2d();if(entity){editing=true;toggle.textContent='Peinture : active';drawState()}};
 const toggle=document.createElement('button');toggle.type='button';toggle.textContent='Peindre';toggle.title='Activer/désactiver le pinceau 2D';
 const select=document.createElement('select');select.title='Palette de tuiles';
 for(const [id,data] of Object.entries(TILE_TYPES)){const option=document.createElement('option');option.value=id;option.textContent=data.label;select.append(option)}
 const erase=document.createElement('option');erase.value='erase';erase.textContent='Effacer';select.append(erase);
 const info=document.createElement('span');info.textContent='Sélectionne un Tilemap';
 const tool=document.createElement('select');tool.setAttribute('aria-label','Outil de peinture Tilemap');
 for(const [value,label] of [['brush','Pinceau'],['pick','Pipette'],['line','Ligne'],['rectangle','Rectangle'],['fill','Remplissage'],['patternCapture','Capturer motif'],['patternStamp','Poser motif'],['road','Route'],['district','Quartier'],['raise','Hauteur + (iso)'],['lower','Hauteur − (iso)'],['stairs','Escalier (iso)']]){const option=document.createElement('option');option.value=value;option.textContent=label;tool.append(option);}
 // ISO.09: direction in which a painted stair rises (grid axes of the isometric map).
 const stairDir=document.createElement('select');stairDir.setAttribute('aria-label','Sens de montée de l’escalier');
 for(const [v,l] of [['NE','Monte vers le nord-est ↗'],['SE','Monte vers le sud-est ↘'],['SW','Monte vers le sud-ouest ↙'],['NW','Monte vers le nord-ouest ↖']]){const o=document.createElement('option');o.value=v;o.textContent=l;stairDir.append(o)}
 // ISO.10: blocks in front of the player drawn see-through (isometric maps).
 const fade=document.createElement('label');fade.className='tilemap-fade-toggle';const fadeBox=document.createElement('input');fadeBox.type='checkbox';fadeBox.setAttribute('aria-label','Murs transparents devant le joueur');fade.append(fadeBox,document.createTextNode(' Murs transparents devant le joueur'));fade.title='Grille isométrique : les blocs et murs devant le joueur (ou l’objet sélectionné) deviennent transparents.';
 fadeBox.onchange=()=>{const map=selected()?.tilemap2d;if(!map||state.playing)return;if(fadeBox.checked)map.occlusionFade=true;else delete map.occlusionFade;record('TileMap · Murs transparents');notify()};
 const layerSelect=document.createElement('select');layerSelect.setAttribute('aria-label','Couche TileMap');
 const layerAdd=document.createElement('button');layerAdd.type='button';layerAdd.textContent='＋ Couche';
 const layerVisible=document.createElement('button');layerVisible.type='button';layerVisible.textContent='Visibilité';
 const layerCollision=document.createElement('button');layerCollision.type='button';layerCollision.textContent='Collision';
 function refreshLayers(owner){const map=owner?.tilemap2d;const layers=map?tilemapLayers2d(map):[];layerSelect.replaceChildren(...layers.map((l,i)=>{const option=document.createElement('option');option.value=String(i);option.textContent=l.name;return option;}));layerSelect.value=String(map?.activeLayer??0);layerAdd.disabled=!map||state.playing;layerSelect.disabled=!map||state.playing;layerVisible.disabled=layerCollision.disabled=!map||!(map.activeLayer>0)||state.playing;}
 layerSelect.onchange=()=>{const map=selected()?.tilemap2d;if(!map||state.playing||stroke)return;map.activeLayer=Number(layerSelect.value);record('TileMap · Couche active');notify();};
 layerAdd.onclick=async()=>{const map=selected()?.tilemap2d;if(!map||state.playing||stroke)return;if((map.layers?.length??0)>=15){say('15 couches au plus');return}const name=await ask('Nom de la couche','Décoration '+((map.layers?.length??0)+1));if(!name?.trim()||selected()?.tilemap2d!==map||state.playing)return;map.layers??=[];map.layers.push({name:name.trim().slice(0,60),cells:{},visible:true,collision:false});map.activeLayer=map.layers.length;record('TileMap · Ajouter couche');notify();};
 layerVisible.onclick=()=>{const map=selected()?.tilemap2d,l=map?.layers?.[(map.activeLayer??0)-1];if(!l||state.playing||stroke)return;l.visible=l.visible===false;record('TileMap · Visibilité');notify();};
 layerCollision.onclick=()=>{const map=selected()?.tilemap2d,l=map?.layers?.[(map.activeLayer??0)-1];if(!l||state.playing||stroke)return;l.collision=l.collision===false;record('TileMap · Collision');notify();};
 const connect=document.createElement('button');connect.type='button';connect.textContent='Raccorder terrain';connect.title='Atlas de 16 variantes dans l’ordre des masques N=1 E=2 S=4 O=8';
 connect.onclick=async()=>{const map=selected()?.tilemap2d;if(state.playing||stroke||!map?.atlas){say('Importe d’abord un atlas PNG');return}const input=await ask('Indices des 16 variantes (masques 0–15), séparés par virgules',Array.from({length:16},(_,i)=>i).join(','));if(input===null||selected()?.tilemap2d!==map)return;const values=input.split(',').map(s=>s.trim());if(values.length!==16||values.some(v=>!/^\d+$/.test(v))){say('16 indices entiers attendus');return}const count=connectTerrain2d(map,values.map(v=>'atlas:'+Number(v)));if(count){record('TileMap · Raccords terrain');notify();}}; 
 // Terrains (autotile): a terrain is painted like a tile; borders and corners follow the neighbours.
 const terrainLayout=document.createElement('select');terrainLayout.setAttribute('aria-label','Disposition du terrain dans l’atlas');terrainLayout.title='Comment les tuiles du terrain sont rangées dans l’atlas, à partir de la tuile sélectionnée';
 for(const [value,data] of Object.entries(TERRAIN_LAYOUTS)){const option=document.createElement('option');option.value=value;option.textContent=data.label;terrainLayout.append(option);}
 const terrainAdd=document.createElement('button');terrainAdd.type='button';terrainAdd.textContent='＋ Terrain';terrainAdd.title='Crée un terrain à partir de la tuile d’atlas sélectionnée (la première du bloc, en haut à gauche)';
 const terrainRemove=document.createElement('button');terrainRemove.type='button';terrainRemove.textContent='− Terrain';terrainRemove.title='Retire le terrain sélectionné. Les cellules déjà peintes gardent leurs tuiles.';
 const terrainSample=document.createElement('button');terrainSample.type='button';terrainSample.textContent='Terrain herbe (exemple)';terrainSample.title='Ajoute un atlas de quatre tuiles d’herbe (Kenney, CC0) et son terrain, pour essayer l’autotile';
 const say=message=>{info.textContent=message};
 terrainAdd.onclick=async()=>{const map=selected()?.tilemap2d;if(!map||state.playing||stroke)return;
  if(!map.atlas){say('Importe d’abord un atlas PNG dans l’onglet TileSet, ou utilise « Terrain herbe (exemple) ».');return}
  if(!select.value.startsWith('atlas:')){say('Sélectionne dans l’atlas la première tuile du terrain (en haut à gauche du bloc).');return}
  const origin=select.value,name=await ask('Nom du terrain','Terrain '+(terrains2d(map).length+1));if(!name?.trim()||selected()?.tilemap2d!==map||state.playing)return;select.value=origin;
  const terrain=addTerrain2d(map,{name,layout:terrainLayout.value,origin:Number(select.value.slice(6))});
  if(!terrain){say('Terrain impossible ici : la disposition dépasse de l’atlas, ou une de ses tuiles appartient déjà à un terrain.');return}
  record('TileMap · Ajouter terrain');notify();select.value='terrain:'+(terrains2d(map).length-1);refreshPalette();say('Terrain « '+terrain.name+' » prêt : peins avec le pinceau, les bords se choisissent seuls.');};
 terrainRemove.onclick=()=>{const map=selected()?.tilemap2d,m=/^terrain:(\d+)$/.exec(select.value);if(!map||!m||state.playing||stroke)return;if(removeTerrain2d(map,Number(m[1]))){record('TileMap · Retirer terrain');notify();}};
 terrainSample.onclick=async()=>{const owner=selected(),map=owner?.tilemap2d;if(!map||state.playing||stroke)return;
  if(map.atlas){say('Ce TileMap a déjà un atlas : crée le terrain avec « ＋ Terrain » à partir de ses tuiles.');return}
  try{const atlas=await buildTileAtlasRow(SAMPLE_TERRAIN_TILES);if(state.playing||selected()!==owner||owner.tilemap2d.atlas)return;
   owner.tilemap2d.atlas={...atlas,solidTiles:[0,1,2,3]};addTerrain2d(owner.tilemap2d,{name:'Herbe',layout:'platform4',origin:0});
   record('TileMap · Terrain herbe');notify();select.value='terrain:0';refreshPalette();say('Terrain « Herbe » prêt : peins, les bords se choisissent seuls.');
  }catch(error){say(error.message)}};
 let shownTerrains='';
 function syncTerrains(owner){
  const list=terrains2d(owner?.tilemap2d),signature=(owner?.id??'')+'|'+list.map(t=>t.name).join('|');
  terrainAdd.disabled=terrainRemove.disabled=terrainSample.disabled=terrainLayout.disabled=!owner||state.playing;
  if(owner&&!state.playing)terrainRemove.disabled=!select.value.startsWith('terrain:');
  if(signature===shownTerrains)return;shownTerrains=signature;
  const previous=select.value;select.querySelectorAll('[data-terrain]').forEach(e=>e.remove());palette.querySelectorAll('[data-terrain]').forEach(e=>e.remove());
  list.forEach((terrain,index)=>{const value='terrain:'+index,option=document.createElement('option');option.value=value;option.textContent='Terrain · '+terrain.name;option.dataset.terrain='';select.prepend(option);
   const button=document.createElement('button');button.type='button';button.className='wb2d-tile';button.dataset.terrain='';button.dataset.tileId=value;button.title='Terrain : bords et coins automatiques';
   const atlas=owner.tilemap2d.atlas,tile=Number(String(terrain.variants?.[0]).slice(6)),thumb=document.createElement('span');
   if(atlas&&Number.isInteger(tile))atlasThumb(thumb,atlas,tile);
   button.append(thumb,document.createTextNode('▦ '+terrain.name));button.onclick=()=>{select.value=value;refreshPalette();drawState();};palette.prepend(button);});
  select.value=[...select.options].some(o=>o.value===previous)?previous:(list.length?'terrain:0':select.options[0]?.value);refreshPalette();
 }
 const patternSelect=document.createElement('select');patternSelect.setAttribute('aria-label','Motif TileMap');let patternOwner=null;
 function refreshPatterns(owner){const previous=patternOwner===owner?patternSelect.value:'';patternOwner=owner;const patterns=owner?.tilemap2d?.patterns||[];patternSelect.replaceChildren(...patterns.map((p,i)=>{const option=document.createElement('option');option.value=String(i);option.textContent=p.name;return option;}));if(previous!==''&&patterns[Number(previous)])patternSelect.value=previous;patternSelect.disabled=state.playing||!patterns.length;}
 const urbanWidth=document.createElement('input');urbanWidth.type='number';urbanWidth.min='1';urbanWidth.max='9';urbanWidth.value='3';urbanWidth.setAttribute('aria-label','Largeur route en tuiles');
 const generate=document.createElement('button');generate.type='button';generate.textContent='Générer terrain';
 generate.onclick=async()=>{const map=selected()?.tilemap2d;if(!map||state.playing||stroke||(map.layers?.length??0)>=15)return;const input=await ask('Graine, niveau d’eau (0–1), échelle du relief','1,0.3,8');if(input===null||selected()?.tilemap2d!==map)return;const parts=input.split(',');if(parts.length!==3||parts.some(p=>!p.trim())){say('Trois valeurs séparées par des virgules');return}const [seed,water,scale]=parts.map(Number);const layer=generateTerrainLayer2d(map,{seed,water,scale});if(!layer)return;(map.layers??=[]).push(layer);map.activeLayer=map.layers.length;record('TileMap · Génération terrain');notify();};
 // Brush size (cells across) and the district grid, typed in the bar instead of dialog boxes.
 const number=(label,min,max,value,title)=>{const input=document.createElement('input');Object.assign(input,{type:'number',min:String(min),max:String(max),value:String(value),title});input.setAttribute('aria-label',label);input.style.width='46px';return input};
 const brushSize=number('Taille du pinceau en tuiles',1,9,1,'Taille du pinceau (tuiles de côté)');
 const districtCols=number('Colonnes du quartier',1,8,2,'Motifs par ligne'),districtRows=number('Lignes du quartier',1,8,2,'Motifs par colonne'),districtGap=number('Espacement du quartier',0,16,1,'Tuiles entre deux motifs');
 const districtFields=document.createElement('span');districtFields.style.cssText='display:none;gap:4px;align-items:center';districtFields.append('Quartier',districtCols,'×',districtRows,'écart',districtGap);
 // Grid of the selected Tilemap (Unity Grid Cell Layout): rectangle or isometric. The cells are kept.
 const layout=document.createElement('select');layout.setAttribute('aria-label','Grille du Tilemap');layout.title='Disposition des cellules : rectangle ou isométrique (losanges 2:1)';
 for(const [value,label] of [['rectangle','Grille rectangle'],['isometric','Grille isométrique']]){const option=document.createElement('option');option.value=value;option.textContent=label;layout.append(option)}
 layout.onchange=()=>{const owner=selected(),map=owner?.tilemap2d;if(!map||state.playing||stroke){layout.value=map?.layout==='isometric'?'isometric':'rectangle';return}
  if(map.atlas?.projection&&(map.atlas.projection==='iso')!==(layout.value==='isometric')){layout.value=map.layout==='isometric'?'isometric':'rectangle';say('Cet atlas utilise une autre projection : crée un TileMap pour cette grille.');return}
  if(layout.value==='isometric')map.layout='isometric';else delete map.layout;
  if(map.look2d&&map.look2d.view!=='side')map.look2d={...map.look2d,view:layout.value==='isometric'?'iso':'top'};
  const b=mapBounds2d(map);owner.w=b.w;owner.h=b.h;record('TileMap · '+(layout.value==='isometric'?'Grille isométrique':'Grille rectangle'));notify();say(layout.value==='isometric'?'Grille isométrique : les cellules sont des losanges':'Grille rectangle')};
 const syncTool=()=>{districtFields.style.display=tool.value==='district'?'inline-flex':'none';stairDir.style.display=tool.value==='stairs'?'':'none';brushSize.disabled=tool.value!=='brush'};
 tool.addEventListener('change',syncTool);
 bar.append(create,toggle,layout,fade,tool,stairDir,brushSize,districtFields,select,layerSelect,layerAdd,layerVisible,layerCollision,terrainLayout,terrainAdd,terrainRemove,terrainSample,connect,patternSelect,urbanWidth,generate,info);
 syncTool();
 // Questions (names, values) are asked inline under the bar: nothing blocks the editor.
 const askBox=document.createElement('form');askBox.className='wb2d-ask';askBox.hidden=true;askBox.style.cssText='display:none;gap:6px;align-items:center;padding:4px 6px;margin:2px 5px;background:#1d3247;border:1px solid #5b7894;border-radius:6px;color:#e7f2ff;font:12px system-ui';
 const askLabel=document.createElement('label'),askInput=document.createElement('input'),askOk=document.createElement('button'),askCancel=document.createElement('button');
 askInput.style.cssText='min-width:160px;flex:1';askLabel.append(askInput);askOk.type='submit';askOk.textContent='OK';askCancel.type='button';askCancel.textContent='Annuler';
 const askText=document.createElement('span');askBox.append(askText,askLabel,askOk,askCancel);
 let answer=null;
 const ask=(label,value='')=>new Promise(resolve=>{answer?.(null);askText.textContent=label;askInput.setAttribute('aria-label',label);askInput.value=value;askBox.hidden=false;askBox.style.display='flex';askInput.focus();askInput.select();
  answer=v=>{answer=null;askBox.hidden=true;askBox.style.display='none';resolve(v)}});
 askBox.addEventListener('submit',e=>{e.preventDefault();answer?.(askInput.value)});askCancel.onclick=()=>answer?.(null);
 askInput.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();answer?.(null)}});
 const dock=document.getElementById('tileMapContent'),setDock=document.getElementById('tileSetContent');
 const palette=document.createElement('div');palette.className='wb2d-palette';
 if(dock){bar.style.cssText='display:flex;gap:5px;align-items:center;flex-wrap:wrap;padding:5px';dock.append(bar,palette);}else host.append(bar);
 bar.after(askBox);
 // Gaia 2D world panel: its vegetation brush listens before the tile brush below.
 mountGaia2dPanel({bar,canvas,selected:()=>selected(),pointerWorld:e=>pointerWorld(e),createTilemap:()=>createTilemap2d()});
 const atlasWorkspace=document.createElement('div');atlasWorkspace.className='wb2d-atlas-workspace';atlasWorkspace.hidden=true;
 atlasWorkspace.style.cssText='border:1px solid var(--editor-border,#667);padding:4px;min-width:0';
 const atlasLayout=document.createElement('div');atlasLayout.style.cssText='display:grid;grid-template-columns:minmax(90px,26%) minmax(0,1fr);gap:6px';
 const atlasSource=document.createElement('div');atlasSource.style.cssText='padding:6px;overflow-wrap:anywhere';
 const atlasRight=document.createElement('div');atlasRight.style.minWidth='0';
 const atlasTools=document.createElement('div');atlasTools.style.cssText='display:flex;gap:4px;align-items:center';
 const atlasScroll=document.createElement('div');atlasScroll.style.cssText='overflow:auto;max-height:220px;min-height:70px;background:var(--editor-surface,#242830)';
 const atlasSurface=document.createElement('div');atlasSurface.style.cssText='position:relative;width:max-content;line-height:0';
 const atlasImage=document.createElement('img');atlasImage.alt='Texture originale du TileSet';atlasImage.draggable=false;atlasImage.style.cssText='display:block;max-width:none;image-rendering:pixelated';
 const atlasGrid=document.createElement('div');atlasGrid.style.cssText='position:absolute;inset:0;pointer-events:none';
 const atlasHighlight=document.createElement('div');atlasHighlight.style.cssText='position:absolute;pointer-events:none;box-sizing:border-box;border:2px solid #69aaff;background:#69aaff44';
 atlasHighlight.hidden=true;
 let atlasZoom=1;
 const zoomLabel=document.createElement('span');
 function applyAtlasZoom(){if(!atlasImage.naturalWidth)return;atlasImage.style.width=Math.round(atlasImage.naturalWidth*atlasZoom)+'px';zoomLabel.textContent=Math.round(atlasZoom*100)+'%';}
 for(const [label,factor] of [['−',.8],['＋',1.25]]){const b=document.createElement('button');b.type='button';b.textContent=label;b.setAttribute('aria-label',factor<1?'Réduire atlas':'Agrandir atlas');b.onclick=()=>{atlasZoom=Math.min(8,Math.max(.25,atlasZoom*factor));applyAtlasZoom();};atlasTools.append(b);}
 atlasTools.append(zoomLabel);atlasImage.onload=()=>{applyAtlasZoom();refreshAtlasHighlight()};atlasImage.onerror=()=>{atlasStatus.textContent='Atlas introuvable : '+(tileAtlasSource2d(selected()?.tilemap2d?.atlas)||'source invalide')};
 atlasSurface.append(atlasImage,atlasGrid,atlasHighlight);atlasScroll.append(atlasSurface);atlasRight.append(atlasTools,atlasScroll);atlasLayout.append(atlasSource,atlasRight);atlasWorkspace.append(atlasLayout);palette.after(atlasWorkspace);
 atlasSurface.addEventListener('click',event=>{const atlas=selected()?.tilemap2d?.atlas;if(!atlas||state.playing)return;const r=atlasImage.getBoundingClientRect();if(!r.width||!r.height)return;const px=(event.clientX-r.left)/r.width*atlasImage.naturalWidth,py=(event.clientY-r.top)/r.height*atlasImage.naturalHeight;const index=atlas.frames?atlas.frames.findIndex(f=>px>=f.x&&py>=f.y&&px<f.x+f.width&&py<f.y+f.height):Math.floor(py/atlasImage.naturalHeight*atlas.rows)*atlas.columns+Math.floor(px/atlasImage.naturalWidth*atlas.columns);if(index<0||index>=atlas.columns*atlas.rows)return;select.value='atlas:'+index;refreshPalette();});
 function refreshAtlasHighlight(){if(atlasWorkspace.hidden)return;const atlas=selected()?.tilemap2d?.atlas;if(!atlas)return;atlasGrid.style.backgroundImage='linear-gradient(to right,#ffffff66 1px,transparent 1px),linear-gradient(to bottom,#ffffff66 1px,transparent 1px)';atlasGrid.style.backgroundSize=(100/atlas.columns)+'% '+(100/atlas.rows)+'%';const index=select.value.startsWith('atlas:')?Number(select.value.slice(6)):-1;atlasHighlight.hidden=index<0||index>=atlas.columns*atlas.rows;if(!atlasHighlight.hidden){const f=tileAtlasFrame2d(atlas,index,atlasImage);if(f){atlasHighlight.style.left=(f.x/atlasImage.naturalWidth*100)+'%';atlasHighlight.style.top=(f.y/atlasImage.naturalHeight*100)+'%';atlasHighlight.style.width=(f.width/atlasImage.naturalWidth*100)+'%';atlasHighlight.style.height=(f.height/atlasImage.naturalHeight*100)+'%';}}}
 function atlasThumb(thumb,atlas,index){
  const source=tileAtlasSource2d(atlas);if(!source)return;
  thumb.style.backgroundImage='url("'+source+'")';
  const f=tileAtlasFrame2d(atlas,index);
  if(f){thumb.style.backgroundSize=(atlas.width/f.width*100)+'% '+(atlas.height/f.height*100)+'%';thumb.style.backgroundPosition=(atlas.width===f.width?0:f.x/(atlas.width-f.width)*100)+'% '+(atlas.height===f.height?0:f.y/(atlas.height-f.height)*100)+'%';}
  else{thumb.style.backgroundSize=(atlas.columns*100)+'% '+(atlas.rows*100)+'%';thumb.style.backgroundPosition=(atlas.columns===1?0:(index%atlas.columns)*100/(atlas.columns-1))+'% '+(atlas.rows===1?0:Math.floor(index/atlas.columns)*100/(atlas.rows-1))+'%';}
 }
 const swatches=new Map();
 for(const [id,data] of Object.entries(TILE_TYPES)){const b=document.createElement('button');b.type='button';b.className='wb2d-tile';b.dataset.tileId=id;const color=document.createElement('span');color.style.background=data.color;try{const texture=tileTexture2d(id,32,0,'top');if(texture?.toDataURL){color.style.backgroundImage='url("'+texture.toDataURL()+'")';color.style.backgroundSize='cover'}}catch{}b.append(color,document.createTextNode(data.label));b.onclick=()=>{select.value=id;refreshPalette();};palette.append(b);swatches.set(id,b);}
 function refreshPalette(){refreshAtlasHighlight();for(const [id,b] of swatches){b.classList.toggle('active',select.value===id);b.setAttribute('aria-pressed',String(select.value===id));}for(const b of palette.querySelectorAll('[data-atlas],[data-terrain]')){const chosen=b.dataset.tileId===select.value;b.classList.toggle('active',chosen);b.setAttribute('aria-pressed',String(chosen));}}
 select.addEventListener('change',refreshPalette);refreshPalette();
 if(setDock){const title=document.createElement('strong');title.textContent='TileSet · Tuiles intégrées';setDock.append(title);for(const data of Object.values(TILE_TYPES)){const row=document.createElement('div');row.className='wb2d-tile-definition';const color=document.createElement('span');color.style.background=data.color;row.append(color,document.createTextNode(data.label+' — '+(data.solid?'Collision solide':'Sans collision')));setDock.append(row);}}
 const atlasControls=document.createElement('div'),atlasFile=document.createElement('input'),atlasCols=document.createElement('input'),atlasRows=document.createElement('input'),atlasStatus=document.createElement('span');atlasFile.type='file';atlasFile.accept='image/png';for(const [input,label] of [[atlasCols,'Colonnes'],[atlasRows,'Lignes']]){input.type='number';input.min='1';input.max='64';input.value='1';input.setAttribute('aria-label',label);atlasControls.append(document.createTextNode(label+' '),input);}atlasControls.append(atlasFile,atlasStatus);setDock?.append(atlasControls);
 // The registry supplies built-in atlas assets; image decoding is asynchronous.
 const builtins=document.createElement('select');builtins.setAttribute('aria-label','Atlas de sol WarLike');
 const placeholder=document.createElement('option');placeholder.value='';placeholder.textContent='Choisir un atlas de sol WarLike';builtins.append(placeholder);
 for(const a of catalog.filter(a=>a.tileAtlas2d)){const o=document.createElement('option');o.value=a.id;o.textContent=a.name;builtins.append(o)}
 const applyAtlas=document.createElement('button');applyAtlas.type='button';applyAtlas.textContent='Utiliser cet atlas';
 const atlasInUse=map=>tilemapLayers2d(map).some(l=>Object.values(l.cells).some(v=>String(v).startsWith('atlas:')))||map.patterns?.some(p=>Object.values(p.tiles||{}).some(v=>String(v).startsWith('atlas:')))||terrains2d(map).length;
 const installAtlas=async asset=>{
  const owner=selected(),map=owner?.tilemap2d,source=asset?.tileAtlas2d;if(!map||!source||state.playing||stroke)return;
  if(atlasInUse(map)){atlasStatus.textContent='Cet atlas est déjà utilisé : crée un autre TileMap pour préserver les tuiles peintes.';return}
  if((source.projection==='iso')!==(map.layout==='isometric')){atlasStatus.textContent='Choisis une grille '+(source.projection==='iso'?'isométrique':'rectangle')+' pour cet atlas.';return}
  const previous=map.atlas;applyAtlas.disabled=true;atlasStatus.textContent='Chargement…';
  try{const img=new Image();img.src=tileAtlasSource2d(source);await img.decode();
   if(state.playing||selected()!==owner||map.atlas!==previous||atlasInUse(map))return;
   map.atlas=structuredClone(source);if(Array.isArray(source.terrains))map.terrains=structuredClone(source.terrains);record('TileSet · Atlas WarLike');notify();select.value='atlas:0';refreshPalette();atlasStatus.textContent=source.projection==='side'?'Matières de profil : sans bords ni dessus de plateforme.':'Atlas prêt à peindre.';
  }catch{atlasStatus.textContent='Chargement de l’atlas impossible.'}finally{applyAtlas.disabled=false}
 };
 applyAtlas.onclick=()=>installAtlas(catalog.find(a=>a.id===builtins.value));
 const builtinControls=document.createElement('div');builtinControls.append(builtins,applyAtlas);setDock?.append(builtinControls);
 setDock?.addEventListener('dragover',event=>{if(!state.playing&&event.dataTransfer.types.includes('application/x-warlike-asset')){event.preventDefault();event.stopPropagation();event.dataTransfer.dropEffect='copy'}});
 setDock?.addEventListener('drop',event=>{const asset=catalog.find(a=>a.id===event.dataTransfer.getData('application/x-warlike-asset'));if(!asset?.tileAtlas2d)return;event.preventDefault();event.stopPropagation();installAtlas(asset)});
 const collisionEditor=document.createElement('div'),collisionTitle=document.createElement('strong'),collisionGrid=document.createElement('div');collisionTitle.textContent='Collisions des tuiles PNG';collisionGrid.className='wb2d-palette';collisionEditor.append(collisionTitle,collisionGrid);setDock?.append(collisionEditor);
 let shownAtlas=null;
 function renderAtlasCollisions(atlas,owner){
  collisionGrid.replaceChildren();if(!atlas||!owner||!Number.isInteger(atlas.columns)||!Number.isInteger(atlas.rows)||atlas.columns<1||atlas.rows<1||atlas.columns*atlas.rows>4096)return;
  for(let index=0;index<atlas.columns*atlas.rows;index++){
   const button=document.createElement('button'),thumb=document.createElement('span');button.type='button';button.className='wb2d-tile';button.disabled=state.playing;
   atlasThumb(thumb,atlas,index);
   const refresh=()=>{const solid=atlas.solidTiles?.includes(index)===true;button.setAttribute('aria-pressed',String(solid));button.setAttribute('aria-label','Tuile '+index+' : '+(solid?'solide':'traversable'));button.replaceChildren(thumb,document.createTextNode(index+' '+(solid?'■':'□')));};
   refresh();button.onclick=()=>{if(state.playing||selected()!==owner||owner.tilemap2d.atlas!==atlas)return;const values=new Set(Array.isArray(atlas.solidTiles)?atlas.solidTiles:[]);if(values.has(index))values.delete(index);else values.add(index);atlas.solidTiles=[...values].sort((a,b)=>a-b);refresh();record('TileSet · Collision tuile '+index);notify();};collisionGrid.append(button);
  }
 }
 function syncAtlas(){
  const atlas=selected()?.tilemap2d?.atlas;if(shownAtlas===atlas)return;shownAtlas=atlas;renderAtlasCollisions(atlas,selected());
  const previous=select.value;
  select.querySelectorAll('[data-atlas]').forEach(e=>e.remove());palette.querySelectorAll('[data-atlas]').forEach(e=>e.remove());
  atlasWorkspace.hidden=true;if(!atlas){atlasImage.removeAttribute('src');refreshPalette();return;}
  if(!Number.isInteger(atlas.columns)||!Number.isInteger(atlas.rows)||atlas.columns<1||atlas.rows<1||atlas.columns*atlas.rows>4096){refreshPalette();return;}
  for(let index=0;index<atlas.columns*atlas.rows;index++){const option=document.createElement('option');option.value='atlas:'+index;option.textContent=atlas.frames?.[index]?.label||'Atlas '+index;option.dataset.atlas='';select.append(option);}
  atlasImage.src=tileAtlasSource2d(atlas)||'';atlasWorkspace.hidden=false;atlasSource.textContent='▧ Atlas PNG · '+atlas.columns+' × '+atlas.rows;
  if([...select.options].some(o=>o.value===previous))select.value=previous;refreshPalette();
 }
 atlasFile.onchange=()=>{const owner=selected(),file=atlasFile.files?.[0],columns=Number(atlasCols.value),rows=Number(atlasRows.value);if(state.playing||!owner||!file||file.type!=='image/png'||file.size>2*1024*1024||!Number.isInteger(columns)||!Number.isInteger(rows)||columns<1||rows<1||columns>64||rows>64){atlasStatus.textContent='PNG ≤ 2 Mio, grille 1–64 et TileMap sélectionné requis.';return;}
 if(owner.tilemap2d.atlas&&atlasInUse(owner.tilemap2d)){atlasStatus.textContent='Efface les cellules de l’atlas précédent avant de le remplacer.';return;}
 const reader=new FileReader();reader.onload=()=>{const img=new Image();img.onload=()=>{if(state.playing||selected()!==owner||img.naturalWidth%columns||img.naturalHeight%rows){atlasStatus.textContent='Grille incompatible ou sélection modifiée.';return;}owner.tilemap2d.atlas={dataUrl:reader.result,columns,rows};record('TileSet · Importer atlas PNG');atlasStatus.textContent='Atlas importé';notify();};img.onerror=()=>atlasStatus.textContent='PNG invalide.';img.src=reader.result;};reader.readAsDataURL(file);};
 document.addEventListener('warlike:bottom-tab',e=>{if(e.detail.tab!=='tilemap'){editing=false;toggle.textContent='Peindre';drawState();}});
 let editing=false,stroke=null;
 const selected=()=>state.entities.find(e=>state.selected.includes(e.id)&&e.tilemap2d)||null;
 const drawState=()=>{const visible=workspace.mode==='2d'&&!state.playing;{const map=selected()?.tilemap2d;fadeBox.checked=map?.occlusionFade===true;fade.style.display=map?.layout==='isometric'?'':'none'}bar.hidden=!visible;bar.style.display=visible?'flex':'none';const active=selected();toggle.disabled=!active;layout.disabled=!active||state.playing;if(active&&document.activeElement!==layout)layout.value=active.tilemap2d.layout==='isometric'?'isometric':'rectangle';info.textContent=active?active.name:'Sélectionne un Tilemap';toggle.setAttribute('aria-pressed',String(editing));syncAtlas();syncTerrains(active);refreshLayers(active);refreshPatterns(active);};
 toggle.onclick=()=>{editing=!editing;toggle.textContent=editing?'Peinture : active':'Peindre';drawState()};
 const pointerWorld=e=>{
  const r=canvas.getBoundingClientRect();return toWorld({x:(e.clientX-r.left)*canvas.clientWidth/r.width,y:(e.clientY-r.top)*canvas.clientHeight/r.height});
 };
 // A brush wider than one tile paints the square of cells around the pointer, clipped to the map.
 const stamp=(entity,cell,kind)=>{
  const k=Math.floor((Math.max(1,Math.min(9,Math.round(Number(brushSize.value)||1)))-1)/2),extra=(Math.max(1,Math.min(9,Math.round(Number(brushSize.value)||1)))-1)%2,map=entity.tilemap2d;
  const from={col:Math.max(0,cell.col-k),row:Math.max(0,cell.row-k)},to={col:Math.min(map.columns-1,cell.col+k+extra),row:Math.min(map.rows-1,cell.row+k+extra)};
  return paintTileArea2d(entity,from,to,kind,'rectangle');
 };
 const draw=e=>{
  const entity=selected();if(!entity)return false;
  const w=pointerWorld(e),cell=tileAt(entity,w.x,w.y),changed=Number(brushSize.value)>1?(cell?stamp(entity,cell,stroke.kind)>0:false):paintTile2d(entity,w.x,w.y,stroke.kind);
  if(changed){stroke.moved=true;reconnect();notify()}
  return changed;
 };
 const heightAt=cell=>{if(!stroke?.done||stroke.done.has(cell.key))return;stroke.done.add(cell.key);if(editIsoHeight2d(stroke.owner,cell.col,cell.row,stroke.tool,stairDir.value)){stroke.moved=true;notify()}};
 // After any change, every terrain cell re-picks its tile from its neighbours.
 const reconnect=()=>{if(stroke?.owner)connectTerrains2d(stroke.owner.tilemap2d)};
 canvas.addEventListener('pointerdown',e=>{
  if(stroke||!editing||state.playing||workspace.mode!=='2d'||e.button!==0||e.altKey||!selected())return;
  e.preventDefault();e.stopImmediatePropagation();
  const entity=selected(),w=pointerWorld(e),start=tileAt(entity,w.x,w.y);if(!start)return;
  // Pipette: the tile under the pointer becomes the brush (its terrain when it belongs to one).
  if(tool.value==='pick'){const map=entity.tilemap2d,picked=activeTileCells2d(map)[start.key]??null;
   if(!picked){say('Cellule vide');return}const terrain=terrainOf2d(map,picked),value=terrain>=0?'terrain:'+terrain:picked;
   if(![...select.options].some(o=>o.value===value)){say('Tuile inconnue de la palette');return}
   select.value=value;tool.value='brush';syncTool();refreshPalette();say('Pipette : '+(select.selectedOptions[0]?.textContent||value));return}
  // Heights (ISO.09): each cell of the stroke changes once.
  if(['raise','lower','stairs'].includes(tool.value)){
   if(entity.tilemap2d.layout!=='isometric'){say('Hauteurs et escaliers : grille isométrique seulement');return}
   stroke={pointer:e.pointerId,moved:false,owner:entity,start,last:start,tool:tool.value,kind:null,done:new Set()};canvas.setPointerCapture(e.pointerId);heightAt(start);return;
  }
  const kind=terrainBrush2d(entity.tilemap2d,select.value);if(!kind)return;
  stroke={pointer:e.pointerId,moved:false,owner:entity,start,last:start,tool:tool.value,kind};
  canvas.setPointerCapture(e.pointerId);
  if(stroke.tool==='district'){const pattern=entity.tilemap2d.patterns?.[Number(patternSelect.value)];if(pattern){stroke.moved=stampDistrict2d(entity.tilemap2d,start,pattern,Number(districtCols.value),Number(districtRows.value),Number(districtGap.value))>0;if(stroke.moved){reconnect();notify();}else say('Le quartier dépasse du Tilemap');}else say('Capture d’abord un motif')}
  else if(stroke.tool==='patternStamp'){const pattern=entity.tilemap2d.patterns?.[Number(patternSelect.value)];stroke.moved=stampTilePattern2d(entity.tilemap2d,start,pattern)>0;if(stroke.moved){reconnect();notify();}}
  else if(stroke.tool==='brush')draw(e);
  else if(stroke.tool==='fill'){stroke.moved=paintTileArea2d(stroke.owner,start,start,stroke.kind,'fill')>0;if(stroke.moved){reconnect();notify();}}
 },true);
 canvas.addEventListener('pointermove',e=>{
  if(!stroke||e.pointerId!==stroke.pointer)return;
  e.preventDefault();e.stopImmediatePropagation();if(state.playing||selected()!==stroke.owner)return;const w=pointerWorld(e),cell=tileAt(stroke.owner,w.x,w.y);if(!cell)return;if(stroke.done){heightAt(cell);stroke.last=cell;return}if(stroke.tool==='brush'){if(Number(brushSize.value)>1?stamp(stroke.owner,cell,stroke.kind):paintTileArea2d(stroke.owner,stroke.last,cell,stroke.kind,'line')){stroke.moved=true;reconnect();notify();}}stroke.last=cell;
 },true);
 const finish=e=>{
  if(!stroke||e.pointerId!==stroke.pointer)return;
  e.stopImmediatePropagation();if(e.type==='pointerup'&&!state.playing&&selected()===stroke.owner&&stroke.tool==='road'){const w=pointerWorld(e),end=tileAt(stroke.owner,w.x,w.y);if(end)stroke.moved=paintRoad2d(stroke.owner,stroke.start,end,stroke.kind,Number(urbanWidth.value))>0;}if(e.type==='pointerup'&&!state.playing&&selected()===stroke.owner&&stroke.tool==='patternCapture'){const w=pointerWorld(e),end=tileAt(stroke.owner,w.x,w.y),map=stroke.owner.tilemap2d;if(end&&(map.patterns?.length??0)<64){const name='Motif '+((map.patterns?.length??0)+1),pattern=captureTilePattern2d(map,stroke.start,end,name);if(pattern){(map.patterns??=[]).push(pattern);stroke.moved=true;say('« '+name+' » capturé ('+pattern.width+' × '+pattern.height+')')}}}if(e.type==='pointerup'&&!state.playing&&selected()===stroke.owner&&['line','rectangle'].includes(stroke.tool)){const w=pointerWorld(e),end=tileAt(stroke.owner,w.x,w.y);if(end)stroke.moved=paintTileArea2d(stroke.owner,stroke.start,end,stroke.kind,stroke.tool)>0;}if(stroke.moved){reconnect();record('Peindre Tilemap 2D');notify();}
  stroke=null;drawState();
 };
 canvas.addEventListener('pointerup',finish,true);
 canvas.addEventListener('pointercancel',finish,true);
 canvas.addEventListener('lostpointercapture',finish,true);
 document.addEventListener('warlike:change',drawState);
 document.getElementById('workspace2d')?.addEventListener('click',drawState);
 document.getElementById('workspace3d')?.addEventListener('click',drawState);
 drawState();
}
