import {serve,play} from './ws-export-browser.mjs';
import {tmpdir} from 'node:os';
import {materialProbeGlb} from '../tests/material-probe-fixture.mjs';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,mkdir,writeFile,mkdtemp,access} from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright';
const root=path.resolve(process.env.WARLIKE_EDITOR_ROOT||path.resolve(import.meta.dirname,'..')),out=path.join(root,'.validation-tools/object-cubes');await mkdir(out,{recursive:true});
// Exercise the real exporter and player with the assets present in this sparse
// checkout. Missing, unused library art is explicitly excluded from this fixture
// manifest; no replacement images or production manifest changes are made.
async function exportFixture(entities,mode){
 const {exportGamePackage}=await import('../js/core/game-build.js'),{freshGameProject}=await import('../js/core/game-project.js');
 const manifest=JSON.parse(await readFile(path.join(root,'runtime-files.json'),'utf8'));
 const present=await Promise.all(manifest.files.map(async f=>{if(!f.startsWith('assets/'))return f;try{await access(path.join(root,f));return f}catch{return null}}));
 const fixtureManifest={...manifest,files:present.filter(Boolean)};
 const fetcher=async url=>{try{const relative=path.relative(path.resolve(import.meta.dirname,'..'),decodeURIComponent(url.pathname)),file=path.join(root,relative);if(url.pathname.endsWith('/runtime-files.json'))return {ok:true,json:async()=>fixtureManifest};const data=await readFile(file);return {ok:true,text:async()=>data.toString(),arrayBuffer:async()=>data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength)}}catch{return {ok:false}}};
 const built=await exportGamePackage({entities,mode,project:{...freshGameProject(),physics3d:'builtin'}},{fetcher});
 const folder=await mkdtemp(path.join(tmpdir(),'object-cube-export-')),buffer=await built.blob.arrayBuffer(),view=new DataView(buffer);let offset=0;
 while(view.getUint32(offset,true)===0x04034b50){const size=view.getUint32(offset+18,true),length=view.getUint16(offset+26,true),more=view.getUint16(offset+28,true),name=new TextDecoder().decode(new Uint8Array(buffer,offset+30,length)),begin=offset+30+length+more,file=path.join(folder,name);await mkdir(path.dirname(file),{recursive:true});await writeFile(file,new Uint8Array(buffer,begin,size));offset=begin+size}
 return {folder,excludedMissingLibraryFiles:manifest.files.length-fixtureManifest.files.length};
}
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.glb':'model/gltf-binary','.wasm':'application/wasm','.svg':'image/svg+xml'};
const server=createServer(async(req,res)=>{const pathname=decodeURIComponent(new URL(req.url,'http://local').pathname),file=path.resolve(root,'.'+pathname);if(file!==root&&!file.startsWith(root+path.sep)){res.writeHead(403).end();return}const target=path.extname(file)?file:path.join(file,'index.html');try{const data=await readFile(target);res.writeHead(200,{'Content-Type':mime[path.extname(target)]||'application/octet-stream'});res.end(data)}catch{res.writeHead(404).end()}});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const base='http://127.0.0.1:'+server.address().port;
const report={status:'FAIL',baseline:process.argv.includes('--baseline'),checks:[],metrics:{},errors:[]};let browser,page,exportServer;
try{
 browser=await chromium.launch({executablePath:process.env.WARLIKE_CHROMIUM||undefined,headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--in-process-gpu']});
 page=await browser.newPage({viewport:{width:1440,height:1000}});page.setDefaultTimeout(15000);page.on('pageerror',e=>report.errors.push(e.message));await page.route('https://**',route=>route.abort());await page.goto(base,{waitUntil:'domcontentloaded'});await page.locator('body.reference-engine').waitFor();
 const projectId=await page.evaluate(async()=>{const {createProject}=await import('/js/core/project-hub.js'),{state}=await import('/js/core/state.js'),{gameProject}=await import('/js/core/game-project.js'),{view3d}=await import('/js/core/viewport-3d-shared.js'),{lighting}=await import('/js/core/lighting.js');const id=createProject('Objets sans cubes parasites','3d');state.entities=[];state.selected=[];gameProject.physics3d='builtin';Object.assign(view3d,{target:[.5,.5,.5],yaw:0,pitch:.15,radius:6,showGrid:false});lighting.dayNight=false;lighting.hour=12;window.__cubeView=view3d;return id});await page.locator('#hubClose').click();
 const capture=async(target=page)=>await target.evaluate(()=>new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('Capture frame timeout')),8000);document.dispatchEvent(new CustomEvent('warlike:capture-frame',{detail:{resolve:value=>{clearTimeout(timer);resolve(value)}}}))}));
 const compare=async(reference,current)=>page.evaluate(async({reference,current})=>{const decode=async url=>{const img=new Image();img.src=url;await img.decode();const c=document.createElement('canvas');c.width=img.width;c.height=img.height;const g=c.getContext('2d');g.drawImage(img,0,0);return {data:g.getImageData(0,0,c.width,c.height).data,w:c.width,h:c.height}};const a=await decode(reference),b=await decode(current);let pixels=0,maximum=0;for(let i=0;i<a.data.length;i+=4){const d=Math.max(Math.abs(a.data[i]-b.data[i]),Math.abs(a.data[i+1]-b.data[i+1]),Math.abs(a.data[i+2]-b.data[i+2]));if(d>4)pixels++;maximum=Math.max(maximum,d)}return {differentPixels:pixels,maximumChannelDelta:maximum}}, {reference,current});
 const set=async props=>page.evaluate(async props=>{const {state,notify}=await import('/js/core/state.js');state.entities=props?[{id:1,name:'Halo',type:'object',x:0,y:0,w:64,h:64,depth3d:64,elevation3d:0,color:'#8195ef',visible:true,collision3d:false,...props}]:[];state.selected=[];notify()},props);
 await set(null);const empty=await capture();
 const cases={emptyRoot:{visible:false},haloOff:{halo:{enabled:false,size:96,intensity:1,color:'#ffd27a'}},camera:{visible:false,sceneCamera3d:{enabled:false}},rig:{visible:false,cameraRig:{mode:'thirdPerson',distance:5,height:.75}},audio:{visible:false,audioEnabled:true,audioGain:0},light:{lightType:'point',lightEnabled:false},textOff:{textMesh:{enabled:false,text:'Text'}},forceField:{particleSystemForceField:{enabled:false}},line:{lineRenderer:{enabled:false}},trail:{trailRenderer:{enabled:false}},particles:{particleSystem:{enabled:false}},emitter:{fxEmitter:{enabled:false}},flare:{lensFlare:{enabled:false}},reverb:{audioReverbZone:{enabled:false}},video:{videoPlayer:{enabled:false}}};
 for(const [name,props] of Object.entries(cases)){await set(props);const diff=await compare(empty,await capture());report.metrics[name]=diff;if(!report.baseline)assert(diff.differentPixels<8,name+' must not submit cube geometry');report.checks.push(name+': compared actual canvas pixels with an empty scene')}
 await set({halo:{enabled:true,size:96,intensity:1,color:'#ffd27a'}});const glow=await compare(empty,await capture());report.metrics.haloGlow=glow;assert(glow.differentPixels>200,'Halo effect remains visible');report.checks.push(report.baseline?'Halo glow measured before correction':'Halo retains its actual glow while its stand-in cube is suppressed');
 await page.evaluate(async()=>{const {state,notify}=await import('/js/core/state.js');state.selected=[1];notify()});await page.locator('#properties').getByRole('textbox',{name:'Nom du GameObject'}).waitFor();if(!report.baseline)assert.equal(await page.locator('#properties .inspector-component').filter({hasText:'Mesh Renderer · Matériau'}).count(),0);assert.match(await page.locator('#properties').innerText(),/Halo/);report.checks.push(report.baseline?'Halo Inspector observed before correction':'Halo remains in the hierarchy and editable; Inspector does not invent a Mesh Renderer');

 if(!report.baseline){
  await set(cases.haloOff);
  const pick=await page.evaluate(async()=>{const {state}=await import('/js/core/state.js'),{view3d}=await import('/js/core/viewport-3d-shared.js'),r=document.querySelector('#canvas3d').getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;return {picked:view3d.pickAt(x,y)?.id??null,surface:view3d.surfaceAt(x,y,{groundFallback:false}),geometry:view3d.placementGeometryFor(state.entities[0])}});
  assert.deepEqual(pick,{picked:null,surface:null,geometry:null});report.checks.push('Actual 3D viewport picking, surface placement and snap geometry ignore a helper cube');
 }
 for(const [name,props] of Object.entries({text:{textMesh:{enabled:true,text:'TEST',characterSize:32,color:'#ffffff'}},line:{lineRenderer:{enabled:true,positions:'0,0,0 ; 128,0,0',startWidth:4,endWidth:4,startColor:'#ffffff',endColor:'#ffffff',startAlpha:1,endAlpha:1}}})){
  await set(props);report.metrics['3d_'+name+'On']=await compare(empty,await capture());assert(report.metrics['3d_'+name+'On'].differentPixels>100);
 }
 if(!report.baseline)report.checks.push('Active 3D Text Mesh and Line Renderer still draw their own output');
 await set({type:'mesh3d',assetId:'primitive-cube',halo:{enabled:false}});const realCube=await compare(empty,await capture());report.metrics.realCube=realCube;assert(realCube.differentPixels>1000,'real cube must stay visible');report.checks.push('An intentionally created cube remains visible even with an effect component attached');
 const modelId=await page.evaluate(async raw=>{const binary=Uint8Array.from(atob(raw),c=>c.charCodeAt(0)),{registerLocalModel}=await import('/js/assets/real-models-3d.js');return registerLocalModel(new File([binary],'sphere-fixture.glb',{type:'model/gltf-binary'})).id},Buffer.from(materialProbeGlb({maps:false})).toString('base64'));
 await set({type:'mesh3d',model3dId:modelId,assetId:modelId,halo:{enabled:false}});await page.waitForFunction(id=>window.__cubeView.modelDiagnostics().some(row=>row.id===id&&row.geometryReady),modelId);const glb=await compare(empty,await capture());report.metrics.realGlb=glb;assert(glb.differentPixels>1000);report.checks.push('A real imported GLB remains rendered without a replacement cube');
 if(!report.baseline){
  await set(cases.haloOff);const before=await page.evaluate(async()=>structuredClone((await import('/js/core/state.js')).state.entities));await page.locator('#play').click();await set(null);const emptyGame=await capture();await set(cases.haloOff);report.metrics.gameHaloOff=await compare(emptyGame,await capture());assert(report.metrics.gameHaloOff.differentPixels<8);await page.locator('#sceneTab').click();report.metrics.sceneDuringPlayHaloOff=await compare(empty,await capture());assert(report.metrics.sceneDuringPlayHaloOff.differentPixels<8);await page.locator('#play').click();assert.deepEqual(await page.evaluate(async()=>structuredClone((await import('/js/core/state.js')).state.entities)),before);report.checks.push('Halo stand-ins are absent in Game and Scene during Play; Stop restores the exact authored entity');
  // Old saves are opened and saved through the actual Hub in both workspaces.
  for(const mode of ['2d','3d']){const result=await page.evaluate(async mode=>{const {createProject,saveProject,openProject}=await import('/js/core/project-hub.js'),{state,notify}=await import('/js/core/state.js'),{defaultHalo}=await import('/js/core/effect-renderers.js');const id=createProject('Legacy helpers '+mode,mode);state.entities=[{id:9,type:'object',name:'Legacy Halo',x:64,y:128,w:64,h:64,depth3d:64,color:'#8195ef',visible:true,collision3d:false,halo:defaultHalo(),scripts:['manager'],unknown:{keep:true}}];state.selected=[9];state.nextId=10;const before=JSON.stringify(state.entities);notify();saveProject();openProject(id);return before===JSON.stringify(state.entities)},mode);assert(result)}report.checks.push('Legacy 2D and 3D helper saves retain their IDs, components, sources and unknown data through Hub reopen');
 }
 // The same empty component objects can be created in a 2D project.
 await page.evaluate(async()=>{const {createProject}=await import('/js/core/project-hub.js'),{state}=await import('/js/core/state.js'),{toolsState}=await import('/js/core/view-options.js');createProject('Composants 2D','2d');state.entities=[];state.selected=[];state.camera={x:300,y:200,zoom:1};toolsState.grid=false});
 const capture2d=()=>page.evaluate(async()=>{await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));return document.querySelector('#canvas').toDataURL('image/png')});
 const empty2d=await capture2d();
 for(const name of ['haloOff','textOff','forceField','line','trail','particles','emitter','flare','reverb','video']){await set(cases[name]);report.metrics['2d_'+name]=await compare(empty2d,await capture2d());if(!report.baseline)assert(report.metrics['2d_'+name].differentPixels<8,name+' must not submit a replacement rectangle in 2D')}

 if(!report.baseline){
  const selected=await page.evaluate(async()=>{const {pickEntity2d}=await import('/js/core/input.js');const sprite={id:2,type:'object',x:0,y:0,w:64,h:64,spriteRenderer2d:{enabled:true}},helper={id:1,type:'object',x:0,y:0,w:64,h:64,halo:{enabled:false}};return {sprite:pickEntity2d([sprite,helper],{x:16,y:16})?.id,helper:pickEntity2d([helper],{x:16,y:16})??null}});assert.deepEqual(selected,{sprite:2,helper:null});report.checks.push('Actual 2D picking ignores the invisible effect rectangle and reaches the sprite behind it');
 }
 for(const [name,props] of Object.entries({text:{textMesh:{enabled:true,text:'TEST',characterSize:32,color:'#ffffff'}},line:{lineRenderer:{enabled:true,positions:'0,0,0 ; 128,0,0',startWidth:4,endWidth:4,startColor:'#ffffff',endColor:'#ffffff',startAlpha:1,endAlpha:1}}})){
  await set(props);report.metrics['2d_'+name+'On']=await compare(empty2d,await capture2d());assert(report.metrics['2d_'+name+'On'].differentPixels>100);
 }
 if(!report.baseline)report.checks.push('Active 2D Text Mesh and Line Renderer retain their own visible output');
 await set({halo:{enabled:true,size:96,intensity:1,color:'#ffd27a'}});report.metrics['2d_haloOn']=await compare(empty2d,await capture2d());assert(report.metrics['2d_haloOn'].differentPixels>200);
 await set({});report.metrics['2d_legacyBox']=await compare(empty2d,await capture2d());assert(report.metrics['2d_legacyBox'].differentPixels>1000);
 if(!report.baseline)report.checks.push('2D Scene: disabled standalone effects draw no fallback square, glow and legacy boxes remain visible');

 if(!report.baseline){
  const helper={id:1,type:'object',name:'Exported Halo',x:0,y:0,w:64,h:64,depth3d:64,color:'#8195ef',visible:true,collision3d:false,halo:{enabled:false,size:96,intensity:1,color:'#ffd27a'}};
  for(const mode of ['3d','2d']){
   const {folder,excludedMissingLibraryFiles}=await exportFixture([helper],mode),game=await serve(folder);exportServer=game.server;report.exportFixture={excludedMissingLibraryFiles};
   const context=await browser.newContext({viewport:{width:1440,height:1000}}),gamePage=await play(context,game.origin,{errors:report.errors});
   const exported=await gamePage.evaluate(async()=>structuredClone((await globalThis.__WARLIKE_IMPORT__('js/core/state.js')).state.entities));assert.equal(exported.length,1);assert.deepEqual(exported[0].halo,helper.halo);
   await gamePage.evaluate(async()=>{const load=globalThis.__WARLIKE_IMPORT__,{view3d}=await load('js/core/viewport-3d-shared.js'),{lighting}=await load('js/core/lighting.js'),{state}=await load('js/core/state.js');Object.assign(view3d,{target:[.5,.5,.5],yaw:0,pitch:.15,radius:6,showGrid:false});lighting.dayNight=false;lighting.hour=12;state.entities=[];state.camera={x:300,y:200,zoom:1}});
   const gameCapture=()=>mode==='3d'?capture(gamePage):gamePage.evaluate(async()=>{await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));return document.querySelector('#canvas').toDataURL('image/png')});
   const emptyExport=await gameCapture(),setExport=props=>gamePage.evaluate(async({helper,props})=>{(await globalThis.__WARLIKE_IMPORT__('js/core/state.js')).state.entities=[{...helper,...props}]},{helper,props});
   await setExport({});report.metrics['export_'+mode+'_haloOff']=await compare(emptyExport,await gameCapture());assert(report.metrics['export_'+mode+'_haloOff'].differentPixels<8);
   await setExport({halo:{...helper.halo,enabled:true}});report.metrics['export_'+mode+'_haloOn']=await compare(emptyExport,await gameCapture());assert(report.metrics['export_'+mode+'_haloOn'].differentPixels>200);
   await setExport(mode==='3d'?{type:'mesh3d',assetId:'primitive-cube'}:{halo:undefined,spriteRenderer2d:{enabled:true,opacity:1}});report.metrics['export_'+mode+'_realGeometry']=await compare(emptyExport,await gameCapture());assert(report.metrics['export_'+mode+'_realGeometry'].differentPixels>1000);
   await gamePage.screenshot({path:path.join(out,'exported-'+mode+'.png')});await context.close();await new Promise(r=>exportServer.close(r));exportServer=null;
   report.checks.push('Standalone '+mode+' fixture export: Halo data retained, no stand-in geometry, actual glow and intentional geometry render');
  }
 }

 await page.evaluate(async()=>{const {createProject}=await import('/js/core/project-hub.js'),{state,notify}=await import('/js/core/state.js'),{view3d}=await import('/js/core/viewport-3d-shared.js'),{defaultHalo}=await import('/js/core/effect-renderers.js');createProject('Halo et vrai cube','3d');state.entities=[{id:1,type:'object',name:'Halo (sans cube)',x:0,y:0,w:64,h:64,depth3d:64,color:'#8195ef',visible:true,collision3d:false,halo:defaultHalo()},{id:2,type:'mesh3d',name:'Vrai Cube',assetId:'primitive-cube',x:128,y:0,w:64,h:64,depth3d:64,color:'#69b8a7',visible:true,collision3d:false}];state.selected=[1];Object.assign(view3d,{target:[1.5,.5,.5],radius:7,yaw:0,pitch:.3,showGrid:true});notify()});
 await page.screenshot({path:path.join(out,report.baseline?'baseline.png':'object-cubes.png')});assert.deepEqual(report.errors,[]);report.status=report.baseline?'BASELINE':'PASS';console.log(JSON.stringify(report,null,2));
}catch(e){report.error=e.stack;if(page)await page.screenshot({path:path.join(out,'failure.png')}).catch(()=>{});console.error(JSON.stringify(report,null,2));process.exitCode=1}
finally{await writeFile(path.join(out,report.baseline?'baseline.json':'report.json'),JSON.stringify(report,null,2));await browser?.close();if(exportServer)await new Promise(r=>exportServer.close(r));await new Promise(r=>server.close(r))}
