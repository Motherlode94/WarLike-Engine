import assert from 'node:assert/strict';
import ts from 'typescript';
import {nativeFixture,runNativeAcceptance} from './native-gameplay-browser.mjs';
await runNativeAcceptance('script-actions',mode=>{
 const f=nativeFixture(mode),p=f.entities.find(o=>o.id===10);p.inputActions={enabled:true,customActions:{use:'v'}};
 p.warScripts=[{scriptId:'input-wls',name:'Input.wls',enabled:true,source:'Update(){ if(Input.GetActionDown("use")){ Set("wDown",Get("wDown")+1); } if(Input.GetActionUp("use")){ Set("wUp",Get("wUp")+1); } } LateUpdate(){ if(Input.GetActionDown("use")){ Set("wLate",Get("wLate")+1); } }'}];
 const code=prefix=>'export function Update(ctx){ ctx.Set("ticks",ctx.Get("ticks")+1); if(ctx.Input.GetActionDown("use"))ctx.Set("'+prefix+'Down",ctx.Get("'+prefix+'Down")+1); if(ctx.Input.GetActionUp("use"))ctx.Set("'+prefix+'Up",ctx.Get("'+prefix+'Up")+1); }';
 const source=code('t').replace('Update(ctx)','Update(ctx:any)');f.project.scripts=[{id:'input-ts',name:'Input.ts',language:'typescript',revision:1,source,compiledFrom:source,compiledSource:ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText}];
 p.webScripts=[{scriptId:'input-js',name:'Input.js',language:'javascript',source:code('j'),enabled:true},{scriptId:'input-ts',enabled:true}];return f;
},async page=>{
 await page.evaluate(async()=>window.__actionGlobals=(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/logic-sequences.js'):import('/js/core/logic-sequences.js'))).sequenceRuntime.globals);
 await page.locator('[id^="canvas"]').first().focus();await page.keyboard.down('v');await page.waitForFunction(()=>window.__actionGlobals.wDown===1&&window.__actionGlobals.jDown===1&&window.__actionGlobals.tDown===1&&window.__actionGlobals.wLate===1);
 const ticks=await page.evaluate(()=>window.__actionGlobals.ticks);await page.waitForFunction(t=>window.__actionGlobals.ticks>t+4,ticks);assert.equal(await page.evaluate(()=>window.__actionGlobals.wDown),1);
 await page.keyboard.up('v');await page.waitForFunction(()=>window.__actionGlobals.wUp===1&&window.__actionGlobals.jUp===1&&window.__actionGlobals.tUp===1);
});
