// AN.2D.03 browser acceptance (Playwright + Chrome): Socket Editor. In SpriteFrames (the sprite Animation
// Editor) create a socket, switch the Scene view to socket editing, drag the point and turn its handle with
// the mouse on one frame, hide it on another, rename it (the attached GameObject keeps following), undo,
// then Play: the attached object follows the edited points; Stop restores the editor state.
// Usage: node scripts/test-sprite-socket-editor-browser.mjs [engine root] (WARLIKE_CHROMIUM = a Chrome binary).
import {createServer} from 'node:http';import {readFile,stat,mkdir} from 'node:fs/promises';import path from 'node:path';import {chromium} from 'playwright';import assert from 'node:assert/strict';
const root=path.resolve(process.argv[2]||'.'),out=path.join(root,'.validation-tools/sprite-socket-editor');await mkdir(out,{recursive:true});
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.wasm':'application/wasm','.png':'image/png','.svg':'image/svg+xml'};
const server=createServer(async(req,res)=>{try{let f=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://x').pathname));if((await stat(f)).isDirectory())f=path.join(f,'index.html');res.writeHead(200,{'content-type':mime[path.extname(f)]||'application/octet-stream'});res.end(await readFile(f))}catch{res.writeHead(404);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
const b=await chromium.launch({executablePath:process.env.WARLIKE_CHROMIUM||undefined,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader']});const page=await (await b.newContext({viewport:{width:1400,height:900}})).newPage();
const errs=[];page.on('pageerror',e=>errs.push(e.message));page.on('console',m=>{if(m.type()==='error'&&!/404|Failed to load/.test(m.text()))errs.push(m.text())});page.on('dialog',d=>d.accept());
await page.goto(origin+'/',{waitUntil:'load'});await page.locator('#hubOverlay .hub-window').first().waitFor();
const I=p=>`(globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('${p}'):import('${p}'))`;
const st=code=>page.evaluate(`(async()=>{const {state,notify}=await ${I('/js/core/state.js')};${code}})()`);
await page.evaluate(`(async()=>{(await ${I('/js/core/project-hub.js')}).createProject('Socket Editor','2d')})()`);if(await page.locator('#hubOverlay').isVisible())await page.locator('#hubClose').click().catch(()=>{});
await page.waitForTimeout(1200);
// A 4-frame sheet drawn in the page (one colour per frame), and a torch that will follow the socket.
await st(`const A=await ${I('/js/core/animated-sprites.js')};const c=document.createElement('canvas');c.width=256;c.height=64;const g=c.getContext('2d');['#c04040','#40c040','#4040c0','#c0c040'].forEach((col,i)=>{g.fillStyle=col;g.fillRect(i*64+8,8,48,48)});
 const json={schema:'warlike.animated.sprites.v1',image:'s.png',cell:{width:64,height:64},spriteAnimation2d:{clips:[{name:'walk',fps:4,loop:true,grid:{columns:4,rows:1,sequence:[0,1,2,3]}}],activeClip:'walk'}};
 state.entities.length=0;const hero={...A.animatedSpriteObject({json,dataUrl:c.toDataURL(),id:state.nextId++}),name:'Hero',x:300,y:200,w:192,h:192};state.entities.push(hero);
 state.entities.push({id:state.nextId++,name:'Torch',type:'object',x:0,y:0,w:16,h:16,color:'#ffffff'});
 state.selected=[hero.id];state.camera.x=0;state.camera.y=0;state.camera.zoom=1;notify()`);
await page.locator('#spriteFramesTab').click();await page.waitForTimeout(300);
const panel=page.locator('[data-sprite-sockets]');await panel.waitFor();
await panel.getByLabel('Nom du socket').fill('hand');await panel.getByRole('button',{name:'＋ Socket'}).click();
assert.deepEqual(await st(`return Object.keys(state.entities[0].spriteAnimation2d.sockets)`),['hand']);
await page.locator('[data-socket-edit-toggle]').click();
await page.getByRole('button',{name:'Frame 1',exact:true}).click();await page.waitForTimeout(200);
// Scene point → page pixel (2D canvas, editor camera)
const toPage=async(x,y)=>page.evaluate(async([x,y,I])=>{const {state}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__(I):import(I));const c=[...document.querySelectorAll('canvas')].find(c=>c.width>400&&c.offsetParent&&c.getContext('2d'));const r=c.getBoundingClientRect(),cam=state.camera;return [r.left+x*cam.zoom+cam.x,r.top+y*cam.zoom+cam.y]},[x,y,'/js/core/state.js']);
const drag=async(from,to)=>{const a=await toPage(...from),z=await toPage(...to);await page.mouse.move(...a);await page.mouse.down();await page.mouse.move((a[0]+z[0])/2,(a[1]+z[1])/2,{steps:4});await page.mouse.move(...z,{steps:4});await page.mouse.up();await page.waitForTimeout(150)};
// the point starts at the cell centre: scene (300+96, 200+96); move it to the cell's (48,16) → scene (300+144, 200+48)
await drag([396,296],[444,248]);
let walk=await st(`return state.entities[0].spriteAnimation2d.sockets.hand.walk`);
// a sheet imported without sockets measures its points in object pixels (192 × 192 here)
assert.deepEqual(walk[1],{x:144,y:48,angle:0},'dragged on frame 1');assert.deepEqual(walk[0],{x:96,y:96,angle:0},'frame 0 untouched');
assert.deepEqual(await st(`return [state.entities[0].x,state.entities[0].y]`),[300,200],'the object did not move');
// turn: the rotate handle is 26 px along the direction; drag it straight down → 90°
await drag([444+26,248],[444,248+60]);
walk=await st(`return state.entities[0].spriteAnimation2d.sockets.hand.walk`);assert.equal(walk[1].angle,90,'turned with the handle');
await page.screenshot({path:path.join(out,'socket-edit-frame1.png')});
// numeric field and visibility on frame 2
await page.getByRole('button',{name:'Frame 2',exact:true}).click();await page.waitForTimeout(200);
await panel.getByLabel('Socket X (px)').fill('10');await panel.getByLabel('Socket X (px)').press('Enter');await page.waitForTimeout(100);
assert.equal((await st(`return state.entities[0].spriteAnimation2d.sockets.hand.walk[2]`)).x,10);
await panel.getByLabel('Socket présent sur cette frame').uncheck();await page.waitForTimeout(100);
assert.equal(await st(`return state.entities[0].spriteAnimation2d.sockets.hand.walk[2]`),null,'hidden on frame 2');
// undo brings it back
await page.keyboard.press('Escape');await page.keyboard.press('Control+z');await page.waitForTimeout(200);
assert.equal((await st(`return state.entities[0].spriteAnimation2d.sockets.hand.walk[2]`))?.x,10,'undo restores the point');
// attach the torch, rename the socket: it keeps following
await st(`const t=state.entities.find(o=>o.name==='Torch');t.socket2d={enabled:true,targetId:state.entities[0].id,socket:'hand',offset:[0,0],rotationOffset:0,followRotation:true};notify()`);
await page.waitForTimeout(150);await panel.getByLabel('Nom du socket').fill('main');await panel.getByRole('button',{name:'Renommer'}).click();
assert.equal(await st(`return state.entities.find(o=>o.name==='Torch').socket2d.socket`),'main');
// frame 1 in the editor: the torch sits on the edited point
await page.getByRole('button',{name:'Frame 1',exact:true}).click();await page.waitForTimeout(300);
assert.deepEqual(await st(`const t=state.entities.find(o=>o.name==='Torch');return [t.x+8,t.y+8,t.rotation]`),[444,248,90]);
const before=await st(`return JSON.stringify(state.entities[0].spriteAnimation2d.sockets)`);
await page.locator('#play').click();await page.waitForTimeout(600);
const seen=new Set();for(let i=0;i<10;i++){seen.add(await st(`const t=state.entities.find(o=>o.name==='Torch');return t.x+','+t.y`));await page.waitForTimeout(110)}
await page.screenshot({path:path.join(out,'socket-play.png')});
assert.ok(seen.size>=2,'in Play the torch follows the animated point: '+[...seen].join(' | '));
await page.locator('#play').click();await page.waitForTimeout(400);
assert.equal(await st(`return JSON.stringify(state.entities[0].spriteAnimation2d.sockets)`),before,'Stop keeps the edited sockets');
assert.deepEqual(errs,[]);console.log('AN.2D.03 browser check passed',JSON.stringify([...seen]));
await b.close();server.close();
