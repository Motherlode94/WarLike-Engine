import assert from 'node:assert/strict';
import {nativeFixture,runNativeAcceptance} from './native-gameplay-browser.mjs';
import {defaultInputActions} from '../js/core/input-actions.js';
const fixture=mode=>{const f=nativeFixture(mode),p=f.entities.find(o=>o.id===10);p.inputActions=defaultInputActions();p.sequences=[{enabled:true,event:'actionHeld',key:'jump',instructions:[{type:'setVariable',key:'jump',value:1}]},{enabled:true,event:'actionUp',key:'jump',instructions:[{type:'setVariable',key:'jump',value:0}]}];return f;};
const verify=async(page,mode)=>{
 await page.evaluate(async()=>window.__inputRuntime=(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/logic-sequences.js'):import('/js/core/logic-sequences.js'))).sequenceRuntime);
 await page.keyboard.down('k');await page.waitForFunction(()=>window.__inputRuntime.globals.jump===1);await page.keyboard.up('k');
 const data=await page.evaluate(async()=>{const p=window.__nativeState.entities.find(o=>o.id===10),{inputActionPressed}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/input-actions.js'):import('/js/core/input-actions.js'));return {binding:p.inputActions.jump,custom:p.inputActions.customActions,works:inputActionPressed(p,'useItem',['v'])}});assert.equal(data.binding,'k');assert.equal(data.custom.useItem,'v');assert(data.works);
};
verify.beforePlay=async(page,mode,exported)=>{
 if(exported)return;
 await page.evaluate(async()=>{const {state,notify}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'));state.selected=[10];notify()});
 const card=page.locator('[data-component-key="inputActions"]');if(await card.getAttribute('open')===null)await card.locator('summary').click();
 await page.getByRole('textbox',{name:'Nouvelle action',exact:true}).fill('use');await page.getByRole('textbox',{name:'Touches de la nouvelle action',exact:true}).fill('v');await page.getByRole('button',{name:'Ajouter l’action',exact:true}).click();
 if(await card.getAttribute('open')===null)await card.locator('summary').click();await page.getByRole('textbox',{name:'Nom de l’action use',exact:true}).fill('useItem');await page.getByRole('button',{name:'Enregistrer use',exact:true}).click();
 if(await card.getAttribute('open')===null)await card.locator('summary').click();await page.getByRole('textbox',{name:'Sauter',exact:true}).fill('k');await page.getByRole('textbox',{name:'Sauter',exact:true}).press('Tab');
};
await runNativeAcceptance('custom-input',fixture,verify);
