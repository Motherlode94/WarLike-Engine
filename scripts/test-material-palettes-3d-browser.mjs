// RENDER.3D.03 — complement #635 and #639: actual palette UI, textured overrides,
// fixed-camera rendered probes, persistence, offline archive exported by the Editor.
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {rewriteProbe} from '../tests/material-probe-fixture.mjs';
import {serve,launch,play,until} from './ws-export-browser.mjs';
const root=path.resolve(import.meta.dirname,'..'),out=path.join(root,'.validation-tools/material-palettes-3d');
await mkdir(out,{recursive:true});
const report={result:'FAIL',checks:[],errors:[],stages:{}};
const L=m=>`(globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/${m}'):import('/js/${m}'))`;
const run=(page,code,arg=null)=>page.evaluate(new Function('arg',`return (async()=>{${code}})()`),arg);
const soldier='warlike-military-fluvia-rifleman';
const names=['Palette A','Palette B','Textured Red','Textured Blue','Untextured Red'];
let browser,editorServer,gameServer,folder,page,player;
const mark=message=>{report.checks.push(message);console.log(message)};
const quality=page=>run(page,`const {setRenderQuality}=await ${L('core/render-quality.js')};setRenderQuality({graphics3d:'legacy',shadows3d:false,exposure3d:1,fog3d:0});`);
const read=page=>run(page,`const {state}=await ${L('core/state.js')};return Object.fromEntries(state.entities.filter(o=>arg.includes(o.name)).map(o=>[o.name,o.materialColors??null]));`,names);
const stateEntities=page=>run(page,`return JSON.parse(JSON.stringify((await ${L('core/state.js')}).state.entities));`);
async function fingerprints(page,ids){
 return run(page,`const {getModelGeometry}=await ${L('assets/real-models-3d.js')};
  const hash=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),v=>v.toString(16).padStart(2,'0')).join('');
  const entries=[];for(const id of arg){const g=await getModelGeometry(id);entries.push([id,{warnings:g.materialWarnings,parts:await Promise.all(g.parts.map(async p=>({name:p.materialName,color:p.color,alpha:p.alphaMode,base:p.texture?{hash:await hash(p.texture.bytes),uv:await hash(p.texcoords)}:null})))}]);}return Object.fromEntries(entries);`,ids);
}
async function ready(page,ids){
 await until(page,new Function('ids',`return ${L('core/viewport-3d-shared.js')}.then(({view3d})=>ids.every(id=>(view3d.modelDiagnostics?.()||[]).some(r=>r.id===id&&r.status==='ready')))`),ids,{timeout:90000});
 const diagnostics=await run(page,`const {view3d}=await ${L('core/viewport-3d-shared.js')};return view3d.modelDiagnostics().filter(r=>arg.includes(r.id));`,ids);
 assert.deepEqual(diagnostics.flatMap(d=>d.warnings),[]);
}
async function openMaterials(name,material){
 await run(page,`const {state,notify}=await ${L('core/state.js')};state.selected=[state.entities.find(o=>o.name===arg).id];notify();`,name);
 const section=page.locator('details[data-component-title="Mesh Renderer · Matériau"]');
 await section.waitFor();if(!await section.evaluate(el=>el.open))await section.locator('summary').click();
 await section.locator('[data-material-name="'+material+'"]').waitFor({state:'visible'});
 return section;
}
// Move one actor into the shared calibrated world location. Restore all authored
// transforms/visibility even on failure. Pixel probes are actual WebGL capture,
// not the values stored in the scene or a mock renderer.
async function pixels(page){
 return run(page,`const [{view3d},{project3d},{state}]=await Promise.all([ ${L('core/viewport-3d-shared.js')},${L('core/viewport-3d-picking.js')},${L('core/state.js')}]);
  const actors=arg.map(name=>state.entities.find(o=>o.name===name));if(actors.some(o=>!o))throw Error('Missing palette actor');
  const before=actors.map(o=>({x:o.x,y:o.y,elevation3d:o.elevation3d,visible:o.visible}));
  const capture=()=>new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('No material frame')),30000);document.dispatchEvent(new CustomEvent('warlike:capture-frame',{detail:{resolve:v=>{clearTimeout(timer);resolve(v)}}}));});
  const result={};try{
   for(const [i,o] of actors.entries()){
    actors.forEach(a=>a.visible=false);Object.assign(o,{x:-o.w/2,y:-o.depth3d/2,elevation3d:4-o.h/128,visible:true});
    const image=new Image();image.src=await capture();await image.decode();
    const c=document.createElement('canvas');c.width=image.width;c.height=image.height;const ctx=c.getContext('2d');ctx.drawImage(image,0,0);
    // Broad grid for the soldier silhouette; five interior points for the sphere.
    const points=i<2?Array.from({length:441},(_,k)=>[((k%21)-10)*.105,(Math.floor(k/21)-10)*.085]):[[0,0],[.15,0],[-.15,0],[0,.15],[0,-.15]];
    result[o.name]=points.map(([dx,dy])=>{const p=project3d([dx,4+dy,0],view3d.lastCamera,c.width,c.height);if(!p)throw Error('Cannot project material probe');
     const radius=Math.max(1,Math.round(c.height/300)),size=radius*2+1;
     if(p.x<radius||p.y<radius||p.x+radius>=c.width||p.y+radius>=c.height)throw Error('Probe outside canvas');
     const d=ctx.getImageData(Math.round(p.x)-radius,Math.round(p.y)-radius,size,size).data,s=[0,0,0];for(let j=0;j<d.length;j+=4)for(let k=0;k<3;k++)s[k]+=d[j+k];return s.map(v=>Math.round(v/(d.length/4)));});
   }
  }finally{actors.forEach((o,i)=>Object.assign(o,before[i]));}return result;`,names);
}
const delta=(a,b)=>Math.max(...a.flatMap((rgb,i)=>rgb.map((v,k)=>Math.abs(v-b[i][k]))));
function effects(p){
 const a=p['Palette A'],b=p['Palette B'];
 // Winter and desert must actually appear different over the character grid.
 assert.ok(a.filter((rgb,i)=>rgb.some((v,k)=>Math.abs(v-b[i][k])>=12)).length>=5,'Palette colors must change rendered soldier pixels');
 assert.ok(delta(p['Textured Red'],p['Textured Blue'])>=15,'Texture recolor must change actual RGB');
 assert.ok(delta(p['Textured Red'],p['Untextured Red'])>=8,'Base texture must still affect the overridden color');
 for(const name of names.slice(2))assert.ok(p[name].some(rgb=>rgb.some((v,k)=>Math.abs(v-[16,32,48][k])>12)),'Sphere must draw: '+name);
}
function compare(a,b,label){
 // Fixed-camera interior samples on static probes. Animated soldier silhouettes
 // are effect-checked separately, not treated as exact per-pixel parity.
 const max=Math.max(...names.slice(2).map(n=>delta(a[n],b[n])));
 assert.ok(max<=6,label+': RGB drift '+max+'/255 exceeds 6');return max;
}
async function start(page){await page.locator('#play').click();await until(page,new Function(`return ${L('core/runtime-session.js')}.then(m=>m.runtimeSession.phase==='ready')`));}
async function stop(page){await page.locator('#play').click();await until(page,new Function(`return ${L('core/state.js')}.then(m=>!m.state.playing)`));}
try{
 editorServer=await serve(root);browser=await launch();
 const context=await browser.newContext({viewport:{width:1440,height:960},acceptDownloads:true});
 page=await context.newPage();page.setDefaultTimeout(90000);page.on('pageerror',e=>report.errors.push('Editor: '+e.message));page.on('dialog',d=>d.accept());
 await page.goto(editorServer.origin,{waitUntil:'load'});await page.locator('body.reference-engine').waitFor();
 const projectId=await run(page,`return (await ${L('core/project-hub.js')}).createProject('RENDER.3D.03 Palettes','3d');`);
 await page.locator('#hubClose').click();await page.locator('#hubOverlay').waitFor({state:'hidden'});
 const imported=[];
 for(const [name,textured] of [['palette-textured-probe',true],['palette-untextured-probe',false]]){
  const buffer=rewriteProbe(json=>{const m=json.materials[0];m.name='Paint';m.extensions={KHR_materials_unlit:{}};json.extensionsUsed=['KHR_materials_unlit'];m.emissiveFactor=[0,0,0];delete m.normalTexture;delete m.occlusionTexture;delete m.emissiveTexture;delete m.pbrMetallicRoughness.metallicRoughnessTexture;if(!textured)delete m.pbrMetallicRoughness.baseColorTexture;});
  const file=path.join(out,name+'.glb');await writeFile(file,new Uint8Array(buffer));
  await page.locator('input[aria-label="Importer modèle 3D GLB"]').setInputFiles(file);
  imported.push(await until(page,new Function('name',`return ${L('assets/real-models-3d.js')}.then(m=>[...m.importedModels3d.values()].find(a=>a.name===name)?.id)`),name,{timeout:30000}));
 }
 const ids=[soldier,...imported];
 const palettes=await run(page,`const [{state,notify},{gameProject},{defaultSceneCamera},{get3dAsset,dimensions3d},{assetMaterialPalettes}]=await Promise.all([${L('core/state.js')},${L('core/game-project.js')},${L('core/scene-camera-3d.js')},${L('assets/catalog-3d.js')},${L('core/model-material-colors.js')}]);
  const [soldier,texture,plain]=arg,asset=get3dAsset(soldier),dims=dimensions3d(asset);
  const model=(id,name,modelId,center,character=false)=>({id,name,type:'mesh3d',shape:'glb',meshShape:'glb',model3dId:modelId,assetId:modelId,x:center*64-(character?dims.w:128)/2,y:-(character?dims.d:128)/2,w:character?dims.w:128,h:character?dims.h:128,depth3d:character?dims.d:128,elevation3d:4-(character?dims.h:128)/128,visible:true,collision3d:false,color:'#ffffff',animationAuto:false,animationPreview:false,animationLoop:false,animation3dClip:'Face_Neutral'});
  state.entities=[{id:1,name:'Palette Camera',type:'object',x:0,y:768,w:32,h:32,depth3d:32,elevation3d:4,rotation:180,visible:false,sceneCamera3d:{...defaultSceneCamera(),mode:'free',projection:'orthographic',orthographicSize:6,clearFlags:'solidColor',backgroundColor:'#102030'}},
   {id:2,name:'Palette Sun',type:'object',x:0,y:0,w:32,h:32,visible:false,rotation:180,rotationX3d:25,lightType:'directional',lightDirectionMode:'transform',lightEnabled:true,lightIntensity:1.25,lightColor:'#ffffff'},
   model(10,'Palette A',soldier,-4,true),model(11,'Palette B',soldier,-2,true),model(12,'Textured Red',texture,0),model(13,'Textured Blue',texture,2),model(14,'Untextured Red',plain,4)];
  state.nextId=30;state.selected=[];gameProject.lighting={version:1,ambientSource:'color',ambientColor:'#ffffff',ambientIntensity:1,fog:false};notify();
  return assetMaterialPalettes(asset);`,ids);
 assert.ok(palettes.winter&&palettes.desert);await quality(page);
 const baseline=await fingerprints(page,ids);
 assert.ok(baseline[imported[0]].parts[0].base);assert.equal(baseline[imported[1]].parts[0].base,null);
 assert.deepEqual(await read(page),Object.fromEntries(names.map(n=>[n,null])));
 let section=await openMaterials('Palette A','Camo1');
 const skin=section.locator('[data-material-name="Skin"]'),skinDefault=await skin.inputValue();
 await section.locator('[data-material-palette]').selectOption('winter');
 assert.deepEqual((await read(page))['Palette A'],palettes.winter);assert.equal((await read(page))['Palette B'],null);
 section=await openMaterials('Palette A','Camo1');assert.equal(await section.locator('[data-material-name="Skin"]').inputValue(),skinDefault);
 await section.locator('[data-material-name="Camo1"]').fill('#ff0000');
 section=await openMaterials('Palette A','Camo1');await section.locator('[data-material-palette]').selectOption('winter');
 assert.deepEqual((await read(page))['Palette A'],palettes.winter);
 section=await openMaterials('Palette B','Camo1');await section.locator('[data-material-palette]').selectOption('desert');
 section=await openMaterials('Palette B','Camo1');await section.locator('[data-material-reset]').click();assert.equal((await read(page))['Palette B'],null);
 section=await openMaterials('Palette B','Camo1');await section.locator('[data-material-palette]').selectOption('desert');
 for(const [name,color] of [['Textured Red','#ff0000'],['Textured Blue','#0000ff'],['Untextured Red','#ff0000']]){
  section=await openMaterials(name,'Paint');await section.locator('[data-material-name="Paint"]').fill(color);
 }
 const expected={'Palette A':palettes.winter,'Palette B':palettes.desert,'Textured Red':{Paint:'#ff0000'},'Textured Blue':{Paint:'#0000ff'},'Untextured Red':{Paint:'#ff0000'}};
 assert.deepEqual(await read(page),expected);assert.deepEqual(await fingerprints(page,ids),baseline,'Shared material geometry and base texture must not mutate');
 mark('Real Inspector palettes, individual override, reset, isolation and textured instance colors');
 await run(page,`const {state,notify}=await ${L('core/state.js')};state.selected=[];notify();if(!(await ${L('core/project-hub.js')}).saveProject())throw Error('Save failed');`);
 const authored=await stateEntities(page);await start(page);await ready(page,ids);await page.waitForTimeout(1200);
 assert.deepEqual(await read(page),expected);report.stages.play=await pixels(page);effects(report.stages.play);
 await page.screenshot({path:path.join(out,'editor-play.png')});await stop(page);
 assert.deepEqual(await stateEntities(page),authored);assert.deepEqual(await fingerprints(page,ids),baseline);
 await page.reload({waitUntil:'load'});await page.locator('body.reference-engine').waitFor();
 await run(page,`if(!(await ${L('core/project-hub.js')}).openProject(arg))throw Error('Reopen failed');`,projectId);
 await page.locator('#hubClose').click();await page.locator('#hubOverlay').waitFor({state:'hidden'});await quality(page);
 assert.deepEqual(await read(page),expected);assert.deepEqual(await fingerprints(page,ids),baseline);
 await start(page);await ready(page,ids);await page.waitForTimeout(1200);report.stages.reopened=await pixels(page);effects(report.stages.reopened);
 report.reopenedMaxRgbDelta=compare(report.stages.play,report.stages.reopened,'Reopened Play');await stop(page);
 mark('Play/Stop and saved project preserve palettes, texture hashes and sampled RGB');
 await page.locator('#exportGame').evaluate(b=>b.click());
 const [download]=await Promise.all([page.waitForEvent('download',{timeout:300000}),page.getByRole('button',{name:'↓ Exporter le jeu Web (.zip)',exact:true}).click()]);
 const zip=await readFile(await download.path());folder=await mkdtemp(path.join(tmpdir(),'warlike-palette-'));let at=0,files=0;
 while(at+30<=zip.length&&zip.readUInt32LE(at)===0x04034b50){assert.equal(zip.readUInt16LE(at+8),0);const size=zip.readUInt32LE(at+18),length=zip.readUInt16LE(at+26),extra=zip.readUInt16LE(at+28),name=zip.subarray(at+30,at+30+length).toString(),start=at+30+length+extra;assert.ok(!name.startsWith('/')&&!name.split('/').includes('..'));const file=path.join(folder,name);await mkdir(path.dirname(file),{recursive:true});await writeFile(file,zip.subarray(start,start+size));at=start+size;files++;}
 assert.ok(files>0);for(const id of imported)assert.ok((await readFile(path.join(folder,'assets/imported',id+'.glb'))).length>0);
 gameServer=await serve(folder);const errors=[];player=await play(context,gameServer.origin,{errors});await quality(player);await ready(player,ids);await player.waitForTimeout(1200);
 assert.deepEqual(await read(player),expected);assert.deepEqual(await fingerprints(player,ids),baseline);
 report.stages.exported=await pixels(player);effects(report.stages.exported);report.exportMaxRgbDelta=compare(report.stages.play,report.stages.exported,'Offline export');
 await player.screenshot({path:path.join(out,'exported-game.png')});assert.deepEqual(errors,[]);assert.deepEqual(report.errors,[]);
 report.export={files,bytes:zip.length};report.result='PASS';mark('Offline downloaded Web archive retains actual palette responses, texture data and static probe RGB within 6/255');
}catch(error){report.failure=String(error.stack||error);for(const [name,p] of [['editor',page],['player',player]])if(p&&!p.isClosed())await p.screenshot({path:path.join(out,'failure-'+name+'.png'),timeout:5000}).catch(()=>{});throw error;}
finally{await writeFile(path.join(out,'report.json'),JSON.stringify(report,null,2));console.log(JSON.stringify({result:report.result,checks:report.checks,failure:report.failure,errors:report.errors}));await browser?.close();for(const e of [editorServer,gameServer])if(e){e.server.closeAllConnections();await new Promise(r=>e.server.close(r));}if(folder)await rm(folder,{recursive:true,force:true});}
