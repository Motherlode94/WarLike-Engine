// MAN.05 (docs/manipulation-audit.md): snapping the move handle to corners, edges and surfaces, and the collision an
// object really has in Play after it was resized with the gizmo — in a real browser, with the real mouse.
//
// Snapping: the selection moves along the dragged axis only, as one block, until the active object touches the surface
// under the pointer, or until one of its corners is level with the corner or edge under the pointer.
//
// What it does not prove: imported GLB models as the dragged object (their box is used), free drag without a handle.
import assert from 'node:assert/strict';
import {writeFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import {serve,launch,until} from './ws-export-browser.mjs';

const root=path.resolve(import.meta.dirname,'..'),out=path.join(root,'.validation-tools/snapping-collision');
await mkdir(out,{recursive:true});
const L=m=>`(globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/${m}'):import('/js/${m}'))`;
const run=(page,body,arg=null)=>page.evaluate(new Function('arg',`return (async()=>{${body}})()`),arg);
const report={test:'snapping-collision-browser',result:'FAIL',checks:[],failures:[],errors:[]};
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

async function snap3d(browser,origin){
 const {context,page}=await open(browser,origin,'MAN.05 3D','3d');
 const wall="cube(20,'Mur',3,0,0,1,2,4)";
 await check('Surface: dragged on X to the wall, the side of the object touches it',async()=>{
  await seed3d(page,`[cube(10,'A',-2,0,0,1,1,1),${wall}]`,[10]);await tool(page,'move');await snapping(page,'surface');
  const before=await scene(page),n=await historyCount(page),a=await poses(page);const p=await screen(page,[2.5,1,.3]);await faces(page,p);await drag(page,await handle(page,'x'),p);const b=await poses(page);
  near(b[10].x+b[10].w/2,2.5,1e-6,'contact');only(a[10],b[10],'x','surface X');await undoRedo(page,before,n,'surface X');
 });
 await check('Surface: a turned object touches the wall with its nearest corner',async()=>{
  await seed3d(page,`[cube(10,'A',-2,0,0,1,1,1,{rotation:45}),${wall}]`,[10]);await tool(page,'move');await drag(page,await handle(page,'x'),await screen(page,[2.5,1,.3]));
  near((await poses(page))[10].x,2.5-Math.SQRT1_2,1e-6,'corner contact');
 });
 await check('Surface: dragged down on Y above a table, the base rests on it',async()=>{
  await seed3d(page,`[cube(10,'A',0,0,2.2,1,1,1),cube(20,'Table',0,0,0,3,.75,3)]`,[10]);await tool(page,'move');const a=await poses(page);await drag(page,await handle(page,'y'),await screen(page,[.9,.75,.9]));const b=await poses(page);
  near(b[10].y,.75,1e-6,'base on the table');only(a[10],b[10],'y','surface Y');
 });
 await check('Surface: dragged on X above the ground only, the object follows the pointer without a jump',async()=>{
  await seed3d(page,`[cube(10,'A',-2,0,0,1,1,1)]`,[10]);await tool(page,'move');const a=await poses(page),h=await handle(page,'x'),p0=await screen(page,[-2,.5,0]),p1=await screen(page,[-1.5,.5,0]);
  await drag(page,h,{x:h.x+p1.x-p0.x,y:h.y+p1.y-p0.y});const b=await poses(page);near(b[10].x-a[10].x,.5,.03,'half a metre');only(a[10],b[10],'x','ground X');
 });
 await check('Surface: a selection of two moves as one block, the active object in contact',async()=>{
  await seed3d(page,`[cube(10,'A',-2,1.4,0,1,1,1),cube(11,'B',-3.5,-1,.4,1,1,1),${wall}]`,[11,10]);await tool(page,'move');const before=await scene(page),n=await historyCount(page),a=await poses(page);await drag(page,await handle(page,'x'),await screen(page,[2.5,1,.3]));const b=await poses(page);
  near(b[10].x+.5,2.5,1e-6,'active in contact');near(b[11].x-a[11].x,b[10].x-a[10].x,1e-6,'the other one follows');only(a[11],b[11],'x','other');await undoRedo(page,before,n,'group');
 });
 await check('Surface: a child of a turned parent touches the wall where it is drawn',async()=>{
  await seed3d(page,`[cube(9,'Parent',-3,0,0,1,1,1,{rotation:30}),cube(10,'Enfant',-1.5,0,0,1,1,1,{parentId:9}),${wall}]`,[10]);await tool(page,'move');await drag(page,await handle(page,'x'),await screen(page,[2.5,1,.3]));const b=await poses(page);
  near(b[10].x+.5,2.5,1e-6,'contact');near(b[9].x,-3,1e-6,'the parent stays');
 });
 await check('Surface: an object never snaps to its own child',async()=>{
  await seed3d(page,`[cube(10,'A',-2,0,0,1,1,1),cube(11,'Enfant',-.6,0,0,1,1.4,1,{parentId:10})]`,[10]);await tool(page,'move');const a=await poses(page),h=await handle(page,'x'),p0=await screen(page,[-2,.5,0]),p1=await screen(page,[-1.4,.5,0]);
  await drag(page,h,{x:h.x+p1.x-p0.x,y:h.y+p1.y-p0.y});const b=await poses(page);near(b[10].x-a[10].x,.6,.03,'follows the pointer');near(b[11].x-a[11].x,b[10].x-a[10].x,1e-6,'with its child');
 });
 for(const [mode,point,name] of [['vertex',[2.5,2,2],'corner'],['edge',[2.5,2,.9],'edge']])await check(`${name}: dragged on Y, the top of the object comes level with the ${name} of the wall`,async()=>{
  await seed3d(page,`[cube(10,'A',-1,0,0,1,1,1),${wall}]`,[10]);await tool(page,'move');await snapping(page,mode);const before=await scene(page),n=await historyCount(page),a=await poses(page),p=await screen(page,point);
  // A few pixels inside the drawn wall, near its corner / edge.
  const inside=await screen(page,[2.5,1.9,point[2]-.08]);await drag(page,await handle(page,'y'),{x:p.x+(inside.x-p.x)*.8,y:p.y+(inside.y-p.y)*.8});const b=await poses(page);
  assert.ok(Math.min(Math.abs(b[10].y+1-2),Math.abs(b[10].y-2))<1e-6,'top or base level with 2 m, not '+b[10].y);only(a[10],b[10],'y',name);await undoRedo(page,before,n,name);return 'base at '+b[10].y.toFixed(3)+' m';
 });
 await check('corner: far from any corner, the object just follows the pointer',async()=>{
  await seed3d(page,`[cube(10,'A',-1,0,0,1,1,1),${wall}]`,[10]);await tool(page,'move');await snapping(page,'vertex');const a=await poses(page),h=await handle(page,'y'),p0=await screen(page,[-1,.5,0]),p1=await screen(page,[-1,1.1,0]);
  await drag(page,h,{x:h.x+p1.x-p0.x,y:h.y+p1.y-p0.y});const b=await poses(page);near(b[10].y-a[10].y,.6,.03,'free move');
 });
 await page.screenshot({path:path.join(out,'snapping.png')});await snapping(page,null);await context.close();
}

const playUntilStill=async(page,id,label)=>{
 await page.locator('#play').click();await until(page,new Function(`return ${L('core/runtime-session.js')}.then(m=>m.runtimeSession.phase==='ready')`));
 // At rest: the body has fallen for a while and no longer moves.
 let last=null,still=0;const end=Date.now()+30000;
 while(Date.now()<end){await page.waitForTimeout(250);const p=(await poses(page))[id],e=await run(page,`return (await ${L('core/game-session.js')}).gameSession.elapsed`);still=last&&Math.hypot(p.x-last.x,p.y-last.y,p.z-last.z)<.0005&&e>1?still+1:0;last=p;if(still>=3)return poses(page)}
 throw Error(label+': still moving after 30 s');
};
const stop=async(page,expected,label)=>{await page.locator('#play').click();await until(page,new Function(`return ${L('core/state.js')}.then(m=>!m.state.playing)`));await frames(page);assert.deepEqual(await scene(page),expected,label+': Stop gives back the edited scene')};
async function collide3d(browser,origin){
 const {context,page}=await open(browser,origin,'MAN.05 Play 3D','3d'),body="{rigidbody3d:{enabled:true,mass:1,gravityScale:1}}";
 await check('3D Play: a platform stretched with the gizmo carries a crate where it did not reach before',async()=>{
  await seed3d(page,`[cube(20,'Plateforme',0,0,0,2,.5,2),cube(10,'Caisse',1.35,0,3,.5,.5,.5,${body})]`,[20]);await tool(page,'scale');
  let h=await handle(page,'x'),o=await screen(page,[0,.25,0]);await drag(page,h,{x:h.x+(h.x-o.x)*1.2,y:h.y+(h.y-o.y)*1.2});h=await handle(page,'y');o=await screen(page,[0,.25,0]);await drag(page,h,{x:h.x+(h.x-o.x)*.6,y:h.y+(h.y-o.y)*.6});
  const edited=await scene(page),p=(await poses(page))[20];assert.ok(p.w>2.8&&p.h>.55,`stretched to ${p.w} × ${p.h}`);
  const b=await playUntilStill(page,10,'crate');near(b[10].y,p.h,.03,'the crate rests on the new top');near(b[10].x,1.35,.05,'and does not slide');await page.screenshot({path:path.join(out,'play-3d.png')});await stop(page,edited,'3D');return `top at ${p.h.toFixed(3)} m, crate at ${b[10].y.toFixed(3)} m`;
 });
 await check('3D Play: a child scaled through its parent carries a crate where it is drawn',async()=>{
  await seed3d(page,`[cube(19,'Parent',0,0,0,1,.5,1),cube(20,'Étagère',1.5,0,.5,1,.25,1,{parentId:19}),cube(10,'Caisse',0,0,4,.4,.4,.4,${body})]`,[19]);await tool(page,'scale');
  const h=await handle(page,'x'),o=await screen(page,[0,.25,0]);await drag(page,h,{x:h.x+(h.x-o.x)*.6,y:h.y+(h.y-o.y)*.6});
  const drawn=await run(page,`const [{state,notify},{affineCorrection3d},{objectBounds3d}]=await Promise.all([${L('core/state.js')},${L('core/scene-graph-v2.js')},${L('core/viewport-3d-shared.js')}]);const o=state.entities.find(e=>e.id===20),C=affineCorrection3d(o),b=objectBounds3d(o),at=(x,y,z)=>C?[0,1,2].map(i=>C[i]*x+C[i+4]*y+C[i+8]*z+C[i+12]):[x,y,z],c=at(b.x,b.y+b.h/2,b.z),e=at(b.x+b.w/2,b.y,b.z);
   const crate=state.entities.find(e=>e.id===10);crate.x=(e[0]-.15)*64-crate.w/2;crate.y=c[2]*64-crate.depth3d/2;notify();return {top:c[1],centre:c[0],end:e[0]}`);
  assert.ok(drawn.end-drawn.centre>.6,'the child is drawn stretched: '+(drawn.end-drawn.centre));const b=await playUntilStill(page,10,'crate');near(b[10].y,drawn.top,.03,'the crate rests on the child, near its new end');await page.locator('#play').click();await until(page,new Function(`return ${L('core/state.js')}.then(m=>!m.state.playing)`));
 });
 await check('3D Play: an object snapped to a wall does not overlap it: it stays in place',async()=>{
  await seed3d(page,`[cube(20,'Mur',3,0,0,1,2,4),cube(21,'Sol',0,0,-1,12,1,12),cube(10,'Caisse',-2,0,0,1,1,1,${body})]`,[10]);await tool(page,'move');await snapping(page,'surface');await drag(page,await handle(page,'x'),await screen(page,[2.5,1,.3]));await snapping(page,null);
  const edited=await scene(page),a=(await poses(page))[10],b=(await playUntilStill(page,10,'crate'))[10];near(b.x,a.x,.02,'not pushed out');near(b.y,a.y,.03,'on the ground');await stop(page,edited,'snapped');
 });
 await context.close();
}
async function collide2d(browser,origin){
 const {context,page}=await open(browser,origin,'MAN.05 Play 2D','2d');
 await check('2D Play: a platform enlarged with the gizmo carries a crate on its new top, where it did not reach before',async()=>{
  await run(page,`const [{state,notify},{resetHistory,record},{defaultRigidbody2d}]=await Promise.all([${L('core/state.js')},${L('core/history.js')},${L('core/physics-2d.js')}]);
   state.entities=[{id:20,name:'Plateforme',type:'object',shape:'box',x:200,y:320,w:120,h:40,color:'#c08040',rigidbody2d:{...defaultRigidbody2d(),type:'static',bodyType:'static'}},{id:10,name:'Caisse',type:'object',shape:'box',x:330,y:120,w:24,h:24,color:'#22aa44',rigidbody2d:{...defaultRigidbody2d(),bodyType:'dynamic'}}];
   state.nextId=30;state.selected=[20];Object.assign(state.camera,{zoom:1,x:0,y:0});resetHistory();record('Base');notify()`);await frames(page);await tool(page,'scale');
  const p=await run(page,`const [{state},{gizmoCenter}]=await Promise.all([${L('core/state.js')},${L('core/gizmos-2d.js')}]);const c=document.getElementById('canvas'),r=c.getBoundingClientRect(),g=gizmoCenter([state.entities[0]]);return {x:r.left+(g.x+58)*r.width/c.clientWidth,y:r.top+(g.y+58)*r.height/c.clientHeight}`);
  await drag(page,p,{x:p.x+60,y:p.y+60});const edited=await scene(page),o=edited[0];assert.ok(o.x+o.w>350,'reaches the crate: '+(o.x+o.w));
  await page.locator('#play').click();let y=0,same=0;const end=Date.now()+30000;while(same<4&&Date.now()<end){await page.waitForTimeout(250);const c=(await scene(page)).find(e=>e.id===10);same=c.y>121&&Math.abs(c.y-y)<.02?same+1:0;y=c.y}
  near(y+24,o.y,2,'the crate rests on the new top');await page.screenshot({path:path.join(out,'play-2d.png')});await page.locator('#play').click();await until(page,new Function(`return ${L('core/state.js')}.then(m=>!m.state.playing)`));await frames(page);assert.deepEqual(await scene(page),edited,'Stop gives back the edited scene');
 });
 await context.close();
}

let server,browser;
try{server=await serve(root);browser=await launch();await snap3d(browser,server.origin);await collide3d(browser,server.origin);await collide2d(browser,server.origin);
 assert.deepEqual(report.errors,[],'no JavaScript error');assert.deepEqual(report.failures,[],'every case passes');report.result='PASS'}
catch(e){report.failure=e.message.split('\n')[0];process.exitCode=1}
finally{await writeFile(path.join(out,'report.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,1));await browser?.close();if(server){server.server.closeAllConnections();await new Promise(r=>server.server.close(r))}}
