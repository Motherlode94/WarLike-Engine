import test from 'node:test';
import assert from 'node:assert/strict';
import {WEAPON_PRESETS,resolveWeapon,createWeaponState,tickWeapon,fireWeapon,startReload,currentSpread,hitZone,weaponDamage} from '../js/core/fps-weapons.js';
import {FORMATIONS,formationOffsets,createControlGroups,assignGroup,recallGroup,createFog,updateFog,fogState,applyFogOfWar} from '../js/core/rts-command.js';
import {orderRtsMove,updateRtsOrders} from '../js/core/rts-orders.js';
import {fpsHudModel} from '../js/runtime/ui/fps-hud.js';

test('auto rifle respects RPM, magazine, recoil pattern and auto-reload',()=>{
 const s=createWeaponState(resolveWeapon({preset:'assaultRifle'}));
 const interval=60/WEAPON_PRESETS.assaultRifle.rpm;
 assert.ok(fireWeapon(s,{time:0,trigger:true}));
 assert.equal(fireWeapon(s,{time:interval*.5,trigger:true}),null,'cannot fire faster than RPM');
 const second=fireWeapon(s,{time:interval*1.01,trigger:true});
 assert.ok(second.kick.pitch>0,'recoil kicks the view up');
 let t=interval*2.02;while(s.ammo>0){fireWeapon(s,{time:t,trigger:true});t+=interval*1.01;}
 assert.equal(s.reloading,true,'empty magazine starts the empty reload');
 tickWeapon(s,.016,{time:t+WEAPON_PRESETS.assaultRifle.reloadEmpty+.01});
 assert.equal(s.ammo,30);assert.equal(s.reserve,90);
});

test('semi-auto needs a trigger edge and shotgun fires 8 pellets',()=>{
 const s=createWeaponState(resolveWeapon({preset:'shotgun'}));
 const shot=fireWeapon(s,{time:0,trigger:true});assert.equal(shot.pellets.length,8);
 assert.equal(fireWeapon(s,{time:5,trigger:true}),null,'held trigger does not refire');
 fireWeapon(s,{time:5.1,trigger:false});
 assert.ok(fireWeapon(s,{time:5.2,trigger:true}));
});

test('ADS tightens spread and moving widens it; reload refuses when full',()=>{
 const s=createWeaponState(resolveWeapon({preset:'assaultRifle'}));
 const hip=currentSpread(s);for(let i=0;i<40;i++)tickWeapon(s,.05,{aiming:true});
 assert.ok(currentSpread(s)<hip);assert.ok(currentSpread(s,{moving:true})>currentSpread(s));
 assert.equal(startReload(s,0),false);
 assert.ok(tickWeapon(s,.016,{aiming:true}).fovScale<1,'ADS zooms');
});

test('hit zones and damage falloff',()=>{
 const d=resolveWeapon({preset:'assaultRifle'});
 assert.equal(hitZone(1.9,0,2),'head');assert.equal(hitZone(1.2,0,2),'body');assert.equal(hitZone(.3,0,2),'limb');
 assert.equal(weaponDamage(d,5,'body'),30);assert.equal(weaponDamage(d,5,'head'),75);
 assert.ok(weaponDamage(d,60,'body')<30);assert.equal(weaponDamage(d,500,'body'),0);
 assert.equal(resolveWeapon({preset:'nope',damage:12}).damage,12,'unknown preset falls back with overrides');
});

test('formations give distinct slots for every shape',()=>{
 for(const shape of FORMATIONS){const slots=formationOffsets(9,shape,0,40);assert.equal(slots.length,9);
  assert.equal(new Set(slots.map(s=>s.map(v=>Math.round(v)).join(','))).size,9,shape+' slots overlap');}
});

test('control groups assign, add, recall and focus on double tap',()=>{
 const cg=createControlGroups(),ents=[{id:'a'},{id:'b'},{id:'c'}];
 assignGroup(cg,'1',['a']);assignGroup(cg,'1',['b'],{add:true});
 let r=recallGroup(cg,'1',ents,10);assert.deepEqual(r.ids.sort(),['a','b']);assert.equal(r.focus,false);
 r=recallGroup(cg,'1',ents,10.2);assert.equal(r.focus,true);
 r=recallGroup(cg,'1',ents,20,o=>o.id!=='a');assert.deepEqual(r.ids,['b'],'dead units drop out');
});

test('fog of war: visible, explored, unseen',()=>{
 const fog=createFog(1000,1000,50),u={team:'p',x:100,y:100,w:0,h:0,tacticalUnit:{visionRange:80}};
 updateFog(fog,[u],{team:'p'});assert.equal(fogState(fog,'p',{x:100,y:100}),2);assert.equal(fogState(fog,'p',{x:900,y:900}),0);
 u.x=800;u.y=800;updateFog(fog,[u],{team:'p'});assert.equal(fogState(fog,'p',{x:100,y:100}),1,'explored stays remembered');
});

test('applyFogOfWar is opt-in and hides only unseen hostiles',()=>{
 const scout={id:'s',x:100,y:100,w:20,h:20,tacticalUnit:{visionRange:120}},far={id:'e',x:900,y:900,w:20,h:20,ai:{enabled:true}},near={id:'n',x:140,y:100,w:20,h:20,ai:{enabled:true}};
 const ents=[scout,far,near],fog=createFog(2000,2000,40);
 assert.equal(applyFogOfWar(fog,ents),null);assert.ok(!far._fogHidden,'disabled by default (old scenes unchanged)');
 scout.tacticalUnit.fogOfWar=true;applyFogOfWar(fog,ents);
 assert.equal(far._fogHidden,true);assert.ok(!near._fogHidden);assert.ok(!scout._fogHidden);
 scout.tacticalUnit.fogOfWar=false;applyFogOfWar(fog,ents);assert.ok(!far._fogHidden,'flag cleared when turned off');
});

test('RTS orders: formation, shift queue, arrival pops the queue',()=>{
 const unit={id:'u',x:0,y:0,w:32,h:32,tags:['rts-unit'],stats:{health:10}};
 const ents=[unit];
 assert.equal(orderRtsMove(ents,['u'],{x:200,y:0},{formation:'line'}),1);
 orderRtsMove(ents,['u'],{x:200,y:300},{queue:true});
 assert.equal(unit.rtsQueue.length,1);
 for(let i=0;i<400&&unit.rtsQueue?.length;i++)updateRtsOrders(ents,.05,true);
 assert.ok(!unit.rtsQueue?.length,'first waypoint reached, queue consumed');
 assert.equal(unit.rtsOrder?.y,300);
 orderRtsMove(ents,['u'],{x:0,y:0});assert.ok(!unit.rtsQueue,'plain order clears the queue');
});

test('attack-move acquires enemies even with autoAttack off',()=>{
 const unit={id:'u',x:0,y:0,w:32,h:32,team:'blue',tacticalUnit:{autoAttack:false,attackRange:200,damage:5},stats:{health:20}};
 const foe={id:'f',x:120,y:0,w:32,h:32,team:'red',ai:{enabled:true},stats:{health:20}};
 const ents=[unit,foe];orderRtsMove(ents,['u'],{x:600,y:0},{type:'attackMove'});
 for(let i=0;i<60;i++)updateRtsOrders(ents,.05,true);
 assert.ok(foe.stats.health<20,'enemy on the path was engaged');
});

test('FPS HUD model reads weapon state without mutating it',()=>{
 const p={_fpsWeapon:createWeaponState(resolveWeapon({preset:'pistol'})),_fpsHitmarker:{zone:'head',at:1},_fpsKillfeed:[{name:'Bot',zone:'head',at:1}]};
 const before=JSON.stringify(p._fpsWeapon),m=fpsHudModel(p,{time:1.1});
 assert.equal(m.ammo,12);assert.equal(m.hit,'head');assert.equal(m.feed.length,1);assert.equal(m.name,'Pistolet');
 assert.equal(JSON.stringify(p._fpsWeapon),before);assert.equal(fpsHudModel({}),null);
});

test('automatic cadence holds when one frame spans several shot intervals',()=>{
 const s=createWeaponState(resolveWeapon({preset:'smg'})),interval=60/WEAPON_PRESETS.smg.rpm;let shots=0;
 for(let frame=0;frame<=4;frame++){const time=frame*.25;for(let i=0;i<4;i++){if(!fireWeapon(s,{time,trigger:true}))break;shots++;}}
 // 1 s at 900 RPM = 15 shots; at 4 FPS the per-frame cap (4) is the limit, never 1 per frame.
 assert.ok(shots>=13&&shots<=17,'shots='+shots+' interval='+interval);
});

test('3D quality auto: high on GPU, legacy on software rasteriser, explicit choice wins',async()=>{
 const rq=await import('../js/core/render-quality.js');
 assert.equal(rq.isSoftwareRendererName('ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)), SwiftShader driver)'),true);
 assert.equal(rq.isSoftwareRendererName('llvmpipe (LLVM 15.0.7, 256 bits)'),true);
 assert.equal(rq.isSoftwareRendererName('ANGLE (NVIDIA, NVIDIA GeForce RTX 3070 Direct3D11 vs_5_0 ps_5_0)'),false);
 rq.setSoftwareRenderer3d(false);assert.equal(rq.resolvedGraphicsLevel3d('auto'),'high');
 rq.setSoftwareRenderer3d(true);assert.equal(rq.resolvedGraphicsLevel3d('auto'),'legacy');assert.equal(rq.graphicsProfile3d('auto').post.enabled,false);
 assert.equal(rq.resolvedGraphicsLevel3d('ultra'),'ultra');assert.equal(rq.resolvedGraphicsLevel3d('bogus'),'legacy');
 rq.setSoftwareRenderer3d(false);
});
