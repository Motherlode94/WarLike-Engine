// RTS.* and FPS.* inside the sandboxed worker: the real worker code runs here,
// fed with the real snapshot the engine sends it, and its commands are applied
// with the real main-thread API. (The worker itself is a browser Worker; only
// its transport — postMessage, blob imports — is replaced.)
import test from 'node:test';
import assert from 'node:assert/strict';
import {scriptWorkerMain} from '../js/core/web-script-worker.js';
import {IsolatedWebScripts,validateScriptReply} from '../js/core/web-script-sandbox.js';
import * as rts from '../js/core/rts-economy.js';
import {defaultTacticalUnit} from '../js/core/rts-orders.js';
import * as fps from '../js/core/fps-extension.js';

// One worker for one game: prepare, then one « update » per frame.
async function workerGame(ctx,scripts){
 const saved={self:globalThis.self,postMessage:globalThis.postMessage,addEventListener:globalThis.addEventListener,Blob:globalThis.Blob,create:URL.createObjectURL,revoke:URL.revokeObjectURL};
 const replies=[];let handler=null;
 globalThis.self=globalThis;globalThis.postMessage=message=>replies.push(message);globalThis.addEventListener=(type,listener)=>{if(type==='message')handler=listener};
 // Node cannot import blob: URLs; the same source goes through a data: URL instead.
 globalThis.Blob=class extends saved.Blob{constructor(parts,options){super(parts,options);this.source=parts.join('')}};
 URL.createObjectURL=blob=>'data:text/javascript,'+encodeURIComponent(blob.source);URL.revokeObjectURL=()=>{};
 const restore=()=>{globalThis.self=saved.self;globalThis.postMessage=saved.postMessage;globalThis.addEventListener=saved.addEventListener;globalThis.Blob=saved.Blob;URL.createObjectURL=saved.create;URL.revokeObjectURL=saved.revoke};
 scriptWorkerMain();assert.deepEqual(replies.shift(),{ready:true});
 const sandbox=new IsolatedWebScripts();sandbox.ctx=ctx;
 sandbox.entries=scripts.map(([entity,source])=>{const component={scriptId:'s'+entity.id,language:'javascript',source,enabled:true,values:{}};entity.webScripts=[component];return {entity,component,entityIndex:ctx.entities.indexOf(entity),source}});
 let id=0;
 const send=async(type,payload)=>{await handler({data:{id:++id,type,payload}});const reply=replies.shift();assert.equal(reply.ok,true,reply.error);return reply};
 const payload=sandbox.snapshot();payload.scripts=sandbox.entries.map((e,index)=>({index,entityIndex:e.entityIndex,source:e.source,enabled:true,values:{},fields:{},started:false,awakened:false}));
 sandbox.apply(await send('prepare',payload));
 return {sandbox,restore,async frame(dt=.05){const reply=await send('update',sandbox.snapshot(dt));validateScriptReply(reply,sandbox.entries);sandbox.dt=dt;sandbox.apply(reply);return reply},errors:()=>sandbox.entries.map(e=>e.component.runtime?.error||'')};
}
let nextId=1;
const thing=(name,x,y,extra={})=>({id:nextId++,name,type:'object',x,y,w:32,h:32,depth3d:32,elevation3d:0,...extra});
const stats=(health=100,max=100)=>({maxHealth:max,health,maxStamina:100,stamina:100,staminaRegen:14});

test('sandboxed script: FPS reads are right from the first frame, commands reach the player',async()=>{
 fps.resetFpsExtension();
 const player=thing('Hero',0,0,{type:'character',playable3d:true,controller3d:{},stats:stats(),fpsWeapon:fps.defaultFpsWeapon(),fpsLoadout:fps.defaultFpsLoadout()});
 const model=thing('Model',900,900,{enabled:false,stats:stats(40,40),ai:{enabled:true}}),spawner=thing('Waves',0,-500,{fpsWaveSpawner:{...fps.defaultFpsWaveSpawner(),enemyId:model.id,autoStart:false,startDelay:0,waves:'2'}});
 const locker=thing('Locker',300,0);
 const entities=[player,model,spawner,locker],globals={},ctx={mode:'3d',playing:true,entities,globals,keys:new Set(),pressedKeys:new Set(),signal(){},log(){}};
 const game=await workerGame(ctx,[
  // First Update: the weapon is already readable; then give, top up, switch, start the waves.
  [locker,'export const fields={seen:-1,frames:0};export function Start(ctx){ctx.fields.seen=ctx.FPS.Ammo();ctx.Set("firstAmmo",ctx.FPS.Ammo());ctx.Set("firstWeapon",ctx.FPS.Weapon());ctx.FPS.GiveWeapon("smg");ctx.FPS.StartWaves()}'
   +'export function Update(ctx){ctx.fields.frames++;if(ctx.fields.frames===2){ctx.Set("held",ctx.FPS.Weapon());ctx.Set("has",ctx.FPS.HasWeapon("smg")?1:0);ctx.FPS.AddAmmo(25);ctx.Set("reserveNow",ctx.FPS.Reserve());ctx.FPS.SwitchWeapon(1)}if(ctx.fields.frames===4){ctx.Set("slot",ctx.FPS.Slot());ctx.Set("wave",ctx.FPS.Wave());ctx.Set("left",ctx.FPS.EnemiesLeft())}}'],
  // Wrong calls fail in their own script, with a clear message, and send nothing.
  [spawner,'export function Start(ctx){ctx.FPS.GiveWeapon("laser")}']]);
 try{
  for(let i=0;i<5;i++){await game.frame();fps.updateFpsExtension(.05,{...ctx,player,allocateId:()=>Math.max(...entities.map(o=>o.id))+1},{globals})}
  assert.equal(globals.firstAmmo,30,'no « unarmed » on the first frame');assert.equal(globals.firstWeapon,'assaultRifle');
  assert.equal(globals.held,'smg','the new weapon is in hand on the next frame');assert.equal(globals.has,1);
  assert.equal(globals.reserveNow,160+25,'a read after AddAmmo in the same frame already counts it');
  assert.equal(fps.fpsLoadoutOf(player).slots[3].state.reserve,185);assert.equal(globals.slot,1);assert.equal(fps.fpsLoadoutOf(player).active,0);
  assert.equal(globals.wave,1,'FPS.StartWaves from the sandbox started the spawner');assert.equal(globals.left,2);
  const errors=game.errors();assert.equal(errors[0],'');assert.match(errors[1],/FPS\.GiveWeapon attend une arme entre guillemets/);
 }finally{game.restore();fps.resetFpsExtension()}
 // Without a weapon: reads give neutral values, commands are refused in the script.
 const walker=thing('Walker',0,0,{playable3d:true,controller3d:{}}),sign=thing('Sign',50,0),g2={};
 const calm=await workerGame({mode:'3d',playing:true,entities:[walker,sign],globals:g2,keys:new Set(),pressedKeys:new Set(),signal(){},log(){}},
  [[sign,'export function Start(ctx){ctx.Set("ammo",ctx.FPS.Ammo());ctx.Set("count",ctx.FPS.Weapons());ctx.Set("name",ctx.FPS.Weapon()===""?1:0);ctx.Set("wave",ctx.FPS.Wave())}'],
   [walker,'export function Start(ctx){ctx.FPS.Reload()}']]);
 try{await calm.frame();assert.deepEqual([g2.ammo,g2.count,g2.name,g2.wave],[0,0,1,0]);assert.equal(g2.fps_ammo,undefined,'nothing published without a weapon');
  assert.equal(calm.errors()[0],'');assert.match(calm.errors()[1],/FPS\.Reload : le joueur ne porte pas d’arme/);
 }finally{calm.restore()}
});

test('sandboxed script: RTS reads use the real team and the real production queue',async()=>{
 rts.resetRtsEconomy();
 const template=thing('T',-300,0,{enabled:false,tacticalUnit:defaultTacticalUnit()});
 // A team that is neither « player » nor « enemy »: the worker must read the same stock as the engine.
 const barracks=thing('Barracks',300,0,{team:'blue',w:96,h:96,stats:stats(300,300),rtsProduction:{...rts.defaultRtsProduction(),unitSourceId:template.id,buildTime:5}});
 const entities=[template,barracks],globals={rts_blue_gold:120,rts_player_gold:7},ctx={mode:'2d',playing:true,entities,globals,keys:new Set(),pressedKeys:new Set(),signal(){},log(){}};
 const game=await workerGame(ctx,[[barracks,'export const fields={frames:0};export function Update(ctx){ctx.fields.frames++;if(ctx.fields.frames===1){ctx.Set("team",ctx.RTS.Team());ctx.Set("stock",ctx.RTS.Stock("gold"));ctx.RTS.Train(2)}if(ctx.fields.frames===3){ctx.Set("queue",ctx.RTS.Queue());ctx.Set("progress",ctx.RTS.Progress()>0?1:0)}}']]);
 try{
  for(let i=0;i<4;i++){await game.frame();rts.updateRtsEconomy(.05,{...ctx,allocateId:()=>Math.max(...entities.map(o=>o.id))+1},{globals})}
  assert.equal(globals.team,'blue');assert.equal(globals.stock,120,'the stock of its own team');
  assert.equal(globals.queue,2,'RTS.Queue reads the queue of the building');assert.equal(globals.progress,1,'RTS.Progress follows the unit in production');
  assert.deepEqual(game.errors(),['']);
 }finally{game.restore();rts.resetRtsEconomy()}
});

test('sandboxed script: technologies and construction, and a refused command stops only its own script',async()=>{
 const build=await import('../js/core/rts-build.js'),tech=await import('../js/core/rts-tech.js'),{updateRtsOrders}=await import('../js/core/rts-orders.js');
 rts.resetRtsEconomy();build.resetRtsBuild();tech.resetRtsTech();
 const hq=thing('HQ',0,0,{team:'blue',w:96,h:96,stats:stats(300,300),rtsHeadquarters:{...rts.defaultRtsHeadquarters(),startResources:'gold:400'}});
 const mason=thing('Mason',200,200,{team:'blue',type:'character',stats:stats(40,40),rtsBuilder:build.defaultRtsBuilder()}),soldier=thing('Soldier',100,300,{team:'blue',type:'character',stats:stats(80,80),tacticalUnit:defaultTacticalUnit()}),ally=thing('Ally',160,300,{team:'blue',type:'character',stats:stats(80,80),tacticalUnit:defaultTacticalUnit()});
 const depot=thing('Modèle · Dépôt',-900,-900,{team:'blue',enabled:false,w:96,h:96,stats:stats(200,200),rtsDepot:rts.defaultRtsDepot(),rtsBuildable:{...build.defaultRtsBuildable(),label:'Dépôt',cost:60,buildTime:.4}});
 const arms=thing('Tech',0,-300,{team:'blue',rtsTech:{...tech.defaultRtsTech(),name:'Armes I',cost:100,researchTime:.2,effect:'damage',amount:100}}),other=thing('Tech',0,-360,{team:'red',rtsTech:{...tech.defaultRtsTech(),name:'Secret'}});
 const entities=[hq,mason,soldier,ally,depot,arms,other],globals={},ctx={mode:'2d',playing:true,entities,globals,keys:new Set(),pressedKeys:new Set(),signal(){},log(){},allocateId:()=>Math.max(...entities.map(o=>o.id))+1};
 const game=await workerGame(ctx,[
  // The mason: asks for the research, then builds a depot once it is acquired, and reports what it reads.
  [mason,'export const fields={frames:0,asked:false};export function Update(ctx){const f=ctx.fields;f.frames++;if(f.frames===2){ctx.Set("before",ctx.RTS.HasTech("Armes I")?1:0);ctx.RTS.Research("Armes I")}if(f.frames===4)ctx.Set("half",ctx.RTS.ResearchProgress("Armes I")>0?1:0);'
   +'if(!f.asked&&ctx.RTS.HasTech("Armes I")){f.asked=true;ctx.RTS.Build('+depot.id+',400,400)}if(f.asked)ctx.Set("building",ctx.RTS.IsBuilding()?1:0)}'],
  // Refused in the worker, before anything is sent: unknown technology, technology of another team, not a builder.
  [soldier,'export function Start(ctx){ctx.RTS.Research("Secret")}'],
  [hq,'export function Start(ctx){ctx.RTS.Build('+depot.id+',900,900)}'],
  // Refused by the game when applied (an ally cannot be attacked): the error is this script’s, the others go on.
  [ally,'export const fields={frames:0};export function Update(ctx){ctx.fields.frames++;if(ctx.fields.frames===1)ctx.RTS.Attack('+soldier.id+');ctx.Set("allyFrames",ctx.fields.frames)}']]);
 try{
  let site=null;
  for(let i=0;i<90;i++){
   await game.frame();updateRtsOrders(entities,.05,true,{mode:'2d'});rts.updateRtsEconomy(.05,ctx,{globals});build.updateRtsBuild(.05,ctx,{globals});tech.updateRtsTech(.05,ctx,{globals});
   site??=entities.find(o=>o.rtsConstruction)||null;
  }
  assert.equal(globals.before,0);assert.equal(globals.half,1,'RTS.ResearchProgress follows the research');assert.equal(arms.rtsTech.status,'done');assert.equal(globals.rts_blue_tech_armes_i,1);
  assert.equal(soldier.tacticalUnit.damage,18,'the technology asked from the sandbox was applied');
  assert.ok(site,'RTS.Build from the sandbox placed the depot');assert.equal(rts.rtsTeamOf(site),'blue');assert.equal(globals.rts_blue_gold,400-100-60);
  assert.equal(rts.rtsBuilt(site),true,'and the mason built it');assert.equal(globals.building,0,'RTS.IsBuilding is false again once it is finished');
  const errors=game.errors();
  assert.equal(errors[0],'');assert.match(errors[1],/RTS\.Research : technologie « Secret » introuvable dans l’équipe blue/);assert.match(errors[2],/RTS\.Build : composant « RTS · Bâtisseur » requis/);
  assert.match(errors[3],/RTS\.Attack : cible refusée/,'the refusal is reported on the script that asked');
  assert.equal(game.sandbox.failure??null,null,'the sandbox itself did not fail');assert.ok(globals.allyFrames>=30,'that script keeps running: '+globals.allyFrames);
 }finally{game.restore();rts.resetRtsEconomy();build.resetRtsBuild();tech.resetRtsTech()}
});
