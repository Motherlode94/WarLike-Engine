// Real-browser check of the TileMap tab driven as a person does: buttons, selects and the mouse on the
// Scene view. A Tilemap is created, the example grass terrain is added, then cells are painted with the
// brush, the line, the rectangle, the filling and the eraser; Ctrl+Z / Ctrl+Y, saving and reopening the
// project, and Play (a body lands on the painted platform) follow.
// Usage: node scripts/test-tilemap-mouse-browser.mjs   (WARLIKE_CHROMIUM=/path/to/chrome ; WARLIKE_SHOTS=/folder).
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,stat} from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright';
import {waitForBrowserCondition} from './browser-condition.mjs';
const root=path.resolve(import.meta.dirname,'..');
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.wasm':'application/wasm','.png':'image/png','.svg':'image/svg+xml','.jpg':'image/jpeg','.webp':'image/webp'};
const server=createServer(async(req,res)=>{try{let file=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://local').pathname));if(!file.startsWith(root)){res.writeHead(403).end();return}if((await stat(file)).isDirectory())file=path.join(file,'index.html');res.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');res.end(await readFile(file))}catch{res.writeHead(404).end()}});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const errors=[],checks=[];let browser;
const shot=async(page,name)=>{if(process.env.WARLIKE_SHOTS)await page.screenshot({path:path.join(process.env.WARLIKE_SHOTS,'tilemap-'+name+'.png')})};
try{
 browser=await chromium.launch({headless:true,...(process.env.WARLIKE_CHROMIUM?{executablePath:process.env.WARLIKE_CHROMIUM}:{}),args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--in-process-gpu']});
 const context=await browser.newContext({viewport:{width:1400,height:900}}),page=await context.newPage();
 page.on('pageerror',error=>errors.push(error.message));page.on('console',message=>{const text=message.text();if(message.type()==='error'&&!/404|Failed to load resource/.test(text))errors.push(text.slice(0,300))});page.on('dialog',dialog=>dialog.accept());page.setDefaultTimeout(30000);
 await page.goto('http://127.0.0.1:'+server.address().port+'/',{waitUntil:'load'});await page.locator('#hubOverlay .hub-window[data-simple-hub="true"]').waitFor();
 await page.evaluate(async()=>{(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/project-hub.js'):import('/js/core/project-hub.js'))).createProject('Terrain à la souris','2d')});if(await page.locator('#hubOverlay').isVisible())await page.locator('#hubClose').click();
 await page.evaluate(async()=>{const {state,notify}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js')),{replaceEntities}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/scene-commands.js'):import('/js/core/scene-commands.js'));replaceEntities([],'test');state.nextId=1;state.selected=[];Object.assign(state.camera,{x:0,y:0,zoom:1});notify()});
 // What the scene holds, and where things are on screen.
 const look=()=>page.evaluate(async()=>{const {state}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js')),map=state.entities.find(o=>o.tilemap2d),canvas=document.getElementById('canvas'),r=canvas.getBoundingClientRect();
  return {camera:{...state.camera},rect:{x:r.left,y:r.top,w:r.width,h:r.height},client:[canvas.clientWidth,canvas.clientHeight],dpr:canvas.width/canvas.clientWidth,map:map&&{x:map.x,y:map.y,size:map.tilemap2d.tileSize,cells:{...map.tilemap2d.cells},terrains:(map.tilemap2d.terrains||[]).map(t=>t.name),atlas:map.tilemap2d.atlas?[map.tilemap2d.atlas.columns,map.tilemap2d.atlas.rows]:null},objects:state.entities.length,selected:[...state.selected]}});
 const cells=async()=>(await look()).map.cells;
 const point=async(col,row)=>{const s=await look(),c=s.camera,m=s.map;return {x:s.rect.x+((m.x+(col+.5)*m.size)*c.zoom+c.x)*s.rect.w/s.client[0],y:s.rect.y+((m.y+(row+.5)*m.size)*c.zoom+c.y)*s.rect.h/s.client[1]}};
 const drag=async(from,to=from)=>{const a=await point(...from),b=await point(...to);await page.mouse.move(a.x,a.y);await page.mouse.down();if(to!==from){await page.mouse.move((a.x+b.x)/2,(a.y+b.y)/2,{steps:4});await page.mouse.move(b.x,b.y,{steps:4})}await page.mouse.up();await page.waitForTimeout(120)};
 // The colour drawn at the centre of a cell and 9 px above (the grass tiles are green on top, brown below).
 const pixels=(col,row)=>page.evaluate(async({col,row})=>{const {state}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js')),map=state.entities.find(o=>o.tilemap2d),canvas=document.getElementById('canvas'),c=state.camera,dpr=canvas.width/canvas.clientWidth,g=canvas.getContext('2d'),size=map.tilemap2d.tileSize;
  const at=(x,y)=>[...g.getImageData(Math.round((x*c.zoom+c.x)*dpr),Math.round((y*c.zoom+c.y)*dpr),1,1).data].slice(0,3);return {centre:at(map.x+(col+.5)*size,map.y+(row+.5)*size),top:at(map.x+(col+.5)*size,map.y+row*size+4)}},{col,row});
 const bar=page.locator('#tileMapContent'),palette=bar.locator('select[title="Palette de tuiles"]'),tool=bar.locator('select[aria-label="Outil de peinture Tilemap"]');

 // ---- The tab, the Tilemap, the example terrain.
 await page.locator('#tileMapTab').click();await bar.getByRole('button',{name:'＋ Tilemap',exact:true}).click();
 let s=await look();assert.equal(s.objects,1);assert.deepEqual(s.selected,[1],'the new Tilemap is selected');assert.equal(await bar.getByRole('button',{name:'Peinture : active',exact:true}).count(),1,'painting is on at once');
 assert.equal(await bar.getByRole('button',{name:'− Terrain',exact:true}).isDisabled(),true,'nothing to remove yet');
 await bar.getByRole('button',{name:'Terrain herbe (exemple)',exact:true}).click();await waitForBrowserCondition(page,async()=>!!(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'))).state.entities[0]?.tilemap2d?.terrains?.length,null,{timeout:15000});
 s=await look();assert.deepEqual(s.map.terrains,['Herbe']);assert.deepEqual(s.map.atlas,[4,1]);assert.equal(await palette.inputValue(),'terrain:0','the palette is on the new terrain');
 assert.match(await palette.locator('option:checked').textContent(),/Terrain · Herbe/);assert.equal(await bar.locator('.wb2d-palette [data-terrain]').count(),1,'the terrain has its button in the palette');
 checks.push('TileMap tab: a Tilemap is created and selected, the example terrain is added and chosen');

 // ---- Brush: a stroke of four cells, then one click on a lone cell.
 await drag([2,2],[5,2]);assert.deepEqual(await cells(),{'2,2':'atlas:0','3,2':'atlas:1','4,2':'atlas:1','5,2':'atlas:2'},'brush: left end, two middles, right end');
 await drag([8,2]);assert.equal((await cells())['8,2'],'atlas:1','a lone cell takes the middle tile');
 // The stroke goes on: one more cell on the right, and the old right end becomes a middle.
 await drag([6,2]);let c=await cells();assert.deepEqual([c['5,2'],c['6,2']],['atlas:1','atlas:2'],'the neighbours re-pick their tile');
 await page.waitForTimeout(400);const drawn=await pixels(3,2),empty=await pixels(3,5);
 assert.ok(drawn.top[1]>drawn.top[0]&&drawn.top[1]>drawn.top[2],'the top of a painted cell is grass green: '+drawn.top);assert.notDeepEqual(drawn.centre,empty.centre,'a painted cell is not the empty background');
 checks.push('brush with the mouse: ends and middles choose themselves, and re-pick when a neighbour arrives');await shot(page,'brush');

 // ---- Rectangle: two columns, three rows. Only the top row has no terrain above.
 await tool.selectOption('rectangle');await drag([10,5],[11,7]);c=await cells();
 assert.deepEqual([c['10,5'],c['11,5'],c['10,6'],c['11,6'],c['10,7'],c['11,7']],['atlas:0','atlas:2','atlas:3','atlas:3','atlas:3','atlas:3'],'rectangle: a top row with its ends, the filling tile below');
 // ---- Line.
 await tool.selectOption('line');await drag([2,9],[6,9]);c=await cells();assert.deepEqual([2,3,4,5,6].map(col=>c[col+',9']),['atlas:0','atlas:1','atlas:1','atlas:1','atlas:2'],'line: one straight platform');
 checks.push('rectangle and line with the mouse');

 // ---- Filling: with a plain tile chosen, one click on the line replaces the whole terrain zone.
 await tool.selectOption('fill');await palette.selectOption('earth');await drag([4,9]);c=await cells();
 assert.deepEqual([2,3,4,5,6].map(col=>c[col+',9']),Array(5).fill('earth'),'filling treats the five terrain cells as one zone');assert.equal(c['10,6'],'atlas:3','and stops at its edge');
 checks.push('filling: a terrain is one zone');

 // ---- Eraser: a middle cell goes, the two halves close their ends.
 await tool.selectOption('brush');await palette.selectOption('erase');await drag([4,2]);c=await cells();
 assert.equal('4,2' in c,false,'the cell is erased');assert.deepEqual([c['2,2'],c['3,2'],c['5,2'],c['6,2']],['atlas:0','atlas:2','atlas:0','atlas:2'],'each half is a platform with two ends');
 await page.waitForTimeout(300);assert.deepEqual((await pixels(4,2)).centre,empty.centre,'the erased cell shows the background again');
 checks.push('eraser: the neighbours close their ends');

 // ---- Undo and redo, from the keyboard.
 const erased=JSON.stringify(c);await page.locator('#hierarchyPanel, #hierarchy').first().click({position:{x:60,y:8}}).catch(()=>{});await page.evaluate(()=>document.activeElement?.blur?.());
 await page.keyboard.press('Control+z');await page.waitForTimeout(300);c=await cells();assert.deepEqual([c['3,2'],c['4,2'],c['5,2']],['atlas:1','atlas:1','atlas:1'],'Ctrl+Z brings the cell back, and the neighbours with it');
 await page.keyboard.press('Control+y');await page.waitForTimeout(300);assert.equal(JSON.stringify(await cells()),erased,'Ctrl+Y erases it again');
 await page.keyboard.press('Control+z');await page.keyboard.press('Control+z');await page.waitForTimeout(300);c=await cells();assert.deepEqual([2,3,4,5,6].map(col=>c[col+',9']),['atlas:0','atlas:1','atlas:1','atlas:1','atlas:2'],'a second Ctrl+Z takes the filling back: one stroke, one step');
 await page.keyboard.press('Control+y');await page.keyboard.press('Control+y');await page.waitForTimeout(300);assert.equal(JSON.stringify(await cells()),erased);
 checks.push('Ctrl+Z / Ctrl+Y: one stroke is one step');

 // ---- The project is saved, the page reloaded, the project reopened.
 const saved=await page.evaluate(async()=>{const {saveProject}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/project-hub.js'):import('/js/core/project-hub.js'));const {state}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'));return {ok:saveProject(),scene:JSON.stringify(state.entities)}});assert.equal(saved.ok,true);
 await page.reload({waitUntil:'load'});await page.getByRole('button',{name:'Terrain à la souris',exact:true}).click();await page.locator('#hubOverlay').waitFor({state:'hidden'});
 assert.equal(await page.evaluate(async()=>JSON.stringify((await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'))).state.entities)),saved.scene,'the reopened project has the same Tilemap: atlas, terrain and cells');
 // The reopened Tilemap is painted again at once: the terrain is still a terrain.
 await page.locator('#tileMapTab').click();await page.locator('.unity-hierarchy-row').first().click();await bar.getByRole('button',{name:'Peindre',exact:true}).click();
 assert.equal(await palette.locator('option[value="terrain:0"]').count(),1,'the terrain is offered again');
 // Chosen this time by its button in the palette.
 await bar.locator('.wb2d-palette [data-terrain]').click();assert.equal(await palette.inputValue(),'terrain:0');await drag([14,2],[16,2]);c=await cells();assert.deepEqual([c['14,2'],c['15,2'],c['16,2']],['atlas:0','atlas:1','atlas:2'],'painting goes on after reopening');
 checks.push('saved, reloaded, reopened: same cells, and the terrain still connects');

 // ---- Play: the tiles of the example terrain are solid, a body falls on the platform and stays there.
 const body=await page.evaluate(async()=>{const {state,notify}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js')),{createSceneItem}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/editor-create-catalog.js'):import('/js/core/editor-create-catalog.js'));createSceneItem('physics-2d');const o=state.entities.at(-1);Object.assign(o,{x:2*32+8,y:-40,w:20,h:20});notify();return {id:o.id,w:o.w,h:o.h}});
 const authored=await page.evaluate(async()=>JSON.stringify((await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'))).state.entities));
 await page.locator('#play').click();await waitForBrowserCondition(page,async id=>{const {state}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js')),o=state.entities.find(o=>o.id===id);return state.playing&&o&&o.y>0&&Math.abs(o.rigidbody2d?.vy||0)<1},body.id,{timeout:20000});
 const rest=await page.evaluate(async id=>{const o=(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'))).state.entities.find(o=>o.id===id);return {y:o.y,bottom:o.y+o.h}},body.id);
 assert.ok(Math.abs(rest.bottom-2*32)<2,'the body rests on top of row 2 (y = 64): '+JSON.stringify(rest));
 assert.equal(await page.locator('#tileMapTab').isHidden(),true,'the TileMap tab is put away during Play');await shot(page,'play');
 await page.locator('#play').click();await waitForBrowserCondition(page,async()=>!(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'))).state.playing,null,{timeout:15000});await page.waitForTimeout(300);
 assert.equal(await page.evaluate(async()=>JSON.stringify((await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'))).state.entities)),authored,'Stop restores the scene');
 checks.push('Play: a body lands on the painted platform; Stop restores the scene');

 assert.deepEqual(errors,[],'no page error');
 console.log('tilemap with the mouse ·',checks.length,'checks');console.log(JSON.stringify(checks,null,1));
}finally{await browser?.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve))}
