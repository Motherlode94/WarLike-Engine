import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir,mkdtemp,rm} from 'node:fs/promises';
import path from 'node:path';
import {tmpdir} from 'node:os';
import {serve,launch,play,until} from './ws-export-browser.mjs';

const root=path.resolve(import.meta.dirname,'..'),out=path.join(root,'.validation-tools/gizmos-transform');
await mkdir(out,{recursive:true});
const L=m=>`(globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/${m}'):import('/js/${m}'))`;
const run=(p,code,arg=null)=>p.evaluate(new Function('arg',`return (async()=>{${code}})()`),arg);
const scene=p=>run(p,`return JSON.parse(JSON.stringify((await ${L('core/state.js')}).state.entities));`);
const near=(a,b,message,epsilon=1e-6)=>assert.ok(Math.abs(a-b)<=epsilon,message+': '+a+' != '+b);
function sameScene(actual,expected,label){
 const compare=(a,b,key)=>{
  if(typeof a==='number'&&typeof b==='number')near(a,b,label+' '+key,1e-7*Math.max(1,Math.abs(b)));
  else if(a&&b&&typeof a==='object'&&typeof b==='object'){
   assert.deepEqual(Object.keys(a).sort(),Object.keys(b).sort(),label+' keys '+key);
   for(const k of Object.keys(b))compare(a[k],b[k],key+'.'+k);
  }else assert.deepEqual(a,b,label+' '+key);
 };compare(actual,expected,'scene');
}
const vector=o=>[o.x/64,o.elevation3d,o.y/64];
const report={result:'FAIL',checks:[],errors:[]};
const mark=m=>{report.checks.push(m);console.log(m);};
let server,browser,game,folder,page;

async function seed({selected=[10],yaw=.65,rootRotation=0,activeRotation=90}={}){
 return run(page,`const [{state,notify},{resetHistory,record},{updateEditorEntityHierarchy3d},{view3d},{editorPacing},{setToolHandlePosition}]=await Promise.all([
  ${L('core/state.js')},${L('core/history.js')},${L('core/scene-graph-v2.js')},${L('core/viewport-3d-shared.js')},${L('core/frame-pacing.js')},${L('core/view-options.js')}]);
  const cube=(id,name,x,y,elevation3d,w=64,h=64,depth3d=64)=>({id,name,type:'mesh3d',assetId:'primitive-cube',shape:'box',meshShape:'box',x,y,elevation3d,w,h,depth3d,rotation:0,rotationX3d:0,rotationZ3d:0,color:'#85adc7',visible:true,collision3d:false,customLegacyComponent:{keep:[id,'unchanged']}});
  const a=cube(10,'Root',-64,-64,0,128,128,128),b={...cube(11,'Child',120,-32,1,64,96,64),parentId:10,rotation:25},c={...cube(12,'Grandchild',200,48,2,48,48,48),parentId:11,rotation:10},d={...cube(20,'Active',210,140,0,96,96,96),rotation:arg.activeRotation};
  a.rotation=arg.rootRotation;state.entities=[a,b,c,d];state.nextId=30;state.selected=arg.selected;
  updateEditorEntityHierarchy3d(state.entities);setToolHandlePosition('pivot');
  Object.assign(view3d,{target:[0,1.3,0],yaw:arg.yaw,pitch:.45,radius:12});editorPacing.enabled=false;
  resetHistory();record('Certification baseline');notify();return JSON.parse(JSON.stringify(state.entities));`,{selected,yaw,rootRotation,activeRotation});
}
async function tool(mode,space='Global'){
 await page.locator('.scene-tools [data-tool="'+mode+'"]').first().click();
 const button=page.locator('#gizmoHandleRotation');
 if(await button.textContent()!==space){
  const details=page.locator('.scene-placement-options');
  if(!(await details.evaluate(e=>e.open)))await details.locator(':scope>summary').click();
  await button.click();
 }
 await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
}
async function handle(axis,mode){
 const selector=mode?`[data-gizmo-axis="${axis}"][data-gizmo-mode="${mode}"]`:`line[data-gizmo-axis="${axis}"]`;
 // A vertical SVG line has a zero-width DOM rectangle despite its visible
 // stroke. Read its projected endpoints instead of Playwright's box visibility.
 const target=page.locator('.warlike-gizmo-3d '+selector);await target.waitFor({state:'attached'});
 assert.ok(await target.evaluate(e=>getComputedStyle(e).display!=='none'&&getComputedStyle(e.ownerSVGElement).display!=='none'),'Gizmo handle is drawn');
 const geometry=await target.evaluate(e=>{
  const svg=e.ownerSVGElement,r=svg.getBoundingClientRect(),hub=svg.querySelector(':scope>circle:not([data-gizmo-axis])');
  const pivot={x:r.left+Number(hub.getAttribute('cx')),y:r.top+Number(hub.getAttribute('cy'))};
  const x=e.tagName==='line'?Number(e.getAttribute('x2')):e.tagName==='rect'?Number(e.getAttribute('x'))+5.5:Number(e.getAttribute('cx'));
  const y=e.tagName==='line'?Number(e.getAttribute('y2')):e.tagName==='rect'?Number(e.getAttribute('y'))+5.5:Number(e.getAttribute('cy'));
  const end={x:r.left+x,y:r.top+y},length=Math.hypot(end.x-pivot.x,end.y-pivot.y);
  const ratio=e.tagName==='line'?.72:1;
  return {pivot,start:{x:pivot.x+(end.x-pivot.x)*ratio,y:pivot.y+(end.y-pivot.y)*ratio},direction:[(end.x-pivot.x)/length,(end.y-pivot.y)/length]};
 });
 return {target,...geometry};
}
async function drag(axis,{angle=null,cancel=false,mode=null}={}){
 const h=await handle(axis,mode);let end;
 if(angle!==null){const r=angle*Math.PI/180,x=h.start.x-h.pivot.x,y=h.start.y-h.pivot.y;end={x:h.pivot.x+x*Math.cos(r)-y*Math.sin(r),y:h.pivot.y+x*Math.sin(r)+y*Math.cos(r)};}
 else end={x:h.start.x+h.direction[0]*28,y:h.start.y+h.direction[1]*28};
 // Only cancellation is synthetic: its pointer id comes from the actual drag.
 await h.target.evaluate(e=>e.addEventListener('pointerdown',event=>{e.dataset.certPointer=String(event.pointerId);},{once:true}));
 await page.mouse.move(h.start.x,h.start.y);await page.mouse.down();
 await page.mouse.move(end.x,end.y,{steps:10});
 if(cancel)await h.target.evaluate(e=>e.dispatchEvent(new PointerEvent('pointercancel',{bubbles:true,pointerId:Number(e.dataset.certPointer)})));
 await page.mouse.up();
 return h;
}
async function undoRedo(before,after){
 assert.equal(await page.locator('#history button').count(),2,'One drag must create one history entry');
 await page.keyboard.press('Control+z');sameScene(await scene(page),before,'Undo restores every descendant');
 await page.keyboard.press('Control+y');sameScene(await scene(page),after,'Redo restores the committed transform');
}
// Test-side column-major multiplication. The oracle does not call the engine's
// hierarchy or transformation helpers to calculate expected descendant poses.
function mul(a,b){return Array.from({length:16},(_,i)=>{const row=i%4,col=Math.floor(i/4);let sum=0;for(let k=0;k<4;k++)sum+=a[k*4+row]*b[col*4+k];return sum;});}
// Pivot frame (Unity's transform): the centre the renderer draws and turns the object about, at half its size from x/y,
// the offset taken through the matrix's linear part (scale included). Independent of the engine's helpers.
function pivotShift(m,o){const h=[(o.w??32)/128,(o.h??32)/128,(o.depth3d??o.h??32)/128],cols=[0,4,8].map(i=>[m[i],m[i+1],m[i+2]]);
 const l=cols.map(c=>(c[0]*h[0]+c[1]*h[1]+c[2]*h[2])/(Math.hypot(...c)||1));return [0,1,2].map(r=>m[r]*l[0]+m[r+4]*l[1]+m[r+8]*l[2])}
function pivot(m,o){const s=pivotShift(m,o),f=[...m];f[12]+=s[0];f[13]+=s[1];f[14]+=s[2];return f}
function fromPivot(f,o){const s=pivotShift(f,o),m=[...f];m[12]-=s[0];m[13]-=s[1];m[14]-=s[2];return m}
function matrix(o){
 if(o.worldMatrix3d)return o.worldMatrix3d;
 const [x,y,z]=[o.rotationX3d,-o.rotation,o.rotationZ3d].map(v=>v*Math.PI/180),cx=Math.cos(x),sx=Math.sin(x),cy=Math.cos(y),sy=Math.sin(y),cz=Math.cos(z),sz=Math.sin(z);
 const rx=[1,0,0,0,0,cx,sx,0,0,-sx,cx,0,0,0,0,1],ry=[cy,0,-sy,0,0,1,0,0,sy,0,cy,0,0,0,0,1],rz=[cz,sz,0,0,-sz,cz,0,0,0,0,1,0,0,0,0,1];
 const m=mul(mul(ry,rx),rz);m[12]=o.x/64;m[13]=o.elevation3d;m[14]=o.y/64;return m;
}
function hierarchy(before,after){
 for(const id of [11,12]){
  const previous=before.find(o=>o.id===id),child=after.find(o=>o.id===id),parent=after.find(o=>o.id===child.parentId),oldParent=before.find(o=>o.id===child.parentId);
  // Legacy world matrices contain pose, while mesh dimensions carry scale.
  // A size edit therefore scales the immediate child's local basis/offset.
  const ratios=['w','h','depth3d'].map(k=>parent[k]/oldParent[k]);
  const local=previous.localMatrix3d.map((v,i)=>i%4<3?v*ratios[i%4]:v);
  child.localMatrix3d.forEach((v,i)=>near(v,local[i],'Independent local scale/pose '+id+':'+i));
  // Unity: the child follows the parent's pivot (the centre it turns and scales about), not its x/y corner.
  const expected=fromPivot(mul(pivot(matrix(parent),parent),local),child);
  child.worldMatrix3d.forEach((v,i)=>near(v,expected[i],'Independent hierarchy oracle '+id+':'+i));
  near(child.x,expected[12]*64,'Child X');near(child.elevation3d,expected[13],'Child height');near(child.y,expected[14]*64,'Child Z');
 }
 for(const o of after)assert.deepEqual(o.customLegacyComponent,before.find(a=>a.id===o.id).customLegacyComponent);
}

try{
 server=await serve(root);browser=await launch();const context=await browser.newContext({viewport:{width:1440,height:960},acceptDownloads:true});page=await context.newPage();page.setDefaultTimeout(45000);
 page.on('pageerror',e=>report.errors.push(e.message));page.on('dialog',d=>d.accept());
 await page.goto(server.origin,{waitUntil:'load'});await page.locator('body.reference-engine').waitFor();
 const projectId=await run(page,`return (await ${L('core/project-hub.js')}).createProject('CERT.04 Gizmos Transform','3d');`);
 await page.locator('#hubClose').click();await page.locator('#hubOverlay').waitFor({state:'hidden'});
 // Reproduce active-selection orientation before the broader matrix.
 const activeBefore=await seed({selected:[10,20]});await tool('move','Local');await drag('x');
 const activeAfter=await scene(page);
 for(const id of [10,20]){const a=activeBefore.find(o=>o.id===id),b=activeAfter.find(o=>o.id===id);near(b.x,a.x,'Local X must use the active object yaw 90°');assert.ok(b.y>a.y+1,'Active Local X must point along world +Z');}
 hierarchy(activeBefore,activeAfter);await undoRedo(activeBefore,activeAfter);
 mark('Local multi-selection follows the last selected active object, even when entity order differs');
 for(const yaw of [.65,.65+Math.PI])for(const mode of ['move','rotate','scale'])for(const axis of ['x','y','z']){
  const before=await seed({yaw});await tool(mode);const cam=await run(page,`return (await ${L('core/viewport-3d-shared.js')}).view3d.lastCamera;`);
  await drag(axis,{angle:mode==='rotate'?25:null});const after=await scene(page),a=before[0],b=after[0],index=['x','y','z'].indexOf(axis);
  if(mode==='move'){
   const av=vector(a),bv=vector(b);assert.ok(bv[index]>av[index]+.01,'Dragging outward must move along positive '+axis);
   for(let i=0;i<3;i++)if(i!==index)near(bv[i],av[i],'Translation stays on selected axis');
  }else if(mode==='rotate'){
   const keys=['rotationX3d','rotation','rotationZ3d'],pivot=[0,1,0],sign=cam.eye[index]-pivot[index]<0?-1:1;
   near(b[keys[index]],25*sign,'Independent screen sweep / camera-facing rotation',1.5);
   for(let i=0;i<3;i++)if(i!==index)near(b[keys[i]],a[keys[i]],'Rotation stays on selected axis');
  }else{
   const keys=['w','h','depth3d'];assert.ok(b[keys[index]]>a[keys[index]],'Outward scale grows '+axis);
   for(let i=0;i<3;i++)if(i!==index)near(b[keys[i]],a[keys[i]],'Scale leaves other dimensions intact');
   if(axis==='x')near(b.x+b.w/2,a.x+a.w/2,'X scaling keeps visual centre');
   if(axis==='z')near(b.y+b.depth3d/2,a.y+a.depth3d/2,'Z scaling keeps visual centre');
   near(b.elevation3d,a.elevation3d,'Scale keeps the base height');
  }
  hierarchy(before,after);await undoRedo(before,after);
  mark((yaw<Math.PI?'Front':'Back')+' '+mode+' '+axis+': mouse drag, nested hierarchy and one-step Undo/Redo');
 }
 const snapBefore=await seed({selected:[10,11,12]});await tool('move');
 await page.locator('.scene-placement-options>summary').click();await page.getByLabel('Activer snapping 3D',{exact:true}).check();
 await page.getByLabel('Pas de snapping 3D',{exact:true}).fill('0.5');await page.getByLabel('Pas de snapping 3D',{exact:true}).press('Tab');
 await drag('x');const snapped=await scene(page),delta=(snapped[0].x-snapBefore[0].x)/64;
 assert.ok(delta>.1);near(delta/.5,Math.round(delta/.5),'Translation snaps at 0.5m');
 for(const id of [11,12])near(snapped.find(o=>o.id===id).x-snapBefore.find(o=>o.id===id).x,delta*64,'Selected descendant follows exactly once');
 hierarchy(snapBefore,snapped);await undoRedo(snapBefore,snapped);
 mark('0.5m grid snapping and parent/child multi-selection avoid double transforms');
 for(const mode of ['move','rotate','scale']){
  const before=await seed();await tool(mode);await drag('x',{angle:mode==='rotate'?25:null,cancel:true});
  sameScene(await scene(page),before,'Pointer cancellation restores '+mode+' hierarchy');
  assert.equal(await page.locator('#history button').count(),1,'Cancellation creates no undo entry');
 }
 mark('Pointer cancellation restores transforms and adds no history entry for move, rotate and scale');
 const finalBefore=await seed();await tool('transform');await drag('x',{mode:'scale'});const authored=await scene(page);hierarchy(finalBefore,authored);
 await run(page,`if(!(await ${L('core/project-hub.js')}).saveProject())throw Error('Save failed');`);
 await page.screenshot({path:path.join(out,'editor-transform.png')});
 await page.locator('#play').click();await until(page,new Function(`return ${L('core/runtime-session.js')}.then(m=>m.runtimeSession.phase==='ready')`));
 await page.locator('#play').click();await until(page,new Function(`return ${L('core/state.js')}.then(m=>!m.state.playing)`));
 sameScene(await scene(page),authored,'Play/Stop preserves edited affine hierarchy');
 await run(page,`(await ${L('core/project-hub.js')}).saveProject();`);await page.reload({waitUntil:'load'});await page.locator('body.reference-engine').waitFor();
 await run(page,`(await ${L('core/project-hub.js')}).openProject(arg);`,projectId);await page.locator('#hubClose').click();
 sameScene(await scene(page),authored,'Reopening preserves edited affine hierarchy');
 mark('Combined Transform scale box, Play/Stop and project reload preserve the authored hierarchy and unknown component data');
 await page.locator('#exportGame').evaluate(e=>e.click());
 const [download]=await Promise.all([page.waitForEvent('download',{timeout:300000}),page.getByRole('button',{name:'↓ Exporter le jeu Web (.zip)',exact:true}).click()]);
 const zip=await readFile(await download.path());folder=await mkdtemp(path.join(tmpdir(),'warlike-gizmos-'));let at=0;
 while(at+30<=zip.length&&zip.readUInt32LE(at)===0x04034b50){const size=zip.readUInt32LE(at+18),length=zip.readUInt16LE(at+26),extra=zip.readUInt16LE(at+28),name=zip.subarray(at+30,at+30+length).toString(),start=at+30+length+extra;
  assert.ok(!name.startsWith('/')&&!name.split('/').includes('..'));const target=path.join(folder,name);await mkdir(path.dirname(target),{recursive:true});await writeFile(target,zip.subarray(start,start+size));at=start+size;}
 const data=JSON.parse(await readFile(path.join(folder,'game.json'),'utf8'));
 sameScene(data.project.scenes.find(s=>s.id===data.project.startupSceneId).entities,authored,'Archive carries authored transforms');
 game=await serve(folder);const errors=[],player=await play(context,game.origin,{errors});
 await player.getByRole('button',{name:'Jouer',exact:true}).waitFor({state:'hidden'});
 await until(player,new Function(`return Promise.all([${L('core/state.js')},${L('core/game-session.js')},${L('core/runtime-profiler.js')}]).then(([a,b,c])=>a.state.playing&&b.gameSession.elapsed>.1&&c.runtimeProfiler.report().last?.drawCalls>0)`),null,{timeout:60000});
 const live=await scene(player);for(const original of authored){const current=live.find(o=>o.id===original.id);assert.ok(current);for(const key of ['x','y','elevation3d','w','h','depth3d','parentId','localMatrix3d','worldMatrix3d','matrixReference3d','customLegacyComponent'])sameScene(current[key],original[key],'Exported '+original.id+' '+key);}
 await player.screenshot({path:path.join(out,'exported-player.png')});assert.deepEqual(errors,[]);assert.deepEqual(report.errors,[]);
 mark('Downloaded offline Web player renders the scene and preserves every authored transform, hierarchy matrix and custom component');
 report.result='PASS';
}catch(error){report.failure=error.stack;await page?.screenshot({path:path.join(out,'failure.png')}).catch(()=>{});throw error;}
finally{await writeFile(path.join(out,'report.json'),JSON.stringify(report,null,2));console.log(JSON.stringify({result:report.result,checks:report.checks.length,failure:report.failure,errors:report.errors}));
 await browser?.close();for(const e of [server,game])if(e){e.server.closeAllConnections();await new Promise(r=>e.server.close(r));}if(folder)await rm(folder,{recursive:true,force:true});}
