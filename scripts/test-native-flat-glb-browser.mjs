import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir,mkdtemp,rm} from 'node:fs/promises';
import path from 'node:path';
import {tmpdir} from 'node:os';
import {flatGlbFixture} from '../tests/flat-glb-fixtures.mjs';
import {materialProbeGlb} from '../tests/material-probe-fixture.mjs';
import {serve,launch,play,until} from './ws-export-browser.mjs';

const root=path.resolve(import.meta.dirname,'..');
const out=path.join(root,'.validation-tools/native-flat-glb');
await mkdir(out,{recursive:true});
const fixtures=[...([0,1,2].map(axis=>({name:'flat-axis-'+axis,axis,buffer:flatGlbFixture({axis})}))),{name:'complete',axis:null,buffer:materialProbeGlb()}];
for(const f of fixtures)await writeFile(path.join(out,f.name+'.glb'),new Uint8Array(f.buffer));
const report={result:'FAIL',checks:[],errors:[],stages:{}};
const mark=message=>{report.checks.push(message);console.log(message);};
const L=m=>`(globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/${m}'):import('/js/${m}'))`;
const run=(page,code,arg=null)=>page.evaluate(new Function('arg',`return (async()=>{${code}})()`),arg);
let browser,editorServer,gameServer,folder;

async function materials(page,actors){
 return run(page,`const {getModelGeometry}=await ${L('assets/real-models-3d.js')};
  const hash=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),v=>v.toString(16).padStart(2,'0')).join('');
  const map=async m=>m?{image:await hash(m.texture.bytes),mime:m.texture.mimeType,wrap:[m.texture.wrapS,m.texture.wrapT],uv:await hash(m.texcoords)}:null;
  const result={};for(const actor of arg){const g=await getModelGeometry(actor.modelId);result[actor.name]={warnings:g.materialWarnings,parts:await Promise.all(g.parts.map(async p=>({
   name:p.materialName,color:p.color,metallic:p.metallic,roughness:p.roughness,emissive:p.emissive,unlit:p.unlit,
   normalScale:p.normalScale,occlusionStrength:p.occlusionStrength,alphaMode:p.alphaMode,alphaCutoff:p.alphaCutoff,
   base:await map(p.texture?{texture:p.texture,texcoords:p.texcoords}:null),maps:Object.fromEntries(await Promise.all(Object.entries(p.materialMaps).map(async([k,v])=>[k,await map(v)])))
  })))};}return result;`,actors);
}

async function ready(page,actors){
 await until(page,new Function('ids',`return ${L('core/viewport-3d-shared.js')}.then(({view3d})=>{
  const rows=view3d.modelDiagnostics?.()||[];return ids.every(id=>rows.some(r=>r.id===id&&r.status==='ready'));})`),actors.map(a=>a.modelId),{timeout:90000});
 const diagnostics=await run(page,`const {view3d}=await ${L('core/viewport-3d-shared.js')};return view3d.modelDiagnostics().filter(r=>arg.includes(r.id));`,actors.map(a=>a.modelId));
 assert.deepEqual(diagnostics.flatMap(d=>d.warnings),[],'Every imported texture must decode without a GPU diagnostic');
 for(const d of diagnostics)assert.ok(d.triangles>0);
 return diagnostics;
}

async function pixels(page,actors){
 return run(page,`const [{view3d},{project3d},{state}]=await Promise.all([${L('core/viewport-3d-shared.js')},${L('core/viewport-3d-picking.js')},${L('core/state.js')}]);
  const capture=()=>new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('No material frame')),30000);
   document.dispatchEvent(new CustomEvent('warlike:capture-frame',{detail:{resolve:v=>{clearTimeout(timer);resolve(v);}}}));});
  // Keep the actual WebGL pixel grid identical in Editor Play and the offline player.
  // A specular highlight on the probe can otherwise occupy a different subset of
  // pixels despite identical material inputs and world-space sampling coordinates.
  const host=document.getElementById('viewport'),surface=view3d.gl?.canvas;
  if(!host||!surface)throw Error('Missing 3D viewport for material certification');
  for(const node of [host,surface]){
   for(const [key,value] of Object.entries({width:'800px',height:'600px','min-width':'800px','min-height':'600px','max-width':'800px','max-height':'600px','box-sizing':'border-box',padding:'0',border:'0',flex:'none'}))node.style.setProperty(key,value,'important');
  }
  // The runtime's adaptive resolution controller otherwise overrides renderScale every frame.
  // Freeze it only in this browser test; normal games retain adaptive resolution.
  view3d.dynamicResolution=false;
  view3d.renderScale=1;
  const points=[[0,0],[.15,0],[-.15,0],[0,.15],[0,-.15]],result={};
  const rows=arg.map(a=>state.entities.find(o=>o.model3dId===a.modelId));
  if(rows.some(o=>!o))throw Error('Missing material actor');
  const before=rows.map(o=>({x:o.x,y:o.y,elevation3d:o.elevation3d,visible:o.visible}));
  try{for(let index=0;index<arg.length;index++){
   // Each control occupies exactly the same world location. Otherwise its
   // view vector/specular response could differ even if a map were ignored.
   rows.forEach(o=>{o.visible=false;});Object.assign(rows[index],{x:-64,y:-64,elevation3d:3,visible:true});
   await capture(); // Complete a frame with the new visibility and raster dimensions.
   const image=new Image();image.src=await capture();await image.decode();
   if(image.width!==800||image.height!==600)throw Error('Material certification raster differs: '+image.width+'×'+image.height);
   const c=document.createElement('canvas');c.width=image.width;c.height=image.height;const ctx=c.getContext('2d');ctx.drawImage(image,0,0);
   result[arg[index].name]=points.map(([dx,dy])=>{const p=project3d([dx,4+dy,0],view3d.lastCamera,c.width,c.height);
   if(!p||p.x<2||p.y<2||p.x>=c.width-2||p.y>=c.height-2)throw Error('Material probe outside the viewport: '+arg[index].name);
   const radius=Math.max(1,Math.round(c.height/300)),size=radius*2+1;
   const d=ctx.getImageData(Math.round(p.x)-radius,Math.round(p.y)-radius,size,size).data,s=[0,0,0];
   for(let i=0;i<d.length;i+=4)for(let k=0;k<3;k++)s[k]+=d[i+k];return s.map(v=>Math.round(v/(d.length/4)));});
  }}finally{rows.forEach((o,i)=>Object.assign(o,before[i]));}
  return result;`,actors);
}
async function physicsPlanes(page,actors){
 return run(page,`const [{getModelGeometry},physics,mesh,{objectBounds3d},{rotationQuaternion3d},{glbVisualPlacement3d}]=await Promise.all([${L('assets/real-models-3d.js')},${L('core/rapier-physics-3d.js')},${L('core/unity-physics-3d.js')},${L('core/viewport-3d-shared.js')},${L('core/collider-3d.js')},${L('core/glb-visual-transform-3d.js')}]);
 const R=await physics.loadRapier3d();if(!R)throw Error('Rapier unavailable');const results=[];
 const rotate=(v,q)=>{const t=[2*(q.y*v[2]-q.z*v[1]),2*(q.z*v[0]-q.x*v[2]),2*(q.x*v[1]-q.y*v[0])];return [v[0]+q.w*t[0]+q.y*t[2]-q.z*t[1],v[1]+q.w*t[1]+q.z*t[0]-q.x*t[2],v[2]+q.w*t[2]+q.x*t[1]-q.y*t[0]]};
 for(const actor of arg.filter(a=>a.axis!==null)){
  const g=await getModelGeometry(actor.modelId),vertices=[];for(const p of g.parts)for(let i=0;i<p.vertices.length;i+=6)vertices.push(...p.vertices.slice(i,i+3));mesh.setMeshColliderSource(actor.modelId,new Float32Array(vertices),g.normalizedSize);
  for(const sync of [false,true]){
   const o={id:1,name:'Flat rotation probe',type:'mesh3d',model3dId:actor.modelId,x:128,y:-64,w:9,h:.2,depth3d:11,elevation3d:2,rotationX3d:0,rotation:0,rotationZ3d:90,collision3d:true,meshCollider:{enabled:true,convex:false}},scene=physics.createRapierScene(R,[o]);
   try{if(scene.errors.length)throw Error(scene.errors.join('; '));let error=0;
    for(const angles of [[0,0,0],[37,81,-29],[-80,125,48]]){
     [o.rotationX3d,o.rotation,o.rotationZ3d]=angles;if(sync&&!physics.synchronizeRapierScene(scene,[o]))throw Error('Unexpected shape rebuild');
     const p=glbVisualPlacement3d(objectBounds3d(o),o.elevation3d,g.normalizedSize),normal=rotate([0,1,2].map(a=>a===actor.axis?1:0),rotationQuaternion3d(o)),hit=physics.raycastRapierScene3d(scene,p.position.map((v,i)=>v+normal[i]*3),normal.map(v=>-v),[o],{target:()=>true});
     if(!hit)throw Error('Flat collider missed after rotation');error=Math.max(error,Math.abs(hit.distance-3));
    }
    if(error>1e-5)throw Error('Flat collider drift: '+error);results.push({axis:actor.axis,synchronize:sync,maxDistanceError:error});
   }finally{physics.disposeRapierScene(scene)}
  }
 }return results;`,actors);
}
function verifyEffects(p){
 for(const [name,points] of Object.entries(p))assert.ok(points.every(rgb=>rgb.every(Number.isFinite)&&rgb.some((v,k)=>Math.abs(v-[16,32,48][k])>10)),'Surface must draw real PBR pixels: '+name+' '+JSON.stringify(points));
}
function comparePixels(a,b,label){
 const delta=Math.max(...Object.keys(a).flatMap(name=>a[name].flatMap((rgb,i)=>rgb.map((v,k)=>Math.abs(v-b[name][i][k])))));
 assert.ok(delta<=6,label+': RGB drift exceeds 6/255 ('+delta+'): '+JSON.stringify({a,b}));
 return delta;
}
async function quality(page){await run(page,`const {setRenderQuality}=await ${L('core/render-quality.js')};setRenderQuality({graphics3d:'legacy',shadows3d:false,exposure3d:1,fog3d:0});`);}

try{
 editorServer=await serve(root);browser=await launch();
 const context=await browser.newContext({viewport:{width:1440,height:960},deviceScaleFactor:1,acceptDownloads:true});
 const page=await context.newPage();page.setDefaultTimeout(90000);
 page.on('pageerror',e=>report.errors.push('Editor: '+e.message));
 page.on('console',m=>{if(m.type()==='error')report.errors.push('Editor console: '+m.text());});
 page.on('dialog',d=>d.type()==='prompt'?d.accept('Material certification'):d.accept());
 await page.goto(editorServer.origin,{waitUntil:'load'});await page.locator('body.reference-engine').waitFor();
 const projectId=await run(page,`return (await ${L('core/project-hub.js')}).createProject('Native flat GLB validation','3d');`);
 await page.locator('#hubClose').click();await page.locator('#hubOverlay').waitFor({state:'hidden'});
 // Delay image decoding, not geometry: the production renderer must become
 // drawable before a material image resolves.
 await page.evaluate(()=>{
  const original=globalThis.createImageBitmap.bind(globalThis);
  let release;const gate=new Promise(resolve=>{release=resolve});
  globalThis.createImageBitmap=async(...args)=>{await gate;return original(...args)};
  globalThis.__releaseMaterialStreaming=()=>{globalThis.createImageBitmap=original;release()};
 });
 const actors=[];
 for(let i=0;i<fixtures.length;i++){
  const f=fixtures[i];
  await page.locator('input[aria-label="Importer modèle 3D GLB"]').setInputFiles(path.join(out,f.name+'.glb'));
  const model=await until(page,new Function('name',`return ${L('assets/real-models-3d.js')}.then(m=>[...m.importedModels3d.values()].find(a=>a.name===name)?.id)`),f.name,{timeout:30000});
  const center=[(i%3-1)*3.5,7-Math.floor(i/3)*3];
  actors.push({name:f.name,modelId:model,center,axis:f.axis});
 }
 await run(page,`const [{state,notify},{gameProject},{defaultSceneCamera},{defaultRenderSettings}]=await Promise.all([${L('core/state.js')},${L('core/game-project.js')},${L('core/scene-camera-3d.js')},${L('core/render-settings.js')}]);
  state.entities=[{id:1,name:'Material Camera',type:'object',x:0,y:768,w:32,h:32,depth3d:32,elevation3d:4,rotation:180,visible:false,
   sceneCamera3d:{...defaultSceneCamera(),mode:'free',projection:'orthographic',orthographicSize:6,clearFlags:'solidColor',backgroundColor:'#102030'}},
   {id:2,name:'Material Sun',type:'object',x:0,y:0,w:32,h:32,visible:false,rotation:180,rotationX3d:25,lightType:'directional',lightDirectionMode:'transform',lightEnabled:true,lightIntensity:1.25,lightColor:'#ffffff'},
   ...arg.map((a,i)=>({id:i+10,name:a.name,type:'mesh3d',shape:'glb',meshShape:'glb',model3dId:a.modelId,assetId:a.modelId,x:a.center[0]*64-64,y:-64,elevation3d:a.center[1]-1,w:128,h:128,depth3d:128,rotation:a.axis===0?90:0,rotationX3d:a.axis===1?90:0,rotationZ3d:0,visible:true,collision3d:false,color:'#ffffff'}))];
  state.nextId=30;state.selected=[];gameProject.lighting={...defaultRenderSettings(),ambientSource:'color',ambientColor:'#ffffff',ambientIntensity:1,fog:false};notify();
  if(!(await ${L('core/project-hub.js')}).saveProject())throw Error('Cannot save material project');`,actors);
 try{
  const streaming=await until(page,new Function('id',`return ${L('core/viewport-3d-shared.js')}.then(({view3d})=>{const row=view3d.modelDiagnostics?.().find(r=>r.id===id);return row?.geometryReady&&row.textureStatus==='streaming'&&row.texturesTotal>0?row:null;})`),actors.find(a=>a.axis===1).modelId,{timeout:30000});
  assert.equal(streaming.texturesLoaded,0,'geometry becomes ready before the gated material images');
  report.stages.streaming=streaming;
  mark('GLB geometry is drawable while material images are still pending');
 }finally{await page.evaluate(()=>globalThis.__releaseMaterialStreaming?.());}
 await quality(page);
 const baseline=await materials(page,actors);
 for(const v of Object.values(baseline))assert.deepEqual(v.warnings,[]);
 assert.equal(Object.keys(baseline.complete.parts[0].maps).length,4);assert.ok(baseline.complete.parts[0].base);
 const dimensions=await run(page,`const {getModelGeometry}=await ${L('assets/real-models-3d.js')};return Promise.all(arg.map(async a=>{const g=await getModelGeometry(a.modelId);return {axis:a.axis,size:g.normalizedSize,triangles:g.triangleCount};}));`,actors);
 for(const d of dimensions)if(d.axis!==null){assert.equal(d.size[d.axis],0);assert.equal(d.triangles,2);}else assert(d.size.every(n=>n>0));
 report.bounds=dimensions;
 mark('Three zero-thickness axes and a volumetric control imported through the GLB field; exact zero bounds and all PBR maps retained');
 await ready(page,actors);
 await run(page,`const {view3d}=await ${L('core/viewport-3d-shared.js')};Object.assign(view3d,{target:[0,6,0],yaw:0,pitch:.1,radius:14});`);
 await page.locator('.scene-tools [data-tool="move"]').first().click();
 for(const actor of actors.filter(a=>a.axis!==null)){
  await run(page,`const {resetHistory,record}=await ${L('core/history.js')};resetHistory();record('Flat surface interaction baseline');`);
  const pick=await run(page,`const [{state},{view3d,objectBounds3d},{project3d}]=await Promise.all([${L('core/state.js')},${L('core/viewport-3d-shared.js')},${L('core/viewport-3d-picking.js')}]);const o=state.entities.find(o=>o.model3dId===arg.modelId),b=objectBounds3d(o),r=document.querySelector('#canvas3d').getBoundingClientRect(),p=project3d([b.x,b.y,b.z],view3d.lastCamera,r.width,r.height);return {x:r.x+p.x,y:r.y+p.y,id:o.id,before:JSON.parse(JSON.stringify(o))};`,actor);
  await page.mouse.click(pick.x,pick.y);
  await until(page,new Function('id',`return ${L('core/state.js')}.then(({state})=>state.selected.includes(id));`),pick.id);
  await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  const handle=page.locator('.warlike-gizmo-3d line[data-gizmo-axis="x"]');await handle.waitFor({state:'attached'});
  const drag=await handle.evaluate(e=>{const r=e.ownerSVGElement.getBoundingClientRect(),x1=Number(e.getAttribute('x1')),y1=Number(e.getAttribute('y1')),x2=Number(e.getAttribute('x2')),y2=Number(e.getAttribute('y2')),length=Math.hypot(x2-x1,y2-y1);return {x:r.x+x1+(x2-x1)*.72,y:r.y+y1+(y2-y1)*.72,dx:(x2-x1)/length*28,dy:(y2-y1)/length*28};});
  await page.mouse.move(drag.x,drag.y);await page.mouse.down();await page.mouse.move(drag.x+drag.dx,drag.y+drag.dy,{steps:10});await page.mouse.up();
  const moved=await run(page,`return JSON.parse(JSON.stringify((await ${L('core/state.js')}).state.entities.find(o=>o.id===arg)));`,pick.id);
  assert.notEqual(moved.x,pick.before.x,'Mouse gizmo must move flat surface');assert([moved.x,moved.y,moved.elevation3d].every(Number.isFinite));
  await page.keyboard.press('Control+z');assert.deepEqual(await run(page,`return JSON.parse(JSON.stringify((await ${L('core/state.js')}).state.entities.find(o=>o.id===arg)));`,pick.id),pick.before);
 }
 await run(page,`const {state,notify}=await ${L('core/state.js')};state.selected=[];notify();`);
 mark('Real triangle clicks select each flat orientation; mouse translation gizmos remain finite and Undo restores the authored object');
 await page.screenshot({path:path.join(out,'scene-view.png')});
 const authored=await run(page,`return JSON.parse(JSON.stringify((await ${L('core/state.js')}).state.entities));`);
 await page.locator('#play').click();await until(page,new Function(`return ${L('core/runtime-session.js')}.then(m=>m.runtimeSession.phase==='ready')`));
 report.stages.play={diagnostics:await ready(page,actors),pixels:await pixels(page,actors)};report.physicsPlay=await physicsPlanes(page,actors);
 verifyEffects(report.stages.play.pixels);assert.deepEqual(await materials(page,actors),baseline);
 await page.screenshot({path:path.join(out,'editor-play.png')});
 mark('Production WebGL draws all three flat orientations and the volumetric control through a fixed orthographic camera');
 await page.locator('#play').click();await until(page,new Function(`return ${L('core/state.js')}.then(m=>!m.state.playing)`));
 assert.deepEqual(await run(page,`return JSON.parse(JSON.stringify((await ${L('core/state.js')}).state.entities));`),authored);
 assert.deepEqual(await materials(page,actors),baseline);
 await run(page,`if(!(await ${L('core/project-hub.js')}).saveProject())throw Error('Save failed');`);
 await page.reload({waitUntil:'load'});await page.locator('body.reference-engine').waitFor();
 await run(page,`if(!(await ${L('core/project-hub.js')}).openProject(arg))throw Error('Reopen failed');`,projectId);
 await page.locator('#hubClose').click();await page.locator('#hubOverlay').waitFor({state:'hidden'});
 await quality(page);assert.deepEqual(await materials(page,actors),baseline);
 assert.deepEqual(await run(page,`return JSON.parse(JSON.stringify((await ${L('core/state.js')}).state.entities));`),authored);
 await page.locator('#play').click();await until(page,new Function(`return ${L('core/runtime-session.js')}.then(m=>m.runtimeSession.phase==='ready')`));
 await ready(page,actors);report.stages.reopened={pixels:await pixels(page,actors)};verifyEffects(report.stages.reopened.pixels);
 report.stages.reopened.maxRgbDelta=comparePixels(report.stages.play.pixels,report.stages.reopened.pixels,'Reopened Play');
 await page.locator('#play').click();await until(page,new Function(`return ${L('core/state.js')}.then(m=>!m.state.playing)`));
 mark('Play/Stop restores the authored scene; IndexedDB reload preserves all material factors, image/UV hashes and rendered responses');
 await page.locator('#exportGame').evaluate(b=>b.click());
 const [download]=await Promise.all([page.waitForEvent('download',{timeout:300000}),page.getByRole('button',{name:'↓ Exporter le jeu Web (.zip)',exact:true}).click()]);
 const zip=await readFile(await download.path());folder=await mkdtemp(path.join(tmpdir(),'warlike-materials-'));let at=0,files=0;
 while(at+30<=zip.length&&zip.readUInt32LE(at)===0x04034b50){
  assert.equal(zip.readUInt16LE(at+8),0,'Stored ZIP expected');
  const size=zip.readUInt32LE(at+18),length=zip.readUInt16LE(at+26),extra=zip.readUInt16LE(at+28),name=zip.subarray(at+30,at+30+length).toString(),start=at+30+length+extra;
  assert.ok(!name.startsWith('/')&&!name.split('/').includes('..'));const file=path.join(folder,name);await mkdir(path.dirname(file),{recursive:true});
  await writeFile(file,zip.subarray(start,start+size));at=start+size;files++;
 }
 for(const actor of actors)assert.ok((await readFile(path.join(folder,'assets/imported',actor.modelId+'.glb'))).length>0);
 report.export={files,bytes:zip.length};await page.close();gameServer=await serve(folder);
 const errors=[],player=await play(context,gameServer.origin,{errors});
 player.on('console',m=>{if(m.type()==='error')errors.push('Player console: '+m.text());});
 await quality(player);report.stages.exported={diagnostics:await ready(player,actors),pixels:await pixels(player,actors)};report.physicsExport=await physicsPlanes(player,actors);
 verifyEffects(report.stages.exported.pixels);
 assert.deepEqual(await materials(player,actors),baseline,'Export must retain every material factor, texture byte and per-map UV');
 report.stages.exported.maxRgbDelta=comparePixels(report.stages.play.pixels,report.stages.exported.pixels,'Offline exported player');
 await player.screenshot({path:path.join(out,'exported-player.png')});
 assert.deepEqual(errors,[]);assert.deepEqual(report.errors,[]);
 report.materials=baseline;report.result='PASS';
 mark('Real Rapier WASM keeps flat colliders aligned after live XYZ rotations in Play and offline export, through frame sync and immediate queries');
 mark('Extracted offline Web export retains all four GLBs, material/texture/UV data and WebGL responses within 6/255 RGB');
}catch(error){report.failure=error.stack;throw error;}
finally{
 await writeFile(path.join(out,'report.json'),JSON.stringify(report,null,2));
 console.log(JSON.stringify({result:report.result,checks:report.checks,errors:report.errors,failure:report.failure}));
 await browser?.close();
 for(const entry of [editorServer,gameServer])if(entry){entry.server.closeAllConnections();await new Promise(r=>entry.server.close(r));}
 if(folder)await rm(folder,{recursive:true,force:true});
}
