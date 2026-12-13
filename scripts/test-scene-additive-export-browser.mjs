// SCENE.ADD.05 certification, exported standalone Web game (real Chromium, real localStorage):
// C# compatible API (SceneManager), WarNode actions (loadScene additive / unloadScene), multi-scene save and restore after a
// page reload, repeated loads and unloads without leaks.
//   node scripts/test-scene-additive-export-browser.mjs [2d|3d]   (default 2d; the 3D project runs the same scenario)
const MODE=process.argv[2]==='3d'?'3d':'2d';
import assert from 'node:assert/strict';
import {exportScene,serve,launch,play,until} from './ws-export-browser.mjs';

const CSHARP=`using UnityEngine;
using UnityEngine.SceneManagement;
public class Director : MonoBehaviour {
  public int scenes; public int starts; public string active; public bool extraLoaded; public int extraRoots;
  void Start(){ starts++; }
  void Update(){
    scenes = SceneManager.sceneCount; active = SceneManager.GetActiveScene().name;
    Scene extra = SceneManager.GetSceneByName("Extra"); extraLoaded = extra.isLoaded; extraRoots = extra.IsValid() ? extra.GetRootGameObjects().Length : 0;
    if (Input.GetKeyDown(KeyCode.L)) SceneManager.LoadScene("Extra", LoadSceneMode.Additive);
    if (Input.GetKeyDown(KeyCode.U)) SceneManager.UnloadSceneAsync("Extra");
  }
}`;
const three=MODE==='3d',shape=three?{type:'mesh3d',assetId:'primitive-cube',meshShape:'cube',depth3d:32,elevation3d:.4,collision3d:false}:{type:'object'};
const rich=(id,extra={})=>({id,name:'X'+id,...shape,x:id*40,y:200,w:32,h:32,color:'#6f9eaf',animatorController:{controllerId:'c1',state:'Run',time:.4,parameters:{speed:2}},fxEmitter:{enabled:true,preset:'smoke',rate:4,seed:7},audioClip:'door',audioLoop:true,unknownLegacyComponent:{keep:[1,2]},...extra});
const main=()=>[
 {id:1,name:'Director',type:'object',x:0,y:0,w:32,h:32,color:'#aa66ff',warScripts:[{scriptId:'dir',name:'Director.wls',source:CSHARP,enabled:true,values:{},unityAxes:true}]},
 {id:2,name:'Nodes',type:'object',x:60,y:0,w:32,h:32,color:'#66aaff',sequences:[
   {event:'keyDown',key:'n',instructions:[{type:'loadScene',value:'extra2',mode:'additive'}]},
   {event:'keyDown',key:'m',instructions:[{type:'unloadScene',value:'extra2'}]}]},
 rich(3,{parentId:2})];
const extra=()=>[rich(1),rich(2,{parentId:1,targetId:1}),rich(3,{persistAcrossScenes:false})];
const extra2=()=>[rich(1),rich(2)];
const scene=(id,name,entities)=>({id,name,entities,camera:{x:0,y:0}});
const folder=await exportScene({entities:main(),mode:MODE,id:'scene-add-export',title:'Scene add export',
 project:{scenes:[scene('main','Main',main()),scene('extra','Extra',extra()),scene('extra2','Extra2',extra2())],activeSceneId:'main',startupSceneId:'main'}});
const {server,origin}=await serve(folder);
const browser=await launch(),errors=[],checks=[],ok=m=>checks.push(m);
const snap=page=>page.evaluate(async()=>{const imp=globalThis.__WARLIKE_IMPORT__,{state}=await imp('js/core/state.js'),{loadedScenes,gameSession}=await imp('js/core/game-session.js'),{sequenceRuntime:rt}=await imp('js/core/logic-sequences.js');
 const d=state.entities.find(o=>o.name==='Director')?.warScripts?.[0]?.runtime?.fields||{};
 return {scenes:loadedScenes().map(i=>i.key),current:gameSession.currentSceneId,count:state.entities.filter(o=>!o._sequenceDestroyed).length,ids:state.entities.map(o=>o.id),field:d,
  sizes:[rt.jobs.length,rt.inside.size,rt.fired.size,rt.cooldowns.size,rt.observed.size,rt.signalActors.size,gameSession.unloads.length]}});
const press=async(page,k)=>{await page.keyboard.down(k);await page.waitForTimeout(220);await page.keyboard.up(k);await page.waitForTimeout(700)};
const wait=(page,pred,arg)=>until(page,pred,arg,{timeout:20000});
try{
 const context=await browser.newContext();
 let page=await play(context,origin,{errors});
 await wait(page,async()=>{const {state}=await globalThis.__WARLIKE_IMPORT__('js/core/state.js');return state.entities.find(o=>o.name==='Director')?.warScripts?.[0]?.runtime?.fields?.starts>=1});
 let s=await snap(page);assert.equal(s.field.scenes,1);assert.deepEqual(s.scenes.length?s.scenes:['main#1'],['main#1']);ok('exported game starts with one scene (SceneManager.sceneCount = 1)');
 await page.locator('canvas').first().click({position:{x:4,y:4},force:true}).catch(()=>{});
 // C# compatible API.
 await press(page,'l');s=await snap(page);
 assert.equal(s.field.scenes,2);assert.equal(s.field.extraLoaded,true);assert.equal(s.field.extraRoots,2);assert.equal(s.field.active,'Main');assert.equal(s.count,6);assert.equal(new Set(s.ids).size,s.ids.length);
 ok('C# SceneManager.LoadScene(..., Additive): 2 scenes, GetRootGameObjects, unique ids');
 // WarNode actions.
 await press(page,'n');s=await snap(page);assert.equal(s.field.scenes,3);assert.equal(s.count,8);ok('WarNode loadScene (additive): 3 scenes');
 await press(page,'m');s=await snap(page);assert.equal(s.field.scenes,2);assert.equal(s.count,6);assert.equal(s.sizes[6],0);ok('WarNode unloadScene: back to 2 scenes, nothing queued');
 // Multi-scene save, then a real page reload and a restore.
 const saved=await page.evaluate(async()=>{const imp=globalThis.__WARLIKE_IMPORT__,{state}=await imp('js/core/state.js'),{saveGameSlot}=await imp('js/core/game-session.js');saveGameSlot({entities:state.entities,globals:{},fired:new Set()},'multi');
  const raw=JSON.parse(localStorage.getItem('warlike.save.v1:scene-add-export:multi'));return {instances:raw.sceneSet.instances.map(i=>i.key),leaks:JSON.stringify(raw.entities).includes('_sceneKey')}});
 assert.deepEqual(saved.instances,['main#1','extra#1']);assert.equal(saved.leaks,false);ok('multi-scene save written: scene list present, runtime tags absent from objects');
 const before=await snap(page);
 await page.reload({waitUntil:'domcontentloaded'});await page.getByRole('button',{name:'Jouer',exact:true}).click();
 const allow=page.locator('#scriptTrustAllow');if(await allow.isVisible({timeout:1500}).catch(()=>false))await allow.click();
 await wait(page,async()=>(await globalThis.__WARLIKE_IMPORT__('js/core/runtime-session.js')).runtimeSession.phase==='ready');
 await page.evaluate(async()=>{const {queueLoadGame}=await globalThis.__WARLIKE_IMPORT__('js/core/game-session.js');queueLoadGame({},'multi')});await page.waitForTimeout(1200);
 s=await snap(page);assert.deepEqual(s.scenes,['main#1','extra#1']);assert.equal(s.count,before.count);assert.deepEqual(s.ids,before.ids);assert.equal(s.field.scenes,2);
 const kept=await page.evaluate(async()=>{const {state}=await globalThis.__WARLIKE_IMPORT__('js/core/state.js');return state.entities.filter(o=>o.fxEmitter).every(o=>o.fxEmitter.seed===7&&o.animatorController?.state==='Run'&&o.audioClip==='door'&&o.unknownLegacyComponent?.keep?.length===2)});
 assert.equal(kept,true);ok('after a page reload the multi-scene save restores both scenes, the same ids, animations, particles, audio and unknown components');
 await page.locator('canvas').first().click({position:{x:4,y:4},force:true}).catch(()=>{});
 await press(page,'u');s=await snap(page);assert.deepEqual(s.scenes,['main#1']);assert.equal(s.count,3);ok('restored session: C# UnloadSceneAsync works');
 // Repeated loads and unloads: nothing accumulates.
 const base=await snap(page);let maxId=Math.max(...base.ids);
 for(let i=0;i<20;i++){
  await press(page,'l');let c=await snap(page);assert.equal(c.scenes.length,2,'cycle '+i);assert.ok(Math.max(...c.ids)>maxId);maxId=Math.max(...c.ids);
  await press(page,'u');c=await snap(page);assert.equal(c.scenes.length,1);assert.equal(c.count,base.count,'objects after cycle '+i);assert.deepEqual(c.sizes.slice(0,6).map((n,k)=>n<=base.sizes[k]+6),[true,true,true,true,true,true],'runtime state bounded: '+c.sizes);
 }
 const end=await snap(page);assert.equal(new Set(end.ids).size,end.ids.length);assert.ok(end.sizes[3]<=base.sizes[3]+6,'cooldown table does not grow with cycles: '+end.sizes);
 ok('20 load/unload cycles: same object count, no id reuse, runtime tables bounded ('+end.sizes+')');
 assert.deepEqual(errors,[]);
 console.log(JSON.stringify({test:'scene-additive-export-browser '+MODE,result:'PASS',checks},null,1));
}catch(error){console.log(JSON.stringify({test:'scene-additive-export-browser '+MODE,result:'FAIL',error:String(error?.stack||error),errors,checks},null,1));process.exitCode=1}
finally{await browser.close();server.close()}
