import assert from 'node:assert/strict';
import {nativeFixture,runNativeAcceptance} from './native-gameplay-browser.mjs';
import {defaultInputActions} from '../js/core/input-actions.js';
await runNativeAcceptance('remapped-interaction',mode=>{const f=nativeFixture(mode),p=f.entities.find(o=>o.id===10);p.inputActions={...defaultInputActions(),replaceDefaults:true,interact:'u'};f.entities.push({id:20,name:'Coffre à clés',type:'object',x:20,y:0,w:24,h:24,visible:false,collision3d:false,sequence:{enabled:true,event:'interact',key:'e',radius:96,instructions:[{type:'addVariable',key:'used',value:1}]}});return f;},async page=>{
 await page.evaluate(async()=>window.__interactions=(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/logic-sequences.js'):import('/js/core/logic-sequences.js'))).sequenceRuntime);
 await page.keyboard.press('e');const t=await page.evaluate(()=>window.__interactions.time);await page.waitForFunction(t=>window.__interactions.time>t+.05,t);assert.equal(await page.evaluate(()=>window.__interactions.globals.used),undefined);
 await page.keyboard.down('u');await page.waitForFunction(()=>window.__interactions.globals.used===1);const t2=await page.evaluate(()=>window.__interactions.time);await page.waitForFunction(t=>window.__interactions.time>t+.1,t2);assert.equal(await page.evaluate(()=>window.__interactions.globals.used),1);await page.keyboard.up('u');await page.keyboard.press('u');await page.waitForFunction(()=>window.__interactions.globals.used===2);
});
