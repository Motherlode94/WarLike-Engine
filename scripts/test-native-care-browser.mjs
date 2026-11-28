import assert from 'node:assert/strict';
import {nativeFixture,uiNode,runNativeAcceptance} from './native-gameplay-browser.mjs';
await runNativeAcceptance('care',mode=>{
 const f=nativeFixture(mode),p=f.entities.find(o=>o.id===10);p.stats.health=40;p.inventory.items=[{id:'medkit',count:2}];
 p.sequence={enabled:true,event:'signal',signal:'care:use',instructions:[{type:'consumeHealingItem',key:'medkit',value:25}]};
 f.entities.push({id:20,name:'Coffre',type:'object',x:100,y:100,w:24,h:24,collision3d:false,inventory:{capacity:2,items:[{id:'key',count:2}]},sequence:{enabled:true,event:'signal',signal:'care:take',instructions:[{type:'transferItem',targetRole:'player',key:'key',value:1}]}},uiNode(9001,'Se soigner','care:use'),uiNode(9002,'Prendre une clé','care:take',140));return f;
},async page=>{
 await page.getByRole('button',{name:'Se soigner',exact:true}).click();await page.waitForFunction(()=>window.__nativeState.entities.find(o=>o.id===10).stats.health===65);
 assert.equal(await page.evaluate(()=>window.__nativeState.entities.find(o=>o.id===10).inventory.items.find(i=>i.id==='medkit').count),1);
 await page.getByRole('button',{name:'Prendre une clé',exact:true}).click();await page.waitForFunction(()=>window.__nativeState.entities.find(o=>o.id===10).inventory.items.some(i=>i.id==='key'));
 assert.equal(await page.evaluate(()=>window.__nativeState.entities.find(o=>o.id===20).inventory.items[0].count),1);
});
