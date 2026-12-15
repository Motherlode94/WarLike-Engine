// Real-browser check of the Scene View navigation and selection lots ED.SC.01 to ED.SC.08,
// driven with the real mouse and keyboard on the 3D editor canvas:
//   · ED.SC.06  a click selects the object under the pointer, Ctrl adds, a click on nothing deselects;
//   · ED.SC.01  Alt + left drag orbits around the target: angles follow the pointer, pitch is limited,
//               target and distance do not move;
//   · ED.SC.03  middle drag pans: the target slides by the documented amount, angles and distance stay;
//   · ED.SC.02  the wheel zooms toward the pointer: the point under the cursor stays on its pixel,
//               zooming back out returns to the start, the distance stays within the editor limits;
//   · ED.SC.07  double-click climbs child → parent → grandparent → child; Shift+P and Shift+C;
//   · ED.SC.08  the selection rectangle selects visible objects and leaves hidden ones out.
// Navigation never changes the scene data, the selection (except where it should) or the undo history.
// Usage: node scripts/test-scene-view-navigation-browser.mjs      (WARLIKE_CHROMIUM=/path/to/chrome)
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {serve,launch} from './ws-export-browser.mjs';
import {ORBIT_RATE,PITCH_LIMIT,PAN_GAIN,PAN_MIN_HEIGHT} from '../js/core/editor-navigation-3d.js';

const root=path.resolve(import.meta.dirname,'..'),out=path.join(root,'.validation-tools/scene-view-navigation');
await mkdir(out,{recursive:true});
const L=m=>`(globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/${m}'):import('/js/${m}'))`;
const run=(p,code,arg=null)=>p.evaluate(new Function('arg',`return (async()=>{${code}})()`),arg);
const report={result:'FAIL',checks:[],errors:[]};
const mark=m=>{report.checks.push(m);console.log(m);};
const near=(a,b,tolerance,label)=>assert.ok(Math.abs(a-b)<=tolerance,label+': '+a+' vs '+b+' (±'+tolerance+')');
let server,browser,page;

const START={target:[0,.8,0],yaw:.4,pitch:.6,radius:12};
// Grand (20) › Parent (10) › Child (3); Other (4) stands alone; Hidden (5) is hidden in the editor.
async function seed(selected=[],view=START){
 return run(page,`const [{state,notify},{resetHistory,record},{view3d},{editorPacing},{toolsState},{updateEditorEntityHierarchy3d}]=await Promise.all([
  ${L('core/state.js')},${L('core/history.js')},${L('core/viewport-3d-shared.js')},${L('core/frame-pacing.js')},${L('core/view-options.js')},${L('core/scene-graph-v2.js')}]);
  const object=(id,name,x,y,w=80,h=80)=>({id,name,type:'mesh3d',assetId:'primitive-cube',shape:'box',meshShape:'box',x,y,w,h,depth3d:w,elevation3d:0,rotation:0,color:'#85abc7',visible:true,collision3d:false});
  state.entities=[object(20,'Grand',-300,-200,96,96),{...object(10,'Parent',-128,-64,96,96),parentId:20},{...object(3,'Child',-10,-50,48,48),parentId:10},object(4,'Other',150,-32,80,80),{...object(5,'Hidden',300,50),editorHidden:true}];
  state.selected=arg.selected;state.nextId=30;toolsState.snap=false;
  updateEditorEntityHierarchy3d(state.entities);Object.assign(view3d,{target:[...arg.view.target],yaw:arg.view.yaw,pitch:arg.view.pitch,radius:arg.view.radius});
  editorPacing.enabled=false;resetHistory();record('Navigation baseline');notify();return JSON.stringify(state.entities);`,{selected,view});
}
const frames=(count=3)=>page.evaluate(n=>new Promise(resolve=>{const step=()=>--n<=0?resolve():requestAnimationFrame(step);requestAnimationFrame(step);}),count);
const view=()=>run(page,`const {view3d}=await ${L('core/viewport-3d-shared.js')};return {target:[...view3d.target],yaw:view3d.yaw,pitch:view3d.pitch,radius:view3d.radius};`);
const selected=()=>run(page,`return [...(await ${L('core/state.js')}).state.selected];`);
const entities=()=>run(page,`return JSON.stringify((await ${L('core/state.js')}).state.entities);`);
const history=()=>page.locator('#history button').count();
const canvasBox=()=>page.locator('#canvas3d').boundingBox();
// Screen position of an object's centre, and of any world point, through the camera the view last drew with.
const objectPoint=id=>run(page,`const [{state},{view3d,objectBounds3d},{project3d}]=await Promise.all([${L('core/state.js')},${L('core/viewport-3d-shared.js')},${L('core/viewport-3d-picking.js')}]);
 const r=document.getElementById('canvas3d').getBoundingClientRect(),b=objectBounds3d(state.entities.find(o=>o.id===arg)),p=project3d([b.x,b.y,b.z],view3d.lastCamera,r.width,r.height);return {x:r.left+p.x,y:r.top+p.y};`,id);
const worldPoint=point=>run(page,`const [{view3d},{project3d}]=await Promise.all([${L('core/viewport-3d-shared.js')},${L('core/viewport-3d-picking.js')}]);
 const r=document.getElementById('canvas3d').getBoundingClientRect(),p=project3d(arg,view3d.lastCamera,r.width,r.height);return p?{x:r.left+p.x,y:r.top+p.y}:null;`,point);
// The world point the wheel zoom anchors on for a pointer position: same ray and same plane as the editor uses.
const zoomAnchor=at=>run(page,`const [{view3d},{sceneRay3d},{zoomAnchor3d}]=await Promise.all([${L('core/viewport-3d-shared.js')},${L('core/viewport-3d-picking.js')},${L('core/scene-zoom-3d.js')}]);
 const r=document.getElementById('canvas3d').getBoundingClientRect();return zoomAnchor3d(sceneRay3d(arg.x-r.left,arg.y-r.top,view3d.lastCamera,r.width,r.height),view3d);`,at);
// A canvas pixel with no object under it and no overlay above it (view gizmo, toolbars), found by probing.
const emptyPoint=()=>run(page,`const {view3d}=await ${L('core/viewport-3d-shared.js')};const c=document.getElementById('canvas3d'),r=c.getBoundingClientRect();
 for(let gy=1;gy<10;gy++)for(let gx=1;gx<10;gx++){const x=r.left+r.width*gx/10,y=r.top+r.height*gy/10;if(document.elementFromPoint(x,y)===c&&!view3d.pickAt(x,y))return {x,y};}
 throw Error('Aucun point vide dans la vue');`);
async function drag(start,end,{button='left',modifier=null,steps=12}={}){
 if(modifier)await page.keyboard.down(modifier);
 await page.mouse.move(start.x,start.y);await page.mouse.down({button});await page.mouse.move(end.x,end.y,{steps});await page.mouse.up({button});
 if(modifier)await page.keyboard.up(modifier);await frames();
}
// Waits until the smoothed zoom has stopped moving.
async function settled(){let last=-1;for(let i=0;i<120;i++){await frames(4);const r=(await view()).radius;if(Math.abs(r-last)<1e-7)return r;last=r;}throw Error('Le zoom ne se stabilise pas');}

try{
 server=await serve(root);browser=await launch();
 const context=await browser.newContext({viewport:{width:1440,height:960}});page=await context.newPage();page.setDefaultTimeout(45000);
 page.on('pageerror',e=>report.errors.push(e.message));page.on('dialog',d=>d.accept());
 await page.goto(server.origin,{waitUntil:'load'});await page.locator('body.reference-engine').waitFor();
 await run(page,`return (await ${L('core/project-hub.js')}).createProject('ED.SC Scene View','3d');`);
 await page.locator('#hubClose').click();await page.locator('#hubOverlay').waitFor({state:'hidden'});
 await page.locator('.scene-tools [data-tool="move"]').first().click();
 const limits=await run(page,`const m=await ${L('core/viewport-3d-shared.js')};return {min:m.EDITOR_MIN_RADIUS_3D,max:m.EDITOR_MAX_RADIUS_3D};`);

 // ---------- ED.SC.06: picking ----------
 let scene=await seed();await frames(6);
 let p=await objectPoint(4);await page.mouse.click(p.x,p.y);assert.deepEqual(await selected(),[4],'click selects the object under the pointer');
 p=await objectPoint(3);await page.mouse.click(p.x,p.y);assert.deepEqual(await selected(),[3],'a click on a child selects the child itself');
 p=await objectPoint(4);await page.keyboard.down('Control');await page.mouse.click(p.x,p.y);await page.keyboard.up('Control');assert.deepEqual(await selected(),[3,4],'Ctrl adds');
 const box=await canvasBox(),empty=await emptyPoint();await page.mouse.click(empty.x,empty.y);assert.deepEqual(await selected(),[],'a click on nothing deselects (at '+JSON.stringify(empty)+')');
 p=await objectPoint(5);await page.mouse.click(p.x,p.y);assert.ok(!(await selected()).includes(5),'an object hidden in the editor cannot be picked');
 assert.equal(await entities(),scene,'selecting changes no scene data');assert.equal(await history(),1,'selecting adds no undo entry');
 mark('ED.SC.06 click picks the object under the pointer, Ctrl adds, empty space deselects, hidden objects are skipped');

 // ---------- ED.SC.01: orbit ----------
 scene=await seed([4]);await frames(6);
 const centre={x:box.x+box.width/2,y:box.y+box.height/2};
 await drag(centre,{x:centre.x+100,y:centre.y+40},{modifier:'Alt'});
 let v=await view();
 near(v.yaw,START.yaw-100*ORBIT_RATE,1e-6,'orbit yaw follows the pointer');near(v.pitch,START.pitch+40*ORBIT_RATE,1e-6,'orbit pitch follows the pointer');
 assert.deepEqual(v.target,START.target,'orbit keeps its target');assert.equal(v.radius,START.radius,'orbit keeps its distance');
 await drag(centre,{x:centre.x,y:centre.y+400},{modifier:'Alt'});near((await view()).pitch,PITCH_LIMIT,1e-9,'pitch stops at its upper limit');
 await drag(centre,{x:centre.x,y:centre.y-430},{modifier:'Alt',steps:30});near((await view()).pitch,-PITCH_LIMIT,1e-9,'pitch stops at its lower limit');
 assert.deepEqual(await selected(),[4],'orbiting keeps the selection');assert.equal(await entities(),scene,'orbiting changes no scene data');assert.equal(await history(),1,'orbiting adds no undo entry');
 mark('ED.SC.01 Alt + left drag orbits by '+ORBIT_RATE+' rad per pixel, pitch limited to ±'+PITCH_LIMIT+', target, distance, selection and scene untouched');

 // ---------- ED.SC.03: pan ----------
 scene=await seed([4]);await frames(6);
 const before=await objectPoint(4);
 await drag(centre,{x:centre.x+120,y:centre.y+60},{button:'middle'});
 v=await view();
 near(v.yaw,START.yaw,1e-12,'pan keeps yaw');near(v.pitch,START.pitch,1e-12,'pan keeps pitch');assert.equal(v.radius,START.radius,'pan keeps its distance');
 const moved=Math.hypot(v.target[0]-START.target[0],v.target[1]-START.target[1],v.target[2]-START.target[2]),amount=START.radius/Math.max(PAN_MIN_HEIGHT,box.height)*PAN_GAIN;
 near(moved,Math.hypot(120,60)*amount,Math.hypot(120,60)*amount*.02,'pan distance is proportional to the drag and to the orbit distance');
 const after=await objectPoint(4);assert.ok(after.x-before.x>40&&after.y-before.y>15,'the scene follows the hand: '+JSON.stringify([before,after]));
 await drag({x:centre.x+120,y:centre.y+60},centre,{button:'middle'});v=await view();
 for(let i=0;i<3;i++)near(v.target[i],START.target[i],1e-9,'dragging back returns the target');
 assert.deepEqual(await selected(),[4],'panning keeps the selection');assert.equal(await entities(),scene,'panning changes no scene data');assert.equal(await history(),1,'panning adds no undo entry');
 mark('ED.SC.03 middle drag pans proportionally to distance, without turning or zooming, and returns exactly when dragged back');

 // ---------- ED.SC.02: zoom toward the pointer ----------
 scene=await seed([4]);await frames(6);
 const at=await objectPoint(4);assert.ok(Math.hypot(at.x-centre.x,at.y-centre.y)>60,'the zoom is tested away from the view centre');
 await page.mouse.move(at.x,at.y);await frames();
 const anchor=await zoomAnchor(at),anchorBefore=await worldPoint(anchor);
 near(anchorBefore.x,at.x,1.5,'the anchor is under the pointer');near(anchorBefore.y,at.y,1.5,'the anchor is under the pointer');
 await page.mouse.wheel(0,-360);const closer=await settled();
 assert.ok(closer<START.radius*.85,'wheel up zooms in: '+closer);
 let anchorAfter=await worldPoint(anchor);
 near(anchorAfter.x,at.x,2,'the point under the pointer stays on its pixel (x)');near(anchorAfter.y,at.y,2,'the point under the pointer stays on its pixel (y)');
 v=await view();assert.ok(Math.hypot(v.target[0]-START.target[0],v.target[2]-START.target[2])>.05,'the target moved toward the pointer, not only the distance');
 near(v.yaw,START.yaw,1e-12,'zoom keeps yaw');near(v.pitch,START.pitch,1e-12,'zoom keeps pitch');
 await page.screenshot({path:path.join(out,'zoom-to-pointer.png')});
 await page.mouse.wheel(0,360);const back=await settled();v=await view();
 near(back,START.radius,START.radius*1e-3,'zooming back out returns to the starting distance');for(let i=0;i<3;i++)near(v.target[i],START.target[i],.02,'zooming back out returns the target');
 // at the view centre the anchor is the target: only the distance changes
 await page.mouse.move(centre.x,centre.y);await frames();await page.mouse.wheel(0,-240);await settled();v=await view();
 assert.ok(Math.hypot(v.target[0]-START.target[0],v.target[2]-START.target[2])<.08,'zoom at the centre keeps the target: '+JSON.stringify(v.target));
 // limits
 for(let i=0;i<40;i++)await page.mouse.wheel(0,-1200);assert.ok(await settled()>=limits.min-1e-9,'distance never goes below the editor minimum');
 for(let i=0;i<60;i++)await page.mouse.wheel(0,1200);const far=await settled();assert.ok(far<=limits.max+1e-9,'distance never exceeds the editor maximum');
 v=await view();assert.ok(v.target.every(Number.isFinite)&&Number.isFinite(v.radius),'view stays finite at the limits');
 assert.deepEqual(await selected(),[4],'zooming keeps the selection');assert.equal(await entities(),scene,'zooming changes no scene data');assert.equal(await history(),1,'zooming adds no undo entry');
 mark('ED.SC.02 the wheel zooms toward the pointer (point under the cursor within 2 px), returns when reversed, stays within '+limits.min+'…'+limits.max);

 // ---------- ED.SC.07: parents and children ----------
 scene=await seed();await frames(6);
 p=await objectPoint(3);
 await page.mouse.dblclick(p.x,p.y);await frames();assert.deepEqual(await selected(),[10],'double-click on a child climbs to its parent');
 await page.mouse.dblclick(p.x,p.y);await frames();assert.deepEqual(await selected(),[20],'a second double-click climbs to the grandparent');
 await page.mouse.dblclick(p.x,p.y);await frames();assert.deepEqual(await selected(),[3],'a third double-click returns to the object itself');
 p=await objectPoint(4);await page.mouse.dblclick(p.x,p.y);await frames();assert.deepEqual(await selected(),[4],'double-click on an object without parent keeps it selected');
 p=await objectPoint(3);await page.mouse.click(p.x,p.y);assert.deepEqual(await selected(),[3]);
 await page.keyboard.press('Shift+P');assert.deepEqual(await selected(),[10],'Shift+P selects the parent');
 await page.keyboard.press('Shift+P');assert.deepEqual(await selected(),[20],'Shift+P again selects the grandparent');
 await page.keyboard.press('Shift+P');assert.deepEqual(await selected(),[20],'Shift+P on a root changes nothing');
 await page.keyboard.press('Shift+C');assert.deepEqual(await selected(),[20,10,3],'Shift+C selects the whole subtree, in scene order');
 assert.equal(await entities(),scene,'hierarchy selection changes no scene data');assert.equal(await history(),1,'hierarchy selection adds no undo entry');
 mark('ED.SC.07 double-click climbs child → parent → grandparent → child; Shift+P and Shift+C select parent and subtree');

 // ---------- ED.SC.08: selection rectangle ----------
 scene=await seed();await frames(6);
 await drag({x:box.x+12,y:box.y+12},{x:box.x+box.width-12,y:box.y+box.height-12});
 assert.deepEqual(await selected(),[20,10,3,4],'the rectangle selects every visible object, in scene order, and no hidden one');
 const child=await objectPoint(3),other=await objectPoint(4);
 // a small rectangle around one object, started on empty ground next to it
 await seed();await frames(6);const c=await objectPoint(4);
 await drag({x:c.x+70,y:c.y-70},{x:c.x-45,y:c.y+45});
 assert.deepEqual(await selected(),[4],'a small rectangle selects only what it contains: '+JSON.stringify({child,other}));
 assert.equal(await entities(),scene,'rectangle selection changes no scene data');
 mark('ED.SC.08 the selection rectangle selects visible objects by projected centre and leaves hidden ones out');

 assert.deepEqual(report.errors,[],'no page error');
 report.result='PASS';
}catch(error){report.errors.push(String(error?.stack||error));process.exitCode=1;console.error(error);}
finally{
 await writeFile(path.join(out,'report.json'),JSON.stringify(report,null,1)+'\n');
 await browser?.close();server?.server?.close();
 console.log(report.result+': '+report.checks.length+' checks');
}
