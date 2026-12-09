import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {parseLibraryTransfer,nativePrefabFromTransfer,planLibraryPrefabInstall,installLibraryPrefab} from '../js/core/library-transfer.js';
import {instantiatePrefab} from '../js/core/prefab-library.js';
import {drawSpriteSheet2d} from '../js/core/sprite-animation-2d.js';
// Valid 1 x 1 PNG, each grid cell is one pixel; repeat sequence verifies native timing.
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=','base64');
const make=()=>({schema:'warlike.library.transfer.v1',version:1,asset:{id:'animated',name:'Sprite',kind:'image',filename:'atlas.png'},prefab:{schema:'warlike.prefab.v1',id:'sprite-prefab',assetId:'animated',name:'Sprite',mode:'2d',components:{}},binary:{encoding:'base64',data:png.toString('base64'),byteLength:png.length,sha256:createHash('sha256').update(png).digest('hex')},spriteAtlas:{version:1,columns:1,rows:1,activeClip:'idle',pivot:{x:0,y:1},pixelsPerMeter:64,clips:[{name:'idle',fps:4,sequence:[0,0]},{name:'walk',fps:8,sequence:[0,0,0]}]}});
test('Library atlas becomes native editable sprite clips and is instantiable without remote URLs',async()=>{
 const p=make(),r=await parseLibraryTransfer(p),native=nativePrefabFromTransfer(r),entity=instantiatePrefab(native,12);
 assert.equal(r.animationCount,2);assert.equal(entity.w,1);assert.equal(entity.h,1);
 assert.equal(entity.spriteDataUrl,'data:image/png;base64,'+p.binary.data);
 assert.deepEqual(entity.spriteAnimation2d.clips.map(c=>c.name),['idle','walk']);
 assert.deepEqual(entity.librarySpriteMetadata.pivot,{x:0,y:1});
 const calls=[],ctx={drawImage(...args){calls.push(args)}},image={complete:true,naturalWidth:1,naturalHeight:1};
 assert.equal(drawSpriteSheet2d(ctx,image,entity,.25,true),true);assert.equal(calls.length,1);
 const map=new Map(),storage={getItem:k=>map.get(k)||null,setItem:(k,v)=>map.set(k,v)};
 installLibraryPrefab(r,storage);assert.equal(planLibraryPrefabInstall(r,storage).status,'unchanged');
 const changed=make();changed.spriteAtlas.clips[0].fps=5;const second=await parseLibraryTransfer(changed);
 assert.notEqual(second.id,r.id);assert.equal(planLibraryPrefabInstall(second,storage).status,'conflict');
});
test('invalid grids, duplicate clip names and out-of-range indices are refused',async()=>{
 for(const patch of [{columns:2},{clips:[{name:'x',fps:4,sequence:[1]}]},{clips:[{name:'x',fps:4,sequence:[0]},{name:'x',fps:4,sequence:[0]}]}]){
  const p=make();Object.assign(p.spriteAtlas,patch);await assert.rejects(parseLibraryTransfer(p),/planche/i);
 }
});

test('Library atlas physical scale is applied once, with normalized pivot and legacy fallback',async()=>{
 for(const ppm of [8,16,32,64,256]){
  const p=make();p.spriteAtlas.pixelsPerMeter=ppm;p.prefab.components.transform={scale:[2,3,1]};
  const r=await parseLibraryTransfer(p),o=instantiatePrefab(nativePrefabFromTransfer(r),12);
  assert.deepEqual([o.w,o.h],[128/ppm,192/ppm]);
  assert.deepEqual([o.spriteRenderer2d.pivotX,o.spriteRenderer2d.pivotY],[0,1]);
  assert.equal(o.librarySpriteMetadata.pixelsPerMeter,ppm);
 }
 const p=make();delete p.spriteAtlas.pixelsPerMeter;p.spriteAtlas.pivot={x:2,y:3};
 const o=instantiatePrefab(nativePrefabFromTransfer(await parseLibraryTransfer(p)),12);
 assert.deepEqual([o.w,o.h],[1,1]);assert.equal(o.spriteRenderer2d.pivotX,undefined);
 assert.deepEqual(o.librarySpriteMetadata.pivot,{x:2,y:3});
});
