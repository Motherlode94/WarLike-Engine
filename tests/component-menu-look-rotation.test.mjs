import {playerModules} from '../js/core/player-modules.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {componentChoices} from '../js/core/component-definitions.js';
import {unityComponentCategory} from '../js/ui/component-browser.js';
import {componentMenuPath,componentMenuChildren} from '../js/ui/component-menu-tree.js';
import {cameraFacingDegrees} from '../js/core/character-facing.js';
import {playerFacing3d} from '../js/core/player-look-rotation.js';

test('real 2D and 3D components use nested Unity-like folders but are not fabricated',()=>{
 const modes=['2d','3d'];
 for(const mode of modes){
  const options=componentChoices(mode),ids=new Set(options.map(x=>x.id));
  assert.equal(ids.size,options.length);
  for(const option of options){
   const path=componentMenuPath(option,unityComponentCategory(option));
   assert(path.length>=1&&path.length<=2);
   assert(path.every(s=>typeof s==='string'&&s.length>0));
  }
 }
 const d2=componentChoices('2d'),d3=componentChoices('3d');
 assert.deepEqual(componentMenuPath(d2.find(x=>x.id==='collider2d'),'Physics 2D'),['Physics 2D','Colliders']);
 assert.deepEqual(componentMenuPath(d2.find(x=>x.id==='joint2d'),'Physics 2D'),['Physics 2D','Joints']);
 assert.deepEqual(componentMenuPath(d3.find(x=>x.id==='animatorGraph'),'Animation'),['Animation','Animator']);
 const entries=componentMenuChildren(d2,'Physics 2D',o=>componentMenuPath(o,unityComponentCategory(o)));
 assert(entries.groups.includes('Colliders')&&entries.groups.includes('Joints'));
 // Video Player now has a real runtime (unity-media-events.js, shipped in the player).
 assert(d2.some(x=>x.id==='videoPlayer')&&playerModules.includes('js/core/unity-media-events.js'),'Video Player is listed only with its runtime');
});


