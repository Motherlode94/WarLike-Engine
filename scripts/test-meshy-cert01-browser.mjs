// MESHY.CERT.01: bounded real-browser checks, one converted model per isolated project.
import assert from 'node:assert/strict';
import path from 'node:path';
import {mkdir,readFile,writeFile,readdir,rm} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {warlikeRealisticModels3d as models} from '../js/assets/warlike-realistic-assets.js';
import {serve,launch,until,exportScene,play} from './ws-export-browser.mjs';

const root=path.resolve(import.meta.dirname,'..');
const list=models.filter(a=>a.sourceFormat==='fbx');
assert.equal(list.length,75);
const start=Number(process.argv[2]??0),count=Number(process.argv[3]??5);
assert.ok(Number.isInteger(start)&&start>=0&&start<list.length);
assert.ok(Number.isInteger(count)&&count>=1&&count<=5&&start+count<=list.length);
const out=path.join(root,'.validation-tools/meshy-cert01',String(start)+'-'+String(count));
await mkdir(out,{recursive:true});
const report={result:'FAIL',scope:{start,count,total:list.length},models:[]};
const L=m=>`(globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/${m}'):import('/js/${m}'))`;
const run=(page,code,arg=null)=>page.evaluate(new Function('arg',`return (async()=>{${code}})()`),arg);
const hash=b=>createHash('sha256').update(b).digest('hex');
const snapshot=page=>run(page,`return JSON.parse(JSON.stringify((await ${L('core/state.js')}).state.entities));`);
async function ready(page,id){
 const d=await until(page,new Function('id',`return ${L('core/viewport-3d-shared.js')}.then(({view3d})=>view3d.modelDiagnostics?.().find(r=>r.id===id&&r.status==='ready'))`),id,{timeout:90000});
 assert.ok(d.triangles>0,id+' missing triangles');assert.deepEqual(d.warnings,[],id+' renderer warnings');
 return d;
}
async function materials(page,id){
 return run(page,`const {getModelGeometry}=await ${L('assets/real-models-3d.js')};
  const g=await getModelGeometry(arg);
  const digest=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),v=>v.toString(16).padStart(2,'0')).join('');
  const map=async m=>m?{image:await digest(m.texture.bytes),mime:m.texture.mimeType,wrap:[m.texture.wrapS,m.texture.wrapT],uv:await digest(m.texcoords)}:null;
  return {triangles:g.triangleCount,warnings:g.materialWarnings,parts:await Promise.all(g.parts.map(async p=>({
   name:p.materialName,color:p.color,metallic:p.metallic,roughness:p.roughness,emissive:p.emissive,unlit:p.unlit,
   normalScale:p.normalScale,occlusionStrength:p.occlusionStrength,alphaMode:p.alphaMode,alphaCutoff:p.alphaCutoff,
   base:await map(p.texture?{texture:p.texture,texcoords:p.texcoords}:null),maps:Object.fromEntries(await Promise.all(Object.entries(p.materialMaps).map(async([k,v])=>[k,await map(v)])))
  })))};`,id);
}
async function closeServer(s){if(s){s.server.closeAllConnections();await new Promise(r=>s.server.close(r));}}
let editor;
try{
 editor=await serve(root);
 for(const a of list.slice(start,start+count)){
  const row={id:a.id,url:a.url,result:'FAIL',errors:[],stages:{}};report.models.push(row);
  let browser,game,folder;
  try{
   const source=await readFile(path.resolve(root,a.url));row.sourceBytes=source.length;row.sourceSha256=hash(source);
   browser=await launch();
   const context=await browser.newContext({viewport:{width:1440,height:960},deviceScaleFactor:1});
   const page=await context.newPage();page.setDefaultTimeout(90000);
   page.on('pageerror',e=>row.errors.push('Editor: '+e.message));
   page.on('response',r=>{if(r.url().endsWith('.glb')&&r.status()>=400)row.errors.push('HTTP '+r.status()+' '+r.url())});
   await page.route('**/*',route=>{const u=new URL(route.request().url());return u.origin===editor.origin||['data:','blob:'].includes(u.protocol)?route.continue():route.abort()});
   await page.goto(editor.origin,{waitUntil:'load'});await page.locator('body.reference-engine').waitFor();
   await run(page,`const [{createProject,saveProject},{state,notify},{prefab3d},{defaultSceneCamera},{view3d}]=await Promise.all([
    ${L('core/project-hub.js')},${L('core/state.js')},${L('assets/catalog-3d.js')},${L('core/scene-camera-3d.js')},${L('core/viewport-3d-shared.js')}]);
    createProject('Meshy certificate '+arg,'3d');
    const o=prefab3d(arg,10,0,0);if(!o||o.model3dId!==arg)throw Error('Missing native prefab '+arg);
    o.x=-o.w/2;o.y=-o.depth3d/2;o.elevation3d=0;o.visible=true;o.collision3d=false;
    const extent=Math.max(o.w,o.h,o.depth3d)/64,center=o.h/128;
    state.entities=[{id:1,name:'Certificate Camera',type:'object',x:0,y:Math.max(4,extent*2)*64,w:32,h:32,depth3d:32,elevation3d:center,rotation:180,visible:false,sceneCamera3d:{...defaultSceneCamera(),mode:'free',projection:'orthographic',orthographicSize:Math.max(1,extent*1.5),clearFlags:'solidColor',backgroundColor:'#303040'}},o];
    state.nextId=11;state.selected=[];notify();
    Object.assign(view3d,{target:[0,center,0],yaw:.55,pitch:.35,radius:Math.max(2,extent*2.5)});
    if(!saveProject())throw Error('Save failed');`,a.id);
   await page.locator('#hubClose').click();await page.locator('#hubOverlay').waitFor({state:'hidden'});
   const authored=await snapshot(page);
   row.stages.editor=await ready(page,a.id);
   const baseline=await materials(page,a.id);assert.deepEqual(baseline.warnings,[]);assert.ok(baseline.parts.some(p=>p.base),a.id+' missing base map');
   await page.locator('#canvas3d').screenshot({path:path.join(out,a.id+'-editor.png')});
   await page.locator('#play').click();
   await until(page,new Function(`return ${L('core/runtime-session.js')}.then(m=>m.runtimeSession.phase==='ready')`),null,{timeout:90000});
   row.stages.play=await ready(page,a.id);assert.deepEqual(await materials(page,a.id),baseline);
   await page.locator('#canvas3d').screenshot({path:path.join(out,a.id+'-play.png')});
   await page.locator('#play').click();
   await until(page,new Function(`return ${L('core/state.js')}.then(m=>!m.state.playing)`));
   assert.deepEqual(await snapshot(page),authored,'Play/Stop changed authored scene');
   await context.close();
   folder=await exportScene({entities:authored,mode:'3d',id:'meshy-cert01',title:'Meshy certificate'});
   const files=await readdir(folder,{recursive:true});
   assert.ok(!files.some(f=>/\\.fbx$/i.test(f)),'FBX included in Web export');
   const relative=a.url.replace(/^\\.\\//,'');
   const exportedBytes=await readFile(path.join(folder,relative));
   assert.equal(hash(exportedBytes),row.sourceSha256,'Export changed the GLB');
   game=await serve(folder);const playerContext=await browser.newContext({viewport:{width:1440,height:960},deviceScaleFactor:1});
   const player=await play(playerContext,game.origin,{errors:row.errors});
   row.stages.export=await ready(player,a.id);assert.deepEqual(await materials(player,a.id),baseline,'Export changed parsed materials/UVs');
   await player.locator('#canvas3d').screenshot({path:path.join(out,a.id+'-export.png')});
   assert.deepEqual(row.errors,[]);row.result='PASS_AUTOMATED';row.visualReview='PENDING';
  }catch(error){row.failure=String(error.stack||error);}
  finally{await browser?.close();await closeServer(game);if(folder)await rm(folder,{recursive:true,force:true});}
  await writeFile(path.join(out,'report.json'),JSON.stringify(report,null,2));
 }
 report.result=report.models.every(r=>r.result==='PASS_AUTOMATED')?'PASS_AUTOMATED':'FAIL';
 if(report.result==='FAIL')process.exitCode=1;
}finally{await closeServer(editor);await writeFile(path.join(out,'report.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));}
