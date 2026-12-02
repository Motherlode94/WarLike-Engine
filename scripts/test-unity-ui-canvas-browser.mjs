// Unity-style Canvas in a real browser, 2D and 3D.
//  1. 2D editor: GameObject > UI > Button without a Canvas creates Canvas + EventSystem; the UI is shown in the
//     Scene view while editing (inert); the Rect Tool moves and resizes the button (one undo step); the
//     Inspector's Anchor Presets change the anchors without moving it; a script drives the UI with the Unity
//     API (onClick.AddListener, Text.text, Slider.onValueChanged) and the Button's « On Click () » list calls a
//     method, in Play.
//  2. 3D editor: a World Space canvas is drawn in perspective in the scene and its button is clickable in Play.
//  3. Exported 2D game: the same UI script runs.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import {exportScene,serve,launch,play,until} from './ws-export-browser.mjs';

const root=path.resolve(import.meta.dirname,'..');
const output=path.join(root,'.validation-tools/unity-ui-canvas');
await mkdir(output,{recursive:true});
const checks=[],errors=[];const report={test:'unity-ui-canvas-browser',result:'FAIL',checks,errors};
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.glb':'model/gltf-binary','.wasm':'application/wasm','.svg':'image/svg+xml','.jpg':'image/jpeg','.webp':'image/webp'};
const editorServer=createServer(async(req,res)=>{
 const pathname=decodeURIComponent(new URL(req.url,'http://local').pathname),file=path.resolve(root,'.'+pathname);
 if(file!==root&&!file.startsWith(root+path.sep)){res.writeHead(403).end();return}
 const target=path.extname(file)?file:path.join(file,'index.html');
 try{res.writeHead(200,{'Content-Type':mime[path.extname(target)]||'application/octet-stream'});res.end(await readFile(target))}catch{res.writeHead(404).end()}
});
await new Promise(done=>editorServer.listen(0,'127.0.0.1',done));
const load=module=>`(globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/${module}'):import('/js/core/${module}'))`;

const MENU=`using UnityEngine;
using UnityEngine.UI;
public class Menu : MonoBehaviour
{
    public Button play;
    public Text title;
    public int clicks;
    public int bonus;
    void Start()
    {
        play.onClick.AddListener(OnPlay);
        title.text = "Prêt";
    }
    void OnPlay() { clicks++; title.text = "Clic " + clicks; }
    public void AddBonus(int amount) { bonus += amount; }
}`;
const box=(page,id)=>page.evaluate(id=>{const e=document.querySelector('[data-game-ui-id="'+id+'"]');if(!e)return null;const r=e.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height,text:e.textContent,visible:getComputedStyle(e).visibility!=='hidden'&&!e.closest('[hidden]')}},id);
const fields=(page,id)=>page.evaluate(new Function('id',`return (async()=>{const {state}=await ${load('state.js')};return state.entities.find(o=>o.id===id)?.warScripts?.[0]?.runtime?.fields||null})()`),id);

let browser;
try{
 browser=await launch();
 const context=await browser.newContext({viewport:{width:1440,height:960}}),page=await context.newPage();
 page.on('pageerror',e=>errors.push('editor: '+e.message));page.on('dialog',d=>d.accept());
 await page.goto('http://127.0.0.1:'+editorServer.address().port,{waitUntil:'load'});
 await page.locator('body.reference-engine').waitFor();
 // ---- 1. 2D --------------------------------------------------------------------------------------------
 const made=await page.evaluate(new Function('menu',`return (async()=>{
  const [{createProject,saveProject},{state,notify},{gameProject},{createSceneItem}]=await Promise.all([${load('project-hub.js')},${load('state.js')},${load('game-project.js')},${load('editor-create-catalog.js')}]);
  createProject('UI 2D','2d');state.selected=[];
  if(!createSceneItem('ui-button'))throw Error('button');const button=state.entities.at(-1);
  state.selected=[button.parentId];if(!createSceneItem('ui-text'))throw Error('text');const text=state.entities.at(-1);text.uiRect.anchoredPosition=[0,200];text.uiElement.fontSize=40;
  state.nextId=Math.max(state.nextId,50);
  state.entities.push({id:40,name:'Game',type:'object',x:-400,y:-300,w:32,h:32,visible:false,warScripts:[{scriptId:'menu',name:'Menu.wls',enabled:true,unityAxes:true,values:{play:button.id,title:text.id}}]});
  button.uiElement.onClick=[{targetId:40,method:'AddBonus',argument:5}];
  gameProject.scripts=[...(gameProject.scripts||[]),{id:'menu',name:'Menu.wls',language:'warscript',source:menu,revision:1}];
  state.selected=[button.id];(await ${load('history.js')}).record('Test UI');notify();saveProject();
  return {names:state.entities.map(e=>e.name),button:button.id,text:text.id,canvas:button.parentId,eventSystem:state.entities.some(e=>e.eventSystem)};
 })()`),MENU);
 assert.deepEqual(made.names.slice(0,3),['Canvas','EventSystem','Button']);assert.equal(made.eventSystem,true);
 checks.push('2D: GameObject > UI > Button without a Canvas created Canvas + EventSystem + Button (under the Canvas)');
 await page.locator('#hubClose').click().catch(()=>{});
 await page.waitForTimeout(500);
 const shown=await until(page,async id=>{const e=document.querySelector('[data-game-ui-id="'+id+'"]');const root=e?.closest('.warlike-game-ui-overlay');return e&&root&&!root.hidden&&root.inert&&root.dataset.mode==='edit'?true:null},made.button,{timeout:8000});
 assert.ok(shown);checks.push('Scene view (Edit): the Canvas is visible and inert (no click, no focus)');
 // Rect Tool: move then resize.
 await page.locator('[data-tool="rect"]').click();
 const before=await box(page,made.button);
 const rectBefore=await page.evaluate(new Function('id',`return (async()=>structuredClone((await ${load('state.js')}).state.entities.find(o=>o.id===id).uiRect))()`),made.button);
 await page.mouse.move(before.x+before.width/2,before.y+before.height/2);await page.mouse.down();await page.mouse.move(before.x+before.width/2+120,before.y+before.height/2+60,{steps:6});await page.mouse.up();
 await page.waitForTimeout(200);
 const moved=await box(page,made.button);
 assert.ok(Math.abs(moved.x-before.x-120)<2&&Math.abs(moved.y-before.y-60)<2,'Rect Tool move: '+JSON.stringify([before,moved]));
 const handles=await page.evaluate(()=>document.querySelectorAll('[data-ui-handle]').length);assert.equal(handles,8);
 const se=await page.evaluate(()=>{const r=document.querySelector('[data-ui-handle="se"]').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}});
 await page.mouse.move(se.x,se.y);await page.mouse.down();await page.mouse.move(se.x+80,se.y+30,{steps:5});await page.mouse.up();await page.waitForTimeout(200);
 const resized=await box(page,made.button);
 assert.ok(Math.abs(resized.width-moved.width-80)<2&&Math.abs(resized.height-moved.height-30)<2&&Math.abs(resized.x-moved.x)<2,'Rect Tool resize: '+JSON.stringify([moved,resized]));
 await page.screenshot({path:path.join(output,'editor-rect-tool.png')});
 checks.push('Rect Tool (T): drag moved the Button by 120 × 60 px; the south-east handle resized it by 80 × 30 px (north-west corner fixed); 8 handles, pivot and anchors drawn');
 const undone=await page.evaluate(new Function('id',`return (async()=>{const [{undo},{state}]=await Promise.all([${load('history.js')},${load('state.js')}]);undo();undo();return structuredClone(state.entities.find(o=>o.id===id).uiRect)})()`),made.button);
 assert.deepEqual(undone.anchoredPosition,rectBefore.anchoredPosition);assert.deepEqual(undone.sizeDelta,rectBefore.sizeDelta);
 checks.push('Undo twice restores the RectTransform (one history step per drag)');
 // Anchor presets: the button keeps its place.
 await page.evaluate(new Function('id',`return (async()=>{const {state,notify}=await ${load('state.js')};state.selected=[id];notify()})()`),made.button);
 await page.waitForTimeout(300);
 const anchorBefore=await box(page,made.button);
 await page.evaluate(()=>{const d=document.querySelector('.warlike-anchor-preset')?.closest('details');if(d)d.open=true});
 const preset=page.locator('.warlike-anchor-preset').first();await preset.scrollIntoViewIfNeeded();await preset.click();
 await page.locator('.warlike-anchor-popup [data-anchor-h="left"][data-anchor-v="top"]').first().click();await page.waitForTimeout(300);
 const anchored=await page.evaluate(new Function('id',`return (async()=>structuredClone((await ${load('state.js')}).state.entities.find(o=>o.id===id).uiRect))()`),made.button);
 const anchorAfter=await box(page,made.button);
 assert.deepEqual([anchored.anchorMin,anchored.anchorMax],[[0,1],[0,1]]);assert.ok(Math.abs(anchorAfter.x-anchorBefore.x)<1.5&&Math.abs(anchorAfter.y-anchorBefore.y)<1.5,'kept in place');
 await page.locator('[data-component-title^="UI RectTransform"]').first().evaluate(e=>{e.open=true;e.scrollIntoView()}).catch(()=>{});
 await page.screenshot({path:path.join(output,'editor-anchor-presets.png')});
 checks.push('Inspector Anchor Presets: left / top set the anchors to (0, 1) and the Button stayed in place');
 // Play: clicks go to the script listener and the « On Click () » list.
 await page.locator('#play').click();
 const allow=page.locator('#scriptTrustAllow');if(await allow.isVisible({timeout:1500}).catch(()=>false))await allow.click();
 await until(page,async id=>{const e=document.querySelector('[data-game-ui-id="'+id+'"]');return e?.textContent==='Prêt'&&!e.closest('.warlike-game-ui-overlay').inert?true:null},made.text,{timeout:15000}).catch(async error=>{console.log('DEBUG',JSON.stringify(await page.evaluate(new Function(`return (async()=>{const {state}=await ${load('state.js')};return {playing:state.playing,game:state.entities.find(o=>o.id===40)?.warScripts?.[0]?.runtime,text:state.entities.find(o=>o.uiElement?.kind==='text')?.uiElement}})()`))));throw error});
 const target=await box(page,made.button);
 for(let i=0;i<2;i++){await page.mouse.click(target.x+target.width/2,target.y+target.height/2);await page.waitForTimeout(250)}
 const final=await until(page,new Function(`return (async()=>{const {state}=await ${load('state.js')};const f=state.entities.find(o=>o.id===40)?.warScripts?.[0]?.runtime?.fields;return f&&f.clicks>=2?f:null})()`),null,{timeout:5000});
 assert.equal(final.clicks,2);assert.equal(final.bonus,10);assert.equal((await box(page,made.text)).text,'Clic 2');
 await page.screenshot({path:path.join(output,'editor-play-2d.png')});
 checks.push('Play 2D: two clicks → onClick.AddListener(OnPlay) ran twice (title « Clic 2 ») and « On Click () » called AddBonus(5) twice');
 await page.locator('#play').click();
 await until(page,new Function(`return (async()=>!(await ${load('state.js')}).state.playing)()`));
 // ---- 2. 3D: World Space canvas -------------------------------------------------------------------------
 const w3=await page.evaluate(new Function('menu',`return (async()=>{
  const [{createProject,saveProject},{state,notify},{gameProject}]=await Promise.all([${load('project-hub.js')},${load('state.js')},${load('game-project.js')}]);
  createProject('UI 3D','3d');
  const rect=(sd,ap=[0,0],a=[.5,.5])=>({anchorMin:a,anchorMax:a,pivot:[.5,.5],anchoredPosition:ap,sizeDelta:sd,rotation:0,enabled:true});
  state.entities.push(
   {id:30,name:'Panneau',type:'object',x:0,y:0,w:64,h:64,elevation3d:1.5,rotation:0,visible:false,uiCanvas:{renderMode:'world',referenceResolution:[1920,1080],scaleMode:'scaleWithScreenSize',matchWidthOrHeight:.5,sortOrder:0,enabled:true,worldScale:.005},uiRect:rect([400,200])},
   {id:31,name:'Fond',type:'object',x:0,y:0,w:32,h:32,parentId:30,uiRect:{...rect([0,0]),anchorMin:[0,0],anchorMax:[1,1]},uiElement:{kind:'panel',color:'#22334a',text:''}},
   {id:32,name:'Bouton',type:'object',x:0,y:0,w:32,h:32,parentId:30,uiRect:rect([240,70]),uiElement:{kind:'button',text:'Ouvrir',color:'#ffffff',textColor:'#222222',interactable:true}},
   {id:33,name:'Titre',type:'object',x:0,y:0,w:32,h:32,parentId:30,uiRect:rect([360,50],[0,70]),uiElement:{kind:'text',text:'—',textColor:'#ffffff'}},
   {id:34,name:'Game',type:'object',x:256,y:256,w:32,h:32,visible:false,warScripts:[{scriptId:'menu3d',name:'Menu.wls',enabled:true,unityAxes:true,values:{play:32,title:33}}]});
  state.nextId=60;gameProject.scripts=[...(gameProject.scripts||[]),{id:'menu3d',name:'Menu.wls',language:'warscript',source:menu,revision:1}];
  state.selected=[30];notify();saveProject();return true})()`),MENU);
 assert.ok(w3);
 await page.locator('#hubClose').click().catch(()=>{});
 const worldEdit=await until(page,async()=>{const layer=document.querySelector('[data-world-canvas="30"]');if(!layer||layer.style.visibility==='hidden'||!layer.style.transform.startsWith('matrix3d'))return null;const b=document.querySelector('[data-game-ui-id="32"]')?.getBoundingClientRect();return b&&b.width>4?{transform:layer.style.transform.slice(0,40),w:b.width,h:b.height}:null},null,{timeout:10000});
 await page.screenshot({path:path.join(output,'editor-world-space-3d.png')});
 checks.push('3D Scene view: the World Space canvas is projected with the editor camera ('+worldEdit.transform+'…), button '+Math.round(worldEdit.w)+' × '+Math.round(worldEdit.h)+' px on screen');
 await page.locator('#play').click();
 if(await allow.isVisible({timeout:1500}).catch(()=>false))await allow.click();
 await until(page,async()=>{const e=document.querySelector('[data-game-ui-id="33"]');return e?.textContent==='Prêt'?true:null},null,{timeout:15000});
 await page.waitForTimeout(600);
 const b3=await box(page,32);assert.ok(b3&&b3.visible&&b3.width>4,'world button visible in Play: '+JSON.stringify(b3));
 await page.mouse.click(b3.x+b3.width/2,b3.y+b3.height/2);
 const f3=await until(page,new Function(`return (async()=>{const {state}=await ${load('state.js')};const f=state.entities.find(o=>o.id===34)?.warScripts?.[0]?.runtime?.fields;return f&&f.clicks>=1?f:null})()`),null,{timeout:5000});
 await page.screenshot({path:path.join(output,'play-world-space-3d.png')});
 assert.equal(f3.clicks,1);
 checks.push('Play 3D: the World Space button is drawn in perspective with the game camera and its click reaches onClick.AddListener');
 await page.locator('#play').click();
 await context.close();
 // ---- 3. Exported 2D game ----------------------------------------------------------------------------
 const rect=(sd,ap=[0,0])=>({anchorMin:[.5,.5],anchorMax:[.5,.5],pivot:[.5,.5],anchoredPosition:ap,sizeDelta:sd,rotation:0,enabled:true});
 const entities=[{id:1,name:'Canvas',type:'object',x:0,y:0,w:64,h:64,visible:false,uiCanvas:{renderMode:'overlay',referenceResolution:[1920,1080],scaleMode:'scaleWithScreenSize',matchWidthOrHeight:.5,sortOrder:0,enabled:true},uiRect:rect([200,60])},
  {id:2,name:'EventSystem',type:'object',x:0,y:0,w:64,h:64,visible:false,eventSystem:{enabled:true,firstSelectedId:0,sendNavigationEvents:true}},
  {id:3,name:'Button',type:'object',x:0,y:0,w:32,h:32,parentId:1,uiRect:rect([320,90]),uiElement:{kind:'button',text:'Jouer',color:'#ffffff',textColor:'#222222',interactable:true,onClick:[{targetId:5,method:'AddBonus',argument:5}]}},
  {id:4,name:'Title',type:'object',x:0,y:0,w:32,h:32,parentId:1,uiRect:rect([600,80],[0,200]),uiElement:{kind:'text',text:'x',textColor:'#ffffff',fontSize:40}},
  {id:5,name:'Game',type:'object',x:-400,y:-300,w:32,h:32,visible:false,warScripts:[{scriptId:'menu',name:'Menu.wls',enabled:true,unityAxes:true,values:{play:3,title:4}}]}];
 const folder=await exportScene({entities,mode:'2d',id:'unity-ui',title:'Unity UI',project:{scripts:[{id:'menu',name:'Menu.wls',language:'warscript',source:MENU,revision:1}]}});
 const {server,origin}=await serve(folder);
 try{
  const gameContext=await browser.newContext({viewport:{width:1280,height:800}});
  const game=await play(gameContext,origin,{errors});
  await until(game,()=>document.querySelector('[data-game-ui-id="4"]')?.textContent==='Prêt'||null,null,{timeout:15000});
  const b=await box(game,3);await game.mouse.click(b.x+b.width/2,b.y+b.height/2);
  const f=await until(game,async()=>{const {state}=await globalThis.__WARLIKE_IMPORT__('js/core/state.js');const f=state.entities.find(o=>o.id===5)?.warScripts?.[0]?.runtime?.fields;return f&&f.clicks>=1?f:null},null,{timeout:5000});
  assert.equal(f.bonus,5);assert.equal((await box(game,4)).text,'Clic 1');
  await game.screenshot({path:path.join(output,'game-play.png')});
  checks.push('exported 2D game: onClick.AddListener and « On Click () » run from the exported files');
  await gameContext.close();
 }finally{server.close()}
 assert.deepEqual(errors,[],'no browser JavaScript errors');
 report.result='PASS';console.log(JSON.stringify(report,null,1));
}catch(error){report.error=String(error?.stack||error);console.log(JSON.stringify(report,null,1));process.exitCode=1}
finally{
 await writeFile(path.join(output,'report.json'),JSON.stringify(report,null,2));
 await browser?.close();editorServer.closeAllConnections();await new Promise(done=>editorServer.close(done));
}
