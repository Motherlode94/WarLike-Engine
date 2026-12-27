// PLAY.A (docs/godot-gap-audit.md): Pause, one image at a time, and the Inspector during Play — in a real browser,
// with the real buttons and keyboard, in 2D and in 3D.
//
// What it does not prove: the native C# backend, networked games.
import assert from 'node:assert/strict';
import {writeFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import {serve,launch,until} from './ws-export-browser.mjs';

const root=path.resolve(import.meta.dirname,'..'),out=path.join(root,'.validation-tools/play-inspect');
await mkdir(out,{recursive:true});
const L=m=>`(globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/${m}'):import('/js/${m}'))`;
const run=(page,body,arg=null)=>page.evaluate(new Function('arg',`return (async()=>{${body}})()`),arg);
const report={test:'play-inspect-browser',result:'FAIL',checks:[],failures:[],errors:[]};
const near=(a,b,tolerance,label)=>assert.ok(Math.abs(a-b)<=tolerance,`${label}: ${a} instead of ${b} (±${tolerance})`);
const nearAll=(a,b,tolerance,label)=>a.forEach((v,i)=>near(v,b[i],tolerance,label+'['+i+']'));
// One case = one independent scene: a failing case is reported and the next one still runs.
const check=async(label,body)=>{try{const detail=await body();report.checks.push(label+(detail?' — '+detail:''))}catch(e){report.failures.push(label+' — '+e.message.split('\n')[0])}};

const scene=page=>run(page,`return JSON.parse(JSON.stringify((await ${L('core/state.js')}).state.entities))`);
const frames=page=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>setTimeout(r,60)))));
const tool=async(page,id)=>{await page.locator(`.scene-tools [data-tool="${id}"]`).first().click();await frames(page)};
const historyCount=page=>page.locator('#history button').count();
const drag=async(page,from,to,steps=12)=>{await page.mouse.move(from.x,from.y);await page.mouse.down();
 for(let i=1;i<=steps;i++)await page.mouse.move(from.x+(to.x-from.x)*i/steps,from.y+(to.y-from.y)*i/steps);await page.mouse.up();await frames(page)};
// Around the handle, on a circle: the pointer sweeps `degrees`.
const sweep=async(page,centre,from,degrees,steps=16)=>{const x=from.x-centre.x,y=from.y-centre.y;await page.mouse.move(from.x,from.y);await page.mouse.down();
 for(let i=1;i<=steps;i++){const a=degrees*Math.PI/180*i/steps;await page.mouse.move(centre.x+x*Math.cos(a)-y*Math.sin(a),centre.y+x*Math.sin(a)+y*Math.cos(a))}await page.mouse.up();await frames(page)};
async function undoRedo(page,before,count,label){
 const edited=await scene(page);assert.notDeepEqual(edited,before,label+': the scene changed');
 assert.equal(await historyCount(page),count+1,label+': one history step');
 await page.evaluate(()=>document.activeElement?.blur?.());
 await page.keyboard.press('Control+z');await frames(page);assert.deepEqual(await scene(page),before,label+': Ctrl+Z gives back the exact scene');
 await page.keyboard.press('Control+y');await frames(page);assert.deepEqual(await scene(page),edited,label+': Ctrl+Y gives back the edited scene');
}
const field=(page,name)=>page.locator(`#properties input[aria-label="${name}"]`).first();
const setField=async(page,name,value)=>{const f=field(page,name);await f.fill(String(value));await f.press('Enter');await frames(page)};
const read=async(page,name)=>Number(await field(page,name).inputValue());

const open=async(browser,origin,name,mode)=>{
 const context=await browser.newContext({viewport:{width:1440,height:960}}),page=await context.newPage();page.setDefaultTimeout(30000);
 page.on('pageerror',e=>report.errors.push(mode+': '+e.message));page.on('dialog',d=>d.accept());
 await page.goto(origin,{waitUntil:'load'});await page.locator('body.reference-engine').waitFor();
 const id=await run(page,`return (await ${L('core/project-hub.js')}).createProject(arg.name,arg.mode)`,{name,mode});
 await page.locator('#hubClose').click().catch(()=>{});await page.locator('#hubOverlay').waitFor({state:'hidden'});
 return {context,page,id};
};
const reopen=async(page,id,label)=>{
 const expected=await scene(page);
 await run(page,`if(!(await ${L('core/project-hub.js')}).saveProject())throw Error('save')`);
 await page.reload({waitUntil:'load'});await page.locator('body.reference-engine').waitFor();
 await run(page,`if(!(await ${L('core/project-hub.js')}).openProject(arg))throw Error('reopen')`,id);
 assert.deepEqual(await scene(page),expected,label+': saved, reloaded and reopened, the scene is the same');
};


const cubes=`const cube=(id,name,x,z,y,w,h,d,extra={})=>({id,name,type:'mesh3d',assetId:'primitive-cube',shape:'box',meshShape:'box',x:(x-w/2)*64,y:(z-d/2)*64,elevation3d:y,w:w*64,h:h*64,depth3d:d*64,rotation:0,rotationX3d:0,rotationZ3d:0,color:'#85adc7',visible:true,collision3d:true,collider3d:{enabled:true,shape:'box'},...extra});`;
// Centre, base and sides in metres.
const poses=page=>run(page,`const {state}=await ${L('core/state.js')};return Object.fromEntries(state.entities.map(o=>[o.id,{x:(o.x+o.w/2)/64,z:(o.y+(o.depth3d??o.h)/2)/64,y:o.elevation3d||0,w:o.w/64,h:o.h/64,d:(o.depth3d??o.h)/64}]))`);
const seed3d=async(page,entities,selected,camera={})=>{await run(page,`
 const [{state,notify},{resetHistory,record},{updateEditorEntityHierarchy3d},{view3d},{setToolHandlePosition}]=await Promise.all([${L('core/state.js')},${L('core/history.js')},${L('core/scene-graph-v2.js')},${L('core/viewport-3d-shared.js')},${L('core/view-options.js')}]);
 ${cubes}
 state.entities=(new Function('cube','return '+arg.entities))(cube);state.nextId=90;updateEditorEntityHierarchy3d(state.entities);state.selected=arg.selected;setToolHandlePosition('pivot');
 Object.assign(view3d,{target:[0,.5,0],yaw:-.7,pitch:.5,radius:12},arg.camera);resetHistory();record('Base');notify();`,{entities,selected,camera});await frames(page)};
const snapping=async(page,mode)=>{const details=page.locator('.scene-placement-options');if(!(await details.evaluate(e=>e.open)))await details.locator(':scope>summary').click();
 await page.getByLabel('Activer snapping 3D',{exact:true}).setChecked(!!mode);if(mode)await page.getByLabel('Mode de snapping 3D',{exact:true}).selectOption(mode);await details.evaluate(e=>{e.open=false})};
// The face of the wall looked at must be the one under the pointer: checked where a case relies on it.
const faces=async(page,p)=>{const hit=await run(page,`return (await ${L('core/viewport-3d-shared.js')}).view3d.surfaceAt(arg.x,arg.y,{excludeIds:[10,11]})?.point`,p);near(hit[0],2.5,.05,'the pointer is on the face of the wall')};
const screen=(page,p)=>run(page,`const [{project3d},{view3d}]=await Promise.all([${L('core/viewport-3d-picking.js')},${L('core/viewport-3d-shared.js')}]);const r=document.getElementById('canvas3d').getBoundingClientRect(),q=project3d(arg,view3d.lastCamera,r.width,r.height);return {x:r.left+q.x,y:r.top+q.y}`,p);
const handle=(page,axis)=>page.evaluate(axis=>{const svg=document.querySelector('svg.warlike-gizmo-3d'),r=svg.getBoundingClientRect(),n=svg.querySelector('line[data-gizmo-axis="'+axis+'"]'),v=k=>Number(n.getAttribute(k));return {x:r.left+v('x1')+(v('x2')-v('x1'))*.7,y:r.top+v('y1')+(v('y2')-v('y1'))*.7}},axis);
const only=(a,b,axis,label)=>{for(const k of ['x','y','z','w','h','d'])if(k!==axis)near(b[k],a[k],1e-6,label+': '+k+' untouched')};



const SOURCE=`using UnityEngine;
public class Probe : MonoBehaviour {
 public int frames;
 public float speed = 2f;
 public float travelled;
 public bool active = true;
 public string label = "départ";
 public Vector3 step = new Vector3(0,0,0);
 void Update(){ frames++; if(active) travelled += speed * Time.deltaTime; transform.Rotate(0, 0, 30f * Time.deltaTime); if(frames > 20) label = "en route"; transform.position += step * Time.deltaTime; }
}`;
const live=page=>run(page,`const [{state},{gameSession}]=await Promise.all([${L('core/state.js')},${L('core/game-session.js')}]);const p=state.entities.find(o=>o.id===10),b=state.entities.find(o=>o.id===20);return {fields:JSON.parse(JSON.stringify(p.warScripts[0].runtime?.fields||{})),phase:gameSession.phase,elapsed:gameSession.elapsed,x:p.x,rotation:[p.rotationX3d||0,p.rotation||0,p.rotationZ3d||0],body:{x:b.x,y:b.y,e:b.elevation3d||0},playing:state.playing}`);
const script=(page,name)=>page.locator('#properties [aria-label="WarScript '+name+'"]').first();
async function mode(browser,origin,dimension){
 const {context,page}=await open(browser,origin,'PLAY.A '+dimension,dimension),three=dimension==='3d',T=dimension.toUpperCase()+' ';
 const seed=async()=>{await run(page,`
  const [{state,notify},{resetHistory,record},{gameProject},{defaultRigidbody2d}]=await Promise.all([${L('core/state.js')},${L('core/history.js')},${L('core/game-project.js')},${L('core/physics-2d.js')}]);
  gameProject.scripts=[{id:'probe',name:'Probe.wls',language:'warscript',source:arg.source}];
  const base=(id,name,extra)=>arg.three?{id,name,type:'mesh3d',assetId:'primitive-cube',shape:'box',meshShape:'box',w:64,h:64,depth3d:64,x:0,y:0,elevation3d:0,rotation:0,rotationX3d:0,rotationZ3d:0,color:'#85adc7',visible:true,...extra}:{id,name,type:'object',shape:'box',w:64,h:64,x:200,y:150,rotation:0,color:'#c08040',...extra};
  state.entities=[base(10,'Sonde',{warScripts:[{scriptId:'probe',name:'Probe.wls',enabled:true,values:{},unityAxes:true}]}),base(20,'Chute',arg.three?{x:200,elevation3d:200,rigidbody3d:{enabled:true,mass:1,gravityScale:1}}:{x:400,y:-20000,rigidbody2d:{...defaultRigidbody2d(),bodyType:'dynamic'}})];
  state.nextId=30;state.selected=[10];resetHistory();record('Base');notify()`,{source:SOURCE,three});await frames(page)};
 const start=async()=>{await page.locator('#play').click();const allow=page.locator('#scriptTrustAllow');if(await allow.isVisible({timeout:800}).catch(()=>false))await allow.click();await until(page,new Function(`return ${L('core/state.js')}.then(m=>m.state.entities.find(o=>o.id===10)?.warScripts[0].runtime?.fields?.frames>3)`),null,{timeout:60000})};
 const stop=async expected=>{await page.locator('#play').click();await until(page,new Function(`return ${L('core/state.js')}.then(m=>!m.state.playing)`));await frames(page);assert.deepEqual(await scene(page),expected,'Stop gives back the edited scene')};
 const pause=page.locator('#editorPause'),step=page.locator('#editorStep');
 await seed();const authored=await scene(page);await start();
 await check(T+'Pause freezes scripts, time and physics; Resume continues',async()=>{
  assert.ok(await step.isDisabled(),'Step is disabled while running');await pause.click();await frames(page);const a=await live(page);assert.equal(a.phase,'paused');assert.equal(await pause.getAttribute('aria-pressed'),'true');await page.waitForTimeout(500);assert.deepEqual(await live(page),a,'nothing moves');
  await pause.click();await page.waitForTimeout(400);const b=await live(page);assert.ok(b.fields.frames>a.fields.frames&&b.elapsed>a.elapsed,'resumed');
 });
 await check(T+'Step runs exactly one image of 1/60 s, for the scripts, the clock and the physics',async()=>{
  await pause.click();await frames(page);let a=await live(page),drop=null;const at=s=>three?s.body.e:-s.body.y;
  for(let i=0;i<6;i++){await step.click();await frames(page);await page.waitForTimeout(60);const b=await live(page);assert.equal(b.fields.frames,a.fields.frames+1,'one Update at step '+i);near(b.elapsed-a.elapsed,1/60,1e-6,'clock at step '+i);near(b.fields.travelled-a.fields.travelled,2/60,1e-5,'Time.deltaTime at step '+i);assert.equal(b.phase,'paused');
   const fall=at(a)-at(b);assert.ok(fall>0,'the body falls at step '+i+': '+fall);if(drop)assert.ok(fall>=drop*.98&&fall<drop*1.6,`even fall: ${fall} after ${drop}`);drop=fall;a=b}
 });
 await check(T+'Ctrl+Alt+P steps, Ctrl+Shift+P resumes',async()=>{const a=await live(page);await page.evaluate(()=>document.activeElement?.blur?.());await page.keyboard.press('Control+Alt+p');await frames(page);await page.waitForTimeout(60);assert.equal((await live(page)).fields.frames,a.fields.frames+1);await page.keyboard.press('Control+Shift+P');await frames(page);assert.equal((await live(page)).phase,'playing')});
 const shown=async()=>({rotation:await Promise.all((three?['X','Y','Z']:['Z']).map(x=>read(page,'Rotation '+x))),frames:Number(await script(page,'frames').inputValue()),travelled:Number(await script(page,'travelled').inputValue()),label:await script(page,'label').inputValue()});
 await check(T+'the Inspector follows the game: Transform and public script fields',async()=>{
  await page.waitForTimeout(500);await pause.click();await page.waitForTimeout(500);const a=await live(page),s=await shown();assert.equal(s.frames,a.fields.frames,'frames');near(s.travelled,a.fields.travelled,1e-3,'travelled');assert.equal(s.label,'en route');near(s.rotation.at(-1),three?a.rotation[2]:a.rotation[1],.002,'rotation');
  await step.click();await page.waitForTimeout(500);assert.equal((await shown()).frames,a.fields.frames+1,'after one step');
 });
 await check(T+'the Scale field follows a change made by the game',async()=>{const before=await read(page,'Scale X');await run(page,`(await ${L('core/state.js')}).state.entities.find(o=>o.id===10).w*=2`);await page.waitForTimeout(500);near(await read(page,'Scale X'),before*2,.002,'Scale X')});
 await check(T+'a script field edited in Play acts from the next image, without restarting the script',async()=>{
  // The script's card is folded by default: open it, as the author does.
  await page.evaluate(()=>{const card=document.querySelector('#properties [aria-label="WarScript speed"]').closest('details');if(card&&!card.open)card.querySelector('summary').click()});await frames(page);
  let a=await live(page);await script(page,'speed').fill('60');await script(page,'speed').press('Tab');await frames(page);assert.equal((await live(page)).fields.frames,a.fields.frames,'the script keeps its state');a=await live(page);await step.click();await page.waitForTimeout(120);let b=await live(page);near(b.fields.travelled-a.fields.travelled,1,1e-4,'60 per second');
  await script(page,'active').uncheck();await frames(page);a=await live(page);await step.click();await page.waitForTimeout(120);b=await live(page);assert.equal(b.fields.travelled,a.fields.travelled,'unchecked');
  await script(page,'step x').fill('6');await script(page,'step x').press('Tab');await frames(page);a=await live(page);await step.click();await page.waitForTimeout(120);b=await live(page);near((b.x-a.x)/(three?64:1),.1,three?1e-4:.51,'moves by the typed vector');
 });
 await check(T+'a field being typed is not overwritten by the running game',async()=>{await pause.click();const f=script(page,'travelled');await script(page,'active').check();await f.click();await f.fill('123');await page.waitForTimeout(600);assert.equal(await f.inputValue(),'123');await f.press('Tab');await frames(page);assert.ok((await live(page)).fields.travelled>=123,'then applied')});
 await check(T+'Rotation typed in Play turns the object at once',async()=>{await pause.click();await frames(page);await setField(page,'Rotation Z',-75);const r=(await live(page)).rotation;near(three?r[2]:r[1],-75,.01,'rotation')});
 await page.screenshot({path:path.join(out,dimension+'.png')});
 await check(T+'Stop gives back the scene as it was before Play',async()=>stop(authored));
 await check(T+'Pause and Step are disabled outside Play',async()=>{assert.ok(await pause.isDisabled());assert.ok(await step.isDisabled())});
 await context.close();
}

let server,browser;
try{server=await serve(root);browser=await launch();await mode(browser,server.origin,'3d');await mode(browser,server.origin,'2d');
 assert.deepEqual(report.errors,[],'no JavaScript error');assert.deepEqual(report.failures,[],'every case passes');report.result='PASS'}
catch(e){report.failure=e.message.split('\n')[0];process.exitCode=1}
finally{await writeFile(path.join(out,'report.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,1));await browser?.close();if(server){server.server.closeAllConnections();await new Promise(r=>server.server.close(r))}}
