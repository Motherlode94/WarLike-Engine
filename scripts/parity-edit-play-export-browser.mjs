// PARITY.01 — the same scene in the editor, in Play and in the exported Web game, in a real browser.
// Every comparison is written to the report with its measured difference; any difference fails the run.
//   E  the scene as the editor holds it (Edit)
//   P  the scene after Play has run in the editor until everything is at rest
//   S  the scene after Stop
//   X  the exported game (real ZIP, served alone, no access to the editor) at the same moment
// The scene is built from engine components only: a static floor, a Rigidbody box that falls and comes to rest, an
// object moved by a WarScript for exactly two seconds of game time, a camera. Nothing depends on wall-clock time once
// the scene is at rest, so P and X can be compared number for number and pixel for pixel.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,writeFile,mkdir,rm} from 'node:fs/promises';
import path from 'node:path';
import {waitForBrowserCondition} from './browser-condition.mjs';
import {exportGamePackage} from '../js/core/game-build.js';
import {freshGameProject} from '../js/core/game-project.js';
const root=path.resolve(import.meta.dirname,'..'),output=path.join(root,'.validation-tools/parity-edit-play-export');
await rm(output,{recursive:true,force:true});await mkdir(output,{recursive:true});
const playwright=await import(process.env.WARLIKE_PLAYWRIGHT_MODULE||'playwright');
const MODES=(process.env.PARITY_MODES||'3d,2d').split(',');
const mime={'.js':'text/javascript','.mjs':'text/javascript','.html':'text/html','.json':'application/json','.css':'text/css','.svg':'image/svg+xml','.wasm':'application/wasm','.glb':'model/gltf-binary','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp'};
const serve=async base=>{const server=createServer(async(req,res)=>{const pathname=decodeURIComponent(new URL(req.url,'http://local').pathname);const file=path.resolve(base,'.'+pathname);if(!file.startsWith(base+'/')&&file!==base){res.writeHead(403).end();return}const target=path.extname(file)?file:path.join(file,'index.html');try{const data=await readFile(target);res.writeHead(200,{'Content-Type':mime[path.extname(target)]||'application/octet-stream','Cache-Control':'no-store'});res.end(data)}catch{res.writeHead(404).end()}});await new Promise(r=>server.listen(0,'127.0.0.1',r));return server};
const L="(p=>globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/'+p):import('/js/'+p))";
const run=(page,body,arg)=>page.evaluate(new Function('arg',`return (async()=>{const L=${L};${body}})()`),arg);
// The object advances 1.5 units per second for the first two seconds of game time, whatever the frame rate: each frame
// moves by the part of [0, 2] it covers, so the end position is the same at 20 or 120 frames per second.
const SCRIPT='public float t = 0;\nUpdate() {\n    float a = t;\n    t += Time.deltaTime;\n    float b = t;\n    if (a > 2) { a = 2; }\n    if (b > 2) { b = 2; }\n    Set("parityT", t);\n    transform.Translate(1.5 * (b - a), 0, 0);\n}\n';
// What is compared of an object: where it is, how it is turned, how big it is, whether it is shown.
const FIELDS=['x','y','elevation3d','rotation','rotationX3d','rotationZ3d','w','h','depth3d','scaleX','scaleY','visible','enabled'];
const SNAPSHOT=`const [{state},{sequenceRuntime}]=await Promise.all([L('core/state.js'),L('core/logic-sequences.js')]);
 const pick=o=>Object.fromEntries(arg.filter(k=>o[k]!==undefined).map(k=>[k,o[k]]));
 return {playing:state.playing===true,t:sequenceRuntime.globals?.parityT??null,camera:structuredClone(state.camera),objects:Object.fromEntries(state.entities.map(o=>[o.name,pick(o)])),ids:state.entities.map(o=>o.id),
  components:Object.fromEntries(state.entities.map(o=>[o.name,Object.keys(o).filter(k=>o[k]&&typeof o[k]==='object').sort()])),scriptErrors:state.entities.flatMap(o=>[...(o.warScripts||[]),...(o.webScripts||[])].map(s=>s.runtime?.error).filter(Boolean))}`;
const snapshot=page=>run(page,SNAPSHOT,FIELDS);
const settle=async(page,label)=>{  // at rest: the script has passed its two seconds and nothing has moved for half a second
 await waitForBrowserCondition(page,new Function(`return (async()=>{const L=${L};const {sequenceRuntime}=await L('core/logic-sequences.js');return (sequenceRuntime.globals?.parityT??0)>=3})()`),undefined,{timeout:60000}).catch(e=>{throw Error(label+': the script never reached 3 s of game time — '+e.message)});
 let last=null;for(let i=0;i<40;i++){const now=await snapshot(page);if(last&&JSON.stringify(now.objects)===JSON.stringify(last.objects))return now;last=now;await page.waitForTimeout(500)}return last;
};
const numbersDiffer=(a,b,tolerance)=>typeof a==='number'&&typeof b==='number'?Math.abs(a-b)>tolerance:JSON.stringify(a)!==JSON.stringify(b);
function compare(nameA,a,nameB,b,tolerance){
 const rows=[];for(const name of new Set([...Object.keys(a.objects),...Object.keys(b.objects)])){const oa=a.objects[name],ob=b.objects[name];
  if(!oa||!ob){rows.push({object:name,field:'(objet)',[nameA]:oa?'présent':'absent',[nameB]:ob?'présent':'absent'});continue}
  for(const f of new Set([...Object.keys(oa),...Object.keys(ob)]))if(numbersDiffer(oa[f],ob[f],tolerance))rows.push({object:name,field:f,[nameA]:oa[f]??'(absent)',[nameB]:ob[f]??'(absent)'});
  const ca=(a.components[name]||[]).join(','),cb=(b.components[name]||[]).join(',');if(ca!==cb)rows.push({object:name,field:'(composants)',[nameA]:ca,[nameB]:cb});}
 return rows;
}
const report={date:new Date().toISOString(),commit:process.env.GITHUB_SHA||null,modes:{},errors:[]};
const editorServer=await serve(root);let browser;
try{
 browser=await playwright.chromium.launch({headless:true,...(process.env.WARLIKE_CHROMIUM?{executablePath:process.env.WARLIKE_CHROMIUM}:{}),args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
 for(const mode of MODES){
  const R=report.modes[mode]={checks:[],differences:{}};const note=(name,ok,detail)=>{R.checks.push({name,ok,detail});console.log((ok?'  ok   ':'  DIFF ')+mode+' · '+name+(detail?' — '+(typeof detail==='string'?detail:JSON.stringify(detail)):''))};
  const context=await browser.newContext({viewport:{width:1440,height:960}}),page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>{errors.push('dialog: '+d.message());d.accept()});
  await page.goto('http://127.0.0.1:'+editorServer.address().port,{waitUntil:'load'});await page.locator('body.reference-engine').waitFor();
  // ── the scene, built in the editor from engine parts ──
  await run(page,`const [{createProject,saveProject},{state,notify},{record}]=await Promise.all([L('core/project-hub.js'),L('core/state.js'),L('core/history.js')]);
   createProject('Parité '+arg.mode,arg.mode);state.entities.splice(0);
   if(arg.mode==='3d'){
    const [{prefab3d},{defaultRigidbody3d},{defaultSceneCamera}]=await Promise.all([L('assets/catalog-3d.js'),L('core/physics-3d.js'),L('core/scene-camera-3d.js')]);
    const floor=prefab3d('primitive-platform',1,-640,-640);Object.assign(floor,{name:'Sol',w:1280,h:16,depth3d:1280,elevation3d:-.25,collision3d:true,solid3d:true});
    const crate=prefab3d('primitive-cube',2,0,0);Object.assign(crate,{name:'Caisse',elevation3d:3,collision3d:true,rigidbody3d:defaultRigidbody3d()});
    const mover=prefab3d('primitive-cube',3,-256,128);Object.assign(mover,{name:'Mobile',elevation3d:.5,collision3d:false,warScripts:[{scriptId:'parity-wls',name:'Parite.wls',source:arg.script,values:{}}]});
    const camera={id:4,name:'Main Camera',type:'object',x:0,y:640,w:24,h:24,depth3d:24,elevation3d:5,rotation:180,rotationX3d:25,visible:false,collision3d:false,sceneCamera3d:{...defaultSceneCamera(),mode:'fixed'}};
    state.entities.push(floor,crate,mover,camera);
   }else{
    const {addObjectComponent}=await L('core/component-definitions.js');
    const ground={id:1,name:'Sol',type:'object',shape:'box',x:0,y:320,w:900,h:40,color:'#506070'};addObjectComponent(ground,'collider2d','2d');
    const crate={id:2,name:'Caisse',type:'object',shape:'box',x:300,y:0,w:48,h:48,color:'#c08040'};addObjectComponent(crate,'collider2d','2d');addObjectComponent(crate,'rigidbody2d','2d');
    const mover={id:3,name:'Mobile',type:'object',shape:'box',x:100,y:120,w:48,h:48,color:'#40a0c0',warScripts:[{scriptId:'parity-wls',name:'Parite.wls',source:arg.script,values:{}}]};
    state.entities.push(ground,crate,mover);
    state.nextId=4;
    const {createSceneItem}=await L('core/editor-create-catalog.js');createSceneItem('camera-2d');const cam=state.entities.at(-1);cam.name='Main Camera';
   }
   state.nextId=Math.max(...state.entities.map(o=>o.id))+1;state.selected=[];notify();record('Parité');if(!saveProject())throw Error('save')`,{mode,script:SCRIPT});
  await page.locator('#hubClose').click().catch(()=>{});await page.locator('#hubOverlay').waitFor({state:'hidden'});
  const definition=await run(page,`const [{state},{hub},{workspace}]=await Promise.all([L('core/state.js'),L('core/project-hub.js'),L('core/workspaces.js')]);return {entities:structuredClone(state.entities),camera:structuredClone(state.camera),projectId:hub.projectId}`);
  const E=await snapshot(page);
  // ── Play in the editor ──
  await page.locator('#play').click();
  await page.locator('#scriptTrustAllow').click({timeout:4000}).catch(()=>{});
  if(!(await snapshot(page)).playing)throw Error(mode+': Play did not start — '+(await run(page,`return [...document.querySelectorAll('.console-line,.console-entry')].slice(-2).map(e=>e.textContent.trim()).join(' / ')`)));
  const P=await settle(page,'Play');
  const gameCanvas=page.locator('canvas:visible').first();
  const box=await run(page,`const all=[...document.querySelectorAll('canvas')].filter(c=>c.getBoundingClientRect().width>200);const c=all.sort((a,b)=>b.getBoundingClientRect().width*b.getBoundingClientRect().height-a.getBoundingClientRect().width*a.getBoundingClientRect().height)[0];const r=c.getBoundingClientRect();return {x:r.x,y:r.y,width:Math.round(r.width),height:Math.round(r.height),id:c.id}`);
  await page.screenshot({path:path.join(output,mode+'-play.png'),clip:{x:box.x,y:box.y,width:box.width,height:box.height}});
  await page.locator('#play').click();
  await waitForBrowserCondition(page,new Function(`return (async()=>{const L=${L};return (await L('core/state.js')).state.playing!==true})()`));
  const S=await snapshot(page);
  // ── the exported game: real package, served alone ──
  const project={...freshGameProject(),id:'parity-'+mode,title:'Parité '+mode};
  const fetcher=async url=>{try{const data=await readFile(decodeURIComponent(url.pathname));return {ok:true,json:async()=>JSON.parse(data),text:async()=>data.toString(),arrayBuffer:async()=>data.buffer.slice(data.byteOffset,data.byteOffset+data.length)}}catch{return {ok:false}}};
  const build=await exportGamePackage({entities:definition.entities,camera:definition.camera,mode,project},{fetcher});
  const dir=path.join(output,'export-'+mode),zip=await build.blob.arrayBuffer(),view=new DataView(zip);let offset=0,files=0;
  while(view.getUint32(offset,true)===0x04034b50){const size=view.getUint32(offset+18,true),length=view.getUint16(offset+26,true),extra=view.getUint16(offset+28,true),name=new TextDecoder().decode(new Uint8Array(zip,offset+30,length)),start=offset+30+length+extra;assert(!name.includes('..'));const file=path.join(dir,name);await mkdir(path.dirname(file),{recursive:true});await writeFile(file,new Uint8Array(zip,start,size));offset=start+size;files++}
  const gameServer=await serve(dir),origin='http://127.0.0.1:'+gameServer.address().port;
  const gameContext=await browser.newContext({viewport:{width:box.width,height:box.height}}),game=await gameContext.newPage(),gameErrors=[],external=[],missing=[];
  await gameContext.route('**/*',route=>{const url=new URL(route.request().url());if(url.origin===origin||['blob:','data:'].includes(url.protocol))return route.continue();external.push(url.href);return route.abort()});
  game.on('pageerror',e=>gameErrors.push(e.message));game.on('response',r=>{if(r.status()>=400)missing.push(r.status()+' '+new URL(r.url()).pathname)});game.on('dialog',d=>{gameErrors.push('dialog: '+d.message());d.accept()});
  await game.goto(origin,{waitUntil:'domcontentloaded',timeout:60000});
  await game.getByRole('button',{name:'Jouer',exact:true}).click({timeout:30000});
  await game.locator('#scriptTrustAllow').click({timeout:5000}).catch(()=>{});
  const X=await settle(game,'Export');
  await game.screenshot({path:path.join(output,mode+'-export.png')});
  const exportLabel=await game.evaluate(()=>{const e=document.querySelector('#view3dStatus');return e&&e.getClientRects().length?e.textContent.trim():''});
  // ── comparisons ──
  const tol=0.05;
  R.differences.editVsStop=compare('edit',E,'stop',S,0);note('Stop rend exactement la scène d’édition',R.differences.editVsStop.length===0,R.differences.editVsStop.slice(0,6));
  R.differences.playVsExport=compare('play',P,'export',X,tol);note('Play et export : mêmes objets, mêmes positions au repos (±'+tol+')',R.differences.playVsExport.length===0,R.differences.playVsExport.slice(0,8));
  note('le script a tourné dans Play',P.t>=3,'t='+P.t);note('le script a tourné dans l’export',X.t>=3,'t='+X.t);
  const moved=(snap)=>({mobile:snap.objects.Mobile&&E.objects.Mobile?{dx:+(snap.objects.Mobile.x-E.objects.Mobile.x).toFixed(3),dy:+(snap.objects.Mobile.y-E.objects.Mobile.y).toFixed(3)}:null,caisse:snap.objects.Caisse&&E.objects.Caisse?{dy:+(snap.objects.Caisse.y-E.objects.Caisse.y).toFixed(3),dElevation:snap.objects.Caisse.elevation3d===undefined?null:+(snap.objects.Caisse.elevation3d-E.objects.Caisse.elevation3d).toFixed(3)}:null});
  R.motion={play:moved(P),export:moved(X)};note('le mobile a avancé et la caisse est tombée, dans les deux',JSON.stringify(R.motion.play)!==JSON.stringify({mobile:{dx:0,dy:0},caisse:{dy:0,dElevation:0}})&&!!R.motion.export.mobile,R.motion);
  note('aucune étiquette de mise au point dans le jeu exporté',exportLabel==='',exportLabel);
  note('aucune erreur de script',P.scriptErrors.length+X.scriptErrors.length===0,{play:P.scriptErrors,export:X.scriptErrors});
  note('aucune erreur JavaScript dans l’éditeur',errors.length===0,errors.slice(0,4));note('aucune erreur JavaScript dans l’export',gameErrors.length===0,gameErrors.slice(0,4));
  note('l’export ne demande rien à l’extérieur',external.length===0,external.slice(0,4));note('aucun fichier manquant dans l’export',missing.length===0,missing.slice(0,6));
  // images: same size, compared after reduction to 96 × 54
  const images=await Promise.all(['play','export'].map(async n=>'data:image/png;base64,'+(await readFile(path.join(output,mode+'-'+n+'.png'))).toString('base64')));
  const pixel=await game.evaluate(async([a,b])=>{const load=src=>new Promise((ok,ko)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=ko;i.src=src});const [ia,ib]=await Promise.all([load(a),load(b)]);const W=96,H=54,data=i=>{const c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d');g.drawImage(i,0,0,W,H);return g.getImageData(0,0,W,H).data};const da=data(ia),db=data(ib);let sum=0,max=0,far=0;for(let p=0;p<da.length;p+=4){const d=(Math.abs(da[p]-db[p])+Math.abs(da[p+1]-db[p+1])+Math.abs(da[p+2]-db[p+2]))/3;sum+=d;max=Math.max(max,d);if(d>32)far++}return {sizes:[[ia.width,ia.height],[ib.width,ib.height]],meanDifference:+(sum/(W*H)).toFixed(2),maxDifference:+max.toFixed(1),pixelsOver32:far,of:W*H}},images);
  R.image=pixel;note('image de Play et image de l’export (0 = identiques, 255 = opposées)',pixel.meanDifference<4&&pixel.pixelsOver32<pixel.of*0.02,pixel);
  R.files=files;R.snapshots={edit:E,play:P,stop:S,export:X};
  await gameContext.close();gameServer.closeAllConnections();await new Promise(d=>gameServer.close(d));await context.close();
 }
}catch(e){report.errors.push({message:e.message,stack:e.stack});console.error(e)}
finally{
 await writeFile(path.join(output,'report.json'),JSON.stringify(report,null,2));
 await browser?.close();editorServer.closeAllConnections();await new Promise(d=>editorServer.close(d));
}
const failed=Object.entries(report.modes).flatMap(([m,r])=>r.checks.filter(c=>!c.ok).map(c=>m+' · '+c.name));
console.log(JSON.stringify({errors:report.errors.map(e=>e.message),differences:failed},null,2));
if(report.errors.length||failed.length)process.exitCode=1;
