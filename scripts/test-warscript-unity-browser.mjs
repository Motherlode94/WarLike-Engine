// WarScript with the Unity API, in a real browser.
//  1. Editor, new 2D project: the WarScript component template is a Unity MonoBehaviour with Unity axes. The
//     Inspector shows [Header], a [Range] slider, a KeyCode list and a GameObject reference list. In Play the
//     player jumps with Input.GetKeyDown(KeyCode.Space) through its Rigidbody2D, a coroutine counts down with
//     WaitForSeconds, it damages another script through GetComponent<Health>(), and an old-style component
//     (saved before the Unity API) still moves with the historical axes. Stop restores the scene.
//  2. Editor, 3D project: Physics.Raycast(out RaycastHit), Quaternion maths and transform.Rotate.
//  3. Exported 2D game: the same Unity scripts run from the exported files.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import {exportScene,serve,launch,play,until} from './ws-export-browser.mjs';
import {createUnityPhysics2dComponent as make} from '../js/core/unity-physics-2d.js';
import {defaultRigidbody2d} from '../js/core/physics-2d.js';

const root=path.resolve(import.meta.dirname,'..');
const output=path.join(root,'.validation-tools/warscript-unity');
await mkdir(output,{recursive:true});
const checks=[],errors=[];const report={test:'warscript-unity-browser',result:'FAIL',checks,errors};
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.glb':'model/gltf-binary','.wasm':'application/wasm','.svg':'image/svg+xml','.jpg':'image/jpeg','.webp':'image/webp'};
const editorServer=createServer(async(req,res)=>{
 const pathname=decodeURIComponent(new URL(req.url,'http://local').pathname),file=path.resolve(root,'.'+pathname);
 if(file!==root&&!file.startsWith(root+path.sep)){res.writeHead(403).end();return}
 const target=path.extname(file)?file:path.join(file,'index.html');
 let fileBody;try{fileBody=await readFile(target)}catch{res.writeHead(404).end();return}res.writeHead(200,{'Content-Type':mime[path.extname(target)]||'application/octet-stream'});res.end(fileBody)
});
await new Promise(done=>editorServer.listen(0,'127.0.0.1',done));
const load=module=>`(globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/${module}'):import('/js/core/${module}'))`;

const PLAYER=`using UnityEngine;
using System.Collections;
using System.Collections.Generic;

public class Player : MonoBehaviour
{
    [Header("Saut")]
    [Range(0f, 20f)] public float jumpSpeed = 6f;
    public KeyCode jumpKey = KeyCode.Space;
    public GameObject enemy;
    public int jumps;
    public int countdown = 3;
    public int enemyHp = -1;
    public float startY;
    public int bits;
    private Rigidbody2D rb;

    void Awake() { rb = GetComponent<Rigidbody2D>(); }

    IEnumerator Start()
    {
        startY = transform.position.y;
        Counter<int> counter = new Counter<int>();
        counter.Add(1 << 2 | 1);
        bits = counter.Last();
        Health h = enemy.GetComponent<Health>();
        h.TakeDamage(25);
        enemyHp = h.hp;
        while (countdown > 0) { yield return new WaitForSeconds(0.2f); countdown--; }
        Debug.Log($"Décompte fini, saut = {jumpSpeed}");
    }

    void Update()
    {
        if (Input.GetKeyDown(jumpKey)) { rb.velocity = new Vector2(rb.velocity.x, jumpSpeed); jumps++; }
    }
}

public class Counter<T>
{
    private List<T> items = new List<T>();
    public void Add(T item) { items.Add(item); }
    public T Last() { return items.Count > 0 ? items[items.Count - 1] : default(T); }
}`;
const HEALTH=`using UnityEngine;
public class Health : MonoBehaviour
{
    public int hp = 100;
    public void TakeDamage(int amount) { hp -= amount; }
}`;
const LEGACY='public int frames;\nUpdate() { if (frames < 10) { transform.position.y += 0.1f; frames++; } }';
const PROBE=`using UnityEngine;
public class Probe : MonoBehaviour
{
    public float distance = -1f;
    public string hitName = "";
    public float yaw;
    void Start()
    {
        if (Physics.Raycast(transform.position, Vector3.down, out RaycastHit hit, 50f)) { distance = hit.distance; hitName = hit.collider.gameObject.name; }
    }
    void Update() { transform.Rotate(0f, 90f * Time.deltaTime, 0f); yaw = transform.eulerAngles.y; }
}`;
const o=(id,name,props={})=>({id,name,type:'object',x:0,y:0,w:32,h:32,rotation:0,color:'#8d99a6',...props});
const unity=(scriptId,name,values={})=>({scriptId,name,enabled:true,values,unityAxes:true});
const scene2d=()=>[
 o(1,'Sol',{x:-400,y:240,w:1000,h:32,color:'#55606b',boxCollider2d:make('boxCollider2d')}),
 o(2,'Joueur',{x:0,y:176,w:32,h:64,color:'#4c9be8',rigidbody2d:{...defaultRigidbody2d(),freezeRotation:true},boxCollider2d:make('boxCollider2d'),warScripts:[unity('player','Player.wls',{enemy:3})]}),
 o(3,'Ennemi',{x:200,y:208,color:'#d1495b',boxCollider2d:make('boxCollider2d'),warScripts:[unity('health','Health.wls')]}),
 // Saved before the Unity API: no unityAxes, inline source, historical frame (y down on screen).
 o(4,'Ancien',{x:-200,y:0,color:'#e5ab68',warScripts:[{scriptId:'legacy',name:'Legacy.wls',source:LEGACY,enabled:true,values:{}}]})
];
const scripts2d=[{id:'player',name:'Player.wls',language:'warscript',source:PLAYER,revision:1},{id:'health',name:'Health.wls',language:'warscript',source:HEALTH,revision:1},{id:'legacy',name:'Legacy.wls',language:'warscript',source:LEGACY,revision:1}];
const fields2d=`(async()=>{const {state}=await ${load('state.js')};const e=id=>state.entities.find(o=>o.id===id);const f=(id,i=0)=>e(id)?.warScripts?.[i]?.runtime;return {playing:state.playing,player:f(2)?.fields,playerError:f(2)?.error,enemy:f(3)?.fields,legacy:f(4)?.fields,legacyY:e(4).y,y:e(2).y,vy:e(2).rigidbody2d.vy}})()`;

let browser;
try{
 browser=await launch();
 const context=await browser.newContext({viewport:{width:1440,height:960}}),page=await context.newPage();
 page.on('pageerror',e=>errors.push('editor: '+e.message));page.on('dialog',d=>d.accept());
 const logs=[];page.on('console',m=>logs.push(m.text()));
 await page.goto('http://127.0.0.1:'+editorServer.address().port,{waitUntil:'load'});
 await page.locator('body.reference-engine').waitFor();
 // ---- 1. New 2D project ----------------------------------------------------------------------------
 const created=await page.evaluate(new Function('arg',`const {entities,scripts}=arg;return (async()=>{
  const [{createProject,saveProject},{state,notify},{gameProject},{webComponentDefinitions:componentDefinitions},{compileWarScript}]=await Promise.all([${load('project-hub.js')},${load('state.js')},${load('game-project.js')},${load('component-definitions.js')},(globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/script-editor/warscript.js'):import('/script-editor/warscript.js'))]);
  const id=createProject('WarScript Unity','2d');state.entities.push(...entities);state.nextId=20;gameProject.scripts=[...(gameProject.scripts||[]),...scripts];state.camera.x=560;state.camera.y=120;state.camera.zoom=1;
  const def=(Array.isArray(componentDefinitions)?componentDefinitions:Object.values(componentDefinitions)).find(d=>d.id==='warScripts');const made=def.create()[0];
  state.selected=[2];notify();if(!saveProject())throw Error('save');
  return {id,template:made.source,unityAxes:made.unityAxes,name:made.name,className:compileWarScript(made.source).className};
 })()`),{entities:scene2d(),scripts:scripts2d});
 assert.match(created.template,/public class NewBehaviourScript : MonoBehaviour/);assert.equal(created.unityAxes,true);assert.equal(created.className,'NewBehaviourScript');
 checks.push('Add Component → WarScript: '+created.name+' is a Unity MonoBehaviour class with Unity axes');
 await page.locator('#hubClose').click().catch(()=>{});
 // Inspector of the player: header, Range slider, KeyCode list, GameObject reference.
 await page.waitForTimeout(400);
 const inspector=await page.evaluate(()=>{const q=s=>document.querySelector(s);const slider=q('input[aria-label="WarScript jumpSpeed"]'),key=q('select[aria-label="WarScript jumpKey"]'),enemy=q('select[aria-label="WarScript enemy"]');
  return {slider:slider&&{type:slider.type,min:slider.min,max:slider.max,value:slider.value},key:key&&key.value,enemy:enemy&&{value:enemy.value,options:[...enemy.options].map(x=>x.textContent)},header:[...document.querySelectorAll('.warlike-component-header')].map(h=>h.textContent),labels:[...document.querySelectorAll('.warlike-component-field > span')].map(s=>s.textContent)}});
 assert.deepEqual(inspector.slider,{type:'range',min:'0',max:'20',value:'6'},JSON.stringify(inspector));
 assert.equal(inspector.key,'Space');assert.equal(inspector.enemy.value,'3');assert.ok(inspector.enemy.options.includes('None (GameObject)'));
 assert.ok(inspector.header.includes('Saut'));assert.ok(inspector.labels.includes('Jump Speed'));
 checks.push('Inspector: [Header("Saut")], [Range] slider 0–20, KeyCode list (Space), GameObject field set to Ennemi, nice names (Jump Speed)');
 await page.evaluate(()=>{const card=document.querySelector('[data-war-script-index="0"]');const head=card?.querySelector('summary,button,[role="button"]');if(card?.tagName==='DETAILS')card.open=true;else head?.click()});await page.waitForTimeout(200);
 await page.locator('[data-war-script-index="0"]').scrollIntoViewIfNeeded().catch(()=>{});
 await page.screenshot({path:path.join(output,'editor-inspector.png')});
 // Edit the actual Inspector field; never inject the override directly into state.
 await page.locator('input[aria-label="WarScript jumpSpeed"]').fill('9');
 await page.locator('input[aria-label="WarScript jumpSpeed"]').press('Tab');
 await page.evaluate(new Function(`return (async()=>{const {saveProject}=await ${load('project-hub.js')};if(!saveProject())throw Error('save override')})()`));
 await page.reload({waitUntil:'load'});await page.locator('body.reference-engine').waitFor();
 await page.evaluate(new Function('id',`return (async()=>{const {openProject}=await ${load('project-hub.js')};openProject(id);const {state,notify}=await ${load('state.js')};state.selected=[2];notify()})()`),created.id);
 if(await page.locator('#hubOverlay').isVisible())await page.locator('#hubClose').click();
 assert.equal(await page.locator('input[aria-label="WarScript jumpSpeed"]').inputValue(),'9','Inspector override persists after reopening');
 const authored=await page.evaluate(new Function(`return (async()=>structuredClone((await ${load('state.js')}).state.entities))()`));
 await page.locator('#play').click();
 const allow=page.locator('#scriptTrustAllow');if(await allow.isVisible({timeout:1500}).catch(()=>false))await allow.click();
 const started=await until(page,new Function(`return (async()=>{const s=await ${fields2d};return s.player&&s.player.countdown===0&&s.legacy?.frames>=10?s:null})()`),null,{timeout:20000}).catch(async error=>{console.log('STATE',JSON.stringify(await page.evaluate(new Function('return '+fields2d))));throw error});
 assert.equal(started.player.jumpSpeed,9,'Inspector override applied to runtime');
 assert.equal(started.player.enemyHp,75,'GetComponent<Health>().TakeDamage(25)');assert.equal(started.player.bits,5,'generic Counter<int> and 1 << 2 | 1');
 checks.push('generic helper class Counter<T> declared after the MonoBehaviour, bitwise 1 << 2 | 1 = '+started.player.bits);assert.equal(started.enemy.hp,75);
 assert.ok(Math.abs(started.player.startY-(-(176+32)/64))<1e-6,'Unity axes: centre, y up: '+started.player.startY);
 checks.push('Play: GetComponent<Health>() on the referenced enemy → hp 75; transform.position is the centre, y up ('+started.player.startY+' m)');
 checks.push('coroutine: while + yield return new WaitForSeconds(0.2f) counted down to 0');
 assert.ok(Math.abs(started.legacyY-(0+10*.1*64))<1e-6,'old component keeps the historical frame (y down): '+started.legacyY);
 checks.push('component saved before the Unity API keeps the historical axes (transform.position.y += 0.1 moves down on screen)');
 // Jump: Space through Input.GetKeyDown(KeyCode.Space).
 await page.waitForTimeout(500);
 const before=await page.evaluate(new Function('return '+fields2d));
 await page.locator('canvas').first().focus().catch(()=>{});
 await page.keyboard.down('Space');await page.waitForTimeout(120);await page.keyboard.up('Space');
 const jumped=await until(page,new Function(`return (async()=>{const s=await ${fields2d};return s.player.jumps>=1?s:null})()`),null,{timeout:5000});
 const peak=await until(page,new Function('y0',`return (async()=>{const s=await ${fields2d};return s.y<y0-20?s:null})()`),before.y,{timeout:5000});
 checks.push('Input.GetKeyDown(KeyCode.Space) → rb.velocity = new Vector2(…, 9): the player rose '+Math.round(before.y-peak.y)+' px');
 assert.equal(jumped.playerError,'');
 assert.equal(jumped.player.jumpSpeed,9);
 await page.screenshot({path:path.join(output,'editor-play.png')});
 await page.locator('#play').click();
 await until(page,new Function(`return (async()=>!(await ${load('state.js')}).state.playing)()`));
 const stopped=await page.evaluate(new Function(`return (async()=>structuredClone((await ${load('state.js')}).state.entities))()`));
 for(const id of [2,3,4]){const a=authored.find(e=>e.id===id),b=stopped.find(e=>e.id===id);assert.deepEqual([b.x,b.y],[a.x,a.y],'Stop restores #'+id);assert.equal(b.warScripts[0].unityAxes,a.warScripts[0].unityAxes)}
 assert.equal(stopped.find(e=>e.id===2).warScripts[0].values.jumpSpeed,9,'Stop preserves the authored override');
 assert.equal(stopped.find(e=>e.id===4).warScripts[0].unityAxes,undefined,'the old component was not migrated');
 checks.push('Stop restores the scene; the old component is left as saved (no unityAxes added)');
 // ---- 2. 3D project ----------------------------------------------------------------------------------
 const yaw=await page.evaluate(new Function('probe',`return (async()=>{
  const [{createProject,saveProject},{state,notify},{gameProject}]=await Promise.all([${load('project-hub.js')},${load('state.js')},${load('game-project.js')}]);
  createProject('WarScript Unity 3D','3d');
  state.entities.push({id:1,name:'Sol',type:'object',x:-320,y:-320,w:640,h:64,depth3d:640,elevation3d:-1,rotation:0,color:'#55606b',boxCollider:{enabled:true,isTrigger:false,centerX:0,centerY:0,centerZ:0,sizeX:0,sizeY:0,sizeZ:0,friction:.6,bounciness:0},collision3d:true},
   {id:2,name:'Sonde',type:'object',x:0,y:0,w:64,h:64,depth3d:64,elevation3d:3,rotation:0,color:'#4c9be8',warScripts:[{scriptId:'probe',name:'Probe.wls',enabled:true,values:{},unityAxes:true}]});
  state.nextId=10;gameProject.scripts=[...(gameProject.scripts||[]),{id:'probe',name:'Probe.wls',language:'warscript',source:probe,revision:1}];notify();saveProject();return true})()`),PROBE);
 assert.ok(yaw);
 await page.locator('#hubClose').click().catch(()=>{});
 await page.locator('#play').click();
 if(await allow.isVisible({timeout:1500}).catch(()=>false))await allow.click();
 const probe=await until(page,new Function(`return (async()=>{const {state}=await ${load('state.js')};const p=state.entities.find(o=>o.id===2);const f=p?.warScripts?.[0]?.runtime?.fields;return f&&f.yaw>30?{...f,error:p.warScripts[0].runtime.error,rotation:p.rotation}:null})()`),null,{timeout:20000});
 assert.equal(probe.hitName,'Sol');assert.ok(Math.abs(probe.distance-3.5)<1e-6,'distance '+probe.distance);
 checks.push('3D: Physics.Raycast(…, out RaycastHit hit) hit "Sol" '+probe.distance+' m below the centre; transform.Rotate turned the probe to '+Math.round(probe.yaw)+'°');
 await page.screenshot({path:path.join(output,'editor-3d.png')});
 await page.locator('#play').click();
 await context.close();
  // ---- Script Studio: WarScript → Unity -------------------------------------------------------------
 {const studio=await browser.newContext({viewport:{width:1440,height:900}});const sp=await studio.newPage();sp.on('pageerror',e=>errors.push('studio: '+e.message));
  await sp.goto('http://127.0.0.1:'+editorServer.address().port+'/script-editor/index.html',{waitUntil:'load'});
  await sp.waitForTimeout(800);await sp.locator('#newFile').click();await sp.locator('#newDialog[open]').waitFor({timeout:5000});await sp.locator('#newName').fill('Mover.wls');await sp.locator('#createFile').click();await sp.waitForTimeout(300);
  await sp.locator('#convertWarScriptUnity').click();await sp.waitForTimeout(300);
  const tabs=await sp.locator('#tabs').innerText();
  assert.match(tabs,/Mover\.cs/,'Unity file tab: '+tabs);
  await sp.screenshot({path:path.join(output,'studio-unity.png')});
  checks.push('Script Studio: new Mover.wls is « public class Mover : MonoBehaviour »; « WarScript → Unity » opened Mover.cs');
  await studio.close()}
 // ---- 3. Exported 2D game ------------------------------------------------------------------------
 const folder=await exportScene({entities:authored,mode:'2d',id:'warscript-unity',title:'WarScript Unity',camera:{x:560,y:120,zoom:1},project:{scripts:scripts2d,physics2d:'rapier'}});
 const {server,origin}=await serve(folder);
 try{
  const gameContext=await browser.newContext({viewport:{width:1280,height:800}});
  const game=await play(gameContext,origin,{errors});
  const result=await until(game,async()=>{const {state}=await globalThis.__WARLIKE_IMPORT__('js/core/state.js');const f=id=>state.entities.find(o=>o.id===id)?.warScripts?.[0]?.runtime;const p=f(2);return p?.fields?.countdown===0?{player:p.fields,error:p.error,enemy:f(3).fields}:null},null,{timeout:20000});
  assert.equal(result.error,'');assert.equal(result.enemy.hp,75);assert.equal(result.player.jumpSpeed,9,'Export uses the authored Inspector override');
  await game.keyboard.down('Space');await game.waitForTimeout(120);await game.keyboard.up('Space');
  await until(game,async()=>{const {state}=await globalThis.__WARLIKE_IMPORT__('js/core/state.js');return state.entities.find(o=>o.id===2).warScripts[0].runtime.fields.jumps>=1},null,{timeout:5000});
  await game.screenshot({path:path.join(output,'game-play.png')});
  checks.push('exported game: Unity scripts run (GetComponent<Health>, coroutine, KeyCode.Space jump)');
  await gameContext.close();
 }finally{server.close()}
 assert.deepEqual(errors,[],'no browser JavaScript errors');
 report.result='PASS';console.log(JSON.stringify(report,null,1));
}catch(error){report.error=String(error?.stack||error);console.log(JSON.stringify(report,null,1));process.exitCode=1}
finally{
 await writeFile(path.join(output,'report.json'),JSON.stringify(report,null,2));
 await browser?.close();editorServer.closeAllConnections();await new Promise(done=>editorServer.close(done));
}
