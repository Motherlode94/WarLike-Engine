// SCENE.ADD.06 P1 (real Chromium, editor Play, 2D): audio tables and particles across unloads, JS heap after 100 load/unload
// cycles, and frame cost with several scenes loaded at once. Numbers are printed; thresholds are deliberately generous
// (a software-rendered headless browser), they catch growth and super-linear cost, not small variations.
import {waitForBrowserCondition} from './browser-condition.mjs';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {launch} from './ws-export-browser.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.wasm':'application/wasm','.svg':'image/svg+xml','.glb':'model/gltf-binary','.webp':'image/webp'};
const server=createServer(async(req,res)=>{const p=decodeURIComponent(new URL(req.url,'http://l').pathname),f=path.resolve(root,'.'+p);try{const t=path.extname(f)?f:path.join(f,'index.html');const b=await readFile(t);res.writeHead(200,{'Content-Type':mime[path.extname(t)]||'application/octet-stream'});res.end(b)}catch{res.writeHead(404);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const CYCLES=Number(process.env.SCENE_CYCLES||100);
const browser=await launch(),context=await browser.newContext({viewport:{width:900,height:600}}),page=await context.newPage();const errors=[];
page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error'&&!/404|Failed to load resource/.test(m.text()))errors.push(m.text().slice(0,200))});
await page.goto('http://127.0.0.1:'+server.address().port,{waitUntil:'load'});await page.locator('body.reference-engine').waitFor();
if(await page.locator('#hubOverlay').isVisible())await page.locator('#hubClose').click().catch(()=>{});
const checks=[],notes=[];const ok=(c,m)=>{checks.push((c?'OK   ':'FAIL ')+m);if(!c)process.exitCode=1};
const SRC='using UnityEngine;\npublic class Tick : MonoBehaviour { public int frames; void Update(){ frames++; } }';
await page.evaluate(async src=>{const imp=p=>import(p);const [{createProject},{state,notify},{gameProject,captureGameScene},{replaceEntities},{defaultParticleSystem}]=await Promise.all([imp('/js/core/project-hub.js'),imp('/js/core/state.js'),imp('/js/core/game-project.js'),imp('/js/core/scene-commands.js'),imp('/js/core/particle-system.js')]);
 createProject('Perf','2d');replaceEntities([],'test');state.nextId=1;state.selected=[];gameProject.scripts=[{id:'tick',name:'Tick.wls',language:'warscript',source:src}];
 const o=(id,i,extra={})=>({id,name:'O'+id,type:'object',x:(i%20)*40,y:Math.floor(i/20)*40,w:32,h:32,color:'#6f9eaf',...extra});
 const script=()=>({warScripts:[{scriptId:'tick',name:'Tick.wls',enabled:true,values:{},unityAxes:true}]});
 const seq=()=>({sequence:{enabled:true,event:'update',interval:.5,signal:'',once:false,conditions:[],instructions:[{type:'setVariable',key:'pulse',value:'1'}]}});
 const level=(n,audio,fx)=>Array.from({length:n},(_,k)=>{const id=k+1;return o(id,k,{...(k<audio?{audioEnabled:true,audioClip:'loop-wind',audioLoop:true,audioGain:.05,audioSpatial:false}:{}),...(k>=audio&&k<audio+fx?{particleSystem:{...defaultParticleSystem(),looping:true,rateOverTime:30}}:{}),...(k%4===0?script():{}),...(k%5===0?seq():{})})});
 const main=level(40,0,0),extra=level(80,5,3);
 state.entities.splice(0,state.entities.length,...main);state.nextId=41;captureGameScene(main,state.camera,{id:'main',name:'Main'});captureGameScene(extra,state.camera,{id:'extra',name:'Extra'});
 gameProject.activeSceneId='main';gameProject.startupSceneId='main';notify()},SRC);
if(await page.locator('#hubOverlay').isVisible())await page.locator('#hubClose').click().catch(()=>{});
await page.locator('#play').click();const allow=page.locator('#scriptTrustAllow');if(await allow.isVisible({timeout:1500}).catch(()=>false))await allow.click();
await waitForBrowserCondition(page,async()=>(await import('/js/core/state.js')).state.playing===true,null,{timeout:120000});
await page.mouse.click(450,300);await page.waitForTimeout(1500);
const frames=n=>page.evaluate(n=>new Promise(r=>{let i=0;const t=()=>{if(++i>=n)r();else requestAnimationFrame(t)};requestAnimationFrame(t)}),n);
const cmd=(kind,arg)=>page.evaluate(async({kind,arg})=>{const {queueScene,queueUnloadScene,loadedScenes}=await import('/js/core/game-session.js'),{state}=await import('/js/core/state.js');
 if(kind==='load')queueScene(arg,{mode:'additive'});else queueUnloadScene(loadedScenes().filter(i=>i.sceneId===arg).at(-1).key,state.entities)},{kind,arg});
const stats=()=>page.evaluate(async()=>{const imp=p=>import(p),{state}=await imp('/js/core/state.js'),{loadedScenes,gameSession}=await imp('/js/core/game-session.js'),{sequenceRuntime:rt}=await imp('/js/core/logic-sequences.js'),{fxRuntime}=await imp('/js/core/fx-runtime.js'),{audioSourceStats,audioClips}=await imp('/js/core/audio-sources.js'),{audio}=await imp('/js/core/audio.js');
 const live=state.entities.filter(o=>!o._sequenceDestroyed),ids=new Set(live.map(o=>o.id));
 return {scenes:loadedScenes().length,objects:live.length,total:state.entities.length,queue:gameSession.unloads.length,audio:{state:audio.context?.state||'none',...audioSourceStats(),clips:audioClips.size},
  particles:fxRuntime.particles.length,orphanParticles:fxRuntime.particles.filter(p=>p.ownerId!=null&&!ids.has(p.ownerId)).length,
  seq:[rt.jobs.length,rt.inside.size,rt.fired.size,rt.cooldowns.size,rt.observed.size,rt.signalActors.size,rt.interactions.length]}});
// ---- Audio and particles across an unload.
await page.evaluate(async()=>{const {unlockAudio}=await import('/js/core/audio.js');unlockAudio()});await page.waitForTimeout(500);
const s0=await stats();
await cmd('load','extra');await frames(12);await page.waitForTimeout(1500);const s1=await stats();
const audioRuns=s1.audio.state==='running';
ok(s1.objects===120&&s1.scenes===2,'additive load of 80 objects with 5 audio sources and 3 particle systems: 120 objects, 2 scenes');
notes.push('particles emitted by Play for particleSystem components: '+s0.particles+' before, '+s1.particles+' after the additive load (emission itself belongs to the Particle System and is not asserted here)');
const tagged=await page.evaluate(async()=>{const {emitFx,fxRuntime}=await import('/js/core/fx-runtime.js'),{state}=await import('/js/core/state.js');const o=state.entities.find(e=>e._sceneKey&&e._sceneKey!=='main#1');for(let i=0;i<5;i++)emitFx('spark',{x:o.x,y:o.y,z:0},{count:6,lifetime:.8,ownerId:o.id});return fxRuntime.particles.filter(p=>p.ownerId===o.id).length});
ok(tagged>0,'particles owned by an object of the added scene exist before the unload ('+tagged+')');
if(audioRuns)ok(s1.audio.active>=1&&s1.audio.active<=5,'audio sources of the added scene play ('+s1.audio.active+' active, context running)');else notes.push('audio context state "'+s1.audio.state+'" in this browser: playback itself is not certified here; the tables below are still checked');
await cmd('unload','extra');await frames(12);await page.waitForTimeout(2500);const s2=await stats();
ok(s2.objects===40&&s2.scenes===1&&s2.total===40,'unload: 40 objects, nothing left in the entity list');
ok(s2.audio.active===0&&s2.audio.last<=s0.audio.last&&s2.audio.doppler===s0.audio.doppler&&s2.audio.chains===s0.audio.chains,'audio tables are back to the baseline after the unload ('+JSON.stringify(s2.audio)+')');
ok(s2.orphanParticles===0,'no particle is left owned by an unloaded object after its lifetime ('+s2.orphanParticles+' orphans, '+s2.particles+' live)');
ok(s2.particles<=s0.particles+2,'particle count is back to the baseline ('+s2.particles+' vs '+s0.particles+')');
// ---- Memory: heap after CYCLES load/unload cycles.
const cdp=await context.newCDPSession(page);
const heap=async()=>{await cdp.send('HeapProfiler.collectGarbage');await cdp.send('HeapProfiler.collectGarbage');const {usedSize}=await cdp.send('Runtime.getHeapUsage');return usedSize};
for(let i=0;i<8;i++){await cmd('load','extra');await frames(4);await cmd('unload','extra');await frames(4)}await page.waitForTimeout(1500);
const h0=await heap(),q0=await stats();const t0=Date.now();
for(let i=0;i<CYCLES;i++){await cmd('load','extra');await frames(3);await cmd('unload','extra');await frames(3)}
await page.waitForTimeout(3000);const h1=await heap(),q1=await stats();
const growth=(h1-h0)/1048576;notes.push(CYCLES+' cycles in '+((Date.now()-t0)/1000).toFixed(1)+' s; JS heap '+(h0/1048576).toFixed(2)+' MB -> '+(h1/1048576).toFixed(2)+' MB ('+(growth>=0?'+':'')+growth.toFixed(2)+' MB); runtime tables '+q0.seq+' -> '+q1.seq+'; entities '+q0.total+' -> '+q1.total);
ok(q1.total===q0.total&&q1.scenes===1&&q1.queue===0,CYCLES+' cycles: same entity list, one scene, empty queue');
ok(q1.seq.every((n,k)=>n<=q0.seq[k]+3),'sequence runtime tables do not grow with the cycles ('+q0.seq+' -> '+q1.seq+')');
ok(q1.audio.last<=q0.audio.last&&q1.audio.chains===q0.audio.chains&&q1.orphanParticles===0,'audio tables and particle owners stay clean after the cycles');
ok(growth<6,'JS heap growth after '+CYCLES+' cycles stays under 6 MB ('+growth.toFixed(2)+' MB)');
// ---- Performance with several scenes loaded at once.
const frameCost=async()=>{const runs=[];for(let k=0;k<3;k++){runs.push(await page.evaluate(()=>new Promise(r=>{const d=[];let last=performance.now(),n=0;const t=now=>{d.push(now-last);last=now;if(++n>=45)r(d.slice(5).sort((a,b)=>a-b)[Math.floor(d.length/2)]);else requestAnimationFrame(t)};requestAnimationFrame(t)})))}return runs.sort((a,b)=>a-b)[1]};
const c1=await frameCost();
await cmd('load','extra');await frames(6);await cmd('load','extra');await frames(6);await cmd('load','extra');await frames(6);await page.waitForTimeout(800);
const sN=await stats(),c4=await frameCost();
const perObject1=c1/40,perObject4=c4/sN.objects;
notes.push('frame time (median): '+c1.toFixed(1)+' ms with 1 scene / 40 objects; '+c4.toFixed(1)+' ms with '+sN.scenes+' scenes / '+sN.objects+' objects ('+perObject1.toFixed(3)+' vs '+perObject4.toFixed(3)+' ms per object)');
ok(sN.scenes===4&&sN.objects===280,'4 scenes loaded at once (the same scene three times): 280 objects');
ok(perObject4<=perObject1*2.5+0.5,'frame cost per object with 4 scenes is not worse than 2.5x the cost with 1 scene (no super-linear cost)');
const t=Date.now();await cmd('unload','extra');await frames(2);const tU=Date.now()-t;
notes.push('unload of one 80-object scene applied within '+tU+' ms (2 frames)');
ok(errors.length===0,'no page error'+(errors.length?': '+errors.join(' | '):''));
console.log(checks.join('\n'));console.log('NOTES\n - '+notes.join('\n - '));await browser.close();server.close();
