// MAN.06 (docs/manipulation-audit.md): F (frame the selection), free look with the right button, axis views and the
// orthographic Scene view, on very small and very large scenes — in a real browser, with the real mouse and keyboard.
//
// Sizes and positions on screen are computed here from the drawn corners; navigation must never change the scene.
import assert from 'node:assert/strict';
import {writeFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import {serve,launch,until} from './ws-export-browser.mjs';

const root=path.resolve(import.meta.dirname,'..'),out=path.join(root,'.validation-tools/scene-camera');
await mkdir(out,{recursive:true});
const L=m=>`(globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/${m}'):import('/js/${m}'))`;
const run=(page,body,arg=null)=>page.evaluate(new Function('arg',`return (async()=>{${body}})()`),arg);
const report={test:'scene-camera-browser',result:'FAIL',checks:[],failures:[],errors:[]};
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


const view=page=>run(page,`const {view3d}=await ${L('core/viewport-3d-shared.js')};return {target:[...view3d.target],yaw:view3d.yaw,pitch:view3d.pitch,radius:view3d.radius,orthographic:!!view3d.orthographic,eye:[...view3d.lastCamera.eye],forward:[...view3d.lastCamera.forward],right:[...view3d.lastCamera.right]}`);
// Drawn corners of an object, on the canvas (0…1 in both directions).
const onScreen=(page,id)=>run(page,`const [{state},{view3d,objectBounds3d},{project3d},{drawnBoxCorners3d}]=await Promise.all([${L('core/state.js')},${L('core/viewport-3d-shared.js')},${L('core/viewport-3d-picking.js')},${L('core/scene-graph-v2.js')}]);
 const r=document.getElementById('canvas3d').getBoundingClientRect(),o=state.entities.find(e=>e.id===arg),p=drawnBoxCorners3d(o,objectBounds3d(o)).map(c=>project3d(c,view3d.lastCamera,r.width,r.height));if(p.some(q=>!q))return null;
 const x=p.map(q=>q.x/r.width),y=p.map(q=>q.y/r.height);return {left:Math.min(...x),right:Math.max(...x),top:Math.min(...y),bottom:Math.max(...y)}`,id);
const framed=(b,label)=>{assert.ok(b,label+': in front of the camera');assert.ok(b.left>=0&&b.right<=1&&b.top>=0&&b.bottom<=1,label+': inside the view '+JSON.stringify(b));assert.ok(Math.max(b.right-b.left,b.bottom-b.top)>.2,label+': large enough '+JSON.stringify(b))};
const box=page=>page.locator('#canvas3d').boundingBox();
const focusKey=async page=>{await page.evaluate(()=>document.activeElement?.blur?.());await page.keyboard.press('f');await frames(page)};
const project=async(page,on)=>{const b=page.locator('#sceneProjectionToggle');if((await b.getAttribute('aria-pressed')==='true')!==on)await b.click();await frames(page)};
const axisView=async(page,id)=>{await page.locator('#sceneOrientationGizmo [data-view="'+id+'"] circle').dispatchEvent('click');await frames(page)};
const settle=async page=>{let last=-1;for(let i=0;i<150;i++){await frames(page);const r=(await view(page)).radius;if(r===last)return;last=r}throw Error('zoom never settles')};

async function threeD(browser,origin){
 const {context,page}=await open(browser,origin,'MAN.06 3D','3d');
 const one="[cube(10,'A',0,0,0,1,1,1),cube(20,'B',4,-3,0,1,2,1)]";
 for(const ortho of [false,true])for(const [name,list] of [['1 m',"[cube(10,'A',6,-4,2,1,1,1)]"],['5 cm',"[cube(10,'A',6,-4,2,.05,.05,.05)]"],['500 m',"[cube(10,'A',60,-40,2,500,500,500)]"],['2 km',"[cube(10,'A',60,-40,2,2000,60,2000)]"],['a 12 m beam turned upright',"[cube(10,'A',6,-4,2,12,.3,.3,{rotationZ3d:90})]"],['a child of a turned parent',"[cube(9,'P',0,0,0,1,1,1,{rotation:50,rotationX3d:20}),cube(10,'A',5,0,1,4,.5,.5,{parentId:9})]"]])
  await check(`F frames ${name} (${ortho?'orthographic':'perspective'})`,async()=>{await seed3d(page,list,[10]);await project(page,ortho);const before=await scene(page);await focusKey(page);framed(await onScreen(page,10),name);assert.deepEqual(await scene(page),before,'the scene is untouched')});
 await project(page,false);
 await check('F frames a selection of two far apart; without a selection, the whole scene',async()=>{
  const list="[cube(10,'A',-30,0,0,1,1,1),cube(20,'B',30,-20,0,1,2,1)]";await seed3d(page,list,[10,20]);await focusKey(page);for(const id of [10,20]){const b=await onScreen(page,id);assert.ok(b&&b.left>=0&&b.right<=1&&b.top>=0&&b.bottom<=1,id+' inside')}
  await seed3d(page,list,[]);await focusKey(page);for(const id of [10,20]){const b=await onScreen(page,id);assert.ok(b&&b.left>=0&&b.right<=1&&b.top>=0&&b.bottom<=1,id+' inside, no selection')}
 });
 await check('F typed in a text field does not move the view',async()=>{await seed3d(page,one,[10],{radius:30});const a=await view(page),f=field(page,'Position X');await f.click();await page.keyboard.press('f');await frames(page);assert.deepEqual((await view(page)).target,a.target);await page.keyboard.press('Escape');await page.evaluate(()=>document.activeElement?.blur?.())});
 await check('Free look: the eye stays, the view turns with the pointer; no context menu, no tool change',async()=>{
  await seed3d(page,one,[10]);await tool(page,'move');const before=await scene(page),a=await view(page),b=await box(page),x=b.x+b.width*.3,y=b.y+b.height*.6;
  await page.mouse.move(x,y);await page.mouse.down({button:'right'});await page.mouse.move(x+90,y-40,{steps:9});await page.mouse.up({button:'right'});await frames(page);const c=await view(page);
  nearAll(c.eye,a.eye,1e-6,'eye');near(c.yaw,a.yaw-90*.009,1e-6,'yaw');near(c.pitch,a.pitch-40*.009,1e-6,'pitch');assert.equal(await page.locator('#warlikeDesktopMenu').isVisible(),false,'no menu');assert.deepEqual(await scene(page),before);
 });
 for(const [key,label,direction] of [['w','forward',v=>v.forward],['s','back',v=>v.forward.map(n=>-n)],['d','right',v=>v.right],['a','left',v=>v.right.map(n=>-n)],['e','up',()=>[0,1,0]],['q','down',()=>[0,-1,0]]])await check(`Free look + ${key.toUpperCase()}: flies ${label}; stops with the button`,async()=>{
  await seed3d(page,one,[10]);await tool(page,'move');const before=await scene(page),a=await view(page),b=await box(page);await page.mouse.move(b.x+b.width*.3,b.y+b.height*.6);await page.mouse.down({button:'right'});
  await page.keyboard.down(key);await page.waitForTimeout(400);await page.mouse.up({button:'right'});await page.keyboard.up(key);await frames(page);const c=await view(page),moved=c.eye.map((v,i)=>v-a.eye[i]),d=direction(a),far=Math.hypot(...moved);
  assert.ok(far>.5,'moved '+far);near(moved.reduce((s,v,i)=>s+v*d[i],0)/far,1,1e-3,'direction');near(c.yaw,a.yaw,1e-9,'yaw');near(c.radius,a.radius,1e-9,'radius');
  await page.waitForTimeout(200);nearAll((await view(page)).eye,c.eye,1e-9,'stopped');assert.ok(await page.locator('.scene-tools [data-tool="move"]').first().evaluate(e=>e.classList.contains('active')),'the Move tool stays active');assert.deepEqual(await scene(page),before);
 });
 for(const ortho of [false,true])for(const [id,forward] of [['+x',[-1,0,0]],['-x',[1,0,0]],['+z',[0,0,-1]],['-z',[0,0,1]],['+y',[0,-1,0]],['-y',[0,1,0]]])await check(`View from ${id.toUpperCase()} (${ortho?'orthographic':'perspective'}): straight along the axis`,async()=>{
  await seed3d(page,one,[10]);await project(page,ortho);await axisView(page,id);const v=await view(page);nearAll(v.forward,forward,1e-6,'forward');assert.ok(v.right.every(Number.isFinite)&&Math.abs(Math.hypot(...v.right)-1)<1e-9,'right side');assert.ok(await onScreen(page,10),'the object is in view');
 });
 await check('Orthographic: the same length has the same size near and far; the target keeps its size when switching',async()=>{
  await seed3d(page,"[cube(10,'A',0,0,0,1,1,1),cube(20,'B',3,-60,0,1,1,1)]",[10],{target:[0,.5,0],yaw:0,pitch:0,radius:10});await project(page,false);const p=await onScreen(page,10);await project(page,true);const a=await onScreen(page,10),b=await onScreen(page,20);
  near(a.right-a.left,b.right-b.left,1e-6,'same width at 60 m');near((a.right-a.left)/(p.right-p.left),1,.08,'the target keeps its size');
 });
 await check('Orthographic: an object in front of the eye is drawn and can be clicked',async()=>{
  await seed3d(page,"[cube(10,'A',0,0,0,1,1,1),cube(20,'B',2,30,0,1,1,1)]",[],{target:[0,.5,0],yaw:0,pitch:0,radius:6});await project(page,true);const b=await onScreen(page,20),r=await box(page);assert.ok(b,'projected');await page.mouse.click(r.x+(b.left+b.right)/2*r.width,r.y+(b.top+b.bottom)/2*r.height);await frames(page);assert.deepEqual(await run(page,`return (await ${L('core/state.js')}).state.selected`),[20]);
 });
 for(const id of ['tilted','+y','+x'])for(const [i,axis] of ['x','y','z'].entries()){if(id==='+y'&&axis==='y'||id==='+x'&&axis==='x')continue;
  await check(`Orthographic ${id} view: the ${axis.toUpperCase()} handle follows the pointer`,async()=>{
   await seed3d(page,one,[10]);await project(page,true);if(id!=='tilted')await axisView(page,id);await tool(page,'move');const n=await historyCount(page),before=await scene(page),h=await handle(page,axis),centre=await screen(page,[0,.5,0]),d=Math.hypot(h.x-centre.x,h.y-centre.y),u={x:(h.x-centre.x)/d,y:(h.y-centre.y)/d};
   await drag(page,h,{x:h.x+u.x*70,y:h.y+u.y*70});const p=(await poses(page))[10],now=await screen(page,[p.x,p.y+.5,p.z]);near(now.x-centre.x,u.x*70,1.5,'x');near(now.y-centre.y,u.y*70,1.5,'y');await undoRedo(page,before,n,'ortho move');
  });}
 for(const ortho of [false,true])await check(`Wheel zoom keeps the point under the pointer (${ortho?'orthographic':'perspective'})`,async()=>{
  await seed3d(page,one,[10],{target:[0,0,0],yaw:.5,pitch:.6,radius:12});await project(page,ortho);const r=await box(page),at={x:r.x+r.width*.35,y:r.y+r.height*.7},ground=()=>run(page,`const g=(await ${L('core/viewport-3d-shared.js')}).view3d.groundAt(arg.x,arg.y);return [g.x/64,g.y/64]`,at),a=await ground();
  await page.mouse.move(at.x,at.y);await page.mouse.wheel(0,-400);await settle(page);const v=await view(page);assert.ok(v.radius<9,'zoomed '+v.radius);nearAll(await ground(),a,.02,'ground point');
 });
 await check('An object 600 m away is selected by a click',async()=>{await seed3d(page,"[cube(10,'A',0,0,0,40,40,40)]",[],{target:[0,20,0],yaw:.4,pitch:.3,radius:600});await project(page,false);const p=await screen(page,[0,20,0]);await page.mouse.click(p.x,p.y);await frames(page);assert.deepEqual(await run(page,`return (await ${L('core/state.js')}).state.selected`),[10])});
 await check('The projection is a preference of the editor: kept after a reload, never in the project; Play is not affected',async()=>{
  await seed3d(page,one,[10]);await project(page,true);await page.screenshot({path:path.join(out,'orthographic.png')});await axisView(page,'+y');await page.screenshot({path:path.join(out,'top.png')});assert.ok(!/orthographic/i.test(JSON.stringify(await scene(page))));
  await page.locator('#play').click();await until(page,new Function(`return ${L('core/runtime-session.js')}.then(m=>m.runtimeSession.phase==='ready')`));await frames(page);assert.notEqual(await run(page,`return (await ${L('core/viewport-3d-shared.js')}).view3d.lastCamera.projection`),'orthographic','the game keeps its camera');await page.locator('#play').click();await until(page,new Function(`return ${L('core/state.js')}.then(m=>!m.state.playing)`));
  await page.reload({waitUntil:'load'});await page.locator('body.reference-engine').waitFor();assert.equal((await run(page,`return !!(await ${L('core/viewport-3d-shared.js')}).view3d.orthographic`)),true);
 });
 await context.close();
}
async function twoD(browser,origin){
 const {context,page}=await open(browser,origin,'MAN.06 2D','2d');
 const seed=async(list,selected)=>{await run(page,`const [{state,notify},{resetHistory,record}]=await Promise.all([${L('core/state.js')},${L('core/history.js')}]);state.entities=arg.list.map(o=>({type:'object',shape:'box',color:'#c08040',...o}));state.nextId=90;state.selected=arg.selected;Object.assign(state.camera,{zoom:1,x:0,y:0});resetHistory();record('Base');notify()`,{list,selected});await frames(page)};
 const seen=id=>run(page,`const {state}=await ${L('core/state.js')};const c=document.getElementById('canvas'),o=state.entities.find(e=>e.id===arg),k=state.camera;return {left:(o.x*k.zoom+k.x)/c.clientWidth,right:((o.x+o.w)*k.zoom+k.x)/c.clientWidth,top:(o.y*k.zoom+k.y)/c.clientHeight,bottom:((o.y+o.h)*k.zoom+k.y)/c.clientHeight}`,id);
 for(const [name,o] of [['a sprite',{id:10,x:3000,y:-900,w:64,h:64}],['a level wider than the view',{id:10,x:-4000,y:200,w:9000,h:400}],['a 6 px detail',{id:10,x:500,y:500,w:6,h:6}]])await check('2D: F centres and fits '+name,async()=>{await seed([{name:'A',...o}],[10]);const before=await scene(page);await focusKey(page);const b=await seen(10);assert.ok(b.left>=0&&b.right<=1&&b.top>=0&&b.bottom<=1,'inside '+JSON.stringify(b));near((b.left+b.right)/2,.5,.01,'centred x');near((b.top+b.bottom)/2,.5,.01,'centred y');assert.deepEqual(await scene(page),before)});
 await check('2D: F without a selection frames the whole scene',async()=>{await seed([{id:10,name:'A',x:-3000,y:0,w:64,h:64},{id:20,name:'B',x:2500,y:900,w:64,h:64}],[]);await focusKey(page);for(const id of [10,20]){const b=await seen(id);assert.ok(b.left>=0&&b.right<=1&&b.top>=0&&b.bottom<=1,id+' inside')}});
 await context.close();
}

let server,browser;
try{server=await serve(root);browser=await launch();await threeD(browser,server.origin);await twoD(browser,server.origin);
 assert.deepEqual(report.errors,[],'no JavaScript error');assert.deepEqual(report.failures,[],'every case passes');report.result='PASS'}
catch(e){report.failure=e.message.split('\n')[0];process.exitCode=1}
finally{await writeFile(path.join(out,'report.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,1));await browser?.close();if(server){server.server.closeAllConnections();await new Promise(r=>server.server.close(r))}}
