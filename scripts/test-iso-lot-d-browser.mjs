// Isometric lot D in a real browser (Chromium):
//  ISO.11  « Monde 2D… » panel: an isometric world in 3 height levels, joined by stairs, drawn as raised
//          terraces; every area the flat world reaches is still reachable (step rule).
//  ISO.12  a Blueprint (WarNode) on a sprite uses the isometric grid nodes in Play: it stands the sprite on the
//          next cell of the path from 2,2 to 2,8 and shows the path length; the exported game does the same.
//  ISO.10  3D: with the isometric camera's « Objets transparents devant la cible » option, a wall between
//          the player and the camera is drawn see-through in Play (the player's red shows through); with the
//          option off it hides him. The exported game too.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import {exportScene,serve,launch,until} from './ws-export-browser.mjs';
// As ws-export-browser's play(), with more time for the menu: the editor page keeps running beside it.
async function play(context,origin,{errors=[]}={}){
 const page=await context.newPage();page.setDefaultTimeout(150000);
 page.on('pageerror',error=>errors.push(error.message));
 await page.route('**/*',route=>{const url=new URL(route.request().url());return url.origin===origin||['data:','blob:'].includes(url.protocol)?route.continue():route.abort()});
 await page.goto(origin+'/',{waitUntil:'domcontentloaded'});
 await page.getByRole('button',{name:'Jouer',exact:true}).click();
 const allow=page.locator('#scriptTrustAllow');if(await allow.isVisible({timeout:1500}).catch(()=>false))await allow.click();
 await until(page,async()=>(await globalThis.__WARLIKE_IMPORT__('js/core/runtime-session.js')).runtimeSession.phase==='ready',null,{timeout:120000});
 return page;
}

const root=path.resolve(import.meta.dirname,'..'),output=path.join(root,'.validation-tools/iso-lot-d');
await mkdir(output,{recursive:true});
const checks=[],errors=[],report={test:'iso-lot-d-browser',result:'FAIL',checks,errors};
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.wasm':'application/wasm','.svg':'image/svg+xml','.glb':'model/gltf-binary','.jpg':'image/jpeg','.webp':'image/webp'};
const editorServer=createServer(async(req,res)=>{
 const pathname=decodeURIComponent(new URL(req.url,'http://local').pathname),file=path.resolve(root,'.'+pathname);
 if(file!==root&&!file.startsWith(root+path.sep)){res.writeHead(403).end();return}
 const target=path.extname(file)?file:path.join(file,'index.html');
 try{const data=await readFile(target);if(res.destroyed)return;res.writeHead(200,{'Content-Type':mime[path.extname(target)]||'application/octet-stream'});res.end(data)}catch(error){if(res.destroyed)return;if(res.headersSent){res.destroy(error);return}res.writeHead(['ENOENT','ENOTDIR','EISDIR'].includes(error.code)?404:500).end()}
});
await new Promise(done=>editorServer.listen(0,'127.0.0.1',done));
const load=module=>`(globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/${module}'):import('/js/${module}'))`;
const gameLoad=module=>`globalThis.__WARLIKE_IMPORT__('js/${module}')`;
// Red pixels of a canvas from a real screenshot (WebGL has no preserved buffer).
async function redCount(page,selector){
 const box=await page.locator(selector).boundingBox(),png=await page.screenshot({clip:box,timeout:180000});
 return page.evaluate(async b64=>{const bitmap=await createImageBitmap(await (await fetch('data:image/png;base64,'+b64)).blob());const c=new OffscreenCanvas(bitmap.width,bitmap.height),g=c.getContext('2d');g.drawImage(bitmap,0,0);
  const d=g.getImageData(0,0,c.width,c.height).data;let n=0;for(let i=0;i<d.length;i+=4)if(d[i]-(d[i+1]+d[i+2])/2>22)n++;return n},png.toString('base64'));
}
// ISO.12 Blueprint: on Start, stand on the next cell towards 2,8 and say the path length.
const act=(id,type,extra={},x=0,y=0)=>({id,kind:'action',x,y,action:{type,...extra}});
const data=(id,op,extra={},x=0,y=0)=>({id,kind:'data',x,y,op,valueType:'number',inputs:{},...extra});
const exec=(from,to,port='next')=>({from,to,port});
const wire=(from,fromPort,to,toPort)=>({kind:'data',from,fromPort,to,toPort});
const walker={version:3,variables:[],nodes:[{id:'event',kind:'event',x:40,y:150,event:'start'},
 act('pos','setPosition',{x:0,y:0},340,150),act('say','message',{value:''},650,150),
 data('self','entity',{role:'self',valueType:'object'},40,420),data('next','isoNextCell',{valueType:'vector2',inputs:{start:[2,2],goal:[2,8]}},40,560),
 data('stand','isoStandAt',{valueType:'vector2'},340,500),data('sx','vectorComponent',{axis:0,valueType:'vector2'},640,460),data('sy','vectorComponent',{axis:1,valueType:'vector2'},640,560),
 data('len','isoPathLength',{valueType:'number',inputs:{start:[2,2],goal:[2,8]}},940,420),data('txt','toText',{valueType:'number'},940,560)],
 links:[exec('event','pos'),exec('pos','say'),wire('self','value','stand','object'),wire('next','value','stand','cell'),wire('stand','value','sx','value'),wire('stand','value','sy','value'),wire('sx','value','pos','x'),wire('sy','value','pos','y'),wire('len','value','txt','value'),wire('txt','value','say','value')]};

let browser,game,game3d;
try{
 browser=await launch();
 const context=await browser.newContext({viewport:{width:1440,height:960}}),page=await context.newPage();page.setDefaultTimeout(120000);
 page.on('pageerror',e=>errors.push('editor: '+e.message));page.on('dialog',d=>d.accept());
 page.on('console',m=>{if(m.type()==='error'&&!/404|Failed to load resource/.test(m.text()))errors.push('console: '+m.text().slice(0,200))});
 await page.goto('http://127.0.0.1:'+editorServer.address().port,{waitUntil:'load'});
 await page.locator('body.reference-engine').waitFor();
 await page.evaluate(new Function(`return (async()=>{(await ${load('core/project-hub.js')}).createProject('Iso lot D','2d')})()`));
 if(await page.locator('#hubOverlay').isVisible())await page.locator('#hubClose').click();
 await page.evaluate(new Function(`return (async()=>{const {state,notify}=await ${load('core/state.js')};state.entities.splice(0);state.selected=[];state.nextId=1;notify()})()`));

 // ---- ISO.11: isometric world in levels, from the panel --------------------------------------------------------
 await page.locator('#tileMapTab').click();
 await page.locator('#tileMapContent').getByRole('button',{name:/Monde 2D/}).click();
 const panel=page.locator('.warlike-gaia-2d-panel');await panel.waitFor({state:'visible'});
 await panel.getByLabel('Vue',{exact:true}).selectOption('iso');await panel.getByLabel('Type',{exact:true}).selectOption('highlands');
 await panel.getByLabel('Colonnes').fill('40');await panel.getByLabel('Lignes').fill('40');await panel.getByLabel('Graine').fill('7');
 await panel.getByLabel('Niveaux de relief (iso, 0 = plat)').fill('3');
 await panel.getByRole('button',{name:'Générer le monde'}).click();
 const status=await panel.locator('[data-gaia2d-status]').textContent();
 assert.match(status,/3 niveaux, \d+ escalier/,status);
 const world=await page.evaluate(new Function(`return (async()=>{const [{state},h,look]=await Promise.all([${load('core/state.js')},${load('core/iso-heights-2d.js')},${load('core/gaia-2d-look.js')}]);const t=state.entities.find(e=>e.tilemap2d),m=t.tilemap2d;
  const walk=(c,r)=>{const k=m.cells[c+','+r];return !!k&&!look.isWater2d(k)&&k!=='rock'&&k!=='wall'};
  const count=(rule)=>{const C=m.columns,R=m.rows,id=new Int32Array(C*R).fill(-1);let n=0;for(let r0=0;r0<R;r0++)for(let c0=0;c0<C;c0++){if(id[r0*C+c0]>=0||!walk(c0,r0))continue;const q=[[c0,r0]];id[r0*C+c0]=n;while(q.length){const [c,r]=q.pop();for(const [dc,dr] of [[1,0],[-1,0],[0,1],[0,-1]]){const x=c+dc,y=r+dr;if(x<0||y<0||x>=C||y>=R||id[y*C+x]>=0||!walk(x,y)||!rule(c,r,dc,dr))continue;id[y*C+x]=n;q.push([x,y])}}n++}return n};
  return {id:t.id,levels:[...new Set(Object.values(m.heights||{}))].sort(),stairs:Object.keys(m.stairs||{}).length,withHeights:count((c,r,dc,dr)=>h.isoStepAllowed2d(m,c,r,dc,dr)),flat:count(()=>true)}})()`));
 assert.deepEqual(world.levels,[1,2,3]);assert.ok(world.stairs>0);
 assert.equal(world.withHeights,world.flat,'every area of the flat world is reachable');
 await page.waitForTimeout(500);await page.screenshot({path:path.join(output,'iso-world-levels.png')});
 checks.push('ISO.11: '+status+' → levels '+world.levels+', '+world.stairs+' stairs, '+world.withHeights+' walkable area(s) as on the flat world');

 // ---- ISO.12: Blueprint isometric nodes, Play and export ---------------------------------------------------------
 const grid=()=>{const cells={};for(let c=0;c<10;c++)for(let r=0;r<10;r++)cells[c+','+r]=r===5&&c!==8?'wall':'grass';return {id:1,name:'Carte iso',type:'tilemap',x:0,y:0,w:640,h:320,visible:true,solid2d:false,collision3d:false,tilemap2d:{tileSize:32,columns:10,rows:10,cells,visible:true,layout:'isometric'}}};
 await page.evaluate(new Function('args',`return (async()=>{const [{state,notify},{applyGraph}]=await Promise.all([${load('core/state.js')},${load('core/blueprint-graph.js')}]);
  const seq={enabled:true,event:'start',graph:args.graph};applyGraph(seq);
  state.entities.splice(0,state.entities.length,args.map,{id:2,name:'Marcheur',type:'object',x:0,y:0,w:24,h:40,rotation:0,color:'#ff00ff',visible:true,sequence:seq});state.nextId=10;state.selected=[];notify()})()`),{graph:walker,map:grid()});
 const blueprintState=new Function(`return (async()=>{const [{state},iso,{sequenceRuntime}]=await Promise.all([${load('core/state.js')},${load('core/isometric-2d.js')},${load('core/logic-sequences.js')}]);const o=state.entities.find(e=>e.id===2),f=iso.foot2d(o),k=iso.isoCellAt2d(state.entities,f.x,f.y);return {cell:k?[k.col,k.row]:null,messages:sequenceRuntime.messages.map(m=>m.text),errors:sequenceRuntime.trace.filter(t=>t.status==='error').map(t=>t.message)}})()`);
 await page.locator('#play').click();
 const allow=page.locator('#scriptTrustAllow');if(await allow.isVisible({timeout:1500}).catch(()=>false))await allow.click();
 const played=await until(page,new Function(`return (${blueprintState.toString()})().then(s=>s.messages.length||s.errors.length?s:null)`),null,{timeout:60000});
 assert.deepEqual(played.errors,[]);
 const length=Number(played.messages[0]);assert.ok(length>6,'path round the wall: '+played.messages[0]);
 assert.equal(Math.max(Math.abs(played.cell[0]-2),Math.abs(played.cell[1]-2)),1,'stood on the next cell: '+played.cell);
 checks.push('ISO.12 Blueprint in Play: Grille iso · Prochaine cellule + Position pour poser → cell '+played.cell+', Longueur du chemin '+length);
 await page.locator('#play').click();
 await until(page,new Function(`return (async()=>{const {state}=await ${load('core/state.js')};return !state.playing})()`));
 const entities2d=await page.evaluate(new Function(`return (async()=>{const {state}=await ${load('core/state.js')};return JSON.parse(JSON.stringify(state.entities))})()`));
 game=await serve(await exportScene({entities:entities2d,mode:'2d',id:'iso-d-2d',title:'Iso D 2D',camera:{x:300,y:100,zoom:1}}));
 const gameErrors=[];let gamePage;try{gamePage=await play(context,game.origin,{errors:gameErrors})}catch(e){const pages=context.pages(),last=pages[pages.length-1];report.gameErrors=gameErrors;report.gameText=await last.evaluate(()=>{const b=[...document.querySelectorAll('button')].find(x=>x.textContent.trim()==='Jouer');return b?b.outerHTML+' | inert:'+!!b.closest('[inert]')+' hidden:'+!!b.closest('[aria-hidden="true"]')+' | '+document.title:'no button'}).catch(e=>String(e));report.roleCount=await last.getByRole('button',{name:'Jouer',exact:true}).count();await last.screenshot({path:path.join(output,'export-failed.png')}).catch(()=>{});throw e}
 const exported=await until(gamePage,async()=>{const [{state},iso,{sequenceRuntime}]=await Promise.all([globalThis.__WARLIKE_IMPORT__('js/core/state.js'),globalThis.__WARLIKE_IMPORT__('js/core/isometric-2d.js'),globalThis.__WARLIKE_IMPORT__('js/core/logic-sequences.js')]);if(!sequenceRuntime.messages.length)return null;const o=state.entities.find(e=>e.id===2),f=iso.foot2d(o),k=iso.isoCellAt2d(state.entities,f.x,f.y);return {cell:[k.col,k.row],message:sequenceRuntime.messages[0].text}},null,{timeout:60000});
 assert.deepEqual(exported,{cell:played.cell,message:played.messages[0]});assert.deepEqual(gameErrors,[]);
 checks.push('ISO.12 exported game: the same cell '+exported.cell+' and length '+exported.message);
 await gamePage.close();

 // ---- ISO.10 3D: see-through wall in front of the player -----------------------------------------------------------
 await page.evaluate(new Function(`return (async()=>{const [{createProject},{state,notify},{createCleanStarterScene3d},{createSceneItem}]=await Promise.all([${load('core/project-hub.js')},${load('core/state.js')},${load('core/clean-starter-scene.js')},${load('core/editor-create-catalog.js')}]);
  createProject('Iso D 3D','3d');state.entities=createCleanStarterScene3d();state.nextId=10;notify();
  createSceneItem('cube');const hero=state.entities.at(-1);Object.assign(hero,{name:'Héros',type:'player',x:-24,y:-24,w:48,h:96,depth3d:48,elevation3d:0,color:'#ff0000',colorCustomized:true});
  // The isometric view looks towards +x, +z from above: the wall stands on the camera side.
  createSceneItem('cube');const wall=state.entities.at(-1);Object.assign(wall,{name:'Mur',x:-230,y:-230,w:160,h:200,depth3d:160,elevation3d:0,color:'#8899aa',colorCustomized:true});
  createSceneItem('iso-camera');const cam=state.entities.at(-1);cam.sceneCamera3d.strategy={...cam.sceneCamera3d.strategy,controls:false,zoom:6};state.selected=[];notify()})()`));
 if(await page.locator('#hubOverlay').isVisible())await page.locator('#hubClose').click();
 const setFade=new Function('on',`return (async()=>{const {state,notify}=await ${load('core/state.js')};const c=state.entities.find(o=>o.sceneCamera3d?.mode==='isometric');c.sceneCamera3d={...c.sceneCamera3d,strategy:{...c.sceneCamera3d.strategy,fadeOccluders:on}};notify()})()`);
 const playOnce=async()=>{await page.locator('#play').click();if(await allow.isVisible({timeout:1500}).catch(()=>false))await allow.click();
  await until(page,new Function(`return (async()=>{const {state}=await ${load('core/state.js')};return state.playing})()`));await page.waitForTimeout(1500);
  const fades=await page.evaluate(new Function(`return (async()=>{const [{view3d},{state}]=await Promise.all([${load('core/viewport-3d-shared.js')},${load('core/state.js')}]);return (view3d.lastOcclusionFades||[]).map(id=>state.entities.find(o=>o.id===id)?.name)})()`));
  const red=await redCount(page,'#canvas3d');await page.screenshot({path:path.join(output,'occlusion-'+(fades.length?'on':'off')+'.png'),timeout:180000});
  await page.locator('#play').click();await until(page,new Function(`return (async()=>{const {state}=await ${load('core/state.js')};return !state.playing})()`));return {fades,red}};
 await page.evaluate(setFade,false);const hidden=await playOnce();
 await page.evaluate(setFade,true);const shown=await playOnce();
 assert.deepEqual(hidden.fades,[]);assert.deepEqual(shown.fades,['Mur']);
 assert.ok(shown.red>hidden.red+300,'the player shows through the wall: red pixels '+hidden.red+' → '+shown.red);
 checks.push('ISO.10 3D: option off → wall opaque ('+hidden.red+' red px); on → wall see-through ('+shown.red+' red px)');
 const entities3d=await page.evaluate(new Function(`return (async()=>{const {state}=await ${load('core/state.js')};return JSON.parse(JSON.stringify(state.entities))})()`));
 game3d=await serve(await exportScene({entities:entities3d,mode:'3d',id:'iso-d-3d',title:'Iso D 3D'}));
 const errors3d=[],page3d=await play(context,game3d.origin,{errors:errors3d});
 const fades3d=await until(page3d,new Function(`return (async()=>{const [{view3d},{state}]=await Promise.all([${gameLoad('core/viewport-3d-shared.js')},${gameLoad('core/state.js')}]);const f=(view3d.lastOcclusionFades||[]).map(id=>state.entities.find(o=>o.id===id)?.name);return f.length?f:null})()`),null,{timeout:120000});
 assert.deepEqual(fades3d,['Mur']);await page3d.screenshot({path:path.join(output,'exported-3d.png'),timeout:180000});assert.deepEqual(errors3d,[]);
 checks.push('ISO.10 3D exported game: the wall is drawn see-through');
 assert.deepEqual(errors,[]);
 report.result='PASS';
}catch(error){report.failure=String(error.stack||error);throw error}
finally{
 await writeFile(path.join(output,'report.json'),JSON.stringify(report,null,2));
 console.log(JSON.stringify(report,null,1));
 await browser?.close();game?.server.close();game3d?.server.close();editorServer.closeAllConnections();editorServer.close();
}
