import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir,mkdtemp,rm} from 'node:fs/promises';
import path from 'node:path';
import {tmpdir} from 'node:os';
import {importedMaterialFixtures} from '../tests/imported-material-certification-fixture.mjs';
import {serve,launch,play,until} from './ws-export-browser.mjs';

const root=path.resolve(import.meta.dirname,'..');
const out=path.join(root,'.validation-tools/imported-materials');
await mkdir(out,{recursive:true});
const fixtures=importedMaterialFixtures();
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
function verifyEffects(p){
 for(const name of ['no-normal','no-metal-rough','no-occlusion','no-emissive','no-base-texture','unlit','alpha-blend']){
  const delta=Math.max(...p[name].flatMap((rgb,i)=>rgb.map((v,k)=>Math.abs(v-p.complete[i][k]))));
  assert.ok(delta>=3,name+' must change actual rendered RGB: '+JSON.stringify(p));
 }
 assert.ok(p['alpha-mask'].every(rgb=>rgb.every((v,k)=>Math.abs(v-[16,32,48][k])<=1)),
  'MASK below the cutoff must reveal the Camera background: '+JSON.stringify(p['alpha-mask']));
 assert.ok(p['alpha-blend'].every((rgb,i)=>rgb.every((v,k)=>v>=[16,32,48][k]-1&&v<=p.complete[i][k]+1)),
  'BLEND must remain between the opaque response and the Camera background');
 assert.ok(p.complete.some(rgb=>rgb.some((v,k)=>Math.abs(v-[16,32,48][k])>10)),'Complete probe must actually draw');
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
 const projectId=await run(page,`return (await ${L('core/project-hub.js')}).createProject('CERT.03 Imported materials','3d');`);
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
  actors.push({name:f.name,modelId:model,center});
 }
 await run(page,`const [{state,notify},{gameProject},{defaultSceneCamera},{defaultRenderSettings}]=await Promise.all([${L('core/state.js')},${L('core/game-project.js')},${L('core/scene-camera-3d.js')},${L('core/render-settings.js')}]);
  state.entities=[{id:1,name:'Material Camera',type:'object',x:0,y:768,w:32,h:32,depth3d:32,elevation3d:4,rotation:180,visible:false,
   sceneCamera3d:{...defaultSceneCamera(),mode:'free',projection:'orthographic',orthographicSize:6,clearFlags:'solidColor',backgroundColor:'#102030'}},
   {id:2,name:'Material Sun',type:'object',x:0,y:0,w:32,h:32,visible:false,rotation:180,rotationX3d:25,lightType:'directional',lightDirectionMode:'transform',lightEnabled:true,lightIntensity:1.25,lightColor:'#ffffff'},
   ...arg.map((a,i)=>({id:i+10,name:a.name,type:'mesh3d',shape:'glb',meshShape:'glb',model3dId:a.modelId,assetId:a.modelId,x:a.center[0]*64-64,y:-64,elevation3d:a.center[1]-1,w:128,h:128,depth3d:128,visible:true,collision3d:false,color:'#ffffff'}))];
  state.nextId=30;state.selected=[];gameProject.lighting={...defaultRenderSettings(),ambientSource:'color',ambientColor:'#ffffff',ambientIntensity:1,fog:false};notify();
  if(!(await ${L('core/project-hub.js')}).saveProject())throw Error('Cannot save material project');`,actors);
 try{
  const streaming=await until(page,new Function('id',`return ${L('core/viewport-3d-shared.js')}.then(({view3d})=>{const row=view3d.modelDiagnostics?.().find(r=>r.id===id);return row?.geometryReady&&row.textureStatus==='streaming'&&row.texturesTotal>0?row:null;})`),actors.find(a=>a.name==='complete').modelId,{timeout:30000});
  assert.equal(streaming.texturesLoaded,0,'geometry becomes ready before the gated material images');
  report.stages.streaming=streaming;
  mark('GLB geometry is drawable while material images are still pending');
 }finally{await page.evaluate(()=>globalThis.__releaseMaterialStreaming?.());}
 await quality(page);
 const baseline=await materials(page,actors);
 for(const v of Object.values(baseline))assert.deepEqual(v.warnings,[]);
 assert.equal(Object.keys(baseline.complete.parts[0].maps).length,4);assert.ok(baseline.complete.parts[0].base);
 mark('Nine material variants imported through the Editor GLB field; base, normal, metallic/roughness, occlusion and emissive maps retained');
 const authored=await run(page,`return JSON.parse(JSON.stringify((await ${L('core/state.js')}).state.entities));`);
 await page.locator('#play').click();await until(page,new Function(`return ${L('core/runtime-session.js')}.then(m=>m.runtimeSession.phase==='ready')`));
 report.stages.play={diagnostics:await ready(page,actors),pixels:await pixels(page,actors)};
 verifyEffects(report.stages.play.pixels);assert.deepEqual(await materials(page,actors),baseline);
 await page.screenshot({path:path.join(out,'editor-play.png')});
 mark('Production WebGL shows map/unlit/BLEND effects and MASK cutoff with a fixed orthographic camera');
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
 report.export={files,bytes:zip.length};gameServer=await serve(folder);
 const errors=[],player=await play(context,gameServer.origin,{errors});
 player.on('console',m=>{if(m.type()==='error')errors.push('Player console: '+m.text());});
 await quality(player);report.stages.exported={diagnostics:await ready(player,actors),pixels:await pixels(player,actors)};
 verifyEffects(report.stages.exported.pixels);
 assert.deepEqual(await materials(player,actors),baseline,'Export must retain every material factor, texture byte and per-map UV');
 report.stages.exported.maxRgbDelta=comparePixels(report.stages.play.pixels,report.stages.exported.pixels,'Offline exported player');
 await player.screenshot({path:path.join(out,'exported-player.png')});
 assert.deepEqual(errors,[]);assert.deepEqual(report.errors,[]);
 report.materials=baseline;report.result='PASS';
 mark('Extracted offline Web export retains all nine GLBs, material/texture/UV data and WebGL responses within 6/255 RGB');
}catch(error){report.failure=error.stack;throw error;}
finally{
 await writeFile(path.join(out,'report.json'),JSON.stringify(report,null,2));
 console.log(JSON.stringify({result:report.result,checks:report.checks,errors:report.errors,failure:report.failure}));
 await browser?.close();
 for(const entry of [editorServer,gameServer])if(entry){entry.server.closeAllConnections();await new Promise(r=>entry.server.close(r));}
 if(folder)await rm(folder,{recursive:true,force:true});
}
