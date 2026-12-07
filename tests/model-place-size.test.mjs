// Bundled GLB models are placed at their measured size (scripts/assets/measure-model-sizes.mjs):
// true proportions inside a pack, instead of one size per category.
import test from 'node:test';
import assert from 'node:assert/strict';
import {freeModels3d} from '../js/assets/free-game-assets.js';
import {quaterniusModels3d} from '../js/assets/quaternius-game-assets.js';
import {dimensions3d} from '../js/assets/catalog-3d.js';
const all=[...freeModels3d,...quaterniusModels3d],byId=new Map(all.map(a=>[a.id,a]));
const h=id=>dimensions3d(byId.get(id)).h;

test('almost every bundled GLB has a measured placement size, in its own proportions',()=>{
 const glb=all.filter(a=>a.shape==='glb'),sized=glb.filter(a=>Array.isArray(a.placeSize));
 assert.ok(sized.length/glb.length>.97,sized.length+' / '+glb.length);
 let off=0;for(const a of sized){if(!a.normalizedSize)continue;const m=Math.max(...a.placeSize);a.placeSize.forEach((v,i)=>{if(Math.abs(v/m-a.normalizedSize[i])>.06&&v>8)off++})}
 assert.ok(off<sized.length*.02,'placeSize follows the model proportions ('+off+' axes off)');
});

test('inside a pack, sizes are true to each other: a flower is far smaller than a tree',()=>{
 assert.ok(h('free-nature-kit-flower-yellowa')*5<h('free-nature-kit-tree-default-fall'));
 assert.ok(h('free-nature-kit-fence-simple')<h('free-nature-kit-tree-pinetalla')/3);
 const tree=dimensions3d(byId.get('free-nature-kit-tree-default-fall'));assert.ok(tree.h>220&&tree.h<420,'a tree is about 3.5 to 6.5 m: '+tree.h/64);
});

test('dimensions3d uses placeSize, and falls back to the category size without it',()=>{
 const a=byId.get('free-nature-kit-flower-yellowa');assert.deepEqual(Object.values(dimensions3d(a)),a.placeSize);
 const {placeSize,...old}=a;assert.deepEqual(dimensions3d(old),{w:149,h:180,d:169},'unmeasured: the historical category size');
});
