// Showcase scenes of the Create menu: built from shipped parts only, the same at every creation,
// playable (a controlled character, ground under it), and dressed with Sky, Weather and Volume.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {showcaseValley3d,showcasePlatformer2d} from '../js/core/showcase-kits.js';
import {get3dAsset} from '../js/assets/catalog-3d.js';
import {getAsset} from '../js/assets/catalog.js';
import {solidCollider2d} from '../js/core/physics-2d.js';
import {skyOwner,weatherOwner} from '../js/core/atmosphere.js';
import {activeVolumes} from '../js/core/volume.js';
import {atmosphere2dFrame} from '../js/core/atmosphere-2d.js';

const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');

test('3D showcase: a valley made of shipped models, a walker, a camp, and the three rendering components',()=>{
 const a=showcaseValley3d(1),b=showcaseValley3d(1);assert.deepEqual(a,b,'the same scene at every creation');
 const ids=a.entities.map(o=>o.id);assert.equal(new Set(ids).size,ids.length);assert.equal(Math.min(...ids),1);assert.equal(a.nextId,Math.max(...ids)+1);
 assert.ok(a.entities.length>100&&a.entities.length<200,'rich but light: '+a.entities.length);
 for(const o of a.entities)if(o.assetId)assert.ok(get3dAsset(o.assetId),'model in the catalog: '+o.assetId);
 for(const o of a.entities)assert.ok([o.x,o.y,o.w,o.h].every(Number.isFinite)&&o.w>0&&o.h>0,'sound transform: '+o.name);
 const player=a.entities.find(o=>o.id===a.playerId);assert.ok(player.playable3d&&player.controller3d&&player.cameraRig.mode==='orbit'&&player.tags.includes('player'));
 assert.equal(a.entities.filter(o=>o.playable3d).length,1,'one controlled character');
 const ground=a.entities.find(o=>o.name==='Prairie');assert.ok(ground.solid3d&&ground.w>=10000&&ground.x<player.x&&ground.x+ground.w>player.x&&ground.y<player.y&&ground.y+ground.depth3d>player.y,'ground under the walker, far to the horizon');
 // Nothing solid on the walker nor right behind it, where the camera stands.
 for(const o of a.entities)if(o!==ground&&o!==player&&o.solid3d)assert.ok(Math.hypot(o.x+o.w/2-(player.x+player.w/2),o.y+(o.depth3d??o.h)/2-(player.y+player.depth3d/2))>150,'clear start: '+o.name);
 const sky=skyOwner(a.entities).sky,weather=weatherOwner(a.entities).weather;assert.ok(sky.cycle&&sky.hour>15&&sky.hour<18&&sky.dayMinutes<=10,'an afternoon that turns to night while playing');assert.ok(weather.auto&&/rain/.test(weather.autoTypes));
 const volumes=a.entities.filter(o=>o.volume);assert.deepEqual(volumes.map(o=>o.volume.mode),['global','local']);assert.ok(volumes[0].volume.fog&&volumes[0].volume.bloom&&volumes[0].volume.vignette&&volumes[0].volume.fogHeightFalloff>0);
 assert.equal(activeVolumes(a.entities,[player.x/64,1,player.y/64]).length,1,'at the start only the global volume counts');
 assert.ok(a.entities.filter(o=>o.lightType==='point').length>=5,'fire, lanterns, obelisk');assert.ok(a.entities.filter(o=>o.fxEmitter).length>=2,'particles');assert.ok(a.entities.filter(o=>o.rigidbody3d).length>=2,'physics');
 // Placed where asked.
 const moved=showcaseValley3d(50,{x:1000,y:-2000}),there=moved.entities.find(o=>o.id===moved.playerId);assert.equal(there.x-player.x,1000);assert.equal(there.y-player.y,-2000);assert.equal(Math.min(...moved.entities.map(o=>o.id)),50);
});

test('2D showcase: a platform run with a hero, coins, bodies, lanterns, and the same three components',()=>{
 const a=showcasePlatformer2d(1),b=showcasePlatformer2d(1);assert.deepEqual(a,b);
 const ids=a.entities.map(o=>o.id);assert.equal(new Set(ids).size,ids.length);assert.equal(a.nextId,Math.max(...ids)+1);
 for(const o of a.entities)if(o.assetId)assert.ok(getAsset(o.assetId),'sprite in the catalog: '+o.assetId);
 const player=a.entities.find(o=>o.id===a.playerId);assert.equal(player.controller2d.mode,'platformer');assert.ok(player.rigidbody2d&&player.collider2d);
 // Solid ground right under the hero; coins, decor, trees and markers never block.
 const solid=a.entities.filter(solidCollider2d),under=solid.filter(o=>o.x<=player.x+player.w/2&&o.x+o.w>=player.x+player.w/2&&o.y>=player.y+player.h-2);
 assert.ok(under.length>=1&&Math.min(...under.map(o=>o.y))-(player.y+player.h)<80,'the hero starts just above a platform');
 const coins=a.entities.filter(o=>/^Pièce /.test(o.name));assert.equal(coins.length,a.coins);assert.ok(coins.length>=12);
 for(const o of [...coins,...a.entities.filter(o=>['Décor','Arbre','Sécurité · chute'].includes(o.name)||o.sky||o.weather||o.volume||o.lightType)])assert.equal(solidCollider2d(o),false,'never an obstacle: '+o.name);
 for(const coin of coins)assert.deepEqual(coin.sequence.instructions.map(i=>i.type),['addVariable','addObjectiveProgress','emitFx','setVisibility']);
 assert.equal(player.sequence.instructions.find(i=>i.key==='vitrinePieces').total,coins.length,'the objective counts every coin');
 const star=a.entities.find(o=>o.id===a.starId);assert.ok(star.x>player.x+2000);assert.ok(star.sequence.instructions.some(i=>i.type==='winGame'));
 assert.ok(a.entities.filter(o=>o.rigidbody2d&&o!==player).length>=3,'crates with a body');assert.ok(a.entities.filter(o=>o.lightType==='point').length>=3,'lanterns');
 assert.ok(a.entities.some(o=>o.sequence?.instructions?.some(i=>i.type==='restoreCheckpoint')),'a fall brings back');
 const sky=skyOwner(a.entities).sky;assert.ok(sky.cycle&&sky.hour>14&&sky.hour<17);assert.ok(weatherOwner(a.entities).weather.auto);
 // By day the scene keeps its colours: sky and post-processing, a fog that stays near the ground, no veil of night.
 const frame=atmosphere2dFrame(a.entities,{x:400,y:300,zoom:1,originY:0},sky.hour);assert.ok(frame.sky&&frame.post.bloom&&frame.fog.alpha<.35&&frame.fog.falloff>0);assert.deepEqual(frame.veils,[]);
 const moved=showcasePlatformer2d(1,{x:0,y:640});assert.equal(moved.entities.find(o=>o.volume).volume.fogBaseHeight,a.entities.find(o=>o.volume).volume.fogBaseHeight-10,'the fog bank follows the ground of the run');
});

test('showcases are offered in the Create menu, each in its kind of project, and shipped nowhere they are not needed',async()=>{
 const element=()=>({style:{},dataset:{},classList:{add(){},remove(){},toggle(){}},append(){},appendChild(){},setAttribute(){},replaceChildren(){},addEventListener(){},querySelector:()=>null,querySelectorAll:()=>[]}),previous=globalThis.document;
 globalThis.document={querySelector:element,querySelectorAll:()=>[],createElement:element,dispatchEvent(){},getElementById:()=>null,addEventListener(){}};
 try{
  const {state}=await import('../js/core/state.js'),{workspace}=await import('../js/core/workspaces.js'),{createSceneItem,sceneCreateItems,showcaseCreateKinds}=await import('../js/core/editor-create-catalog.js');
  assert.deepEqual([...showcaseCreateKinds],['showcase-3d','showcase-2d']);const kinds=sceneCreateItems.flatMap(group=>group.items.map(item=>item[0]));for(const kind of showcaseCreateKinds)assert.ok(kinds.includes(kind));
  const saved={entities:state.entities,selected:state.selected,nextId:state.nextId,playing:state.playing,mode:workspace.mode};
  try{
   workspace.mode='3d';state.playing=false;state.entities=[{id:7,name:'Déjà là',type:'object',x:0,y:0,w:64,h:64}];state.nextId=8;
   assert.equal(createSceneItem('showcase-2d'),false,'refused in a 3D project');const made=createSceneItem('showcase-3d');assert.ok(made.length>100);
   assert.equal(state.entities[0].name,'Déjà là','what was in the scene stays');assert.equal(state.entities.length,made.length+1);assert.equal(Math.min(...made.map(o=>o.id)),8);assert.equal(state.nextId,Math.max(...made.map(o=>o.id))+1);
   assert.equal(state.selected.length,1);assert.ok(state.entities.find(o=>o.id===state.selected[0]).playable3d,'the walker is selected');
   state.playing=true;assert.equal(createSceneItem('showcase-3d'),false,'not while the game runs');state.playing=false;
   workspace.mode='2d';state.entities=[];state.nextId=1;assert.equal(createSceneItem('showcase-3d'),false,'refused in a 2D project');assert.ok(createSceneItem('showcase-2d').length>100);assert.ok(state.entities.find(o=>o.id===state.selected[0]).controller2d);
  }finally{Object.assign(state,{entities:saved.entities,selected:saved.selected,nextId:saved.nextId,playing:saved.playing});workspace.mode=saved.mode}
 }finally{globalThis.document=previous}
 assert.match(read('js/ui/unity-menubar.js'),/sub\('Vitrines jouables',\[createItem\('Vitrine 3D[^']*','showcase-3d','3d'\),createItem\('Vitrine 2D[^']*','showcase-2d','2d'\)\]\)/);
 assert.ok(!read('js/core/player-modules.js').includes('showcase-kits'),'an editor tool: exported games carry the objects, not the builder');
});
