import assert from 'node:assert/strict';
import {nativeFixture,runNativeAcceptance} from './native-gameplay-browser.mjs';
import {createGameInputProfile} from '../js/core/input-actions.js';
const fixture=mode=>{const f=nativeFixture(mode),p=f.entities.find(o=>o.id===10);p.inputActions=createGameInputProfile('slime','gamepad');if(mode==='2d'){p.controller2d.mode='platformer';p.y=36;f.entities.push({id:20,name:'Sol',type:'object',x:-1000,y:100,w:2000,h:32,collision3d:true})}return f;};
const verify=async(page,mode)=>{
 await page.evaluate(async()=>window.__focusSequence=(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/logic-sequences.js'):import('/js/core/logic-sequences.js'))).sequenceRuntime);
 const settle=async()=>{const time=await page.evaluate(()=>window.__focusSequence.time);await page.waitForFunction(t=>window.__focusSequence.time>t+.15,time)};
 const grounded=async()=>{const p=await page.evaluate(()=>{const p=window.__nativeState.entities.find(o=>o.id===10);return {y:p.y,height:p.elevation3d,keys:[...window.__nativeState.keys]}});assert(!p.keys.includes('gamepad0:button0'));if(mode==='2d')assert(p.y>=35);else assert(p.height<=.35)};
 // Playwright emulates focus in headless Chromium. Drive the documented browser
 // lifecycle signals explicitly while retaining the real input/physics/render loop.
 await page.evaluate(()=>{window.__focusActive=false;window.dispatchEvent(new Event('blur'));window.__virtualPad.buttons[0]={pressed:true,value:1}});await settle();await grounded();
 await page.evaluate(()=>{window.__focusActive=true;window.dispatchEvent(new Event('focus'))});await settle();await grounded();
 await page.evaluate(()=>window.__virtualPad.buttons[0]={pressed:false,value:0});await settle();
 // No render frame occurs between hide and show: a resumed held button must
 // still be muted, including a press that happened while the loop was suspended.
 await page.evaluate(()=>{window.__focusHidden=true;window.__focusActive=false;document.dispatchEvent(new Event('visibilitychange'));window.dispatchEvent(new Event('blur'));window.__virtualPad.buttons[0]={pressed:true,value:1};window.__focusHidden=false;window.__focusActive=true;document.dispatchEvent(new Event('visibilitychange'));window.dispatchEvent(new Event('focus'))});await settle();await grounded();
 await page.evaluate(()=>window.__virtualPad.buttons[0]={pressed:false,value:0});await settle();await page.evaluate(()=>window.__virtualPad.buttons[0]={pressed:true,value:1});
 if(mode==='2d')await page.waitForFunction(()=>window.__nativeState.entities.find(o=>o.id===10).y<20);else await page.waitForFunction(()=>window.__nativeState.entities.find(o=>o.id===10).elevation3d>.4);
};
verify.beforePlay=async page=>page.evaluate(()=>{
 window.__focusActive=true;window.__focusHidden=false;
 Object.defineProperty(document,'hasFocus',{configurable:true,value:()=>window.__focusActive});Object.defineProperty(document,'hidden',{configurable:true,get:()=>window.__focusHidden});
 window.__virtualPad={index:0,connected:true,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[window.__virtualPad]});
});
await runNativeAcceptance('gamepad-focus',fixture,verify);
