// Priority 4 — a real 2D project in a real browser (Chromium), not one feature at a time:
//  the Kenney « Aventurier vert » (Platformer Art Deluxe: idle, walk, jump, hurt frames) tagged Player, with
//  Add Component › Rigidbody 2D and Box Collider 2D, the Animator generated from its animations, and a WarScript
//  (Unity C# syntax: GetComponent<Rigidbody2D>(), rb.velocity, GetComponent<Animator>()) that walks 4 m then
//  stops; a static ground (Box Collider 2D), a Rigidbody 2D crate, and a trigger zone whose WarNode sequence
//  (On Trigger Enter 2D) notes that the player went through.
//  1. Editor Play (Rapier 2D): both bodies land on the ground; while walking the Animator plays « walk » (the
//     sprite shows the walk frames), stopped it plays « idle »; WarNode saw the trigger; Stop restores.
//  2. Save, reload, reopen: identical project.  3. Web export: the same in the exported game.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import {exportScene,serve,launch,play,until} from './ws-export-browser.mjs';

const root=path.resolve(import.meta.dirname,'..'),output=path.join(root,'.validation-tools/real-project-2d');
await mkdir(output,{recursive:true});
const checks=[],errors=[],report={test:'real-project-2d-browser',result:'FAIL',checks,errors};
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.wasm':'application/wasm','.svg':'image/svg+xml','.glb':'model/gltf-binary','.jpg':'image/jpeg','.webp':'image/webp'};
const server=createServer(async(req,res)=>{
 const pathname=decodeURIComponent(new URL(req.url,'http://local').pathname),file=path.resolve(root,'.'+pathname);
 if(file!==root&&!file.startsWith(root+path.sep)){res.writeHead(403).end();return}
 const target=path.extname(file)?file:path.join(file,'index.html');
 let fileBody;try{fileBody=await readFile(target)}catch{res.writeHead(404).end();return}res.writeHead(200,{'Content-Type':mime[path.extname(target)]||'application/octet-stream'});res.end(fileBody)
});
await new Promise(done=>server.listen(0,'127.0.0.1',done));
const L=module=>`(globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/${module}'):import('/js/${module}'))`;
const inPage=(page,body,arg=null)=>page.evaluate(new Function('arg',`return (async()=>{${body}})()`),arg);

const WALKER=`public class Walker : MonoBehaviour {
    public float walked = 0;
    public string seen = "";
    Rigidbody2D rb;
    Animator anim;
    void Start() { rb = GetComponent<Rigidbody2D>(); anim = GetComponent<Animator>(); }
    void Update() {
        if (walked < 4) {
            rb.velocity = new Vector2(2, rb.velocity.y);
            walked = walked + 2 * Time.deltaTime;
            anim.SetBool("walking", true);
        } else {
            rb.velocity = new Vector2(0, rb.velocity.y);
            anim.SetBool("walking", false);
        }
        seen = anim.GetBool("walking") ? "walking" : "stopped";
    }
}`;
const GROUND_TOP=400;
const READ=`const {state}=await ${L('core/state.js')},{sequenceRuntime}=await ${L('core/logic-sequences.js')};
 const h=state.entities.find(e=>e.name==='Aventurier'),c=state.entities.find(e=>e.name==='Caisse'),f=h?._animatorFrame,r=h?.warScripts?.[0]?.runtime;
 return {x:+(+h.x).toFixed(1),bottom:+(h.y+h.h).toFixed(1),crateBottom:+(c.y+c.h).toFixed(1),rotation:+(+(h.rotation||0)).toFixed(1),animation:h.animation||null,state:f?.stateId||null,
  walking:f?.parameters?.walking??null,fields:r?.fields||null,error:r?.error||null,reached:sequenceRuntime.globals.reached??null}`;
async function followGame(page,where){
 const allow=page.locator('#scriptTrustAllow'),log=[];let last;const deadline=Date.now()+150000;
 while(Date.now()<deadline){
  if(await allow.isVisible().catch(()=>false))await allow.click();
  last=await inPage(page,READ);log.push(last);
  if(last.fields?.seen==='stopped'&&last.animation==='idle'&&Math.abs(last.crateBottom-GROUND_TOP)<3)break;
  await page.waitForTimeout(200);
 }
 assert.equal(last.error??null,null,where+': WarScript error');
 const walking=log.filter(r=>r.fields?.seen==='walking'&&Math.abs(r.bottom-GROUND_TOP)<3);
 assert.ok(walking.some(r=>r.animation==='walk'),where+': on the ground and walking, the Animator plays « walk »: '+JSON.stringify(walking.slice(-3)));
 assert.equal(last.fields?.seen,'stopped',where+': the WarScript stopped and read its Animator bool back');
 assert.equal(last.animation,'idle',where+': stopped, the Animator is back to « idle »: '+JSON.stringify(last));
 assert.ok(Math.abs(last.bottom-GROUND_TOP)<3&&Math.abs(last.crateBottom-GROUND_TOP)<3,where+': character and crate rest on the ground: '+JSON.stringify(last));
 assert.ok(last.x>100+200,where+': walked about 4 m: x '+last.x);
 assert.equal(last.rotation,0,where+': the character did not tip over');
 assert.equal(last.reached,true,where+': WarNode (On Trigger Enter 2D) saw the character go through the zone');
 return {last,walkingSample:walking.find(r=>r.animation==='walk')};
}

let browser,game;
try{
 browser=await launch();
 const context=await browser.newContext({viewport:{width:1440,height:900}}),page=await context.newPage();page.setDefaultTimeout(60000);
 page.on('pageerror',e=>errors.push('editor: '+e.message));page.on('dialog',d=>d.accept());
 page.on('console',m=>{if(m.type()==='error'&&!/404|Failed to load resource/.test(m.text()))errors.push('editor console: '+m.text().slice(0,300))});
 await page.goto('http://127.0.0.1:'+server.address().port,{waitUntil:'load'});await page.locator('body.reference-engine').waitFor();
 const built=await inPage(page,`const {createProject,saveProject}=await ${L('core/project-hub.js')};createProject('Vrai projet 2D','2d');
  const {state,notify}=await ${L('core/state.js')},{addObjectComponent}=await ${L('core/component-definitions.js')},{getAsset}=await ${L('assets/catalog.js')},
   {createCharacterAnimatorGraph}=await ${L('core/animator-model-template.js')};
  state.entities.splice(0);state.selected=[];state.nextId=1;Object.assign(state.camera,{x:0,y:0,zoom:1});
  const asset=getAsset('free-platformer-art-deluxe-p1-stand'),clips=Object.keys(asset.frames).map(name=>({name,duration:1}));
  const ground={id:state.nextId++,name:'Sol',type:'object',x:0,y:${GROUND_TOP},w:900,h:40,color:'#4b6b4f'};addObjectComponent(ground,'boxCollider2d','2d');
  const hero={id:state.nextId++,name:'Aventurier',type:'prefab',assetId:asset.id,x:100,y:290,w:66,h:92,tags:['Player']};
  addObjectComponent(hero,'rigidbody2d','2d');addObjectComponent(hero,'boxCollider2d','2d');
  const {graph,mapping}=createCharacterAnimatorGraph(clips);hero.animatorGraph=graph;hero.animatorGraph.parameters=[{name:'walking',type:'bool',default:false}];
  hero.warScripts=[{scriptId:'walker',name:'Walker.wls',source:arg}];
  const crate={id:state.nextId++,name:'Caisse',type:'object',x:520,y:120,w:70,h:70,color:'#b5793b'};addObjectComponent(crate,'rigidbody2d','2d');addObjectComponent(crate,'boxCollider2d','2d');
  const zone={id:state.nextId++,name:'Zone',type:'object',x:240,y:${GROUND_TOP-140},w:40,h:140,color:'#5aa6ff55'};addObjectComponent(zone,'boxCollider2d','2d');zone.boxCollider2d.isTrigger=true;
  zone.sequences=[{enabled:true,event:'triggerEnter2d',instructions:[{type:'setVariable',key:'reached',value:true}]}];
  state.entities.push(ground,hero,crate,zone);notify();if(!saveProject())throw Error('save');
  return {mapping:Object.fromEntries(Object.entries(mapping).map(([k,v])=>[k,v.name])),states:graph.states.map(s=>s.id)}`,WALKER);
 checks.push(`project: Kenney « Aventurier vert » (frames idle, walk, jump, hurt), Animator generated (${Object.entries(built.mapping).map(([k,v])=>k+' '+v).join(', ')}), Rigidbody 2D + Box Collider 2D, WarScript walker, ground, Rigidbody 2D crate, trigger zone with a WarNode sequence`);
 await page.locator('#hubClose').click().catch(()=>{});await page.locator('#hubOverlay').waitFor({state:'hidden'});
 const scene=()=>inPage(page,`const {state}=await ${L('core/state.js')};return JSON.parse(JSON.stringify(state.entities))`);
 const before=await scene();
 // ---- 1. Editor Play ---------------------------------------------------------------------------------------------
 await page.locator('#play').click();await until(page,new Function(`return ${L('core/state.js')}.then(m=>m.state.playing)`));
 const editor=await followGame(page,'editor');
 checks.push(`editor Play (Rapier 2D): lands on the ground, walks to x ${editor.last.x} with the Animator on « walk », stopped on « idle »; crate on the ground; WarNode saw the trigger; no tipping`);
 await page.screenshot({path:path.join(output,'editor-play.png')});
 await page.locator('#play').click();await until(page,new Function(`return ${L('core/state.js')}.then(m=>!m.state.playing)`));
 assert.deepEqual(await scene(),before,'Stop gives the scene back exactly');
 // ---- 2. Save, reload, reopen ----------------------------------------------------------------------------------------
 assert.equal(await inPage(page,`return (await ${L('core/project-hub.js')}).saveProject()`),true);
 await page.reload({waitUntil:'load'});await page.locator('body.reference-engine').waitFor();
 await page.getByRole('button',{name:'Vrai projet 2D',exact:true}).click();await page.locator('#hubOverlay').waitFor({state:'hidden'});
 assert.deepEqual(await scene(),before,'saved, reloaded and reopened: identical project');
 checks.push('Stop restores the scene exactly; save, reload, reopen: identical project');
 // ---- 3. Web export ---------------------------------------------------------------------------------------------------
 const folder=await exportScene({entities:before,mode:'2d',id:'real-project-2d',title:'Vrai projet 2D'});game=await serve(folder);
 const gameErrors=[],gamePage=await play(context,game.origin,{errors:gameErrors});
 const exported=await followGame(gamePage,'exported game');
 assert.deepEqual(gameErrors,[]);
 checks.push(`exported game: walks to x ${exported.last.x} on « walk », stops on « idle », crate on the ground, WarNode saw the trigger`);
 await gamePage.screenshot({path:path.join(output,'exported-game.png')});
 assert.deepEqual(errors,[]);
 report.result='PASS';
}catch(error){report.failure=String(error.stack||error);throw error}
finally{
 await writeFile(path.join(output,'report.json'),JSON.stringify(report,null,2));
 console.log(JSON.stringify(report,null,1));
 await browser?.close();game?.server.close();server.closeAllConnections();server.close();
}
