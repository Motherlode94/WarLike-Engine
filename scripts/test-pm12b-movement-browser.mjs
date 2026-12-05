import assert from 'node:assert/strict';
import {readFile,mkdir,writeFile,rm} from 'node:fs/promises';
import {exportScene,serve,launch,until} from './ws-export-browser.mjs';
import {defaultCharacterController} from '../js/core/character-controller-3d.js';
const output='.validation-tools/pm12b-movement';
await mkdir(output,{recursive:true});
const report={result:'FAIL',checks:[],errors:[]};
let browser;
try{
 browser=await launch();
 for(const mode of ['2d','3d']){
  const name=mode==='2d'?'PlatformerMovement':'PlayerMovement3D';
  const source=await readFile(new URL('../examples/gameplay/'+mode+'/'+name+'.wls',import.meta.url),'utf8');
  const inputSource=`using UnityEngine;
public class InputProbe : MonoBehaviour {
 public int frames;
 public int presses;
 public int releases;
 void Update(){
  frames++;
  if(Input.GetActionDown("use")) presses++;
  if(Input.GetActionUp("use")) releases++;
 }
}`;
  const scripts=[{id:'move',name:name+'.wls',language:'warscript',source,revision:1},{id:'input',name:'InputProbe.wls',language:'warscript',source:inputSource,revision:1}];
  const hero={id:1,name:'Hero',type:'object',x:0,y:0,w:32,h:64,depth3d:32,elevation3d:1,rotation:0,color:'#4c9be8',...(mode==='3d'?{assetId:'primitive-capsule',characterController:defaultCharacterController()}:{rigidbody2d:{enabled:true,bodyType:'dynamic',mass:1,gravityScale:0,vx:0,vy:0},boxCollider2d:{enabled:true}}),inputActions:{enabled:true,customActions:{use:'v'}},warScripts:[{scriptId:'move',name:name+'.wls',source,enabled:true,values:{walkSpeed:3,gravity:0,faceMovement:false},unityAxes:true},{scriptId:'input',name:'InputProbe.wls',source:inputSource,enabled:true,values:{},unityAxes:true}]};
  const folder=await exportScene({entities:[hero],mode,id:'pm12b-'+mode,project:{scripts}});
  const {server,origin}=await serve(folder),context=await browser.newContext({viewport:{width:1280,height:800}});
  try{
   const page=await context.newPage();
   page.on('pageerror',e=>report.errors.push(e.message));
   await page.route('**/*',route=>{const url=new URL(route.request().url());return url.origin===origin||['data:','blob:'].includes(url.protocol)?route.continue():route.abort()});
   await page.goto(origin+'/',{waitUntil:'domcontentloaded'});
   await page.getByRole('button',{name:'Jouer',exact:true}).click();
   const deadline=Date.now()+120000;let startup;
   do{
    if(await page.locator('#scriptTrustAllow').isVisible())await page.locator('#scriptTrustAllow').click();
    startup=await page.evaluate(async()=>{const {runtimeSession}=await globalThis.__WARLIKE_IMPORT__('js/core/runtime-session.js');const {gameSession}=await globalThis.__WARLIKE_IMPORT__('js/core/game-session.js');const {state}=await globalThis.__WARLIKE_IMPORT__('js/core/state.js');return {phase:runtimeSession.phase,error:runtimeSession.error,notice:gameSession.notice,playing:state.playing}});
    if(startup.error||(!startup.playing&&startup.notice))throw Error(JSON.stringify(startup));
    if(startup.phase==='ready')break;
    await page.waitForTimeout(100);
   }while(Date.now()<deadline);
   assert.equal(startup.phase,'ready',JSON.stringify(startup));
   const snapshot=async()=>{const {state}=await globalThis.__WARLIKE_IMPORT__('js/core/state.js');const o=state.entities.find(e=>e.id===1),r=o?.warScripts?.[1]?.runtime;return {x:o?.x,frames:r?.fields?.frames||0,presses:r?.fields?.presses||0,releases:r?.fields?.releases||0,errors:o?.warScripts?.map(s=>s.runtime?.error).filter(Boolean)||[]}};
   await until(page,new Function('return ('+snapshot.toString()+')().then(s=>s.frames>2?s:null)'),null,{timeout:60000});
   const start=await page.evaluate(snapshot);
   await page.keyboard.down('d');
   try{await until(page,new Function('x','return ('+snapshot.toString()+')().then(s=>s.x>x+32?s:null)'),start.x,{timeout:30000})}finally{await page.keyboard.up('d')}
   const released=await page.evaluate(snapshot);
   await until(page,new Function('n','return ('+snapshot.toString()+')().then(s=>s.frames>=n?s:null)'),released.frames+8);
   const settled=await page.evaluate(snapshot);
   const final=await until(page,new Function('n','return ('+snapshot.toString()+')().then(s=>s.frames>=n?s:null)'),settled.frames+8);
   assert.ok(Math.abs(final.x-settled.x)<1,mode+' released movement must stop');
   await page.keyboard.down('v');
   try{await until(page,new Function('return ('+snapshot.toString()+')().then(s=>s.presses===1?s:null)'))}finally{await page.keyboard.up('v')}
   const edges=await until(page,new Function('return ('+snapshot.toString()+')().then(s=>s.releases===1?s:null)'));
   assert.equal(edges.presses,1);assert.deepEqual(edges.errors,[]);
   report.checks.push(mode+' standalone: movement, release and remapped input edges');
   await page.screenshot({path:output+'/'+mode+'.png'});
  }finally{await context.close();server.closeAllConnections();await new Promise(r=>server.close(r));await rm(folder,{recursive:true,force:true})}
 }
 assert.deepEqual(report.errors,[]);report.result='PASS';
}catch(e){report.error=String(e.stack||e);process.exitCode=1}
finally{await browser?.close();await writeFile(output+'/report.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2))}
