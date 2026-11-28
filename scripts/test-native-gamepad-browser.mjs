import assert from 'node:assert/strict';
import {nativeFixture,runNativeAcceptance} from './native-gameplay-browser.mjs';
import {createGameInputProfile} from '../js/core/input-actions.js';
const fixture=mode=>{
 const f=nativeFixture(mode),p=f.entities.find(o=>o.id===10);p.inputActions=createGameInputProfile('slime','gamepad');
 if(mode==='2d'){p.controller2d.mode='platformer';p.y=36;f.entities.push({id:20,name:'Sol',type:'object',x:-1000,y:100,w:2000,h:32,collision3d:true});}return f;
};
const verify=async(page,mode)=>{
 await page.evaluate(()=>{window.__virtualPad={index:0,connected:true,axes:[.8,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>window.__virtualPad?[window.__virtualPad]:[]});});
 await page.waitForFunction(()=>window.__nativeState.entities.find(o=>o.id===10).x>20);
 await page.evaluate(()=>{window.__virtualPad.axes[0]=0;window.__virtualPad.buttons[0]={pressed:true,value:1}});
 if(mode==='2d')await page.waitForFunction(()=>window.__nativeState.entities.find(o=>o.id===10).y<20);else await page.waitForFunction(()=>window.__nativeState.entities.find(o=>o.id===10).elevation3d>.4);
 await page.keyboard.down('k');await page.evaluate(()=>window.__virtualPad=null);await page.waitForFunction(()=>![...window.__nativeState.keys].some(key=>key.startsWith('gamepad')));assert(await page.evaluate(()=>window.__nativeState.keys.has('k')));await page.keyboard.up('k');
};
verify.beforePlay=async page=>{await page.evaluate(()=>{window.__virtualPad=null;Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>window.__virtualPad?[window.__virtualPad]:[]});});};
await runNativeAcceptance('gamepad',fixture,verify);
