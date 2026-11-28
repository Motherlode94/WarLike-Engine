import assert from 'node:assert/strict';
import {nativeFixture,runNativeAcceptance} from './native-gameplay-browser.mjs';
import {defaultCombat} from '../js/core/combat-runtime.js';
import {defaultStats} from '../js/core/gameplay-components.js';
const fixture=mode=>{const f=nativeFixture(mode),p=f.entities.find(e=>e.id===10);p.rotation=270;if(p.controller3d)p.controller3d.facingMode='locked';p.team=1;p.combat={...defaultCombat('magic'),manaCost:100,manaRegen:0};if(mode==='3d')Object.assign(f.entities.find(e=>e.sceneCamera3d).sceneCamera3d,{mode:'firstPerson',targetId:10});f.entities.push({id:20,name:'Cible magique',type:'character',x:120,y:0,w:24,h:64,depth3d:24,elevation3d:.25,team:2,stats:defaultStats(),combatDefense:{enabled:true,physicalResistance:0,magicResistance:50}});return f};
const verify=async(page,mode)=>{
 await page.keyboard.press('f');await page.waitForFunction(()=>window.__nativeState.entities.find(o=>o.id===20).stats.health===82);assert.equal(await page.evaluate(()=>window.__nativeState.entities.find(o=>o.id===10).combatState.mana),0);await page.waitForFunction(()=>window.__nativeState.entities.find(o=>o.id===10).combatState.cooldown===0);await page.keyboard.press('f');await page.waitForTimeout(350);assert.equal(await page.evaluate(()=>window.__nativeState.entities.find(o=>o.id===20).stats.health),82,'no mana: no second cast');
 await page.evaluate(()=>{const p=window.__nativeState.entities.find(o=>o.id===10);p.combatState.mana=100;p.combat.spell='nova';window.__nativeState.entities.push({id:88,name:'Couverture',type:'object',x:60,y:-10,w:1,h:120,depth3d:100,elevation3d:0})});await page.keyboard.press('f');await page.waitForFunction(()=>window.__nativeState.entities.find(o=>o.id===10).combatState.mana===0);await page.waitForTimeout(350);assert.equal(await page.evaluate(()=>window.__nativeState.entities.find(o=>o.id===20).stats.health),82,'cover blocks a nova too');
};
await runNativeAcceptance('combat-magic',fixture,verify);
