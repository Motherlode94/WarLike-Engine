import assert from 'node:assert/strict';
import {nativeFixture,runNativeAcceptance} from './native-gameplay-browser.mjs';
const behaviorKeys=['team','aiFaction','threatIntel','playable3d','controller2d','controller3d','vehicleConfig','vehicleController','groundVehiclePhysics','aircraftPhysics','stats','inventory','ai','weaponSystem','weaponDamage','elementEnabled','buildState','houseDoorOpen','hp','behavior'];
const verify=async(page,mode)=>{
 const snapshot=()=>page.evaluate(keys=>window.__nativeState.entities.filter(o=>o.name.startsWith('Raw ')).map(o=>({id:o.id,x:o.x,y:o.y,elevation3d:o.elevation3d,rotation:o.rotation,behavior:Object.fromEntries(keys.filter(k=>Object.hasOwn(o,k)).map(k=>[k,o[k]]))})),behaviorKeys);
 const before=await snapshot();assert(before.length>=5);for(const model of before)assert.deepEqual(model.behavior,{});
 await page.locator(mode==='3d'?'#canvas3d':'#canvas').focus();await page.keyboard.down('w');await page.keyboard.press('f');await page.keyboard.press('e');await page.keyboard.press('Space');
 await page.evaluate(()=>window.__inertCheckAt=performance.now()+350);await page.waitForFunction(()=>performance.now()>=window.__inertCheckAt);await page.keyboard.up('w');assert.deepEqual(await snapshot(),before,'Raw models stay inert without an authored behavior');
};
verify.beforePlay=async(page,mode,exported)=>{
 if(exported)return;
 const result=await page.evaluate(async({mode,keys})=>{
  const {state,notify}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'));state.entities=state.entities.filter(o=>o.id!==10);const raw=[];
  if(mode==='3d'){
   const {assets3d,prefab3d}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/assets/catalog-3d.js'):import('/js/assets/catalog-3d.js'));
   for(const category of [...new Set(assets3d.map(a=>a.category))]){const asset=assets3d.find(a=>a.category===category);if(!asset)continue;const o=prefab3d(asset.id,state.nextId++,100+raw.length*150,0);state.entities.push(o);raw.push(o)}
  }else{
   const {catalog}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/assets/catalog.js'):import('/js/assets/catalog.js'));const {addPrefab}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/scene.js'):import('/js/core/scene.js'));
   for(const category of ['Characters','Monsters','Vehicles','Weapons','Buildings','Elements','Props']){addPrefab(catalog.find(a=>a.category===category).id);raw.push(state.entities.at(-1))}
  }
  for(const o of raw){o.name='Raw '+o.name;const before=JSON.stringify(o);state.selected=[o.id];notify();await new Promise(requestAnimationFrame);if(JSON.stringify(o)!==before)throw Error('Inspector modified '+o.name);for(const key of keys)if(Object.hasOwn(o,key))throw Error('Implicit '+key+' on '+o.name)}
  state.selected=[];notify();return raw.length;
 },{mode,keys:behaviorKeys});assert(result>=5);
};
await runNativeAcceptance('unconfigured-models',mode=>({...nativeFixture(mode),requireBlank:true}),verify);
