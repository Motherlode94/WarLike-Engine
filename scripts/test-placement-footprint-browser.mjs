// FP.07 Placement Footprint — real interactive test in exported 3D games (Chromium, real mouse and keyboard), seen from
// a perspective camera and from an isometric (orthographic) camera. The game's C# script previews either a square
// tower (no footprint: its rectangle) or a round tower (Placement Footprint: circle), keys 1 / 2. At the same point
// near a rock's corner, the square tower is red, the round one green — and the round one is built there; the outline
// drawn on the ground is the circle.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {exportScene,serve,launch,play} from './ws-export-browser.mjs';
const root=path.resolve(import.meta.dirname,'..'),output=path.join(root,'.validation-tools/placement-footprint');
await mkdir(output,{recursive:true});
const report={test:'placement-footprint-browser',result:'FAIL',checks:[],errors:[]};
const I=p=>`globalThis.__WARLIKE_IMPORT__('js/core/${p}')`;
const BUILDER=30;
const source=`using UnityEngine;
// Game code (not engine): keys 1 / 2 choose the tower, the mouse moves its ghost, left click builds.
public class Builder : MonoBehaviour {
 public int placed; public bool valid; public string model = "SquareTower";
 void Update(){
  if(Input.GetKeyDown(KeyCode.Alpha1)) model = "SquareTower";
  if(Input.GetKeyDown(KeyCode.Alpha2)) model = "RoundTower";
  Ray r = Camera.main.ScreenPointToRay(Input.mousePosition);
  if(Physics.Raycast(r, out RaycastHit hit, 500f)){
   Vector3 p = hit.point; p.y = 0.25f;
   valid = Placement.Preview(GameObject.Find(model), p, 0f, 0f);
   if(Input.GetMouseButtonDown(0)){ GameObject c = Placement.Confirm(); if(c != null) placed = placed + 1; }
  }
 }
}`;
const {createCleanStarterScene3d}=await import(root+'/js/core/clean-starter-scene.js');
const cameras={perspective:{x:0,y:900,elevation3d:16,rotation:180,rotationX3d:58},
 isometric:{x:896,y:896,elevation3d:14,rotation:135,rotationX3d:35.26,sceneCamera3d:{...createCleanStarterScene3d()[0].sceneCamera3d,projection:'orthographic',orthographicSize:7}}};
const tower=(id,name,extra={})=>({id,name,type:'object',assetId:'primitive-cylinder',x:-3000-id*200,y:-3000,w:128,h:160,depth3d:128,elevation3d:.25,color:'#c9b07a',collision3d:true,solid3d:true,...extra});
// The rock's corner at (0, 0) m; the towers are 2 m wide (circle radius 1 m). At centre (1.85, 1.85) m from... the
// square (±1 m) reaches the rock, the circle (r 1 m, 0.85·√2 = 1.2 m to the corner) does not.
const rock={id:11,name:'Rock',type:'object',assetId:'primitive-cube',x:-128,y:-128,w:128,h:64,depth3d:128,elevation3d:.25,color:'#7d7468',collision3d:true,solid3d:true};
const spot={x:.85*64,y:.85*64}; // tower centre, scene pixels (the building stands centred on the point)
let browser;
try{
 browser=await launch();
 await writeFile(path.join(output,'Builder.cs'),source);
 for(const [label,camera] of Object.entries(cameras)){
  const scene=createCleanStarterScene3d();Object.assign(scene.find(o=>o.id===1),camera);
  const entities=[...scene,tower(20,'SquareTower'),tower(21,'RoundTower',{placementFootprint:{enabled:true,shape:'circle',width:0,depth:0,radius:0,points:'',offsetX:0,offsetZ:0}}),rock,
   {id:BUILDER,name:'Builder',type:'object',x:0,y:0,w:16,h:16,visible:false,warScripts:[{scriptId:'b',name:'Builder.wls',source,enabled:true,values:{},unityAxes:true}]}];
  const folder=await exportScene({entities,mode:'3d',id:'fp07-footprint-'+label,project:{scripts:[{id:'b',name:'Builder.wls',language:'warscript',source,revision:1}]}});
  const {server,origin}=await serve(folder);
  try{
   const context=await browser.newContext({viewport:{width:1280,height:800}}),page=await play(context,origin,{errors:report.errors});
   page.on('console',m=>{if(m.type()==='error')report.errors.push(label+' console: '+m.text().slice(0,300))});await page.waitForTimeout(800);
   const ev=(body,arg=null)=>page.evaluate(new Function('arg',`return (async()=>{${body}})()`),arg);
   const frames=(n=5)=>page.evaluate(n=>new Promise(r=>{let i=0;const f=()=>++i>=n?r():requestAnimationFrame(f);requestAnimationFrame(f)}),n);
   const screen=(x,y,h=.25)=>ev(`const [{view3d},{project3d}]=await Promise.all([${I('viewport-3d-shared.js')},${I('viewport-3d-picking.js')}]);const c=document.querySelector('#canvas3d'),r=c.getBoundingClientRect(),p=project3d([arg.x/64,arg.h,arg.y/64],view3d.lastCamera,c.width,c.height);return p&&{x:r.left+p.x*r.width/c.width,y:r.top+p.y*r.height/c.height}`,{x,y,h});
   const look=()=>ev(`const [{state},{ghostObjects},{placementPreview},{markerStrips}]=await Promise.all([${I('state.js')},${I('ghost-preview.js')},${I('placement-preview.js')},${I('ground-markers.js')}]);const r=state.entities.find(o=>o.id===arg).warScripts[0].runtime;if(r.error)throw Error('Builder.cs: '+r.error);
    const strip=markerStrips(state.entities,'3d').find(s=>s.points.length>4);
    return {fields:r.fields,ghost:ghostObjects(state.entities,'3d')[0]?._ghost.state??null,plan:placementPreview('placement:'+arg),outline:strip?strip.points.length:0,built:state.entities.filter(o=>String(o.name).startsWith('RoundTower')&&o.id!==21).map(o=>({x:o.x,y:o.y}))}`,BUILDER);
   const p=await screen(spot.x,spot.y);await page.mouse.move(p.x,p.y);await frames();
   let s=await look();assert.equal(s.fields.model,'SquareTower');assert.equal(s.ghost,'invalid',label+': the square tower reaches the rock: red');
   await page.screenshot({path:path.join(output,label+'-1-square-red.png')});
   await page.keyboard.press('2');await frames();s=await look();
   assert.equal(s.fields.model,'RoundTower');assert.equal(s.ghost,'valid',label+': the round footprint clears the corner: green');assert.equal(s.outline,25,label+': the circle outlined on the ground');
   await page.screenshot({path:path.join(output,label+'-2-round-green.png')});
   const shown=s.plan;await page.mouse.click(p.x,p.y);await frames();s=await look();
   assert.equal(s.fields.placed,1);assert.deepEqual(s.built,[{x:shown.probe.x,y:shown.probe.y}],label+': built exactly at the ghost');
   await page.screenshot({path:path.join(output,label+'-3-built.png')});
   report.checks.push(label+' camera, exported 3D game, C# script, real mouse and keyboard: at the same point the square tower (no footprint) is red, the round tower (circle footprint) green with its circle outlined, and is built exactly there');
   await context.close();
  }finally{server.close()}
 }
 assert.deepEqual(report.errors,[]);
 report.result='PASS';
}catch(error){report.failure=String(error?.stack||error).slice(0,1800);process.exitCode=1}
finally{await browser?.close();await writeFile(path.join(output,'report.json'),JSON.stringify(report,null,1));console.log(JSON.stringify(report,null,1))}
