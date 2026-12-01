// FPS extension: weapon component, arsenal, pickups, waves, HUD, Blueprint, scripts, editor.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as fps from '../js/core/fps-extension.js';
import {WEAPON_PRESETS,resolveWeapon,createWeaponState,fireWeapon,startReload,tickWeapon} from '../js/core/fps-weapons.js';
import {healthOf} from '../js/core/ai-perception.js';
import {componentChoices} from '../js/core/component-definitions.js';
import {fpsHudModel,fpsWaveText} from '../js/runtime/ui/fps-hud.js';
import {viewport3dSource} from './viewport-3d-source.mjs';

const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
let nextId=1;
const thing=(name,x,y,extra={})=>({id:nextId++,name,type:'object',x,y,w:32,h:32,depth3d:32,elevation3d:0,...extra});
const stats=(health=100,max=100)=>({maxHealth:max,health,maxStamina:100,stamina:100,staminaRegen:14});
const hero=(extra={})=>thing('Hero',0,0,{type:'character',w:36,h:112,depth3d:36,playable3d:true,controller3d:{},cameraRig:{mode:'firstPerson'},stats:stats(),fpsWeapon:fps.defaultFpsWeapon(),fpsLoadout:fps.defaultFpsLoadout(),...extra});
// What Stop does in the engine: the authored object, without what the game added while playing.
const authored=o=>{delete o._fpsLoadout;delete o._fpsWeapon;return o};
const game=(entities,player)=>({mode:'3d',playing:true,entities,player,allocateId:()=>Math.max(0,...entities.map(o=>o.id))+1});

test('weapon component: registered, 3D only, and older weapons behave exactly as before',()=>{
 const ids3d=componentChoices('3d').map(d=>d.id),ids2d=componentChoices('2d').map(d=>d.id);
 for(const id of fps.fpsComponentIds){assert.ok(ids3d.includes(id),id+' offered in 3D');assert.ok(!ids2d.includes(id),id+' not offered in 2D')}
 // Every field of every component has a French label; selects list real presets.
 for(const [id,create] of [['fpsWeapon',fps.defaultFpsWeapon],['fpsLoadout',fps.defaultFpsLoadout],['fpsPickup',fps.defaultFpsPickup],['fpsWaveSpawner',fps.defaultFpsWaveSpawner]])
  for(const key of Object.keys(create()))assert.ok(fps.fpsComponentLabels[id][key],id+'.'+key+' has a label');
 assert.deepEqual(fps.fpsComponentOptions.fpsWeapon.preset.map(o=>o[0]),Object.keys(WEAPON_PRESETS));
 // The registered defaults (-1) resolve to the untouched preset.
 for(const preset of fps.fpsPresetIds)assert.deepEqual(resolveWeapon({...fps.defaultFpsWeapon(),preset}),{...WEAPON_PRESETS[preset],preset});
 // Overrides written before the extension keep their meaning, 0 included.
 assert.equal(resolveWeapon({preset:'smg',reserve:0}).reserve,0);assert.equal(resolveWeapon({preset:'smg',damage:55,rpm:'600'}).damage,55);assert.equal(resolveWeapon({preset:'smg',rpm:'600'}).rpm,600);
 // Empty, null, boolean or negative: the preset (they used to give a weapon that could not fire).
 for(const empty of [null,'',-1,true,undefined,'abc'])assert.equal(resolveWeapon({preset:'pistol',magazine:empty}).magazine,12,String(empty));
 // A weapon authored as raw data before the extension: same state, same seed, silent.
 const legacy={id:5,fpsWeapon:{preset:'smg'}};
 assert.deepEqual(fps.fpsActiveWeapon(legacy),createWeaponState(resolveWeapon({preset:'smg'}),5));
 assert.equal(fps.fpsLoadoutOf(legacy).slots.length,1);assert.equal(fps.fpsSounds(legacy),false,'no sound unless ticked');
 assert.deepEqual(legacy.fpsWeapon,{preset:'smg'},'the authored component is untouched');assert.deepEqual(Object.keys(legacy),['id','fpsWeapon','_fpsLoadout'],'only the runtime arsenal is added, as `_fpsWeapon` always was');
 assert.equal(fps.fpsSounds({fpsWeapon:{preset:'smg',sounds:true}}),true);assert.equal(fps.fpsSounds({fpsLoadout:{}}),true);assert.equal(fps.fpsSounds({fpsLoadout:{sounds:false}}),false);
 // Disabled components carry nothing.
 assert.equal(fps.fpsArmed({fpsWeapon:{enabled:false,preset:'smg'}}),false);assert.equal(fps.fpsLoadoutOf({id:1,fpsWeapon:{enabled:false}}),null);assert.equal(fps.fpsArmed(null),false);
 fps.resetFpsExtension();
});

test('arsenal: slots, switching, new weapons, ammunition',()=>{
 fps.resetFpsExtension();
 assert.deepEqual(fps.parseFpsWeapons(' pistol ; Fusil à pompe, SMG ; laser ; pistol '),['pistol','shotgun','smg']);
 const player=hero(),loadout=fps.fpsBeginFrame(player,10);
 assert.deepEqual(loadout.slots.map(s=>s.preset),['assaultRifle','pistol','shotgun'],'the weapon in hand first, then the arsenal');
 assert.equal(loadout.active,0);assert.equal(fps.fpsActiveWeapon(player).def.preset,'assaultRifle');
 // Each weapon keeps its own magazine and reserve.
 const rifle=loadout.slots[0].state;fireWeapon(rifle,{time:10,trigger:true});assert.equal(rifle.ammo,29);
 assert.equal(startReload(rifle,10.1),true);
 assert.equal(fps.fpsSwitchWeapon(player,1,10.2),true);
 assert.equal(rifle.reloading,false,'the reload is abandoned');assert.equal(rifle.ammo,29);
 assert.equal(fps.fpsActiveWeapon(player).def.preset,'pistol');assert.equal(fps.fpsActiveWeapon(player).ammo,12);
 assert.equal(fps.fpsSwitching(player,10.3),true);assert.equal(fps.fpsSwitching(player,10.6),false,'0.35 s to change weapon');
 assert.equal(fps.fpsReload(player,10.3),false,'no reload while changing weapon');
 assert.equal(fps.fpsSwitchWeapon(player,1,11),false,'already in hand');assert.equal(fps.fpsSwitchWeapon(player,7,11),false);assert.equal(fps.fpsSwitchWeapon(player,-1,11),false);
 assert.equal(fps.fpsCycleWeapon(player,1,11),true);assert.equal(loadout.active,2);assert.equal(fps.fpsCycleWeapon(player,1,12),true);assert.equal(loadout.active,0,'wraps around');
 assert.equal(fps.fpsCycleWeapon(player,-1,13),true);assert.equal(loadout.active,2);
 // Ammunition goes to the weapon in hand.
 assert.equal(fps.fpsAddAmmo(player,12),12);assert.equal(loadout.slots[2].state.reserve,42);assert.equal(fps.fpsAddAmmo(player,-100),-42,'never below zero');assert.equal(fps.fpsAddAmmo(player,1e9),9999);
 // A new weapon comes in hand; one already carried gives two magazines; a full arsenal swaps the weapon in hand.
 assert.equal(fps.fpsGiveWeapon(player,'smg',20),'added');assert.equal(loadout.slots.length,4);assert.equal(loadout.active,3);assert.equal(fps.fpsHasWeapon(player,'smg'),true);
 assert.equal(fps.fpsGiveWeapon(player,'pistol',21),'ammo');assert.equal(loadout.slots[1].state.reserve,48+24);assert.equal(loadout.active,3,'stays on the weapon in hand');
 assert.equal(fps.fpsGiveWeapon(player,'sniper',22),'replaced');assert.deepEqual(loadout.slots.map(s=>s.preset),['assaultRifle','pistol','shotgun','sniper']);assert.equal(fps.fpsHasWeapon(player,'smg'),false);
 assert.equal(fps.fpsGiveWeapon(player,'laser',23),null);assert.equal(fps.fpsGiveWeapon({id:9},'smg',1),null,'an unarmed object receives nothing');
 // Historic behaviour: a script changing fpsWeapon.preset puts that weapon in hand, full.
 player.fpsWeapon.preset='shotgun';
 const after=fps.fpsLoadoutOf(player);assert.deepEqual(after.slots.map(s=>s.preset),['shotgun','pistol','sniper']);assert.equal(after.active,0);assert.equal(fps.fpsActiveWeapon(player).ammo,6);
 // Without an arsenal the player carries one weapon: a new one replaces it.
 const solo=thing('Solo',0,0,{fpsWeapon:{preset:'pistol'}});assert.equal(fps.fpsGiveWeapon(solo,'smg',1),'replaced');assert.deepEqual(fps.fpsLoadoutOf(solo).slots.map(s=>s.preset),['smg']);
 assert.equal(fps.fpsCycleWeapon(solo,1,2),false);assert.equal(solo.fpsWeapon.preset,'pistol','authored data untouched');
 // Arsenal alone (no « FPS · Arme »), capacity and starting slot.
 const kit=thing('Kit',0,0,{fpsLoadout:{...fps.defaultFpsLoadout(),weapons:'smg;sniper;pistol;shotgun',maxWeapons:2,startSlot:2}});
 assert.deepEqual(fps.fpsLoadoutOf(kit).slots.map(s=>s.preset),['smg','sniper']);assert.equal(fps.fpsLoadoutOf(kit).active,1);
 assert.equal(fps.fpsLoadoutOf(thing('Empty',0,0,{fpsLoadout:{...fps.defaultFpsLoadout(),weapons:'nothing'}})),null);
 // Number row of a QWERTY keyboard and the same keys on an AZERTY keyboard.
 assert.equal(fps.fpsSlotFromKeys(new Set(['2'])),1);assert.equal(fps.fpsSlotFromKeys(new Set(['é'])),1);assert.equal(fps.fpsSlotFromKeys(new Set(['&'])),0);assert.equal(fps.fpsSlotFromKeys(new Set(['"'])),2);
 assert.equal(fps.fpsSlotFromKeys(new Set(['w','f'])),-1);assert.equal(fps.fpsSlotFromKeys(null),-1);
 const view=fps.fpsLoadoutView(player,30);assert.deepEqual(view.slots.map(s=>[s.index,s.label,s.active]),[[0,'Fusil à pompe',true],[1,'Pistolet',false],[2,'Fusil de précision',false]]);
 fps.resetFpsExtension();
});

test('pickups: ammunition, health, weapon, respawn kept in the Blueprint variables',()=>{
 fps.resetFpsExtension();
 const player=hero(),ammo=thing('Ammo',40,0,{w:30,h:30,depth3d:30,elevation3d:.45,fpsPickup:{...fps.defaultFpsPickup(),respawn:20,eventName:'got-ammo'}});
 const far=thing('Far',900,0,{fpsPickup:fps.defaultFpsPickup()}),high=thing('High',40,0,{elevation3d:5,fpsPickup:fps.defaultFpsPickup()}),off=thing('Off',40,0,{fpsPickup:{...fps.defaultFpsPickup(),enabled:false}});
 const entities=[player,ammo,far,high,off],globals={},signals=[],sounds=[],ctx=game(entities,player);
 const frame=(dt=.1,now=1)=>fps.updateFpsExtension(dt,ctx,{globals,emitSignal:(name,id)=>signals.push([name,id]),sound:name=>sounds.push(name),now});
 fps.fpsBeginFrame(player,1);assert.equal(frame(),true);
 assert.equal(fps.fpsActiveWeapon(player).reserve,120+60,'0 = two magazines of the weapon in hand');
 assert.equal(ammo.visible,false,'hidden while it is away');assert.ok(!ammo._sequenceDestroyed,'not destroyed: the engine would remove it from the scene for good');assert.equal(globals['fps_pickup_'+ammo.id],20);assert.deepEqual(signals,[['got-ammo',ammo.id]]);assert.deepEqual(sounds,['pickup']);
 assert.equal(fps.fpsNoticeOf(player,1.5),'+60 munitions');assert.equal(fps.fpsNoticeOf(player,9),null,'the message fades');
 assert.ok(!far._sequenceDestroyed&&!high._sequenceDestroyed&&!off._sequenceDestroyed&&far.visible!==false&&high.visible!==false,'out of reach, too high or disabled: left alone');
 assert.ok(far.rotation>0,'a pickup turns on itself');assert.equal(off.rotation,undefined);
 // Variables for UI texts and scripts.
 assert.deepEqual([globals.fps_ammo,globals.fps_reserve,globals.fps_magazine,globals.fps_weapon,globals.fps_slot,globals.fps_slots,globals.fps_weapons],[30,180,30,'assaultRifle',1,3,'assaultRifle;pistol;shotgun']);
 // The countdown runs in the variables: a save taken now reloads with the pickup still away.
 for(let i=0;i<100;i++)frame();
 assert.ok(Math.abs(globals['fps_pickup_'+ammo.id]-10)<.01);assert.equal(fps.fpsActiveWeapon(player).reserve,180,'not taken twice');
 delete ammo._fpsPickupAway;delete ammo.visible;frame();assert.equal(ammo.visible,false,'reloaded save: still away while the countdown runs');
 for(let i=0;i<100;i++)frame();
 assert.equal(fps.fpsActiveWeapon(player).reserve,240,'back after 20 s, and taken again by the player standing on it');
 // Away from the player it comes back exactly as authored (no `visible` key was there).
 const savedX=player.x;player.x=5000;for(let i=0;i<220;i++)frame();assert.ok(!('visible' in ammo)&&!ammo._fpsPickupAway&&globals['fps_pickup_'+ammo.id]===undefined,'back in the scene as it was');player.x=savedX;frame();assert.equal(ammo.visible,false);assert.ok(globals['fps_pickup_'+ammo.id]>19,'a new countdown started');
 // Health: taken only when it helps.
 const med=thing('Med',30,10,{fpsPickup:{...fps.defaultFpsPickup(),kind:'health',amount:50,sound:'heal'}});entities.push(med);
 frame();assert.ok(!med._sequenceDestroyed,'full health: the pickup stays');
 player.stats.health=40;player.hp=40;frame();assert.equal(healthOf(player),90);assert.equal(player.hp,90);assert.equal(med._sequenceDestroyed,true);assert.equal(globals['fps_pickup_'+med.id],undefined,'no respawn asked');
 assert.equal(fps.fpsTakePickup({stats:stats(10),id:50},{kind:'health',amount:0},0),'+90 santé','0 = full health');
 assert.equal(fps.fpsTakePickup({stats:stats(0),id:51},{kind:'health'},0),null,'a fallen player takes nothing');
 // Weapon.
 const gun=thing('Gun',20,20,{fpsPickup:{...fps.defaultFpsPickup(),kind:'weapon',weapon:'sniper'}});entities.push(gun);
 frame(.1,50);assert.equal(fps.fpsHasWeapon(player,'sniper'),true);assert.equal(globals.fps_weapon,'sniper');assert.equal(fps.fpsNoticeOf(player,50.5),'Fusil de précision');
 // An unarmed player still heals, but ammunition and weapons stay on the ground.
 const civilian=thing('Civilian',0,0,{stats:stats(50)}),box=thing('Box',10,0,{fpsPickup:fps.defaultFpsPickup()}),globals2={};
 fps.updateFpsExtension(.1,game([civilian,box],civilian),{globals:globals2});assert.ok(!box._sequenceDestroyed);assert.equal(globals2.fps_ammo,undefined);
 fps.resetFpsExtension();
});

test('waves: copies of the model, one wave after the other, victory at the end',()=>{
 fps.resetFpsExtension();
 assert.deepEqual(fps.parseFpsWaves('3 ; 5, 8 ; x ; 0 ; 999'),[3,5,8,40]);assert.equal(fps.parseFpsWaves('1;'.repeat(50)).length,20);
 const player=hero(),model=thing('Modèle · Assaillant',2000,2000,{type:'character',enabled:false,w:44,h:104,depth3d:44,team:2,tags:['enemy'],stats:stats(60,60),ai:{enabled:true,state:'idle',speed:150,homeX:5,homeY:6},_runtime:1,parentId:3,aiTargetId:9});
 const modelBefore=JSON.stringify(model);
 const spawner=thing('Waves',0,0,{elevation3d:1,visible:false,fpsWaveSpawner:{...fps.defaultFpsWaveSpawner(),enemyId:model.id,waves:'2 ; 3',spawnRadius:5,startDelay:1,delayBetween:2,healthPerWave:50,corpseTime:1,eventName:'wave'}});
 const entities=[player,model,spawner],globals={},signals=[],phases=[],ctx=game(entities,player);
 const frame=()=>fps.updateFpsExtension(.1,ctx,{globals,emitSignal:(name,id)=>signals.push([name,id]),setPhase:(phase,text)=>phases.push([phase,text])});
 const wave=()=>entities.filter(o=>o.fpsWaveOwner===spawner.id&&healthOf(o)>0&&!o._sequenceDestroyed);
 frame();assert.equal(wave().length,0);assert.equal(globals.fps_wave,0);assert.equal(globals.fps_waves,2);assert.equal(globals.fps_wave_countdown,1);
 for(let i=0;i<12;i++)frame();
 assert.equal(wave().length,2,'first wave after the start delay');assert.deepEqual([globals.fps_wave,globals.fps_enemies,globals.fps_kills],[1,2,0]);assert.deepEqual(signals,[['wave',spawner.id]]);
 for(const enemy of wave()){
  assert.equal(enemy.enabled,true);assert.equal(enemy._runtime,undefined);assert.equal(enemy.parentId,undefined);assert.equal(enemy.aiTargetId,undefined);assert.equal(enemy.playable3d,false);
  assert.match(enemy.name,/^Assaillant \d+$/);assert.equal(enemy.elevation3d,1,'on the level of the spawner');assert.deepEqual([enemy.ai.homeX,enemy.ai.homeY,enemy.ai.enabled],[null,null,true]);
  assert.equal(healthOf(enemy),60);assert.ok(Math.abs(Math.hypot(enemy.x+22-16,enemy.y+22-16)-320)<.001,'on the ring, 5 m from the spawner');
 }
 assert.equal(new Set(entities.map(o=>o.id)).size,entities.length,'unique ids');assert.equal(JSON.stringify(model),modelBefore,'the model is never modified');
 // Nothing new while the wave is alive.
 for(let i=0;i<60;i++)frame();assert.equal(wave().length,2);assert.equal(globals.fps_wave,1);
 const first=wave();for(const enemy of first){enemy.stats.health=0}
 frame();assert.deepEqual([globals.fps_enemies,globals.fps_kills],[0,2]);assert.equal(globals.fps_wave_countdown,2);
 for(let i=0;i<12;i++)frame();assert.ok(first.every(enemy=>enemy._sequenceDestroyed),'fallen enemies are removed after the delay');
 for(let i=0;i<12;i++)frame();
 assert.equal(wave().length,3,'second wave');assert.equal(globals.fps_wave,2);assert.ok(wave().every(enemy=>healthOf(enemy)===90&&enemy.stats.maxHealth===90),'+50 % health on wave 2');
 assert.deepEqual(phases,[]);
 for(const enemy of wave())enemy.stats.health=0;
 frame();frame();frame();
 assert.deepEqual(phases,[['won','Toutes les vagues sont repoussées.']],'victory, once');assert.equal(globals.fps_waves_cleared,1);assert.equal(globals.fps_kills,5,'each enemy counted once');
 assert.equal(fpsWaveText(fps.fpsWaveView(globals)),'Vagues repoussées · 5 éliminés');
 // A save reloaded in the middle: the wave number is a variable, so the spawner does not start over.
 fps.resetFpsExtension();for(let i=0;i<40;i++)frame();assert.equal(globals.fps_wave,2);assert.equal(wave().length,0);assert.equal(globals.fps_kills,5);assert.equal(phases.length,1);
});

test('waves: manual start, missing model, 2D and scenes without the extension',()=>{
 fps.resetFpsExtension();
 const player=hero(),model=thing('Model',500,500,{enabled:false,stats:stats(40,40),ai:{enabled:true}});
 const manual=thing('Manual',0,0,{fpsWaveSpawner:{...fps.defaultFpsWaveSpawner(),enemyId:model.id,waves:'1',startDelay:0,autoStart:false,winOnClear:false}});
 const entities=[player,model,manual],globals={},phases=[],ctx=game(entities,player),frame=()=>fps.updateFpsExtension(.1,ctx,{globals,setPhase:(...a)=>phases.push(a)});
 for(let i=0;i<50;i++)frame();assert.equal(entities.length,3,'waits for its start');
 assert.equal(fps.fpsStartWaves(manual,globals),true);assert.equal(fps.fpsStartWaves(player,globals),false);
 frame();assert.equal(entities.length,4);entities[3].stats.health=0;frame();frame();
 assert.equal(globals.fps_waves_cleared,1);assert.deepEqual(phases,[],'« Victoire » unticked: the variable is set, the game goes on');
 // The player falls with the last enemy: no victory over a lost game.
 fps.resetFpsExtension();
 const last=thing('Last',0,0,{fpsWaveSpawner:{...fps.defaultFpsWaveSpawner(),enemyId:model.id,waves:'1',startDelay:0}}),fallen=hero(),g4={},end=[],ents=[fallen,model,last];
 const tick=()=>fps.updateFpsExtension(.1,game(ents,fallen),{globals:g4,setPhase:(...a)=>end.push(a)});
 tick();tick();assert.equal(ents.length,4);ents[3].stats.health=0;fallen.stats.health=0;tick();tick();
 assert.equal(g4.fps_waves_cleared,1);assert.deepEqual(end,[]);
 // A spawner without its model says so instead of winning the game.
 fps.resetFpsExtension();
 const lost=thing('NoModel',0,0,{fpsWaveSpawner:fps.defaultFpsWaveSpawner()}),g2={},won=[];
 for(let i=0;i<80;i++)fps.updateFpsExtension(.1,game([player,lost],player),{globals:g2,setPhase:(...a)=>won.push(a)});
 assert.equal(g2.fps_wave_missing,1);assert.deepEqual(won,[]);assert.match(fpsWaveText(fps.fpsWaveView(g2)),/ennemi modèle à renseigner/);
 // 2D games and scenes without any FPS component: nothing runs, nothing is written.
 const g3={};assert.equal(fps.updateFpsExtension(.1,{...game([player,lost],player),mode:'2d'},{globals:g3}),false);assert.deepEqual(g3,{});
 const plain=[thing('Crate',0,0),thing('Npc',50,0,{stats:stats()})],before=JSON.stringify(plain);
 assert.equal(fps.updateFpsExtension(.1,game(plain,plain[1]),{globals:g3}),false);assert.deepEqual(g3,{});assert.equal(JSON.stringify(plain),before);
 assert.equal(fps.updateFpsExtension(.1,{mode:'3d',playing:false,entities:[player,lost],player},{globals:g3}),false,'not while editing');
 fps.resetFpsExtension();
});

test('HUD: weapons carried, wave line, pickup message',()=>{
 fps.resetFpsExtension();
 const player=hero();fps.fpsBeginFrame(player,5);player._fpsWeapon=fps.fpsActiveWeapon(player);
 let model=fpsHudModel(player,{time:5,globals:{fps_waves:3,fps_wave:2,fps_enemies:4}});
 assert.deepEqual(model.slots.map(s=>(s.index+1)+' '+s.label+(s.active?' *':'')),['1 Fusil d’assaut *','2 Pistolet','3 Fusil à pompe']);
 assert.deepEqual(model.viewmodel,{preset:'assaultRifle',ads:0,reload:null,lower:0,flash:false,kick:0},'the arsenal shows the weapon on screen');assert.equal(model.grenades,null,'no grenade counter without the component');
 assert.equal(model.wave,'Vague 2 / 3 · 4 ennemis');assert.equal(model.notice,'');assert.equal(model.switching,false);assert.equal(model.ammo,30);
 fps.fpsSwitchWeapon(player,2,5);fps.fpsNotify(player,'+12 munitions',5);player._fpsWeapon=fps.fpsActiveWeapon(player);
 model=fpsHudModel(player,{time:5.1,globals:{}});
 assert.equal(model.name,'Fusil à pompe');assert.equal(model.switching,true);assert.equal(model.notice,'+12 munitions');assert.equal(model.wave,'');
 assert.equal(fpsWaveText(fps.fpsWaveView({fps_waves:3,fps_wave:0,fps_wave_countdown:3})),'Première vague dans 3 s');
 assert.equal(fpsWaveText(fps.fpsWaveView({fps_waves:3,fps_wave:1,fps_wave_countdown:5})),'Vague suivante dans 5 s');
 assert.equal(fpsWaveText(fps.fpsWaveView({fps_waves:3,fps_wave:1,fps_enemies:1})),'Vague 1 / 3 · 1 ennemi');
 assert.equal(fps.fpsWaveView({}),null);
 // A single weapon (every game made before the extension): no slot strip, same model as before.
 const solo={id:3,fpsWeapon:{preset:'pistol'}};solo._fpsWeapon=fps.fpsActiveWeapon(solo);
 const old=fpsHudModel(solo,{time:0});assert.deepEqual(old.slots,[]);assert.equal(old.viewmodel,null,'a weapon made before the extension is not drawn unless ticked');assert.equal(old.grenades,null);assert.deepEqual([old.ammo,old.magazine,old.reserve,old.name],[12,12,48,'Pistolet']);
 // The older call (a bare weapon state, no component) still works.
 assert.equal(fpsHudModel({_fpsWeapon:createWeaponState(resolveWeapon({preset:'smg'}))},{time:0}).ammo,32);
 // A hit marker or an elimination stamped by another session (loaded save) does not stay on screen.
 const stale={_fpsWeapon:createWeaponState(resolveWeapon({preset:'smg'})),_fpsHitmarker:{zone:'head',at:9000},_fpsKillfeed:[{name:'Old',zone:'body',at:9000},{name:'New',zone:'head',at:4}]};
 const shown=fpsHudModel(stale,{time:5});assert.equal(shown.hit,null);assert.deepEqual(shown.feed.map(k=>k.name),['New']);
 const css=read('css/style.css');for(const rule of ['.fps-slots','.fps-wave','.fps-notice'])assert.ok(css.includes(rule),rule);
 fps.resetFpsExtension();
});

test('Blueprint and nodes: FPS instructions and conditions run in a real sequence',async()=>{
 const {updateSequences,resetSequences,sequenceRuntime,sequenceConditions,sequenceInstructions}=await import('../js/core/logic-sequences.js'),catalog=await import('../js/core/blueprint-catalog.js');
 for(const id of ['fpsAmmoAtLeast','fpsHasWeapon']){assert.ok(sequenceConditions.includes(id),id);assert.match(catalog.conditionLabels[id],/^FPS · /);assert.ok(Array.isArray(catalog.conditionFields(id)))}
 for(const id of ['fpsGiveAmmo','fpsGiveWeapon','fpsSwitchWeapon','fpsReload','fpsStartWaves']){assert.ok(sequenceInstructions.includes(id),id);assert.match(catalog.labelFor(id),/^FPS · /);assert.equal(catalog.actionGroup(id),'FPS · Armes et vagues',id+' is listed in the node and Blueprint menus')}
 assert.deepEqual(catalog.actionFields('fpsGiveWeapon')[0].choices,fps.fpsPresetIds,'the select lists the real weapons');assert.deepEqual(catalog.conditionFields('fpsHasWeapon')[0].choices,fps.fpsPresetIds);
 assert.deepEqual(catalog.actionFields('fpsReload'),[]);assert.deepEqual(catalog.actionFields('fpsGiveAmmo').map(f=>f.key),['value']);
 resetSequences();
 const player=hero(),model=thing('Model',800,800,{enabled:false,stats:stats(40,40),ai:{enabled:true}});
 // « At start: give the SMG, 10 rounds for it, then take weapon 1 back in hand. »
 // « Every 0.2 s: if the player carries the SMG and has 30 rounds loaded, set armed = 1. »
 const armoury=thing('Armoury',300,0,{sequences:[
  {enabled:true,event:'start',instructions:[{type:'fpsGiveWeapon',key:'smg'},{type:'fpsGiveAmmo',value:10},{type:'fpsSwitchWeapon',value:1}]},
  {enabled:true,event:'interval',interval:.2,conditions:[{type:'fpsHasWeapon',key:'smg'},{type:'fpsAmmoAtLeast',value:30}],instructions:[{type:'setVariable',key:'armed',value:1}]},
  {enabled:true,event:'interval',interval:.2,conditions:[{type:'fpsHasWeapon',key:'sniper'}],instructions:[{type:'setVariable',key:'sniper',value:1}]}]});
 const spawner=thing('Waves',0,-600,{fpsWaveSpawner:{...fps.defaultFpsWaveSpawner(),enemyId:model.id,waves:'2',startDelay:.2,autoStart:false},sequences:[{enabled:true,event:'start',instructions:[{type:'wait',value:.5},{type:'fpsStartWaves'}]}]});
 const entities=[player,model,armoury,spawner],ctx={...game(entities,player),keys:new Set(),pressedKeys:new Set()};
 for(let i=0;i<8;i++)updateSequences(.05,ctx);
 assert.equal(entities.length,4,'the waves wait for the instruction');
 for(let i=0;i<40;i++)updateSequences(.05,ctx);
 assert.equal(sequenceRuntime.errors.length,0,JSON.stringify(sequenceRuntime.errors));
 const loadout=fps.fpsLoadoutOf(player);
 assert.deepEqual(loadout.slots.map(s=>s.preset),['assaultRifle','pistol','shotgun','smg']);assert.equal(loadout.slots[3].state.reserve,170,'10 rounds went to the SMG, in hand at that moment');assert.equal(loadout.active,0);
 assert.equal(sequenceRuntime.globals.armed,1);assert.equal(sequenceRuntime.globals.sniper,undefined);
 assert.equal(entities.filter(o=>o.fpsWaveOwner===spawner.id).length,2,'« Lancer les vagues » started the spawner');assert.equal(sequenceRuntime.globals.fps_wave,1);
 // Authored components were never written; every Play starts from them.
 resetSequences();assert.deepEqual([player.fpsWeapon,player.fpsLoadout],[fps.defaultFpsWeapon(),fps.defaultFpsLoadout()]);assert.equal(fps.fpsLoadoutOf(authored(player)).slots.length,3);assert.deepEqual(sequenceRuntime.globals,{});
 const source=read('js/core/logic-sequences.js');
 assert.match(source,/updateFpsExtension\(dt,ctx,\{globals:rt\.globals,emitSignal:emitSequenceSignal,setPhase:setGamePhase,/);assert.match(source,/export function resetSequences\(\)\{resetRtsEconomy\(\);resetFpsExtension\(\);/);
 resetSequences();
});

test('script API: FPS.* in WarScript, JavaScript and the sandbox',async()=>{
 const {createScriptApi,WarScriptRuntime}=await import('../js/core/war-script-runtime.js'),{fpsScriptMethods,fpsScriptCommands,fpsScriptReads}=await import('../js/core/fps-script-api.js'),{warScriptCalls,compileWarScript}=await import('../script-editor/warscript.js');
 const {WebScriptRuntime}=await import('../js/core/web-script-runtime.js'),{validateScriptReply}=await import('../js/core/web-script-sandbox.js');
 for(const method of fpsScriptMethods)assert.ok(warScriptCalls.includes('FPS.'+method),'WarScript accepts FPS.'+method);
 fps.resetFpsExtension();
 const player=hero(),door=thing('Door',400,0),model=thing('Model',900,900,{enabled:false,stats:stats(40,40),ai:{enabled:true}}),spawner=thing('Waves',0,-500,{fpsWaveSpawner:{...fps.defaultFpsWaveSpawner(),enemyId:model.id,autoStart:false}});
 const entities=[player,door,model,spawner],globals={fps_wave:2,fps_waves:3,fps_enemies:4,fps_kills:7,fps_wave_countdown:0},ctx={mode:'3d',playing:true,entities,globals,keys:new Set(),pressedKeys:new Set(),signal(){},log(){}};
 const on=entity=>createScriptApi(entity,ctx,{delta:.05,elapsed:1},{enabled:true}).call;
 // Any object's script reads and commands the player's weapons.
 assert.deepEqual([on(door)('FPS.Ammo',[]),on(door)('FPS.Reserve',[]),on(door)('FPS.Magazine',[]),on(door)('FPS.Weapon',[]),on(door)('FPS.Slot',[]),on(door)('FPS.Weapons',[])],[30,120,30,'assaultRifle',1,3]);
 assert.equal(on(door)('FPS.AddAmmo',[15]),null);assert.equal(on(player)('FPS.Reserve',[]),135);
 assert.equal(on(door)('FPS.HasWeapon',['sniper']),false);on(door)('FPS.GiveWeapon',['sniper']);assert.equal(on(door)('FPS.HasWeapon',['sniper']),true);assert.equal(on(door)('FPS.Weapon',[]),'sniper');
 on(player)('FPS.SwitchWeapon',[1]);assert.equal(on(player)('FPS.Slot',[]),1);
 fireWeapon(fps.fpsActiveWeapon(player),{time:5,trigger:true});fps.fpsBeginFrame(player,6);on(player)('FPS.Reload',[]);assert.equal(fps.fpsActiveWeapon(player).reloading,true);
 assert.deepEqual([on(door)('FPS.Wave',[]),on(door)('FPS.Waves',[]),on(door)('FPS.EnemiesLeft',[]),on(door)('FPS.Kills',[]),on(door)('FPS.WaveCountdown',[])],[2,3,4,7,0]);
 on(door)('FPS.StartWaves',[]);assert.equal(globals['fps_waves_on_'+spawner.id],1,'from another object: every spawner of the scene');
 // Wrong calls are refused with a clear message, never executed.
 assert.throws(()=>on(door)('FPS.GiveWeapon',['laser']),/attend une arme/);assert.throws(()=>on(door)('FPS.AddAmmo',['10']),/nombre de balles/);assert.throws(()=>on(door)('FPS.SwitchWeapon',[0]),/de 1 à 9/);
 assert.throws(()=>on(door)('FPS.Ammo',[1]),/aucun argument/);assert.throws(()=>on(door)('FPS.Explode',[]),/inconnue/);
 const unarmed={...ctx,entities:[door,thing('Walker',0,0,{playable3d:true})]};
 // Without a weapon, reads give 0, '' or false (a script can test FPS.Weapons() > 0); commands are refused.
 const bare=createScriptApi(door,unarmed,{delta:.05,elapsed:0},{enabled:true}).call;
 assert.deepEqual([bare('FPS.Ammo',[]),bare('FPS.Reserve',[]),bare('FPS.Weapons',[]),bare('FPS.Weapon',[]),bare('FPS.HasWeapon',['smg'])],[0,0,0,'',false]);
 for(const [command,args] of [['Reload',[]],['AddAmmo',[5]],['GiveWeapon',['smg']],['SwitchWeapon',[1]]])assert.throws(()=>bare('FPS.'+command,args),/ne porte pas d’arme/,command);
 assert.throws(()=>bare('FPS.HasWeapon',['laser']),/attend une arme/);assert.throws(()=>bare('FPS.Ammo',[1]),/aucun argument/);
 assert.throws(()=>createScriptApi(door,unarmed,{delta:.05,elapsed:0},{enabled:true}).call('FPS.StartWaves',[]),/aucun composant/);
 assert.equal(createScriptApi(door,unarmed,{delta:.05,elapsed:0},{enabled:true}).call('FPS.Wave',[]),2,'wave reads need no weapon');
 // WarScript for real: an ammunition locker that tops the player up and reloads for him.
 fps.resetFpsExtension();authored(player);
 const source='void Start(){ FPS.GiveWeapon("smg"); FPS.SwitchWeapon(1); }\nvoid Update(){ if (FPS.Reserve() < 150) { FPS.AddAmmo(10); } if (FPS.Wave() >= 2 && FPS.EnemiesLeft() > 0) { Set("alert", FPS.EnemiesLeft()); } }';
 assert.equal(compileWarScript(source).ok,true,JSON.stringify(compileWarScript(source).diagnostics||''));
 const locker=thing('Locker',200,0,{warScripts:[{scriptId:'locker',name:'Locker.wls',source,enabled:true}]}),warEntities=[player,locker],warCtx={...ctx,entities:warEntities};
 const war=new WarScriptRuntime();for(let i=0;i<10;i++)war.update(.05,warCtx);war.stop();
 assert.deepEqual(fps.fpsLoadoutOf(player).slots.map(s=>s.preset),['assaultRifle','pistol','shotgun','smg']);assert.equal(fps.fpsActiveWeapon(player).reserve,150,'120 + 3 × 10');assert.equal(globals.alert,4);
 // JavaScript, direct runtime.
 const js=thing('Js',0,300,{webScripts:[{scriptId:'js',language:'javascript',source:'export function Start(ctx){ if(ctx.FPS.HasWeapon("smg")) ctx.FPS.SwitchWeapon(4); ctx.Set("held",ctx.FPS.Weapon()); ctx.Set("left",ctx.FPS.EnemiesLeft()) }',enabled:true}]});
 warEntities.push(js);const web=new WebScriptRuntime({load:s=>import('data:text/javascript,'+encodeURIComponent(s))});await web.prepare(warCtx);web.update(.05,warCtx);web.stop();
 assert.equal(globals.held,'smg');assert.equal(globals.left,4);
 // Sandbox (untrusted scripts): only the FPS commands pass; reads never leave the worker.
 const reply={states:[],commands:fpsScriptCommands.map(name=>({index:0,op:'call',name:'FPS.'+name,args:[]}))};assert.equal(validateScriptReply(reply,[{}]),reply);
 for(const name of [...fpsScriptReads.map(m=>'FPS.'+m),'FPS.constructor','FPS.Explode'])assert.throws(()=>validateScriptReply({states:[],commands:[{index:0,op:'call',name,args:[]}]},[{}]),/interdite|Capacité/,name+' is not a command');
 const worker=read('js/core/web-script-worker.js');assert.match(worker,/b\.FPS=Object\.fromEntries\(\['AddAmmo','GiveWeapon','SwitchWeapon','Reload','AddGrenades','StartWaves'\]/);assert.match(worker,/Ammo:\(\)=>num\('fps_ammo'\)/);
 assert.match(read('js/core/web-script-runtime.js'),/binding\.FPS=Object\.fromEntries\(/);
 fps.resetFpsExtension();
});

test('editor: FPS objects, the playable kit and the wiring',async()=>{
 const {state}=await import('../js/core/state.js'),{workspace}=await import('../js/core/workspaces.js'),{createSceneItem,sceneCreateItems,fpsCreateKinds}=await import('../js/core/editor-create-catalog.js');
 const kinds=sceneCreateItems.flatMap(group=>group.items.map(item=>item[0]));for(const kind of fpsCreateKinds)assert.ok(kinds.includes(kind),kind);
 const saved={entities:state.entities,selected:state.selected,nextId:state.nextId,playing:state.playing,mode:workspace.mode},previousDocument=globalThis.document,logs=[];
 const element=()=>({style:{},dataset:{},classList:{add(){},remove(){},toggle(){}},append(){},appendChild(){},setAttribute(){},replaceChildren(){},addEventListener(){},querySelector:()=>null,querySelectorAll:()=>[]});
 globalThis.document={querySelector:element,querySelectorAll:()=>[],createElement:element,dispatchEvent(event){if(event?.type==='warlike:script-log')logs.push(event.detail)},getElementById:()=>null};
 try{
  // 2D: refused, nothing created.
  workspace.mode='2d';state.playing=false;state.entities=[{id:1,name:'Existing',x:0,y:0,w:10,h:10}];state.nextId=2;
  for(const kind of fpsCreateKinds)assert.equal(createSceneItem(kind),false,kind+' is 3D only');
  assert.equal(state.entities.length,1);assert.equal(state.nextId,2);
  // 3D, empty scene: arena, armed player, model, waves, pickups.
  workspace.mode='3d';state.entities=[{id:1,name:'Existing',x:0,y:0,w:10,h:10,legacyExtension:{keep:true}}];state.nextId=2;
  assert.ok(createSceneItem('fps-kit'));
  const made=state.entities.slice(1);assert.equal(JSON.stringify(state.entities[0]),'{"id":1,"name":"Existing","x":0,"y":0,"w":10,"h":10,"legacyExtension":{"keep":true}}','existing objects untouched');
  assert.equal(new Set(state.entities.map(o=>o.id)).size,state.entities.length);assert.equal(state.nextId,Math.max(...state.entities.map(o=>o.id))+1);assert.deepEqual(state.selected,made.map(o=>o.id));
  const players=made.filter(o=>o.playable3d);assert.equal(players.length,1);const player=players[0];
  assert.equal(player.cameraRig.mode,'firstPerson');assert.equal(player.fpsWeapon.sounds,true);assert.ok(player.fpsLoadout&&player.controller3d&&player.stats);assert.equal(fps.fpsLoadoutOf(player).slots.length,3);
  const spawner=made.find(o=>o.fpsWaveSpawner),model=made.find(o=>o.id===spawner.fpsWaveSpawner.enemyId);
  assert.ok(model&&model.enabled===false&&model.ai?.enabled&&model.stats,'the spawner points at an inactive enemy model');assert.equal(spawner.visible,false);
  assert.deepEqual(made.filter(o=>o.fpsPickup).map(o=>o.fpsPickup.kind).sort(),['ammo','ammo','grenade','health','weapon']);
  assert.equal(player.fpsWeapon.viewmodel,true);assert.deepEqual(player.fpsGrenades,fps.defaultFpsGrenades());
  assert.ok(made.filter(o=>o.fpsPickup).every(o=>o.collision3d===false&&o.solid3d===false&&!o.collider3d),'the player walks through pickups');
  assert.equal(made.filter(o=>/^Sol FPS/.test(o.name)).length,1);assert.equal(made.filter(o=>/^Mur d’arène/.test(o.name)).length,4);assert.equal(made.length,19);
  const shooter=made.find(o=>o.combat);assert.ok(shooter&&shooter.enabled===false&&shooter.combat.mode==='firearm'&&shooter.combat.inputEnabled===false&&shooter.ai.enabled&&shooter.team===2,'a second model: the ranged enemy, driven by the AI');
  assert.deepEqual([spawner.fpsWaveSpawner.extraEnemyIds,spawner.fpsWaveSpawner.extraFromWave],[String(shooter.id),2]);
  // The kit plays: the waves come out and the pickups are taken, in the pure runtime.
  fps.resetFpsExtension();const globals={},entities=structuredClone(state.entities),hero3d=entities.find(o=>o.playable3d),ctx=game(entities,hero3d);
  for(let i=0;i<40;i++)fps.updateFpsExtension(.1,ctx,{globals});
  assert.equal(globals.fps_wave,1);assert.equal(entities.filter(o=>o.fpsWaveOwner).length,3);assert.equal(globals.fps_enemies,3);
  // Single objects.
  for(const kind of ['fps-enemy','fps-shooter','fps-waves','fps-pickup-ammo','fps-pickup-health','fps-pickup-grenade','fps-pickup-weapon']){const before=state.entities.length;assert.ok(createSceneItem(kind),kind);assert.equal(state.entities.length,before+1)}
  assert.ok(state.entities.at(-1).fpsPickup.kind==='weapon'&&!/\d$/.test(state.entities.at(-1).name));
  // « Joueur FPS » with a player already there: it is equipped, not duplicated; what it had is kept.
  const count=state.entities.length;assert.ok(createSceneItem('fps-player'));assert.equal(state.entities.length,count,'no second player');assert.deepEqual(state.selected,[player.id]);
  state.entities=[{id:1,name:'Hero',type:'character',x:0,y:0,w:32,h:96,playable3d:true,controller3d:{walkSpeed:9},cameraRig:{mode:'thirdPerson',distance:5},fpsWeapon:{preset:'sniper'},inventory:{items:[1]}},
   {id:2,name:'Ground',x:-900,y:-900,w:1800,h:16,depth3d:1800}];state.nextId=3;logs.length=0;
  assert.ok(createSceneItem('fps-kit'));
  const heroNow=state.entities[0];assert.equal(state.entities.filter(o=>o.playable3d).length,1);
  assert.deepEqual(heroNow.cameraRig,{collision:true,mode:'firstPerson',distance:5});assert.deepEqual(heroNow.fpsWeapon,{preset:'sniper'},'its weapon is kept');assert.ok(heroNow.fpsLoadout&&heroNow.stats&&heroNow.fpsGrenades);
  assert.deepEqual([heroNow.controller3d,heroNow.inventory],[{walkSpeed:9},{items:[1]}]);
  assert.equal(state.entities.filter(o=>/^Sol FPS|^Mur d’arène/.test(o.name)).length,0,'the scene already has a ground');
  assert.ok(logs.some(l=>/le joueur de la scène « Hero » reçoit/.test(l.message)),'the editor console says what changed');
  // A scene camera that is not first person keeps FPS weapons from firing: said in the console.
  state.entities=[{id:1,name:'Main Camera',x:0,y:0,sceneCamera3d:{enabled:true,mode:'thirdPerson'}}];state.nextId=2;logs.length=0;
  assert.ok(createSceneItem('fps-player'));assert.ok(logs.some(l=>l.level==='warn'&&/Main Camera/.test(l.message)));
 }finally{Object.assign(state,{entities:saved.entities,selected:saved.selected,nextId:saved.nextId,playing:saved.playing});workspace.mode=saved.mode;globalThis.document=previousDocument;fps.resetFpsExtension()}
 const menu=read('js/ui/unity-menubar.js');assert.match(menu,/sub\('FPS',\[/);assert.match(menu,/createItem\('Kit de départ FPS \(jouable\)','fps-kit','3d'\)/);
 assert.match(read('js/ui/component-menu-tree.js'),/fpsWeapon:\['Gameplay','FPS'\]/);assert.match(read('js/ui/component-browser.js'),/Gameplay:\['fpsWeapon','fpsLoadout','fpsGrenades','fpsPickup','fpsWaveSpawner',/);
 // The 3D view takes its weapon from the extension and keeps p._fpsWeapon for the HUD.
 const view=viewport3dSource();
 assert.match(view,/if\(fpsArmed\(p\)&&isFps\(\)&&!inVehicle&&healthOf\(p\)>0\)\{tickFpsWeapon\(p,dt,input\);return;\}/);
 assert.match(view,/const w=p\._fpsWeapon=loadout\.slots\[loadout\.active\]\.state/);assert.match(view,/fpsSlotFromKeys\(state\.keyPresses\)/);assert.match(view,/fpsCycleWeapon\(p,e\.deltaY>0\?1:-1,now\/1000\)/);
 assert.match(view,/updateFpsHud\(fp,\{active:fpsArmed\(fp\)&&(?:vp\.)?isFps\(\)&&healthOf\(fp\)>0,globals:sequenceRuntime\.globals\}\)/);
});

test('hit zones: a head shot is a head shot (the zone is read from the raycast point)',async()=>{
 // Regression: the 3D view read the height of the hit as hit.point[1]; the raycast
 // gives {x, y, z} in scene units, so every hit counted as « limb » (×0.8) and a
 // head shot never registered.
 const {raycastScene3d}=await import('../js/core/collision-3d.js'),{hitZoneOf,weaponDamage}=await import('../js/core/fps-weapons.js');
 const enemy={id:2,name:'Enemy',type:'character',x:-22,y:-600,w:44,h:116,depth3d:44,elevation3d:0,collision3d:true,solid3d:false,stats:stats(60,60),ai:{enabled:true}};
 const bounds={x:0,y:116/128,z:(-600+22)/64,w:44/64,h:116/64,d:44/64},def=resolveWeapon({preset:'assaultRifle'});
 const zoneAt=height=>{const hit=raycastScene3d([0,height,0],[0,0,-1],[enemy],{maxDistance:60,target:o=>o===enemy});assert.ok(hit,'hit at '+height+' m');assert.ok(Math.abs(hit.point.z/64-height)<1e-6,'the point carries the height');return hitZoneOf(hit.point,bounds)};
 assert.equal(zoneAt(1.7),'head');assert.equal(zoneAt(1.1),'body');assert.equal(zoneAt(.4),'limb');
 assert.deepEqual(['head','body','limb'].map(zone=>weaponDamage(def,9,zone)),[75,30,24]);
 // On a raised floor the zones follow the target.
 assert.equal(hitZoneOf({x:0,y:0,z:(2+1.7)*64},{...bounds,y:2+116/128}),'head');
 assert.match(viewport3dSource(),/const zone=hitZoneOf\(hit\.point,objectBounds3d\(target\)\)/);
});

test('saved games keep magazines, reserves, weapons picked up and the weapon in hand',()=>{
 fps.resetFpsExtension();
 const player=hero();fps.fpsBeginFrame(player,1000);
 const rifle=fps.fpsActiveWeapon(player);for(let i=0;i<7;i++)fireWeapon(rifle,{time:1000+i,trigger:true});
 assert.equal(fps.fpsGiveWeapon(player,'sniper',1010),'added');fps.fpsAddAmmo(player,-5);startReload(fps.fpsLoadoutOf(player).slots[1].state,1011);
 player._fpsWeapon=fps.fpsActiveWeapon(player);
 // What a save stores: the entity as JSON (game-session.js), runtime fields included.
 const loaded=JSON.parse(JSON.stringify(player));
 const rt=fps.fpsBeginFrame(loaded,3); // loaded in another session: the clock starts again
 assert.deepEqual(rt.slots.map(s=>[s.preset,s.state.ammo,s.state.reserve]),[['assaultRifle',23,120],['pistol',12,48],['shotgun',6,30],['sniper',5,20]]);
 assert.equal(rt.active,3,'same weapon in hand');assert.notEqual(rt,player._fpsLoadout,'the loaded game has its own arsenal');
 assert.ok(rt.slots.every(s=>s.state.nextShot===0&&!s.state.reloading),'timers of the saved session are dropped: every weapon fires at once');
 assert.ok(fireWeapon(fps.fpsActiveWeapon(loaded),{time:3,trigger:true}),'usable immediately');assert.equal(fps.fpsSwitching(loaded,3),false);
 assert.deepEqual([loaded.fpsWeapon,loaded.fpsLoadout],[fps.defaultFpsWeapon(),fps.defaultFpsLoadout()]);
 // Overrides of « FPS · Arme » apply again to its slot; a weapon swapped into that slot stays.
 const tuned=thing('Tuned',0,0,{fpsWeapon:{...fps.defaultFpsWeapon(),preset:'pistol',magazine:20}});
 const state=fps.fpsActiveWeapon(tuned);assert.equal(state.ammo,20);for(let i=0;i<5;i++){fireWeapon(state,{time:i*2,trigger:true});fireWeapon(state,{time:i*2+1,trigger:false})}
 const tunedBack=JSON.parse(JSON.stringify(tuned));assert.deepEqual([fps.fpsActiveWeapon(tunedBack).ammo,fps.fpsActiveWeapon(tunedBack).def.magazine],[15,20]);
 const solo=thing('Solo',0,0,{fpsWeapon:{preset:'pistol'}});fps.fpsGiveWeapon(solo,'smg',1);fps.fpsAddAmmo(solo,-100);
 const soloBack=JSON.parse(JSON.stringify(solo));assert.deepEqual(fps.fpsLoadoutOf(soloBack).slots.map(s=>[s.preset,s.state.reserve]),[['smg',60]],'the picked weapon is not reverted to the authored one');
 // A game saved before the arsenal existed carries only `_fpsWeapon`: its ammunition is kept.
 const old={id:7,fpsWeapon:{preset:'smg'},_fpsWeapon:{def:{preset:'smg',magazine:32},ammo:9,reserve:40,nextShot:99999,reloading:true,reloadUntil:99999}};
 const kept=fps.fpsActiveWeapon(old);assert.deepEqual([kept.ammo,kept.reserve,kept.reloading,kept.nextShot],[9,40,false,0]);
 const other={id:8,fpsWeapon:{preset:'pistol'},_fpsWeapon:{def:{preset:'smg'},ammo:9,reserve:40}};assert.equal(fps.fpsActiveWeapon(other).ammo,12,'another weapon than the saved one: fresh');
 // Damaged or foreign data never breaks the game: counts are clamped, the rest is rebuilt.
 for(const bad of [{slots:'x'},{slots:[]},{slots:[{preset:'laser'}]},{slots:Array(12).fill({preset:'smg'})},'text',42]){
  const o={id:9,fpsWeapon:{preset:'pistol'},_fpsLoadout:bad};assert.deepEqual(fps.fpsLoadoutOf(o).slots.map(s=>[s.preset,s.state.ammo]),[['pistol',12]],JSON.stringify(bad));
 }
 const wild={id:10,fpsLoadout:fps.defaultFpsLoadout(),_fpsLoadout:{slots:[{preset:'smg',state:{ammo:1e9,reserve:-5}},{preset:'smg'},{preset:'sniper',state:null}],active:99}};
 const fixed=fps.fpsLoadoutOf(wild);assert.deepEqual(fixed.slots.map(s=>[s.preset,s.state.ammo,s.state.reserve]),[['smg',32,0],['sniper',5,25]]);assert.equal(fixed.active,1);
 fps.resetFpsExtension();
});

test('grenades: thrown where the player looks, bounce, explode, spare what a wall hides',async()=>{
 const {raycastScene3d}=await import('../js/core/collision-3d.js');
 fps.resetFpsExtension();
 const cube=(name,x,y,w,h,d,extra={})=>thing(name,x,y,{type:'mesh3d',assetId:'primitive-cube',w,h,depth3d:d,collision3d:true,solid3d:true,...extra});
 const ground=cube('Ground',-2000,-2000,4000,16,4000,{elevation3d:-.25});
 const player=hero({team:1,fpsGrenades:{...fps.defaultFpsGrenades(),count:2,max:3}});
 // Three enemies around the landing point: one close, one behind a wall, one out of reach; an ally close too.
 const foe=(name,x,y,extra={})=>thing(name,x,y,{type:'character',w:44,h:116,depth3d:44,team:2,stats:stats(100,100),ai:{enabled:true},...extra});
 const entities=[ground,player],ctx=game(entities,player),globals={},blasts=[],sounds=[],kills=[];
 const helpers={globals,raycast:raycastScene3d,fx:(point,radius)=>blasts.push([Math.round(point.x),Math.round(point.y),radius]),sound:name=>sounds.push(name),onKill:(owner,target)=>kills.push(target.name)};
 fps.fpsBeginFrame(player,10);
 assert.equal(fps.fpsGrenadeCount(player),2);assert.equal(fps.fpsGrenadeKey(player),'g');assert.equal(fps.fpsGrenadeKey({fpsGrenades:{key:' X '}}),'x');
 fps.updateFpsExtension(.05,ctx,helpers);assert.equal(globals.fps_grenades,2);
 // Thrown level, towards -z (the way the kit player faces).
 const eye=[18/64,1.46,18/64],grenade=fps.fpsThrowGrenade(player,{origin:eye,direction:[0,0,-1],time:10,id:500});
 assert.ok(grenade&&grenade.fpsGrenade&&grenade.id===500);assert.equal(fps.fpsGrenadeCount(player),1);
 assert.equal(grenade.collision3d,false,'never blocks anybody');assert.ok(grenade.fpsGrenade.vy>0&&grenade.fpsGrenade.vz<0,'leaves forwards with some lift');
 assert.equal(fps.fpsThrowGrenade(player,{origin:eye,direction:[0,0,-1],time:10.3,id:501}),null,'not two in the same instant');assert.equal(fps.fpsGrenadeCount(player),1);
 assert.equal(fps.fpsThrowGrenade(player,{origin:eye,direction:[NaN,0,0],time:20,id:502}),null);assert.equal(fps.fpsGrenadeCount(player),1,'a refused throw costs nothing');
 entities.push(grenade);
 // Flight: it comes down, bounces on the ground and rests on it; nothing happens before the fuse.
 const hand=grenade.elevation3d;let highest=0,frames=0;
 for(;frames<40&&!grenade.fpsGrenade.rest;frames++){fps.updateFpsExtension(.05,ctx,helpers);highest=Math.max(highest,grenade.elevation3d)}
 assert.ok(grenade.fpsGrenade.rest,'rests on the ground');assert.ok(highest>hand+.1,'rose above the hand: '+highest+' from '+hand);assert.ok(Math.abs(grenade.elevation3d)<.05,'lying on the ground, not through it: '+grenade.elevation3d);
 const landing={x:grenade.x+7,y:grenade.y+7};assert.ok(landing.y<-600,'several metres ahead: '+landing.y);assert.equal(blasts.length,0);
 const near=foe('Near',landing.x+100,landing.y-22),far=foe('Far',landing.x+600,landing.y),ally=foe('Ally',landing.x-140,landing.y-22,{team:1}),bystander=thing('Crate',landing.x,landing.y+150,{stats:stats(50,50)});
 const wall=cube('Wall',landing.x-260,landing.y-200,24,220,400),hidden=foe('Hidden',landing.x-400,landing.y-22);
 entities.push(near,far,ally,bystander,wall,hidden);player.x=landing.x-18;player.y=landing.y+180;
 for(let i=0;i<60&&!grenade.fpsGrenade.exploded;i++)fps.updateFpsExtension(.05,ctx,helpers);
 assert.equal(grenade.fpsGrenade.exploded,true);assert.equal(grenade._sequenceDestroyed,true);assert.deepEqual(sounds,['explosion']);assert.equal(blasts.length,1);assert.equal(blasts[0][2],5);
 assert.ok(healthOf(near)<30,'close to the blast: '+healthOf(near));assert.equal(healthOf(far),100,'beyond the radius');assert.equal(healthOf(hidden),100,'a wall shields from the blast');
 assert.equal(healthOf(ally),100,'same team as the thrower');assert.equal(healthOf(bystander),50,'only AI-driven enemies and the thrower are hurt');
 assert.ok(healthOf(player)<100&&healthOf(player)>50,'the thrower takes half: '+healthOf(player));
 // A kill is credited to the thrower.
 const weak=foe('Weak',0,-300,{stats:stats(10,10)});entities.push(weak);player.x=2000;player.y=2000;
 const second={...fps.fpsThrowGrenade(player,{origin:[0,1,-300/64+.3],direction:[0,-1,0],time:30,id:503})};entities.push(second);
 for(let i=0;i<80&&!second.fpsGrenade.exploded;i++)fps.updateFpsExtension(.05,ctx,helpers);
 assert.equal(healthOf(weak),0);assert.deepEqual(kills,['Weak']);assert.deepEqual(player._fpsKillfeed.map(k=>[k.name,k.zone]),[['Weak','grenade']]);
 assert.equal(fps.fpsGrenadeCount(player),0);assert.equal(fps.fpsThrowGrenade(player,{origin:eye,direction:[0,0,-1],time:99,id:504}),null,'none left');
 // Refill: pickup and helper, never above the maximum; a saved game keeps the count.
 assert.equal(fps.fpsAddGrenades(player,9),3);assert.equal(fps.fpsTakePickup(player,{kind:'grenade'},40),null,'full: the pickup stays');
 fps.fpsAddGrenades(player,-2);assert.equal(fps.fpsTakePickup(player,{kind:'grenade',amount:1},40),'+1 grenade');
 const loaded=JSON.parse(JSON.stringify(player));assert.equal(fps.fpsGrenadeCount(loaded),2);
 // No component, no grenade.
 const plain=hero();assert.equal(fps.fpsGrenadeCount(plain),0);assert.equal(fps.fpsThrowGrenade(plain,{origin:eye,direction:[0,0,-1],time:1,id:9}),null);assert.equal(fps.fpsAddGrenades(plain,3),0);
 // A grenade thrown out of the world disappears without exploding.
 const lost=thing('Lost',0,0,{w:14,h:14,depth3d:14,elevation3d:-59.9,fpsGrenade:{vx:0,vy:-5,vz:0,fuse:30,damage:1,radius:1,selfDamage:0,ownerId:0}}),before=blasts.length;
 fps.updateFpsExtension(.1,game([lost],null),helpers);assert.equal(lost.fpsGrenade.exploded,true);assert.equal(blasts.length,before);
 fps.resetFpsExtension();
});

test('waves: several enemy models, one enemy out of three from the other models',()=>{
 fps.resetFpsExtension();
 const player=hero(),melee=thing('Modèle · Assaillant',900,900,{enabled:false,stats:stats(60,60),ai:{enabled:true}}),shooter=thing('Modèle · Tireur',950,900,{enabled:false,stats:stats(50,50),ai:{enabled:true},combat:{mode:'firearm'}}),tank=thing('Modèle · Colosse',990,900,{enabled:false,stats:stats(300,300),ai:{enabled:true}});
 const spawner=thing('Waves',0,0,{fpsWaveSpawner:{...fps.defaultFpsWaveSpawner(),enemyId:melee.id,extraEnemyIds:shooter.id+' ; '+tank.id+' ; 99999 ; x ; '+melee.id,extraFromWave:2,waves:'3 ; 8',startDelay:0,delayBetween:0}});
 const entities=[player,melee,shooter,tank,spawner],globals={},ctx=game(entities,player),frame=()=>fps.updateFpsExtension(.1,ctx,{globals});
 const wave=()=>entities.filter(o=>o.fpsWaveOwner===spawner.id&&healthOf(o)>0).map(o=>o.name.replace(/ \d+$/,''));
 frame();assert.deepEqual(wave(),['Assaillant','Assaillant','Assaillant'],'first wave: the main model only');
 for(const o of entities)if(o.fpsWaveOwner)o.stats.health=0;frame();frame();
 assert.deepEqual(wave(),['Assaillant','Assaillant','Tireur','Assaillant','Assaillant','Colosse','Assaillant','Assaillant'],'then one out of three, each other model in turn; unknown ids ignored');
 assert.ok(entities.filter(o=>o.fpsWaveOwner&&o.combat).every(o=>o.combat.mode==='firearm'&&o.enabled===true));
 // Components made before these fields behave as before: one model.
 fps.resetFpsExtension();
 const old=thing('Old',0,0,{fpsWaveSpawner:{enabled:true,enemyId:melee.id,waves:'4',startDelay:0}}),list=[player,melee,old],g2={};
 fps.updateFpsExtension(.1,game(list,player),{globals:g2});assert.equal(list.filter(o=>o.fpsWaveOwner===old.id).length,4);
 fps.resetFpsExtension();
});

test('weapon on screen: pose, muzzle, and every weapon has a drawing',async()=>{
 const {fpsViewmodelPose,fpsViewmodelPresets,drawFpsViewmodel}=await import('../js/runtime/ui/fps-viewmodel.js');
 assert.deepEqual([...fpsViewmodelPresets].sort(),[...fps.fpsPresetIds].sort(),'one drawing per weapon');
 const rest={preset:'assaultRifle',ads:0,reload:null,lower:0,flash:false,kick:0};
 for(const preset of fps.fpsPresetIds){
  const pose=fpsViewmodelPose({...rest,preset},1280,720);
  // At the hip the muzzle is right of and below the crosshair, and the grip lower and further right.
  assert.ok(pose.muzzle.x>640&&pose.muzzle.x<1000&&pose.muzzle.y>360&&pose.muzzle.y<620,preset+' muzzle '+JSON.stringify(pose.muzzle));
  assert.ok(pose.x>pose.muzzle.x&&pose.y>pose.muzzle.y,preset+' points up and left');
 }
 const hip=fpsViewmodelPose(rest,1280,720),aimed=fpsViewmodelPose({...rest,ads:1},1280,720),kicked=fpsViewmodelPose({...rest,kick:1},1280,720),reloading=fpsViewmodelPose({...rest,reload:.5},1280,720),lowered=fpsViewmodelPose({...rest,lower:1},1280,720);
 assert.ok(Math.abs(aimed.muzzle.x-640)<1,'aiming centres the weapon');assert.ok(aimed.angle>hip.angle);
 assert.ok(kicked.muzzle.x>hip.muzzle.x&&kicked.muzzle.y>hip.muzzle.y,'a shot pushes the weapon back');
 assert.ok(reloading.muzzle.y>hip.muzzle.y+150&&lowered.muzzle.y>720,'reloading dips the weapon, changing it takes it off screen');
 assert.deepEqual(fpsViewmodelPose({...rest,reload:1},1280,720).muzzle.y.toFixed(3),hip.muzzle.y.toFixed(3),'back in place when the reload ends');
 const walking=fpsViewmodelPose(rest,1280,720,{bob:1.2}),still=fpsViewmodelPose(rest,1280,720,{bob:1.2,still:true});
 assert.notEqual(walking.muzzle.x,hip.muzzle.x);assert.equal(still.muzzle.x,hip.muzzle.x,'no sway when reduced motion is asked');
 assert.equal(fpsViewmodelPose({...rest,preset:'unknown'},1280,720).shape,hip.shape,'an unknown weapon falls back to a drawing');
 // Drawing calls: recorded on a stand-in canvas (the real one is checked in the browser).
 const calls=[],context=new Proxy({},{get:(_,key)=>key==='createRadialGradient'||key==='createLinearGradient'?()=>({addColorStop(){}}):(...args)=>{calls.push(String(key))},set:()=>true});
 const canvas={clientWidth:1280,clientHeight:720,width:0,height:0,getContext:()=>context};
 for(const preset of fps.fpsPresetIds){calls.length=0;assert.equal(drawFpsViewmodel(canvas,{...rest,preset,flash:true,kick:.5},{bob:.3,time:2}),true);assert.ok(calls.filter(c=>c==='fill').length>=7,preset+' draws its parts and the flash')}
 assert.deepEqual([canvas.width,canvas.height],[1280,720]);
 calls.length=0;assert.equal(drawFpsViewmodel(canvas,null),true);assert.deepEqual(calls,['setTransform','clearRect'],'nothing but a clear without a weapon');
 assert.equal(drawFpsViewmodel({clientWidth:0,clientHeight:0},rest),false);
 // The scope replaces the rifle when aiming with the precision rifle.
 calls.length=0;drawFpsViewmodel(canvas,{...rest,preset:'sniper',ads:1});assert.ok(calls.includes('arc')&&!calls.includes('scale'),'scope drawn, weapon hidden');
});

test('grenades in Blueprint, nodes and scripts',async()=>{
 const {updateSequences,resetSequences,sequenceRuntime,sequenceInstructions}=await import('../js/core/logic-sequences.js'),catalog=await import('../js/core/blueprint-catalog.js');
 const {createScriptApi}=await import('../js/core/war-script-runtime.js'),{warScriptCalls}=await import('../script-editor/warscript.js'),{validateScriptReply}=await import('../js/core/web-script-sandbox.js');
 assert.ok(sequenceInstructions.includes('fpsGiveGrenades'));assert.equal(catalog.actionGroup('fpsGiveGrenades'),'FPS · Armes et vagues');assert.equal(catalog.labelFor('fpsGiveGrenades'),'FPS · Donner des grenades');
 for(const call of ['FPS.Grenades','FPS.AddGrenades'])assert.ok(warScriptCalls.includes(call),call);
 resetSequences();
 const player=hero({fpsGrenades:{...fps.defaultFpsGrenades(),count:1,max:4}}),crate=thing('Crate',300,0,{sequences:[{enabled:true,event:'start',instructions:[{type:'fpsGiveGrenades',value:2}]}]});
 const entities=[player,crate],ctx={...game(entities,player),keys:new Set(),pressedKeys:new Set()};
 for(let i=0;i<6;i++)updateSequences(.05,ctx);
 assert.equal(sequenceRuntime.errors.length,0,JSON.stringify(sequenceRuntime.errors));assert.equal(fps.fpsGrenadeCount(player),3);assert.equal(sequenceRuntime.globals.fps_grenades,3);
 const call=createScriptApi(crate,{mode:'3d',playing:true,entities,globals:sequenceRuntime.globals},{delta:.05,elapsed:0},{enabled:true}).call;
 assert.equal(call('FPS.Grenades',[]),3);assert.equal(call('FPS.AddGrenades',[5]),null);assert.equal(call('FPS.Grenades',[]),4,'never above the maximum');call('FPS.AddGrenades',[-4]);assert.equal(call('FPS.Grenades',[]),0);
 assert.throws(()=>call('FPS.AddGrenades',[1.5]),/nombre entier/);assert.throws(()=>call('FPS.Grenades',[1]),/aucun argument/);
 // A player without the component: the read gives 0, the command says what is missing.
 const bare=hero(),other=createScriptApi(crate,{mode:'3d',playing:true,entities:[bare,crate],globals:{}},{delta:.05,elapsed:0},{enabled:true}).call;
 assert.equal(other('FPS.Grenades',[]),0);assert.throws(()=>other('FPS.AddGrenades',[1]),/FPS · Grenades/);
 const reply={states:[],commands:[{index:0,op:'call',name:'FPS.AddGrenades',args:[1]}]};assert.equal(validateScriptReply(reply,[{}]),reply);
 assert.throws(()=>validateScriptReply({states:[],commands:[{index:0,op:'call',name:'FPS.Grenades',args:[]}]},[{}]),/interdite|Capacité/);
 resetSequences();fps.resetFpsExtension();
});

test('pickups in the real frame loop: a respawning pickup survives the engine removing destroyed objects',async()=>{
 // The sequence runtime removes every destroyed object at the end of the frame. A pickup
 // that must come back therefore cannot be « destroyed » while it waits (it was, at first:
 // it never came back in a real game, and only the pure runtime was tested).
 const {updateSequences,resetSequences,sequenceRuntime}=await import('../js/core/logic-sequences.js');
 resetSequences();
 const player=hero({stats:stats(40,100)}),ammo=thing('Ammo',20,0,{fpsPickup:{...fps.defaultFpsPickup(),respawn:1}}),med=thing('Med',10,10,{visible:true,fpsPickup:{...fps.defaultFpsPickup(),kind:'health',amount:30}});
 const entities=[player,ammo,med],ctx={...game(entities,player),keys:new Set(),pressedKeys:new Set()};
 fps.fpsBeginFrame(player,1);updateSequences(.05,ctx);
 assert.ok(entities.includes(ammo),'the respawning pickup stays in the scene');assert.equal(ammo.visible,false);assert.ok(!entities.includes(med),'a pickup taken for good is removed by the engine');
 assert.equal(healthOf(player),70);assert.equal(fps.fpsActiveWeapon(player).reserve,180);
 player.x=4000;for(let i=0;i<30;i++)updateSequences(.05,ctx);
 assert.ok(entities.includes(ammo)&&!('visible' in ammo),'back after its delay, as authored');assert.equal(sequenceRuntime.globals['fps_pickup_'+ammo.id],undefined);
 player.x=0;updateSequences(.05,ctx);assert.equal(fps.fpsActiveWeapon(player).reserve,240,'and it can be taken again');
 assert.equal(sequenceRuntime.errors.length,0);resetSequences();fps.resetFpsExtension();
});
