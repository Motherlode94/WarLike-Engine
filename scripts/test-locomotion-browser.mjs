// ORIENT.01 — real models walking in an exported game (Chromium): every unit gets a Move order from a script, turns, and
// must travel with its drawn front leading. Pause, resume, a second order at 180°. Screenshots for the eye.
// WARLIKE_CHROMIUM: browser. Report and pictures: .validation-tools/locomotion/
import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {exportScene,serve,launch,play} from './ws-export-browser.mjs';
import {createCleanStarterScene3d} from '../js/core/clean-starter-scene.js';
import {createCharacterAnimatorGraph} from '../js/core/animator-model-template.js';
import {ensureBundledModels,model3dById} from '../js/assets/real-models-3d.js';
await ensureBundledModels();
const root=path.resolve(import.meta.dirname,'..'),out=path.join(root,'.validation-tools/locomotion');await mkdir(out,{recursive:true});
// [model, how it moves, the side of the model that is its front, seen on the pictures]
const MODELS=[['warlike-military-fluvia-rifleman','character','+z'],['warlike-tactical-modern-infantry-soldier','character','+z'],['quaternius-ultimatemodularwomen-soldier','character','+z'],
 ['quaternius-ultimateanimatedanimals-horse','animal','+z'],['warlike-vehicle-main-battle-tank','tracked','+z'],['warlike-tactical-modern-battle-tank','tracked','-x'],['warlike-tactical-modern-ifv-vehicle','tracked','-x'],['warlike-tactical-modern-self-propelled-howitzer','tracked','-x'],['quaternius-animatedtanks-tank','tracked','-x'],
 ['warlike-kit2-tank','tracked','+z'],['warlike-kit2-scout-jeep','wheeled','+z'],['warlike-vehicle-military-jeep','wheeled','+z'],['warlike-tactical-military-supply-cargo-truck','wheeled','+z'],['free-car-kit-sedan','wheeled','+z'],['warlike-car-compact-sedan','wheeled','+z']]
 .map(m=>process.env.WARLIKE_FRONTS?[...m.slice(0,2),'+z']:m);
const source=`using UnityEngine;using UnityEngine.AI;
public class Order : MonoBehaviour { public Vector3 by = new Vector3(4.5f,0f,0f); private Vector3 home; private NavMeshAgent agent;
 void Start(){ agent = GetComponent<NavMeshAgent>(); home = transform.position; }
 void Update(){ if(Input.GetKeyDown(KeyCode.G)) agent.SetDestination(home + by); if(Input.GetKeyDown(KeyCode.H)) agent.SetDestination(home); } }`;
const scene=createCleanStarterScene3d(),camera=scene.find(o=>o.sceneCamera3d);Object.assign(camera,{x:2*64,y:1650,elevation3d:27,rotation:180,rotationX3d:47,rotationZ3d:0});
const box=(m,s)=>{const b=m.normalizedSize||[1,1,1],k=s/Math.max(...b);return {w:b[0]*k*64,h:b[1]*k*64,depth3d:b[2]*k*64}};
const clipsOf=async m=>{const b=await readFile(path.join(root,m.url)),n=b.readUInt32LE(12);return (JSON.parse(b.subarray(20,20+n)).animations||[]).map(a=>({name:a.name,duration:1}))};
const animators=new Map();for(const [id,motion] of MODELS)if(motion==='character'||motion==='animal'){const g=createCharacterAnimatorGraph(await clipsOf(model3dById(id)));animators.set(id,g.graph||g)}
const units=MODELS.map(([id,motion,forwardAxis],i)=>{const m=model3dById(id);assert.ok(m,id);const s=motion==='character'?2:motion==='animal'?3:4.5;
 return {id:100+i,name:id,type:'mesh3d',assetId:id,model3dId:id,meshShape:'glb',x:(i%5*9.5-21)*64,y:(Math.floor(i/5)*7-8)*64,elevation3d:.25,...box(m,s),rotation:0,collision3d:false,animatorGraph:animators.get(id),
  navMeshAgent:{enabled:true,speed:motion==='character'?3:4,angularSpeed:160,acceleration:8,stoppingDistance:0,radius:.4,height:1.8,updateRotation:true,travelMode:'land'},locomotion:{enabled:true,forwardAxis,rotationOffset:0,motion,turnSpeed:0,turnRadius:2},
  warScripts:[{scriptId:'order',name:'Order.wls',enabled:true,unityAxes:true,values:{}}]}});
for(const o of scene)if(o.assetId==='primitive-platform'||/sol|ground|plane|plateforme/i.test(o.name))Object.assign(o,{x:-60*64,y:-60*64,w:120*64,depth3d:120*64});
const folder=await exportScene({entities:[...scene.filter(o=>o.type!=='player'),...units],mode:'3d',id:'locomotion',project:{scripts:[{id:'order',name:'Order.wls',language:'warscript',source,revision:1}]}});
const {server,origin}=await serve(folder),browser=await launch(),errors=[];let failed=null;
try{
 const page=await play(await browser.newContext({viewport:{width:1500,height:900}}),origin,{errors});
 const I=p=>`globalThis.__WARLIKE_IMPORT__('js/core/${p}')`,ev=(body,arg)=>page.evaluate(new Function('arg',`return (async()=>{const {state}=await ${I('state.js')};${body}})()`),arg),shot=n=>page.screenshot({path:path.join(out,n+'.png')});
 await page.waitForTimeout(20000);await shot('0-depart');
 const watch=async(order,ms)=>{await page.keyboard.press(order===1?'g':'h',{delay:120});return ev(`const units=state.entities.filter(o=>o.id>=100&&o.navMeshAgent),worst={};const {headingOf,headingTowards,wrapDegrees}=await ${I('facing.js')};
  const last=new Map(units.map(o=>[o,[o.x,o.y]])),end=performance.now()+arg.ms;
  while(performance.now()<end){await new Promise(r=>requestAnimationFrame(r));for(const o of units){const [x,y]=last.get(o),dx=o.x-x,dy=o.y-y;last.set(o,[o.x,o.y]);if(Math.hypot(dx,dy)>1)worst[o.name]=Math.max(worst[o.name]||0,Math.round(Math.abs(wrapDegrees(headingTowards(dx,dy)-headingOf(o)))))}}return worst`,{ms})};
 const go=await watch(1,4000);const clips=await ev(`return state.entities.filter(o=>o.animatorGraph&&o.id>=100).map(o=>[o.name,(o._animatorFrame?.samples||[]).filter(x=>x.weight>.05).map(x=>x.clip)])`);console.log('Animations en marche',JSON.stringify(clips));await shot('1-en-marche-vers-la-droite');
 const pose=()=>ev(`return state.entities.filter(o=>o.id>=100).map(o=>[o.x,o.y,o.rotation])`),phase=p=>ev(`(await ${I('game-session.js')}).setGamePhase(arg)`,p);
 await phase('paused');await page.waitForTimeout(300);const still=await pose();await page.waitForTimeout(700);assert.deepEqual(await pose(),still,'Pause : rien ne bouge ni ne tourne');await phase('playing');
 await page.waitForTimeout(6000);await shot('2-arrives');const back=await watch(2,25000);await shot('3-retour');
 console.log(JSON.stringify({go,back},null,1));
 for(const r of [go,back]){assert.equal(Object.keys(r).length,MODELS.length,'toutes les unités ont bougé');for(const [name,a] of Object.entries(r))assert.ok(a<=46,name+' : '+a+'°')}
 assert.deepEqual(errors,[]);
}catch(e){failed=e}finally{await browser.close();server.close();await writeFile(path.join(out,'report.json'),JSON.stringify({test:'locomotion-browser',result:failed?'FAIL':'PASS',error:failed?.message,errors},null,1))}
if(failed)throw failed;console.log('PASS locomotion-browser');
