import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {serve,launch,until} from './ws-export-browser.mjs';

const root=path.resolve(import.meta.dirname,'..'),out=path.join(root,'.validation-tools/selection-manipulation');
await mkdir(out,{recursive:true});
const L=m=>`(globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/${m}'):import('/js/${m}'))`;
const run=(p,code,arg=null)=>p.evaluate(new Function('arg',`return (async()=>{${code}})()`),arg);
const snapshot=p=>run(p,`const {state}=await ${L('core/state.js')};return JSON.parse(JSON.stringify({entities:state.entities,selected:state.selected}));`);
const report={result:'FAIL',checks:[],errors:[]};
const mark=m=>{report.checks.push(m);console.log(m);};
const same=(a,b,label)=>{
 if(typeof a==='number'&&typeof b==='number')assert.ok(Math.abs(a-b)<=1e-7*Math.max(1,Math.abs(b)),label+': '+a+' != '+b);
 else if(a&&b&&typeof a==='object'&&typeof b==='object'){assert.deepEqual(Object.keys(a).sort(),Object.keys(b).sort(),label);for(const k of Object.keys(b))same(a[k],b[k],label+'.'+k);}
 else assert.deepEqual(a,b,label);
};
let server,browser,page,mode;

async function seed(selected=[1]){
 return run(page,`const [{state,notify},{resetHistory,record},{view3d},{editorPacing},{toolsState},{updateEditorEntityHierarchy3d}]=await Promise.all([
  ${L('core/state.js')},${L('core/history.js')},${L('core/viewport-3d-shared.js')},${L('core/frame-pacing.js')},${L('core/view-options.js')},${L('core/scene-graph-v2.js')}]);
  const object=(id,name,x,y,w=80,h=80)=>({id,name,type:arg.mode==='3d'?'mesh3d':'object',assetId:arg.mode==='3d'?'primitive-cube':undefined,shape:'box',meshShape:'box',x,y,w,h,depth3d:w,elevation3d:0,rotation:0,color:'#85abc7',visible:true,collision3d:false,customLegacyComponent:{id,keep:['data',id]}});
  state.entities=arg.mode==='2d'?[object(1,'Parent',100,100),{...object(2,'Child',210,120,40,40),parentId:1},object(3,'Other',340,100),{...object(4,'Hidden',290,110),editorHidden:true}]:[
   object(1,'Parent',-128,-64,96,96),{...object(2,'Child',-10,-50,48,48),parentId:1},object(3,'Other',150,-32,80,80),{...object(4,'Hidden',300,50),editorHidden:true}];
  state.selected=arg.selected;state.nextId=10;toolsState.snap=false;toolsState.handlePosition='pivot';
  if(arg.mode==='2d')Object.assign(state.camera,{x:40,y:40,zoom:1});
  else{updateEditorEntityHierarchy3d(state.entities);Object.assign(view3d,{target:[0,.8,0],yaw:.4,pitch:.6,radius:12});}
  editorPacing.enabled=false;resetHistory();record('Selection baseline');notify();return JSON.parse(JSON.stringify({entities:state.entities,selected:state.selected}));`,{mode,selected});
}
async function tool(name){await page.locator('.scene-tools [data-tool="'+name+'"]').first().click();await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));}
async function point(x,y){return page.locator('#canvas').evaluate((c,p)=>{const r=c.getBoundingClientRect();return {x:r.left+p.x,y:r.top+p.y};},{x:x+40,y:y+40});}
async function objectPoint(id){
 if(mode==='2d'){const e=(await snapshot(page)).entities.find(o=>o.id===id);return point(e.x+e.w*.3,e.y+e.h*.75);}
 return run(page,`const [{state},{view3d,objectBounds3d},{project3d}]=await Promise.all([${L('core/state.js')},${L('core/viewport-3d-shared.js')},${L('core/viewport-3d-picking.js')}]);
  const c=document.getElementById('canvas3d'),r=c.getBoundingClientRect(),b=objectBounds3d(state.entities.find(o=>o.id===arg)),p=project3d([b.x,b.y,b.z],view3d.lastCamera,r.width,r.height);return {x:r.left+p.x,y:r.top+p.y};`,id);
}
async function gesture(start,end,{cancel=null,modifier=null}={}){
 const canvas=page.locator(mode==='2d'?'#canvas':'#canvas3d');
 await canvas.evaluate(c=>c.addEventListener('pointerdown',e=>{c.dataset.certPointer=String(e.pointerId);},{once:true}));
 if(modifier)await page.keyboard.down(modifier);
 await page.mouse.move(start.x,start.y);await page.mouse.down();await page.mouse.move(end.x,end.y,{steps:10});
 if(cancel==='escape')await page.keyboard.press('Escape');
 else if(cancel==='blur')await page.evaluate(()=>window.dispatchEvent(new Event('blur')));
 else if(cancel)await canvas.evaluate((c,type)=>c.dispatchEvent(new PointerEvent(type,{bubbles:true,pointerId:Number(c.dataset.certPointer)})),cancel);
 await page.mouse.up();if(modifier)await page.keyboard.up(modifier);
}
async function undoRedo(before,after){
 assert.equal(await page.locator('#history button').count(),2,'One manipulation, one history entry');
 await page.locator('.scene-tools [data-tool].active').first().focus();
 await page.keyboard.press('Control+z');same((await snapshot(page)).entities,before.entities,'Undo');
 await page.keyboard.press('Control+y');same((await snapshot(page)).entities,after.entities,'Redo');
}
try{
 server=await serve(root);browser=await launch();
 for(mode of ['2d','3d']){
  const context=await browser.newContext({viewport:{width:1440,height:960}});page=await context.newPage();page.setDefaultTimeout(45000);
  page.on('pageerror',e=>report.errors.push(mode+': '+e.message));page.on('dialog',d=>d.accept());
  await page.goto(server.origin,{waitUntil:'load'});await page.locator('body.reference-engine').waitFor();
  const projectId=await run(page,`return (await ${L('core/project-hub.js')}).createProject('CERT.05 Selection '+arg,arg);`,mode);
  await page.locator('#hubClose').click();await page.locator('#hubOverlay').waitFor({state:'hidden'});
  for(const cancel of ['pointercancel','lostpointercapture','escape','blur']){
   const before=await seed([1,2]);await tool('move');const start=await objectPoint(1);
   await gesture(start,{x:start.x+36,y:start.y+24},{cancel});
   same((await snapshot(page)).entities,before.entities,mode+' '+cancel+' restores parent and child');
   assert.deepEqual((await snapshot(page)).selected,before.selected,'Cancellation preserves selection');
   assert.equal(await page.locator('#history button').count(),1,'Cancellation creates no undo entry');
   mark(mode+' direct drag cancelled by '+cancel+': subtree, selection and history restored');
  }
  if(mode==='2d'){
   for(const name of ['rotate','scale','rect']){
    const before=await seed();await tool(name);const start=await objectPoint(1);
    await gesture(start,{x:start.x+32,y:start.y+28},{cancel:'pointercancel'});
    same((await snapshot(page)).entities,before.entities,'2D '+name+' cancellation');
    assert.equal(await page.locator('#history button').count(),1);
    mark('2d '+name+' cancellation restores all subtree transforms without adding an undo entry');
   }
   // The rectangle reaches into Other but does not contain its entire width.
   for(const reverse of [false,true]){
    await seed([]);await tool('move');const a=await point(70,70),b=await point(380,200);
    await gesture(reverse?b:a,reverse?a:b);
    assert.deepEqual((await snapshot(page)).selected,reverse?[1,2,3]:[1,2],reverse?'Right-to-left crossing':'Left-to-right containment');
   }
   mark('2d marquee: left-to-right contains, right-to-left crosses; hidden object excluded');
   const before=await seed([3]);await tool('move');await gesture(await point(70,70),await point(270,200),{cancel:'pointercancel'});
   same(await snapshot(page),before,'Cancelled marquee restores previous selection');
   mark('2d cancelled marquee restores the previous selection');
  }else{
   const focusedBefore=await seed([1]);await tool('move');
   await page.getByRole('textbox',{name:'Nom du GameObject',exact:true}).focus();
   const fromField=await objectPoint(1);await gesture(fromField,{x:fromField.x+36,y:fromField.y+24},{cancel:'escape'});
   same(await snapshot(page),focusedBefore,'3D drag leaves Inspector focus so Escape reaches the Scene');
   mark('3d Escape cancellation works after focusing an Inspector text field');
   await seed([]);await tool('move');let bounds=await page.locator('#canvas3d').boundingBox();
   const corners=b=>[{x:b.x+12,y:b.y+12},{x:b.x+b.width-12,y:b.y+b.height-12}];
   await gesture(...corners(bounds));assert.deepEqual((await snapshot(page)).selected,[1,2,3]);
   mark('3d marquee selects visible projected centres and excludes editor-hidden objects');
   const before=await seed([3]);await tool('move');bounds=await page.locator('#canvas3d').boundingBox();
   const [start,end]=corners(bounds);await gesture(start,end,{cancel:'pointercancel'});
   same(await snapshot(page),before,'3D cancelled marquee restores previous selection');
   mark('3d cancelled marquee restores the previous selection');
  }
  const original=await seed([]);await tool('move');let p=await objectPoint(1);await page.mouse.click(p.x,p.y);
  assert.deepEqual((await snapshot(page)).selected,[1]);p=await objectPoint(3);await page.keyboard.down('Control');await page.mouse.click(p.x,p.y);await page.keyboard.up('Control');
  assert.deepEqual((await snapshot(page)).selected,[1,3]);
  const beforeToggle=await snapshot(page);p=await objectPoint(3);await gesture(p,{x:p.x+38,y:p.y+20},{modifier:'Control'});
  assert.deepEqual((await snapshot(page)).selected,[1]);same((await snapshot(page)).entities,beforeToggle.entities,'Modifier selection must not move remaining objects');
  same((await snapshot(page)).entities,original.entities,'Selection alone leaves scene data intact');
  mark(mode+' click/Ctrl add/remove selection is read-only, including mouse movement during Ctrl-click');
  const beforeMove=await seed([1,2]);await tool('move');p=await objectPoint(1);await gesture(p,{x:p.x+35,y:p.y+20});
  const afterMove=await snapshot(page),dx=afterMove.entities[0].x-beforeMove.entities[0].x,dy=afterMove.entities[0].y-beforeMove.entities[0].y;
  assert.ok(Math.hypot(dx,dy)>5);same(afterMove.entities[1].x-beforeMove.entities[1].x,dx,'Child follows once X');same(afterMove.entities[1].y-beforeMove.entities[1].y,dy,'Child follows once Y/Z');
  same(afterMove.entities[2],beforeMove.entities[2],'Unselected object unchanged');await undoRedo(beforeMove,afterMove);
  mark(mode+' parent/child drag moves descendants once, preserves unselected objects and supports Undo/Redo');
  // Hierarchy range selection, duplicate subtree once, delete and undo.
  await seed();await tool('move');
  const row=id=>page.locator('.unity-hierarchy-row[data-object-id="'+id+'"] .hierarchy-object-label');
  await row(1).click();await row(3).click({modifiers:['Shift']});assert.deepEqual((await snapshot(page)).selected,[1,2,3]);
  await row(1).click();await row(2).click({modifiers:['Control']});
  await page.keyboard.press('Control+d');const duplicated=await snapshot(page);
  assert.equal(duplicated.entities.length,6,'Selected parent and child duplicate as one subtree');
  const copies=duplicated.entities.filter(o=>o.id>=10);assert.equal(copies.length,2);const parent=copies.find(o=>!copies.some(p=>p.id===o.parentId)),child=copies.find(o=>o.parentId===parent.id);
  assert.ok(child);same(parent.customLegacyComponent,{id:1,keep:['data',1]},'Duplicate retains custom fields');
  await page.keyboard.press('Delete');assert.equal((await snapshot(page)).entities.length,4,'Delete selected root removes copied descendants');
  await page.keyboard.press('Control+z');same((await snapshot(page)).entities,duplicated.entities,'Undo delete');
  mark(mode+' Hierarchy Shift/Ctrl selection, subtree duplication, deletion and undo preserve IDs/references/custom fields');
  const authored=(await snapshot(page)).entities;await run(page,`if(!(await ${L('core/project-hub.js')}).saveProject())throw Error('Save failed');`);
  await page.locator('#play').click();await until(page,new Function(`return ${L('core/runtime-session.js')}.then(m=>m.runtimeSession.phase==='ready')`));
  await page.locator('#play').click();await until(page,new Function(`return ${L('core/state.js')}.then(m=>!m.state.playing)`));
  same((await snapshot(page)).entities,authored,'Play/Stop');
  await run(page,`(await ${L('core/project-hub.js')}).saveProject();`);await page.reload({waitUntil:'load'});await page.locator('body.reference-engine').waitFor();
  await run(page,`(await ${L('core/project-hub.js')}).openProject(arg);`,projectId);await page.locator('#hubClose').click();
  same((await snapshot(page)).entities,authored,'Reopened manipulation data');
  const exported=await run(page,`const [{prepareGameDefinition},{state},{gameProject}]=await Promise.all([${L('core/game-build.js')},${L('core/state.js')},${L('core/game-project.js')}]);const data=prepareGameDefinition({entities:state.entities,camera:state.camera,mode:arg,project:gameProject});return data.project.scenes.find(s=>s.id===data.project.startupSceneId).entities;`,mode);
  same(exported,authored,'Export definition retains edited data');
  await page.screenshot({path:path.join(out,mode+'-selection.png')});
  mark(mode+' Play/Stop, save/reload and export definition retain manipulated scenes');
  await context.close();
 }
 assert.deepEqual(report.errors,[]);report.result='PASS';
}catch(error){report.failure=error.stack;await page?.screenshot({path:path.join(out,'failure.png')}).catch(()=>{});throw error;}
finally{await writeFile(path.join(out,'report.json'),JSON.stringify(report,null,2));console.log(JSON.stringify({result:report.result,checks:report.checks.length,errors:report.errors,failure:report.failure}));await browser?.close();if(server){server.server.closeAllConnections();await new Promise(r=>server.server.close(r));}}
