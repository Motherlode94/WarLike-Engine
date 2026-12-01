import {captureBrowserFrame} from './capture-browser-frame.mjs';
import assert from 'node:assert/strict';
import {nativeFixture,runNativeAcceptance} from './native-gameplay-browser.mjs';
import {createHeroForgeScene} from '../js/core/hero-forge-scene.js';
import {prefab3d} from '../js/assets/catalog-3d.js';
import {catalog} from '../js/assets/catalog.js';
import {defaultCollider2d} from '../js/core/physics-2d.js';
const removed=['loadAssetTest3d','loadHeroForge','loadSurvivalScene','loadAdventureScene','openDemoScenes','demoSceneBrowser','gameModeSelect'];
const fixture=mode=>{
 const f=nativeFixture(mode),old=createHeroForgeScene(mode);f.requireBlank=true;f.camera=old.camera;
 let model,volume;
 if(mode==='3d'){model=prefab3d('character-hero',7777,700,700);volume=prefab3d('primitive-cube',7778,800,700);}
 else{const a=catalog.find(a=>a.category==='Characters');model={id:7777,name:'Modèle neutre',type:'prefab',assetId:a.id,x:700,y:700,w:a.width,h:a.height,color:'#8db4ce',animationAuto:false,animationPreview:false};volume={id:7778,name:'Volume de test',type:'object',x:800,y:700,w:32,h:32,color:'#8db4ce',collider2d:defaultCollider2d()};}
 model.name='Modèle neutre';volume.name='Volume de test';volume.unknownLegacyComponent={keep:42};f.entities=[...old.entities,model,volume];return f;
};
const noPresets=async page=>{for(const id of removed)assert.equal(await page.locator('#'+id).count(),0,id+' must be removed, including hidden DOM');assert.equal(await page.locator('.bp-template-card,.inspector-advanced-tools,[data-studio-action="gameModeAdd"]').count(),0);};
const verify=async(page,mode)=>{
 await noPresets(page);await page.locator('#heroForgeHud').waitFor({state:'visible'});
 const data=await page.evaluate(()=>({hero:window.__nativeState.entities.some(o=>o.superhero&&o.rpgProgression),raw:window.__nativeState.entities.find(o=>o.id===7777)}));assert(data.hero,'Existing authored Hero Forge components must still execute');assert.equal(data.raw.controller2d,undefined);assert.equal(data.raw.controller3d,undefined);assert.equal(data.raw.ai,undefined);assert.equal(data.raw.stats,undefined);assert.deepEqual(data.raw.sequence.instructions,[]);
};
verify.beforePlay=async(page,mode,exported)=>{
 await noPresets(page);if(exported)return;
 const snapshot=()=>page.evaluate(()=>JSON.parse(JSON.stringify(window.__nativeState.entities)));const before=await snapshot();
 const game=page.locator('#studioMenus>details').filter({has:page.locator('summary').filter({hasText:/^Game$/})});await game.locator(':scope>summary').click();assert.doesNotMatch(await game.innerText(),/Scènes démo|Scène super-héros|Scène de survie|Le phare et la vallée|Ajouter Game Mode/);await captureBrowserFrame(page,new URL('../.validation-tools/native-manual-authoring/'+mode+'-game-menu.png',import.meta.url).pathname);await page.keyboard.press('Escape');assert.deepEqual(await snapshot(),before,'Opening Game never replaces the scene');
 const inspect=async id=>page.evaluate(async id=>{const {state,notify}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'));state.selected=[id];notify();},id);
 if(mode==='3d'){
  await inspect(7778);assert.equal(await page.locator('#properties>.inspector-component[data-component-title="Collider 3D"]').count(),1,'One Collider panel for the installed shape');assert.equal(await page.locator('#properties>.inspector-component[data-component-title="Box Collider 3D"]').count(),0,'No duplicate legacy Box Collider');
 }
 await inspect(7777);if(mode==='2d')assert.equal(await page.locator('#properties>.inspector-component[data-component-key="controller2d"],#properties>.inspector-component[data-component-key="collider2d"]').count(),0,'A raw 2D model has no invented controller or Collider panel');if(mode==='3d')assert.equal(await page.locator('#properties>.inspector-component[data-component-title="Collider 3D"],#properties>.inspector-component[data-component-title="Box Collider 3D"]').count(),0,'A raw character has no invented Collider panel');assert.deepEqual(await snapshot(),before,'Selecting models never configures gameplay');
 await page.locator('#openBlueprint').click();await page.locator('.bp-tab').filter({hasText:'Mes comportements'}).click();await noPresets(page);assert.deepEqual(await snapshot(),before,'Opening personal Blueprint import/export does not attach a kit');
 await page.locator('.bp-tab').filter({hasText:'Projet & export'}).click();assert.equal(await page.getByRole('button',{name:'Créer un exemple de jeu complet',exact:true}).count(),0);assert.deepEqual(await snapshot(),before);
 await page.locator('.bp-tab').filter({hasText:'Mes comportements'}).click();await page.getByRole('button',{name:'＋ Nouveau comportement vide',exact:true}).click();
 const authored=await page.evaluate(()=>window.__nativeState.entities.find(o=>o.id===7777));assert.deepEqual(authored.sequence.instructions,[]);assert.equal(authored.controller3d,undefined);assert.equal(authored.controller2d,undefined);assert.equal(authored.stats,undefined);await page.locator('#blueprintClose').click();
};
await runNativeAcceptance('manual-authoring',fixture,verify);
