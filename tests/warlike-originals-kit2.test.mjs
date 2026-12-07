// WarLike Originals · Kit 2: original models (CC0) built from procedural recipes, with 2D and 2.5D sprites.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {warlikeOriginalModels3d} from '../js/assets/warlike-original-models.js';
import {warlikeOriginalSprites2d} from '../js/assets/warlike-originals-2d.js';
import {warlikeOriginals} from '../scripts/assets/warlike-originals-recipes.mjs';
import {proceduralRecipeOfGlb} from '../js/core/procedural-mesh.js';
import {parseGlb} from '../js/assets/real-models-3d.js';
import {getAsset} from '../js/assets/catalog.js';
const root=new URL('../',import.meta.url),file=p=>new URL(p.replace(/^\.\//,''),root);
const kit=warlikeOriginalModels3d.filter(a=>a.pack==='originals-kit2');

test('the generated files are up to date with the recipes',()=>{
 execFileSync(process.execPath,['scripts/assets/build-warlike-originals.mjs','--check'],{cwd:root,stdio:'pipe'});
});

test('at least 100 models across ten themes, CC0, each GLB loads and keeps its editable recipe',()=>{
 assert.equal(kit.length,warlikeOriginals.length);assert.ok(kit.length>=100);
 assert.deepEqual([...new Set(kit.map(a=>a.theme))].sort(),['action','adventure','city','medieval','military','nature','rpg','rts','simulation','survival']);
 for(const a of kit){
  assert.equal(a.license,'CC0-1.0');assert.equal(a.collection,'WarLike Originals');
  const b=readFileSync(file(a.url)),buffer=b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);
  const model=parseGlb(buffer);assert.ok(model.parts.length>0,a.id);
  assert.ok(model.parts.every(p=>p.metallic===0&&!p.exportDefaultMetal),a.id+' non-metal materials');
  assert.equal(proceduralRecipeOfGlb(buffer)?.recipe?.name,a.name,a.id+' recipe kept in the GLB');
  assert.ok(existsSync(file(a.proceduralRecipe)),a.proceduralRecipe);
 }
});

test('real sizes: placeSize in metres (64 px = 1 m), used for placement once #621 (dimensions3d) is merged',()=>{
 const h=id=>kit.find(a=>a.id==='warlike-kit2-'+id).placeSize[1]/64;
 assert.ok(h('pine-tree')>5&&h('pine-tree')<7,'pine '+h('pine-tree'));
 assert.ok(h('traffic-cone')>.6&&h('traffic-cone')<.9);
 assert.ok(h('castle-tower')>12,'tower '+h('castle-tower'));
 assert.ok(h('fire-hydrant')<1&&h('town-house')>7);
});

test('every model has a 2D side sprite and a 2.5D isometric sprite in the 2D catalog',()=>{
 assert.equal(warlikeOriginalSprites2d.length,kit.length*2);
 for(const s of warlikeOriginalSprites2d){
  assert.ok(existsSync(file(s.spriteUrl)),s.spriteUrl);assert.ok(['iso','side'].includes(s.view));
  assert.ok(s.width>=8&&s.height>=8);assert.equal(getAsset(s.id)?.id,s.id,'listed in the 2D catalog');
  assert.ok(kit.some(a=>a.id===s.model3dId));
 }
 const cone=warlikeOriginalSprites2d.find(s=>s.id==='warlike-kit2-side-traffic-cone');assert.ok(cone.height>40&&cone.height<60,'real size in 2D too: '+cone.height);
});
