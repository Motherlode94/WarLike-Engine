import assert from 'node:assert/strict';
import {nativeFixture,uiNode,runNativeAcceptance} from './native-gameplay-browser.mjs';
const fixture=mode=>{
 const f=nativeFixture(mode),p=f.entities.find(o=>o.id===10);
 p.sequences=[{enabled:true,event:'start',instructions:[{type:'setObjective',key:'keys',value:'Trouver les clés',total:2},{type:'startTimer',key:'clock',value:65},{type:'setVariable',key:'score',value:0}]},{enabled:true,event:'signal',signal:'hud:collect',instructions:[{type:'addObjectiveProgress',key:'keys',value:1},{type:'addVariable',key:'score',value:5}]}];
 const objective=uiNode(9002,'Clés {value}','',140);Object.assign(objective.uiElement,{dataBinding:'none',dataKey:''});
 const clock=uiNode(9003,'Temps {value}','',210);Object.assign(clock.uiElement,{dataBinding:'timer',dataKey:'clock',dataMax:65});
 const score=uiNode(9004,'Score {value}','',280);Object.assign(score.uiElement,{kind:'progress',dataBinding:'variable',dataKey:'score',dataMax:10});
 f.entities.push(uiNode(9001,'Ramasser une clé','hud:collect'),objective,clock,score);return f;
};
const verify=async page=>{
 const label=page.locator('[data-game-ui-id="9002"]'),clock=page.locator('[data-game-ui-id="9003"]'),score=page.locator('[data-game-ui-id="9004"]');await label.getByText('Clés 0 / 2',{exact:true}).waitFor();assert.match(await clock.textContent(),/^Temps 1:0[45]$/);
 await page.getByRole('button',{name:'Ramasser une clé',exact:true}).click();await label.getByText('Clés 1 / 2',{exact:true}).waitFor();assert.equal(await score.getAttribute('aria-label'),'Score 5');assert.equal(await score.evaluate(e=>e.value),5);
 await page.getByRole('button',{name:'Ramasser une clé',exact:true}).click();await label.getByText('Clés 2 / 2',{exact:true}).waitFor();assert.equal(await score.evaluate(e=>e.value),10);
 await page.keyboard.press('Escape');await page.getByRole('button',{name:'Reprendre la partie',exact:true}).waitFor();const frozen=await clock.textContent();await page.waitForTimeout(1100);assert.equal(await clock.textContent(),frozen);await page.getByRole('button',{name:'Reprendre la partie',exact:true}).click();
};
verify.beforePlay=async(page,mode,exported)=>{
 if(exported)return;
 await page.evaluate(async()=>{const {state,notify}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'));state.selected=[9002];notify()});
 const panel=page.locator('[data-component-title="UI Element"]');if(await panel.getAttribute('open')===null)await panel.locator('summary').click();
 await page.getByRole('combobox',{name:'Valeur de jeu',exact:true}).selectOption('objective');
 if(await panel.getAttribute('open')===null)await panel.locator('summary').click();
 const key=page.getByRole('textbox',{name:'Clé objectif / chrono / variable',exact:true});await key.fill('keys');await key.press('Tab');
};
await runNativeAcceptance('objective-hud',fixture,verify);
