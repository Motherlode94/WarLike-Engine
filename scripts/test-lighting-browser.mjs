// Lighting in a real browser, 2D and 3D.
//  2D: two white sprites. Window › Rendering › Lighting adds a Global Light 2D, its intensity is lowered in the
//      Inspector (Light 2D), then a Spot Light 2D is added and placed on the left sprite: in the Scene view and
//      in Play the left sprite stays bright while the right one is dimmed; the gizmo of the selected light is
//      drawn unlit. Stop restores the scene. The exported game shows the same light.
//  3D: a point light over a cube. Shadow Type Hard (Inspector field of Light) darkens the ground around the
//      cube compared with No Shadows; the Lighting window's Ambient « Color » (red) tints the image; « Rétablir
//      le rendu historique » brings the project back to no settings.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import {exportScene,serve,launch,play,until} from './ws-export-browser.mjs';

const root=path.resolve(import.meta.dirname,'..');
const output=path.join(root,'.validation-tools/lighting');
await mkdir(output,{recursive:true});
const checks=[],errors=[];const report={test:'lighting-browser',result:'FAIL',checks,errors};
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.wasm':'application/wasm','.svg':'image/svg+xml','.glb':'model/gltf-binary','.jpg':'image/jpeg'};
const editorServer=createServer(async(req,res)=>{
 const pathname=decodeURIComponent(new URL(req.url,'http://local').pathname),file=path.resolve(root,'.'+pathname);
 if(file!==root&&!file.startsWith(root+path.sep)){res.writeHead(403).end();return}
 const target=path.extname(file)?file:path.join(file,'index.html');
 let fileBody;try{fileBody=await readFile(target)}catch{res.writeHead(404).end();return}res.writeHead(200,{'Content-Type':mime[path.extname(target)]||'application/octet-stream'});res.end(fileBody)
});
await new Promise(done=>editorServer.listen(0,'127.0.0.1',done));
const load=module=>`(globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/${module}'):import('/js/${module}'))`;
const sprite=(id,name,x,y)=>({id,name,type:'object',x,y,w:128,h:128,color:'#ffffff',visible:true,solid2d:false,collision3d:false,spriteRenderer2d:{enabled:true,sortingOrder:0,opacity:1}});
const scene2d=()=>[sprite(1,'Gauche',0,0),sprite(2,'Droite',600,0)];
// Brightness of the 2D canvas at a scene point (average of r, g, b).
const brightness=`async(points)=>{const {state}=await ${load('core/state.js')};const canvas=document.getElementById('canvas'),c=state.camera,dpr=canvas.width/canvas.clientWidth,g=canvas.getContext('2d');
 return points.map(([x,y])=>{const d=g.getImageData(Math.round((x*c.zoom+c.x)*dpr),Math.round((y*c.zoom+c.y)*dpr),1,1).data;return Math.round((d[0]+d[1]+d[2])/3)})}`;

let browser;
try{
 browser=await launch();
 const context=await browser.newContext({viewport:{width:1440,height:960}}),page=await context.newPage();
 page.on('pageerror',e=>errors.push('editor: '+e.message));page.on('dialog',d=>d.accept());
 page.on('console',m=>{if(m.type()==='error'&&!/404|Failed to load resource/.test(m.text()))errors.push('console: '+m.text().slice(0,200))});
 await page.goto('http://127.0.0.1:'+editorServer.address().port,{waitUntil:'load'});
 await page.locator('body.reference-engine').waitFor();
 // ---- 2D ----------------------------------------------------------------------------------------------
 await page.evaluate(new Function('entities',`return (async()=>{
  const [{createProject,saveProject},{state,notify}]=await Promise.all([${load('core/project-hub.js')},${load('core/state.js')}]);
  createProject('Lumière 2D','2d');state.entities.splice(0,state.entities.length,...entities);state.nextId=20;state.selected=[];
  state.camera.x=200;state.camera.y=200;state.camera.zoom=1;notify();saveProject();return true})()`),scene2d());
 await page.locator('#hubClose').click().catch(()=>{});
 await page.waitForTimeout(500);
 const light=new Function('points',`return (${brightness})(points)`);
 const unlit=await page.evaluate(light,[[64,64],[664,64]]);
 // The editor's historical 2D daylight may already dim the white a little: everything below is relative to it.
 assert.ok(unlit.every(v=>v>150)&&Math.abs(unlit[0]-unlit[1])<4,'no Light 2D: both sprites look the same '+unlit);const base=unlit[0];
 checks.push('2D without Light 2D: the white sprites look as before ('+unlit+')');
 // Window › Rendering › Lighting, then « Ajouter une Global Light 2D ».
 await page.evaluate(new Function(`return (async()=>{(await ${load('ui/lighting-window.js')}).openLightingWindow()})()`));
 const windowBox=page.locator('#lightingWindow');await windowBox.waitFor();
 await windowBox.locator('[data-lighting-create="global-light-2d"]').click();
 const globalId=await page.evaluate(new Function(`return (async()=>{const {state,notify}=await ${load('core/state.js')};const g=state.entities.find(o=>o.light2d?.lightType==='global');state.selected=[g.id];notify();return g.id})()`));
 assert.ok(globalId);
 // Inspector › Light 2D › Intensity 0.2
 const intensity=page.locator('input[data-light2d-field="intensity"]');await intensity.waitFor({state:'attached'});
 await page.evaluate(()=>{const el=document.querySelector('input[data-light2d-field="intensity"]');for(let d=el.closest('details:not([open])');d;d=el.closest('details:not([open])'))d.open=true});
 await intensity.fill('0.2');await intensity.press('Enter');await intensity.dispatchEvent('change');
 await page.waitForTimeout(400);
 const dim=await page.evaluate(light,[[64,64],[664,64]]);
 assert.ok(dim.every(v=>Math.abs(v-base*.2)<12),'Global Light 2D 0.2 dims everything to a fifth: '+dim+' / '+base);
 checks.push('Lighting window › Ajouter une Global Light 2D; Inspector Light 2D › Intensity 0.2 → both sprites dimmed to '+dim);
 await windowBox.locator('[data-lighting-create="spot-light-2d"]').click();
 await page.evaluate(new Function(`return (async()=>{const {state,notify}=await ${load('core/state.js')};const s=state.entities.find(o=>o.light2d?.lightType==='spot');Object.assign(s,{x:48,y:48,w:32,h:32});s.light2d.outerRadius=256;state.selected=[s.id];notify();return s.id})()`));
 await page.waitForTimeout(500);
 // Near the spot's centre (32 px), then further out (51 px, where its falloff has taken ~40 %), then the right
 // sprite: bright, less bright, dimmed. (A single point at 51 px sat exactly on an 80 % threshold: the global 20 %
 // plus the spot's ~60 % there, so the check failed or passed on rounding.)
 const [near,mid,far]=await page.evaluate(light,[[64,96],[100,100],[664,64]]);const spot=[near,far];
 assert.ok(near>base*.85&&mid<=near&&mid>far*3&&Math.abs(far-base*.2)<12,'the spot lights the left sprite only, fading out: '+[near,mid,far]+' / '+base);
 const globals=await page.evaluate(new Function(`return (async()=>(await ${load('core/state.js')}).state.entities.filter(o=>o.light2d?.lightType==='global').length)()`));
 assert.equal(globals,1,'adding a spot does not add a second Global Light 2D');
 checks.push('Ajouter une Spot Light 2D, placed on the left sprite: left '+near+' near its centre, '+mid+' further out, right '+far+' (Scene view)');
 await page.screenshot({path:path.join(output,'editor-2d.png')});
 // The gizmo of the selected spot (#f4dc72) is drawn after the light, on the dark right side of its circle.
 const gizmo=await page.evaluate(new Function(`return (async()=>{const {state}=await ${load('core/state.js')};const canvas=document.getElementById('canvas'),c=state.camera,dpr=canvas.width/canvas.clientWidth,g=canvas.getContext('2d');let best=0;for(let a=0;a<64;a++){const t=a/64*Math.PI*2,x=64+256*Math.cos(t),y=64+256*Math.sin(t),d=g.getImageData(Math.round((x*c.zoom+c.x)*dpr)-2,Math.round((y*c.zoom+c.y)*dpr)-2,5,5).data;for(let i=0;i<d.length;i+=4)if(d[i]>120&&d[i+1]>100&&d[i]-d[i+2]>50)best++}return best})()`));
 assert.ok(gizmo>5,'gizmo pixels found: '+gizmo);checks.push('selected Spot Light 2D: its outer radius gizmo is drawn unlit over the scene');
 const authored=await page.evaluate(new Function(`return (async()=>structuredClone((await ${load('core/state.js')}).state.entities))()`));
 await page.locator('#play').click();
 await until(page,new Function(`return (async()=>(await ${load('core/state.js')}).state.playing)()`));
 await page.waitForTimeout(700);
 const played=await page.evaluate(light,[[100,100],[664,64]]);
 assert.ok(played[0]>played[1]*3,'Play shows the same light: '+played);
 checks.push('Play: the same light (left '+played[0]+', right '+played[1]+')');
 await page.screenshot({path:path.join(output,'play-2d.png')});
 await page.locator('#play').click();
 await until(page,new Function(`return (async()=>!(await ${load('core/state.js')}).state.playing)()`));
 const stopped=await page.evaluate(new Function(`return (async()=>structuredClone((await ${load('core/state.js')}).state.entities))()`));
 assert.deepEqual(stopped,authored,'Stop restores the scene');checks.push('Stop restores the scene (lights included)');
 // ---- 3D ----------------------------------------------------------------------------------------------
 const scene3d=[
  {id:1,name:'Sol',type:'mesh3d',assetId:'primitive-platform',meshShape:'slab',x:-640,y:-640,w:1280,h:16,depth3d:1280,elevation3d:-.25,color:'#c8c8c8',rotation:0,collision3d:true,solid3d:true},
  {id:2,name:'Cube',type:'mesh3d',assetId:'primitive-cube',meshShape:'cube',x:-32,y:-32,w:64,h:64,depth3d:64,elevation3d:0,color:'#c8c8c8',rotation:0,collision3d:true,solid3d:true},
  {id:3,name:'Point Light',type:'object',x:-16,y:-16,w:32,h:32,elevation3d:1.6,color:'#ffe5a3',lightType:'point',lightEnabled:true,lightColor:'#ffffff',lightIntensity:6,lightRange:9,lightShadows:'none'}];
 await page.evaluate(new Function('arg',`const {entities}=arg;return (async()=>{
  const [{createProject,saveProject},{state,notify},{replaceEntities},{view3d},{setRenderQuality}]=await Promise.all([${load('core/project-hub.js')},${load('core/state.js')},${load('core/scene-commands.js')},${load('core/viewport-3d-shared.js')},${load('core/render-quality.js')}]);
  createProject('Lumière 3D','3d');setRenderQuality({shadows3d:true});replaceEntities(entities,'test');state.nextId=20;state.selected=[3];
  Object.assign(view3d,{target:[0,.3,0],yaw:.3,pitch:.75,radius:6});notify();saveProject();return true})()`),{entities:scene3d});
 await page.locator('#hubClose').click().catch(()=>{});
 await page.waitForTimeout(1500);
 // The Lighting window is closed for every measure, so it never covers the 3D view.
 const shoot=async name=>{await page.evaluate(()=>document.getElementById('lightingWindow')?.close());await page.waitForTimeout(700);const box=await page.locator('#canvas3d').boundingBox(),clip={x:Math.round(box.x)+8,y:Math.round(box.y)+8,width:Math.round(box.width)-16,height:Math.round(box.height)-16};const png=await page.screenshot({clip});await writeFile(path.join(output,name+'.png'),png);return png.toString('base64')};
 const measure=(a,b)=>page.evaluate(async({a,b})=>{const load=async data=>{const image=new Image();image.src='data:image/png;base64,'+data;await image.decode();const canvas=document.createElement('canvas');canvas.width=image.width;canvas.height=image.height;const ctx=canvas.getContext('2d');ctx.drawImage(image,0,0);return ctx.getImageData(0,0,canvas.width,canvas.height)};
  const A=await load(a),d=A.data;let r=0,g=0,bl=0,darker=0;const n=d.length/4;const B=b?await load(b):null;
  for(let i=0;i<d.length;i+=4){r+=d[i];g+=d[i+1];bl+=d[i+2];if(B){const la=d[i]+d[i+1]+d[i+2],lb=B.data[i]+B.data[i+1]+B.data[i+2];if(lb-la>45)darker++}}
  return {r:r/n,g:g/n,b:bl/n,darker}},{a,b});
 const none=await shoot('3d-no-shadows');
 // Inspector › Light › Shadow Type › Hard Shadows
 const shadowSelect=page.locator('.inspector-component[data-component-title="Light"] select').nth(1);
 await page.evaluate(()=>{const d=document.querySelector('.inspector-component[data-component-title="Light"]');if(d)d.open=true});
 await shadowSelect.selectOption('hard');
 const kind=await page.evaluate(new Function(`return (async()=>(await ${load('core/state.js')}).state.entities.find(o=>o.id===3).lightShadows)()`));
 assert.equal(kind,'hard');
 const hard=await shoot('3d-hard-shadows');
 const shadowed=await measure(hard,none);
 assert.ok(shadowed.darker>800,'Hard Shadows darken pixels around the cube: '+shadowed.darker);
 checks.push('3D: Inspector Light › Shadow Type « Hard Shadows » on a Point Light darkens '+shadowed.darker+' pixels around the cube (cube-map shadow)');
 // Lighting window › Ambient Source Color, red.
 await page.evaluate(new Function(`return (async()=>{(await ${load('ui/lighting-window.js')}).openLightingWindow()})()`));
 await windowBox.locator('select[data-lighting-field="ambientSource"]').selectOption('color');
 await windowBox.locator('input[data-lighting-field="ambientColor"]').evaluate(el=>{el.value='#ff0000';el.dispatchEvent(new Event('change'))});
 await windowBox.locator('input[data-lighting-field="ambientIntensity"]').fill('3');await windowBox.locator('input[data-lighting-field="ambientIntensity"]').dispatchEvent('change');
 const saved=await page.evaluate(new Function(`return (async()=>(await ${load('core/game-project.js')}).gameProject.lighting)()`));
 assert.equal(saved?.ambientSource,'color',JSON.stringify(saved));assert.equal(saved.ambientColor,'#ff0000');assert.equal(saved.ambientIntensity,3);
 const red=await shoot('3d-ambient-red'),before=await measure(hard),after=await measure(red);
 assert.ok(after.r-after.g>before.r-before.g+15,'red ambient tints the image: '+JSON.stringify({before,after}));
 checks.push('Lighting window › Ambient Source Color #ff0000 × 3: red rises from '+Math.round(before.r-before.g)+' to '+Math.round(after.r-after.g)+' over green; saved in gameProject.lighting');
 await page.evaluate(new Function(`return (async()=>{(await ${load('ui/lighting-window.js')}).openLightingWindow()})()`));
 await page.screenshot({path:path.join(output,'editor-3d-lighting-window.png')});
 await windowBox.locator('[data-lighting-reset]').click();
 const reset=await page.evaluate(new Function(`return (async()=>(await ${load('core/game-project.js')}).gameProject.lighting)()`));
 assert.equal(reset,null);const back=await measure(await shoot('3d-reset'),hard);
 assert.ok(back.darker<200,'back to the same image as before the window: '+back.darker);
 checks.push('« Rétablir le rendu historique »: no settings in the project, the image is back ('+back.darker+' pixels differ)');
 await context.close();
 // ---- Exported 2D game ----------------------------------------------------------------------------------
 const exported=[...scene2d(),{id:3,name:'Global Light 2D',type:'object',x:0,y:-80,w:32,h:32,visible:false,light2d:{enabled:true,lightType:'global',color:'#ffffff',intensity:.2,innerRadius:0,outerRadius:192,innerAngle:360,outerAngle:360,falloffIntensity:.5}},
  {id:4,name:'Spot Light 2D',type:'object',x:48,y:48,w:32,h:32,visible:false,light2d:{enabled:true,lightType:'spot',color:'#ffffff',intensity:1,innerRadius:0,outerRadius:256,innerAngle:360,outerAngle:360,falloffIntensity:.5}}];
 const folder=await exportScene({entities:exported,mode:'2d',id:'lighting-2d',title:'Lumière 2D',camera:{x:200,y:200,zoom:1},project:{}});
 const {server,origin}=await serve(folder);
 try{
  const gameContext=await browser.newContext({viewport:{width:1280,height:800}});
  const game=await play(gameContext,origin,{errors});
  await game.waitForTimeout(1200);
  const seen=await game.evaluate(async()=>{const {state}=await globalThis.__WARLIKE_IMPORT__('js/core/state.js');const canvas=document.getElementById('canvas'),c=state.camera,dpr=canvas.width/canvas.clientWidth,g=canvas.getContext('2d');
   const at=o=>{const x=(o.x+o.w/2)*c.zoom+c.x,y=(o.y+o.h/2)*c.zoom+c.y,d=g.getImageData(Math.round(x*dpr),Math.round(y*dpr),1,1).data;return Math.round((d[0]+d[1]+d[2])/3)};
   return {left:at(state.entities.find(o=>o.id===1)),right:at(state.entities.find(o=>o.id===2))}});
  assert.ok(seen.left>seen.right*3&&seen.right>0,'exported game is lit the same way: '+JSON.stringify(seen));
  checks.push('exported 2D game: left sprite '+seen.left+', right '+seen.right);
  await game.screenshot({path:path.join(output,'game-2d.png')});
  await gameContext.close();
 }finally{server.close()}
 assert.deepEqual(errors,[],'no browser JavaScript errors');
 report.result='PASS';console.log(JSON.stringify(report,null,1));
}catch(error){report.error=String(error?.stack||error);console.log(JSON.stringify(report,null,1));process.exitCode=1}
finally{
 await writeFile(path.join(output,'report.json'),JSON.stringify(report,null,2));
 await browser?.close();editorServer.closeAllConnections();await new Promise(done=>editorServer.close(done));
}
