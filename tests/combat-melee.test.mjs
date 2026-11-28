import test from 'node:test';
import assert from 'node:assert/strict';
import {defaultCombat,inspectCombat,combatAttack,tickCombat,resetCombatRuntime} from '../js/core/combat-runtime.js';
import {defaultStats} from '../js/core/gameplay-components.js';
const scene=mode=>{resetCombatRuntime();const a={id:1,type:'player',x:0,y:0,w:24,h:64,depth3d:24,elevation3d:.25,rotation:270,team:1,stats:defaultStats()},b={...a,id:2,type:'character',x:70,team:2,stats:defaultStats()};return {a,b,ctx:{mode,entities:[a,b]},profile:defaultCombat()}};
for(const mode of ['2d','3d']){
 test(mode+' melee consumes stamina once and applies one delayed directional hit',()=>{const {a,b,ctx,profile}=scene(mode);assert.equal(combatAttack(a,ctx,profile).ok,true);assert.equal(a.stats.stamina,90);assert.equal(b.stats.health,100);assert.equal(combatAttack(a,ctx,profile).reason,'cooldown');for(let i=0;i<20;i++)tickCombat(ctx.entities,null,.05,ctx);assert.equal(b.stats.health,75);assert.equal(a.combatState.lastDamage,25)});
 test(mode+' impact rechecks range, cover, enabled/dead targets and facing',()=>{for(const change of [b=>b.x=500,b=>b.enabled=false,b=>b.stats.health=0,b=>b.x=-70,(b,ctx)=>ctx.entities.push({id:3,type:'object',x:40,y:-20,w:5,h:100,depth3d:100,elevation3d:0})]){const {a,b,ctx,profile}=scene(mode);combatAttack(a,ctx,profile);change(b,ctx);tickCombat(ctx.entities,null,.1,ctx);tickCombat(ctx.entities,null,.1,ctx);assert.equal(b.stats.health===0?0:100,b.stats.health)}});
 test(mode+' allies, disabled actors, empty endurance and paused execution are protected',()=>{let {a,b,ctx,profile}=scene(mode);b.team=1;combatAttack(a,ctx,{...profile,windup:0});assert.equal(b.stats.health,100);a.combatState.cooldown=0;a.stats.stamina=0;assert.equal(combatAttack(a,ctx,profile).reason,'stamina');a.stats.stamina=100;assert.equal(combatAttack(a,{...ctx,playing:false},profile).ok,false);a.enabled=false;assert.equal(combatAttack(a,ctx,profile).ok,false)});
}
test('invalid profiles fail without changing authored data; explicit execution needs no Combat component',()=>{const {a,b,ctx,profile}=scene('2d');assert(inspectCombat({...profile,damage:NaN}).length);assert(inspectCombat({...profile,arc:-1}).length);const before=structuredClone(profile);assert.equal(combatAttack(a,ctx,profile).ok,true);assert.equal(a.combat,undefined);assert.deepEqual(profile,before)});


test('an explicitly added Combat component accepts input on its own object without a movement controller or player role',()=>{const {a,b,ctx,profile}=scene('2d');a.type='object';a.combat={...profile,windup:0};tickCombat(ctx.entities,null,.02,{...ctx,keys:new Set(['f']),pressedKeys:new Set(['f'])});assert.equal(b.stats.health,75);assert.equal(a.controller2d,undefined)});
