import assert from 'node:assert/strict';
import {nativeFixture,runNativeAcceptance} from './native-gameplay-browser.mjs';
import {defaultStats} from '../js/core/gameplay-components.js';
import {defaultCombat} from '../js/core/combat-runtime.js';
import {authoredAiDefaults} from '../js/core/ai-authoring.js';
import {createGraph} from '../js/core/blueprint-graph.js';
const object=(id,x,y,extra={})=>({id,name:'IA '+id,type:'object',x,y,w:24,h:48,depth3d:24,elevation3d:.25,rotation:270,color:'#8db4ce',collision3d:false,...extra});
const fixture=mode=>{
 const f=nativeFixture(mode);f.requireBlank=true;f.entities=f.entities.filter(e=>e.id!==10);
 for(let i=0;i<4;i++){
  const o=object(30+i,0,i*180),target=object(40+i,256,i*180);
  if(i===0)o.ai=authoredAiDefaults();
  if(i===1){o.sequence={enabled:true,event:'start',instructions:[{type:'setAiSpeed',value:128},{type:'followAiTarget',value:41,stoppingDistance:64}]};o.sequence.graph=createGraph(o.sequence);}
  if(i===2)o.warScripts=[{scriptId:'npc-wls',name:'Follow.wls',enabled:true,source:'void Start(){ AI.Set("speed",128); AI.Follow(42,64); } void Update(){ Set("wlsFollowTarget", AI.Get("followTargetId")); }'}];
  if(i===3)o.webScripts=[{scriptId:'npc-js',name:'Follow.js',language:'javascript',enabled:true,source:'export function Start(ctx){ctx.Set("jsInitiallyEnabled",ctx.AI.Get("enabled"));ctx.Set("jsInitialFaction",ctx.AI.Get("faction"));ctx.AI.Set("speed",128);ctx.AI.Follow(43,64)} export function Update(ctx){ctx.Set("jsFollowTarget",ctx.AI.Get("followTargetId"))}'}];
  f.entities.push(o,target);
 }
 f.entities.push(object(50,0,900,{team:2,ai:{...authoredAiDefaults(),behavior:'autonomous',relation:'hostile',speed:0},combat:{...defaultCombat('firearm'),damage:10,cooldown:60,inputEnabled:false}}),object(60,100,900,{team:1,stats:defaultStats()}),object(70,-200,0,{ai:authoredAiDefaults()}),object(71,-400,0,{ai:{enabled:true,speed:0},unknownLegacyComponent:{keep:42}}));
 return f;
};
const verify=async(page,mode)=>{
 await page.evaluate(async()=>window.__aiGlobals=(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/logic-sequences.js'):import('/js/core/logic-sequences.js'))).sequenceRuntime.globals);
 await page.waitForFunction(()=>[30,31,32,33].every(id=>window.__nativeState.entities.find(e=>e.id===id).x>=187));
 await page.waitForFunction(()=>window.__nativeState.entities.find(e=>e.id===60).stats.health===90);
 await page.waitForFunction(()=>window.__aiGlobals?.wlsFollowTarget===42&&window.__aiGlobals?.jsFollowTarget===43&&window.__aiGlobals?.jsInitiallyEnabled===false&&window.__aiGlobals?.jsInitialFaction==='neutral');
 const data=await page.evaluate(()=>({followers:[30,31,32,33].map(id=>{const e=window.__nativeState.entities.find(e=>e.id===id);return {x:e.x,y:e.y,relation:e.ai.relation,target:e.ai.followTargetId,controller:e.controller2d||e.controller3d,player:e.playable3d,stoppingDistance:e.ai.stoppingDistance,speed:e.ai.speed,targetX:window.__nativeState.entities.find(t=>t.id===40+id-30)?.x}}),idle:window.__nativeState.entities.find(e=>e.id===70),enemy:window.__nativeState.entities.find(e=>e.id===50)}));
 for(const [i,e] of data.followers.entries()){assert(Math.abs(e.x-192)<8,JSON.stringify(e));assert(Math.abs(e.y-i*180)<1e-6,'Follower left its lane: '+JSON.stringify(e));assert.equal(e.target,40+i);assert.equal(e.relation,'neutral');assert.equal(e.controller,undefined);assert.equal(e.player,undefined);}
 assert.equal(data.idle.x,-200);assert.equal(data.idle.ai.state,'idle');assert.equal(data.idle.threatIntel,undefined);assert.equal(data.enemy.combatState.lastDamage,10);assert.equal(data.enemy.combatState.ammo,11);
 await page.evaluate(()=>window.__nativeState.entities=window.__nativeState.entities.filter(e=>![40,41,42,43].includes(e.id)));const before=await page.evaluate(()=>[30,31,32,33].map(id=>window.__nativeState.entities.find(e=>e.id===id).x));
 await page.waitForFunction(()=>[30,31,32,33].every(id=>window.__nativeState.entities.find(e=>e.id===id).ai.state==='idle'));assert.deepEqual(await page.evaluate(()=>[30,31,32,33].map(id=>window.__nativeState.entities.find(e=>e.id===id).x)),before,'Missing follow target never redirects control');
};
verify.beforePlay=async(page,mode,exported)=>{
 if(exported)return;
 for(const id of [70,71]){const selected=await page.evaluate(async id=>{const {state,notify}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'));const npc=state.entities.find(e=>e.id===id),before=JSON.stringify(npc);state.selected=[id];notify();await new Promise(requestAnimationFrame);return {before,after:JSON.stringify(npc)}},id);assert.equal(selected.after,selected.before,'Selecting an NPC must preserve its exact authored AI data');}
 await page.evaluate(async()=>{const {state,notify}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'));state.selected=[30];notify()});const toggle=page.locator('.inspector-extensions-toggle');if(await toggle.count()&&await toggle.getAttribute('aria-expanded')==='false')await toggle.click();
 const card=page.locator('#properties .inspector-component').filter({has:page.locator('summary',{hasText:'IA · Perception et navigation'})});if(await card.getAttribute('open')===null)await card.locator(':scope>summary').click();
 await card.getByLabel('Comportement',{exact:true}).selectOption('follow');await card.getByLabel('Objet à suivre (ID)',{exact:true}).fill('40');await card.getByLabel('Objet à suivre (ID)',{exact:true}).press('Tab');await card.getByLabel('Distance d’arrêt (unités)',{exact:true}).fill('64');await card.getByLabel('Distance d’arrêt (unités)',{exact:true}).press('Tab');await card.getByLabel('Vitesse',{exact:true}).fill('128');await card.getByLabel('Vitesse',{exact:true}).press('Tab');
 const configured=await page.evaluate(()=>window.__nativeState.entities.find(e=>e.id===30).ai);assert.equal(configured.stoppingDistance,64,JSON.stringify(configured));assert.equal(configured.speed,128,JSON.stringify(configured));
};
await runNativeAcceptance('ai-authoring',fixture,verify);
