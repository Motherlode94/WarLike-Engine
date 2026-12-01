// Real-browser check, in the editor's Play and in an exported game, of a 2D scene that uses together:
// tag groups in Blueprint (an action aimed at every member, the two group conditions), the key and
// subtitle tracks of a Playable Director, Y-sort, and a Tilemap painted with a terrain (autotile).
// The scene is made in the editor with the editor's own functions; pixels are read from the game canvas.
// Usage: node scripts/test-2d-groups-timeline-browser.mjs [editor] [export]
//        (WARLIKE_CHROMIUM=/path/to/chrome ; WARLIKE_SHOTS=/folder keeps the screenshots).
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,writeFile,stat,mkdtemp,mkdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {chromium} from 'playwright';
import {shippedInZip} from './export-zip-contents.mjs';
// page.waitForFunction does not await an async predicate: poll with evaluate instead.
const until=async(page,predicate,arg,{timeout=30000,what=''}={})=>{const end=Date.now()+timeout;for(;;){try{if(await page.evaluate(predicate,arg))return}catch(error){if(!/context|navigat/i.test(String(error)))throw error}if(Date.now()>end)throw Error('Attente dépassée : '+(what||String(predicate).slice(0,200)));await page.waitForTimeout(50)}};
const root=path.resolve(import.meta.dirname,'..');
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.wasm':'application/wasm','.png':'image/png','.svg':'image/svg+xml','.jpg':'image/jpeg','.webp':'image/webp'};
const serve=async folder=>{const server=createServer(async(req,res)=>{try{let file=path.resolve(folder,'.'+decodeURIComponent(new URL(req.url,'http://local').pathname));if(!file.startsWith(folder)){res.writeHead(403).end();return}if((await stat(file)).isDirectory())file=path.join(file,'index.html');res.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');res.end(await readFile(file))}catch{res.writeHead(404).end()}});await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));return server};
const server=await serve(root),servers=[server];
const only=process.argv.slice(2),part=name=>!only.length||only.includes(name),report={},errors=[];let browser;
const shot=async(page,name)=>{if(process.env.WARLIKE_SHOTS)await page.screenshot({path:path.join(process.env.WARLIKE_SHOTS,'groups-'+name+'.png')})};
const watch=(page,name)=>{page.on('pageerror',error=>errors.push(name+': '+error.message));page.on('console',message=>{const text=message.text();if(message.type()==='error'&&!/404|Failed to load resource/.test(text))errors.push(name+': '+text.slice(0,300))});page.on('dialog',dialog=>dialog.accept());page.setDefaultTimeout(60000)};
// What the game shows and holds. Colours are named by their dominant channels: the 2D light of the scene dims them a little.
const look=(page,mover)=>page.evaluate(async mover=>{
 const {state}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js')),{sequenceRuntime}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/logic-sequences.js'):import('/js/core/logic-sequences.js'));
 const canvas=document.getElementById('canvas'),c=state.camera,dpr=canvas.width/canvas.clientWidth,g=canvas.getContext('2d');
 const at=(x,y)=>{const [r,gr,b]=g.getImageData(Math.round((x*c.zoom+c.x)*dpr),Math.round((y*c.zoom+c.y)*dpr),1,1).data,hi=v=>v>140,lo=v=>v<70;return hi(r)&&lo(gr)&&lo(b)?'red':lo(r)&&hi(gr)&&lo(b)?'green':lo(r)&&lo(gr)&&hi(b)?'blue':hi(r)&&hi(gr)&&lo(b)?'yellow':lo(r)&&lo(gr)&&lo(b)?'empty':'rgb('+r+','+gr+','+b+')'};
 const map=state.entities.find(o=>o.tilemap2d),size=map.tilemap2d.tileSize,cell=(col,row)=>at(map.x+col*size+size/2,map.y+row*size+size/2),moved=state.entities.find(o=>o.id===mover),line=document.querySelector('.cinematic-subtitle');
 return {overlap:at(440,345),behind:at(470,310),front:at(410,380),cells:[cell(2,2),cell(3,2),cell(4,2),cell(5,2),cell(7,2),cell(8,2),cell(10,2),cell(10,3)],mover:moved&&{x:moved.x,y:moved.y},
  subtitle:line?.classList.contains('has-text')?line.textContent:'',foes:state.entities.filter(o=>o.tags?.includes('ennemis')&&!o._sequenceDestroyed).length,globals:{...sequenceRuntime.globals},blueprintErrors:sequenceRuntime.errors.slice(-3).map(e=>String(e.message||e.text||JSON.stringify(e)).slice(0,160))};
},mover);
async function played(page,what,mover){
 const checks=[];
 await until(page,async()=>{const {state}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js')),{gameSession}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/game-session.js'):import('/js/core/game-session.js'));return state.playing&&gameSession.phase==='playing'},null,{what:what+' playing'});
 // The atlas is an image: wait until its tiles are on screen.
 await until(page,async()=>{const {state}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'));const canvas=document.getElementById('canvas'),c=state.camera,dpr=canvas.width/canvas.clientWidth,map=state.entities.find(o=>o.tilemap2d),size=map.tilemap2d.tileSize,d=canvas.getContext('2d').getImageData(Math.round(((map.x+2.5*size)*c.zoom+c.x)*dpr),Math.round(((map.y+2.5*size)*c.zoom+c.y)*dpr),1,1).data;return d[0]>140},null,{what:what+' tiles drawn'});
 let s=await look(page,mover);
 // Terrain: a row of four, a lone cell, a column of two. The tiles are the ones the editor chose from the neighbours.
 assert.deepEqual(s.cells,['red','green','green','blue','empty','green','green','yellow'],what+': left, middle, middle, right · nothing · lone · top of a column, its filling');checks.push('terrain: each cell shows the tile chosen from its neighbours');
 // Y-sort: « B » stands lower on screen than « A » and comes first in the scene; it is drawn in front.
 assert.equal(s.behind,'blue');assert.equal(s.front,'red');assert.equal(s.overlap,'red',what+': the object standing lower is drawn in front, whatever the scene order');checks.push('Y-sort: the object standing lower on screen is in front');
 // Group conditions: three members at the start.
 await until(page,async()=>(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/logic-sequences.js'):import('/js/core/logic-sequences.js'))).sequenceRuntime.globals.three===1,null,{what:what+' « at least 3 »'});s=await look(page,mover);assert.equal(s.foes,3);assert.equal(s.globals.cleared,undefined,what+': « none left » is false while members remain');
 // Timeline: the subtitle is on screen between 0.5 s and 3 s; the keys move the object from (600,100) to (700,140) in 2 s.
 await until(page,async()=>document.querySelector('.cinematic-subtitle')?.classList.contains('has-text'),null,{what:what+' subtitle shown'});s=await look(page,mover);assert.equal(s.subtitle,'GuideBienvenue dans le niveau',what+': speaker and line');
 await until(page,async mover=>{const o=(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'))).state.entities.find(o=>o.id===mover);return o.x>620&&o.x<700},mover,{what:what+' object on its way'});s=await look(page,mover);
 assert.ok(Math.abs((s.mover.y-100)/40-(s.mover.x-600)/100)<.02,what+': between two keys every field is at the same point of the way: '+JSON.stringify(s.mover));
 await until(page,async mover=>{const o=(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'))).state.entities.find(o=>o.id===mover);return o.x===700&&o.y===140},mover,{what:what+' last key reached'});
 await until(page,async()=>!document.querySelector('.cinematic-subtitle')?.classList.contains('has-text'),null,{what:what+' subtitle gone'});
 s=await look(page,mover);assert.deepEqual(s.mover,{x:700,y:140},what+': the object stays on its last key');checks.push('Timeline: the subtitle shows and leaves, the keys move the object and it stays on the last one');await shot(page,what);
 // One action aimed at the group destroys its three members; « none left » then becomes true.
 await page.keyboard.press('x');await until(page,async()=>(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/logic-sequences.js'):import('/js/core/logic-sequences.js'))).sequenceRuntime.globals.cleared===1,null,{what:what+' « none left »'});s=await look(page,mover);
 assert.equal(s.foes,0,what+': the three members are destroyed by one action');assert.deepEqual(s.blueprintErrors,[]);checks.push('Blueprint: an action aimed at a tag reaches every member; « at least N » and « none left »');
 return checks;
}
try{
 browser=await chromium.launch({headless:true,...(process.env.WARLIKE_CHROMIUM?{executablePath:process.env.WARLIKE_CHROMIUM}:{}),args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--in-process-gpu']});
 // ---- The scene, made in the editor.
 const context=await browser.newContext({viewport:{width:1400,height:900}}),page=await context.newPage();watch(page,'editor');
 await page.goto('http://127.0.0.1:'+server.address().port+'/',{waitUntil:'load'});await page.locator('#hubOverlay .hub-window[data-simple-hub="true"]').waitFor();
 await page.evaluate(async()=>{(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/project-hub.js'):import('/js/core/project-hub.js'))).createProject('Groupes et Timeline','2d')});if(await page.locator('#hubOverlay').isVisible())await page.locator('#hubClose').click();
 const scene=await page.evaluate(async()=>{
  const {state,notify}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js')),{replaceEntities}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/scene-commands.js'):import('/js/core/scene-commands.js')),{createSceneItem}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/editor-create-catalog.js'):import('/js/core/editor-create-catalog.js')),tilemap=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/tilemap-2d.js'):import('/js/core/tilemap-2d.js')),{defaultPlayableDirector}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/unity-standard-components.js'):import('/js/core/unity-standard-components.js'));
  replaceEntities([],'test');state.nextId=1;state.selected=[];Object.assign(state.camera,{x:0,y:0,zoom:1});
  createSceneItem('player-2d');createSceneItem('camera-2d');createSceneItem('tilemap-2d');
  const [player,camera,map]=state.entities;camera.camera2d.sortMode='yAxis';
  // An atlas of four plain tiles in the order of the « platform » layout: left red, middle green, right blue, filling yellow.
  const size=map.tilemap2d.tileSize,sheet=document.createElement('canvas');sheet.width=size*4;sheet.height=size;const pen=sheet.getContext('2d');['#ff0000','#00ff00','#0000ff','#ffff00'].forEach((color,i)=>{pen.fillStyle=color;pen.fillRect(i*size,0,size,size)});
  map.tilemap2d.atlas={dataUrl:sheet.toDataURL('image/png'),columns:4,rows:1};
  // Painted as the TileMap tab does: the terrain's brush, then the neighbours are connected.
  const terrain=tilemap.addTerrain2d(map.tilemap2d,{name:'Essai',layout:'platform4',origin:0}),brush=tilemap.terrainBrush2d(map.tilemap2d,'terrain:0');
  for(const [from,to] of [[[2,2],[5,2]],[[8,2],[8,2]],[[10,2],[10,3]]])tilemap.paintTileArea2d(map,{col:from[0],row:from[1]},{col:to[0],row:to[1]},brush,'rectangle');
  tilemap.connectTerrains2d(map.tilemap2d);
  const blueprint=(event,key,instructions,extra={})=>({enabled:true,event,key,radius:96,interval:.2,signal:'',once:false,conditions:[],instructions,...extra});
  const box=(name,x,y,w,h,color,extra={})=>({id:state.nextId++,name,type:'object',x,y,w,h,color,...extra});
  // « B » comes first in the scene and stands lower on screen than « A »: only Y-sort puts it in front.
  const list=[box('B · devant',400,330,60,60,'#ff0000'),box('A · derrière',420,300,60,60,'#0000ff'),...[0,1,2].map(n=>box('Ennemi '+(n+1),600+n*50,400,30,30,'#e63946',{tags:['ennemis']}))];
  const mover=box('Plateforme',600,100,40,40,'#ffd166');list.push(mover);
  list.push(box('Réalisateur',0,0,16,16,'#888888',{visible:false,playableDirector:{...defaultPlayableDirector(),duration:4,keys:mover.id+'@0:x=600,y=100;'+mover.id+'@2:x=700,y=140',subtitles:'0.5-3:Guide|Bienvenue dans le niveau'}}));
  player.sequences=[blueprint('keyDown','x',[{type:'destroyObject',targetRole:'tag',targetTag:'ennemis'}]),blueprint('interval','e',[{type:'setVariable',key:'cleared',value:1}],{conditions:[{type:'tagNoneLeft',key:'ennemis'}]}),blueprint('interval','e',[{type:'setVariable',key:'three',value:1}],{conditions:[{type:'tagCountAtLeast',key:'ennemis',value:3}]})];
  state.entities.push(...list);notify();
  return {entities:JSON.parse(JSON.stringify(state.entities)),camera:{...state.camera},mover:mover.id,cells:map.tilemap2d.cells,terrain:!!terrain};
 });
 assert.equal(scene.terrain,true);assert.deepEqual(scene.cells,{'2,2':'atlas:0','3,2':'atlas:1','4,2':'atlas:1','5,2':'atlas:2','8,2':'atlas:1','10,2':'atlas:1','10,3':'atlas:3'},'the editor connected the terrain');
 if(part('editor')){
  await page.waitForTimeout(500);const before=await page.evaluate(async()=>JSON.stringify((await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'))).state.entities));
  await page.locator('#play').click();const checks=await played(page,'editor',scene.mover);
  await page.keyboard.press('Escape');await page.waitForTimeout(250);if(await page.evaluate(async()=>(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'))).state.playing))await page.locator('#play').click({force:true});
  await until(page,async()=>!(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'))).state.playing);await page.waitForTimeout(400);
  assert.equal(await page.evaluate(async()=>JSON.stringify((await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'))).state.entities)),before,'editor: Stop restores the scene (the group, the moved object)');checks.push('Stop restores the scene');
  report.editor=checks;console.log('editor ·',checks.length,'checks');
 }
 await context.close();
 if(part('export')){
  const {exportGamePackage}=await import(root+'/js/core/game-build.js'),{freshGameProject}=await import(root+'/js/core/game-project.js');
  const fetcher=async url=>{try{const data=await readFile(decodeURIComponent(url.pathname));return {ok:true,json:async()=>JSON.parse(data),text:async()=>data.toString(),arrayBuffer:async()=>data.buffer.slice(data.byteOffset,data.byteOffset+data.length)}}catch{return {ok:false}}};
  const built=await exportGamePackage({entities:scene.entities,camera:scene.camera,mode:'2d',project:{...freshGameProject(),id:'groupes-timeline',title:'Groupes et Timeline'}},{fetcher});
  const output=await mkdtemp(path.join(tmpdir(),'groups-export-')),zip=await built.blob.arrayBuffer(),view=new DataView(zip),names=[];let offset=0;
  while(view.getUint32(offset,true)===0x04034b50){const size=view.getUint32(offset+18,true),length=view.getUint16(offset+26,true),more=view.getUint16(offset+28,true),name=new TextDecoder().decode(new Uint8Array(zip,offset+30,length)),begin=offset+30+length+more,file=path.join(output,name);names.push(name);await mkdir(path.dirname(file),{recursive:true});await writeFile(file,new Uint8Array(zip,begin,size));offset=begin+size}
  for(const needed of ['js/core/object-tags.js','js/core/director-tracks.js','js/core/tilemap-2d.js','js/core/scene-camera-2d.js','js/runtime/ui/cinematic-ui.js'])assert.ok(shippedInZip(names).has(needed),'in the ZIP: '+needed);
  assert.ok(!names.some(name=>name.startsWith('js/ui/')),'no editor window in the game');
  const game=await serve(output);servers.push(game);const origin='http://127.0.0.1:'+game.address().port,player=await browser.newContext({viewport:{width:1400,height:900}}),tab=await player.newPage(),external=[];watch(tab,'export');
  await player.route('**/*',route=>{const url=new URL(route.request().url());if(url.origin===origin||['blob:','data:'].includes(url.protocol))return route.continue();external.push(url.href);return route.abort()});
  await tab.goto(origin,{waitUntil:'domcontentloaded'});await tab.getByRole('button',{name:'Jouer',exact:true}).click();
  const checks=await played(tab,'export',scene.mover);assert.deepEqual(external,[],'nothing fetched outside the game folder');checks.push('nothing fetched outside the game folder');
  report.export=checks;console.log('export ·',checks.length,'checks');await player.close();
 }
 assert.deepEqual(errors,[],'no page error');
 console.log(JSON.stringify(report,null,1));
}finally{await browser?.close();for(const s of servers){s.closeAllConnections();await new Promise(resolve=>s.close(resolve))}}
