import assert from 'node:assert/strict';
import {nativeFixture,runNativeAcceptance} from './native-gameplay-browser.mjs';
import {defaultStats} from '../js/core/gameplay-components.js';
import {createGraph} from '../js/core/blueprint-graph.js';
const fixture=mode=>{const f=nativeFixture(mode),p=f.entities.find(e=>e.id===10);p.rotation=270;if(p.controller3d)p.controller3d.facingMode='locked';p.team=1;p.sequences=[['f','combatMelee'],['v','combatFire'],['b','combatCast']].map(([key,type])=>{const sequence={enabled:true,event:'keyDown',key,instructions:[{type,aimId:20,windup:0,damage:15,resultVariable:'combat_'+key}]};sequence.graph=createGraph(sequence);return sequence});f.entities.push({id:20,name:'Cible Blueprint',type:'character',x:70,y:0,w:24,h:64,depth3d:24,elevation3d:.25,team:2,stats:defaultStats()});return f};
await runNativeAcceptance('combat-blueprints',fixture,async(page,mode)=>{
 await page.keyboard.down('f');await page.waitForFunction(()=>window.__nativeState.entities.find(o=>o.id===20).stats.health===85);await page.waitForTimeout(700);assert.equal(await page.evaluate(()=>window.__nativeState.entities.find(o=>o.id===20).stats.health),85);await page.keyboard.up('f');
 for(const [key,health] of [['v',70],['b',55]]){await page.waitForFunction(()=>window.__nativeState.entities.find(o=>o.id===10).combatState.cooldown===0);await page.keyboard.press(key);await page.waitForFunction(h=>window.__nativeState.entities.find(o=>o.id===20).stats.health===h,health)}
 assert.equal(await page.evaluate(()=>window.__nativeState.entities.find(o=>o.id===10).combat),undefined);assert.equal(await page.evaluate(()=>window.__nativeState.entities.find(o=>o.id===10).combatState.ammo),11);if(mode==='2d')assert.equal(await page.evaluate(async()=>(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/gameplay.js'):import('/js/core/gameplay.js'))).game.projectiles.length),0);
});
