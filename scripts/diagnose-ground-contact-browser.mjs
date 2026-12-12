// FIX.3D.01 — distinguish geometry clearance from detached directional shadows.
// This is a diagnostic, not a corrective patch. No production files or assets are changed.
// npm run build:runtime && node scripts/diagnose-ground-contact-browser.mjs
import assert from 'node:assert/strict';
import path from 'node:path';
import {mkdir,writeFile} from 'node:fs/promises';
import {serve,launch,until} from './ws-export-browser.mjs';
import {warlikeRealisticModels3d as models} from '../js/assets/warlike-realistic-assets.js';

const root=path.resolve(import.meta.dirname,'..');
const output=path.join(root,'.validation-tools/fix3d01-ground-contact');
await mkdir(output,{recursive:true});
const selected=[
 models.find(a=>a.name==='France Soldier'),
 models.find(a=>a.name==='Soldier Light Uniform'),
 models.find(a=>a.name==='Soldier Light Uniform · Rigged'),
 models.find(a=>a.name==='Main Battle Tank')
];
assert.ok(selected.every(Boolean),'Diagnostic catalogue records missing');
const L=m=>`(globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/${m}'):import('/js/${m}'))`;
const run=(p,code,arg=null)=>p.evaluate(new Function('arg',`return (async()=>{${code}})()`),arg);
const report={status:'INCOMPLETE',httpErrors:[],pageErrors:[],consoleErrors:[],models:[],limitations:['Computed clearance is bind-pose geometry only, not a sampled animated pose.','This fixture uses the catalogue prefab API with explicit surface elevation; original mouse placement must be reproduced separately.','Screenshots require human visual review.','This test does not certify offline export or hardware GPU performance.']};
let server,browser;
async function measure(page,modelId){
 return run(page,`const [{state},{objectBounds3d},{getModelGeometry},{glbVisualPlacement3d},{colliderGeometry3d,colliderPosition3d}]=await Promise.all([
 ${L('core/state.js')},${L('core/viewport-3d-shared.js')},${L('assets/real-models-3d.js')},${L('core/glb-visual-transform-3d.js')},${L('core/collider-3d.js')}]);
 const o=state.entities.find(e=>e.model3dId===arg),floor=state.entities.find(e=>e.name==='Terrain');
 if(!o||!floor)throw Error('Missing fixture object');
 const g=await getModelGeometry(arg),b=objectBounds3d(o),p=glbVisualPlacement3d(b,Number(o.elevation3d)||0,g.normalizedSize);
 if(o.rotationX3d||o.rotationZ3d||o.parentId!=null||Array.isArray(o.worldMatrix3d))throw Error('Fixture requires an upright, unparented object');
 let lo=Infinity,hi=-Infinity;
 for(const part of g.parts)for(let i=1;i<part.vertices.length;i+=6){const y=p.position[1]+part.vertices[i]*p.scale[1];lo=Math.min(lo,y);hi=Math.max(hi,y)}
 const fb=objectBounds3d(floor),top=fb.y+fb.h/2,c=colliderGeometry3d(o),cp=colliderPosition3d(o,c);
 return {playing:state.playing,elevation:o.elevation3d,floorTop:top,bindMinY:lo,bindMaxY:hi,bindClearance:lo-top,
  dimensions:[o.w,o.h,o.depth3d],normalizedSize:g.normalizedSize,sourceSize:g.sourceSize,
  rigged:!!g.rig,clips:g.rig?.animations?.map(a=>a.name)||[],collision:o.collision3d,rigidbody:!!o.rigidbody3d,
  collider:{geometry:c,position:cp,active:o.collision3d===true},grounded:o.grounded3d??null};`,modelId);
}
async function ready(page,id){
 return until(page,new Function('id',`return ${L('core/viewport-3d-shared.js')}.then(({view3d})=>view3d.modelDiagnostics?.().find(d=>d.id===id&&d.status==='ready'))`),id,{timeout:90000});
}
try{
 server=await serve(root);browser=await launch();
 for(const a of selected){
  const row={id:a.id,name:a.name,stages:{}};report.models.push(row);
  const context=await browser.newContext({viewport:{width:1440,height:960},deviceScaleFactor:1});
  try{
   const page=await context.newPage();page.setDefaultTimeout(90000);
   page.on('response',r=>{if(r.status()>=400)report.httpErrors.push({id:a.id,status:r.status(),url:r.url(),type:r.request().resourceType()})});
   page.on('requestfailed',r=>report.httpErrors.push({id:a.id,url:r.url(),failure:r.failure()?.errorText,type:r.resourceType()}));
   page.on('pageerror',e=>report.pageErrors.push({id:a.id,message:e.message}));
   page.on('console',m=>{if(m.type()==='error')report.consoleErrors.push({id:a.id,message:m.text(),location:m.location()})});
   await page.goto(server.origin,{waitUntil:'load'});await page.locator('body.reference-engine').waitFor();
   await run(page,`const [{createProject},{state,notify},{prefab3d},{createCleanStarterScene3d},{objectBounds3d,view3d}]=await Promise.all([
    ${L('core/project-hub.js')},${L('core/state.js')},${L('assets/catalog-3d.js')},${L('core/clean-starter-scene.js')},${L('core/viewport-3d-shared.js')}]);
    createProject('Ground diagnostic '+arg,'3d');state.entities=createCleanStarterScene3d();
    const floor=state.entities.find(e=>e.name==='Terrain'),fb=objectBounds3d(floor),top=fb.y+fb.h/2,o=prefab3d(arg,10,0,0);
    if(!o||o.model3dId!==arg)throw Error('Missing catalogue prefab');
    o.x=-o.w/2;o.y=-o.depth3d/2;o.elevation3d=top;
    state.entities.push(o);state.nextId=11;state.selected=[];notify();
    const extent=Math.max(o.w,o.h,o.depth3d)/64,camera=state.entities.find(e=>e.sceneCamera3d);
    camera.x=0;camera.y=Math.max(4,extent*2.5)*64;camera.elevation3d=top+o.h/128+extent*.45;camera.rotation=180;camera.rotationX3d=10;
    Object.assign(view3d,{target:[0,top+o.h/128,0],yaw:.55,pitch:.25,radius:Math.max(3,extent*2.5)});`,a.id);
   await page.locator('#hubClose').click();await page.locator('#hubOverlay').waitFor({state:'hidden'});
   row.stages.editor={diagnostics:await ready(page,a.id),measurement:await measure(page,a.id)};
   await page.locator('#canvas3d').screenshot({path:path.join(output,a.id+'-editor.png')});
   await page.locator('#play').click();
   await until(page,new Function(`return ${L('core/runtime-session.js')}.then(m=>m.runtimeSession.phase==='ready')`),null,{timeout:90000});
   row.stages.play={diagnostics:await ready(page,a.id),measurement:await measure(page,a.id)};
   await page.locator('#canvas3d').screenshot({path:path.join(output,a.id+'-play.png')});
   await run(page,`(await ${L('core/render-quality.js')}).setRenderQuality({shadows3d:false});`);
   // Allow two frames for the rendering change, without changing scene transforms.
   await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
   row.stages.shadowsDisabled={measurement:await measure(page,a.id)};
   await page.locator('#canvas3d').screenshot({path:path.join(output,a.id+'-play-no-shadows.png')});
   await page.locator('#play').click();
   await until(page,new Function(`return ${L('core/state.js')}.then(m=>!m.state.playing)`));
   row.stages.stopped={measurement:await measure(page,a.id)};
  }catch(e){row.failure=String(e.stack||e);}
  finally{await context.close();}
  await writeFile(path.join(output,'report.json'),JSON.stringify(report,null,2));
 }
 report.status=report.models.every(m=>!m.failure)?'MEASURED_REVIEW_REQUIRED':'INCOMPLETE';
 if(report.status==='INCOMPLETE')process.exitCode=1;
}finally{await browser?.close();if(server){server.server.closeAllConnections();await new Promise(r=>server.server.close(r));}await writeFile(path.join(output,'report.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));}
