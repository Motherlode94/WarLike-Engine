import assert from 'node:assert/strict';
import {nativeFixture,runNativeAcceptance} from './native-gameplay-browser.mjs';
const fixture=mode=>{const f=nativeFixture(mode);f.requireBlank=true;f.entities=f.entities.filter(o=>o.id!==10);f.entities.push({id:40,name:'Logique de scène sans joueur',type:'object',x:160,y:0,w:32,h:32,collision3d:false,unknownLegacyComponent:{keep:42},sequences:[{enabled:true,event:'start',instructions:[{type:'setVariable',key:'sceneStarted',value:42}]},{enabled:true,event:'interval',interval:.1,instructions:[{type:'addVariable',key:'sceneTicks',value:1}]}]});return f;};
await runNativeAcceptance('authored-scene',fixture,async(page,mode,exported)=>{
 await page.evaluate(async()=>window.__sceneGlobals=(await import('/js/core/logic-sequences.js')).sequenceRuntime.globals);await page.waitForFunction(()=>window.__sceneGlobals.sceneStarted===42&&window.__sceneGlobals.sceneTicks>=2);
 const ids=await page.evaluate(()=>window.__nativeState.entities.map(o=>o.id).sort((a,b)=>a-b));assert.deepEqual(ids,mode==='3d'?[1,2,3,40,9000]:[40,9000]);assert.equal(await page.evaluate(()=>window.__nativeState.entities.some(o=>o.type==='player'||o.type==='character'||o.playable3d===true)),false);assert.equal(await page.evaluate(()=>window.__nativeState.nextId),exported?9001:10000);
});
