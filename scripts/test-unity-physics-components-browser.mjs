// Unity 3D physics components in a real browser.
//  1. Editor: Add Component finds Character Controller, Box Collider, Wheel Collider and Cloth by name,
//     adds them to the selected object, and the Inspector shows each card with its Unity fields.
//  2. Exported game (Rapier WASM, WarScript): a Character Controller walks onto a step and stops at a wall,
//     a ball falls through an Is Trigger zone (OnTriggerEnter) and lands (OnCollisionEnter), a Hinge Joint
//     motor turns a door, four Wheel Colliders drive a car (WheelCollider.SetMotorTorque / RPM), an
//     Articulation Body drives an arm to its target, a Cloth hangs from its top edge and is drawn.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import {exportScene,serve,launch,play,until} from './ws-export-browser.mjs';
import {createUnityPhysicsComponent} from '../js/core/unity-physics-3d.js';
import {defaultRigidbody3d} from '../js/core/physics-3d.js';
import {defaultCharacterController} from '../js/core/character-controller-3d.js';

const root=path.resolve(import.meta.dirname,'..');
const output=path.join(root,'.validation-tools/unity-physics-components');
await mkdir(output,{recursive:true});
const checks=[],errors=[];const report={test:'unity-physics-components-browser',result:'FAIL',checks,errors};
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.glb':'model/gltf-binary','.wasm':'application/wasm','.svg':'image/svg+xml','.jpg':'image/jpeg','.webp':'image/webp'};
const editorServer=createServer(async(req,res)=>{
 const pathname=decodeURIComponent(new URL(req.url,'http://local').pathname),file=path.resolve(root,'.'+pathname);
 if(file!==root&&!file.startsWith(root+path.sep)){res.writeHead(403).end();return}
 const target=path.extname(file)?file:path.join(file,'index.html');
 let fileBody;try{fileBody=await readFile(target)}catch{res.writeHead(404).end();return}res.writeHead(200,{'Content-Type':mime[path.extname(target)]||'application/octet-stream'});res.end(fileBody)
});
await new Promise(done=>editorServer.listen(0,'127.0.0.1',done));
const load=module=>`(globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/${module}'):import('/js/core/${module}'))`;

// ---- The scene of part 2 ------------------------------------------------------------------------
const c=(id,extra={})=>({...createUnityPhysicsComponent(id),...extra});
const box=(id,name,props={})=>({id,name,type:'mesh3d',x:0,y:0,w:64,h:64,depth3d:64,elevation3d:0,rotation:0,color:'#8d99a6',collision3d:true,...props});
const body=(extra={})=>({...defaultRigidbody3d(),restitution:0,...extra});
const walker=`public bool grounded = false;
public int flags = 0;
Update() {
    flags = controller.Move(1.2 * Time.deltaTime, -3 * Time.deltaTime, 0);
    grounded = controller.isGrounded;
}`;
const ballScript=`public string zone = "";
public string landed = "";
OnTriggerEnter() { zone = trigger.otherName; }
OnCollisionEnter() { if (landed == "") { landed = collision.otherName; } }`;
const driver=`public float rpm = 0;
public bool grounded = false;
Start() {
    WheelCollider.SetMotorTorque(31, 120);
    WheelCollider.SetMotorTorque(32, 120);
    WheelCollider.SetMotorTorque(33, 120);
    WheelCollider.SetMotorTorque(34, 120);
    WheelCollider.SetSteerAngle(31, 15);
    WheelCollider.SetSteerAngle(32, 15);
}
Update() {
    rpm = WheelCollider.RPM(31);
    grounded = WheelCollider.IsGrounded(31);
}`;
const entities=[
 box(1,'Sol',{x:-1280,y:-1280,w:2560,depth3d:2560,h:32,elevation3d:-.5,color:'#55606b',boxCollider:c('boxCollider')}),
 // Character Controller: walks along +x onto a 0.19 m step, then into a wall.
 box(10,'Joueur',{x:0,y:0,w:32,depth3d:32,h:96,color:'#4c9be8',characterController:{...defaultCharacterController(),radius:.25,height:1.5},warScripts:[{scriptId:'walker',name:'Walker.wls',source:walker}]}),
 box(11,'Marche',{x:96,y:-64,w:128,depth3d:160,h:12,boxCollider:c('boxCollider')}),
 box(12,'Mur',{x:256,y:-64,w:32,depth3d:160,h:192,boxCollider:c('boxCollider')}),
 // Trigger zone, then the floor: the ball reports both.
 box(20,'Zone',{x:-64,y:384,w:192,depth3d:192,h:96,elevation3d:.5,color:'#7ed3a1',boxCollider:c('boxCollider',{isTrigger:true})}),
 box(21,'Balle',{x:0,y:448,elevation3d:5,color:'#f2c14e',sphereCollider:c('sphereCollider'),rigidbody3d:body(),warScripts:[{scriptId:'ball',name:'Ball.wls',source:ballScript}]}),
 // Hinge Joint with a motor around Y.
 box(25,'Porte',{x:-384,y:0,w:16,depth3d:96,h:128,elevation3d:.1,color:'#b07a4f',boxCollider:c('boxCollider'),rigidbody3d:body({gravity:0}),hingeJoint3d:c('hingeJoint3d',{axisX:0,axisY:1,axisZ:0,anchorZ:-.5,useMotor:true,targetVelocity:90,motorForce:400})}),
 // Car: a Rigidbody with four Wheel Collider children; the script gives motor torque.
 box(30,'Voiture',{x:-640,y:-640,w:128,depth3d:256,h:32,elevation3d:.6,color:'#d1495b',boxCollider:c('boxCollider'),rigidbody3d:body({mass:800,gravity:9.81}),warScripts:[{scriptId:'driver',name:'Driver.wls',source:driver}]}),
 ...[[31,-652,-640],[32,-524,-640],[33,-652,-408],[34,-524,-408]].map(([id,x,y])=>box(id,'Roue '+id,{parentId:30,x,y,w:24,depth3d:24,h:24,elevation3d:.4,color:'#222222',wheelCollider:c('wheelCollider',{radius:.35})})),
 // Articulation Body: immovable root and a revolute arm driven to −60°.
 box(40,'Base robot',{x:384,y:384,elevation3d:1,color:'#6c757d',boxCollider:c('boxCollider'),articulationBody:c('articulationBody',{immovable:true})}),
 box(41,'Bras robot',{parentId:40,x:448,y:384,elevation3d:1,color:'#adb5bd',boxCollider:c('boxCollider'),articulationBody:c('articulationBody',{jointType:'revolute',anchorX:-.5,axisX:0,axisY:0,axisZ:1,driveTarget:-60,driveStiffness:2000,driveDamping:100,driveForceLimit:5000})}),
 // Cloth: a flag pinned along its top edge.
 box(50,'Drapeau',{x:-192,y:192,w:128,depth3d:4,h:128,elevation3d:1.5,color:'#c8584a',cloth:c('cloth',{resolution:12,pin:'top',randomAccelerationX:2})}),
 // Cloth on a real GLB: the banner model's own vertices are simulated.
 box(51,'Bannière GLB',{x:-448,y:192,w:96,depth3d:24,h:160,elevation3d:1.2,assetId:'free-fantasy-town-kit-banner-red',cloth:c('cloth',{pin:'top',color:'#b8323c'})}),
 // Character Controller on a 60° slope: steeper than Slope Limit 45°, it slides down.
 box(60,'Pente raide',{x:640,y:-160,w:320,depth3d:320,h:16,elevation3d:1,rotationZ3d:60,color:'#9a8c7a',boxCollider:c('boxCollider')}),
 box(61,'Glisseur',{x:784,y:-16,w:32,depth3d:32,h:96,elevation3d:2.6,color:'#e07a5f',characterController:{...defaultCharacterController(),radius:.25,height:1.5},warScripts:[{scriptId:'slider',name:'Slider.wls',source:`Update() { controller.SimpleMove(0, 0); }`}]})
];

let browser;
try{
 browser=await launch();
 // ---- 1. Editor: Add Component -------------------------------------------------------------
 {
  const context=await browser.newContext({viewport:{width:1440,height:960}}),page=await context.newPage();
  page.on('pageerror',e=>errors.push('editor: '+e.message));page.on('dialog',d=>d.accept());
  await page.goto('http://127.0.0.1:'+editorServer.address().port,{waitUntil:'load'});
  await page.locator('body.reference-engine').waitFor();
  await page.evaluate(new Function(`return (async()=>{
   const [{createProject},{state,notify}]=await Promise.all([${load('project-hub.js')},${load('state.js')}]);
   createProject('Physique Unity','3d');
   state.entities.push({id:5,name:'Caisse',type:'mesh3d',x:0,y:0,w:64,h:128,depth3d:64,elevation3d:0,color:'#b2ccff'});
   state.selected=[5];state.nextId=6;notify();
  })()`));
  await page.locator('#hubClose').click().catch(()=>{});
  for(const [query,name,key] of [['character controller','Character Controller','characterController'],['box collider','Box Collider','boxCollider'],['wheel collider','Wheel Collider','wheelCollider'],['tissu','Cloth','cloth']]){
   const opener=page.locator('#objectComponentBrowser>summary');await opener.scrollIntoViewIfNeeded();await opener.click();
   await page.keyboard.type(query);await page.waitForTimeout(250);
   const first=await page.locator('body>.unity-component-popup .component-browser-option strong').first().textContent();
   assert.ok(first.startsWith(name),query+' → '+first);
   await page.keyboard.press('Enter');
   await page.waitForFunction(new Function('key',`return (async()=>!!(await ${load('state.js')}).state.entities.find(o=>o.id===5)?.[key])()`),key);
   checks.push('Add Component « '+query+' » → '+name);
  }
  const added=await page.evaluate(new Function(`return (async()=>structuredClone((await ${load('state.js')}).state.entities.find(o=>o.id===5)))()`));
  assert.deepEqual([added.characterController.radius,added.characterController.height],[.5,2],'Character Controller fitted to the 1 × 2 m object');
  const titles=await page.locator('#properties .inspector-component').evaluateAll(nodes=>nodes.map(n=>n.dataset.componentTitle||n.querySelector('summary')?.textContent||''));
  for(const name of ['Character Controller','Box Collider','Wheel Collider','Cloth'])assert.ok(titles.some(t=>t.includes(name)),'Inspector card '+name+': '+titles.join(' | '));
  const cc=page.locator('#properties .inspector-component').filter({hasText:'Character Controller'}).first();
  await cc.locator(':scope>summary').click().catch(()=>{});
  const fields=await cc.textContent();
  for(const label of ['Slope Limit','Step Offset','Skin Width','Radius','Height'])assert.ok(fields.includes(label),'field '+label);
  await page.screenshot({path:path.join(output,'editor-inspector.png')});
  checks.push('Inspector shows Character Controller (Slope Limit, Step Offset, Skin Width, Radius, Height), Box Collider, Wheel Collider, Cloth');
  await context.close();
 }
 // ---- 2. Exported game ---------------------------------------------------------------------
 const folder=await exportScene({entities,mode:'3d',id:'unity-physics',title:'Physique Unity',project:{physics3d:'rapier'}});
 const {server,origin}=await serve(folder);
 try{
  const context=await browser.newContext({viewport:{width:1280,height:800}});
  const page=await play(context,origin,{errors});
  const read=()=>page.evaluate(async()=>{
   const {state}=await globalThis.__WARLIKE_IMPORT__('js/core/state.js'),{clothVertices}=await globalThis.__WARLIKE_IMPORT__('js/core/cloth-3d.js');
   const o=id=>state.entities.find(e=>e.id===id),f=id=>o(id)?.warScripts?.[0]?.runtime;
   const cloth=clothVertices(o(50));
   return {player:{x:o(10).x,z:o(10).elevation3d,fields:f(10)?.fields,error:f(10)?.error},ball:{z:o(21).elevation3d,fields:f(21)?.fields,error:f(21)?.error},
    door:o(25).rotation,car:{y:o(30).y,rotation:o(30).rotation,fields:f(30)?.fields,error:f(30)?.error},wheel:{x:o(31).x,y:o(31).y,spin:o(31).rotationX3d,yaw:o(31).rotation},arm:{x:o(41).x,z:o(41).elevation3d},
    slider:{x:o(61).x,z:o(61).elevation3d,error:f(61)?.error},banner:(()=>{const v=clothVertices(o(51));if(!v)return null;let top=-Infinity,bottom=Infinity;for(let i=1;i<v.points.length;i+=3){top=Math.max(top,v.points[i]);bottom=Math.min(bottom,v.points[i])}return {source:v.source,vertices:v.points.length/3,triangles:v.triangles.length/3,top,bottom}})(),
    cloth:cloth?{top:cloth.points[1],bottom:cloth.points[(cloth.rows-1)*cloth.cols*3+1]}:null};
  });
  const start=await read();
  const done=await until(page,async()=>{
   const {state}=await globalThis.__WARLIKE_IMPORT__('js/core/state.js'),o=id=>state.entities.find(e=>e.id===id);
   return o(10).x>200&&(o(10).warScripts[0].runtime?.fields?.flags&1)&&o(21).warScripts[0].runtime?.fields?.landed&&Math.abs(o(30).y+640)>64&&Math.abs(o(41).x-448)>8;
  },null,{timeout:20000}).then(read).catch(async e=>{console.log('STATE',JSON.stringify(await read()),await page.evaluate(async()=>{const s=(await globalThis.__WARLIKE_IMPORT__('js/core/runtime-session.js')).runtimeSession;return JSON.stringify({phase:s.phase,diag:s.diagnostics?.slice?.(0,8)})}));throw e});
  const end=done;
  await page.screenshot({path:path.join(output,'game-play.png')});
  // Close-ups: the car with its wheels, then the two cloths.
  for(const [name,id,radius] of [['game-car',30,7],['game-cloth',50,9]]){
   await page.evaluate(async([id,radius])=>{const {view3d}=await globalThis.__WARLIKE_IMPORT__('js/core/viewport-3d-shared.js'),{state}=await globalThis.__WARLIKE_IMPORT__('js/core/state.js');const o=state.entities.find(e=>e.id===id);view3d.target=[o.x/64+(o.w||64)/128,o.elevation3d+.6,o.y/64+(o.depth3d||64)/128];view3d.radius=radius;view3d.pitch=.35;view3d.yaw=.6},[id,radius]);
   await page.waitForTimeout(400);await page.screenshot({path:path.join(output,name+'.png')});
  }
  for(const part of [end.player,end.ball,end.car])assert.equal(part.error||'','',JSON.stringify(part));
  // Character Controller.
  assert.ok(end.player.x+32<=256+2&&end.player.x>200,'stopped at the wall: '+end.player.x);
  assert.equal(end.player.fields.grounded,true);
  assert.ok(end.player.fields.flags&1,'CollisionFlags.Sides against the wall: '+end.player.fields.flags);
  checks.push('Character Controller: controller.Move walks over the step, stops at the wall (flags '+end.player.fields.flags+', isGrounded true)');
  // Trigger and collision messages.
  assert.equal(end.ball.fields.zone,'Zone');assert.equal(end.ball.fields.landed,'Sol');assert.ok(end.ball.z<.1,'ball on the floor: '+end.ball.z);
  checks.push('Sphere Collider + Rigidbody: OnTriggerEnter("Zone") through Is Trigger, OnCollisionEnter("Sol") on landing');
  // Hinge.
  assert.ok(Math.abs(Number(end.door)||0)>30,'door turned: '+end.door);
  checks.push('Hinge Joint motor: door turned '+Math.round(Number(end.door))+'°');
  // Car.
  assert.ok(Math.abs(end.car.y-start.car.y)>64,'car drove: '+(end.car.y-start.car.y));
  assert.equal(end.car.fields.grounded,true);assert.ok(Math.abs(end.car.fields.rpm)>1,'rpm '+end.car.fields.rpm);
  checks.push('Wheel Collider ×4: SetMotorTorque drove the car '+(Math.abs(end.car.y-start.car.y)/64).toFixed(1)+' m, RPM '+Math.round(end.car.fields.rpm));
  // The wheel objects follow: they moved with the car, spin, and the steered car turned right.
  assert.ok(Math.hypot(end.wheel.x-start.wheel.x,end.wheel.y-start.wheel.y)>48,'wheel object moved with the car: '+JSON.stringify([start.wheel,end.wheel]));
  assert.notEqual(Math.round(end.wheel.spin),Math.round(start.wheel.spin||0),'wheel spins');
  assert.ok(Number(end.car.rotation)>1,'positive Steer Angle turned the car right: '+end.car.rotation);
  checks.push('Wheels: the wheel objects follow the car, spin and steer; Steer Angle 15° turned the car '+Math.round(end.car.rotation)+'° to the right');
  // Steep slope.
  assert.equal(end.slider.error||'','');
  assert.ok(end.slider.z<1&&Math.abs(end.slider.x-784)>64,'slid down the 60° slope: '+JSON.stringify(end.slider));
  checks.push('Character Controller on a 60° slope (Slope Limit 45°): slid '+(Math.abs(end.slider.x-784)/64).toFixed(1)+' m down');
  // Cloth on the GLB banner.
  assert.ok(end.banner&&end.banner.source==='mesh'&&end.banner.vertices>8&&end.banner.triangles>4,'banner cloth uses its GLB mesh: '+JSON.stringify(end.banner));
  assert.ok(Math.abs(end.banner.top-3.7)<.02,'banner top pinned: '+end.banner.top);
  checks.push('Cloth on the GLB banner: '+end.banner.vertices+' welded vertices, '+end.banner.triangles+' triangles of the model, top pinned');
  // Articulation.
  assert.ok(Math.abs(end.arm.x-432)<6&&Math.abs(end.arm.z-.567)<.08,'arm at −60°: '+JSON.stringify(end.arm));
  checks.push('Articulation Body: revolute drive holds the arm at −60°');
  // Cloth simulated and drawn instead of the box.
  assert.ok(end.cloth&&Math.abs(end.cloth.top-3.5)<1e-3&&end.cloth.bottom<end.cloth.top-1.5,'cloth: '+JSON.stringify(end.cloth));
  const drawn=await page.evaluate(async()=>{
   const canvas=document.getElementById('canvas3d'),gl=canvas.getContext('webgl2')||canvas.getContext('webgl');
   const {clothTriangles}=await globalThis.__WARLIKE_IMPORT__('js/core/cloth-3d.js'),{state}=await globalThis.__WARLIKE_IMPORT__('js/core/state.js');
   return {triangles:clothTriangles(state.entities).length/21,canvas:!!gl};
  });
  assert.ok(drawn.triangles>=11*11*2,'cloth triangles '+drawn.triangles);
  checks.push('Cloth: pinned top edge, hangs '+(end.cloth.top-end.cloth.bottom).toFixed(2)+' m, '+drawn.triangles+' triangles drawn');
  await context.close();
 }finally{server.close()}
 assert.deepEqual(errors,[],'no browser JavaScript errors');
 report.result='PASS';console.log(JSON.stringify(report,null,1));
}catch(error){report.error=String(error?.stack||error);console.log(JSON.stringify(report,null,1));process.exitCode=1}
finally{
 await writeFile(path.join(output,'report.json'),JSON.stringify(report,null,2));
 await browser?.close();editorServer.closeAllConnections();await new Promise(done=>editorServer.close(done));
}
