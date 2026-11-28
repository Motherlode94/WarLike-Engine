import {inventoryCount,inventoryRemove,inventoryAdd,healPlayer} from './gameplay-components.js';
export const questParty=entities=>entities.flatMap(o=>[o,...(Array.isArray(o.survivalCompanions)?o.survivalCompanions:[])]).filter(o=>o&&typeof o==='object'&&o.adventure);
export const questItemCount=(entities,key)=>questParty(entities).reduce((sum,o)=>sum+inventoryCount(o,key),0);
export function consumeQuestItem(entities,key,count=1){
 count=Math.max(1,Math.floor(Number(count)||1));if(questItemCount(entities,key)<count)return false;
 for(const actor of questParty(entities)){const take=Math.min(count,inventoryCount(actor,key));if(take)inventoryRemove(actor,key,take);count-=take;if(!count)break}return true;
}

const validItems=inventory=>!inventory||Array.isArray(inventory.items)&&inventory.items.every(item=>item&&typeof item.id==='string'&&Number.isSafeInteger(item.count)&&item.count>0)&&new Set(inventory.items.map(item=>item.id)).size===inventory.items.length;
export function transferInventoryItem(source,target,id,count=1){
 if(!source||!target||source===target||typeof id!=='string'||!id||!Number.isSafeInteger(count)||count<=0||!validItems(source.inventory)||!validItems(target.inventory)||inventoryCount(source,id)<count)return false;
 const inventory=target.inventory,items=inventory?.items||[],existing=items.find(item=>item.id===id),capacity=inventory?.capacity??16;
 if(!Number.isSafeInteger(capacity)||capacity<0||!existing&&items.length>=capacity||!Number.isSafeInteger((existing?.count||0)+count))return false;
 const before=inventory?structuredClone(inventory):null;
 if(!inventoryAdd(target,id,count))return false;
 if(inventoryRemove(source,id,count))return true;
 if(before)target.inventory=before;else delete target.inventory;return false;
}
export function consumeHealingItem(actor,id,amount){
 if(!actor||!validItems(actor.inventory)||inventoryCount(actor,id)<1||!Number.isFinite(amount)||amount<=0)return false;
 const health=actor.stats?.health??actor.hp??100,max=actor.stats?.maxHealth??Math.max(100,health);
 if(!Number.isFinite(health)||!Number.isFinite(max)||health<=0||health>=max)return false;
 if(!healPlayer(actor,amount))return false;
 inventoryRemove(actor,id,1);return true;
}
