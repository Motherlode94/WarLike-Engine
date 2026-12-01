import assert from 'node:assert/strict';
import {nativeFixture,runNativeAcceptance} from './native-gameplay-browser.mjs';
const fixture=mode=>{const f=nativeFixture(mode),p=f.entities.find(o=>o.id===10);p.inputActions={enabled:true,customActions:{use:'v,k'}};p.sequence={enabled:true,event:'keyDown',key:'v',instructions:[{type:'addVariable',key:'down',value:1}]};p.sequences=['actionHeld','actionUp'].map(event=>({enabled:true,event,key:'use',instructions:[{type:'addVariable',key:event,value:1}]}));return f;};
const verify=async page=>{
 await page.evaluate(async()=>window.__actions=(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/logic-sequences.js'):import('/js/core/logic-sequences.js'))).sequenceRuntime.globals);
 await page.locator('[id^="canvas"]').first().focus();await page.keyboard.down('v');await page.waitForFunction(()=>window.__actions.down===1&&window.__actions.actionHeld>2);await page.keyboard.down('k');await page.keyboard.up('v');const held=await page.evaluate(()=>window.__actions.actionHeld);await page.waitForFunction(n=>window.__actions.actionHeld>n+2,held);assert.equal(await page.evaluate(()=>window.__actions.down),1);assert.equal(await page.evaluate(()=>window.__actions.actionUp),undefined);
 await page.keyboard.up('k');await page.waitForFunction(()=>window.__actions.actionUp===1);await page.keyboard.press('v');await page.waitForFunction(()=>window.__actions.down===2&&window.__actions.actionUp===2);
};
verify.beforePlay=async(page,mode,exported)=>{
 if(exported)return;await page.evaluate(async()=>{const {state,notify}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'));state.selected=[10];notify()});
 const extensions=page.locator('.inspector-extensions-toggle');if(await extensions.count()&&await extensions.getAttribute('aria-expanded')==='false')await extensions.click();
 const card=page.locator('.sequence-editor').first();if(await card.getAttribute('open')===null)await card.locator(':scope>summary').click();await card.getByRole('combobox',{name:'Événement',exact:true}).selectOption('actionDown');
 const key=page.getByRole('textbox',{name:'Nom de l’action · Input Actions de cet objet',exact:true}).first();await key.fill('use');await key.press('Tab');
};
await runNativeAcceptance('blueprint-actions',fixture,verify);
