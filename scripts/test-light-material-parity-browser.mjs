// RENDER.3D.04: real scene lighting on textured GLB material overrides.
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {rewriteProbe} from '../tests/material-probe-fixture.mjs';
import {serve,launch,play,until} from './ws-export-browser.mjs';
const root=path.resolve(import.meta.dirname,'..'),out=path.join(root,'.validation-tools/light-material-parity');
await mkdir(out,{recursive:true});
const report={result:'FAIL',checks:[],errors:[],stages:{}};
const L=m=>`(globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/${m}'):import('/js/${m}'))`;
const run=(page,code,arg=null)=>page.evaluate(new Function('arg',`return (async()=>{${code}})()`),arg);
const mark=message=>{report.checks.push(message);console.log(message)};
let browser,editorServer,gameServer,folder,page,player;
const cases=['dark','emissive','directional','point','point-far','point-shadow','spot','spot-away','spot-shadow','directional-shadow'];
// Parity measures authored lighting, so pin the adaptive frame governor off:
// on a slow (software-rendered) runner it would step quality down and disable
// local shadows mid-test, making the verdict depend on the machine's speed.
const quality=page=>run(page,`const {setRenderQuality}=await ${L('core/render-quality.js')};setRenderQuality({graphics3d:'legacy',shadows3d:true,exposure3d:1,fog3d:0});const {view3d}=await ${L('core/viewport-3d-shared.js')};view3d.frameGovernor=false;`);
const snapshot=page=>run(page,`const {state}=await ${L('core/state.js')},{gameProject}=await ${L('core/game-project.js')};return {entities:JSON.parse(JSON.stringify(state.entities)),lighting:JSON.parse(JSON.stringify(gameProject.lighting))};`);
const fingerprint=(page,ids)=>run(page,`const {getModelGeometry}=await ${L('assets/real-models-3d.js')};const hash=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),v=>v.toString(16).padStart(2,'0')).join('');return Object.fromEntries(await Promise.all(arg.map(async id=>{const g=await getModelGeometry(id);return [id,await Promise.all(g.parts.map(async p=>({name:p.materialName,color:p.color,emissive:p.emissive,alpha:p.alphaMode,base:p.texture?await hash(p.texture.bytes):null,uv:p.texture?await hash(p.texcoords):null,emissiveMap:p.materialMaps.emissive?await hash(p.materialMaps.emissive.texture.bytes):null})))];}))); `,ids);
async function ready(page,ids){
 await until(page,new Function('ids',`return ${L('core/viewport-3d-shared.js')}.then(({view3d})=>ids.every(id=>(view3d.modelDiagnostics?.()||[]).some(r=>r.id===id&&r.status==='ready')))`),ids,{timeout:90000});
 const d=await run(page,`const {view3d}=await ${L('core/viewport-3d-shared.js')};return view3d.modelDiagnostics().filter(r=>arg.includes(r.id));`,ids);
 assert.deepEqual(d.flatMap(x=>x.warnings),[]);
}
async function probes(page){
 return run(page,`const [{state},{view3d},{project3d}]=await Promise.all([${L('core/state.js')},${L('core/viewport-3d-shared.js')},${L('core/viewport-3d-picking.js')}]);
 const find=name=>{const o=state.entities.find(e=>e.name===name);if(!o)throw Error('Missing '+name);return o};
 const plain=find('Lit probe'),emissive=find('Emissive probe'),sun=find('Sun'),point=find('Point'),spot=find('Spot'),caster=find('Shadow caster');
 const rows=[plain,emissive,sun,point,spot,caster],before=rows.map(o=>({x:o.x,y:o.y,elevation3d:o.elevation3d,visible:o.visible,lightEnabled:o.lightEnabled,lightShadows:o.lightShadows,lightRange:o.lightRange,rotation:o.rotation,castShadows:o.castShadows}));
 const capture=()=>new Promise((resolve,reject)=>{const t=setTimeout(()=>reject(Error('No WebGL frame')),30000);document.dispatchEvent(new CustomEvent('warlike:capture-frame',{detail:{resolve:v=>{clearTimeout(t);resolve(v)}}}));});
 const result={};try{for(const kind of arg){
  const emit=kind==='emissive';plain.visible=!emit;emissive.visible=emit;
  Object.assign(plain,{x:-64,y:-64,elevation3d:3});Object.assign(emissive,{x:-64,y:-64,elevation3d:3});
  sun.lightEnabled=kind.startsWith('directional');point.lightEnabled=kind.startsWith('point');spot.lightEnabled=kind.startsWith('spot');
  sun.lightShadows=point.lightShadows=spot.lightShadows=kind.endsWith('-shadow')?'hard':'none';
  point.lightRange=kind==='point-far'?.5:12;spot.rotation=kind==='spot-away'?0:180;
  caster.castShadows=kind.endsWith('-shadow');caster.visible=kind.endsWith('-shadow');
  // Wait for one full frame after state changes before collecting the next.
  await capture();const image=new Image();image.src=await capture();await image.decode();
  const c=document.createElement('canvas');c.width=image.width;c.height=image.height;const ctx=c.getContext('2d');ctx.drawImage(image,0,0);
  result[kind]=[[0,0],[.12,0],[-.12,0],[0,.12],[0,-.12]].map(([x,y])=>{
   const p=project3d([x,4+y,0],view3d.lastCamera,c.width,c.height);if(!p)throw Error('Probe not visible');
   const r=Math.max(1,Math.round(c.height/350)),size=2*r+1;
   if(p.x<r||p.y<r||p.x+r>=c.width||p.y+r>=c.height)throw Error('Probe outside viewport');
   const pixels=ctx.getImageData(Math.round(p.x)-r,Math.round(p.y)-r,size,size).data,sum=[0,0,0];
   for(let i=0;i<pixels.length;i+=4)for(let k=0;k<3;k++)sum[k]+=pixels[i+k];return sum.map(v=>Math.round(v/(pixels.length/4)));});
 }}finally{rows.forEach((o,i)=>{for(const [k,v] of Object.entries(before[i])){if(v===undefined)delete o[k];else o[k]=v}});}return result;`,cases);
}
const mean=a=>a.flat().reduce((s,v)=>s+v,0)/a.flat().length;
const difference=(a,b)=>Math.max(...a.flatMap((rgb,i)=>rgb.map((v,k)=>Math.abs(v-b[i][k]))));
function effects(p){
 for(const k of ['directional','point','spot','emissive'])assert.ok(mean(p[k])>mean(p.dark)+6,k+' must brighten the actual textured GLB: '+JSON.stringify(p));
 assert.ok(mean(p.point)>mean(p['point-far'])+6,'Point range must affect lighting');
 assert.ok(mean(p.spot)>mean(p['spot-away'])+6,'Spot rotation must affect lighting');
 for(const k of ['directional','point','spot'])assert.ok(mean(p[k])>mean(p[k+'-shadow'])+5,k+' shadow must darken the receiver: '+JSON.stringify(p));
}
function compare(a,b,label){const d=Math.max(...cases.map(k=>difference(a[k],b[k])));assert.ok(d<=8,label+' RGB drift '+d+'/255');return d;}
async function start(page){await page.locator('#play').click();await until(page,new Function(`return ${L('core/runtime-session.js')}.then(m=>m.runtimeSession.phase==='ready')`));}
async function stop(page){await page.locator('#play').click();await until(page,new Function(`return ${L('core/state.js')}.then(m=>!m.state.playing)`));}
try{
 editorServer=await serve(root);browser=await launch();
 const context=await browser.newContext({viewport:{width:1440,height:960},acceptDownloads:true});
 page=await context.newPage();page.setDefaultTimeout(90000);page.on('pageerror',e=>report.errors.push('Editor: '+e.message));page.on('dialog',d=>d.accept());
 await page.goto(editorServer.origin,{waitUntil:'load'});await page.locator('body.reference-engine').waitFor();
 const projectId=await run(page,`return (await ${L('core/project-hub.js')}).createProject('RENDER.3D.04 Lighting','3d');`);
 await page.locator('#hubClose').click();await page.locator('#hubOverlay').waitFor({state:'hidden'});
 const ids=[];
 for(const [name,emit] of [['lighting-texture-probe',false],['lighting-emissive-probe',true]]){
  const buffer=rewriteProbe(json=>{const m=json.materials[0];m.name='Paint';m.pbrMetallicRoughness.baseColorFactor=[1,1,1,1];m.pbrMetallicRoughness.metallicFactor=0;m.pbrMetallicRoughness.roughnessFactor=.9;delete m.normalTexture;delete m.occlusionTexture;delete m.pbrMetallicRoughness.metallicRoughnessTexture;m.emissiveFactor=emit?[.7,.7,.7]:[0,0,0];if(!emit)delete m.emissiveTexture;});
  const file=path.join(out,name+'.glb');await writeFile(file,new Uint8Array(buffer));await page.locator('input[aria-label="Importer modèle 3D GLB"]').setInputFiles(file);
  ids.push(await until(page,new Function('name',`return ${L('assets/real-models-3d.js')}.then(m=>[...m.importedModels3d.values()].find(a=>a.name===name)?.id)`),name,{timeout:30000}));
 }
 await run(page,`const [{state,notify},{gameProject},{defaultSceneCamera},{view3d},{defaultRenderSettings}]=await Promise.all([${L('core/state.js')},${L('core/game-project.js')},${L('core/scene-camera-3d.js')},${L('core/viewport-3d-shared.js')},${L('core/render-settings.js')}]);
 const light=(id,name,type)=>({id,name,type:'object',x:-16,y:4*64-16,w:32,h:32,depth3d:32,elevation3d:5.3,rotation:180,visible:false,collision3d:false,lightType:type,lightEnabled:type==='directional',lightDirectionMode:'transform',lightColor:'#ffffff',lightIntensity:type==='directional'?1.5:6,lightRange:12,lightAngle:55,lightInnerAngle:35,lightShadows:'none'});
 const probe=(id,name,model,x)=>({id,name,type:'mesh3d',shape:'glb',meshShape:'glb',model3dId:model,assetId:model,x,y:-64,w:128,h:128,depth3d:128,elevation3d:3,visible:true,collision3d:false,color:'#ffffff',materialColors:{Paint:'#78b9df'},meshShadows:{enabled:true,castShadows:'off',receiveShadows:true}});
 state.entities=[{id:1,name:'Camera',type:'object',x:0,y:768,w:32,h:32,depth3d:32,elevation3d:4,rotation:180,visible:false,sceneCamera3d:{...defaultSceneCamera(),mode:'free',projection:'orthographic',orthographicSize:6,clearFlags:'solidColor',backgroundColor:'#102030'}},
 light(2,'Sun','directional'),light(3,'Point','point'),light(4,'Spot','spot'),
 probe(10,'Lit probe',arg[0],-64),probe(11,'Emissive probe',arg[1],160),
 {id:12,name:'Shadow caster',type:'mesh3d',assetId:'primitive-cube',meshShape:'cube',x:-80,y:112,w:160,h:192,depth3d:32,elevation3d:3.3,visible:false,collision3d:false,color:'#ffffff',meshShadows:{enabled:true,castShadows:'shadowsOnly',receiveShadows:false}}];
 state.nextId=30;state.selected=[];gameProject.lighting={...defaultRenderSettings(),ambientSource:'color',ambientColor:'#ffffff',ambientIntensity:.15,fog:false,shadowDistance:15,sunSourceId:2};
 Object.assign(view3d,{target:[0,4,0],yaw:0,pitch:0,radius:12,showGrid:false});notify();`,ids);
 await quality(page);const baseline=await fingerprint(page,ids);
 assert.ok(baseline[ids[0]][0].base&&baseline[ids[1]][0].emissiveMap);assert.equal(baseline[ids[0]][0].emissiveMap,null);
 await ready(page,ids);report.stages.scene=await probes(page);effects(report.stages.scene);
 await page.screenshot({path:path.join(out,'scene.png')});
 await run(page,`if(!(await ${L('core/project-hub.js')}).saveProject())throw Error('Save failed');`);
 const authored=await snapshot(page);
 await start(page);await ready(page,ids);report.stages.play=await probes(page);effects(report.stages.play);
 await page.screenshot({path:path.join(out,'play.png')});await stop(page);
 assert.deepEqual(await snapshot(page),authored);assert.deepEqual(await fingerprint(page,ids),baseline);
 mark('Scene and Play render emissive, directional, point range, spot cone and shadow effects on textured GLB');
 await page.reload({waitUntil:'load'});await page.locator('body.reference-engine').waitFor();
 await run(page,`if(!(await ${L('core/project-hub.js')}).openProject(arg))throw Error('Reopen failed');`,projectId);
 await page.locator('#hubClose').click();await page.locator('#hubOverlay').waitFor({state:'hidden'});await quality(page);
 assert.deepEqual(await fingerprint(page,ids),baseline);await start(page);await ready(page,ids);
 report.stages.reopened=await probes(page);effects(report.stages.reopened);report.reopenedMaxRgbDelta=compare(report.stages.play,report.stages.reopened,'Reopened Play');await stop(page);
 await page.locator('#exportGame').evaluate(b=>b.click());
 const [download]=await Promise.all([page.waitForEvent('download',{timeout:300000}),page.getByRole('button',{name:'↓ Exporter le jeu Web (.zip)',exact:true}).click()]);
 const zip=await readFile(await download.path());folder=await mkdtemp(path.join(tmpdir(),'warlike-lighting-'));let at=0,files=0;
 while(at+30<=zip.length&&zip.readUInt32LE(at)===0x04034b50){assert.equal(zip.readUInt16LE(at+8),0);const size=zip.readUInt32LE(at+18),length=zip.readUInt16LE(at+26),extra=zip.readUInt16LE(at+28),name=zip.subarray(at+30,at+30+length).toString(),start=at+30+length+extra;assert.ok(!name.startsWith('/')&&!name.split('/').includes('..'));const file=path.join(folder,name);await mkdir(path.dirname(file),{recursive:true});await writeFile(file,zip.subarray(start,start+size));at=start+size;files++;}
 assert.ok(files>0);for(const id of ids)assert.ok((await readFile(path.join(folder,'assets/imported',id+'.glb'))).length>0);
 gameServer=await serve(folder);const errors=[];player=await play(context,gameServer.origin,{errors});await quality(player);await ready(player,ids);
 assert.deepEqual(await fingerprint(player,ids),baseline);const exported=await snapshot(player);assert.deepEqual(exported.lighting,authored.lighting);
 for(const id of [10,11])assert.deepEqual(exported.entities.find(o=>o.id===id)?.materialColors,{Paint:'#78b9df'});
 report.stages.exported=await probes(player);effects(report.stages.exported);report.exportMaxRgbDelta=compare(report.stages.play,report.stages.exported,'Offline export');
 await player.screenshot({path:path.join(out,'exported.png')});assert.deepEqual(errors,[]);assert.deepEqual(report.errors,[]);
 report.export={files,bytes:zip.length};report.result='PASS';mark('Reopened Play and offline ZIP player reproduce sampled lighting within 8/255 and preserve source textures, emissive and overrides');
}catch(error){report.failure=String(error.stack||error);for(const [name,p] of [['editor',page],['player',player]])if(p&&!p.isClosed())await p.screenshot({path:path.join(out,'failure-'+name+'.png'),timeout:5000}).catch(()=>{});throw error;}
finally{await writeFile(path.join(out,'report.json'),JSON.stringify(report,null,2));console.log(JSON.stringify({result:report.result,checks:report.checks,failure:report.failure,errors:report.errors}));await browser?.close();for(const e of [editorServer,gameServer])if(e){e.server.closeAllConnections();await new Promise(r=>e.server.close(r));}if(folder)await rm(folder,{recursive:true,force:true});}
