// A sprite sheet made with WarLike ANIMATED, in a real browser (Chromium):
//  1. Creation: Project › « Importer mes sprites PNG (ou une feuille WarLike ANIMATED) » with the sheet's zip.
//  2. Inspector: the object has its Sprite Animation 2D component; SpriteFrames lists « idle » and « walk ».
//  3. Scene: the sprite is moved with the mouse.
//  4. Play: « idle » plays its cells with their durations (red held 2 images, green 1); Stop gives the scene back.
//  5. Save, reload, reopen: the sheet and its two animations are still there.
//  6. The exported Web game plays the same animation.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import {storedZipFiles} from '../js/core/animated-sprites.js';
import {exportScene,serve,launch,play,until} from './ws-export-browser.mjs';

const root=path.resolve(import.meta.dirname,'..'),output=path.join(root,'.validation-tools/animated-sprites');
await mkdir(output,{recursive:true});
const checks=[],errors=[],report={test:'animated-sprites-browser',result:'FAIL',checks,errors};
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
 return {id:o.id,name:o.name,x:o.x,y:o.y,w:o.w,h:o.h,clips:o.spriteAnimation2d.clips.map(c=>c.name+':'+c.grid.sequence.join('/')+':'+c.grid.durations.join('/')),png:o.spriteDataUrl.length,pivot:o.spriteRenderer2d?[o.spriteRenderer2d.pivotX??.5,o.spriteRenderer2d.pivotY??.5]:[.5,.5],playing:state.playing}})()`);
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
 await page.goto('http://127.0.0.1:'+editorServer.address().port,{waitUntil:'load'});
 await page.locator('body.reference-engine').waitFor();
 await page.evaluate(new Function(`return (async()=>{(await ${load('core/project-hub.js')}).createProject('Sprites ANIMATED','2d')})()`));
 if(await page.locator('#hubOverlay').isVisible())await page.locator('#hubClose').click();
 await page.evaluate(new Function(`return (async()=>{const {state,notify}=await ${load('core/state.js')};state.entities.splice(0);state.selected=[];state.nextId=1;const c=state.camera;c.zoom=1;c.x=0;c.y=0;notify()})()`));
 // ---- 1. Import ------------------------------------------------------------------------------------------------
 const input=page.locator('.free-sprite-import input[type=file]');
 await input.setInputFiles(path.join(root,'tests/fixtures/warlike-animated-sprites.zip'));
 let imported=await until(page,sprite);
 assert.deepEqual(imported.clips,['idle:0/1:2/1','walk:2/3:1/1']);assert.equal(imported.name,'heros');
 assert.match(await page.locator('.free-sprite-import small').textContent(),/1 feuille\(s\) animée\(s\) WarLike ANIMATED/);
 checks.push('import: zip → « '+imported.name+' » with '+imported.clips.join(', '));
 // The same native importer also accepts PNG + JSON. Use a deliberately
 // noncentral pivot to catch a regression to the legacy centre default.
 const zip=storedZipFiles(await readFile(path.join(root,'tests/fixtures/warlike-animated-sprites.zip')));
 const json=JSON.parse(new TextDecoder().decode(zip.get('heros.sprites.json')));
 const png=Buffer.from(zip.get('heros.png'));
 json.image='pivot-heros.png';json.pivot={x:.25,y:.75};json.warlikeOriginals={pixelsPerMeter:32};
 await page.evaluate(new Function(`return (async()=>{const {state,notify}=await ${load('core/state.js')};state.entities.splice(0);state.selected=[];notify()})()`));
 await page.locator('.free-sprite-import input[type=file]').setInputFiles([
  {name:'pivot-heros.png',mimeType:'image/png',buffer:png},
  {name:'pivot-heros.sprites.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(json))}
 ]);
 imported=await until(page,sprite);
 assert.equal(imported.name,'pivot-heros');
 assert.deepEqual(imported.pivot,[.25,.75],'native PNG + JSON import keeps pivot');
 assert.deepEqual([imported.w,imported.h],[16,16],'8px cell at 32 px/m is 16 scene units');
 checks.push('native import: pivot (0.25, 0.75) applied to Sprite Renderer');
 // ---- 2. Inspector and SpriteFrames ----------------------------------------------------------------------------
 await page.evaluate(new Function('id',`return (async()=>{const {state,notify}=await ${load('core/state.js')};const o=state.entities.find(e=>e.id===id);o.w=96;o.h=96;o.x=300;o.y=200;state.selected=[id];notify()})()`),imported.id);
 await page.waitForTimeout(300);
 assert.match(await page.locator('#inspectorPanel').textContent(),/Sprite Animation 2D/,'the Inspector shows the component');
 await page.locator('#spriteFramesTab').click();
 const frames=await page.locator('#spriteFramesContent, .sf-current').allTextContents();
 assert.ok(frames.join(' ').includes('idle')&&frames.join(' ').includes('walk'),'SpriteFrames lists the animations: '+frames.join(' | '));
 checks.push('Inspector: Sprite Animation 2D; SpriteFrames: idle, walk');
 // ---- 3. Moved with the mouse --------------------------------------------------------------------------------
 const box=await page.locator('#canvas').boundingBox(),k=box.width/await page.evaluate(()=>document.getElementById('canvas').clientWidth);
 await page.mouse.move(box.x+348*k,box.y+248*k);await page.mouse.down();await page.mouse.move(box.x+408*k,box.y+268*k,{steps:8});await page.mouse.up();
 const moved=await page.evaluate(sprite);assert.ok(Math.abs(moved.x-360)<3&&Math.abs(moved.y-220)<3,'moved with the mouse: '+moved.x+','+moved.y);
 checks.push('scene: dragged to '+moved.x+', '+moved.y);
 // ---- 4. Play / Stop -------------------------------------------------------------------------------------------
 await page.locator('#play').click();await until(page,new Function(`return (async()=>(await ${load('core/state.js')}).state.playing)()`));
 const seen=[];for(let n=0;n<24;n++){seen.push(colour(await page.evaluate(centre)));await page.waitForTimeout(45)}
 await page.locator('#play').click();await until(page,new Function(`return (async()=>!(await ${load('core/state.js')}).state.playing)()`));
 const reds=seen.filter(c=>c==='red').length,greens=seen.filter(c=>c==='green').length;
 assert.ok(reds>0&&greens>0&&!seen.some(c=>c==='blue'||c==='white')&&reds>greens,'idle plays red (held 2) and green (held 1) only: '+seen.join(','));
 const back=await page.evaluate(sprite);assert.deepEqual([back.x,back.y],[moved.x,moved.y],'Stop gives the scene back');
 checks.push('Play: idle shows '+reds+' red / '+greens+' green samples (red held twice as long)');
 await page.screenshot({path:path.join(output,'editor.png')});
 // ---- 5. Save, reload, reopen --------------------------------------------------------------------------------
 await page.evaluate(new Function(`return (async()=>{(await ${load('core/project-hub.js')}).saveProject()})()`));
 await page.reload({waitUntil:'load'});await page.locator('body.reference-engine').waitFor();
 await page.evaluate(new Function(`return (async()=>{const {listProjects,openProject}=await ${load('core/project-hub.js')};openProject(listProjects().find(p=>p.name==='Sprites ANIMATED').id)})()`));
 await page.locator('#hubClose').click().catch(()=>{});
 const reopened=await until(page,sprite);assert.deepEqual({...reopened,playing:false},{...back,playing:false});
 checks.push('save, reload, reopen: the sheet and its 2 animations are back');
 // ---- 6. Export ------------------------------------------------------------------------------------------------
 const entities=await page.evaluate(new Function(`return (async()=>{const {state}=await ${load('core/state.js')};return JSON.parse(JSON.stringify(state.entities))})()`));
 const folder=await exportScene({entities,mode:'2d',id:'animated-sprites',title:'Sprites ANIMATED',camera:{x:0,y:0,zoom:1}});
 game=await serve(folder);
 const gameErrors=[],gamePage=await play(context,game.origin,{errors:gameErrors});
 const inGame=await until(gamePage,async()=>{const {state}=await globalThis.__WARLIKE_IMPORT__('js/core/state.js');const o=state.entities.find(e=>e.spriteAnimation2d?.clips);return o?o.spriteAnimation2d.clips.map(c=>c.name).join(','):null});
 assert.equal(inGame,'idle,walk');
 const exportedPivot=await gamePage.evaluate(async()=>{const {state}=await globalThis.__WARLIKE_IMPORT__('js/core/state.js');const o=state.entities.find(e=>e.spriteAnimation2d?.clips);return [o.spriteRenderer2d?.pivotX,o.spriteRenderer2d?.pivotY]});
 assert.deepEqual(exportedPivot,[.25,.75],'exported player preserves imported pivot');
 const gameSeen=new Set();for(let n=0;n<24;n++){gameSeen.add(colour(await gamePage.evaluate(async()=>{const {state}=await globalThis.__WARLIKE_IMPORT__('js/core/state.js');const o=state.entities.find(e=>e.spriteAnimation2d?.clips),canvas=document.getElementById('canvas'),c=state.camera,dpr=canvas.width/canvas.clientWidth;
  return [...canvas.getContext('2d').getImageData(Math.round(((o.x+o.w/2)*c.zoom+c.x)*dpr),Math.round(((o.y+o.h/2)*c.zoom+c.y)*dpr),1,1).data].slice(0,3)})));await gamePage.waitForTimeout(45)}
 await gamePage.screenshot({path:path.join(output,'exported-game.png')});
 assert.ok(gameSeen.has('red')&&gameSeen.has('green'),'the exported game plays idle: '+[...gameSeen]);assert.deepEqual(gameErrors,[]);
 checks.push('exported game: animations '+inGame+', idle plays ('+[...gameSeen].join(', ')+')');
 assert.deepEqual(errors,[]);
 report.result='PASS';
}catch(error){report.failure=String(error.stack||error);throw error}
finally{
 await writeFile(path.join(output,'report.json'),JSON.stringify(report,null,2));
 console.log(JSON.stringify(report,null,1));
 await browser?.close();game?.server.close();editorServer.closeAllConnections();editorServer.close();
}
