import {captureBrowserFrame} from './capture-browser-frame.mjs';
import assert from 'node:assert/strict';
import path from 'node:path';
import {nativeFixture,uiNode,runNativeAcceptance} from './native-gameplay-browser.mjs';
await runNativeAcceptance('checkpoint',mode=>{
 const f=nativeFixture(mode),p=f.entities.find(o=>o.id===10);
 p.stats.health=40;p.inventory.items=[{id:'key',count:2}];
 if(mode==='3d')Object.assign(f.entities.find(o=>o.sceneCamera3d).sceneCamera3d,{mode:'firstPerson',targetId:10});
 const fatal=[{type:'setPosition',x:200,y:0},{type:'setHealth',value:0},{type:'removeItem',key:'key',value:2}];
 p.sequences=[
  {enabled:true,event:'signal',signal:'check:mark',instructions:[{type:'setCheckpoint'}]},
  {enabled:true,event:'signal',signal:'check:lose',instructions:structuredClone(fatal)},
  {enabled:true,event:'keyDown',key:'k',instructions:structuredClone(fatal)}
 ];
 f.entities.push(uiNode(9001,'Marquer le checkpoint','check:mark'),uiNode(9002,'Échec du joueur','check:lose',140));return f;
},async(page,mode,exported)=>{
 await page.evaluate(async()=>{window.__checkpointSession=(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/game-session.js'):import('/js/core/game-session.js'))).gameSession;window.__checkpointRuntime=(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/runtime-session.js'):import('/js/core/runtime-session.js'))).runtimeSession});
 const resume=page.getByRole('button',{name:'Reprendre au checkpoint',exact:true});
 const die=async()=>{
  if(mode==='3d'){
   await page.locator('#canvas3d').click({position:{x:400,y:300}});
   await page.waitForFunction(()=>document.pointerLockElement?.id==='canvas3d'&&document.activeElement?.id==='canvas3d');
   await page.keyboard.press('k');
  }else await page.getByRole('button',{name:'Échec du joueur',exact:true}).click();
  await page.getByRole('dialog',{name:'Menu de la partie',exact:true}).waitFor();
  assert.equal(await page.evaluate(()=>window.__nativeState.entities.find(o=>o.id===10).stats.health),0);
  if(mode==='3d')await page.waitForFunction(()=>!document.pointerLockElement);
  const snapshot=()=>({x:window.__nativeState.entities.find(o=>o.id===10).x,y:window.__nativeState.entities.find(o=>o.id===10).y,time:window.__checkpointSession.elapsed});
  const frozen=await page.evaluate(snapshot);await page.keyboard.down('w');await page.waitForTimeout(200);assert.deepEqual(await page.evaluate(snapshot),frozen);await page.keyboard.up('w');
 };
 // No checkpoint: a real death must still open a working restart menu.
 await die();assert.equal(await resume.count(),0);await page.getByRole('button',{name:'Recommencer',exact:true}).click();
 await page.waitForFunction(()=>window.__nativeState.playing&&window.__checkpointRuntime.phase==='ready'&&window.__nativeState.entities.find(o=>o.id===10).stats.health===40);
 await page.getByRole('button',{name:'Marquer le checkpoint',exact:true}).click();await page.waitForFunction(()=>!!window.__checkpointSession.checkpoint);
 const saved=await page.evaluate(()=>window.__checkpointSession.checkpoint.entities.find(o=>o.id===10));
 await die();await resume.waitFor();
 await captureBrowserFrame(page,path.resolve(import.meta.dirname,'../.validation-tools/native-checkpoint',mode+(exported?'-export':'-editor')+'-defeat.png'));
 await resume.click();await page.waitForFunction(()=>window.__nativeState.entities.find(o=>o.id===10).stats.health===40);
 const restored=await page.evaluate(()=>window.__nativeState.entities.find(o=>o.id===10));assert(Math.abs(restored.x-saved.x)<1);assert.equal(restored.inventory.items.find(i=>i.id==='key').count,2);assert.equal(restored.unknownLegacyComponent.keep,42);
 await page.evaluate(()=>document.activeElement?.blur());await page.keyboard.press('Escape');await resume.click();await page.getByRole('button',{name:'Marquer le checkpoint',exact:true}).waitFor();
});
