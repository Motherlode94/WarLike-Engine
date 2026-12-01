import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import ts from 'typescript';
import {nativeFixture,runNativeAcceptance} from './native-gameplay-browser.mjs';
import {defaultStats} from '../js/core/gameplay-components.js';
const war=await readFile(new URL('../examples/combat/Combat.wls',import.meta.url),'utf8'),js=await readFile(new URL('../examples/combat/Combat.js',import.meta.url),'utf8'),typed=await readFile(new URL('../examples/combat/Combat.ts',import.meta.url),'utf8');
const fixture=mode=>{
 const f=nativeFixture(mode),player=f.entities.find(e=>e.id===10);player.rotation=270;if(player.controller3d)player.controller3d.facingMode='locked';player.team=1;
 for(let i=0;i<3;i++){
  const actor=i?{id:10+i,name:i===1?'Script JavaScript':'Script TypeScript',type:'character',x:0,y:i*180,w:24,h:64,depth3d:24,elevation3d:.25,rotation:270,team:1,stats:defaultStats()}:player;
  if(i===0)actor.warScripts=[{scriptId:'combat-wls',name:'Combat.wls',source:war,enabled:true,values:{targetId:20,damage:15}}];
  if(i===1)actor.webScripts=[{scriptId:'combat-js',name:'Combat.js',language:'javascript',source:js,enabled:true,values:{targetId:21,damage:15}}];
  if(i===2){f.project.scripts=[{id:'combat-ts',name:'Combat.ts',language:'typescript',source:typed,revision:1,compiledFrom:typed,compiledSource:ts.transpileModule(typed,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText}];actor.webScripts=[{scriptId:'combat-ts',enabled:true,values:{targetId:22,damage:15}}];}
  if(i)f.entities.push(actor);f.entities.push({id:20+i,name:'Cible '+i,type:'character',x:70,y:i*180,w:24,h:64,depth3d:24,elevation3d:.25,team:2,stats:defaultStats()});
 }return f;
};
await runNativeAcceptance('combat-scripts',fixture,async(page,mode)=>{
 await page.keyboard.down('f');await page.waitForFunction(()=>[20,21,22].every(id=>window.__nativeState.entities.find(e=>e.id===id).stats.health===85));await page.waitForTimeout(700);assert.deepEqual(await page.evaluate(()=>[20,21,22].map(id=>window.__nativeState.entities.find(e=>e.id===id).stats.health)),[85,85,85]);await page.keyboard.up('f');
 for(const [key,health] of [['v',70],['b',55]]){await page.waitForFunction(()=>[10,11,12].every(id=>window.__nativeState.entities.find(e=>e.id===id).combatState.cooldown===0));await page.keyboard.press(key);await page.waitForFunction(h=>[20,21,22].every(id=>window.__nativeState.entities.find(e=>e.id===id).stats.health===h),health).catch(async error=>{console.error(JSON.stringify(await page.evaluate(()=>window.__nativeState.entities.filter(e=>[10,11,12,20,21,22].includes(e.id)).map(e=>({id:e.id,health:e.stats.health,combat:e.combatState,aim:e.combatScriptAimId,position:[e.x,e.y,e.elevation3d]})))));throw error})}
 assert.deepEqual(await page.evaluate(()=>[10,11,12].map(id=>{const p=window.__nativeState.entities.find(e=>e.id===id);return [p.combat,p.combatState.ammo,p.combatState.lastDamage]})),[[undefined,11,15],[undefined,11,15],[undefined,11,15]]);
 if(mode==='2d')assert.equal(await page.evaluate(async()=>(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/gameplay.js'):import('/js/core/gameplay.js'))).game.projectiles.length),0,'the script replaces legacy automatic F firing');
});
