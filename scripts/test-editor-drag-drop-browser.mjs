import assert from 'node:assert/strict';
import {nativeFixture,runNativeAcceptance} from './native-gameplay-browser.mjs';
import {captureBrowserFrame} from './capture-browser-frame.mjs';
const fixture=mode=>{
 const f=nativeFixture(mode);f.requireBlank=true;
 f.entities=f.entities.filter(o=>o.id!==10&&o.id!==9000);
 const object=(id,name,x,y)=>({id,name,type:'object',x,y,w:48,h:48,depth3d:48,elevation3d:.5,rotation:0,color:'#8195ef',unknownLegacyComponent:{keep:42}});
 f.entities.push(object(10,'Cible WarScript',100,100),object(20,'Source Blueprint',450,80),object(30,'Cible JavaScript',250,200),object(40,'Parent',100,300));
 f.entities.find(o=>o.id===20).sequence={name:'Couleur utilisateur',enabled:true,event:'start',conditions:[],instructions:[{type:'setColor',value:'#abcdef'}]};
 f.project.scripts=[{id:'drag-wls',name:'Manual.wls',source:'Start() { Rotate(17); }',revision:1},{id:'drag-js',name:'Manual.js',source:'export function Start(ctx) { ctx.Rotate(23); }',revision:1}];
 return f;
};
const verify=async(page,mode,exported)=>{
 if(!exported)assert.equal(await page.locator('#visualPackItems .free-asset-preview').first().isDisabled(),true,'Project drag sources are disabled during Play');
 await page.waitForFunction(()=>{const a=window.__nativeState.entities.find(o=>o.id===10),b=window.__nativeState.entities.find(o=>o.id===30);return Math.abs(a.rotation-17)<.01&&Math.abs(b.rotation-23)<.01&&a.color==='#abcdef'&&b.color==='#abcdef'&&Math.abs(window.__nativeState.entities.find(o=>o.id===40).rotation-40)<.01});
 assert.equal(await page.evaluate(()=>window.__nativeState.entities.some(o=>o.controller2d||o.controller3d||o.playable3d)),false,'A drop must not create a controller or player');
};
verify.beforePlay=async(page,mode,exported)=>{
 if(exported)return;
 const snapshot=()=>page.evaluate(()=>JSON.parse(JSON.stringify(window.__nativeState.entities)));
 const row=id=>page.locator('.unity-hierarchy-row[data-object-id="'+id+'"]');
 const handle=id=>row(id).locator('.hierarchy-object-label');
 const select=async ids=>page.evaluate(async ids=>{const {state,notify}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'));state.selected=ids;notify()},ids);
 const folder=async id=>{await page.locator('#visualPackFolders [data-folder-id="'+id+'"]').click()};
 const source=id=>page.locator('#visualPackItems .free-asset-preview[data-asset-id="'+id+'"]');
 const history=async name=>{await page.locator('#studioMenus>details>summary').filter({hasText:/^Édition$/}).click();await page.getByRole('menu',{name:'Édition',exact:true}).getByRole('menuitem').filter({has:page.locator('.unity-menu-label').filter({hasText:new RegExp('^'+name+'$')})}).click()};
 console.log('Drag/drop '+mode+': hierarchy');
 await page.evaluate(async()=>{const {record}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/history.js'):import('/js/core/history.js'));record('État avant les dépôts')});
 const original=await snapshot();
 await select([10,30]);await handle(10).dragTo(row(40),{targetPosition:{x:90,y:12}});
 let data=await snapshot();assert.equal(data.find(o=>o.id===10).parentId,40);assert.equal(data.find(o=>o.id===30).parentId,40);
 await history('Annuler');assert.deepEqual(await snapshot(),original,'One Undo restores the complete multiple-object drop');
 await history('Rétablir');assert.equal((await snapshot()).find(o=>o.id===30).parentId,40);
 await handle(10).dragTo(page.locator('#objects .unity-scene-root'));
 data=await snapshot();assert.equal(data.find(o=>o.id===10).parentId,null);assert.equal(data.find(o=>o.id===30).parentId,null);
 await select([30]);await handle(30).dragTo(row(10),{targetPosition:{x:90,y:2}});
 data=await snapshot();assert(data.findIndex(o=>o.id===30)<data.findIndex(o=>o.id===10),'Top edge reorders before the target');
 const beforeAsset=await snapshot();
 console.log('Drag/drop '+mode+': visible asset');
 // The actual visible Project library must be draggable, not only its hidden legacy grid.
 const asset=page.locator('#visualPackItems .free-asset-preview[draggable="true"]').first();
 const assetId=await asset.getAttribute('data-asset-id');assert(assetId);
 const canvas=page.locator(mode==='3d'?'#canvas3d':'#canvas');
 const rect=await canvas.boundingBox();
 await asset.dragTo(canvas,{targetPosition:{x:rect.width*.55,y:rect.height*.55}});
 await page.waitForFunction(n=>window.__nativeState.entities.length===n,beforeAsset.length+1);
 data=await snapshot();assert.equal(data.length,beforeAsset.length+1,'Dropping a visible model creates exactly one object');
 const created=data.find(o=>!beforeAsset.some(old=>old.id===o.id));assert.equal(created.assetId||created.model3dId,assetId);assert.equal(created.ai,undefined);assert.equal(created.controller2d,undefined);assert.equal(created.controller3d,undefined);
 if(mode==='2d'){
  const expected=await page.evaluate(({rect,created})=>({x:Math.round((rect.width*.55*document.querySelector('#canvas').clientWidth/rect.width-window.__nativeState.camera.x)/window.__nativeState.camera.zoom-created.w/2),y:Math.round((rect.height*.55*document.querySelector('#canvas').clientHeight/rect.height-window.__nativeState.camera.y)/window.__nativeState.camera.zoom-created.h/2)}),{rect,created});
  assert(Math.abs(created.x-expected.x)<=2&&Math.abs(created.y-expected.y)<=2,'2D drop uses the mouse position, zoom and canvas scale');
 }
 await history('Annuler');assert.deepEqual(await snapshot(),beforeAsset,'One Undo removes the asset instead of leaving it at its old default location');
 console.log('Drag/drop '+mode+': scripts and Blueprints');
 await folder('project-scripts');await source('drag-wls').dragTo(row(10));
 data=await snapshot();assert.equal(data.find(o=>o.id===10).warScripts[0].scriptId,'drag-wls');assert.equal(data.find(o=>o.id===30).warScripts,undefined,'The object under the pointer receives the script');
 const bound=await snapshot();await source('drag-wls').dragTo(row(10));assert.deepEqual(await snapshot(),bound,'Repeated assignment does not duplicate the script');
 // Inspector assignment respects its locked inspected object, not a different selection.
 await select([30]);await page.locator('.inspector-lock').click();await select([10]);
 await source('drag-js').dragTo(page.locator('#properties'));
 data=await snapshot();assert.equal(data.find(o=>o.id===30).webScripts[0].scriptId,'drag-js');assert.equal(data.find(o=>o.id===10).webScripts,undefined);await page.locator('.inspector-lock').click();
 // Clicking a script first opens asset metadata, but dragging it must restore
 // the selected GameObject Inspector instead of refusing the drop.
 await select([40]);await source('drag-wls').click();
 await page.locator('#properties .inspector-asset-metadata').waitFor();
 await source('drag-wls').dragTo(page.locator('#properties'));
 data=await snapshot();assert.equal(data.find(o=>o.id===40).warScripts[0].scriptId,'drag-wls');
 assert.equal(await page.locator('#properties .inspector-asset-metadata').count(),0);
 await folder('project-blueprints');const blueprintId='blueprint-20--1';
 await source(blueprintId).dragTo(row(10));await source(blueprintId).dragTo(row(30));
 data=await snapshot();for(const id of [10,30])assert.equal(data.find(o=>o.id===id).sequence.name,'Couleur utilisateur');
 assert.deepEqual(data.find(o=>o.id===20),original.find(o=>o.id===20),'Reusing a Blueprint never rewrites its source');
 // Drop a script onto real scene geometry rather than the selection.
 if(mode==='3d')await handle(40).dblclick();
 const scenePoint=await page.evaluate(async mode=>{
  const canvas=document.querySelector(mode==='3d'?'#canvas3d':'#canvas'),r=canvas.getBoundingClientRect();
  const {resolveAnimatorSceneTarget}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/ui/project-animator-assets.js'):import('/js/ui/project-animator-assets.js'));
  for(let y=8;y<r.height;y+=12)for(let x=8;x<r.width;x+=12)if(resolveAnimatorSceneTarget({clientX:r.left+x,clientY:r.top+y},canvas,mode)?.id===40)return {x,y};
  throw Error('Authored object 40 must be visible and pickable');
 },mode);
 await folder('project-scripts');await source('drag-js').dragTo(canvas,{targetPosition:scenePoint});
 assert.equal((await snapshot()).find(o=>o.id===40).webScripts[0].scriptId,'drag-js','Scene drop attaches to the mesh under the mouse');
 // Find genuinely empty space using the same scene picker; dropping there must
 // not fall back to whichever object happens to be selected.
 const empty=await page.evaluate(async mode=>{
  const canvas=document.querySelector(mode==='3d'?'#canvas3d':'#canvas'),r=canvas.getBoundingClientRect();
  const {resolveAnimatorSceneTarget}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/ui/project-animator-assets.js'):import('/js/ui/project-animator-assets.js'));
  for(let y=8;y<r.height;y+=30)for(let x=8;x<r.width;x+=30)if(!resolveAnimatorSceneTarget({clientX:r.left+x,clientY:r.top+y},canvas,mode))return {x,y};
  throw Error('No empty scene drop point available');
 },mode);
 // Exercise each supported language on every destination without executing
 // these temporary scripts in the Web export (native C# needs its own backend).
 await folder('project-scripts');
 const matrix=[
  ['matrix-wls','Matrix.wls','Start() {}','warScripts'],
  ['matrix-gd','Matrix.gd','extends Node3D\\nfunc _ready() -> void:\\n    pass','warScripts'],
  ['matrix-js','Matrix.js','export function Start(ctx) {}','webScripts'],
  ['matrix-ts','Matrix.ts','export function Start(ctx) {}','webScripts'],
  ['matrix-cs','Matrix.cs','using WarLike.Runtime; public class Matrix : MonoBehaviour {}','csharpScript']
 ];
 await page.evaluate(async rows=>{
  const load=p=>globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__(p):import(p);
  const [{gameProject},{notify}]=await Promise.all([load('/js/core/game-project.js'),load('/js/core/state.js')]);
  for(const [id,name,source] of rows)gameProject.scripts.push({id,name,source,revision:1});
  notify();document.dispatchEvent(new Event('warlike:project-documents-changed'));
 },matrix);
 const beforeMatrix=await snapshot();
 for(const [id,name,sourceText,component] of matrix){
  const has=(objects,target)=>{const value=objects.find(o=>o.id===target)[component];return component==='csharpScript'?value?.scriptId===id:value?.some(s=>s.scriptId===id)};
  await source(id).dragTo(row(10));assert(has(await snapshot(),10),name+' Hierarchy');
  await select([30]);await source(id).click();await page.locator('#properties .inspector-asset-metadata').waitFor();
  await source(id).dragTo(page.locator('#properties'));assert(has(await snapshot(),30),name+' Inspector');
  await source(id).dragTo(canvas,{targetPosition:scenePoint});assert(has(await snapshot(),40),name+' Scene');
 }
 await page.evaluate(async ({rows,entities})=>{
  const load=p=>globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__(p):import(p);
  const [{gameProject},{state,notify},{record}]=await Promise.all([load('/js/core/game-project.js'),load('/js/core/state.js'),load('/js/core/history.js')]);
  const ids=new Set(rows.map(r=>r[0]));gameProject.scripts=gameProject.scripts.filter(s=>!ids.has(s.id));
  state.entities.splice(0,state.entities.length,...entities);state.selected=[40];record('Remove temporary language matrix');notify();document.dispatchEvent(new Event('warlike:project-documents-changed'));
 },{rows:matrix,entities:beforeMatrix});
 await folder('project-scripts');const beforeEmpty=await snapshot();await source('drag-js').dragTo(canvas,{targetPosition:empty});assert.deepEqual(await snapshot(),beforeEmpty,'Empty Scene drop preserves all objects');
 await captureBrowserFrame(page,new URL('../.validation-tools/native-editor-drag-drop/'+mode+'-authored.png',import.meta.url).pathname);
};
await runNativeAcceptance('editor-drag-drop',fixture,verify);
