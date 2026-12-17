// MESHY.AN.01 — real-browser check of the animated Meshy soldier: import the test scene, Play, Stop, Web export.
//   npm run build:runtime && node scripts/test-meshy-an01-browser.mjs
// Writes screenshots and report.json under .validation-tools/meshy-an01/. Software WebGL by default (see ws-export-browser.mjs).
import assert from 'node:assert/strict';
import path from 'node:path';
import {mkdir,readFile,writeFile,rm} from 'node:fs/promises';
import {serve,launch,until,exportScene,play} from './ws-export-browser.mjs';
const root=path.resolve(import.meta.dirname,'..'),out=path.join(root,'.validation-tools/meshy-an01');
await mkdir(out,{recursive:true});
const ID='warlike-meshy-characters-generic-soldier-light-uniform-soldier-light-uniform-animated';
const sceneText=await readFile(path.join(root,'docs/validation/meshy-an01/meshy-an01-test-scene.json'),'utf8'),scene=JSON.parse(sceneText);
const report={result:'FAIL',checks:[],errors:[]};
const check=message=>{report.checks.push(message);console.log(message)};
const L=m=>`(globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/${m}'):import('/js/${m}'))`;
const run=(page,code,arg=null)=>page.evaluate(new Function('arg',`return (async()=>{${code}})()`),arg);
const ready=page=>until(page,new Function('id',`return ${L('core/viewport-3d-shared.js')}.then(({view3d})=>view3d.modelDiagnostics?.().find(r=>r.id===id&&r.status==='ready'&&r.textureStatus==='complete'))`),ID,{timeout:90000});
// Share of pixels that differ between two screenshots taken a moment apart: the characters must be moving.
const moved=(page,a,b)=>page.evaluate(async([a,b])=>{const load=async s=>{const i=new Image();i.src='data:image/png;base64,'+s;await i.decode();const c=document.createElement('canvas');c.width=i.width;c.height=i.height;const x=c.getContext('2d');x.drawImage(i,0,0);return x.getImageData(0,0,c.width,c.height).data};
 const p=await load(a),q=await load(b);let n=0;for(let i=0;i<p.length;i+=4)if(Math.abs(p[i]-q[i])+Math.abs(p[i+1]-q[i+1])+Math.abs(p[i+2]-q[i+2])>40)n++;return n/(p.length/4)},[a.toString('base64'),b.toString('base64')]);
let editor,game,browser,folder;
try{
 editor=await serve(root);browser=await launch();
 const context=await browser.newContext({viewport:{width:1440,height:960},deviceScaleFactor:1}),page=await context.newPage();page.setDefaultTimeout(90000);
 page.on('pageerror',e=>report.errors.push('Editor: '+e.message));
 page.on('response',r=>{if(r.status()>=400)report.errors.push('HTTP '+r.status()+' '+r.url())});
 await page.route('**/*',route=>{const u=new URL(route.request().url());return u.origin===editor.origin||['data:','blob:'].includes(u.protocol)?route.continue():route.abort()});
 await page.goto(editor.origin,{waitUntil:'load'});await page.locator('body.reference-engine').waitFor();
 const imported=await run(page,`const [{createProject,saveProject},{state},{importScene}]=await Promise.all([${L('core/project-hub.js')},${L('core/state.js')},${L('core/scene.js')}]);
  createProject('MESHY.AN.01 scène de test','3d');await importScene(new File([arg],'meshy-an01-test-scene.json',{type:'application/json'}));if(!saveProject())throw Error('Save failed');
  return JSON.parse(JSON.stringify(state.entities));`,sceneText);
 await page.locator('#hubClose').click();await page.locator('#hubOverlay').waitFor({state:'hidden'});
 const soldiers=imported.filter(o=>o.model3dId===ID);
 assert.equal(soldiers.length,7);assert.deepEqual(soldiers.map(o=>o.animation3dClip),scene.entities.filter(o=>o.model3dId===ID).map(o=>o.animation3dClip));
 check('Scene file imported through the editor import: 7 animated soldiers, clips preserved');
 const diag=await ready(page);assert.ok(diag.triangles===15998,'triangles '+diag.triangles);assert.deepEqual(diag.warnings,[]);
 check('Editor: model ready, '+diag.triangles+' triangles, textures complete, no renderer warning');
 await page.locator('#canvas3d').screenshot({path:path.join(out,'editor.png')});
 await page.locator('#play').click();
 await until(page,new Function(`return ${L('core/runtime-session.js')}.then(m=>m.runtimeSession.phase==='ready')`),null,{timeout:90000});await ready(page);
 await page.waitForTimeout(600);const a=await page.locator('#canvas3d').screenshot({path:path.join(out,'play-1.png')});
 await page.waitForTimeout(350);const b=await page.locator('#canvas3d').screenshot({path:path.join(out,'play-2.png')});
 const playMotion=await moved(page,a,b);assert.ok(playMotion>.001,'no motion in Play: '+playMotion);
 check('Play: animation moving between two captures ('+(playMotion*100).toFixed(2)+' % of pixels changed)');
 await page.locator('#play').click();await until(page,new Function(`return ${L('core/state.js')}.then(m=>!m.state.playing)`));
 const after=await run(page,`return JSON.parse(JSON.stringify((await ${L('core/state.js')}).state.entities));`);assert.deepEqual(after,imported,'Play/Stop changed the authored scene');
 check('Play then Stop restores the authored scene');
 await context.close();
 folder=await exportScene({entities:imported,mode:'3d',id:'meshy-an01',title:'MESHY.AN.01'});
 const exported=await readFile(path.join(folder,'assets/free/warlike/realistic-assets/characters/generic/soldier-light-uniform/soldier-light-uniform_animated.glb')),source=await readFile(path.join(root,'assets/free/warlike/realistic-assets/characters/generic/soldier-light-uniform/soldier-light-uniform_animated.glb'));
 assert.ok(exported.equals(source),'export changed the GLB');
 game=await serve(folder);const playerContext=await browser.newContext({viewport:{width:1440,height:960},deviceScaleFactor:1}),player=await play(playerContext,game.origin,{errors:report.errors});
 await ready(player);await player.waitForTimeout(600);const c=await player.locator('#canvas3d').screenshot({path:path.join(out,'export-1.png')});
 await player.waitForTimeout(350);const d=await player.locator('#canvas3d').screenshot({path:path.join(out,'export-2.png')});
 const exportMotion=await moved(player,c,d);assert.ok(exportMotion>.001,'no motion in the exported game: '+exportMotion);
 check('Web export: GLB byte-identical, animation moving in the exported game ('+(exportMotion*100).toFixed(2)+' % of pixels changed)');
 assert.deepEqual(report.errors,[]);report.result='PASS';
}catch(error){report.failure=String(error.stack||error);process.exitCode=1}
finally{await browser?.close();for(const s of [game,editor])if(s){s.server.closeAllConnections();await new Promise(r=>s.server.close(r))}if(folder)await rm(folder,{recursive:true,force:true});
 await writeFile(path.join(out,'report.json'),JSON.stringify(report,null,2));console.log(report.result,report.failure||'')}
