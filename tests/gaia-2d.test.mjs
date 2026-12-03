import test from 'node:test';
import assert from 'node:assert/strict';
import {WORLD_2D_PRESETS,generateWorld2d,world2dSettings,SIDE_SOLID_KINDS,fillScatter2d,paintScatter2d,scatterInstances2d,validScatter2d,SCATTER_KIND_IDS_2D} from '../js/core/gaia-2d.js';
import {tilemapCellRects2d,tileSolid2d,TILE_TYPES,renderTilemap2d,paintTile2d,defaultTilemap2d} from '../js/core/tilemap-2d.js';
import {look2d} from '../js/core/gaia-2d-look.js';

const tilemap=()=>({id:5,name:'Monde',type:'tilemap',x:0,y:0,w:640,h:384,color:'#6e8194',visible:true,tilemap2d:defaultTilemap2d()});
const cell=(map,c,r)=>map.cells[c+','+r];
const count=(map,kinds)=>Object.values(map.cells).filter(k=>kinds.includes(k)).length;

test('every world preset, side and top, is deterministic and survives save and reopen',()=>{
 for(const [view,presets] of Object.entries(WORLD_2D_PRESETS))for(const preset of Object.keys(presets)){
  const a=tilemap(),b=tilemap(),r=generateWorld2d(a,{view,preset,seed:9,columns:96,rows:48});generateWorld2d(b,{view,preset,seed:9,columns:96,rows:48});
  assert.deepEqual(a.tilemap2d.cells,b.tilemap2d.cells,view+' '+preset);
  assert.equal(a.w,96*32);assert.equal(a.h,48*32);assert.equal(r.columns,96);
  assert(Object.values(a.tilemap2d.cells).every(k=>Object.hasOwn(TILE_TYPES,k)),'only built-in tiles');
  assert(Object.keys(a.tilemap2d.cells).every(k=>{const [c,row]=k.split(',').map(Number);return c<96&&row<48}));
  const reopened=JSON.parse(JSON.stringify(a));
  assert.deepEqual(reopened.tilemap2d.cells,a.tilemap2d.cells);assert.deepEqual(look2d(reopened.tilemap2d.look2d),a.tilemap2d.look2d);
 }
 const other=tilemap();generateWorld2d(other,{view:'side',preset:'hills',seed:10,columns:96,rows:48});
 const same=tilemap();generateWorld2d(same,{view:'side',preset:'hills',seed:9,columns:96,rows:48});
 assert.notDeepEqual(other.tilemap2d.cells,same.tilemap2d.cells);
 const s=world2dSettings({view:'top',columns:5000,rows:5000,water:7,temperature:-99});
 assert.equal(s.columns,1024);assert(s.columns*s.rows<=1048576);assert.equal(s.water,1);assert.equal(s.temperature,-40);
});

test('side view: one ground line per column, grass or snow or sand on top, solid ground, sea above the ground only',()=>{
 const e=tilemap(),r=generateWorld2d(e,{view:'side',preset:'islands',seed:4,columns:120,rows:50}),map=e.tilemap2d;
 for(let c=0;c<120;c++){
  const top=r.surface[c];
  assert(['grass','snow','sand'].includes(cell(map,c,top)),'column '+c+' top '+cell(map,c,top));
  for(let row=0;row<Math.min(top,r.sea);row++)assert.equal(cell(map,c,row),undefined,'air above the ground and the sea');
  for(let row=r.sea;row<top;row++)assert(['water','deepWater','ice'].includes(cell(map,c,row)));
  assert.equal(cell(map,c,49),'rock','bedrock');
 }
 assert(count(map,['water','deepWater'])>0,'islands have a sea');
 // The generator marks the ground as solid; water is not.
 assert.deepEqual(map.solidKinds,[...SIDE_SOLID_KINDS]);
 assert(tileSolid2d(map,'grass')&&tileSolid2d(map,'earth')&&!tileSolid2d(map,'water'));
 const rects=tilemapCellRects2d(e);assert.equal(rects.length,count(map,SIDE_SOLID_KINDS));
 // Caves only when asked.
 const caves=tilemap(),withCaves=generateWorld2d(caves,{view:'side',preset:'hills',seed:4,columns:120,rows:50,caves:true}),plain=tilemap();generateWorld2d(plain,{view:'side',preset:'hills',seed:4,columns:120,rows:50});
 assert(Object.keys(caves.tilemap2d.cells).length<Object.keys(plain.tilemap2d.cells).length,'caves open pockets');
 for(let c=0;c<120;c++)for(let row=withCaves.surface[c];row<=withCaves.surface[c]+5;row++)assert(cell(caves.tilemap2d,c,row),'never right under the surface');
});

test('older tilemaps keep their collisions: grass is not solid without solidKinds',()=>{
 const e=tilemap();e.tilemap2d.cells={'0,0':'grass','1,0':'wall','2,0':'rock'};
 assert.deepEqual(tilemapCellRects2d(e).map(r=>r.x),[32,64]);
 assert(!tileSolid2d(e.tilemap2d,'grass'));
});

test('top view: the water share follows the setting, rivers reach water, cold freezes the world',()=>{
 for(const water of [.2,.5]){
  const e=tilemap();generateWorld2d(e,{view:'top',preset:'continent',seed:3,columns:96,rows:96,water,rivers:false});
  const share=count(e.tilemap2d,['water','deepWater'])/(96*96);assert(Math.abs(share-water)<.04,'water '+water+' → '+share.toFixed(2));
 }
 const e=tilemap(),r=generateWorld2d(e,{view:'top',preset:'highlands',seed:3,columns:96,rows:96});
 assert(r.rivers>0,'rivers');assert(count(e.tilemap2d,['rock'])>0&&count(e.tilemap2d,['snow'])>0,'mountains and peaks');
 assert.equal(e.tilemap2d.solidKinds,undefined,'top view keeps the usual tile collisions (rock solid)');
 const cold=tilemap();generateWorld2d(cold,{view:'top',preset:'continent',seed:3,columns:64,rows:64,temperature:-5});
 assert.equal(count(cold.tilemap2d,['water','deepWater']),0);assert(count(cold.tilemap2d,['ice'])>0&&count(cold.tilemap2d,['snow'])>0);
 const coldSide=tilemap();generateWorld2d(coldSide,{view:'side',preset:'islands',seed:4,columns:64,rows:40,temperature:-5});
 assert(count(coldSide.tilemap2d,['ice'])>0,'a frozen sea surface');
});

test('vegetation: on open ground only, deterministic, painted and erased with the brush, follows tile edits',()=>{
 const e=tilemap();generateWorld2d(e,{view:'side',preset:'hills',seed:4,columns:120,rows:50});
 const map=e.tilemap2d;
 for(const kind of SCATTER_KIND_IDS_2D)fillScatter2d(map,kind,6);
 assert(validScatter2d(map.scatter2d));
 const list=scatterInstances2d(e);assert(list.length>40);
 assert.deepEqual(scatterInstances2d({...e,tilemap2d:JSON.parse(JSON.stringify(map))}),list,'same instances after reopening');
 for(const p of list){
  const c=Math.floor(p.x/32),row=Math.round((p.y-1)/32);
  assert(map.cells[c+','+row],'stands on a tile');assert.equal(map.cells[c+','+(row-1)],undefined,'open air above');
 }
 // Erase around one tree; the others stay where they were.
 const tree=list.find(p=>p.kind==='tree'),before=list.filter(p=>p.kind==='tree'&&Math.abs(p.x-tree.x)>32*6);
 assert(paintScatter2d(e,{kind:'tree',x:tree.x,y:tree.y-4,radius:2,erase:true})>0);
 const after=scatterInstances2d(e).filter(p=>p.kind==='tree');
 assert(!after.some(p=>Math.abs(p.x-tree.x)<32),'erased under the brush');
 for(const p of before)assert(after.some(q=>q.x===p.x&&q.y===p.y));
 // Painting a tile over the ground updates the vegetation (cache follows the map revision).
 const flower=scatterInstances2d(e).find(p=>p.kind!=='rock'),c=Math.floor(flower.x/32),row=Math.round((flower.y-1)/32);
 assert(paintTile2d(e,c*32+16,(row-1)*32+16,'stone'));
 assert(!scatterInstances2d(e).some(p=>Math.floor(p.x/32)===c&&Math.round((p.y-1)/32)===row),'covered ground grows nothing');
 // Top view: nothing on water.
 const top=tilemap();generateWorld2d(top,{view:'top',preset:'islands',seed:2,columns:64,rows:64});fillScatter2d(top.tilemap2d,'tree',9);fillScatter2d(top.tilemap2d,'rock',9);
 for(const p of scatterInstances2d(top))assert(!['water','deepWater'].includes(top.tilemap2d.cells[Math.floor(p.x/32)+','+Math.floor(p.y/32)]));
});

test('unreadable vegetation data is kept; maps without the look render exactly as before',()=>{
 const e=tilemap();generateWorld2d(e,{view:'top',preset:'continent',seed:1,columns:32,rows:32});
 e.tilemap2d.scatter2d={schema:'warlike.tilemap.scatter.v9',future:true};const saved=JSON.stringify(e.tilemap2d.scatter2d);
 assert.throws(()=>fillScatter2d(e.tilemap2d,'tree',5),/illisible/);assert.equal(JSON.stringify(e.tilemap2d.scatter2d),saved);
 assert.deepEqual(scatterInstances2d(e),[]);
 // Flat colours of the historical renderer for a map without look2d.
 const old=tilemap();old.tilemap2d.cells={'0,0':'grass','1,0':'water'};const fills=[];
 const ctx=new Proxy({},{get:(t,k)=>k==='fillRect'?(...a)=>fills.push([t.fillStyle,...a]):k in t?t[k]:()=>{},set:(t,k,v)=>{t[k]=v;return true}});
 renderTilemap2d(ctx,old,{editor:false});
 assert.deepEqual(fills.map(f=>f[0]),[TILE_TYPES.grass.color,TILE_TYPES.water.color]);
});
