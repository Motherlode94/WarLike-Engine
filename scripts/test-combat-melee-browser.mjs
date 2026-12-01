import assert from 'node:assert/strict';
import {nativeFixture,runNativeAcceptance} from './native-gameplay-browser.mjs';
import {defaultCombat} from '../js/core/combat-runtime.js';
import {defaultStats} from '../js/core/gameplay-components.js';
const fixture=mode=>{const f=nativeFixture(mode),p=f.entities.find(e=>e.id===10);p.rotation=270;if(p.controller3d)p.controller3d.facingMode='locked';p.team=1;p.combat=defaultCombat();f.entities.push({id:20,name:'Cible',type:'character',x:70,y:0,w:24,h:64,depth3d:24,elevation3d:.25,team:2,stats:defaultStats()});return f};
const verify=async(page,mode)=>{
 await page.keyboard.down('f');await page.waitForFunction(()=>window.__nativeState.entities.find(o=>o.id===20).stats.health===70);await page.waitForTimeout(650);assert.equal(await page.evaluate(()=>window.__nativeState.entities.find(o=>o.id===20).stats.health),70,'one held press causes one melee hit');await page.keyboard.up('f');
 if(mode==='2d')assert.equal(await page.evaluate(async()=>(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/gameplay.js'):import('/js/core/gameplay.js'))).game.projectiles.length),0,'melee does not also fire a legacy bullet');
 await page.evaluate(()=>window.__nativeState.entities.find(o=>o.id===20).x=400);await page.keyboard.press('f');await page.waitForTimeout(400);assert.equal(await page.evaluate(()=>window.__nativeState.entities.find(o=>o.id===20).stats.health),70,'out of range');
};
verify.beforePlay=async(page,mode,exported)=>{if(exported)return;await page.evaluate(async()=>{const {state,notify}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'));state.selected=[10];notify()});const toggle=page.locator('.inspector-extensions-toggle');if(await toggle.count()&&await toggle.getAttribute('aria-expanded')==='false')await toggle.click();const card=page.locator('[data-component-key="combat"]');if(await card.getAttribute('open')===null)await card.locator(':scope>summary').click();await card.getByLabel('Dégâts',{exact:true}).fill('30');await card.getByLabel('Dégâts',{exact:true}).press('Tab')};
await runNativeAcceptance('combat-melee',fixture,verify);
