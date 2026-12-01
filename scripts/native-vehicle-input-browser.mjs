import assert from 'node:assert/strict';
import {nativeFixture} from './native-gameplay-browser.mjs';
import {defaultInputActions} from '../js/core/input-actions.js';
import {defaultVehicleController} from '../js/core/vehicle-controller.js';
export function vehicleFixture(mode,remapped){
 const f=nativeFixture(mode),p=f.entities.find(o=>o.id===10);
 if(remapped)p.inputActions={...defaultInputActions(),replaceDefaults:true,interact:'u',forward:'i',handbrake:'h'};
 f.entities.push({id:20,name:'Voiture native',type:'object',x:70,y:0,w:100,h:45,depth3d:60,elevation3d:.25,rotation:0,vehicleController:defaultVehicleController(),collision3d:true});return f;
}
export async function verifyVehicleInput(page,mode,remapped){
 await page.evaluate(async mode=>{window.__drive=(await (spec=>globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__(spec):import(spec))(mode==='2d'?'/js/core/vehicle.js':'/js/core/vehicle-3d.js'))[mode==='2d'?'driving':'driving3d'];},mode);
 const enter=remapped?'u':'e',forward=remapped?'i':'w';
 await page.keyboard.down(enter);await page.waitForFunction(()=>window.__drive.vehicleId===20);await page.waitForTimeout(150);assert.equal(await page.evaluate(()=>window.__drive.vehicleId),20);await page.keyboard.up(enter);
 const initial=await page.evaluate(()=>window.__nativeState.entities.find(o=>o.id===20).y);await page.keyboard.down(forward);await page.waitForFunction(y=>window.__nativeState.entities.find(o=>o.id===20).y<y-15,initial);await page.keyboard.up(forward);
 await page.keyboard.down(remapped?'h':'Space');const speed=await page.evaluate(()=>window.__drive.speed);await page.waitForFunction(speed=>Math.abs(window.__drive.speed)<Math.abs(speed)*.5,speed);await page.keyboard.up(remapped?'h':'Space');
 await page.keyboard.press(enter);await page.waitForFunction(()=>window.__drive.vehicleId===null&&!window.__nativeState.entities.find(o=>o.id===10)._hiddenInVehicle);assert.equal(await page.evaluate(()=>window.__nativeState.entities.find(o=>o.id===20).inputActions),undefined);
}
