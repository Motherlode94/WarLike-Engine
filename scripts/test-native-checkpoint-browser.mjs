import assert from 'node:assert/strict';
import {nativeFixture,uiNode,runNativeAcceptance} from './native-gameplay-browser.mjs';
await runNativeAcceptance('checkpoint',mode=>{
 const f=nativeFixture(mode),p=f.entities.find(o=>o.id===10);p.stats.health=40;p.inventory.items=[{id:'key',count:2}];
 p.sequences=[{enabled:true,event:'signal',signal:'check:mark',instructions:[{type:'setCheckpoint'}]},{enabled:true,event:'signal',signal:'check:lose',instructions:[{type:'setPosition',x:200,y:0},{type:'setHealth',value:0},{type:'removeItem',key:'key',value:2},...(mode==='3d'?[{type:'loseGame',value:'Échec de test'}]:[])]}];
 f.entities.push(uiNode(9001,'Marquer le checkpoint','check:mark'),uiNode(9002,'Échec du joueur','check:lose',140));return f;
},async page=>{
 await page.evaluate(async()=>window.__checkpointSession=(await import('/js/core/game-session.js')).gameSession);
 await page.getByRole('button',{name:'Marquer le checkpoint',exact:true}).click();await page.waitForFunction(()=>!!window.__checkpointSession.checkpoint);
 const saved=await page.evaluate(async()=>{const {gameSession}=await import('/js/core/game-session.js');return gameSession.checkpoint?.entities.find(o=>o.id===10)});assert(saved);
 await page.getByRole('button',{name:'Échec du joueur',exact:true}).click();await page.getByRole('button',{name:'Reprendre au checkpoint',exact:true}).waitFor();
 assert.equal(await page.evaluate(()=>window.__nativeState.entities.find(o=>o.id===10).stats.health),0);
 await page.getByRole('button',{name:'Reprendre au checkpoint',exact:true}).click();await page.waitForFunction(()=>window.__nativeState.entities.find(o=>o.id===10).stats.health===40);
 const restored=await page.evaluate(()=>window.__nativeState.entities.find(o=>o.id===10));assert(Math.abs(restored.x-saved.x)<1);assert.equal(restored.inventory.items.find(i=>i.id==='key').count,2);assert.equal(restored.unknownLegacyComponent.keep,42);
 await page.evaluate(()=>document.activeElement?.blur());await page.keyboard.press('Escape');await page.getByRole('button',{name:'Reprendre au checkpoint',exact:true}).click();await page.getByRole('button',{name:'Marquer le checkpoint',exact:true}).waitFor();
});
