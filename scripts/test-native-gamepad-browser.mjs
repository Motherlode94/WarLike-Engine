import assert from 'node:assert/strict';
import {nativeFixture,runNativeAcceptance} from './native-gameplay-browser.mjs';
import {createGameInputProfile} from '../js/core/input-actions.js';
const fixture=mode=>{
 const f=nativeFixture(mode),p=f.entities.find(o=>o.id===10);p.inputActions=createGameInputProfile('slime','gamepad');
 // The input actions are read by Blueprint « Input Action » events: no premade character controller.
 p.sequences=[{enabled:true,event:'actionHeld',key:'right',instructions:[{type:'setVariable',key:'right',value:1}]},{enabled:true,event:'actionUp',key:'right',instructions:[{type:'setVariable',key:'right',value:0}]},{enabled:true,event:'actionHeld',key:'jump',instructions:[{type:'setVariable',key:'jump',value:1}]},{enabled:true,event:'actionUp',key:'jump',instructions:[{type:'setVariable',key:'jump',value:0}]}];return f;
};
const verify=async(page,mode)=>{
 await page.evaluate(()=>{window.__virtualPad={index:0,connected:true,axes:[.8,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>window.__virtualPad?[window.__virtualPad]:[]});});
 await page.evaluate(async()=>window.__gamepadRuntime=(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/logic-sequences.js'):import('/js/core/logic-sequences.js'))).sequenceRuntime);
 await page.waitForFunction(()=>window.__gamepadRuntime.globals.right===1);
 await page.evaluate(()=>{window.__virtualPad.axes[0]=0;window.__virtualPad.buttons[0]={pressed:true,value:1}});
 await page.waitForFunction(()=>window.__gamepadRuntime.globals.jump===1&&window.__gamepadRuntime.globals.right===0);
 await page.keyboard.down('k');await page.evaluate(()=>window.__virtualPad=null);await page.waitForFunction(()=>![...window.__nativeState.keys].some(key=>key.startsWith('gamepad')));assert(await page.evaluate(()=>window.__nativeState.keys.has('k')));await page.keyboard.up('k');
};
verify.beforePlay=async page=>{await page.evaluate(()=>{window.__virtualPad=null;Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>window.__virtualPad?[window.__virtualPad]:[]});});};
await runNativeAcceptance('gamepad',fixture,verify);
