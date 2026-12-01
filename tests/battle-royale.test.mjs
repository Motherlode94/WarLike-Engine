// Battle royale extension: the timeline of the zone, damage outside it, computer fighters
// walking back in, who is left, the last one standing, the kit and the wiring.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as br from '../js/core/battle-royale.js';
import {componentChoices} from '../js/core/component-definitions.js';
import {genreKitHudModel} from '../js/runtime/ui/genre-kit-hud.js';
import {healthOf,isHostileTo} from '../js/core/ai-perception.js';

const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const near=(a,b,e=1e-6)=>Math.abs(a-b)<=e;
let nextId=1;
const zone=(values={},at=[0,0])=>({id:nextId++,name:'Zone',type:'object',x:at[0]-32,y:at[1]-32,w:64,h:64,depth3d:64,visible:false,battleRoyaleZone:{...br.defaultBattleRoyaleZone(),...values}});
// A fighter standing `metres` east of the origin.
const fighter=(metres,extra={})=>({id:nextId++,name:'Combattant',type:'character',x:metres*64-22,y:-22,w:44,h:116,depth3d:44,team:nextId,stats:{health:100,maxHealth:100},ai:{enabled:true,speed:150},battleRoyaleCombatant:br.defaultBattleRoyaleCombatant(),...extra});
const player=(metres=0)=>({id:nextId++,name:'Joueur',type:'character',x:metres*64-18,y:-18,w:36,h:104,depth3d:36,team:1,playable3d:true,stats:{health:100,maxHealth:100}});
const run=(entities,{dt=.1,who=null,signals=[],phases=[]}={})=>{const globals={};br.updateBattleRoyale(dt,{playing:true,mode:'3d',entities,player:who},{globals,emitSignal:(name,id)=>signals.push([name,id]),setPhase:(phase,text)=>phases.push([phase,text])});return globals};

test('components and a scene without them',()=>{
 for(const id of ['battleRoyaleZone','battleRoyaleCombatant']){const d=componentChoices('3d').find(c=>c.id===id);assert.ok(d,id);assert.ok(!componentChoices('2d').some(c=>c.id===id),'3D only');assert.deepEqual(Object.keys(d.create()).filter(key=>!d.fieldLabels[key]),[],id+': every field is named')}
 const globals={};assert.equal(br.updateBattleRoyale(.1,{playing:true,mode:'3d',entities:[player(),fighter(5)]},{globals}),false);assert.deepEqual(globals,{});
 assert.equal(br.updateBattleRoyale(.1,{playing:false,mode:'3d',entities:[zone()]},{}),false);assert.equal(br.updateBattleRoyale(.1,{playing:true,mode:'2d',entities:[zone()]},{}),false);
 assert.equal(br.battleRoyaleHud([player()]),null);assert.deepEqual(genreKitHudModel([player(),fighter(3)]),[]);
});

test('the zone waits, shrinks, waits again, and ends at its final radius',()=>{
 const c={startRadius:40,endRadius:10,waitTime:10,shrinkTime:5,phases:3};
 assert.deepEqual(br.zoneAt(c,0),{phase:0,phases:3,radius:40,shrinking:false,countdown:10,done:false});
 assert.equal(br.zoneAt(c,9.9).radius,40);
 const half=br.zoneAt(c,12.5);assert.ok(half.shrinking&&near(half.radius,35)&&near(half.countdown,2.5),'half way through the first shrink');
 assert.deepEqual(br.zoneAt(c,15),{phase:1,phases:3,radius:30,shrinking:false,countdown:10,done:false});
 assert.ok(near(br.zoneAt(c,29.999).radius,20,.01));assert.ok(near(br.zoneAt(c,42.5).radius,15));
 assert.deepEqual(br.zoneAt(c,45),{phase:3,phases:3,radius:10,shrinking:false,countdown:0,done:true});assert.equal(br.zoneAt(c,9999).radius,10);
 let previous=Infinity;for(let t=0;t<=50;t+=.5){const r=br.zoneAt(c,t).radius;assert.ok(r<=previous+1e-9,'never grows');previous=r}
 // Missing or odd settings fall back to the defaults.
 assert.deepEqual(br.zoneAt({},0),br.zoneAt(br.defaultBattleRoyaleZone(),0));assert.equal(br.zoneAt({startRadius:10,endRadius:50},0).radius,10,'the final radius never exceeds the first');
 assert.equal(br.zoneAt({phases:0,waitTime:0,shrinkTime:1,startRadius:10,endRadius:0},.5).radius,5,'at least one phase');
});

test('outside the zone health goes down, more at each phase; computer fighters walk back in; posts mark the edge',()=>{
 br.resetBattleRoyale();
 const z=zone({startRadius:10,endRadius:10,waitTime:1000,damagePerSecond:10,damageGrowth:0}),me=player(20),inside=fighter(5),outside=fighter(14),scene=[z,me,inside,outside];
 let g;for(let i=0;i<10;i++)g=run(scene,{who:me});
 assert.equal(healthOf(me),90,'10 per second outside');assert.equal(healthOf(inside),100);assert.ok(healthOf(outside)<100);assert.equal(g.royale_outside,1);assert.equal(g.royale_alive,3);assert.equal(g.royale_total,3);assert.equal(g.royale_radius,10);
 assert.ok(br.zoneDistance(z,outside)<14&&br.zoneDistance(z,me)===20,'the computer walks back, the player decides alone');
 for(let i=0;i<60;i++)run(scene,{who:me});assert.ok(br.zoneDistance(z,outside)<=8.6,'back inside, a little away from the edge: '+br.zoneDistance(z,outside));const kept=healthOf(outside);for(let i=0;i<20;i++)run(scene,{who:me});assert.equal(healthOf(outside),kept,'safe once inside');
 assert.ok(near(br.zoneDistance(z,inside),5),'a fighter inside is left alone');
 // Damage grows with the phase.
 br.resetBattleRoyale();const z2=zone({startRadius:10,endRadius:2,waitTime:0,shrinkTime:1,phases:2,damagePerSecond:4,damageGrowth:6}),far=player(50);for(let i=0;i<10;i++)run([z2,far,fighter(0)],{who:far});
 assert.equal(healthOf(far),100-4,'first phase: 4 per second');const pair=[z2,far,fighter(0)];for(let i=0;i<9;i++)run(pair,{who:far});assert.equal(healthOf(far),100-4-5,'second phase: 10 per second (one strike of half a second)');
 for(let i=0;i<2;i++)run(pair,{who:far});assert.equal(healthOf(far),100-4-5-8,'final zone: 16 per second');
 // Posts on the edge, evenly.
 br.resetBattleRoyale();const posts=[0,1,2,3].map(i=>({id:nextId++,name:'Balise',type:'object',x:999,y:999,w:20,h:400,depth3d:20,tags:['royale-post']})),z3=zone({startRadius:8,waitTime:100},[640,-320]);run([z3,...posts]);
 assert.deepEqual(posts.map(p=>[Math.round(p.x+10),Math.round(p.y+10)]),[[640+512,-320],[640,-320+512],[640-512,-320],[640,-320-512]]);
});

test('the last one standing: victory for the player, a rank when it falls, signals',()=>{
 br.resetBattleRoyale();
 const signals=[],phases=[],z=zone({waitTime:1000,eventName:'zone_bouge',endEvent:'fin_du_match'}),me=player(),a=fighter(5),b=fighter(8),scene=[z,me,a,b];
 let g=run(scene,{who:me,signals,phases});assert.equal(g.royale_alive,3);assert.equal(g.royale_rank,0);assert.deepEqual(phases,[]);
 a.stats.health=0;g=run(scene,{who:me,signals,phases});assert.equal(g.royale_alive,2);assert.deepEqual(phases,[]);
 b._sequenceDestroyed=true;g=run(scene,{who:me,signals,phases});assert.equal(g.royale_alive,1);assert.equal(g.royale_rank,1);assert.deepEqual(phases,[['won','Dernier debout ! Victoire royale.']]);assert.deepEqual(signals,[['fin_du_match',z.id]]);
 run(scene,{who:me,signals,phases});assert.equal(phases.length,1,'declared once');
 // The player falls third out of four.
 br.resetBattleRoyale();const p2=player(),s2=[zone({waitTime:1000}),p2,fighter(3),fighter(6),fighter(9)],ph2=[];s2[4].stats.health=0;run(s2,{who:p2,phases:ph2});p2.stats.health=0;g=run(s2,{who:p2,phases:ph2});
 assert.equal(g.royale_rank,3);assert.deepEqual(ph2,[],'the defeat is the usual one of the engine');
 // Alone in the scene: no victory by default; `victory` off: no victory either.
 br.resetBattleRoyale();const ph3=[];run([zone(),me],{who:me,phases:ph3});assert.deepEqual(ph3,[]);
 br.resetBattleRoyale();const ph4=[],p4=player(),f4=fighter(4,{stats:{health:0,maxHealth:100}});g=run([zone({victory:false}),p4,f4],{who:p4,phases:ph4});assert.equal(g.royale_rank,1);assert.deepEqual(ph4,[]);
 // The shrink signal, once per phase.
 br.resetBattleRoyale();const sig=[],z5=zone({waitTime:.2,shrinkTime:.3,phases:2,eventName:'zone_bouge'}),p5=player();for(let i=0;i<20;i++)run([z5,p5,fighter(1)],{who:p5,signals:sig,dt:.05});assert.deepEqual(sig,[['zone_bouge',z5.id],['zone_bouge',z5.id]]);
 // Fighters of different teams are enemies of each other; same team: allies.
 const x=fighter(1),y=fighter(2);assert.ok(isHostileTo(x,y,me)&&isHostileTo(y,x,me));y.team=x.team;assert.ok(!isHostileTo(x,y,me));
 // The interface.
 br.resetBattleRoyale();const hud=genreKitHudModel([zone({waitTime:12}),me,fighter(3),fighter(60)],{player:me});assert.deepEqual(hud.map(i=>i.label),['En vie','Zone','Rétrécit dans']);assert.equal(hud[0].value,'3 / 3');assert.equal(hud[1].value,'45 m · phase 1 / 3');assert.equal(hud[2].value,'12 s');
});

test('starter kit and wiring',async()=>{
 const element=()=>({style:{},dataset:{},classList:{add(){},remove(){},toggle(){}},append(){},appendChild(){},setAttribute(){},replaceChildren(){},addEventListener(){},querySelector:()=>null,querySelectorAll:()=>[]}),previous=globalThis.document;
 globalThis.document={querySelector:element,querySelectorAll:()=>[],createElement:element,dispatchEvent(){},getElementById:()=>null,addEventListener(){}};
 try{
  const {state}=await import('../js/core/state.js'),{workspace}=await import('../js/core/workspaces.js'),{createSceneItem,royaleCreateKinds}=await import('../js/core/editor-create-catalog.js');
  const saved={entities:state.entities,selected:state.selected,nextId:state.nextId,playing:state.playing,mode:workspace.mode};
  try{
   workspace.mode='2d';state.playing=false;state.entities=[];state.nextId=1;for(const kind of royaleCreateKinds)assert.equal(createSceneItem(kind),false,'refused in 2D: '+kind);
   workspace.mode='3d';const made=createSceneItem('royale-kit');assert.ok(made.length>50);
   const z=br.zoneOwner(state.entities),me=state.entities.find(o=>o.playable3d),bots=state.entities.filter(o=>o.battleRoyaleCombatant),posts=state.entities.filter(o=>o.tags?.includes('royale-post'));
   assert.ok(z&&me&&me.fpsWeapon,'a zone and an armed player');assert.equal(bots.length,7);assert.equal(new Set([me.team,...bots.map(o=>o.team)]).size,8,'everyone alone against all');
   for(const bot of bots){assert.ok(bot.ai&&healthOf(bot)>0);assert.ok(br.zoneDistance(z,bot)<z.battleRoyaleZone.startRadius-5,'starts inside the zone');for(const other of bots)if(other!==bot)assert.ok(isHostileTo(bot,other,me))}
   assert.ok(br.zoneDistance(z,me)<z.battleRoyaleZone.startRadius-5);assert.ok(Math.min(...bots.map(o=>Math.hypot(o.x-me.x,o.y-me.y)))>900,'no fighter on the player at the start');
   assert.equal(posts.length,28);for(const post of posts){assert.ok(near(br.zoneDistance(z,post),z.battleRoyaleZone.startRadius,.2));assert.ok(!post.solid3d&&!post.collision3d)}
   assert.ok(state.entities.filter(o=>o.fpsPickup).length>=6,'loot');assert.ok(state.entities.some(o=>o.sky)&&state.entities.some(o=>o.volume?.fog));
   const ground=state.entities.find(o=>/^Terrain du match/.test(o.name));assert.ok(ground.w/64>=z.battleRoyaleZone.startRadius*2,'the field holds the whole zone');
   br.resetBattleRoyale();const g={};br.updateBattleRoyale(.1,{playing:true,mode:'3d',entities:state.entities,player:me},{globals:g});assert.equal(g.royale_alive,8);assert.equal(g.royale_total,8);
   // Single objects; a new fighter takes a team nobody has.
   state.entities=[me];state.nextId=500;assert.ok(createSceneItem('royale-zone'));assert.ok(createSceneItem('royale-bot'));assert.ok(createSceneItem('royale-bot'));assert.ok(createSceneItem('royale-post'));
   const [, zoneObject,first,second,post]=state.entities;assert.ok(zoneObject.battleRoyaleZone&&first.battleRoyaleCombatant&&post.tags.includes('royale-post'));assert.equal(new Set([me.team,first.team,second.team]).size,3);
  }finally{Object.assign(state,{entities:saved.entities,selected:saved.selected,nextId:saved.nextId,playing:saved.playing});workspace.mode=saved.mode}
 }finally{globalThis.document=previous}
 const seq=read('js/core/logic-sequences.js');assert.match(seq,/updateBattleRoyale\(dt,ctx,\{globals:rt\.globals,emitSignal:emitSequenceSignal,setPhase:setGamePhase\}\)/);assert.match(seq,/resetRtsEconomy\(\);resetFpsExtension\(\);[^\n]*resetBattleRoyale\(\);/);
 assert.ok(read('js/core/player-modules.js').includes('"js/core/battle-royale.js"'),'shipped with exported games');
});
