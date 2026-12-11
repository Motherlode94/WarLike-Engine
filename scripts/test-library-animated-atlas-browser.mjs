// Browser acceptance for the Library v1 animated atlas package (manual package ingress, no live Store dependency).
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createServer} from 'node:http';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import {exportScene,serve,launch,play,until} from './ws-export-browser.mjs';

const root=path.resolve(import.meta.dirname,'..'),output=path.join(root,'.validation-tools/library-animated-atlas');
await mkdir(output,{recursive:true});
const checks=[],errors=[],report={test:'library-animated-atlas-browser',result:'FAIL',checks,errors};
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.wasm':'application/wasm','.svg':'image/svg+xml','.glb':'model/gltf-binary','.jpg':'image/jpeg','.webp':'image/webp'};
const editorServer=createServer(async(req,res)=>{
 const pathname=decodeURIComponent(new URL(req.url,'http://local').pathname),file=path.resolve(root,'.'+pathname);
 if(file!==root&&!file.startsWith(root+path.sep)){res.writeHead(403).end();return}
 const target=path.extname(file)?file:path.join(file,'index.html');
 let fileBody;try{fileBody=await readFile(target)}catch{res.writeHead(404).end();return}res.writeHead(200,{'Content-Type':mime[path.extname(target)]||'application/octet-stream'});res.end(fileBody)
});
await new Promise(done=>editorServer.listen(0,'127.0.0.1',done));
const load=module=>`(globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/${module}'):import('/js/${module}'))`;
const sprite=new Function(`return (async()=>{const {state}=await ${load('core/state.js')};const o=state.entities.find(e=>e.spriteAnimation2d?.clips);if(!o)return null;
 return {id:o.id,name:o.name,x:o.x,y:o.y,w:o.w,h:o.h,clips:o.spriteAnimation2d.clips.map(c=>c.name+':'+c.grid.sequence.join('/')+':'+(c.grid.durations||[]).join('/')),png:o.spriteDataUrl.length,pivot:[o.spriteRenderer2d?.pivotX,o.spriteRenderer2d?.pivotY],playing:state.playing}})()`);
// The colour drawn at the sprite's centre on the editor canvas.
const centre=new Function(`return (async()=>{const {state}=await ${load('core/state.js')};const o=state.entities.find(e=>e.spriteAnimation2d?.clips),canvas=document.getElementById('canvas'),c=state.camera,dpr=canvas.width/canvas.clientWidth;
 return [...canvas.getContext('2d').getImageData(Math.round(((o.x+o.w/2)*c.zoom+c.x)*dpr),Math.round(((o.y+o.h/2)*c.zoom+c.y)*dpr),1,1).data].slice(0,3)})()`);
const colour=([r,g,b])=>r>180&&g<90&&b<90?'red':g>180&&r<90&&b<90?'green':b>180&&r<90&&g<90?'blue':r>200&&g>200&&b>200?'white':'other:'+[r,g,b];
let browser,game;
try{
 browser=await launch();
 const context=await browser.newContext({viewport:{width:1440,height:960}}),page=await context.newPage();page.setDefaultTimeout(60000);
 page.on('pageerror',e=>errors.push('editor: '+e.message));page.on('dialog',d=>d.accept());
 page.on('console',m=>{if(m.type()==='error'&&!/404|Failed to load resource/.test(m.text()))errors.push('console: '+m.text().slice(0,200))});
 const origin='http://127.0.0.1:'+editorServer.address().port;
 await page.goto(origin+'/library-import.html',{waitUntil:'load'});
 const data=await page.evaluate(()=>{const canvas=document.createElement('canvas');canvas.width=32;canvas.height=32;const ctx=canvas.getContext('2d');for(const [i,color] of ['#ff0000','#00ff00','#0000ff','#ffffff'].entries()){ctx.fillStyle=color;ctx.fillRect(i%2*16,Math.floor(i/2)*16,16,16)}return canvas.toDataURL('image/png').split(',')[1]});
 const png=Buffer.from(data,'base64');
 const pack={schema:'warlike.library.transfer.v1',version:1,asset:{id:'atlas-acceptance',name:'Atlas Acceptance',kind:'image',filename:'atlas.png'},prefab:{schema:'warlike.prefab.v1',id:'atlas-acceptance',assetId:'atlas-acceptance',name:'Atlas Acceptance',mode:'2d',components:{}},binary:{encoding:'base64',data,byteLength:png.length,sha256:createHash('sha256').update(png).digest('hex')},spriteAtlas:{version:1,columns:2,rows:2,activeClip:'idle',pivot:{x:.5,y:1},pixelsPerMeter:32,clips:[{name:'idle',fps:8,sequence:[0,0,1]},{name:'walk',fps:8,sequence:[2,3],loop:true}]}};
 await page.locator('#file').setInputFiles({name:'atlas.wlpkg.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(pack))});
 await page.locator('#install').click();
 await page.locator('#result').getByText(/prefab installé/).waitFor();
 const installed=await page.evaluate(()=>JSON.parse(localStorage.getItem('warlike.prefabs.library.v1')||'[]').find(p=>p.origin?.sourcePrefabId==='atlas-acceptance'));
 assert.ok(installed,'actual import page installs the prefab');
 assert.deepEqual(installed.components.librarySpriteMetadata,{pivot:{x:.5,y:1},pixelsPerMeter:32});
 assert.deepEqual(installed.components.spriteAnimation2d.clips.map(c=>c.grid.sequence),[[0,0,1],[2,3]]);
 assert.equal(installed.components.spriteDataUrl,'data:image/png;base64,'+data);
 checks.push('Library package: verified SHA-256, native clips and local PNG, metadata preserved');
 // Reinstalling the same package must not add another version.
 await page.locator('#install').click();
 await page.locator('#result').getByText(/version identique/).waitFor();
 assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('warlike.prefabs.library.v1')||'[]').filter(p=>p.origin?.sourcePrefabId==='atlas-acceptance').length),1);
 checks.push('identical package reinstall is idempotent');

 await page.goto('http://127.0.0.1:'+editorServer.address().port,{waitUntil:'load'});
 await page.locator('body.reference-engine').waitFor();
 await page.evaluate(new Function(`return (async()=>{(await ${load('core/project-hub.js')}).createProject('Library Atlas Acceptance','2d')})()`));
 if(await page.locator('#hubOverlay').isVisible())await page.locator('#hubClose').click();
 await page.evaluate(new Function(`return (async()=>{const {state,notify}=await ${load('core/state.js')};state.entities.splice(0);state.selected=[];state.nextId=1;const c=state.camera;c.zoom=1;c.x=0;c.y=0;notify()})()`));
 // ---- 1. Instantiate the installed prefab using the editor's native prefab library.
 await page.evaluate(new Function('prefabId',`return (async()=>{const {state,notify}=await ${load('core/state.js')};const {readPrefabs,instantiatePrefab}=await ${load('core/prefab-library.js')};const p=readPrefabs().find(p=>p.id===prefabId);if(!p)throw Error('Installed Library prefab not found');const o=instantiatePrefab(p,state.nextId++,300,200);state.entities.push(o);state.selected=[o.id];notify()})()`),installed.id);
 const imported=await until(page,sprite);
 assert.deepEqual(imported.clips,['idle:0/0/1:','walk:2/3:']);assert.match(imported.name,/^Atlas Acceptance/);
 assert.equal(imported.w,32);assert.equal(imported.h,32);
 assert.deepEqual(imported.pivot,[.5,1],'instantiated sprite preserves the imported pivot');
 assert.deepEqual([installed.components.spriteRenderer2d.pivotX,installed.components.spriteRenderer2d.pivotY],[.5,1]);
 checks.push('native prefab: instantiated with two clips and cell dimensions');
 // ---- 2. Inspector and SpriteFrames ----------------------------------------------------------------------------
 await page.evaluate(new Function('id',`return (async()=>{const {state,notify}=await ${load('core/state.js')};const o=state.entities.find(e=>e.id===id);o.w=96;o.h=96;o.x=300;o.y=200;state.selected=[id];notify()})()`),imported.id);
 await page.waitForTimeout(300);
 assert.match(await page.locator('#inspectorPanel').textContent(),/Sprite Animation 2D/,'the Inspector shows the component');
 await page.locator('#spriteFramesTab').click();
 const frames=await page.locator('#spriteFramesContent, .sf-current').allTextContents();
 assert.ok(frames.join(' ').includes('idle')&&frames.join(' ').includes('walk'),'SpriteFrames lists the animations: '+frames.join(' | '));
 checks.push('Inspector: Sprite Animation 2D; SpriteFrames: idle, walk');
 // ---- 3. Moved with the mouse --------------------------------------------------------------------------------
 // A bottom pivot moves the gizmo away from the rectangle centre. The old
 // centre click hits its vertical axis, correctly constraining the movement.
 // Drag the actual free handle, retaining the two-axis movement assertion.
 const handle=await page.evaluate(new Function('id',`return (async()=>{const {state,notify}=await ${load('core/state.js')};const {toolsState,setToolHandlePosition}=await ${load('core/view-options.js')};const {gizmoCenter,hitGizmo2d}=await ${load('core/gizmos-2d.js')};const o=state.entities.find(e=>e.id===id);toolsState.tool='move';toolsState.snap=false;setToolHandlePosition('pivot');state.selected=[id];notify();const p=gizmoCenter([o]),c=state.camera,canvas=document.getElementById('canvas'),r=canvas.getBoundingClientRect();return {x:r.left+(p.x*c.zoom+c.x)*r.width/canvas.clientWidth,y:r.top+(p.y*c.zoom+c.y)*r.height/canvas.clientHeight,dx:60*c.zoom*r.width/canvas.clientWidth,dy:20*c.zoom*r.height/canvas.clientHeight,hit:hitGizmo2d(p,[o],toolsState.tool,c.zoom),pivot:p}})()`),imported.id);
 assert.deepEqual(handle.pivot,{x:348,y:296},'move handle follows the bottom pivot');
 assert.equal(handle.hit,'free');
 await page.mouse.move(handle.x,handle.y);await page.mouse.down();await page.mouse.move(handle.x+handle.dx,handle.y+handle.dy,{steps:8});await page.mouse.up();
 const moved=await page.evaluate(sprite);assert.ok(Math.abs(moved.x-360)<3&&Math.abs(moved.y-220)<3,'moved with the mouse: '+moved.x+','+moved.y);
 checks.push('scene: dragged to '+moved.x+', '+moved.y);
 // ---- 4. Play / Stop -------------------------------------------------------------------------------------------
 await page.locator('#play').click();await until(page,new Function(`return (async()=>(await ${load('core/state.js')}).state.playing)()`));
 const seen=[];for(let n=0;n<24;n++){seen.push(colour(await page.evaluate(centre)));await page.waitForTimeout(45)}
 await page.locator('#play').click();await until(page,new Function(`return (async()=>!(await ${load('core/state.js')}).state.playing)()`));
 const reds=seen.filter(c=>c==='red').length,greens=seen.filter(c=>c==='green').length;
 assert.ok(reds>0&&greens>0&&!seen.some(c=>c==='blue'||c==='white'),'idle plays red (held 2) and green (held 1) only: '+seen.join(','));
 const back=await page.evaluate(sprite);assert.deepEqual([back.x,back.y],[moved.x,moved.y],'Stop gives the scene back');
 checks.push('Play: idle shows '+reds+' red / '+greens+' green samples (sequence repeats red twice)');
 await page.screenshot({path:path.join(output,'editor.png')});
 // ---- 5. Save, reload, reopen --------------------------------------------------------------------------------
 await page.evaluate(new Function(`return (async()=>{(await ${load('core/project-hub.js')}).saveProject()})()`));
 await page.reload({waitUntil:'load'});await page.locator('body.reference-engine').waitFor();
 await page.evaluate(new Function(`return (async()=>{const {listProjects,openProject}=await ${load('core/project-hub.js')};openProject(listProjects().find(p=>p.name==='Library Atlas Acceptance').id)})()`));
 await page.locator('#hubClose').click().catch(()=>{});
 const reopened=await until(page,sprite);assert.deepEqual({...reopened,playing:false},{...back,playing:false});
 checks.push('save, reload, reopen: the sheet and its 2 animations are back');
 // ---- 6. Export ------------------------------------------------------------------------------------------------
 const entities=await page.evaluate(new Function(`return (async()=>{const {state}=await ${load('core/state.js')};return JSON.parse(JSON.stringify(state.entities))})()`));
 const folder=await exportScene({entities,mode:'2d',id:'library-animated-atlas',title:'Library Atlas Acceptance',camera:{x:0,y:0,zoom:1}});
 game=await serve(folder);
 const gameErrors=[],gamePage=await play(context,game.origin,{errors:gameErrors});
 const inGame=await until(gamePage,async()=>{const {state}=await globalThis.__WARLIKE_IMPORT__('js/core/state.js');const o=state.entities.find(e=>e.spriteAnimation2d?.clips);return o?o.spriteAnimation2d.clips.map(c=>c.name).join(','):null});
 assert.equal(inGame,'idle,walk');
 const exportedPivot=await gamePage.evaluate(async()=>{const {state}=await globalThis.__WARLIKE_IMPORT__('js/core/state.js');const o=state.entities.find(e=>e.spriteAnimation2d?.clips);return [o.spriteRenderer2d?.pivotX,o.spriteRenderer2d?.pivotY]});
 assert.deepEqual(exportedPivot,[.5,1],'exported player preserves the Library pivot');
 const gameSeen=new Set();for(let n=0;n<24;n++){gameSeen.add(colour(await gamePage.evaluate(async()=>{const {state}=await globalThis.__WARLIKE_IMPORT__('js/core/state.js');const o=state.entities.find(e=>e.spriteAnimation2d?.clips),canvas=document.getElementById('canvas'),c=state.camera,dpr=canvas.width/canvas.clientWidth;
  return [...canvas.getContext('2d').getImageData(Math.round(((o.x+o.w/2)*c.zoom+c.x)*dpr),Math.round(((o.y+o.h/2)*c.zoom+c.y)*dpr),1,1).data].slice(0,3)})));await gamePage.waitForTimeout(45)}
 await gamePage.screenshot({path:path.join(output,'exported-game.png')});
 assert.ok(gameSeen.has('red')&&gameSeen.has('green')&&!gameSeen.has('blue')&&!gameSeen.has('white'),'the exported game plays idle: '+[...gameSeen]);assert.deepEqual(gameErrors,[]);
 checks.push('exported game: animations '+inGame+', idle plays ('+[...gameSeen].join(', ')+')');
 assert.deepEqual(errors,[]);
 report.result='PASS';
}catch(error){report.failure=String(error.stack||error);throw error}
finally{
 await writeFile(path.join(output,'report.json'),JSON.stringify(report,null,2));
 console.log(JSON.stringify(report,null,1));
 await browser?.close();game?.server.close();editorServer.closeAllConnections();editorServer.close();
}
