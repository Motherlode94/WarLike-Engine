// Gaia plants at scale (GAIA.BIOME.10): 1 000 to 1 000 000 generated plants, in the Scene view and in Play. For each size:
// how many plants the rules generate, how many are loaded around the camera, how many are really drawn; draws, triangles,
// and milliseconds of CPU per image — camera still, then moving. The time of the graphics card is not measured (a CI
// machine draws in software), so no frame rate is claimed.
// WARLIKE_PLANTS=1000,100000 limits the sizes; WARLIKE_THROTTLE=4 slows the processor down. Report: .validation-tools/benchmark-gaia/report.json
import {mkdir,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {serve,launch,until} from './ws-export-browser.mjs';

const root=path.resolve(import.meta.dirname,'..'),out=path.join(root,'.validation-tools/benchmark-gaia');await mkdir(out,{recursive:true});
const sizes=(process.env.WARLIKE_PLANTS||'1000,5000,10000,50000,100000,500000,1000000').split(',').map(Number),throttle=Number(process.env.WARLIKE_THROTTLE)||1;
const L=m=>`(globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/${m}'):import('/js/${m}'))`;
const run=(page,body,arg=null)=>page.evaluate(new Function('arg',`return (async()=>{${body}})()`),arg);
const server=await serve(root),browser=await launch(),report={test:'benchmark-gaia',throttle,note:'CPU only: software drawing, no graphics card',sizes:{}};
try{
 for(const target of sizes){
  const size=target<=1000?120:target<=10000?240:target<=50000?500:1000,context=await browser.newContext({viewport:{width:1280,height:800}}),page=await context.newPage(),errors=[];page.setDefaultTimeout(90000);page.on('dialog',d=>d.accept());page.on('pageerror',e=>errors.push(e.message));
  await page.goto(server.origin,{waitUntil:'load'});await page.locator('body.reference-engine').waitFor();await run(page,`return (await ${L('core/project-hub.js')}).createProject('Benchmark','3d')`);await page.locator('#hubClose').click().catch(()=>{});await page.locator('#hubOverlay').waitFor({state:'hidden'});
  // A meadow with its relief, one spawner of trees (a tenth of the plants) and one of bushes, grass and flowers.
  const made=await run(page,`const [{state,notify},{createGaiaWorld},s,{get3dAsset},{createGaiaPlanting},{view3d},h,{heightfieldAt3d}]=await Promise.all([${L('core/state.js')},${L('core/gaia-world-presets.js')},${L('core/gaia-spawner.js')},${L('assets/catalog-3d.js')},${L('core/gaia-planting.js')},${L('core/viewport-3d-shared.js')},${L('core/history.js')},${L('core/gaia-terrain-physics.js')}]);
   const w=createGaiaWorld('meadow',{size:arg.size,seed:11,firstId:1,assetFor:get3dAsset}),area=arg.size*arg.size/100,items=ids=>ids.map(id=>s.spawnerItemFor(get3dAsset(id)));
   const spawner=(id,name,share,ids)=>{const d=s.defaultGaiaSpawner(id);return s.spawnerEntity(id,name,{...d,rules:{...d.rules,density:Math.min(200,arg.target*share/area),spacing:0,slopeMax:90,layers:s.SPAWNER_LAYERS,edge:0},items:items(ids)})};
   const small=['free-nature-kit-grass','free-nature-kit-grass-large','free-nature-kit-flower-purplea','free-nature-kit-plant-bush'],list=[...w.entities.filter(o=>!o.gaiaSpawner3d&&!/^Biome/.test(o.name)),spawner(900,'Trees',.1,['free-nature-kit-tree-oak','free-nature-kit-tree-default','free-nature-kit-tree-pinetalla'])];
   for(let left=arg.target*.9,k=0;left>1;k++){const n=Math.min(left,area*200);list.push(spawner(901+k,'Meadow '+k,n/arg.target,small));left-=n}
   state.entities=list;state.nextId=950;state.selected=[];h.resetHistory();h.record('Base');
   const y=(heightfieldAt3d(w.terrain.terrainHeightfield,0,0)||0);Object.assign(view3d,{target:[0,y+2,0],yaw:.6,pitch:.22,radius:22});
   // Everything the rules generate, counted apart: the editor never needs it.
   const p=createGaiaPlanting(),t=performance.now();p.sync(list);let total=0,chunks=0;for(const plan of p.plans())for(const k of plan.chunkKeys()){total+=p.chunk(plan,...k).count;chunks++}
   const all=performance.now()-t;w.terrain.terrainHeightfield.heights[Math.floor(w.terrain.terrainHeightfield.heights.length/2)]+=.0005;w.terrain.terrainRevision3d=(w.terrain.terrainRevision3d||0)+1;const n=p.stats.computed,u=performance.now();p.sync(list);for(const plan of p.plans())for(const k of plan.chunkKeys())p.chunk(plan,...k);
   const local=performance.now()-u,again=p.stats.computed-n;notify();return {generated:total,chunks,plantAllMs:+all.toFixed(0),localEditMs:+local.toFixed(1),localEditChunks:again}`,{target,size});
  const cdp=await context.newCDPSession(page);await cdp.send('Profiler.enable');await cdp.send('Profiler.setSamplingInterval',{interval:400});
  const q=(a,v)=>+([...a].sort((x,y)=>x-y)[Math.min(a.length-1,Math.floor(a.length*v))]||0).toFixed(1);
  const settled=()=>until(page,new Function(`return ${L('core/viewport-3d-shared.js')}.then(m=>{const p=m.view3d.lastPlanting;return p&&p.pending===0&&p.drawn>0&&m.view3d.modelDiagnostics().every(d=>d.status!=='loading')})`),null,{timeout:120000});
  await page.evaluate(()=>{setInterval(()=>window.dispatchEvent(new PointerEvent('pointermove')),150)});// the Scene view at full rate
  const measure=async moving=>{
   if(throttle>1)await cdp.send('Emulation.setCPUThrottlingRate',{rate:throttle});await cdp.send('Profiler.start');
   const seen=await page.evaluate(new Function('moving',`return ${L('core/viewport-3d-shared.js')}.then(({view3d})=>new Promise(done=>{const rows=[],start=performance.now(),from=[...view3d.target];let last=null;const f=()=>{const p=view3d.lastPlanting;if(p&&p!==last){last=p;rows.push([p.ms,p.drawn,p.shadowOnly,p.loaded,p.draws,p.triangles,p.pending,p.gpuBytes])}const t=(performance.now()-start)/1000;if(moving)view3d.target=[from[0]+t*15,from[1],from[2]];if(t<(moving?6:3))requestAnimationFrame(f);else{view3d.target=from;done(rows)}};requestAnimationFrame(f)}))`),moving);
   const {profile:p}=await cdp.send('Profiler.stop');if(throttle>1)await cdp.send('Emulation.setCPUThrottlingRate',{rate:1});
   const node=new Map(p.nodes.map(n=>[n.id,n])),parent=new Map();for(const n of p.nodes)for(const c of n.children||[])parent.set(c,n.id);let ms=0;p.samples.forEach((id,k)=>{for(let x=id;x!==undefined;x=parent.get(x))if(node.get(x).callFrame.functionName==='renderFrame3d'){ms+=p.timeDeltas[k]/1000;break}});
   const col=i=>seen.map(r=>r[i]);return {images:seen.length,renderCpuMs:+(ms/Math.max(1,seen.length)).toFixed(1),plantsCpuMs:[q(col(0),.5),q(col(0),.95),q(col(0),1)],loaded:q(col(3),.5),rendered:q(col(1),.5),shadowOnly:q(col(2),.5),draws:q(col(4),.5),triangles:q(col(5),.5),gpuMb:+(q(col(7),1)/1048576).toFixed(1),mostPending:q(col(6),1)};
  };
  await settled();await page.waitForTimeout(1500);await page.locator('#canvas3d').screenshot({path:path.join(out,target+'-scene.png')});
  const row=report.sizes[target]={terrain:size+' m',...made,scene:{still:await measure(false),moving:await measure(true)}};
  await page.locator('#play').click();await until(page,new Function(`return ${L('core/game-session.js')}.then(m=>m.gameSession.elapsed>.5)`),null,{timeout:120000});await settled();await page.waitForTimeout(1500);await page.locator('#canvas3d').screenshot({path:path.join(out,target+'-play.png')});
  row.play={still:await measure(false),moving:await measure(true)};await page.locator('#play').click();await page.waitForTimeout(800);
  await cdp.send('HeapProfiler.collectGarbage');row.heapMb=+((await cdp.send('Runtime.getHeapUsage')).usedSize/1048576).toFixed(0);row.errors=errors;
  console.log(target,JSON.stringify(row));await writeFile(path.join(out,'report.json'),JSON.stringify(report,null,1));await context.close();
 }
}finally{await browser.close();server.server.closeAllConnections();server.server.close()}
