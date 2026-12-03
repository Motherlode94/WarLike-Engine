import {look2d,drawNatureCells2d,drawVegetation2d,drawCaveBackdrop2d,isIsometric2d,cellCenter2d,cellAtPoint2d,drawIsoCells2d,drawIsoGrid2d,mapBounds2d} from './gaia-2d-look.js';
export {isIsometric2d,cellCenter2d,cellAtPoint2d,mapBounds2d};
import {scatterInstances2d} from './gaia-2d.js';
import {isoCellBoxes2d} from './isometric-2d.js';
import {isoHasHeights2d,isoPickTop2d,isoLevelHeight2d,isoSurfaceHeight2d,isoHeightEdgeBoxes2d} from './iso-heights-2d.js';
// Serializable Tilemap2D shared by Editor, Canvas2D Play and Web export.
// Tile indices are stored in sparse cells: { "column,row": "grass" | "wall" | "water" }.
export const TILE_TYPES=Object.freeze({
 grass:{label:'Herbe',color:'#48895e',solid:false},
 earth:{label:'Terre',color:'#ac8051',solid:false},
 wall:{label:'Mur',color:'#657187',solid:true},
 stone:{label:'Pierre',color:'#8494a5',solid:true},
 water:{label:'Eau',color:'#3877a5',solid:false},
 // Gaia 2D (added after the five historical tiles; older maps never contain them).
 deepWater:{label:'Eau profonde',color:'#24558c',solid:false},
 sand:{label:'Sable',color:'#ddc68c',solid:false},
 snow:{label:'Neige',color:'#eef4fa',solid:false},
 ice:{label:'Glace',color:'#b2daf0',solid:false},
 rock:{label:'Roche (falaise)',color:'#736b63',solid:true}
});
// A tilemap can list the tile kinds that collide (`solidKinds`, written by the side-view world
// generator: its grass and earth are ground). Without it, each tile's own `solid` decides, as before.
export const tileSolid2d=(map,kind)=>Array.isArray(map?.solidKinds)?map.solidKinds.includes(kind)||!!tileAtlasDefinition2d(map,kind)?.solid:!!TILE_TYPES[kind]?.solid||!!tileAtlasDefinition2d(map,kind)?.solid;
const atlasCache=new Map();
export function tileAtlasDefinition2d(map,kind){
 const atlas=map?.atlas,m=/^atlas:(\d+)$/.exec(kind);
 if(!atlas||!m||!Number.isInteger(atlas.columns)||!Number.isInteger(atlas.rows)||atlas.columns<1||atlas.rows<1||atlas.columns*atlas.rows>4096)return null;
 const index=Number(m[1]);if(index>=atlas.columns*atlas.rows)return null;
 return {index,solid:atlas.solidTiles?.includes(index)===true};
}
function atlasImage(atlas){
 if(typeof Image==='undefined'||typeof atlas?.dataUrl!=='string'||!atlas.dataUrl.startsWith('data:image/png;base64,'))return null;
 if(!atlasCache.has(atlas.dataUrl)){if(atlasCache.size>=16)atlasCache.delete(atlasCache.keys().next().value);const image=new Image();image.src=atlas.dataUrl;atlasCache.set(atlas.dataUrl,image);}
 return atlasCache.get(atlas.dataUrl);
}
const validNumber=(v,fallback)=>Number.isFinite(Number(v))?Number(v):fallback;
export const tileSizeFor=tilemap=>Math.max(8,Math.min(128,Math.round(validNumber(tilemap?.tileSize,32))));
// Up to 1024 × 1024 cells: a 500 m (32 000 unit) level with 32-unit tiles. Cells are sparse.
export const MAX_TILEMAP_CELLS_2D=1048576;
export const defaultTilemap2d=()=>({tileSize:32,columns:20,rows:12,cells:{},visible:true});
export function tileAt(entity,x,y){
 const map=entity?.tilemap2d;if(!map)return null;
 // Isometric map with heights (ISO.09): the cell whose top is seen under the point.
 if(isoHasHeights2d(map)){const top=isoPickTop2d(entity,x,y);return top?{col:top.col,row:top.row,key:top.col+','+top.row}:null}
 // Rectangle or isometric grid (Unity Grid Cell Layout).
 const {col,row}=cellAtPoint2d(map,Number(entity.x)||0,Number(entity.y)||0,x,y);
 if(col<0||row<0||col>=map.columns||row>=map.rows)return null;
 return {col,row,key:col+','+row};
}
export function tilemapLayers2d(map){
 return [{name:'Base',cells:map.cells||{},visible:true,collision:true},...(Array.isArray(map.layers)?map.layers.filter(l=>l&&typeof l.cells==='object'&&l.cells):[])];
}
export function activeTileCells2d(map){
 const layer=Number.isInteger(map.activeLayer)&&map.activeLayer>0?map.layers?.[map.activeLayer-1]:null;
 return layer?(layer.cells||(layer.cells={})): (map.cells||(map.cells={}));
}
export function paintTile2d(entity,x,y,kind='grass'){
 const tile=tileAt(entity,x,y);if(!tile)return false;
 if(kind!=='erase'&&!Object.hasOwn(TILE_TYPES,kind)&&!tileAtlasDefinition2d(entity.tilemap2d,kind))return false;
 const cells=activeTileCells2d(entity.tilemap2d);
 const previous=cells[tile.key]||null,next=kind==='erase'?null:kind;
 if(previous===next)return false;
 // Painting a terrain over a cell that already belongs to it changes nothing: its variant is chosen by its neighbours.
 if(next&&previous){const terrain=terrainOf2d(entity.tilemap2d,next);if(terrain>=0&&terrain===terrainOf2d(entity.tilemap2d,previous))return false;}
 if(next)cells[tile.key]=next;else delete cells[tile.key];
 entity.tilemap2d.revision=(Number(entity.tilemap2d.revision)||0)+1;
 return true;
}
/** Rectangles of the solid tiles of one tilemap (world px), whatever collides with them. */
export function tilemapCellRects2d(entity){
 const map=entity?.tilemap2d;if(!map)return [];
 const size=tileSizeFor(map),rects=[];
 for(const layer of tilemapLayers2d(map)){if(layer.collision===false)continue;for(const [key,tile] of Object.entries(layer.cells)){
  if(!tileSolid2d(map,tile))continue;
  const match=/^(\d+),(\d+)$/.exec(key);if(!match)continue;
  const col=Number(match[1]),row=Number(match[2]);
  if(col>=map.columns||row>=map.rows)continue;
  // Isometric: the box inside the diamond (half its width and height), centred on the cell.
  // Isometric: four slabs that fill the diamond (bodies slide along its slanted edges).
  if(isIsometric2d(map)){rects.push(...isoCellBoxes2d(map,Number(entity.x)||0,Number(entity.y)||0,col,row));continue}
  rects.push({x:(Number(entity.x)||0)+col*size,y:(Number(entity.y)||0)+row*size,w:size,h:size});
 }}
 // ISO.09: the cliffs between levels and the sides of the stairs.
 if(isIsometric2d(map))rects.push(...isoHeightEdgeBoxes2d(map,Number(entity.x)||0,Number(entity.y)||0));
 return rects;
}
// One collider per solid tile. Older tilemaps (no Tilemap Collider 2D) always collide, as before;
// with a Tilemap Collider 2D, it decides: disabled = no collision, Is Trigger, Offset, Layer, and
// Used By Composite hands the tiles to the Composite Collider 2D of the same object.
export function tilemapColliders2d(entities){
 const colliders=[];
 for(const entity of entities){
  const map=entity?.tilemap2d;if(!map||entity.enabled===false||entity.collider2d?.enabled===false)continue;
  const unity=entity.tilemapCollider2d&&typeof entity.tilemapCollider2d==='object'?entity.tilemapCollider2d:null;
  if(unity&&(unity.enabled===false||unity.usedByComposite===true))continue;
  const dx=unity?Number(unity.offsetX)||0:0,dy=unity?Number(unity.offsetY)||0:0;
  const collider2d={enabled:true,isTrigger:unity?.isTrigger===true,...(unity&&Number.isInteger(unity.layer)?{layer:unity.layer}:{}),...(unity&&Number.isInteger(unity.mask)?{mask:unity.mask}:{})};
  for(const r of tilemapCellRects2d(entity))colliders.push({id:entity.id,x:r.x+dx,y:r.y+dy,w:r.w,h:r.h,collider2d,_tilemapOwnerId:entity.id});
 }
 return colliders;
}
// Draws an atlas tile into a box (isometric: the diamond's bounding box, bottom-aligned). False when not an atlas tile.
function atlasDrawer(map,ctx){
 return (kind,bx,by,bw,bh)=>{const tile=tileAtlasDefinition2d(map,kind);if(!tile)return false;const image=atlasImage(map.atlas);
  if(image?.complete&&image.naturalWidth){const fw=image.naturalWidth/map.atlas.columns,fh=image.naturalHeight/map.atlas.rows,h=bw*fh/fw;ctx.drawImage(image,tile.index%map.atlas.columns*fw,Math.floor(tile.index/map.atlas.columns)*fh,fw,fh,bx,by+bh-h,bw,h)}return true};
}
// props: an array to receive the raised blocks and plants of an isometric map (depth-sorted with the objects).
export function renderTilemap2d(ctx,entity,{editor=false,showGrid=true,view=null,time=0,props=null}={}){
 const map=entity?.tilemap2d;if(!map||map.visible===false)return;
 const size=tileSizeFor(map),x=Number(entity.x)||0,y=Number(entity.y)||0,look=look2d(map.look2d);
 // Gaia 2D look: painted tiles, edges, animated water and vegetation (only maps that ask for it).
 if(look){
  const bounds=mapBounds2d(map),area=view||{left:x,top:y,right:x+bounds.w,bottom:y+bounds.h},solid=kind=>tileSolid2d(map,kind);
  if(isIsometric2d(map)){
   tilemapLayers2d(map).forEach((layer,i)=>{if(layer.visible!==false)drawIsoCells2d(ctx,{cells:layer.cells,map,x,y,size,look,view:area,time,atlas:atlasDrawer(map,ctx),props,layer:i})});
   const lh=isoLevelHeight2d(map),lift=isoHasHeights2d(map)?p=>(isoSurfaceHeight2d(entity,p.x,p.y)||0)*lh:null;
   drawVegetation2d(ctx,scatterInstances2d(entity),{size,look:{...look,view:'side'},time,view:area,props,lift});
   return;
  }
  if(look.view==='side')drawCaveBackdrop2d(ctx,{map,cells:map.cells||{},x,y,size,view:area,solid});
  for(const layer of tilemapLayers2d(map)){if(layer.visible===false)continue;
   const atlasCells={},nature={};
   for(const [key,kind] of Object.entries(layer.cells))(tileAtlasDefinition2d(map,kind)?atlasCells:nature)[key]=kind;
   drawNatureCells2d(ctx,{cells:nature,x,y,size,columns:map.columns,rows:map.rows,look,view:area,time,solid});
   if(Object.keys(atlasCells).length)renderTilemap2d(ctx,{...entity,tilemap2d:{...map,look2d:null,cells:atlasCells,layers:[]}},{editor:false});
  }
  drawVegetation2d(ctx,scatterInstances2d(entity),{size,look,time,view:area});
  return;
 }
 if(isIsometric2d(map)){
  const bounds=mapBounds2d(map),area=view||{left:x,top:y,right:x+bounds.w,bottom:y+bounds.h};
  // Raised cells (ISO.09) go to `props` too, sorted with the objects; flat ones are drawn here as before.
  tilemapLayers2d(map).forEach((layer,i)=>{if(layer.visible!==false)drawIsoCells2d(ctx,{cells:layer.cells,map,x,y,size,flat:kind=>TILE_TYPES[kind]?.color||null,view:area,time,atlas:atlasDrawer(map,ctx),props,layer:i})});
  if(editor&&showGrid)drawIsoGrid2d(ctx,{map,x,y,size});
  return;
 }
 for(const layer of tilemapLayers2d(map)){if(layer.visible===false)continue;for(const [key,kind] of Object.entries(layer.cells)){
  const atlasTile=tileAtlasDefinition2d(map,kind),type=TILE_TYPES[kind],m=/^(\d+),(\d+)$/.exec(key);
  if((!type&&!atlasTile)||!m)continue;const col=Number(m[1]),row=Number(m[2]);
  if(col>=map.columns||row>=map.rows)continue;
  const px=x+col*size,py=y+row*size;
  if(atlasTile){const image=atlasImage(map.atlas);if(image?.complete&&image.naturalWidth&&image.naturalHeight){const fw=image.naturalWidth/map.atlas.columns,fh=image.naturalHeight/map.atlas.rows;ctx.drawImage(image,atlasTile.index%map.atlas.columns*fw,Math.floor(atlasTile.index/map.atlas.columns)*fh,fw,fh,px,py,size,size);}continue;}ctx.fillStyle=type.color;ctx.fillRect(px,py,size,size);
  if(type.solid){ctx.fillStyle='rgba(0,0,0,.18)';ctx.fillRect(px,py,size,Math.max(2,size*.16));}
 }}
 if(editor&&showGrid){
  ctx.save();ctx.strokeStyle='rgba(140,205,226,.27)';ctx.lineWidth=1;
  ctx.beginPath();
  for(let col=0;col<=map.columns;col++){const xx=x+col*size+.5;ctx.moveTo(xx,y);ctx.lineTo(xx,y+map.rows*size);}
  for(let row=0;row<=map.rows;row++){const yy=y+row*size+.5;ctx.moveTo(x,yy);ctx.lineTo(x+map.columns*size,yy);}
  ctx.stroke();ctx.restore();
 }
}

/** Bounded, sparse tile painting operations shared by editor tools. */
export function paintTileArea2d(entity,from,to,kind,tool='rectangle'){
 const map=entity?.tilemap2d;
 if(!map||!Number.isInteger(map.columns)||!Number.isInteger(map.rows)||map.columns<1||map.rows<1||map.columns*map.rows>MAX_TILEMAP_CELLS_2D)return 0;
 if(kind!=='erase'&&!Object.hasOwn(TILE_TYPES,kind)&&!tileAtlasDefinition2d(entity.tilemap2d,kind))return 0;
 if(!from||!to||![from.col,from.row,to.col,to.row].every(Number.isInteger))return 0;
 const inside=(x,y)=>x>=0&&y>=0&&x<map.columns&&y<map.rows;
 if(!inside(from.col,from.row)||!inside(to.col,to.row))return 0;
 const size=tileSizeFor(map),ox=Number(entity.x)||0,oy=Number(entity.y)||0;
 let changed=0;
 const paint=(x,y)=>{const p=cellCenter2d(map,ox,oy,x,y);if(paintTile2d(entity,p.x,p.y,kind))changed++;};
 if(tool==='rectangle'){
  for(let y=Math.min(from.row,to.row);y<=Math.max(from.row,to.row);y++)for(let x=Math.min(from.col,to.col);x<=Math.max(from.col,to.col);x++)paint(x,y);
 }else if(tool==='line'){
  let x=from.col,y=from.row;const dx=Math.abs(to.col-x),dy=-Math.abs(to.row-y),sx=x<to.col?1:-1,sy=y<to.row?1:-1;let error=dx+dy;
  while(true){paint(x,y);if(x===to.col&&y===to.row)break;const e=2*error;if(e>=dy){error+=dy;x+=sx}if(e<=dx){error+=dx;y+=sy}}
 }else if(tool==='fill'){
  const target=activeTileCells2d(map)[from.col+','+from.row]??null;
  if(target===(kind==='erase'?null:kind))return 0;
  // A terrain is filled as one area, whatever variant each of its cells shows.
  const targetTerrain=terrainOf2d(map,target),matches=value=>value===target||(targetTerrain>=0&&terrainOf2d(map,value)===targetTerrain);
  const queue=[[from.col,from.row]],seen=new Set([from.col+','+from.row]);
  for(let i=0;i<queue.length;i++){const [x,y]=queue[i];if(!matches(activeTileCells2d(map)[x+','+y]??null))continue;paint(x,y);
   for(const [nx,ny] of [[x-1,y],[x+1,y],[x,y-1],[x,y+1]]){const key=nx+','+ny;if(inside(nx,ny)&&!seen.has(key)){seen.add(key);queue.push([nx,ny]);}}
  }
 }
 return changed;
}

/** Cardinal adjacency: N=1, E=2, S=4, W=8. Uses the active layer only. */
export function terrainMask2d(map,col,row,kinds){
 if(!Number.isInteger(col)||!Number.isInteger(row)||!Array.isArray(kinds)||!map)return 0;
 const cells=activeTileCells2d(map),same=new Set(kinds);let mask=0;
 for(const [dx,dy,bit] of [[0,-1,1],[1,0,2],[0,1,4],[-1,0,8]]){const x=col+dx,y=row+dy;if(x>=0&&y>=0&&x<map.columns&&y<map.rows&&same.has(cells[x+','+y]))mask|=bit;}
 return mask;
}
export function connectTerrain2d(map,variants){
 if(!map||!Array.isArray(variants)||variants.length!==16||variants.some(v=>typeof v!=='string'||!tileAtlasDefinition2d(map,v)))return 0;
 const cells=activeTileCells2d(map),kinds=new Set(variants),updates=[];
 for(const [key,kind] of Object.entries(cells)){if(!kinds.has(kind)||!/^\d+,\d+$/.test(key))continue;const [x,y]=key.split(',').map(Number);if(x>=map.columns||y>=map.rows)continue;const next=variants[terrainMask2d(map,x,y,variants)];if(next!==kind)updates.push([key,next]);}
 for(const [key,kind] of updates)cells[key]=kind;if(updates.length)map.revision=(Number(map.revision)||0)+1;return updates.length;
}

/**
 * Terrains (autotile). A terrain is a named set of 16 atlas tiles, one per cardinal mask (N=1 E=2 S=4 W=8).
 * A cell belongs to a terrain when its tile is one of the terrain's tiles: nothing else is stored per cell,
 * so a map painted with terrains still opens and renders in a build that does not know them.
 * The layouts describe how the tiles are arranged in the atlas, starting at the terrain's first tile.
 */
export const TERRAIN_LAYOUTS=Object.freeze({
 platform4:{label:'Plateforme : gauche, milieu, droite, remplissage',columns:4,rows:1},
 row3:{label:'Rangée de 3 : gauche, milieu, droite',columns:3,rows:1},
 column3:{label:'Colonne de 3 : haut, milieu, bas',columns:1,rows:3},
 block9:{label:'Bloc 3 × 3 : coins, bords et centre',columns:3,rows:3},
 grid16:{label:'Grille 4 × 4 : les 16 masques dans l’ordre',columns:4,rows:4}
});
export const MAX_TERRAINS_2D=32;
// Position of a cell along one axis: 0 start, 1 middle, 2 end. A cell with no neighbour on the axis counts as `alone`.
const along=(before,after,alone)=>before&&after?1:after?0:before?2:alone;
function terrainSlot(layout,mask){
 const n=!!(mask&1),e=!!(mask&2),s=!!(mask&4),w=!!(mask&8);
 if(layout==='grid16')return [mask%4,mask>>2];
 if(layout==='row3')return [along(w,e,1),0];
 if(layout==='column3')return [0,along(n,s,1)];
 if(layout==='block9')return [along(w,e,1),along(n,s,0)];
 if(layout==='platform4')return [n?3:along(w,e,1),0];
 return null;
}
/** The 16 tiles of a terrain, indexed by mask, or null when the layout does not fit in the atlas at `origin`. */
export function terrainVariants2d(atlas,layout,origin){
 const shape=Object.hasOwn(TERRAIN_LAYOUTS,layout)?TERRAIN_LAYOUTS[layout]:null;
 if(!shape||!atlas||!Number.isInteger(atlas.columns)||!Number.isInteger(atlas.rows)||atlas.columns<1||atlas.rows<1||atlas.columns*atlas.rows>4096||!Number.isInteger(origin)||origin<0||origin>=atlas.columns*atlas.rows)return null;
 const col=origin%atlas.columns,row=Math.floor(origin/atlas.columns);
 if(col+shape.columns>atlas.columns||row+shape.rows>atlas.rows)return null;
 return Array.from({length:16},(_,mask)=>{const [x,y]=terrainSlot(layout,mask);return 'atlas:'+((row+y)*atlas.columns+col+x)});
}
const validTerrain=(map,terrain)=>!!terrain&&Array.isArray(terrain.variants)&&terrain.variants.length===16&&terrain.variants.every(v=>typeof v==='string'&&tileAtlasDefinition2d(map,v));
export function terrains2d(map){return Array.isArray(map?.terrains)?map.terrains:[]}
/** Index of the terrain a tile belongs to, or -1. */
export function terrainOf2d(map,kind){
 if(typeof kind!=='string'||!kind.startsWith('atlas:'))return -1;
 const list=terrains2d(map);for(let i=0;i<list.length;i++)if(validTerrain(map,list[i])&&list[i].variants.includes(kind))return i;
 return -1;
}
/** The tile to paint with for a palette value: `terrain:<index>` gives that terrain's lone tile; anything else is returned as is. */
export function terrainBrush2d(map,value){
 const m=/^terrain:(\d+)$/.exec(String(value)),terrain=m?terrains2d(map)[Number(m[1])]:null;
 return m?(validTerrain(map,terrain)?terrain.variants[0]:null):value;
}
export function addTerrain2d(map,{name='Terrain',layout,origin}={}){
 if(!map?.atlas||terrains2d(map).length>=MAX_TERRAINS_2D)return null;
 const variants=terrainVariants2d(map.atlas,layout,origin);if(!variants)return null;
 // A tile may only belong to one terrain, otherwise the terrain of a cell would be ambiguous.
 if(variants.some(v=>terrainOf2d(map,v)>=0))return null;
 const terrain={name:String(name).trim().slice(0,40)||'Terrain',layout,origin,variants};
 (map.terrains??=[]).push(terrain);return terrain;
}
/** Removes the definition only: the cells keep the tiles they show. */
export function removeTerrain2d(map,index){
 if(!Array.isArray(map?.terrains)||!Number.isInteger(index)||index<0||index>=map.terrains.length)return false;
 map.terrains.splice(index,1);if(!map.terrains.length)delete map.terrains;return true;
}
/** Re-picks the tile of every terrain cell of the active layer from its neighbours. Returns the number of cells changed. */
export function connectTerrains2d(map){
 let changed=0;for(const terrain of terrains2d(map))if(validTerrain(map,terrain))changed+=connectTerrain2d(map,terrain.variants);
 return changed;
}

/** Capture a bounded rectangle on the active layer, retaining sparse offsets. */
export function captureTilePattern2d(map,from,to,name='Pattern'){
 if(!map||!from||!to||![from.col,from.row,to.col,to.row].every(Number.isInteger))return null;
 const x=Math.min(from.col,to.col),y=Math.min(from.row,to.row),width=Math.abs(to.col-from.col)+1,height=Math.abs(to.row-from.row)+1;
 if(x<0||y<0||x+width>map.columns||y+height>map.rows||width*height>4096)return null;
 const cells=activeTileCells2d(map),tiles={};
 for(let row=0;row<height;row++)for(let col=0;col<width;col++){const kind=cells[(x+col)+','+(y+row)];if(Object.hasOwn(TILE_TYPES,kind)||tileAtlasDefinition2d(map,kind))tiles[col+','+row]=kind;}
 if(!Object.keys(tiles).length)return null;
 return {name:String(name).trim().slice(0,60)||'Pattern',width,height,tiles};
}
export function stampTilePattern2d(map,origin,pattern){
 if(!map||!origin||!pattern||![origin.col,origin.row,pattern.width,pattern.height].every(Number.isInteger)||pattern.width<1||pattern.height<1||pattern.width*pattern.height>4096||origin.col<0||origin.row<0||origin.col+pattern.width>map.columns||origin.row+pattern.height>map.rows||!pattern.tiles||typeof pattern.tiles!=='object')return 0;
 const updates=[];
 for(const [key,kind] of Object.entries(pattern.tiles)){if(!/^\d+,\d+$/.test(key)||!Object.hasOwn(TILE_TYPES,kind)&&!tileAtlasDefinition2d(map,kind))return 0;const [x,y]=key.split(',').map(Number);if(x>=pattern.width||y>=pattern.height)return 0;updates.push([(origin.col+x)+','+(origin.row+y),kind]);}
 const cells=activeTileCells2d(map);let changed=0;for(const [key,kind] of updates)if(cells[key]!==kind){cells[key]=kind;changed++;}if(changed)map.revision=(Number(map.revision)||0)+1;return changed;
}

/** Paint a bounded road corridor using an existing tile kind, with clipped edges. */
export function paintRoad2d(entity,from,to,kind,width=1){
 const map=entity?.tilemap2d;if(!map||!Number.isInteger(map.columns)||!Number.isInteger(map.rows)||map.columns*map.rows>MAX_TILEMAP_CELLS_2D||!Number.isInteger(width)||width<1||width>9||!from||!to||![from.col,from.row,to.col,to.row].every(Number.isInteger))return 0;
 if(!Object.hasOwn(TILE_TYPES,kind)&&!tileAtlasDefinition2d(map,kind))return 0;
 const inside=(x,y)=>x>=0&&y>=0&&x<map.columns&&y<map.rows;
 if(!inside(from.col,from.row)||!inside(to.col,to.row))return 0;
 let x=from.col,y=from.row,changed=0;const dx=Math.abs(to.col-x),dy=-Math.abs(to.row-y),sx=x<to.col?1:-1,sy=y<to.row?1:-1;let err=dx+dy;
 const size=tileSizeFor(map),ox=Number(entity.x)||0,oy=Number(entity.y)||0,lo=-Math.floor((width-1)/2),hi=lo+width;
 for(;;){for(let a=lo;a<hi;a++)for(let b=lo;b<hi;b++)if(inside(x+a,y+b)){const p=cellCenter2d(map,ox,oy,x+a,y+b);if(paintTile2d(entity,p.x,p.y,kind))changed++;}if(x===to.col&&y===to.row)break;const e=2*err;if(e>=dy){err+=dy;x+=sx;}if(e<=dx){err+=dx;y+=sy;}}
 return changed;
}
/** Repeat an authored pattern on a district grid without overwriting empty pattern cells. */
export function stampDistrict2d(map,origin,pattern,columns,rows,gap=1){
 if(!map||!origin||!pattern||![origin.col,origin.row,pattern.width,pattern.height,columns,rows,gap].every(Number.isInteger)||columns<1||rows<1||columns*rows>64||gap<0||gap>16||pattern.width<1||pattern.height<1||pattern.width*pattern.height*columns*rows>262144)return 0;
 if(origin.col<0||origin.row<0||origin.col+columns*pattern.width+(columns-1)*gap>map.columns||origin.row+rows*pattern.height+(rows-1)*gap>map.rows)return 0;
 let changed=0;for(let y=0;y<rows;y++)for(let x=0;x<columns;x++)changed+=stampTilePattern2d(map,{col:origin.col+x*(pattern.width+gap),row:origin.row+y*(pattern.height+gap)},pattern);return changed;
}

/** Deterministic value noise terrain, independent of existing authored layers. */
export function generateTerrainLayer2d(map,{seed=1,water=.3,scale=8,landTile='grass',waterTile='water',shoreTile='earth'}={}){
 if(!map||!Number.isInteger(map.columns)||!Number.isInteger(map.rows)||map.columns<1||map.rows<1||map.columns*map.rows>MAX_TILEMAP_CELLS_2D||!Number.isSafeInteger(seed)||!Number.isFinite(water)||water<0||water>1||!Number.isFinite(scale)||scale<1||scale>128)return null;
 if([landTile,waterTile,shoreTile].some(k=>!Object.hasOwn(TILE_TYPES,k)&&!tileAtlasDefinition2d(map,k)))return null;
 const hash=(x,y)=>{let h=(Math.imul(x,374761393)+Math.imul(y,668265263)+Math.imul(seed,1274126177))|0;h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967295;};
 const lerp=(a,b,t)=>a+(b-a)*t,smooth=t=>t*t*(3-2*t);
 const noise=(x,y)=>{const a=Math.floor(x),b=Math.floor(y),u=smooth(x-a),v=smooth(y-b);return lerp(lerp(hash(a,b),hash(a+1,b),u),lerp(hash(a,b+1),hash(a+1,b+1),u),v);};
 const cells={};for(let y=0;y<map.rows;y++)for(let x=0;x<map.columns;x++){const h=.75*noise(x/scale,y/scale)+.25*noise(x/scale*2+71,y/scale*2+19);cells[x+','+y]=h<water?waterTile:h<water+.07?shoreTile:landTile;}
 return {name:'Terrain · '+seed,cells,visible:true,collision:false,generator:{seed,water,scale,landTile,waterTile,shoreTile}};
}
