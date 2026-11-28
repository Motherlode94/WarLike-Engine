import assert from 'node:assert/strict';
import {nativeFixture,uiNode,runNativeAcceptance} from './native-gameplay-browser.mjs';
await runNativeAcceptance('spawn',mode=>{
 const f=nativeFixture(mode),p=f.entities.find(o=>o.id===10),next=nativeFixture(mode);p.stats.health=40;p.inventory.items=[{id:'key',count:3}];
 const np=next.entities.find(o=>o.id===10);if(np.controller3d)np.controller3d.gravity=0;
 next.entities.push({id:40,name:'Point d’entrée',type:'object',spawnPoint:{enabled:true},x:200,y:150,w:24,h:8,elevation3d:2,rotation:90,visible:false,collision3d:false});
 p.sequence={enabled:true,event:'signal',signal:'scene:next',instructions:[{type:'loadScene',value:'next',preserveProgress:true,spawnId:40}]};f.entities.push(uiNode(9001,'Changer de scène','scene:next'));
 f.project.scenes=[{id:'main',name:'Départ',entities:structuredClone(f.entities),camera:f.camera},{id:'next',name:'Arrivée',entities:next.entities,camera:f.camera}];return f;
},async page=>{
 await page.getByRole('button',{name:'Changer de scène',exact:true}).click();await page.waitForFunction(()=>window.__nativeState.entities.some(o=>o.id===40));
 const p=await page.evaluate(()=>window.__nativeState.entities.find(o=>o.id===10));assert.equal(p.x,200);assert.equal(p.y,150);assert.equal(p.elevation3d,2);assert.equal(p.stats.health,40);assert.equal(p.inventory.items[0].count,3);assert.deepEqual(p.unknownLegacyComponent,{keep:42});
});
