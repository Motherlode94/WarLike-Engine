// Isometric 2D heights and see-through walls, lot C, in a real browser (Chromium):
//  ISO.09  the tile editor's « Hauteur + » and « Escalier » tools, used with the mouse, raise a plateau and
//          put a stair; raised cells are drawn as columns (top higher, side faces). A sprite dragged with
//          Snap onto the plateau's top stands on it and is drawn lifted.
//  ISO.10  « Murs transparents devant le joueur »: a tall wall in front of the selected hero is drawn
//          see-through (the hero shows through), and opaque with the option off.
//  Play    a WarScript walks from the ground to the plateau with IsoGrid.FindPath, up the stair; a
//          Rigidbody 2D pushed into the cliff stays on the ground. Stop restores the scene; save, reload
//          and reopen keep the heights.
//  ISO.13  the exported Web game: the same walk up the stair.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import {exportScene,serve,launch,play,until} from './ws-export-browser.mjs';

const root=path.resolve(import.meta.dirname,'..'),output=path.join(root,'.validation-tools/iso-heights');
await mkdir(output,{recursive:true});
const checks=[],errors=[],report={test:'iso-heights-browser',result:'FAIL',checks,errors};
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.wasm':'application/wasm','.svg':'image/svg+xml','.glb':'model/gltf-binary','.jpg':'image/jpeg','.webp':'image/webp'};
const editorServer=createServer(async(req,res)=>{
 const pathname=decodeURIComponent(new URL(req.url,'http://local').pathname),file=path.resolve(root,'.'+pathname);
 if(file!==root&&!file.startsWith(root+path.sep)){res.writeHead(403).end();return}
 const target=path.extname(file)?file:path.join(file,'index.html');
 try{res.writeHead(200,{'Content-Type':mime[path.extname(target)]||'application/octet-stream'});res.end(await readFile(target))}catch{res.writeHead(404).end()}
});
await new Promise(done=>editorServer.listen(0,'127.0.0.1',done));
const load=module=>`(globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/${module}'):import('/js/${module}'))`;
// 12 × 12 isometric grass map (flat colours: exact pixels).
const tilemap=()=>{const cells={};for(let c=0;c<12;c++)for(let r=0;r<12;r++)cells[c+','+r]='grass';
 return {id:1,name:'Carte iso',type:'tilemap',x:0,y:0,w:24*32,h:24*16,color:'#6e8194',visible:true,solid2d:false,collision3d:false,tilemap2d:{tileSize:32,columns:12,rows:12,cells,visible:true,layout:'isometric'}}};
const walker=`using UnityEngine;
public class Climber : MonoBehaviour {
    public float speed = 3f; public int reached; public float height; public float highest; public int steps;
    Vector2[] path; int next = 1;
    void Start() {
        Vector2 start = IsoGrid.CellToWorld(new Vector2(2, 6));
        transform.position = start;
        path = IsoGrid.FindPath(start, IsoGrid.CellToWorld(new Vector2(9, 4)));
        steps = path.Length;
    }
    void Update() {
        height = IsoGrid.HeightAt(transform.position);
        if (height > highest) highest = height;
        if (path == null || next >= path.Length) { reached = 1; return; }
        transform.position = Vector2.MoveTowards(transform.position, path[next], speed * Time.deltaTime);
        if (Vector2.Distance(transform.position, path[next]) < 0.01f) next++;
    }
}`;
const pusher=`using UnityEngine;
public class Pusher : MonoBehaviour {
    Rigidbody2D rb;
    void Start() { rb = GetComponent<Rigidbody2D>(); }
    void FixedUpdate() { rb.velocity = IsoGrid.Move(new Vector2(1, -1), 8) * 2f; }
}`;
const sceneState=new Function(`return (async()=>{const [{state},iso]=await Promise.all([${load('core/state.js')},${load('core/isometric-2d.js')}]);
 const out={map:{heights:state.entities[0].tilemap2d.heights||{},stairs:state.entities[0].tilemap2d.stairs||{}}};for(const o of state.entities){if(o.tilemap2d)continue;const f=iso.foot2d(o),hit=iso.isoCellAt2d(state.entities,f.x,f.y);out[o.name]={x:o.x,y:o.y,cell:hit?[hit.col,hit.row]:null,height:iso.isoHeightAt2d(state.entities,f.x,f.y),fields:o.warScripts?.[0]?.runtime?.fields||null}}return out})()`);

let browser,game;
try{
 browser=await launch();
 const context=await browser.newContext({viewport:{width:1440,height:960}}),page=await context.newPage();page.setDefaultTimeout(120000);
 page.on('pageerror',e=>errors.push('editor: '+e.message));page.on('dialog',d=>d.accept());
 page.on('console',m=>{if(m.type()==='error'&&!/404|Failed to load resource/.test(m.text()))errors.push('console: '+m.text().slice(0,200))});
 await page.goto('http://127.0.0.1:'+editorServer.address().port,{waitUntil:'load'});
 await page.locator('body.reference-engine').waitFor();
 await page.evaluate(new Function('map',`return (async()=>{const [{createProject},{state,notify}]=await Promise.all([${load('core/project-hub.js')},${load('core/state.js')}]);
  createProject('Iso hauteurs','2d');state.entities.splice(0,state.entities.length,map);state.nextId=10;state.selected=[1];const c=state.camera,cv=document.getElementById('canvas');c.zoom=1;c.x=Math.round(cv.clientWidth/2-12*32);c.y=Math.round(cv.clientHeight/2-12*16+40);notify()})()`),tilemap());
 if(await page.locator('#hubOverlay').isVisible())await page.locator('#hubClose').click();
 const screen=new Function('p',`return (async()=>{const {state}=await ${load('core/state.js')};const canvas=document.getElementById('canvas'),r=canvas.getBoundingClientRect(),c=state.camera,k=r.width/canvas.clientWidth;return {x:r.left+(p[0]*c.zoom+c.x)*k,y:r.top+(p[1]*c.zoom+c.y)*k}})()`);
 const pixelAt=new Function('p',`return (async()=>{const {state}=await ${load('core/state.js')};const canvas=document.getElementById('canvas'),g=canvas.getContext('2d'),c=state.camera,dpr=canvas.width/canvas.clientWidth;return [...g.getImageData(Math.round((p[0]*c.zoom+c.x)*dpr),Math.round((p[1]*c.zoom+c.y)*dpr),1,1).data].slice(0,3)})()`);
 const center=new Function('cell',`return (async()=>{const [{state},look]=await Promise.all([${load('core/state.js')},${load('core/gaia-2d-look.js')}]);const p=look.cellCenter2d(state.entities[0].tilemap2d,0,0,cell[0],cell[1]);return [p.x,p.y]})()`);

 // ---- ISO.09: the height tools of the tile editor, with the mouse ---------------------------------------------
 await page.locator('#tileMapTab').click();
 const toolbar=page.locator('.warlike-tilemap-toolbar'),bar=toolbar.locator('select[aria-label="Outil de peinture Tilemap"]');await bar.waitFor();
 await toolbar.getByRole('button',{name:/^Peindre/}).click();
 await bar.selectOption('raise');
 // Plateau: columns 7–11, every row (one stroke per row, from column 7 to 11).
 for(let r=0;r<12;r++){
  const a=await page.evaluate(screen,await page.evaluate(center,[7,r])),b=await page.evaluate(screen,await page.evaluate(center,[11,r]));
  await page.mouse.move(a.x,a.y);await page.mouse.down();await page.mouse.move(b.x,b.y,{steps:12});await page.mouse.up();
 }
 // Stair at 6,4 rising towards SE (column + 1).
 await bar.selectOption('stairs');await page.locator('[aria-label="Sens de montée de l’escalier"]').selectOption('SE');
 // (Aim a little above the centre: the raised 7,5 in front reaches up to it.)
 {const c=await page.evaluate(center,[6,4]);const p=await page.evaluate(screen,[c[0],c[1]-6]);await page.mouse.click(p.x,p.y)}
 // A tall wall (level 3) on row 9, columns 3–5: three raise strokes.
 await bar.selectOption('raise');
 for(let i=0;i<3;i++){
  // Each pass picks the top as drawn: aim at the current top of each cell.
  for(let c=3;c<=5;c++){const p0=await page.evaluate(center,[c,9]);const p=await page.evaluate(screen,[p0[0],p0[1]-16*i]);await page.mouse.click(p.x,p.y)}
 }
 await toolbar.getByRole('button',{name:/^Peinture/}).click();
 let s=await page.evaluate(sceneState);
 assert.equal(Object.keys(s.map.heights).filter(k=>+k.split(',')[0]>=7).length,60,'plateau of 5 × 12 cells: '+Object.keys(s.map.heights).length);
 assert.ok(Object.entries(s.map.heights).filter(([k])=>+k.split(',')[0]>=7).every(([,v])=>v===1));
 assert.deepEqual(s.map.stairs,{'6,4':'SE'});
 assert.deepEqual([3,4,5].map(c=>s.map.heights[c+',9']),[3,3,3],'wall of level 3');
 checks.push('ISO.09 editor: « Hauteur + » strokes raise a 5 × 12 plateau, « Escalier » puts 6,4 ↘, three passes raise a level-3 wall');
 // Drawing: the top of 9,6 is lifted by one level (16 px); under it, its side face is darker.
 await page.evaluate(new Function(`return (async()=>{const {state,notify}=await ${load('core/state.js')};state.selected=[];notify()})()`));await page.waitForTimeout(400);
 const c96=await page.evaluate(center,[9,6]);
 const flatCenter=await page.evaluate(center,[2,2]);
 // Recenter only if the comparison sample is outside the actual canvas.
 // A transparent out-of-bounds pixel is not a valid reference colour.
 const samples=[[c96[0],c96[1]-16],flatCenter];
 await page.evaluate(new Function('points',`return (async()=>{const {state,notify}=await ${load('core/state.js')};const cv=document.getElementById('canvas'),c=state.camera;
 const xs=points.map(p=>p[0]*c.zoom+c.x),ys=points.map(p=>p[1]*c.zoom+c.y);
 if(Math.min(...xs)<2||Math.max(...xs)>cv.clientWidth-2||Math.min(...ys)<2||Math.max(...ys)>cv.clientHeight-2){
 c.x=cv.clientWidth/2-(points[0][0]+points[1][0])*c.zoom/2;c.y=cv.clientHeight/2-(points[0][1]+points[1][1])*c.zoom/2;notify();}
 })()`),samples);
 await page.waitForFunction(new Function('points',`return (async()=>{const {state}=await ${load('core/state.js')};const cv=document.getElementById('canvas'),c=state.camera,g=cv.getContext('2d'),d=cv.width/cv.clientWidth;
 return points.every(p=>{const x=Math.round((p[0]*c.zoom+c.x)*d),y=Math.round((p[1]*c.zoom+c.y)*d);return x>=0&&y>=0&&x<cv.width&&y<cv.height&&g.getImageData(x,y,1,1).data[3]===255;});
 })()`),samples,{timeout:10000});
 const top=await page.evaluate(pixelAt,samples[0]),flatGrass=await page.evaluate(pixelAt,samples[1]);
 assert.deepEqual(top,flatGrass,'the raised top has the grass colour: '+top+' vs '+flatGrass);
 const c7=await page.evaluate(center,[7,11]),side=await page.evaluate(pixelAt,[c7[0]-12,c7[1]+3]);
 assert.ok(side[1]<flatGrass[1]-15,'a darker side face under the plateau edge: '+side);
 await page.screenshot({path:path.join(output,'heights-editor.png')});
 checks.push('ISO.09 drawing: plateau top lifted 16 px with the grass colour '+top+', side face darker '+side);

 // ---- ISO.09: a sprite dragged with Snap onto the plateau's top -----------------------------------------------
 const hero=await page.evaluate(new Function(`return (async()=>{const [{state,notify},{createSceneItem},look]=await Promise.all([${load('core/state.js')},${load('core/editor-create-catalog.js')},${load('core/gaia-2d-look.js')}]);
  createSceneItem('sprite-2d');const o=state.entities.at(-1);const p=look.cellCenter2d(state.entities[0].tilemap2d,0,0,4,8);Object.assign(o,{name:'Héros',x:p.x-12,y:p.y-40,w:24,h:40,color:'#ff00ff'});state.selected=[o.id];notify();return o.id})()`));
 await page.locator('#snapEnabled').check();
 s=await page.evaluate(sceneState);
 const grab=await page.evaluate(screen,[s['Héros'].x+12,s['Héros'].y+20]);
 const goal=await page.evaluate(center,[9,8]);const drop=await page.evaluate(screen,[goal[0]+4,goal[1]-16-20]);// aim at the drawn top (16 px up)
 await page.mouse.move(grab.x,grab.y);await page.mouse.down();await page.mouse.move((grab.x+drop.x)/2,(grab.y+drop.y)/2,{steps:6});await page.mouse.move(drop.x,drop.y,{steps:6});await page.mouse.up();
 s=await page.evaluate(sceneState);
 assert.deepEqual(s['Héros'].cell,[9,8],'dropped on the plateau cell: '+JSON.stringify(s['Héros']));assert.equal(s['Héros'].height,1);
 await page.waitForTimeout(400);
 const lifted=await page.evaluate(pixelAt,[goal[0]+7,goal[1]-16-25]);// in the body, beside the gizmo's Y arrow, above the selection diamond
 const magenta=p=>p[0]>200&&p[2]>200&&p[1]<80;
 await page.screenshot({path:path.join(output,'placed.png')});report.debug=await page.evaluate(new Function(`return (async()=>{const {state}=await ${load('core/state.js')};const o=state.entities.find(e=>e.name==='Héros');return {x:o.x,y:o.y,lift:o._isoLift2d,depth:o._isoDepth2d,cam:{...state.camera}}})()`));
 assert.ok(magenta(lifted),'the hero is drawn on the top: '+lifted);
 checks.push('ISO.09 placement: dragged with Snap onto the plateau top → cell 9,8 at level 1, drawn lifted');
 assert.equal(JSON.stringify(await page.evaluate(new Function(`return (async()=>{const {state}=await ${load('core/state.js')};return JSON.stringify(state.entities)})()`))).includes('_iso'),false,'no runtime field saved');

 // ---- ISO.10: see-through wall in front of the selected hero --------------------------------------------------
 await page.evaluate(new Function('id',`return (async()=>{const [{state,notify},look]=await Promise.all([${load('core/state.js')},${load('core/gaia-2d-look.js')}]);const o=state.entities.find(e=>e.id===id),p=look.cellCenter2d(state.entities[0].tilemap2d,0,0,4,8);o.x=p.x-12;o.y=p.y-40;state.selected=[1];notify()})()`),hero);
 await page.waitForTimeout(300);
 const fade=page.locator('[aria-label="Murs transparents devant le joueur"]');
 const h48=await page.evaluate(center,[4,8]),probe=[h48[0],h48[1]-14];
 const opaque=await page.evaluate(pixelAt,probe);
 assert.ok(!magenta(opaque),'without the option the wall hides the hero: '+opaque);
 await fade.check();
 await page.evaluate(new Function('id',`return (async()=>{const {state,notify}=await ${load('core/state.js')};state.selected=[id];notify()})()`),hero);await page.waitForTimeout(400);
 const seen=await page.evaluate(pixelAt,probe);
 assert.ok(seen[0]>opaque[0]+60&&seen[2]>opaque[2]+60,'with it the hero shows through the wall: '+opaque+' → '+seen);
 await page.screenshot({path:path.join(output,'see-through.png')});
 checks.push('ISO.10: the level-3 wall in front of the hero: opaque '+opaque+' → see-through '+seen);

 // ---- Play: walk up the stair, physics stops at the cliff ------------------------------------------------------
 await page.evaluate(new Function('sources',`return (async()=>{const [{state,notify},{gameProject},{createSceneItem},look]=await Promise.all([${load('core/state.js')},${load('core/game-project.js')},${load('core/editor-create-catalog.js')},${load('core/gaia-2d-look.js')}]);
  gameProject.scripts=[...(gameProject.scripts||[]).filter(s=>!['climber','pusher'].includes(s.id)),{id:'climber',name:'Climber.wls',language:'warscript',source:sources[0]},{id:'pusher',name:'Pusher.wls',language:'warscript',source:sources[1]}];
  const o=state.entities.find(e=>e.name==='Héros');o.warScripts=[{scriptId:'climber',name:'Climber.wls',enabled:true,values:{},unityAxes:true}];o.spriteRenderer2d={...(o.spriteRenderer2d||{}),pivotX:.5,pivotY:1};
  createSceneItem('physics-2d');const b=state.entities.at(-1);const p=look.cellCenter2d(state.entities[0].tilemap2d,0,0,5,2);
  Object.assign(b,{name:'Caisse',x:Math.round(p.x-8),y:Math.round(p.y-16),w:16,h:16,warScripts:[{scriptId:'pusher',name:'Pusher.wls',enabled:true,values:{},unityAxes:true}]});b.rigidbody2d={...b.rigidbody2d,gravityScale:0};state.selected=[];notify()})()`),[walker,pusher]);
 const authored=await page.evaluate(sceneState);
 await page.locator('#play').click();
 const allow=page.locator('#scriptTrustAllow');if(await allow.isVisible({timeout:1500}).catch(()=>false))await allow.click();
 const done=await until(page,new Function(`return (async()=>{const s=await (${sceneState.toString()})();return s['Héros'].fields?.reached===1?s:null})()`),null,{timeout:120000});
 assert.deepEqual(done['Héros'].cell,[9,4],'the climber reached 9,4 on the plateau');assert.equal(done['Héros'].fields.height,1);
 await page.waitForTimeout(1500);
 const crate=(await page.evaluate(sceneState))['Caisse'];
 assert.equal(crate.height,0,'the crate pushed into the cliff stays on the ground');// It slides along the cliff (towards the map's NE border), never onto the plateau.
 assert.ok(!crate.cell||crate.cell[0]<=6,'west of the plateau: '+JSON.stringify(crate));assert.ok(crate.x>authored['Caisse'].x+40,'it was pushed');
 await page.screenshot({path:path.join(output,'play.png')});
 checks.push('Play: IsoGrid.FindPath from 2,6 up the stair to 9,4 ('+done['Héros'].fields.steps+' points, height '+done['Héros'].fields.height+'); crate pushed into the cliff stays on the ground (slides along it)');
 await page.locator('#play').click();
 await until(page,new Function(`return (async()=>{const {state}=await ${load('core/state.js')};return !state.playing})()`));
 const restored=await page.evaluate(sceneState);
 assert.deepEqual([restored['Héros'].x,restored['Héros'].y,restored['Caisse'].x,restored['Caisse'].y,restored.map],[authored['Héros'].x,authored['Héros'].y,authored['Caisse'].x,authored['Caisse'].y,authored.map]);
 checks.push('Stop restores the scene and the heights');
 // Save, reload, reopen.
 await page.evaluate(new Function(`return (async()=>{const {saveProject}=await ${load('core/project-hub.js')};saveProject()})()`));
 await page.reload({waitUntil:'load'});await page.locator('body.reference-engine').waitFor();
 await page.evaluate(new Function(`return (async()=>{const {listProjects,openProject}=await ${load('core/project-hub.js')};openProject(listProjects().find(p=>p.name==='Iso hauteurs').id)})()`));
 await page.locator('#hubClose').click().catch(()=>{});
 const reopened=await until(page,new Function(`return (${sceneState.toString()})().then(s=>Object.keys(s.map.heights).length?s:null)`));
 assert.deepEqual(reopened.map,authored.map);assert.deepEqual(reopened['Héros'].cell,authored['Héros'].cell);
 checks.push('save, reload and reopen keep the heights, the stair and the objects');

 // ---- ISO.13: export ------------------------------------------------------------------------------------------
 const entities=await page.evaluate(new Function(`return (async()=>{const {state}=await ${load('core/state.js')};return JSON.parse(JSON.stringify(state.entities))})()`));
 const scripts=await page.evaluate(new Function(`return (async()=>{const {gameProject}=await ${load('core/game-project.js')};return JSON.parse(JSON.stringify(gameProject.scripts))})()`));
 report.scriptsAfterReload=scripts.map(x=>x.id);
 for(const o of entities)for(const w of o.warScripts||[])w.source=scripts.find(x=>x.id===w.scriptId)?.source??{climber:walker,pusher}[w.scriptId];
 game=await serve(await exportScene({entities,mode:'2d',id:'iso-heights',title:'Iso hauteurs',camera:{x:300,y:100,zoom:1}}));
 const gameErrors=[],gamePage=await play(context,game.origin,{errors:gameErrors});
 const exported=await until(gamePage,async()=>{const [{state},iso]=await Promise.all([globalThis.__WARLIKE_IMPORT__('js/core/state.js'),globalThis.__WARLIKE_IMPORT__('js/core/isometric-2d.js')]);const o=state.entities.find(e=>e.name==='Héros'),f=o.warScripts?.[0]?.runtime?.fields;if(f?.reached!==1)return null;const p=iso.foot2d(o),hit=iso.isoCellAt2d(state.entities,p.x,p.y);return {cell:[hit.col,hit.row],height:f.height}},null,{timeout:120000});
 assert.deepEqual(exported,{cell:[9,4],height:1});
 await gamePage.screenshot({path:path.join(output,'exported-game.png')});
 assert.deepEqual(gameErrors,[]);
 checks.push('exported game: the same climb to 9,4 at level 1');
 assert.deepEqual(errors,[]);
 report.result='PASS';
}catch(error){report.failure=String(error.stack||error);throw error}
finally{
 await writeFile(path.join(output,'report.json'),JSON.stringify(report,null,2));
 console.log(JSON.stringify(report,null,1));
 await browser?.close();game?.server.close();editorServer.closeAllConnections();editorServer.close();
}
