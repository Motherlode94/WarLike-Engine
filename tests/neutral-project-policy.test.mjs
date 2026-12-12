import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gameProject,freshGameProject,restoreGameProject,implicitPlayerBehaviors} from '../js/core/game-project.js';
import {state} from '../js/core/state.js';
import {followPlayer,motion} from '../js/core/play-2d.js';

test('legacy saves keep compatibility while neutral policy persists through serialization',()=>{
 const previous=structuredClone(gameProject);
 try{
  restoreGameProject({version:1,id:'old'});assert.equal(implicitPlayerBehaviors(),true);
  restoreGameProject({...freshGameProject(),id:'new',behaviorPolicy:'neutral-v1'});
  assert.equal(implicitPlayerBehaviors(),false);
  restoreGameProject(JSON.parse(JSON.stringify(gameProject)));assert.equal(gameProject.behaviorPolicy,'neutral-v1');
  restoreGameProject({version:1,id:'old'});assert.equal(implicitPlayerBehaviors(),true);
 }finally{restoreGameProject(previous)}
});
test('neutral 2D project never implicitly follows a tagged player',()=>{
 const old=structuredClone(gameProject),entities=state.entities,camera={...state.camera},m={...motion},playing=state.playing;
 try{
  state.playing=false;
  const actor={id:1,type:'player',x:2000,y:1500,w:64,h:64,tags:['Player']};
  state.entities=[actor];Object.assign(state.camera,{x:10,y:20,zoom:1});
  restoreGameProject({...freshGameProject(),behaviorPolicy:'neutral-v1'});
  motion.cameraFollow=true;motion.cameraInitialized=false;
  followPlayer(actor,{clientWidth:800,clientHeight:600},.016);
  assert.deepEqual(state.camera,{...camera,x:10,y:20,zoom:1});
  restoreGameProject({version:1});followPlayer(actor,{clientWidth:800,clientHeight:600},.016);
  assert.notEqual(state.camera.x,10);
 }finally{state.entities=entities;Object.assign(state.camera,camera);Object.assign(motion,m);state.playing=playing;restoreGameProject(old)}
});
test('Hub creation selects neutral policy in both workspaces; runtime gates implicit behaviors',()=>{
 const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
 assert.match(read('js/core/project-hub.js'),/slots\[mode\]\.game=\{[^}]*behaviorPolicy:'neutral-v1'/);
 assert.match(read('js/core/play-2d.js'),/positions=implicitPlayerBehaviors\(\)\?/);
 assert.match(read('js/core/viewport-3d-game-flow.js'),/shouldMouseLook=\(\)=>implicitPlayerBehaviors\(\)/);
 assert.match(read('js/core/viewport-3d-game-flow.js'),/playerTarget=\(\)=>\{if\(!implicitPlayerBehaviors\(\)\)return null/);
});
