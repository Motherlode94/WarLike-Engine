// SCENE.ADD.06 P0 — additive scenes in a 3D project (real Chromium, editor Play): 3D physics bodies and colliders of the added
// scene, hierarchies (localMatrix3d), joints/Blueprint references, Animator and FX data, unload, multi-scene save and restore.
import {waitForBrowserCondition} from './browser-condition.mjs';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {launch} from './ws-export-browser.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.wasm':'application/wasm','.svg':'image/svg+xml','.glb':'model/gltf-binary','.webp':'image/webp'};
const server=createServer(async(req,res)=>{const p=decodeURIComponent(new URL(req.url,'http://l').pathname),f=path.resolve(root,'.'+p);try{const t=path.extname(f)?f:path.join(f,'index.html');const b=await readFile(t);res.writeHead(200,{'Content-Type':mime[path.extname(t)]||'application/octet-stream'});res.end(b)}catch{res.writeHead(404);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await launch(),page=await (await browser.newContext({viewport:{width:1400,height:900}})).newPage();const errors=[];
page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error'&&!/404|Failed to load resource/.test(m.text()))errors.push(m.text().slice(0,200))});
await page.goto('http://127.0.0.1:'+server.address().port,{waitUntil:'load'});await page.locator('body.reference-engine').waitFor();
if(await page.locator('#hubOverlay').isVisible())await page.locator('#hubClose').click().catch(()=>{});
const SRC=`using UnityEngine;
using UnityEngine.SceneManagement;
public class Director : MonoBehaviour { public int scenes; public int starts; void Start(){ starts++; }
  void Update(){ scenes=SceneManager.sceneCount; if (Input.GetKeyDown(KeyCode.L)) SceneManager.LoadScene("Extra", LoadSceneMode.Additive); if (Input.GetKeyDown(KeyCode.U)) SceneManager.UnloadSceneAsync("Extra"); } }`;
const checks=[];const ok=(c,m)=>{checks.push((c?'OK   ':'FAIL ')+m);if(!c)process.exitCode=1};
await page.evaluate(async src=>{const imp=p=>import(p);const [{createProject},{state,notify},{gameProject,captureGameScene},{replaceEntities},{createSceneItem},{defaultRigidbody3d},{defaultCollider3d}]=await Promise.all([imp('/js/core/project-hub.js'),imp('/js/core/state.js'),imp('/js/core/game-project.js'),imp('/js/core/scene-commands.js'),imp('/js/core/editor-create-catalog.js'),imp('/js/core/physics-3d.js'),imp('/js/core/collider-3d.js')]);
 createProject('Add3d','3d');replaceEntities([],'test');state.nextId=1;state.selected=[];createSceneItem('plane');
 gameProject.scripts=[{id:'dir',name:'Director.wls',language:'warscript',source:src}];
 const ground=structuredClone(state.entities[0]);
 // The cubes stand on the plane (x,y are the horizontal axes of the 3D editor).
 const cube=(id,name,x,extra={})=>({id,name,type:'mesh3d',assetId:'primitive-cube',meshShape:'cube',x:ground.x+100+x,y:ground.y+100,w:40,h:40,depth3d:40,elevation3d:3,color:'#8d99ae',collision3d:true,solid3d:true,...extra});

 const level=(dx)=>[{...structuredClone(ground),id:1,x:ground.x+dx},
  cube(2,'Chute',dx+0,{rigidbody3d:defaultRigidbody3d(),collider3d:defaultCollider3d(),animatorController:{controllerId:'c1',state:'Run',parameters:{speed:2}},fxEmitter:{enabled:true,preset:'smoke',rate:4,seed:7},audioClip:'door',unknownLegacyComponent:{keep:[1,2]}}),
  cube(3,'Parent',dx+120,{elevation3d:.4,collision3d:false}),cube(4,'Enfant',dx+160,{elevation3d:.4,collision3d:false,parentId:3,distanceJoint3d:{enabled:true,connectedId:2}})];
 const main=level(0);main.push({id:5,name:'Director',type:'object',x:-200,y:0,w:32,h:32,warScripts:[{scriptId:'dir',name:'Director.wls',enabled:true,values:{},unityAxes:true}]});
 state.entities.splice(0,state.entities.length,...main);state.nextId=6;captureGameScene(main,state.camera,{id:'main',name:'Main'});captureGameScene(level(2000),state.camera,{id:'extra',name:'Extra'});
 gameProject.activeSceneId='main';gameProject.startupSceneId='main';notify()},SRC);
if(await page.locator('#hubOverlay').isVisible())await page.locator('#hubClose').click().catch(()=>{});
await page.locator('#play').click();const allow=page.locator('#scriptTrustAllow');if(await allow.isVisible({timeout:1500}).catch(()=>false))await allow.click();
await waitForBrowserCondition(page,async()=>(await import('/js/core/state.js')).state.playing===true,null,{timeout:120000});await page.waitForTimeout(2500);
const snap=()=>page.evaluate(async()=>{const {state}=await import('/js/core/state.js'),{loadedScenes,gameSession}=await import('/js/core/game-session.js');
 const e=state.entities.filter(o=>!o._sequenceDestroyed);const pick=o=>({id:o.id,key:o._sceneKey,x:o.x,y:o.y,el:o.elevation3d,parent:o.parentId??null,joint:o.distanceJoint3d?.connectedId??null});
 return {scenes:loadedScenes().map(i=>i.key),current:gameSession.currentSceneId,n:e.length,ids:e.map(o=>o.id),chute:e.filter(o=>o.name==='Chute').map(pick),parent:e.filter(o=>o.name==='Parent').map(pick),child:e.filter(o=>o.name==='Enfant').map(pick),count:e.find(o=>o.name==='Director')?.warScripts?.[0]?.runtime?.fields?.scenes}});
const press=async k=>{await page.keyboard.down(k);await page.waitForTimeout(220);await page.keyboard.up(k);await page.waitForTimeout(2500)};
let a=await snap();const rest=a.chute[0].el;ok(rest<3&&a.count===1,'main scene: the 3D body fell and came to rest (elevation '+rest.toFixed(3)+'), sceneCount = 1');
await page.locator('canvas').first().click({position:{x:4,y:4},force:true}).catch(()=>{});
await press('l');let b=await snap();
ok(b.scenes.join()==='main#1,extra#1'&&b.n===9&&new Set(b.ids).size===9,'additive 3D load: 2 scenes, 9 objects, unique ids');
const m=b.chute.find(o=>o.key==='main#1'),x=b.chute.find(o=>o.key==='extra#1');
ok(Math.abs(m.el-rest)<1e-6,'the running scene\'s body did not move (still at rest)');
ok(Math.abs(x.el-rest)<.05,'the added scene\'s body fell and rests on its own ground at the same height ('+x.el.toFixed(3)+' vs '+rest.toFixed(3)+')');
const ex=b.parent.find(o=>o.key==='extra#1'),ec=b.child.find(o=>o.key==='extra#1');
ok(ec.parent===ex.id&&ec.joint===x.id,'hierarchy and joint reference point inside the added scene (parent '+ec.parent+'='+ex.id+', joint '+ec.joint+'='+x.id+')');
const mc=b.child.find(o=>o.key==='main#1');ok(mc.parent===b.parent.find(o=>o.key==='main#1').id&&mc.joint===m.id,'the running scene\'s references are unchanged');
// 3D save and restore with both scenes.
const save=await page.evaluate(async()=>{const {state}=await import('/js/core/state.js'),{captureGameSave,validateGameSave}=await import('/js/core/game-session.js');const raw=JSON.parse(JSON.stringify(captureGameSave({entities:state.entities,globals:{},fired:new Set()})));validateGameSave(raw);return {instances:raw.sceneSet?.instances.map(i=>i.key),leak:JSON.stringify(raw.entities).includes('_sceneKey'),raw}});
ok(save.instances?.join()==='main#1,extra#1'&&!save.leak,'3D multi-scene save: scene list written, no runtime tag in objects');
await page.evaluate(async raw=>{const {gameSession,applySessionChange}=await import('/js/core/game-session.js'),{state}=await import('/js/core/state.js');
 // Wreck the live state first, then restore from the save through the game's own path.
 for(const o of state.entities)o.elevation3d=99;gameSession.pending={kind:'restore',data:raw};applySessionChange({entities:state.entities,globals:{},fired:new Set()})},save.raw);
await page.waitForTimeout(2500);const r=await snap();
ok(r.scenes.join()==='main#1,extra#1'&&r.n===9&&JSON.stringify(r.ids)===JSON.stringify(b.ids),'restore: both scenes and the same ids');
ok(r.chute.every(o=>Math.abs(o.el-rest)<.05),'restore: the 3D bodies are back at rest on their ground (no 99 left): '+r.chute.map(o=>o.el.toFixed(2)));
// Unload.
await press('u');let u=await snap();
ok(u.scenes.join()==='main#1'&&u.n===5&&u.count===1,'unload: one scene and 5 objects left, sceneCount = 1');
ok(Math.abs(u.chute[0].el-rest)<1e-6,'the running 3D body is untouched by the unload');
ok(errors.length===0,'no page error'+(errors.length?': '+errors.join(' | '):''));
console.log(checks.join('\n'));await browser.close();server.close();
