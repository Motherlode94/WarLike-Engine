import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {defaultTilemap2d,paintTile2d,paintTileArea2d,tilemapColliders2d,TERRAIN_LAYOUTS,MAX_TERRAINS_2D,terrainVariants2d,addTerrain2d,removeTerrain2d,terrainOf2d,terrainBrush2d,connectTerrains2d,terrains2d} from '../js/core/tilemap-2d.js';

const png='data:image/png;base64,AAAA';
const world=(columns,rows,atlas)=>({id:1,x:0,y:0,tilemap2d:{...defaultTilemap2d(),columns,rows,atlas:{dataUrl:png,...atlas}}});
const at=(entity,col,row)=>entity.tilemap2d.cells[col+','+row];
const paint=(entity,col,row,kind)=>{const size=entity.tilemap2d.tileSize;const changed=paintTile2d(entity,(col+.5)*size,(row+.5)*size,kind);connectTerrains2d(entity.tilemap2d);return changed};
// Atlas of 4 tiles in a row: 0 left, 1 middle, 2 right, 3 fill.
const platform=()=>{const entity=world(8,6,{columns:4,rows:1});assert.ok(addTerrain2d(entity.tilemap2d,{name:'Herbe',layout:'platform4',origin:0}));return entity};

test('a platform painted cell by cell gets its left edge, middle and right edge by itself',()=>{
 const entity=platform(),brush=terrainBrush2d(entity.tilemap2d,'terrain:0');
 assert.equal(brush,'atlas:1','a lone tile shows the middle');
 paint(entity,2,3,brush);
 assert.equal(at(entity,2,3),'atlas:1');
 paint(entity,3,3,brush);
 assert.deepEqual([at(entity,2,3),at(entity,3,3)],['atlas:0','atlas:2']);
 paint(entity,4,3,brush);
 assert.deepEqual([at(entity,2,3),at(entity,3,3),at(entity,4,3)],['atlas:0','atlas:1','atlas:2']);
 // The ground under the surface uses the fill tile.
 paint(entity,3,4,brush);
 assert.equal(at(entity,3,4),'atlas:3');
 assert.equal(at(entity,3,3),'atlas:1','the surface keeps its grass');
});

test('erasing or replacing a cell re-edges its neighbours',()=>{
 const entity=platform(),brush=terrainBrush2d(entity.tilemap2d,'terrain:0');
 assert.equal(paintTileArea2d(entity,{col:1,row:2},{col:5,row:2},brush,'rectangle'),5);connectTerrains2d(entity.tilemap2d);
 assert.deepEqual([1,2,3,4,5].map(col=>at(entity,col,2)),['atlas:0','atlas:1','atlas:1','atlas:1','atlas:2']);
 paint(entity,3,2,'erase');
 assert.deepEqual([1,2,3,4,5].map(col=>at(entity,col,2)),['atlas:0','atlas:2',undefined,'atlas:0','atlas:2']);
 // Another tile is not part of the terrain: it splits the platform the same way.
 paint(entity,3,2,brush);paint(entity,3,2,'wall');
 assert.deepEqual([2,3,4].map(col=>at(entity,col,2)),['atlas:2','wall','atlas:0']);
});

test('painting the terrain over itself changes nothing, and fill treats the terrain as one area',()=>{
 const entity=platform(),brush=terrainBrush2d(entity.tilemap2d,'terrain:0');
 paintTileArea2d(entity,{col:0,row:0},{col:3,row:1},brush,'rectangle');connectTerrains2d(entity.tilemap2d);
 const before=JSON.stringify(entity.tilemap2d.cells);
 assert.equal(paint(entity,1,0,brush),false);
 assert.equal(paintTileArea2d(entity,{col:0,row:0},{col:3,row:1},brush,'rectangle'),0);
 assert.equal(JSON.stringify(entity.tilemap2d.cells),before);
 assert.equal(connectTerrains2d(entity.tilemap2d),0,'connecting twice is stable');
 // The 8 cells show four different tiles, yet one fill replaces them all.
 assert.ok(new Set(Object.values(entity.tilemap2d.cells)).size>=3);
 assert.equal(paintTileArea2d(entity,{col:0,row:0},{col:0,row:0},'water','fill'),8);
 assert.ok(Object.values(entity.tilemap2d.cells).every(kind=>kind==='water'));
});

test('each layout maps the sixteen neighbour masks to tiles that exist in the atlas',()=>{
 const atlas={columns:6,rows:5};
 for(const [layout,shape] of Object.entries(TERRAIN_LAYOUTS)){
  const variants=terrainVariants2d(atlas,layout,7);
  assert.equal(variants.length,16,layout);
  const used=new Set(variants.map(v=>Number(v.slice(6))));
  assert.ok(used.size<=shape.columns*shape.rows,layout);
  for(const index of used){const col=index%6-1,row=Math.floor(index/6)-1;assert.ok(col>=0&&col<shape.columns&&row>=0&&row<shape.rows,layout+' tile '+index)}
 }
 const block=terrainVariants2d({columns:3,rows:3},'block9',0);
 // N=1 E=2 S=4 W=8 → a cell with neighbours east and south is the top-left corner.
 assert.equal(block[2|4],'atlas:0');assert.equal(block[8|4],'atlas:2');assert.equal(block[1|2],'atlas:6');assert.equal(block[1|8],'atlas:8');
 assert.equal(block[15],'atlas:4');assert.equal(block[2|4|8],'atlas:1');assert.equal(block[1|2|4],'atlas:3');
 assert.deepEqual(terrainVariants2d({columns:4,rows:4},'grid16',0),Array.from({length:16},(_,mask)=>'atlas:'+mask));
 assert.equal(terrainVariants2d({columns:3,rows:3},'row3',1),null,'the layout must fit from its first tile');
 assert.equal(terrainVariants2d({columns:3,rows:3},'block9',3),null);
 assert.equal(terrainVariants2d({columns:3,rows:3},'unknown',0),null);
 assert.equal(terrainVariants2d({columns:3,rows:3},'__proto__',0),null);
 assert.equal(terrainVariants2d(null,'row3',0),null);
});

test('a tile belongs to one terrain only, and removing a terrain keeps the painted cells',()=>{
 const entity=world(6,4,{columns:4,rows:2}),map=entity.tilemap2d;
 assert.equal(addTerrain2d({...map,atlas:undefined},{layout:'row3',origin:0}),null,'an atlas is required');
 assert.ok(addTerrain2d(map,{name:'  Herbe  ',layout:'platform4',origin:0}));
 assert.equal(map.terrains[0].name,'Herbe');
 assert.equal(addTerrain2d(map,{name:'Doublon',layout:'row3',origin:1}),null,'tiles already used by a terrain');
 assert.ok(addTerrain2d(map,{name:'Sable',layout:'row3',origin:4}));
 assert.equal(terrains2d(map).length,2);
 assert.equal(terrainOf2d(map,'atlas:2'),0);assert.equal(terrainOf2d(map,'atlas:5'),1);assert.equal(terrainOf2d(map,'atlas:7'),-1);assert.equal(terrainOf2d(map,'wall'),-1);
 assert.equal(terrainBrush2d(map,'terrain:1'),'atlas:5');assert.equal(terrainBrush2d(map,'terrain:9'),null);assert.equal(terrainBrush2d(map,'wall'),'wall');assert.equal(terrainBrush2d(map,'erase'),'erase');
 // Two terrains side by side do not connect to each other.
 paint(entity,0,0,'atlas:1');paint(entity,1,0,'atlas:5');
 assert.deepEqual([at(entity,0,0),at(entity,1,0)],['atlas:1','atlas:5']);
 const cells=JSON.stringify(map.cells);
 assert.equal(removeTerrain2d(map,5),false);
 assert.equal(removeTerrain2d(map,0),true);
 assert.equal(JSON.stringify(map.cells),cells);
 assert.equal(terrainOf2d(map,'atlas:5'),0);
 assert.equal(removeTerrain2d(map,0),true);
 assert.equal('terrains' in map,false,'a map without terrain goes back to its earlier shape');
 const full=world(4,4,{columns:64,rows:64});
 for(let i=0;i<MAX_TERRAINS_2D;i++)assert.ok(addTerrain2d(full.tilemap2d,{layout:'row3',origin:i*64}),'terrain '+i);
 assert.equal(addTerrain2d(full.tilemap2d,{layout:'row3',origin:MAX_TERRAINS_2D*64}),null);
});

test('maps saved before terrains, or with a damaged terrain list, behave as before',()=>{
 const old=world(4,4,{columns:4,rows:1,solidTiles:[1]});
 assert.equal(connectTerrains2d(old.tilemap2d),0);
 assert.equal(paint(old,1,1,'atlas:1'),true);assert.equal(paint(old,2,1,'atlas:1'),true);
 assert.deepEqual([at(old,1,1),at(old,2,1)],['atlas:1','atlas:1'],'no terrain: tiles stay as painted');
 assert.equal(tilemapColliders2d([old]).length,2);
 for(const terrains of [null,'x',[null],[{variants:['atlas:0']}],[{variants:Array(16).fill('atlas:99')}],[{variants:Array(16).fill(7)}]]){
  const entity=world(4,4,{columns:4,rows:1});entity.tilemap2d.terrains=terrains;
  assert.equal(terrainOf2d(entity.tilemap2d,'atlas:0'),-1);
  assert.equal(connectTerrains2d(entity.tilemap2d),0);
  assert.equal(paint(entity,0,0,'atlas:0'),true);
  assert.deepEqual(entity.tilemap2d.terrains,terrains,'unknown data is kept, not rewritten');
 }
});

test('terrain cells collide through their tiles, and only the active layer is reconnected',()=>{
 const entity=platform(),map=entity.tilemap2d,brush=terrainBrush2d(map,'terrain:0');
 map.atlas.solidTiles=[0,1,2,3];
 paintTileArea2d(entity,{col:1,row:1},{col:3,row:1},brush,'rectangle');connectTerrains2d(map);
 assert.equal(tilemapColliders2d([entity]).length,3);
 map.layers=[{name:'Décor',cells:{'2,1':'atlas:1'},visible:true,collision:false}];map.activeLayer=1;
 paint(entity,3,1,brush);
 assert.deepEqual([map.layers[0].cells['2,1'],map.layers[0].cells['3,1']],['atlas:0','atlas:2']);
 assert.deepEqual([1,2,3].map(col=>map.cells[col+',1']),['atlas:0','atlas:1','atlas:2'],'the base layer is untouched');
});

test('the editor paints terrains through the shared core and ships a sample that exists',()=>{
 const editor=readFileSync(new URL('../js/ui/tilemap-editor-2d.js',import.meta.url),'utf8');
 for(const name of ['addTerrain2d','removeTerrain2d','connectTerrains2d','terrainBrush2d','TERRAIN_LAYOUTS'])assert.ok(editor.includes(name),name);
 assert.match(editor,/const kind=terrainBrush2d\(entity\.tilemap2d,select\.value\)/);
 assert.match(editor,/record\('TileMap · Ajouter terrain'\)/);
 for(const file of ['grassLeft','grassMid','grassRight','grassCenter'])assert.ok(existsSync(new URL('../assets/free/kenney/platformer-art-deluxe/Tiles/'+file+'.png',import.meta.url)),file);
 const core=readFileSync(new URL('../js/core/tilemap-2d.js',import.meta.url),'utf8');
 assert.doesNotMatch(core,/from '\.\.\/ui\//,'the terrain rules stay in the engine, without editor imports');
});
