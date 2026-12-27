// MAN.02 (docs/manipulation-audit.md): the Center handle, composed local rotations and the Rotation / Scale fields
// of the Inspector, in a real browser with the real mouse and keyboard, in 2D and in 3D.
//
// The expected poses are computed here from what is drawn (centre and axes of each object), never with the
// engine's gizmo code: a rotation must be one rigid turn of the whole selection about the handle, on the dragged axis.
//
// What it does not prove: imported GLB models, negative scales, reparenting.
import assert from 'node:assert/strict';
import {writeFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import {serve,launch} from './ws-export-browser.mjs';

const root=path.resolve(import.meta.dirname,'..'),out=path.join(root,'.validation-tools/gizmo-center');
await mkdir(out,{recursive:true});
const L=m=>`(globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/${m}'):import('/js/${m}'))`;
const run=(page,body,arg=null)=>page.evaluate(new Function('arg',`return (async()=>{${body}})()`),arg);
const report={test:'gizmo-center-browser',result:'FAIL',checks:[],failures:[],errors:[]};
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

// ---- 3 × 3 matrices as rows of numbers, column vectors
const mul3=(a,b)=>[0,1,2].map(r=>[0,1,2].map(c=>a[r][0]*b[0][c]+a[r][1]*b[1][c]+a[r][2]*b[2][c]));
const apply=(m,v)=>m.map(r=>r[0]*v[0]+r[1]*v[1]+r[2]*v[2]);
const det=m=>m[0][0]*(m[1][1]*m[2][2]-m[1][2]*m[2][1])-m[0][1]*(m[1][0]*m[2][2]-m[1][2]*m[2][0])+m[0][2]*(m[1][0]*m[2][1]-m[1][1]*m[2][0]);
const inverse=m=>{const d=det(m),c=(a,b,e,f)=>(m[a][b]*m[e][f]-m[a][f]*m[e][b])/d;return [[c(1,1,2,2),-c(0,1,2,2),c(0,1,1,2)],[-c(1,0,2,2),c(0,0,2,2),-c(0,0,1,2)],[c(1,0,2,1),-c(0,0,2,1),c(0,0,1,1)]]};
const sub=(a,b)=>a.map((v,i)=>v-b[i]),length=v=>Math.hypot(...v);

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

// ================================================================== 2D
async function twoD(browser,origin){
 const {context,page,id}=await open(browser,origin,'MAN.02 2D','2d');
 const seed=async(selected,handle)=>{await run(page,`
  const [{state,notify},{resetHistory,record},{setToolHandlePosition}]=await Promise.all([${L('core/state.js')},${L('core/history.js')},${L('core/view-options.js')}]);
  state.entities=[
   {id:10,name:'A',type:'object',shape:'box',x:200,y:160,w:64,h:48,color:'#c08040'},
   {id:11,name:'Enfant',type:'object',shape:'box',parentId:10,x:280,y:170,w:24,h:24,rotation:15,color:'#22aa44'},
   {id:20,name:'B',type:'object',shape:'box',x:360,y:260,w:40,h:80,rotation:30,color:'#2244dd'}];
  state.nextId=30;state.selected=arg.selected;state.camera.zoom=1.5;state.camera.x=-60;state.camera.y=-40;
  setToolHandlePosition(arg.handle);resetHistory();record('Base');notify();`,{selected,handle});await frames(page)};
 const look=()=>run(page,`
  const [{state},{gizmoCenter}]=await Promise.all([${L('core/state.js')},${L('core/gizmos-2d.js')}]);
  const canvas=document.getElementById('canvas'),r=canvas.getBoundingClientRect(),z=state.camera.zoom,at=gizmoCenter(state.selected.map(id=>state.entities.find(o=>o.id===id)));
  return {handle:{x:at.x,y:at.y,sx:r.left+(at.x*z+state.camera.x)*r.width/canvas.clientWidth,sy:r.top+(at.y*z+state.camera.y)*r.height/canvas.clientHeight},
   o:Object.fromEntries(state.entities.map(o=>[o.id,{c:[o.x+o.w/2,o.y+o.h/2],w:o.w,h:o.h,r:o.rotation||0}]))}`);
 // The box around what is drawn, from the corners of each turned rectangle.
 const box=(objects)=>{const p=objects.flatMap(o=>[-1,1].flatMap(i=>[-1,1].map(j=>{const a=o.r*Math.PI/180,x=i*o.w/2,y=j*o.h/2;return [o.c[0]+x*Math.cos(a)-y*Math.sin(a),o.c[1]+x*Math.sin(a)+y*Math.cos(a)]})));
  return [0,1].map(k=>(Math.min(...p.map(v=>v[k]))+Math.max(...p.map(v=>v[k])))/2)};
 const turn=(v,c,deg)=>{const a=deg*Math.PI/180,x=v[0]-c[0],y=v[1]-c[1];return [c[0]+x*Math.cos(a)-y*Math.sin(a),c[1]+x*Math.sin(a)+y*Math.cos(a)]};

 await check('2D Center: the handle is at the centre of the drawn selection; Pivot: on the active object',async()=>{
  await seed([10,20],'center');await tool(page,'move');let a=await look();nearAll([a.handle.x,a.handle.y],box([a.o[10],a.o[20]]),.01,'Center');
  await page.keyboard.press('z');await frames(page);a=await look();nearAll([a.handle.x,a.handle.y],a.o[20].c,.01,'Pivot after Z');
 });
 for(const degrees of [40,-75,150])await check(`2D Center rotate ${degrees}°: the selection turns as one block about the handle`,async()=>{
  await seed([10,20],'center');await tool(page,'rotate');const before=await scene(page),n=await historyCount(page),a=await look(),c=[a.handle.x,a.handle.y];
  await sweep(page,{x:a.handle.sx,y:a.handle.sy},{x:a.handle.sx+56,y:a.handle.sy},degrees);const b=await look();
  const delta=b.o[10].r-a.o[10].r;near(delta,degrees,1,'the angle follows the pointer');
  for(const id of [10,11,20]){near(b.o[id].r-a.o[id].r,delta,.01,id+' turns by the same angle');nearAll(b.o[id].c,turn(a.o[id].c,c,delta),.02,id+' orbits the handle');near(b.o[id].w,a.o[id].w,.01,'size');near(b.o[id].h,a.o[id].h,.01,'size')}
  await undoRedo(page,before,n,'2D Center rotate');
 });
 await check('2D Pivot rotate: each object turns in place',async()=>{
  await seed([10,20],'pivot');await tool(page,'rotate');const before=await scene(page),n=await historyCount(page),a=await look();
  await sweep(page,{x:a.handle.sx,y:a.handle.sy},{x:a.handle.sx+56,y:a.handle.sy},35);const b=await look();
  for(const id of [10,20]){near(b.o[id].r-a.o[id].r,35,1,id+' turns');nearAll(b.o[id].c,a.o[id].c,.02,id+' stays in place')}
  await undoRedo(page,before,n,'2D Pivot rotate');
 });
 await check('2D Center scale: sizes and distances to the handle grow by the same factor',async()=>{
  await seed([10,20],'center');await tool(page,'scale');const before=await scene(page),n=await historyCount(page),a=await look(),c=[a.handle.x,a.handle.y];
  await drag(page,{x:a.handle.sx+58,y:a.handle.sy+58},{x:a.handle.sx+84,y:a.handle.sy+84});const b=await look(),k=b.o[10].w/a.o[10].w;
  assert.ok(k>1.1,'grew '+k);
  for(const id of [10,20]){near(b.o[id].w/a.o[id].w,k,.03,id+' width factor');near(b.o[id].h/a.o[id].h,k,.03,id+' height factor');nearAll(b.o[id].c,a.o[id].c.map((v,i)=>c[i]+(v-c[i])*k),2.5,id+' moves away from the handle')}
  nearAll([b.handle.x,b.handle.y],c,2.5,'the handle does not drift');await undoRedo(page,before,n,'2D Center scale');return `×${k.toFixed(3)}`;
 });
 await check('2D Inspector: Rotation Z and Scale X/Y of a root and of a child',async()=>{
  await seed([10],'pivot');let before=await scene(page),n=await historyCount(page),a=await look();
  await setField(page,'Rotation Z',50);let b=await look();near(b.o[10].r,50,1e-6,'root angle');nearAll(b.o[10].c,a.o[10].c,1e-6,'root in place');near(b.o[11].r,65,1e-6,'child turns');nearAll(b.o[11].c,turn(a.o[11].c,a.o[10].c,50),1e-6,'child orbits');await undoRedo(page,before,n,'2D Rotation Z');
  await seed([10],'pivot');before=await scene(page);n=await historyCount(page);a=await look();const sx=await read(page,'Scale X'),sy=await read(page,'Scale Y');
  await setField(page,'Scale X',sx*2);b=await look();near(b.o[10].w,a.o[10].w*2,.01,'root width');near(b.o[10].h,a.o[10].h,.01,'root height untouched');near(await read(page,'Scale Y'),sy,.001,'Scale Y untouched');nearAll(b.o[10].c,a.o[10].c,.01,'root grows about its pivot');await undoRedo(page,before,n,'2D Scale X');
  await seed([11],'pivot');before=await scene(page);n=await historyCount(page);const world=(await look()).o[11],local=await read(page,'Rotation Z');near(local,15,.001,'the child shows its local angle');
  await setField(page,'Rotation Z',-20);b=await look();near(b.o[11].r,-20,1e-6,'child angle');nearAll(b.o[11].c,world.c,1e-6,'child in place');near(await read(page,'Rotation Z'),-20,.001,'read back');await undoRedo(page,before,n,'2D child Rotation Z');
 });
 await check('2D: save, reload and reopen',async()=>{await seed([10,20],'center');await tool(page,'rotate');const a=await look();await sweep(page,{x:a.handle.sx,y:a.handle.sy},{x:a.handle.sx+56,y:a.handle.sy},25);await page.screenshot({path:path.join(out,'2d.png')});await reopen(page,id,'2D')});
 await context.close();
}

// ================================================================== 3D
async function threeD(browser,origin){
 const {context,page,id}=await open(browser,origin,'MAN.02 3D','3d');
 const AXES=['x','y','z'],KEYS={x:'rotationX3d',y:'rotation',z:'rotationZ3d'};
 const seed=async(selected,handle,{local=false,type='mesh3d'}={})=>{
  await run(page,`
   const [{state,notify},{resetHistory,record},{updateEditorEntityHierarchy3d},{view3d},{setToolHandlePosition}]=await Promise.all([${L('core/state.js')},${L('core/history.js')},${L('core/scene-graph-v2.js')},${L('core/viewport-3d-shared.js')},${L('core/view-options.js')}]);
   const cube=(id,name,x,y,e,w,h,d,rx=0,ry=0,rz=0,extra={})=>({id,name,type:arg.type,assetId:'primitive-cube',shape:'box',meshShape:'box',x,y,elevation3d:e,w,h,depth3d:d,rotation:ry,rotationX3d:rx,rotationZ3d:rz,color:'#85adc7',visible:true,collision3d:false,...extra});
   // Every object starts with a rotation on its three axes: a composed rotation is the case under test.
   state.entities=[cube(10,'A',-96,-64,.5,96,64,64,20,35,10),cube(11,'Enfant',40,-40,1.5,48,32,32,0,25,-15,{parentId:10}),cube(20,'B',140,60,1,64,96,48,-25,60,15)];
   state.nextId=30;updateEditorEntityHierarchy3d(state.entities);state.selected=arg.selected;setToolHandlePosition(arg.handle);
   Object.assign(view3d,{target:[0,1.3,0],yaw:.65,pitch:.45,radius:12});resetHistory();record('Base');notify();`,{selected,handle,type});
  await frames(page);
  const button=page.locator('#gizmoHandleRotation');if((await button.textContent()==='Local')!==local){await page.evaluate(()=>document.activeElement?.blur?.());await page.keyboard.press('x');await frames(page)}
  assert.equal(await button.textContent(),local?'Local':'Global','handle orientation');
 };
 // What is drawn: hierarchy correction · turn about the centre of the box. `m` holds the drawn axes as columns, size excluded.
 const look=()=>run(page,`
  const [{state},{objectBounds3d},{affineCorrection3d}]=await Promise.all([${L('core/state.js')},${L('core/viewport-3d-shared.js')},${L('core/scene-graph-v2.js')}]);
  const deg=Math.PI/180,mul=(a,b)=>[0,1,2].map(r=>[0,1,2].map(c=>a[r][0]*b[0][c]+a[r][1]*b[1][c]+a[r][2]*b[2][c]));
  const of=o=>{const x=(o.rotationX3d||0)*deg,y=-(o.rotation||0)*deg,z=(o.rotationZ3d||0)*deg,c=Math.cos,s=Math.sin;
   const R=mul(mul([[c(y),0,s(y)],[0,1,0],[-s(y),0,c(y)]],[[1,0,0],[0,c(x),-s(x)],[0,s(x),c(x)]]),[[c(z),-s(z),0],[s(z),c(z),0],[0,0,1]]);
   const C=affineCorrection3d(o),b=objectBounds3d(o),p=[b.x,b.y,b.z];
   return {c:C?[0,1,2].map(r=>C[r]*p[0]+C[r+4]*p[1]+C[r+8]*p[2]+C[r+12]):p,m:C?mul([[C[0],C[4],C[8]],[C[1],C[5],C[9]],[C[2],C[6],C[10]]],R):R,size:[o.w/64,o.h/64,o.depth3d/64]}};
  const svg=document.querySelector('svg.warlike-gizmo-3d'),r=svg.getBoundingClientRect(),hub=svg.querySelector(':scope>circle:not([data-gizmo-axis])');
  return {hub:{x:r.left+ +hub.getAttribute('cx'),y:r.top+ +hub.getAttribute('cy')},lines:Object.fromEntries([...svg.querySelectorAll('line[data-gizmo-axis]')].map(n=>[n.dataset.gizmoAxis,{x:r.left+ +n.getAttribute('x2'),y:r.top+ +n.getAttribute('y2')}])),
   o:Object.fromEntries(state.entities.map(o=>[o.id,of(o)]))}`);
 const mid=(...points)=>[0,1,2].map(i=>points.reduce((s,p)=>s+p[i],0)/points.length);
 const at=(l,h,k=.72)=>({x:h.x+(l.x-h.x)*k,y:h.y+(l.y-h.y)*k});
 // The turn that took `a` to `b`, checked to be a pure rotation about `axis`; returns {R, degrees}.
 const turnBetween=(a,b,axis,label)=>{
  const R=mul3(b,inverse(a));near(det(R),1,1e-6,label+': no scale or mirror');nearAll(mul3(R,[0,1,2].map(r=>[0,1,2].map(c=>R[c][r]))).flat(),[1,0,0,0,1,0,0,0,1],1e-6,label+': rigid');
  nearAll(apply(R,axis),axis,1e-6,label+': the dragged axis does not move');return {R,degrees:Math.acos(Math.max(-1,Math.min(1,(R[0][0]+R[1][1]+R[2][2]-1)/2)))*180/Math.PI};
 };
 const unit=v=>v.map(n=>n/length(v)),column=(m,i)=>unit(m.map(r=>r[i]));

 await check('3D Center: the handle is at the middle of the selection; Pivot: on the active object',async()=>{
  const project=p=>run(page,`const [{project3d},{view3d}]=await Promise.all([${L('core/viewport-3d-picking.js')},${L('core/viewport-3d-shared.js')}]);const r=document.getElementById('canvas3d').getBoundingClientRect(),q=project3d(arg,view3d.lastCamera,r.width,r.height);return {x:r.left+q.x,y:r.top+q.y}`,p);
  await seed([10,20],'center');await tool(page,'move');let a=await look(),p=await project(mid(a.o[10].c,a.o[20].c));near(a.hub.x,p.x,1,'Center x');near(a.hub.y,p.y,1,'Center y');
  await page.evaluate(()=>document.activeElement?.blur?.());await page.keyboard.press('z');await frames(page);a=await look();p=await project(a.o[20].c);near(a.hub.x,p.x,1,'Pivot x');near(a.hub.y,p.y,1,'Pivot y');
  await seed([11],'pivot');a=await look();p=await project(a.o[11].c);near(a.hub.x,p.x,1,'child x');near(a.hub.y,p.y,1,'child y');
 });
 for(const type of ['mesh3d','object'])for(const local of [false,true])for(const [i,axis] of AXES.entries()){
  const space=local?'Local':'World';
  await check(`3D Center rotate ${space} ${axis.toUpperCase()} (${type}): one rigid turn of the selection about the handle`,async()=>{
   await seed([10,20],'center',{local,type});await tool(page,'rotate');const before=await scene(page),n=await historyCount(page),a=await look(),c=mid(a.o[10].c,a.o[20].c);
   const direction=local?column(a.o[20].m,i):[0,1,2].map(k=>+(k===i));
   await sweep(page,a.hub,at(a.lines[axis],a.hub),35);const b=await look(),{R,degrees}=turnBetween(a.o[20].m,b.o[20].m,direction,'active');near(degrees,35,1.5,'the angle follows the pointer');
   for(const id of [10,11,20]){nearAll(b.o[id].m.flat(),mul3(R,a.o[id].m).flat(),1e-6,id+' axes');nearAll(b.o[id].c,apply(R,sub(a.o[id].c,c)).map((v,k)=>v+c[k]),1e-6,id+' centre');nearAll(b.o[id].size,a.o[id].size,1e-9,id+' size')}
   await undoRedo(page,before,n,label(space,axis));
  });
 }
 function label(space,axis){return 'rotate '+space+' '+axis}
 for(const target of [10,11])for(const [i,axis] of AXES.entries())await check(`3D Local rotate ${axis.toUpperCase()} of ${target===10?'a root':'a child of a turned parent'}: two composed turns about its own axis, in place`,async()=>{
  await seed([target],'pivot',{local:true});await tool(page,'rotate');
  for(const degrees of [35,-50]){
   const before=await scene(page),n=await historyCount(page),a=await look(),direction=column(a.o[target].m,i);
   await sweep(page,a.hub,at(a.lines[axis],a.hub),degrees);const b=await look(),{R,degrees:turned}=turnBetween(a.o[target].m,b.o[target].m,direction,'object');near(turned,Math.abs(degrees),1.5,'the angle follows the pointer');
   nearAll(b.o[target].c,a.o[target].c,1e-6,'turns in place');
   if(target===10){nearAll(b.o[11].m.flat(),mul3(R,a.o[11].m).flat(),1e-6,'child axes');nearAll(b.o[11].c,apply(R,sub(a.o[11].c,a.o[10].c)).map((v,k)=>v+a.o[10].c[k]),1e-6,'child centre')}
   else nearAll(b.o[10].c,a.o[10].c,1e-9,'the parent does not move');
   await undoRedo(page,before,n,'composed rotation');
  }
 });
 for(const [i,axis] of AXES.entries())await check(`3D Center scale ${axis.toUpperCase()}: sizes and distances to the handle grow by the same factor`,async()=>{
  await seed([10,20],'center');
  // Upright objects: the scale axis is the same for both and is a world axis.
  await run(page,`const [{state,notify},{updateEditorEntityHierarchy3d},{resetHistory,record}]=await Promise.all([${L('core/state.js')},${L('core/scene-graph-v2.js')},${L('core/history.js')}]);for(const id of [10,20])Object.assign(state.entities.find(o=>o.id===id),{rotation:0,rotationX3d:0,rotationZ3d:0});updateEditorEntityHierarchy3d(state.entities,{worldOverrideIds:new Set([10,20])});resetHistory();record('Base');notify()`);
  await tool(page,'scale');const before=await scene(page),n=await historyCount(page),a=await look(),h=a.hub,l=at(a.lines[axis],h),u=unit([l.x-h.x,l.y-h.y]);
  await drag(page,l,{x:l.x+u[0]*40,y:l.y+u[1]*40});const b=await look(),k=b.o[20].size[i]/a.o[20].size[i];assert.ok(k>1.1,'grew '+k);
  const base=s=>i===1?s.c[1]-s.size[1]/2:s.c[i],handle=i===1?Math.min(base(a.o[10]),base(a.o[20])):(base(a.o[10])+base(a.o[20]))/2;
  for(const o of [10,20]){near(b.o[o].size[i]/a.o[o].size[i],k,1e-6,o+' factor');for(const j of [0,1,2])if(j!==i){near(b.o[o].size[j],a.o[o].size[j],1e-9,o+' other size');near(b.o[o].c[j],a.o[o].c[j],1e-6,o+' does not drift')}
   near(base(b.o[o])-handle,(base(a.o[o])-handle)*k,1e-6,o+' moves away from the handle')}
  await undoRedo(page,before,n,'Center scale');return `×${k.toFixed(3)}`;
 });
 for(const target of [10,11])await check(`3D Inspector Rotation X, Y, Z of ${target===10?'a root':'a child'}: the typed value is kept, the others too, the object turns in place`,async()=>{
  for(const [axis,value] of [['X',-40],['Y',110],['Z',65]]){
   await seed([target],'pivot');const before=await scene(page),n=await historyCount(page),a=await look(),shown=await Promise.all(['X','Y','Z'].map(x=>read(page,'Rotation '+x)));
   await setField(page,'Rotation '+axis,value);const b=await look();
   for(const [k,x] of ['X','Y','Z'].entries())near(await read(page,'Rotation '+x),x===axis?value:shown[k],.002,'field '+x+' after '+axis);
   nearAll(b.o[target].c,a.o[target].c,1e-6,'in place after '+axis);near(det(b.o[target].m),det(a.o[target].m),1e-6,'no scale after '+axis);
   if(target===10){const R=mul3(b.o[10].m,inverse(a.o[10].m));nearAll(b.o[11].m.flat(),mul3(R,a.o[11].m).flat(),1e-6,'child axes after '+axis);nearAll(b.o[11].c,apply(R,sub(a.o[11].c,a.o[10].c)).map((v,k)=>v+a.o[10].c[k]),1e-6,'child centre after '+axis)}
   await undoRedo(page,before,n,'Rotation '+axis);
  }
 });
 for(const target of [10,11])await check(`3D Inspector Scale X, Y, Z of ${target===10?'a root':'a child'}: only that size changes`,async()=>{
  for(const [i,axis] of ['X','Y','Z'].entries()){
   await seed([target],'pivot');const before=await scene(page),n=await historyCount(page),a=await look(),shown=await Promise.all(['X','Y','Z'].map(x=>read(page,'Scale '+x)));
   await setField(page,'Scale '+axis,shown[i]*1.5);const b=await look();
   for(const [k,x] of ['X','Y','Z'].entries())near(await read(page,'Scale '+x),k===i?shown[k]*1.5:shown[k],.002,'field '+x+' after '+axis);
   nearAll(b.o[target].size,a.o[target].size.map((v,k)=>k===i?v*1.5:v),.002,'sizes after '+axis);nearAll(b.o[target].m.flat(),a.o[target].m.flat(),1e-6,'orientation after '+axis);
   await undoRedo(page,before,n,'Scale '+axis);
  }
 });
 await check('3D: the Inspector follows a Local rotation as soon as the drag ends',async()=>{
  await seed([20],'pivot',{local:true});await tool(page,'rotate');const a=await look();await sweep(page,a.hub,at(a.lines.x,a.hub),30);const o=(await scene(page)).find(e=>e.id===20);
  for(const [axis,key] of Object.entries(KEYS))near(await read(page,'Rotation '+axis.toUpperCase()),o[key],.001,'Rotation '+axis);
 });
 await check('3D: save, reload and reopen',async()=>{await seed([10,20],'center',{local:true});await tool(page,'rotate');const a=await look();await sweep(page,a.hub,at(a.lines.y,a.hub),30);await page.screenshot({path:path.join(out,'3d.png')});await reopen(page,id,'3D')});
 await context.close();
}

let server,browser;
try{server=await serve(root);browser=await launch();await twoD(browser,server.origin);await threeD(browser,server.origin);
 assert.deepEqual(report.errors,[],'no JavaScript error');assert.deepEqual(report.failures,[],'every case passes');report.result='PASS'}
catch(e){report.failure=e.message.split('\n')[0];process.exitCode=1}
finally{await writeFile(path.join(out,'report.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,1));await browser?.close();if(server){server.server.closeAllConnections();await new Promise(r=>server.server.close(r))}}
