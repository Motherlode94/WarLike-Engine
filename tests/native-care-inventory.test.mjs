import test from 'node:test';
import assert from 'node:assert/strict';
import {consumeHealingItem,transferInventoryItem} from '../js/core/quest-inventory.js';
import {healPlayer} from '../js/core/gameplay-components.js';
import {resetSequences,updateSequences,sequenceRuntime} from '../js/core/logic-sequences.js';
const player=()=>({id:1,type:'player',x:0,y:0,w:24,h:48,stats:{health:40,maxHealth:100},inventory:{capacity:2,items:[{id:'medkit',count:2}],equipment:{}}});
test('native Blueprint consumes one healing item and reports success',()=>{
 const p=player(),chest={id:2,x:0,y:0,sequence:{event:'start',instructions:[{type:'consumeHealingItem',targetRole:'player',key:'medkit',value:25}]}};
 resetSequences();updateSequences(.1,{playing:true,entities:[p,chest],player:p});
 assert.equal(p.stats.health,65);assert.equal(p.inventory.items[0].count,1);assert.equal(sequenceRuntime.globals.lastItemActionSucceeded,true);assert.deepEqual(sequenceRuntime.errors,[]);
});
test('native Blueprint transfers actual owner stock into the player inventory',()=>{
 const p=player(),chest={id:2,x:0,y:0,inventory:{capacity:1,items:[{id:'key',count:2}]},sequence:{event:'start',instructions:[{type:'transferItem',targetRole:'player',key:'key',value:1}]}};
 resetSequences();updateSequences(.1,{playing:true,entities:[p,chest],player:p});assert.equal(chest.inventory.items[0].count,1);assert.equal(p.inventory.items.find(x=>x.id==='key').count,1);assert.deepEqual(sequenceRuntime.errors,[]);
});
test('full health, death, empty stock and invalid heal leave every field intact',()=>{
 for(const change of [p=>p.stats.health=100,p=>p.stats.health=0,p=>p.inventory.items=[],p=>p.inventory.items={}]){
  const p=player();change(p);const before=structuredClone(p);assert.equal(consumeHealingItem(p,'medkit',25),false);assert.deepEqual(p,before);
 }
 for(const amount of [0,-1,NaN,Infinity]){const p=player(),before=structuredClone(p);assert.equal(consumeHealingItem(p,'medkit',amount),false);assert.deepEqual(p,before);}
 const legacy={hp:100};assert.equal(healPlayer(legacy,20),false);assert.deepEqual(legacy,{hp:100});
});
test('transfer failures preserve both inventories including equipment and zero capacity',()=>{
 for(const cfg of [{capacity:0,items:[]},{capacity:1,items:[{id:'coin',count:1}]},{items:{}},{items:[{id:'medkit',count:Number.MAX_SAFE_INTEGER}]}]){
  const a=player(),b={inventory:cfg},before=structuredClone([a,b]);assert.equal(transferInventoryItem(a,b,'medkit',1),false);assert.deepEqual([a,b],before);
 }
});
test('transfer clears empty equipped source slot and never duplicates stock',()=>{
 const a={inventory:{capacity:1,items:[{id:'key',count:1}],equipment:{weapon:'key'}}},b={};
 assert.equal(transferInventoryItem(a,b,'key',1),true);assert.equal(a.inventory.equipment.weapon,null);assert.equal(b.inventory.items[0].count,1);
 for(const count of [0,-1,.5,Infinity])assert.equal(transferInventoryItem(a,b,'key',count),false);
 assert.equal(transferInventoryItem(b,b,'key',1),false);
});
