import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {inflateSync} from 'node:zlib';
import {warlikeGroundAtlasSprites2d as assets} from '../js/assets/warlike-ground-atlases-2d.js';
import {tileAtlasFrame2d,tileAtlasSource2d,tileAtlasEntity2d} from '../js/core/tile-atlas-2d.js';
import {renderTilemap2d,tilemapCellRects2d} from '../js/core/tilemap-2d.js';
import {gameRuntimeFiles} from '../js/core/game-build.js';

test('all 72 published PNGs have exact hashes, bounds, UVs and protected borders',async()=>{
 assert.equal(assets.length,72);assert.equal(new Set(assets.map(a=>a.id)).size,72);
 for(const ppm of [32,64]){
  const manifest=JSON.parse(await readFile(`assets/free/warlike/ground-atlases/manifest-${ppm}.json`));
  assert.equal(manifest.atlases.length,36);assert.equal(manifest.atlases.reduce((n,a)=>n+a.frames.length,0),1152);
  for(const a of manifest.atlases){
   const bytes=await readFile('assets/free/warlike/ground-atlases/'+a.file);
   assert.equal(createHash('sha256').update(bytes).digest('hex'),a.sha256);
   assert.equal(bytes.readUInt32BE(16),a.width);assert.equal(bytes.readUInt32BE(20),a.height);
   const chunks=[];for(let i=8;i<bytes.length;){const n=bytes.readUInt32BE(i);if(bytes.toString('ascii',i+4,i+8)==='IDAT')chunks.push(bytes.subarray(i+8,i+8+n));i+=12+n}
   const raw=inflateSync(Buffer.concat(chunks)),stride=a.width*4+1;
   assert.equal(raw.length,stride*a.height);
   const pixel=(x,y)=>[...raw.subarray(y*stride+1+x*4,y*stride+1+x*4+4)];
   for(const [index,f] of a.frames.entries()){
    assert.equal(raw[f.y*stride],0);assert.deepEqual(tileAtlasFrame2d(a,index),f);
    assert.equal(f.uv.u0,f.x/a.width);assert.equal(f.uv.v1,(f.y+f.height)/a.height);
    for(let y=0;y<f.height;y++)for(const p of [1,2]){
     assert.deepEqual(pixel(f.x-p,f.y+y),pixel(f.x,f.y+y));
     assert.deepEqual(pixel(f.x+f.width-1+p,f.y+y),pixel(f.x+f.width-1,f.y+y));
    }
    if(a.view==='iso'){assert.equal(pixel(f.x,f.y)[3],0);continue}
    const base=a.frames[index-index%4];
    // Both opposite edges and the edges of every artistic variant are identical.
    for(let y=0;y<f.height;y++){
     assert.deepEqual(pixel(f.x,f.y+y),pixel(f.x+f.width-1,f.y+y));
     assert.deepEqual(pixel(f.x,f.y+y),pixel(base.x,base.y+y));
    }
    for(let x=0;x<f.width;x++){
     assert.deepEqual(pixel(f.x+x,f.y),pixel(f.x+x,f.y+f.height-1));
     assert.deepEqual(pixel(f.x+x,f.y),pixel(base.x+x,base.y));
    }
   }
   const preview=await readFile('assets/free/warlike/ground-atlases/'+a.preview.file);
   assert.equal(preview.toString('ascii',0,4),'RIFF');assert.equal(preview.toString('ascii',8,12),'WEBP');
   assert.equal(createHash('sha256').update(preview).digest('hex'),a.preview.sha256);
  }
 }
});

test('legacy embedded atlas and padded URL atlas use their own crop, with no implicit collisions',()=>{
 const PreviousImage=globalThis.Image;
 globalThis.Image=class{complete=true;naturalWidth=272;naturalHeight=544};
 try{
  const asset=assets.find(a=>a.id==='warlike-ground-atlas-temperate-top-64'),entity=tileAtlasEntity2d(asset,1);
  assert.deepEqual(entity.tilemap2d.cells,{});assert.deepEqual(tilemapCellRects2d(entity),[]);
  entity.tilemap2d.cells['0,0']='atlas:5';
  const calls=[],ctx={drawImage:(...a)=>calls.push(a)};
  renderTilemap2d(ctx,entity,{showGrid:false});
  assert.deepEqual(calls[0].slice(1),[70,70,64,64,0,0,64,64]);
  const reopened=JSON.parse(JSON.stringify(entity));assert.deepEqual(reopened,entity);
  const legacy={id:2,x:0,y:0,tilemap2d:{tileSize:32,columns:1,rows:1,cells:{'0,0':'atlas:1'},atlas:{dataUrl:'data:image/png;base64,AAAA',columns:4,rows:8}}};
  renderTilemap2d(ctx,legacy,{showGrid:false});assert.deepEqual(calls.at(-1).slice(1),[68,0,68,68,0,0,32,32]);
  assert.equal(tileAtlasSource2d({url:'./assets/../private.png'}),null);
  assert.equal(tileAtlasSource2d({url:'javascript:alert(1)'}),null);
  assert.equal(tileAtlasFrame2d({...asset.tileAtlas2d,frames:[{x:1,y:1,width:9999,height:32}]},0),null);
 }finally{globalThis.Image=PreviousImage}
});

test('Web export includes the used atlas and excludes all other editions and previews',()=>{
 const url=assets[0].tileAtlas2d.url,unused=assets[1].tileAtlas2d.url;
 assert.deepEqual(gameRuntimeFiles([url.slice(2),unused.slice(2),'assets/free/warlike/ground-atlases/previews/contact-sheet.webp'],{project:{scenes:[{entities:[{tilemap2d:{atlas:assets[0].tileAtlas2d}}]}]}}),[url.slice(2)]);
});
