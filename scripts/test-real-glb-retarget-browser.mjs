// Browser certification of authored, real, rigged GLB assets — not a demo game.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,mkdir,writeFile,mkdtemp,rm} from 'node:fs/promises';
import path from 'node:path';
import {tmpdir} from 'node:os';
import {createHash} from 'node:crypto';
import {crc32} from 'node:zlib';
import {serve,until} from './ws-export-browser.mjs';
import {chromium} from 'playwright';
import {waitForBrowserCondition} from './browser-condition.mjs';
const root=path.resolve(import.meta.dirname,'..'),out=path.join(root,'.validation-tools/real-glb-retarget');
await mkdir(out,{recursive:true});
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.glb':'model/gltf-binary','.wasm':'application/wasm','.css':'text/css','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml'};
const server=createServer(async(req,res)=>{
 const name=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
 const file=path.resolve(root,'.'+name);
 if(file!==root&&!file.startsWith(root+path.sep)){res.writeHead(403).end();return}
 const target=path.extname(file)?file:path.join(file,'index.html');
 try{const data=await readFile(target);if(res.destroyed)return;res.writeHead(200,{'Content-Type':mime[path.extname(target)]||'application/octet-stream'});res.end(data)}catch(error){if(res.destroyed)return;if(res.headersSent){res.destroy(error);return}res.writeHead(['ENOENT','ENOTDIR','EISDIR'].includes(error.code)?404:500).end()}
});
await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
let browser;const report={status:'FAIL',checks:[],errors:[]};
try{
 browser=await chromium.launch({headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--in-process-gpu']});
 const ctx=await browser.newContext({viewport:{width:1440,height:960}});
 const page=await ctx.newPage();page.setDefaultTimeout(45000);
 page.on('pageerror',e=>report.errors.push(e.message));page.on('dialog',d=>d.accept());
 await page.goto('http://127.0.0.1:'+server.address().port,{waitUntil:'load'});
 await page.locator('body.reference-engine').waitFor();
 const authored=await page.evaluate(async()=>{
  const [{createProject,saveProject},{registerLocalModel},{retargetImportedHumanoidClip},{state,notify}]=await Promise.all([
   (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/project-hub.js'):import('/js/core/project-hub.js')),(globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/assets/real-models-3d.js'):import('/js/assets/real-models-3d.js')),
   (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/humanoid-glb-transfer.js'):import('/js/core/humanoid-glb-transfer.js')),(globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'))]);
  const file=async(path,name)=>{
   const res=await fetch('/'+path);if(!res.ok)throw Error(path+' '+res.status);
   return new File([await res.arrayBuffer()],name,{type:'model/gltf-binary'});
  };
  const [source,target]=await Promise.all([
   file('assets/free/quaternius/universal-animation-library/ual1-standard.glb','ual1-standard.glb'),
   file('assets/free/quaternius/universalanimationlibrary2/ual2-standard.glb','ual2-standard.glb')
  ]);
  const a=registerLocalModel(source),b=registerLocalModel(target);
  const id=createProject('Certification GLB réel','3d');if(state.entities.length)throw Error('New project must be empty');const {createCleanStarterScene3d}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/clean-starter-scene.js'):import('/js/core/clean-starter-scene.js'));state.entities=createCleanStarterScene3d();
  const actor={id:4,name:'Personnage GLB créé par auteur',type:'mesh3d',shape:'glb',
   model3dId:b.id,x:-64,y:-64,elevation3d:0,w:128,h:192,depth3d:128,
   color:'#ffffff',visible:true,playable3d:true};
  state.entities.push(actor);state.selected=[4];state.nextId=5;
  const transfer=await retargetImportedHumanoidClip(actor,{
   sourceModelId:a.id,sourceClipName:'Walk_Formal_Loop',name:'Marche humanoïde importée',fps:20
  });
  actor.animationRig.activeClip=transfer.name;actor.animationRig.playOnStart=true;
  notify();
  if(!saveProject())throw Error('Saving authored scene failed');
  return {id,modelId:b.id,sourceId:a.id,clip:transfer.name,channels:transfer.channels};
 });
 await page.locator('#hubClose').click();
 await page.locator('#hubOverlay').waitFor({state:'hidden'});
 await page.getByRole('button',{name:'Sélectionner Terrain',exact:true}).click();
 assert.equal(await page.locator('#properties .inspector-authoring-audit').count(),0,
  'Terrain Inspector must not show GLB Avatar, retargeting or gameplay diagnostics');
 await page.getByRole('button',{name:'Sélectionner Personnage GLB créé par auteur',exact:true}).click();
 await page.screenshot({path:path.join(out,'editor-real-glb.png')});
 report.checks.push('Real source and target GLB imported; Inspector-compatible rig assigned');
 await page.getByRole('button',{name:'Actions : Mesh Renderer · Matériau',exact:true}).click();
 const modelSettings=page.getByRole('menuitem',{name:'Modèle · Rig / Import…',exact:true});
 await modelSettings.waitFor({state:'visible'});
 await modelSettings.click();
 await page.locator('#modelRigImportWindow').waitFor({state:'visible'});
 const inspector=page.locator('#modelRigImportWindow button').filter({hasText:'Analyser le GameObject'});
 const diagnostic=await page.evaluate(async()=>{
  const [{state},{workspace},{inspectedObjects,inspectorSelection},{inspectedAsset}]=await Promise.all([
   (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js')),(globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/workspaces.js'):import('/js/core/workspaces.js')),(globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/ui/inspector-context.js'):import('/js/ui/inspector-context.js')),(globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/ui/inspector-assets.js'):import('/js/ui/inspector-assets.js'))
  ]);
  return {mode:workspace.mode,selected:state.selected,objects:inspectedObjects().map(x=>({id:x.id,name:x.name,type:x.type})),
   inspectorLocked:inspectorSelection.locked,asset:inspectedAsset()?.id||null,
   pane:document.querySelector('#properties')?.innerText?.slice(0,1200),
   auditButtons:[...document.querySelectorAll('button')].filter(b=>b.textContent?.includes('Analyser le GameObject')).map(b=>({text:b.textContent,hidden:b.hidden,ancestry:[b,b.parentElement,b.parentElement?.parentElement,b.parentElement?.parentElement?.parentElement].filter(Boolean).map(e=>({tag:e.tagName,id:e.id,cls:e.className,display:getComputedStyle(e).display,visibility:getComputedStyle(e).visibility,opacity:getComputedStyle(e).opacity,width:e.getBoundingClientRect().width,height:e.getBoundingClientRect().height}))}))};
 });
 console.log('GLB authoring Inspector selection:',JSON.stringify(diagnostic));
 assert.deepEqual(diagnostic.selected,[4],'Hierarchy must select the new authored GLB');
 assert.equal(diagnostic.mode,'3d');
 assert.equal(diagnostic.objects.at(-1)?.id,4,'Inspector must inspect the authored GameObject');
 await inspector.waitFor({state:'visible',timeout:12000});
 await inspector.click();
 await page.waitForFunction(()=>document.querySelector('#modelRigImportWindow .inspector-authoring-results')?.textContent?.includes('clips GLB'),null,{timeout:30000});
 report.checks.push('Inspector loaded actual GLB and evaluated geometry/skin');
 // AN.16: drive the new Inspector controls against real registered GLBs.
 const panel=page.locator('#modelRigImportWindow');
 await panel.getByRole('button',{name:'Diagnostiquer la pose de repos',exact:true}).click();
 await page.waitForFunction(()=>document.querySelector('#modelRigImportWindow .inspector-authoring-results')?.textContent?.startsWith('Pose de repos : '),null,{timeout:30000});
 const poseReport=await panel.locator('.inspector-authoring-results').textContent();
 assert.match(poseReport,/Pose de repos : (t-pose|a-pose|other)/);
 report.checks.push('AN.16 real target rest pose diagnosed through Inspector');
 await panel.getByRole('textbox',{name:'Identifiant GLB source',exact:true}).fill(authored.sourceId);
 await panel.getByRole('button',{name:'Lire animations GLB',exact:true}).click();
 const batchSelect=panel.getByLabel('Animations GLB à transférer par lots',{exact:true});
 await batchSelect.waitFor({state:'visible'});
 await page.waitForFunction(()=>{const s=document.querySelector('[aria-label="Animations GLB à transférer par lots"]');return s&&!s.disabled&&Array.from(s.options).filter(o=>!o.disabled).length>=2},null,{timeout:30000});
 const selection=await batchSelect.locator('option:not(:disabled)').evaluateAll(options=>options.filter(o=>o.value!=='Walk_Formal_Loop').slice(0,2).map(o=>o.value));
 assert.equal(selection.length,2);
 await panel.getByLabel('Cadence du retargeting',{exact:true}).fill('10');
 await batchSelect.selectOption(selection);
 await panel.getByRole('button',{name:'Transférer la sélection GLB',exact:true}).click();
 await page.waitForFunction(()=>document.querySelector('#modelRigImportWindow .inspector-authoring-results')?.textContent?.includes('2 clips transférés'),null,{timeout:60000});
 const expectedBatch=selection.map(n=>n+' · retarget');
 const batchNames=await page.evaluate(async()=>{const {state}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'));return state.entities.find(o=>o.id===4).animationRig.clips.map(c=>c.name)});
 assert.deepEqual(batchNames,[authored.clip,...expectedBatch]);
 report.checks.push('AN.16 Inspector batch transfer retains previous authored clip and adds two real clips');
 // AN.20 author, replace and remove a relative grip via the actual Inspector.
 await panel.getByLabel('Main principale',{exact:true}).selectOption('right');
 await panel.getByLabel('Offset prise X',{exact:true}).fill('0.2');
 await panel.getByLabel('Offset prise Y',{exact:true}).fill('0.05');
 await panel.getByLabel('Offset prise Z',{exact:true}).fill('0.35');
 await panel.getByLabel('Poids IK prise',{exact:true}).fill('0.75');
 await panel.getByRole('button',{name:'Appliquer prise deux mains',exact:true}).click();
 await page.waitForFunction(()=>document.querySelector('#modelRigImportWindow .inspector-authoring-results')?.textContent?.includes('Prise à deux mains enregistrée'),null,{timeout:30000});
 const readGrip=()=>page.evaluate(async()=>{const {state}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'));const actor=state.entities.find(o=>o.id===4);const goal=actor.animationRig.ik.find(g=>g.anchorBone);return {goal:goal||null,bones:actor.animationRig.avatar.bones}});
 const grip=await readGrip();
 assert.equal(grip.goal.anchorBone,grip.bones.rightHand);assert.equal(grip.goal.tip,grip.bones.leftHand);
 assert.deepEqual(grip.goal.target,[.2,.05,.35]);assert.equal(grip.goal.weight,.75);
 await panel.getByLabel('Poids IK prise',{exact:true}).fill('0.5');
 await panel.getByRole('button',{name:'Appliquer prise deux mains',exact:true}).click();
 await page.waitForFunction(()=>document.querySelector('#modelRigImportWindow .inspector-authoring-results')?.textContent?.includes('Prise à deux mains enregistrée'),null,{timeout:30000});
 // Wait for the async application, not just the previous success text.
 await waitForBrowserCondition(page,async()=>{const {state}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'));return state.entities.find(o=>o.id===4)?.animationRig?.ik?.find(g=>g.anchorBone)?.weight===.5},null,{timeout:30000});
 await panel.getByRole('button',{name:'Supprimer prise deux mains',exact:true}).click();
 assert.equal((await readGrip()).goal,null);
 report.checks.push('AN.20 real Inspector authors, replaces and removes a relative hand grip');
 // AN.26 leave an authored grip in the scene and drive it with a generic sequence.
 await panel.getByLabel('Orienter le poignet secondaire',{exact:true}).check();
 await panel.getByLabel('Rotation prise X',{exact:true}).fill('10');
 await panel.getByLabel('Rotation prise Y',{exact:true}).fill('20');
 await panel.getByLabel('Rotation prise Z',{exact:true}).fill('30');
 await panel.getByLabel('Poids rotation prise',{exact:true}).fill('0.8');
 await panel.getByRole('button',{name:'Appliquer prise deux mains',exact:true}).click();
 await waitForBrowserCondition(page,async()=>{const {state}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'));return state.entities.find(o=>o.id===4)?.animationRig?.ik?.some(g=>g.anchorBone&&g.gripRotation?.[2]===30)},null,{timeout:30000});
 const authoredGrip=(await readGrip()).goal;
 assert.deepEqual(authoredGrip.gripRotation,[10,20,30]);assert.equal(authoredGrip.rotationWeight,.8);
 await page.evaluate(async()=>{
  const [{state,notify},{saveProject}]=await Promise.all([
   (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js')),
   (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/project-hub.js'):import('/js/core/project-hub.js'))
  ]);
  const actor=state.entities.find(o=>o.id===4);
  actor.sequence={enabled:true,event:'start',once:true,instructions:[{type:'gripWeight',value:.65},{type:'gripRotationWeight',value:.4}]};
  notify();if(!saveProject())throw Error('Grip scene save failed');
 });
 await page.getByRole('button',{name:'Fermer import du modèle'}).click();
 await page.locator('#play').click();
 await waitForBrowserCondition(page,async()=>{const {state}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'));return state.playing===true},null,{timeout:60000});
 await waitForBrowserCondition(page,async()=>{const {state}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'));const g=state.entities.find(o=>o.id===4)?.animationRig?.ik?.find(g=>g.anchorBone);return g?.weight===.65&&g?.rotationWeight===.4},null,{timeout:30000});
 report.checks.push('AN.26 shared Blueprint sequence changes live grip weights in Play');
 const play=await page.evaluate(async()=>{
  const {state}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'));
  const actor=state.entities.find(x=>x.id===4);
  return {playing:state.playing,clip:actor?.animationRig?.activeClip,clips:actor?.animationRig?.clips?.map(c=>c.name),pose:actor?._animatorFrame?.time??null};
 });
 assert.equal(play.playing,true);
 assert.equal(play.clip,authored.clip);
 assert.deepEqual(play.clips,batchNames);
 await page.screenshot({path:path.join(out,'play-real-glb.png')});
 await page.locator('#play').click();
 await waitForBrowserCondition(page,async()=>{const {state}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'));return !state.playing},null,{timeout:60000});
 assert.deepEqual((await readGrip()).goal,authoredGrip,'Stop must restore authored grip settings');
 report.checks.push('Play/Stop completed with real rigged actor and authored clip; authored grip restored');
 // MC.27: use the real authored clip as a reusable native Project asset, then
 // drop it onto a second real model and verify its generated Animator graph.
 const nativeFixture=await page.evaluate(async()=>{
  const load=p=>globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/'+p):import('/js/'+p);
  const [{state,notify},{gameProject},{createNativeAnimationAsset},{getModelGeometry}]=await Promise.all([load('core/state.js'),load('core/game-project.js'),load('core/native-animation-assets.js'),load('assets/real-models-3d.js')]);
  const actor=state.entities.find(o=>o.id===4),asset=createNativeAnimationAsset(gameProject,actor.animationRig.clips[0],actor.model3dId);
  const target={id:state.nextId++,name:'MC27 Native target',type:'mesh3d',shape:'glb',model3dId:actor.model3dId,x:160,y:0,elevation3d:0,w:128,h:192,depth3d:128,visible:true,color:'#ffffff'};
  state.entities.push(target);notify();
  const g=await getModelGeometry(target.model3dId);if(!g.rig?.skins?.length)throw Error('Missing target skin');
  return {id:target.id,assetId:asset.id,name:asset.clip.name};
 });
 await page.locator('#projectTab').click();
 const nativeCard=page.locator('.native-animation-drag[draggable="true"]').filter({hasText:nativeFixture.name});
 await nativeCard.waitFor({state:'visible',timeout:30000});
 const destination=page.locator('.unity-hierarchy-row[data-object-id="'+nativeFixture.id+'"]');
 await destination.scrollIntoViewIfNeeded();
 await nativeCard.scrollIntoViewIfNeeded();
 // Keep the pointer over the destination for a second dragover (Chromium HTML DnD).
 const sourceBox=await nativeCard.boundingBox(),targetBox=await destination.boundingBox();
 assert(sourceBox&&targetBox,'Both native asset and target row must have a visible layout');
 await page.mouse.move(sourceBox.x+sourceBox.width/2,sourceBox.y+sourceBox.height/2);
 await page.mouse.down();
 await page.mouse.move(targetBox.x+targetBox.width/2,targetBox.y+targetBox.height/2,{steps:20});
 await page.mouse.move(targetBox.x+targetBox.width/2+1,targetBox.y+targetBox.height/2,{steps:2});
 await page.mouse.up();
 await waitForBrowserCondition(page,async id=>{const {state}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'));return state.entities.find(o=>o.id===id)?.nativeAnimationLinks?.length===1},nativeFixture.id,{timeout:30000});
 report.checks.push('MC.27 real Project Assets drag to Hierarchy creates a linked clip on a rigged GLB');
 const nativeGraph=await page.evaluate(async({id,assetId})=>{
  const load=p=>globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/'+p):import('/js/'+p);
  const [{state,notify},{gameProject},{applyNativeAnimationDrop},{getModelGeometry},{saveProject}]=await Promise.all([load('core/state.js'),load('core/game-project.js'),load('core/native-animation-assets.js'),load('assets/real-models-3d.js'),load('core/project-hub.js')]);
  const o=state.entities.find(o=>o.id===id),g=await getModelGeometry(o.model3dId),result=applyNativeAnimationDrop(gameProject,o,assetId,g.rig,{addState:true});
  const first=result.state.id;
  const second=applyNativeAnimationDrop(gameProject,o,assetId,g.rig,{addState:true}).state.id;
  o.animatorGraph.transitions.push({from:first,to:second,conditions:[],blend:.1});
  notify();if(!saveProject())throw Error('Native fixture save failed');
  return {entry:first,next:second,assetId,clips:o.animationRig.clips.map(c=>c.name)};
 },nativeFixture);
 assert.equal(nativeGraph.clips.length,3);
 report.checks.push('MC.27 real GLB native clips build a two-state Animator graph with a transition');
 // MC.28: execute the authored graph in the editor's actual Play loop.
 await page.locator('#play').click();
 await waitForBrowserCondition(page,async id=>{const {state}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'));return state.playing&&state.entities.find(o=>o.id===id)?._animatorFrame?.stateId===state.entities.find(o=>o.id===id)?.animatorGraph?.transitions[0]?.to},nativeFixture.id,{timeout:60000});
 const editorNativeFrame=await page.evaluate(async id=>{const {state}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'));const o=state.entities.find(e=>e.id===id);return {stateId:o._animatorFrame.stateId,clip:o._animatorFrame.clip};},nativeFixture.id);
 assert.equal(editorNativeFrame.stateId,nativeGraph.next);
 await page.locator('#play').click();
 await waitForBrowserCondition(page,async()=>{const {state}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'));return !state.playing},null,{timeout:60000});
 const restoredNative=await page.evaluate(async id=>{const {state}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'));const o=state.entities.find(e=>e.id===id);return {entry:o.animatorGraph.entry,clips:o.animationRig.clips.map(c=>c.name)};},nativeFixture.id);
 assert.deepEqual(restoredNative,{entry:nativeGraph.entry,clips:nativeGraph.clips});
 report.checks.push('MC.28 editor Play executes the native transition; Stop restores authored entry and clips');
 const exportData=await page.evaluate(async()=>{
  const [{state},{gameProject},{prepareGameDefinition}]=await Promise.all([
   (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js')),(globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/game-project.js'):import('/js/core/game-project.js')),(globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/game-build.js'):import('/js/core/game-build.js'))
  ]);
  const ready=prepareGameDefinition({entities:state.entities,camera:state.camera,mode:'3d',project:gameProject});
  const actor=ready.project.scenes.find(s=>s.id===ready.project.activeSceneId).entities.find(x=>x.id===4);
  const native=ready.project.scenes.find(s=>s.id===ready.project.activeSceneId).entities.find(x=>x.name==='MC27 Native target');
  if(!native?.animatorGraph?.transitions?.length||native.nativeAnimationLinks?.length!==3)throw Error('Native animation graph or references missing from export definition');
  return {model:actor.model3dId,clip:actor.animationRig.clips[0].name,clips:actor.animationRig.clips.map(c=>c.name),avatar:actor.animationRig.avatar?.schema,grip:actor.animationRig.ik.find(g=>g.anchorBone)};
 });
 assert.deepEqual(exportData,{model:authored.modelId,clip:authored.clip,clips:batchNames,avatar:'warlike.avatar.v1',grip:authoredGrip});
 report.checks.push('Web export preparation retains target GLB, imported clip and humanoid avatar');
 const built=await page.evaluate(async()=>{
  const [{state},{gameProject},{exportGamePackage}]=await Promise.all([
   (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js')),(globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/game-project.js'):import('/js/core/game-project.js')),(globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/game-build.js'):import('/js/core/game-build.js'))
  ]);
  const archive=await exportGamePackage({entities:state.entities,camera:state.camera,mode:'3d',project:gameProject});
  const sig=new Uint8Array(await archive.blob.slice(0,4).arrayBuffer());
  const tail=new Uint8Array(await archive.blob.slice(-65557).arrayBuffer());
  const tailText=new TextDecoder('latin1').decode(tail);
  // Keep the archive in the page and hand it over in segments: one Base64 data URL of the whole ZIP
  // exceeds the browser's string limit once the runtime ships large assets.
  globalThis.__pm12cArchive=archive.blob;
  const sha256=[...new Uint8Array(await crypto.subtle.digest('SHA-256',await archive.blob.arrayBuffer()))].map(b=>b.toString(16).padStart(2,'0')).join('');
  return {signature:[...sig],bytes:archive.blob.size,files:archive.files,sha256,
   containsModel:tailText.includes(state.entities.find(o=>o.id===4).model3dId)};
 });
 assert.deepEqual(built.signature,[80,75,3,4],'Export ZIP header must be valid');
 assert(built.bytes>10000&&built.files>10,'Portable Web export must include runtime files');
 assert(built.containsModel,'Portable archive must include imported target GLB bytes');
 report.checks.push('Actual offline Web ZIP created with its imported target rigged model');
 const {sha256,...archiveInfo}=built;report.archive=archiveInfo;
 const folder=await mkdtemp(path.join(tmpdir(),'pm12c-glb-'));
 let exportedServer,exportedContext;
 try{
  // Segmented transfer of the ZIP from the page, then size, SHA-256 and ZIP structure checks.
  const CHUNK=8*1024*1024,parts=[];
  for(let start=0;start<built.bytes;start+=CHUNK){
   const part=await page.evaluate(({start,end})=>new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(',')[1]||'');reader.onerror=()=>reject(reader.error);reader.readAsDataURL(globalThis.__pm12cArchive.slice(start,end))}),{start,end:Math.min(start+CHUNK,built.bytes)});
   parts.push(Buffer.from(part,'base64'));
  }
  await page.evaluate(()=>{delete globalThis.__pm12cArchive});
  const zip=Buffer.concat(parts);
  assert.equal(zip.length,built.bytes,'Transferred ZIP must have the exact size of the exported archive');
  assert.equal(createHash('sha256').update(zip).digest('hex'),built.sha256,'Transferred ZIP must be byte-identical to the exported archive (SHA-256)');
  const eocd=zip.lastIndexOf(Buffer.from([0x50,0x4b,0x05,0x06]));
  assert.ok(eocd>=0&&eocd+22<=zip.length,'ZIP end of central directory required');
  assert.equal(zip.readUInt16LE(eocd+10),built.files,'ZIP central directory must list every exported file');
  const centralDirectory=zip.readUInt32LE(eocd+16);
  report.archive.sha256=built.sha256;report.archive.segments=parts.length;
  let offset=0,extracted=0;
  while(offset+30<=zip.length&&zip.readUInt32LE(offset)===0x04034b50){
   assert.equal(zip.readUInt16LE(offset+8),0,'stored ZIP entry required');
   const size=zip.readUInt32LE(offset+18),length=zip.readUInt16LE(offset+26),extra=zip.readUInt16LE(offset+28);
   const name=zip.toString('utf8',offset+30,offset+30+length),begin=offset+30+length+extra;
   assert.equal(crc32(zip.subarray(begin,begin+size)),zip.readUInt32LE(offset+14),'CRC-32 mismatch for '+name);
   const file=path.resolve(folder,name);assert.ok(file.startsWith(folder+path.sep));
   await mkdir(path.dirname(file),{recursive:true});await writeFile(file,zip.subarray(begin,begin+size));offset=begin+size;extracted++;
  }
  assert.equal(offset,centralDirectory,'Every local ZIP entry must be read up to the central directory');
  assert.equal(extracted,built.files,'Every exported file must be extracted');
  const game=await serve(folder);exportedServer=game.server;
  exportedContext=await browser.newContext({viewport:{width:1440,height:960}});
  const player=await exportedContext.newPage();player.on('pageerror',e=>report.errors.push(e.message));
  await player.route('**/*',route=>{const url=new URL(route.request().url());return url.origin===game.origin||['data:','blob:'].includes(url.protocol)?route.continue():route.abort()});
  // Preserve startup evidence if the exported runtime does not expose its menu.
  // This is still a real offline launch; the test does not bypass the menu or
  // accept an absent button as a success.
  const startup={httpErrors:[],failedRequests:[],consoleErrors:[]};report.exportStartup=startup;
  player.on('response',response=>{if(response.status()>=400&&startup.httpErrors.length<30)startup.httpErrors.push({url:response.url(),status:response.status()})});
  player.on('requestfailed',request=>{if(startup.failedRequests.length<30)startup.failedRequests.push({url:request.url(),error:request.failure()?.errorText})});
  player.on('console',message=>{if(message.type()==='error'&&startup.consoleErrors.length<30)startup.consoleErrors.push(message.text())});
  await player.goto(game.origin+'/',{waitUntil:'domcontentloaded'});
  try{await player.getByRole('button',{name:'Jouer',exact:true}).click({timeout:60000})}
  catch(error){
   startup.page=await player.evaluate(()=>({title:document.title,ready:document.readyState,body:document.body?.innerText?.slice(0,2000),scripts:[...document.scripts].map(script=>script.getAttribute('src')).filter(Boolean),buttons:[...document.querySelectorAll('button')].map(button=>({text:button.innerText,label:button.getAttribute('aria-label'),hidden:button.hidden,disabled:button.disabled})).slice(0,20)})).catch(e=>({error:e.message}));
   await player.screenshot({path:path.join(out,'exported-startup-failed.png'),timeout:5000}).catch(()=>{});
   throw error;
  }
  const snapshot=async()=>{const {state}=await globalThis.__WARLIKE_IMPORT__('js/core/state.js');const {runtimeSession}=await globalThis.__WARLIKE_IMPORT__('js/core/runtime-session.js');const actor=state.entities.find(o=>o.id===4);return {phase:runtimeSession.phase,error:runtimeSession.error,frame:runtimeSession.frame,playing:state.playing,clip:actor?.animationRig?.activeClip,clips:actor?.animationRig?.clips?.map(c=>c.name),avatar:actor?.animationRig?.avatar?.schema,grip:actor?.animationRig?.ik?.find(g=>g.anchorBone)}};
  const first=await until(player, new Function('return ('+snapshot.toString()+')().then(s=>{if(s.error)throw Error(s.error);return s.playing&&s.phase==="ready"&&s.grip?.weight===.65&&s.grip?.rotationWeight===.4?s:null})'),null,{timeout:120000});
  const nativeRuntime=await player.evaluate(async()=>{const {state}=await globalThis.__WARLIKE_IMPORT__('js/core/state.js');const o=state.entities.find(o=>o.name==='MC27 Native target');return {clips:o?.animationRig?.clips?.map(c=>c.name),graph:o?.animatorGraph};});
  assert.deepEqual(nativeRuntime.clips,nativeGraph.clips);
  assert.equal(nativeRuntime.graph.entry,nativeGraph.entry);
  assert.ok(nativeRuntime.graph.transitions.some(t=>t.to===nativeGraph.next));
  report.checks.push('MC.27 offline player loads native reusable clips and authored Animator transition');
  await waitForBrowserCondition(player,async id=>{const {state}=await globalThis.__WARLIKE_IMPORT__('js/core/state.js');return state.entities.find(o=>o.id===id)?._animatorFrame?.stateId===state.entities.find(o=>o.id===id)?.animatorGraph?.transitions[0]?.to},nativeFixture.id,{timeout:60000});
  const exportedNativeFrame=await player.evaluate(async id=>{const {state}=await globalThis.__WARLIKE_IMPORT__('js/core/state.js');const o=state.entities.find(e=>e.id===id);return {stateId:o._animatorFrame.stateId,clip:o._animatorFrame.clip};},nativeFixture.id);
  assert.deepEqual(exportedNativeFrame,editorNativeFrame,'Native Animator transition must execute identically in Play and offline export');
  report.checks.push('MC.28 offline runtime executes the same native transition and clip as editor Play');

  assert.equal(first.clip,authored.clip);assert.equal(first.avatar,'warlike.avatar.v1');assert.deepEqual(first.clips,batchNames);
  assert.deepEqual(first.grip,{...authoredGrip,weight:.65,rotationWeight:.4});
  report.checks.push('AN.26 offline exported runtime executes grip weight actions and preserves wrist orientation');
  await player.locator('#canvas3d').waitFor({state:'visible'});
  const before=await player.locator('#canvas3d').screenshot();
  await player.waitForTimeout(1000);
  const after=await player.locator('#canvas3d').screenshot();
  assert.ok(!before.equals(after),'Retargeted GLB must visibly animate in the standalone player');
  await player.screenshot({path:path.join(out,'exported-real-glb.png')});
  report.checks.push('Actual standalone ZIP launched offline in fresh Chromium context; imported avatar/clip retained and rendered image changes');
 }finally{await exportedContext?.close();if(exportedServer){exportedServer.closeAllConnections();await new Promise(r=>exportedServer.close(r))}await rm(folder,{recursive:true,force:true})}

 assert.deepEqual(report.errors,[]);
 report.status='PASS';report.asset=authored;report.play=play;
 await ctx.close();
}catch(e){report.errors.push(e.message);throw e}
finally{
 await writeFile(path.join(out,'report.json'),JSON.stringify(report,null,2));
 await browser?.close();server.closeAllConnections();
 await new Promise(ok=>server.close(ok));
}
