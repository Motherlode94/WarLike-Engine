// Action-platformer extension: enemies that patrol, stomps, contact damage, hazards, the
// hero's attack, lives and checkpoints, the starter kit and the wiring.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as pf from '../js/core/platformer-action.js';
import {actionPlatformerKit2d} from '../js/core/showcase-kits.js';
import {componentChoices} from '../js/core/component-definitions.js';
import {genreKitHudModel} from '../js/runtime/ui/genre-kit-hud.js';
import {solidCollider2d} from '../js/core/physics-2d.js';
import {healthOf} from '../js/core/ai-perception.js';

const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
let nextId=1;
const thing=(name,extra={})=>({id:nextId++,name,type:'object',x:0,y:0,w:40,h:40,collision3d:false,...extra});
const ground=(x,w,y=200)=>thing('Sol',{x,y,w,h:40,collision3d:true,collider2d:{enabled:true,isTrigger:false}});
const hero=(extra={})=>thing('Héros',{type:'prefab',x:0,y:160,w:30,h:40,controller2d:{mode:'platformer'},rigidbody2d:{vx:0,vy:0},stats:{health:100,maxHealth:100},...extra});
const enemy=(x,values={},extra={})=>thing('Ennemi',{x,y:170,w:40,h:30,platformerEnemy:{...pf.defaultPlatformerEnemy(),...values},...extra});
const run=(entities,{dt=.05,keys=[],pressed=[],player=null,signals=[],restore=()=>{}}={})=>{const globals={};pf.updatePlatformerAction(dt,{playing:true,mode:'2d',entities,keys:new Set(keys),pressedKeys:new Set(pressed),player:player||entities.find(o=>o.controller2d)},{globals,emitSignal:(name,id)=>signals.push([name,id]),restoreCheckpoint:restore});return globals};

test('components: four of them, 2D only, every field named, defaults that match the runtime',()=>{
 for(const id of ['platformerEnemy','platformerHazard','platformerAttack','platformerLives']){
  const d=componentChoices('2d').find(c=>c.id===id);assert.ok(d,id);assert.ok(!componentChoices('3d').some(c=>c.id===id),'2D only: '+id);
  assert.deepEqual(Object.keys(d.create()).filter(key=>!d.fieldLabels[key]),[],id+': every field is named');
 }
 // A scene without them: the hook does nothing and publishes nothing.
 const globals={};assert.equal(pf.updatePlatformerAction(.05,{playing:true,mode:'2d',entities:[hero(),ground(0,400)],keys:new Set(),pressedKeys:new Set()},{globals}),false);assert.deepEqual(globals,{});
 assert.equal(pf.updatePlatformerAction(.05,{playing:false,mode:'2d',entities:[enemy(50)]},{}),false);assert.equal(pf.updatePlatformerAction(.05,{playing:true,mode:'3d',entities:[enemy(50)]},{}),false,'not in a 3D game');
 assert.deepEqual(genreKitHudModel([hero(),ground(0,400)]),[]);
});

test('an enemy walks, turns at walls, at the edge of its platform and at the end of its patrol',()=>{
 pf.resetPlatformerAction();
 const floor=ground(0,400),wall=thing('Mur',{x:300,y:100,w:40,h:100,collision3d:true,collider2d:{enabled:true,isTrigger:false}}),walker=enemy(150,{speed:100}),scene=[floor,wall,walker];
 run(scene,{dt:.1});assert.equal(walker.x,140,'it starts to the left');assert.equal(walker._platformer.dir,-1);
 for(let i=0;i<40;i++)run(scene,{dt:.1});assert.ok(walker.x>=0&&walker.x<=260,'kept between the edge and the wall: '+walker.x);
 let min=Infinity,max=-Infinity;for(let i=0;i<120;i++){run(scene,{dt:.05});min=Math.min(min,walker.x);max=Math.max(max,walker.x)}
 assert.ok(min>=-4&&min<12,'turns at the left edge of the platform: '+min);assert.ok(max>245&&max<=262,'turns at the wall: '+max);
 // A patrol distance keeps it near its start.
 const guard=enemy(200,{speed:100,patrol:30}),wide=[ground(0,900),guard];min=Infinity;max=-Infinity;for(let i=0;i<100;i++){run(wide,{dt:.05});min=Math.min(min,guard.x);max=Math.max(max,guard.x)}
 assert.ok(min>=164&&max<=236,'within 30 units of its start: '+min+' '+max);
 // A flyer has no ground: it only follows its patrol; a walker without ground turns on the spot.
 const fly=enemy(500,{flying:true,patrol:50,speed:100},{y:20});min=Infinity;max=-Infinity;for(let i=0;i<80;i++){run([fly],{dt:.05});min=Math.min(min,fly.x);max=Math.max(max,fly.x)}assert.ok(max-min>80&&max-min<=112);
 const lost=enemy(500,{speed:100},{y:20});run([lost],{dt:.1});run([lost],{dt:.1});assert.equal(lost.x,500);
 const still=enemy(100,{speed:0});run([ground(0,400),still]);assert.equal(still.x,100);
 // Disabled enemies do not move; enemies are never obstacles.
 const off=enemy(100,{enabled:false});run([ground(0,400),off,enemy(300)]);assert.equal(off.x,100);assert.equal(solidCollider2d(enemy(0)),false);
});

test('landing on the head kills and bounces; touching from the side hurts, with a moment of invulnerability',()=>{
 pf.resetPlatformerAction();
 const signals=[],foe=enemy(100,{speed:0,eventName:'slime_mort',score:150}),h=hero({x:105,y:140,rigidbody2d:{vx:0,vy:300}}),scene=[ground(0,400),h,foe];
 assert.ok(pf.isStomp({x:105,y:140,w:30,h:40},300,{x:100,y:170,w:40,h:30}));assert.ok(!pf.isStomp({x:105,y:140,w:30,h:40},0,{x:100,y:170,w:40,h:30}),'not while standing');assert.ok(!pf.isStomp({x:105,y:165,w:30,h:40},300,{x:100,y:170,w:40,h:30}),'not from the side');
 const g=run(scene,{signals});assert.equal(foe._sequenceDestroyed,true);assert.equal(h.rigidbody2d.vy,-400,'the hero bounces');assert.equal(healthOf(h),100);assert.deepEqual(signals,[['slime_mort',foe.id]]);assert.equal(g.platformer_score,150);assert.equal(g.platformer_enemies,0);
 // From the side: damage once, knocked back, then safe for a moment.
 pf.resetPlatformerAction();const side=enemy(100,{speed:0,contactDamage:30}),walker=hero({x:80,y:160,rigidbody2d:{vx:50,vy:0}}),flat=[ground(0,400),walker,side];
 run(flat);assert.equal(healthOf(walker),70);assert.ok(walker.rigidbody2d.vy<0&&walker.rigidbody2d.vx<0,'knocked back, away from the enemy');assert.ok(!side._sequenceDestroyed);
 walker.x=80;walker.y=160;run(flat);assert.equal(healthOf(walker),70,'invulnerable right after a hit');
 for(let i=0;i<30;i++){walker.x=-200;run(flat)}walker.x=80;walker.y=160;walker.rigidbody2d.vy=0;run(flat);assert.equal(healthOf(walker),40,'hurt again once the invulnerability is over');
 // An enemy that cannot be stomped hurts from above too; one that takes two hits survives the first.
 pf.resetPlatformerAction();const spiky=enemy(100,{speed:0,stompable:false}),jumper=hero({x:105,y:140,rigidbody2d:{vx:0,vy:300}});run([ground(0,400),jumper,spiky]);assert.ok(!spiky._sequenceDestroyed);assert.equal(healthOf(jumper),80);
 pf.resetPlatformerAction();const tough=enemy(100,{speed:0,health:2}),j2=hero({x:105,y:140,rigidbody2d:{vx:0,vy:300}}),s2=[ground(0,400),j2,tough];run(s2);assert.ok(!tough._sequenceDestroyed);assert.equal(tough._platformer.hp,1);j2.y=140;j2.rigidbody2d.vy=300;run(s2);assert.equal(tough._sequenceDestroyed,true);
});

test('the hero strikes in front of it, with a cooldown; hazards hurt or cost a life',()=>{
 pf.resetPlatformerAction();
 const right=enemy(60,{speed:0}),left=enemy(-90,{speed:0}),far=enemy(260,{speed:0}),h=hero({x:0,y:160,platformerAttack:pf.defaultPlatformerAttack()}),scene=[ground(-400,900),h,right,left,far];
 run(scene,{keys:['d'],pressed:['f']});assert.equal(right._sequenceDestroyed,true,'in front, within range');assert.ok(!left._sequenceDestroyed,'not behind');assert.ok(!far._sequenceDestroyed,'not out of range');
 run(scene,{keys:['q'],pressed:['f']});assert.ok(!left._sequenceDestroyed,'cooldown');for(let i=0;i<8;i++)run(scene,{keys:['q']});run(scene,{keys:['q'],pressed:['f']});assert.equal(left._sequenceDestroyed,true,'turned round, strikes behind');
 // Another key; a hero without the component does not strike.
 pf.resetPlatformerAction();const e2=enemy(60,{speed:0}),h2=hero({platformerAttack:{...pf.defaultPlatformerAttack(),key:'K'}});run([ground(-400,900),h2,e2],{keys:['d'],pressed:['f']});assert.ok(!e2._sequenceDestroyed);run([ground(-400,900),h2,e2],{keys:['d'],pressed:['k']});assert.equal(e2._sequenceDestroyed,true);
 pf.resetPlatformerAction();const e3=enemy(60,{speed:0}),h3=hero();run([ground(-400,900),h3,e3],{keys:['d'],pressed:['f']});assert.ok(!e3._sequenceDestroyed);
 // Hazards.
 pf.resetPlatformerAction();const spikes=thing('Pics',{x:10,y:170,w:40,h:30,platformerHazard:{...pf.defaultPlatformerHazard(),damage:35}}),h4=hero();run([ground(-400,900),h4,spikes]);assert.equal(healthOf(h4),65);
 pf.resetPlatformerAction();const pit=thing('Vide',{x:0,y:160,w:60,h:60,platformerHazard:{...pf.defaultPlatformerHazard(),instantKill:true}}),h5=hero();run([h5,pit]);assert.equal(healthOf(h5),0,'without lives, the game is lost as usual');
});

test('lives: out of health = one life less, full health, back to the checkpoint; none left = lost',()=>{
 pf.resetPlatformerAction();
 const signals=[];let restored=0;const pit=thing('Vide',{x:0,y:160,w:60,h:60,platformerHazard:{...pf.defaultPlatformerHazard(),instantKill:true}}),h=hero({platformerLives:{...pf.defaultPlatformerLives(),lives:3,eventName:'vie_perdue'}}),scene=[h,pit],opts={signals,restore:()=>restored++};
 let g=run(scene,opts);assert.equal(g.platformer_lives,2);assert.equal(healthOf(h),100);assert.equal(restored,1);assert.deepEqual(signals,[['vie_perdue',h.id]]);assert.equal(h.platformerLives.lives,3,'the scene keeps its setting');
 // A checkpoint puts the hero object back as it was: the lives are not kept on it (found in the browser: they came back).
 assert.ok(!Object.keys(h).some(key=>/lives/i.test(key)&&key!=='platformerLives'),'lives are kept by the game session');assert.equal(pf.platformerSession().lives,2);
 g=run(scene,opts);assert.equal(g.platformer_lives,2,'safe while coming back');
 for(let i=0;i<60;i++){pit.x=9999;run(scene,opts)}pit.x=0;g=run(scene,opts);assert.equal(g.platformer_lives,1);assert.equal(restored,2);
 for(let i=0;i<60;i++){pit.x=9999;run(scene,opts)}pit.x=0;g=run(scene,opts);assert.equal(g.platformer_lives,0);assert.equal(healthOf(h),0,'last life: the hero stays down');assert.equal(restored,2);
 // The interface.
 pf.resetPlatformerAction();const fresh=[hero({platformerLives:pf.defaultPlatformerLives()}),enemy(300),enemy(400)],hud=pf.platformerHud(fresh);assert.deepEqual(hud,{lives:3,health:100,maxHealth:100,score:0,enemies:2,invulnerable:false});
 const strip=genreKitHudModel(fresh);assert.deepEqual(strip.map(i=>i.label),['Vies','Santé','Score','Ennemis']);assert.equal(strip[0].value,'♥♥♥');
});

test('starter kit and wiring',async()=>{
 const kit=actionPlatformerKit2d(1),again=actionPlatformerKit2d(1);assert.deepEqual(kit,again);
 const ids=kit.entities.map(o=>o.id);assert.equal(new Set(ids).size,ids.length);assert.equal(kit.nextId,Math.max(...ids)+1);
 const h=kit.entities.find(o=>o.id===kit.playerId);assert.ok(h.platformerLives&&h.platformerAttack&&h.stats.maxHealth===100&&h.controller2d.mode==='platformer');
 const foes=kit.entities.filter(o=>o.platformerEnemy);assert.equal(foes.length,kit.enemies);assert.ok(foes.length>=6&&foes.some(o=>o.platformerEnemy.flying)&&foes.some(o=>o.platformerEnemy.health===2));
 const solids=kit.entities.filter(solidCollider2d);
 for(const foe of foes){assert.equal(solidCollider2d(foe),false);assert.equal(foe.behavior,'none','left alone by the built-in 2D enemy logic');if(!foe.platformerEnemy.flying)assert.ok(solids.some(s=>s.x<=foe.x+foe.w/2&&s.x+s.w>=foe.x+foe.w/2&&Math.abs(s.y-(foe.y+foe.h))<=2),'stands on a platform: '+foe.name)}
 assert.ok(Math.min(...foes.map(o=>Math.abs(o.x-h.x)))>300,'no enemy on the hero at the start');
 const pits=kit.entities.filter(o=>o.platformerHazard?.instantKill);assert.ok(pits.length>10&&pits.every(o=>!o.sequence),'a fall costs a life');assert.ok(kit.entities.filter(o=>o.platformerHazard&&!o.platformerHazard.instantKill).length>=2);
 assert.ok(kit.entities.filter(o=>o.sequence?.instructions?.some(i=>i.type==='setCheckpoint')&&o!==h).length>=2,'checkpoints on the way');
 const seq=read('js/core/logic-sequences.js');assert.match(seq,/updatePlatformerAction\(dt,ctx,\{globals:rt\.globals,emitSignal:emitSequenceSignal,restoreCheckpoint:queueCheckpointRestore\}\)/);assert.match(seq,/resetRtsEconomy\(\);resetFpsExtension\(\);[^\n]*resetPlatformerAction\(\);/);
 for(const file of ['js/editor.js','js/runtime/bootstrap.js'])assert.match(read(file),/initGenreKitHud\(\)/);
 for(const file of ['js/core/platformer-action.js','js/runtime/ui/genre-kit-hud.js'])assert.ok(read('js/core/player-modules.js').includes('"'+file+'"'),'shipped with exported games: '+file);
 const element=()=>({style:{},dataset:{},classList:{add(){},remove(){},toggle(){}},append(){},appendChild(){},setAttribute(){},replaceChildren(){},addEventListener(){},querySelector:()=>null,querySelectorAll:()=>[]}),previous=globalThis.document;
 globalThis.document={querySelector:element,querySelectorAll:()=>[],createElement:element,dispatchEvent(){},getElementById:()=>null,addEventListener(){}};
 try{
  const {state}=await import('../js/core/state.js'),{workspace}=await import('../js/core/workspaces.js'),{createSceneItem,platformerCreateKinds}=await import('../js/core/editor-create-catalog.js');
  const saved={entities:state.entities,selected:state.selected,nextId:state.nextId,playing:state.playing,mode:workspace.mode};
  try{
   workspace.mode='3d';state.playing=false;state.entities=[];state.nextId=1;for(const kind of platformerCreateKinds)assert.equal(createSceneItem(kind),false,'refused in 3D: '+kind);assert.equal(state.entities.length,0);
   workspace.mode='2d';assert.ok(createSceneItem('platformer-kit').length>120);assert.ok(state.entities.find(o=>o.id===state.selected[0]).platformerLives);
   state.entities=[];state.nextId=1;assert.ok(createSceneItem('platformer-enemy'));assert.ok(createSceneItem('platformer-flyer'));assert.ok(createSceneItem('platformer-hazard'));
   assert.deepEqual(state.entities.map(o=>[!!o.platformerEnemy,o.platformerEnemy?.flying===true,!!o.platformerHazard,solidCollider2d(o)]),[[true,false,false,false],[true,true,false,false],[false,false,true,false]]);
  }finally{Object.assign(state,{entities:saved.entities,selected:saved.selected,nextId:saved.nextId,playing:saved.playing});workspace.mode=saved.mode}
 }finally{globalThis.document=previous}
});
