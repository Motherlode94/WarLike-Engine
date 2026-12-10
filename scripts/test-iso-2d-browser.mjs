// Isometric 2D, lot A, in a real browser (Chromium):
//  ISO.02 / 04  a sprite created on the isometric map stands on its diamond; dragged with the mouse with
//               Snap on, it lands on the centre of the diamond under it; the selected object shows its diamond.
//  ISO.05       depth: a magenta sprite behind a wall block is hidden by the block, in front of it it is drawn.
//  ISO.06 / 07 / 12  Play: a WarScript walks the sprite with IsoGrid.FindPath round the wall line through its
//               gap; a Rigidbody 2D pushed into the wall stops against its diamonds. Stop restores the scene.
//  ISO.13       the exported Web game gives the same path and the same stop.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import {exportScene,serve,launch,play,until} from './ws-export-browser.mjs';

const root=path.resolve(import.meta.dirname,'..'),output=path.join(root,'.validation-tools/iso-2d');
await mkdir(output,{recursive:true});
const checks=[],errors=[],report={test:'iso-2d-browser',result:'FAIL',checks,errors};
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.wasm':'application/wasm','.svg':'image/svg+xml','.glb':'model/gltf-binary','.jpg':'image/jpeg','.webp':'image/webp'};
const editorServer=createServer(async(req,res)=>{
 const pathname=decodeURIComponent(new URL(req.url,'http://local').pathname),file=path.resolve(root,'.'+pathname);
 if(file!==root&&!file.startsWith(root+path.sep)){res.writeHead(403).end();return}
 const target=path.extname(file)?file:path.join(file,'index.html');
 let fileBody;try{fileBody=await readFile(target)}catch{res.writeHead(404).end();return}res.writeHead(200,{'Content-Type':mime[path.extname(target)]||'application/octet-stream'});res.end(fileBody)
});
await new Promise(done=>editorServer.listen(0,'127.0.0.1',done));
const load=module=>`(globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/${module}'):import('/js/${module}'))`;
// 12 × 12 isometric grass map, a wall line on row 6 with a gap at column 9 (painted look: raised wall blocks).
const tilemap=()=>{const cells={};for(let c=0;c<12;c++)for(let r=0;r<12;r++)cells[c+','+r]=r===6&&c!==9?'wall':'grass';
 return {id:1,name:'Carte iso',type:'tilemap',x:0,y:0,w:24*32,h:24*16,color:'#6e8194',visible:true,solid2d:false,collision3d:false,tilemap2d:{tileSize:32,columns:12,rows:12,cells,visible:true,layout:'isometric',look2d:{schema:'warlike.tilemap.look.v1',enabled:true,view:'iso',seed:2}}}};
const walker=`using UnityEngine;
public class IsoWalker : MonoBehaviour {
    public float speed = 3f; public int reached; public int onWall; public string facing = "";
    Vector2[] path; int next = 1;
    void Start() {
        Vector2 start = IsoGrid.CellToWorld(new Vector2(3, 3));
        transform.position = start;
        path = IsoGrid.FindPath(start, IsoGrid.CellToWorld(new Vector2(3, 9)));
    }
    void Update() {
        if (path == null || next >= path.Length) { reached = 1; return; }
        Vector2 here = transform.position;
        Vector2 target = path[next];
        Vector2 step = Vector2.MoveTowards(here, target, speed * Time.deltaTime);
        // Facing towards the next point (a one-frame step can be shorter than Direction's dead zone
        // when the frame rate is high, which left the facing empty on fast CI runners).
        string toward = IsoGrid.Direction(new Vector2(target.x - here.x, target.y - here.y), 8);
        if (toward != "") facing = toward;
        transform.position = step;
        if (!IsoGrid.IsWalkable(step)) onWall++;
        if (Vector2.Distance(step, target) < 0.01f) next++;
    }
}`;
const pusher=`using UnityEngine;
public class Pusher : MonoBehaviour {
    Rigidbody2D rb;
    void Start() { rb = GetComponent<Rigidbody2D>(); }
    void FixedUpdate() { rb.velocity = IsoGrid.Move(new Vector2(1, 1), 8) * 2f; }
}`;
const sceneState=new Function(`return (async()=>{const [{state},iso]=await Promise.all([${load('core/state.js')},${load('core/isometric-2d.js')}]);
 const out={};for(const o of state.entities){if(o.tilemap2d)continue;const f=iso.foot2d(o),hit=iso.isoCellAt2d(state.entities,f.x,f.y);out[o.name]={x:o.x,y:o.y,cell:hit?[hit.col,hit.row]:null,foot:[f.x,f.y],center:hit?[hit.center.x,hit.center.y]:null,fields:o.warScripts?.[0]?.runtime?.fields||null}}return out})()`);
let browser,game;
try{
 browser=await launch();
 const context=await browser.newContext({viewport:{width:1440,height:960}}),page=await context.newPage();page.setDefaultTimeout(120000);
 page.on('pageerror',e=>errors.push('editor: '+e.message));page.on('dialog',d=>d.accept());
 page.on('console',m=>{if(m.type()==='error'&&!/404|Failed to load resource/.test(m.text()))errors.push('console: '+m.text().slice(0,200))});
 await page.goto('http://127.0.0.1:'+editorServer.address().port,{waitUntil:'load'});
 await page.locator('body.reference-engine').waitFor();
 await page.evaluate(new Function('map',`return (async()=>{const [{createProject},{state,notify}]=await Promise.all([${load('core/project-hub.js')},${load('core/state.js')}]);
  createProject('Iso 2D','2d');state.entities.splice(0,state.entities.length,map);state.nextId=10;state.selected=[];const c=state.camera,cv=document.getElementById('canvas');c.zoom=1.2;c.x=cv.clientWidth/2-12*32*1.2;c.y=cv.clientHeight/2-12*16*1.2;notify()})()`),tilemap());
 if(await page.locator('#hubOverlay').isVisible())await page.locator('#hubClose').click();
 // ---- ISO.02 / 04: created on the map, dragged with Snap -------------------------------------------------------
 const created=await page.evaluate(new Function(`return (async()=>{const [{state,notify},{createSceneItem},iso,look]=await Promise.all([${load('core/state.js')},${load('core/editor-create-catalog.js')},${load('core/isometric-2d.js')},${load('core/gaia-2d-look.js')}]);
  createSceneItem('sprite-2d');const o=state.entities.at(-1);const map=state.entities[0],p=look.cellCenter2d(map.tilemap2d,0,0,4,8);Object.assign(o,{name:'Héros',x:p.x-12+5,y:p.y-40+3,w:24,h:40,color:'#ff00ff'});
  const cell=iso.placeOnIso2d(o,state.entities);state.selected=[o.id];notify();return {id:o.id,cell:[cell.col,cell.row]}})()`));
 assert.deepEqual(created.cell,[4,8]);
 let s=await page.evaluate(sceneState);assert.deepEqual(s['Héros'].foot,s['Héros'].center,'the foot stands on the centre of its diamond');
 await page.locator('#snapEnabled').check();
 const screen=new Function('p',`return (async()=>{const {state}=await ${load('core/state.js')};const canvas=document.getElementById('canvas'),r=canvas.getBoundingClientRect(),c=state.camera,k=r.width/canvas.clientWidth;return {x:r.left+(p[0]*c.zoom+c.x)*k,y:r.top+(p[1]*c.zoom+c.y)*k}})()`);
 const grab=await page.evaluate(screen,[s['Héros'].x+12,s['Héros'].y+20]);
 const goal=await page.evaluate(new Function(`return (async()=>{const [{state},look]=await Promise.all([${load('core/state.js')},${load('core/gaia-2d-look.js')}]);const p=look.cellCenter2d(state.entities[0].tilemap2d,0,0,7,8);return [p.x+9,p.y-20+6]})()`));
 const drop=await page.evaluate(screen,goal);
 await page.mouse.move(grab.x,grab.y);await page.mouse.down();await page.mouse.move((grab.x+drop.x)/2,(grab.y+drop.y)/2,{steps:5});await page.mouse.move(drop.x,drop.y,{steps:5});await page.mouse.up();
 s=await page.evaluate(sceneState);
 assert.deepEqual(s['Héros'].cell,[7,8],'dragged onto cell 7,8: '+JSON.stringify(s['Héros']));assert.deepEqual(s['Héros'].foot,s['Héros'].center,'snapped to the centre of the diamond');
 await page.waitForTimeout(400);
 const yellow=await page.evaluate(new Function('p',`return (async()=>{const {state}=await ${load('core/state.js')};const canvas=document.getElementById('canvas'),g=canvas.getContext('2d'),c=state.camera,dpr=canvas.width/canvas.clientWidth;return [...g.getImageData(Math.round(((p[0]+30.5)*c.zoom+c.x)*dpr),Math.round((p[1]*c.zoom+c.y)*dpr),1,1).data].slice(0,3)})()`),s['Héros'].center);
 assert(yellow[0]>150&&yellow[1]>120&&yellow[2]<140,'the selected object shows its diamond: '+yellow);
 checks.push('ISO.02/04: created on its diamond, dragged with Snap onto cell 7,8, selection diamond drawn');
 // ---- ISO.05: depth against a wall block ------------------------------------------------------------------------
 const pixelAt=new Function('p',`return (async()=>{const {state}=await ${load('core/state.js')};const canvas=document.getElementById('canvas'),g=canvas.getContext('2d'),c=state.camera,dpr=canvas.width/canvas.clientWidth;return [...g.getImageData(Math.round((p[0]*c.zoom+c.x)*dpr),Math.round((p[1]*c.zoom+c.y)*dpr),1,1).data].slice(0,3)})()`);
 const moveTo=new Function('cell',`return (async()=>{const [{state,notify},look]=await Promise.all([${load('core/state.js')},${load('core/gaia-2d-look.js')}]);const o=state.entities.find(e=>e.name==='Héros'),p=look.cellCenter2d(state.entities[0].tilemap2d,0,0,cell[0],cell[1]);o.x=Math.round(p.x-12);o.y=Math.round(p.y-40);state.selected=[];notify();return [p.x,p.y-6]})()`);
 const behind=await page.evaluate(moveTo,[4,5]);await page.waitForTimeout(400);
 const hidden=await page.evaluate(pixelAt,[behind[0],behind[1]+12]);
 const inFront=await page.evaluate(moveTo,[4,7]);await page.waitForTimeout(400);
 const shown=await page.evaluate(pixelAt,[inFront[0],inFront[1]]);
 const magenta=p=>p[0]>200&&p[2]>200&&p[1]<80;
 assert(!magenta(hidden),'behind the wall block, its feet are hidden: '+hidden);assert(magenta(shown),'in front of the wall it is drawn: '+shown);
 await page.screenshot({path:path.join(output,'depth.png')});
 checks.push('ISO.05: behind the wall the sprite is hidden ('+hidden+'), in front it is drawn ('+shown+')');
 // ---- ISO.06 / 07 / 12: Play ---------------------------------------------------------------------------------------
 await page.evaluate(new Function('sources',`return (async()=>{const [{state,notify},{gameProject}]=await Promise.all([${load('core/state.js')},${load('core/game-project.js')}]);
  gameProject.scripts=[...(gameProject.scripts||[]).filter(s=>!['iso-walker','pusher'].includes(s.id)),{id:'iso-walker',name:'IsoWalker.wls',language:'warscript',source:sources[0]},{id:'pusher',name:'Pusher.wls',language:'warscript',source:sources[1]}];
  const o=state.entities.find(e=>e.name==='Héros');o.warScripts=[{scriptId:'iso-walker',name:'IsoWalker.wls',enabled:true,values:{},unityAxes:true}];
  // Pivot at the feet (Unity: Bottom), as isometric characters are set up: transform.position is the foot.
  o.spriteRenderer2d={...(o.spriteRenderer2d||{}),pivotX:.5,pivotY:1};
  const {createSceneItem}=await ${load('core/editor-create-catalog.js')};createSceneItem('physics-2d');const b=state.entities.at(-1);const look=await ${load('core/gaia-2d-look.js')};const p=look.cellCenter2d(state.entities[0].tilemap2d,0,0,5,8);
  Object.assign(b,{name:'Caisse',x:Math.round(p.x-8),y:Math.round(p.y-8),w:16,h:16,warScripts:[{scriptId:'pusher',name:'Pusher.wls',enabled:true,values:{},unityAxes:true}]});b.rigidbody2d={...b.rigidbody2d,gravityScale:0};notify()})()`),[walker,pusher]);
 const authored=await page.evaluate(sceneState);
 await page.locator('#play').click();
 const allow=page.locator('#scriptTrustAllow');if(await allow.isVisible({timeout:1500}).catch(()=>false))await allow.click();
 const done=await until(page,new Function(`return (async()=>{const s=await (${sceneState.toString()})();return s['Héros'].fields?.reached===1?s:null})()`),null,{timeout:90000});
 assert.deepEqual(done['Héros'].cell,[3,9],'the walker reached cell 3,9 beyond the wall');assert.equal(done['Héros'].fields.onWall,0,'never on a wall');
 assert(done['Héros'].fields.facing,'a facing direction');
 await page.waitForTimeout(1500);
 const crate=(await page.evaluate(sceneState))['Caisse'];
 assert(crate.cell&&crate.cell[1]>=7,'the crate pushed north-east is stopped by the wall line (cell '+crate.cell+')');
 checks.push('Play: IsoGrid.FindPath walk from 3,3 to 3,9 through the gap (facing '+done['Héros'].fields.facing+'), crate stopped at cell '+crate.cell);
 await page.locator('#play').click();
 await until(page,new Function(`return (async()=>{const {state}=await ${load('core/state.js')};return !state.playing})()`));
 const restored=await page.evaluate(sceneState);assert.deepEqual([restored['Héros'].x,restored['Héros'].y,restored['Caisse'].x,restored['Caisse'].y],[authored['Héros'].x,authored['Héros'].y,authored['Caisse'].x,authored['Caisse'].y]);
 checks.push('Stop restores the scene');
 // ---- ISO.13: export ----------------------------------------------------------------------------------------------
 const entities=await page.evaluate(new Function(`return (async()=>{const {state}=await ${load('core/state.js')};return JSON.parse(JSON.stringify(state.entities))})()`));
 const scripts=await page.evaluate(new Function(`return (async()=>{const {gameProject}=await ${load('core/game-project.js')};return JSON.parse(JSON.stringify(gameProject.scripts))})()`));
 // The exported game reads each script's source from the object that uses it.
 for(const o of entities)for(const w of o.warScripts||[])w.source=scripts.find(x=>x.id===w.scriptId)?.source;
 const folder=await exportScene({entities,mode:'2d',id:'iso-2d',title:'Iso 2D',camera:{x:300,y:100,zoom:1}});
 game=await serve(folder);
 const gameErrors=[];let gamePage;try{gamePage=await play(context,game.origin,{errors:gameErrors})}catch(error){errors.push(...gameErrors.map(e=>'game: '+e));const pages=context.pages(),last=pages[pages.length-1];report.gameSession=await last.evaluate(async()=>{const m=await globalThis.__WARLIKE_IMPORT__?.('js/core/runtime-session.js');return {session:m?JSON.parse(JSON.stringify(m.runtimeSession)):null,body:document.body.innerText.slice(0,600)}}).catch(e=>String(e));throw error}
 const exported=await until(gamePage,async()=>{const [{state},iso]=await Promise.all([globalThis.__WARLIKE_IMPORT__('js/core/state.js'),globalThis.__WARLIKE_IMPORT__('js/core/isometric-2d.js')]);const o=state.entities.find(e=>e.name==='Héros'),f=o.warScripts?.[0]?.runtime?.fields;if(f?.reached!==1)return null;const p=iso.foot2d(o),hit=iso.isoCellAt2d(state.entities,p.x,p.y);return {cell:[hit.col,hit.row],onWall:f.onWall}},null,{timeout:90000});
 assert.deepEqual(exported,{cell:[3,9],onWall:0});
 await gamePage.screenshot({path:path.join(output,'exported-game.png')});
 assert.deepEqual(gameErrors,[]);
 checks.push('exported game: same walk to 3,9, never on a wall');
 assert.deepEqual(errors,[]);
 report.result='PASS';
}catch(error){report.failure=String(error.stack||error);throw error}
finally{
 await writeFile(path.join(output,'report.json'),JSON.stringify(report,null,2));
 console.log(JSON.stringify(report,null,1));
 await browser?.close();game?.server.close();editorServer.closeAllConnections();editorServer.close();
}
