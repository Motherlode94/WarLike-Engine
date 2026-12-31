import {collectPhysicsRide,readObservedPhysicsClock} from './physics-observation.mjs';
// #159 — Gaia Road Editor, certified in a real browser (Chromium) on the 7 criteria:
//  1. Creation from the editor: a hill sculpted with the Gaia brush, a road traced with the mouse from the plain up
//     the slope (points land under the cursor), a point added, a second road across it, « ＋ Carrefours ».
//  2. Inspector: the « Route Gaia » card changes the width, the height over Gaia, a streetscape value, a control
//     point, and moves the whole road; the « Carrefour Gaia » card names the two roads.
//  3. Scene: a control point is dragged with the mouse; « Aperçu terrassement » + « Appliquer » reshape Gaia only
//     under the road; Ctrl+Z / Ctrl+Y undo and redo the point and the terrain samples exactly.
//  4. Play: a Rigidbody box (the car) dropped on the raised road stays on the road surface, pushed along it;
//     Stop gives the scene back as it was.
//  5. Save, reload, reopen: roads, junction, terrain samples identical.
//  6. Web export: the exported game has the roads, the junction and the terrain, and the car stays on the road.
//  7. Real browser: everything above, no page error.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import {exportScene,serve,launch,play,until} from './ws-export-browser.mjs';

const root=path.resolve(import.meta.dirname,'..'),output=path.join(root,'.validation-tools/gaia-roads');
await mkdir(output,{recursive:true});
const checks=[],errors=[],report={test:'gaia-roads-browser',result:'FAIL',checks,errors};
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
const near=(a,b,e,what)=>assert.ok(Math.abs(a-b)<=e,what+': '+a+' ≠ '+b+' (± '+e+')');

// The drivable surface under a point: the highest road or junction triangle (the very meshes Rapier collides with).
const SURFACE=`const roads=state.entities.filter(e=>e.roadSpline&&e.collision3d!==false),tiles=state.entities.filter(e=>e.terrainHeightfield&&e.enabled!==false);
 const meshes=[...roads.map(r=>roadSurfaceBuffers3d(r.roadSpline,tiles,{plateaus:roadJunctionPlateaus3d(r,state.entities)})),...state.entities.filter(e=>e.roadJunction3d&&e.collision3d!==false).map(j=>roadJunctionBuffers3d(j.roadJunction3d,roads,tiles))];
 const under=(x,z)=>{let best=null;for(const m of meshes)for(let i=0;i<m.indices.length;i+=3){const [a,b,c]=[0,1,2].map(k=>{const v=m.indices[i+k]*3;return [m.positions[v],m.positions[v+1],m.positions[v+2]]});
  const d=(b[2]-c[2])*(a[0]-c[0])+(c[0]-b[0])*(a[2]-c[2]);if(Math.abs(d)<1e-12)continue;const u=((b[2]-c[2])*(x-c[0])+(c[0]-b[0])*(z-c[2]))/d,v=((c[2]-a[2])*(x-c[0])+(a[0]-c[0])*(z-c[2]))/d,w=1-u-v;
  if(u<-1e-6||v<-1e-6||w<-1e-6)continue;const y=u*a[1]+v*b[1]+w*c[1];if(best===null||y>best)best=y}return best};`;
let browser,game;
try{
 browser=await launch();
 const context=await browser.newContext({viewport:{width:1440,height:960}}),page=await context.newPage();page.setDefaultTimeout(60000);
 page.on('pageerror',e=>errors.push('editor: '+e.message));page.on('dialog',d=>d.accept());
 await page.goto('http://127.0.0.1:'+server.address().port,{waitUntil:'load'});
 await page.locator('body.reference-engine').waitFor();
 await inPage(page,`const {createProject}=await ${L('core/project-hub.js')};createProject('Routes Gaia','3d');const {state,notify}=await ${L('core/state.js')};
  const {createCleanStarterScene3d}=await ${L('core/clean-starter-scene.js')};state.entities=createCleanStarterScene3d();state.nextId=4;notify()`);
 await page.locator('#hubClose').click();await page.locator('#hubOverlay').waitFor({state:'hidden'});
 await page.getByRole('button',{name:'Sélectionner Terrain',exact:true}).click();
 const tools=page.locator('.warlike-gaia-terrain-tools');await tools.waitFor();
 // A known editor view: from the south, high above, the whole 20 m Gaia tile above the toolbar.
 await inPage(page,`const {view3d}=await ${L('core/viewport-3d-shared.js')};Object.assign(view3d,{target:[0,0,-3],yaw:0,pitch:.95,radius:26})`);await page.waitForTimeout(300);
 const screen=p=>inPage(page,`const {view3d,sceneCamera3d}=await ${L('core/viewport-3d-shared.js')},{project3d}=await ${L('core/viewport-3d-picking.js')};
  const c=document.getElementById('canvas3d'),r=c.getBoundingClientRect(),q=project3d(arg,sceneCamera3d(view3d.target,view3d.yaw,view3d.pitch,view3d.radius),r.width,r.height);return q&&{x:r.left+q.x,y:r.top+q.y}`,p);
 const height=(x,z)=>inPage(page,`const {state}=await ${L('core/state.js')},{heightfieldAt3d}=await ${L('core/gaia-terrain-physics.js')};const t=state.entities.find(e=>e.name==='Terrain');
  return t.terrainHeightfield?heightfieldAt3d(t.terrainHeightfield,arg[0],arg[1]):0`,[x,z]);
 const onGaia=async(x,z)=>screen([x,await height(x,z),z]);
 const scene=()=>inPage(page,`const {state}=await ${L('core/state.js')};return JSON.parse(JSON.stringify({entities:state.entities,selected:state.selected,playing:state.playing}))`);
 const roads=async()=>(await scene()).entities.filter(e=>e.roadSpline);
 const heights=async()=>(await scene()).entities.find(e=>e.name==='Terrain').terrainHeightfield?.heights;
 const key=async combo=>{await page.locator('#canvas3d').focus().catch(()=>{});await page.keyboard.press(combo);await page.waitForTimeout(150)};

 // ---- 1. Creation: a hill, a road up its slope, one more point, a second road, a junction -------------------------
 await tools.getByRole('button',{name:'Sculpture',exact:true}).click();
 const mode=tools.getByRole('combobox',{name:'Outil de sculpture terrain 3D'});
 await mode.selectOption('raise');
 const radius=tools.getByRole('spinbutton',{name:'Rayon de brosse en mètres'});await radius.fill('5');await radius.dispatchEvent('change');
 const hill=await screen([4,0,-4]);for(let i=0;i<8;i++){await page.mouse.click(hill.x,hill.y);await page.waitForTimeout(50)}
 await mode.selectOption('off');
 const top=await height(3,-4);assert.ok(top>2,'the brush raised a hill: '+top);
 await tools.getByRole('button',{name:'Routes',exact:true}).click();
 await page.getByRole('button',{name:'＋ Route'}).click();
 const A=await onGaia(-6,-1),B=await onGaia(3,-4);await page.mouse.click(A.x,A.y);await page.mouse.click(B.x,B.y);
 let [first]=await roads();
 assert.equal(first?.roadSpline.points.length,2,'two clicks make a road');
 near(first.roadSpline.points[1].x,3,.15,'the point on the slope lands under the cursor (x)');near(first.roadSpline.points[1].z,-4,.15,'(z)');
 const C=await onGaia(6,-8);await page.mouse.click(C.x,C.y);
 [first]=await roads();assert.equal(first.roadSpline.points.length,3,'a click while the road is selected adds a point');
 await page.getByRole('button',{name:'Terminer'}).click().catch(()=>{});
 checks.push(`creation: hill ${top.toFixed(2)} m, road traced from the plain to the slope (point at ${first.roadSpline.points[1].x.toFixed(2)}, ${first.roadSpline.points[1].z.toFixed(2)} for a click at 3, -4), third point added`);
 // A second road across the first, then the junction.
 await inPage(page,`const {state,notify}=await ${L('core/state.js')};state.selected=[];notify()`);
 await page.getByRole('button',{name:'Sélectionner Terrain',exact:true}).click();
 await tools.getByRole('button',{name:'Routes',exact:true}).click();
 await page.getByRole('button',{name:'＋ Route'}).click();
 // The Gaia controls are in the Inspector, so neither point can hit them.
 await inPage(page,`const {view3d}=await ${L('core/viewport-3d-shared.js')};view3d.target=[0,0,0]`);await page.waitForTimeout(300);
 const D=await onGaia(-4,-9),E=await onGaia(-3,1);
 for(const point of [D,E])assert.ok(await page.evaluate(p=>document.elementFromPoint(p.x,p.y)?.id==='canvas3d',point),'road click must reach the canvas, not the floating Gaia toolbar');
 await page.mouse.click(D.x,D.y);await page.mouse.click(E.x,E.y);
 await page.getByRole('button',{name:'Terminer'}).click().catch(()=>{});
 assert.equal((await roads()).length,2,'second road');
 // ---- 2. Inspector -----------------------------------------------------------------------------------------------
 const select=id=>inPage(page,`const {state,notify}=await ${L('core/state.js')};state.selected=[arg];notify()`,id);
 await select(first.id);await page.waitForTimeout(200);
 const inspector=page.locator('.gaia-road-inspector');await inspector.waitFor();
 // The card folds like every component card: unfold it as a user would.
 const unfold=async()=>{if(!await page.evaluate(()=>document.querySelector('.gaia-road-inspector').open))await page.locator('.gaia-road-inspector>summary').click()};await unfold();assert.match(await inspector.textContent(),/Route Gaia/);
 const set=async(label,value)=>{await unfold();const input=page.locator(`.gaia-road-inspector input[aria-label="${label}"]`);await input.fill(String(value));await input.dispatchEvent('change');await page.waitForTimeout(150)};
 await set('Route Gaia · Largeur',4);await set('Route Gaia · Hauteur',.5);await set('Route Gaia · Trottoir (m)',2.4);
 [first]=await roads();
 assert.deepEqual([first.roadSpline.width,first.roadSpline.elevationOffset,first.roadStreetscape3d.sidewalkWidth],[4,.5,2.4],'Inspector values applied');
 const before=first.roadSpline.points.map(p=>({...p}));
 await set('Route Gaia · Décalage X',1);await unfold();await page.locator('.gaia-road-inspector button',{hasText:'Déplacer'}).click();await page.waitForTimeout(150);
 [first]=await roads();first.roadSpline.points.forEach((p,i)=>{near(p.x,before[i].x+1,1e-9,'moved +1 m in X');near(p.z,before[i].z,1e-9,'Z kept')});
 await key('Control+z');[first]=await roads();near(first.roadSpline.points[0].x,before[0].x,1e-9,'Ctrl+Z undoes the move');
 await set('Point 3 · X',7);[first]=await roads();assert.equal(first.roadSpline.points[2].x,7,'control point edited in the Inspector');
 assert.equal(first.x,roadFootprintX(first.roadSpline),'footprint kept in step');
 checks.push('Inspector: width 4 m, height over Gaia 0.5 m, sidewalk 2.4 m, whole road moved 1 m (then undone), point 3 at x 7');

 // ---- 3. Scene: drag a point, grade the terrain, undo / redo ------------------------------------------------------
 await page.getByRole('button',{name:'Éditer la route'}).click();
 const startPoint={...first.roadSpline.points[0]};
 const from=await onGaia(first.roadSpline.points[0].x,first.roadSpline.points[0].z),to=await onGaia(-7,1);
 await page.mouse.move(from.x,from.y);await page.mouse.down();await page.mouse.move(to.x,to.y,{steps:8});await page.mouse.up();
 [first]=await roads();near(first.roadSpline.points[0].x,-7,.2,'point dragged (x)');near(first.roadSpline.points[0].z,1,.2,'point dragged (z)');
 await key('Control+z');[first]=await roads();assert.deepEqual(first.roadSpline.points[0],startPoint,'Ctrl+Z puts the point back');
 await key('Control+y');[first]=await roads();near(first.roadSpline.points[0].x,-7,.2,'Ctrl+Y drags it again');
 await page.getByRole('button',{name:'Terminer'}).click().catch(()=>{});
 const flat=await heights();
 await page.getByRole('button',{name:'Aperçu terrassement'}).click();
 const preview=await tools.locator('[role=status]').filter({hasText:'échantillons Gaia'}).textContent();
 await page.getByRole('button',{name:'Appliquer'}).click();await page.waitForTimeout(200);
 const graded=await heights(),changed=graded.filter((h,i)=>Math.abs(h-flat[i])>1e-9).length;
 // Every changed sample lies within the road's half width + the 2 m shoulder (+ one sample spacing) of its centreline.
 const farthest=await inPage(page,`const {state}=await ${L('core/state.js')},{sampleRoadSpline}=await ${L('core/gaia-road-spline.js')};
  const t=state.entities.find(e=>e.name==='Terrain').terrainHeightfield,r=state.entities.find(e=>e.id===arg.id).roadSpline,line=sampleRoadSpline(r,{segmentsPerSpan:24}),n=t.resolution;let worst=0;
  t.heights.forEach((h,i)=>{if(Math.abs(h-arg.flat[i])<=1e-9)return;const x=t.offsetX+((i%n)/(n-1)-.5)*t.size,z=t.offsetZ+((Math.floor(i/n))/(n-1)-.5)*t.size;
   let d=Infinity;for(let k=1;k<line.length;k++){const a=line[k-1],b=line[k],dx=b.x-a.x,dz=b.z-a.z,u=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1)));d=Math.min(d,Math.hypot(x-a.x-u*dx,z-a.z-u*dz))}worst=Math.max(worst,d)});
  return {worst,limit:r.width/2+2+t.size/(n-1)}`,{id:first.id,flat});
 assert.ok(changed>0&&farthest.worst<=farthest.limit,'grading changes Gaia only under the road and its shoulders: '+JSON.stringify(farthest));
 await key('Control+z');assert.deepEqual(await heights(),flat,'Ctrl+Z restores every terrain sample');
 await key('Control+y');assert.deepEqual(await heights(),graded,'Ctrl+Y applies it again');
 checks.push(`scene: point dragged with the mouse (Ctrl+Z / Ctrl+Y), « ${preview.trim()} », ${changed} of ${graded.length} samples changed, all within ${farthest.worst.toFixed(2)} m of the road (limit ${farthest.limit.toFixed(2)} m), Ctrl+Z restores them exactly`);
 // The crossing is on a slope: the second road is graded too, then « ＋ Carrefours » builds the junction.
 const second=(await roads()).find(r=>r.id!==first.id);await select(second.id);await page.waitForTimeout(150);
 await set('Route Gaia · Hauteur',.5);// same level as the first road: a junction, not an overpass
 await page.getByRole('button',{name:'Aperçu terrassement'}).click();await page.getByRole('button',{name:'Appliquer'}).click();await page.waitForTimeout(200);
 await page.getByRole('button',{name:'＋ Carrefours'}).click();await page.waitForTimeout(300);
 const junctionSay=await tools.locator('[role=status]').allTextContents();
 const junction=await until(page,new Function(`return ${L('core/state.js')}.then(m=>{const j=m.state.entities.find(e=>e.roadJunction3d);return j&&JSON.parse(JSON.stringify(j))})`)).catch(e=>{throw Error('no junction: '+junctionSay.join(' | '))});
 assert.equal(junction.roadJunction3d.roadIds.length,2);
 checks.push(`junction: « ${junction.name} » joins the two roads at ${junction.roadJunction3d.center.x.toFixed(2)}, ${junction.roadJunction3d.center.z.toFixed(2)}`);

 await select(junction.id);await page.waitForTimeout(200);
 assert.match(await page.locator('.gaia-road-inspector').textContent(),/Carrefour Gaia[\s\S]*Relie : /,'the Inspector names the roads of the junction');
 // Regression (no step): along each road, the surface reaches the plateau height at its edge and ramps gently.
 const meet=await inPage(page,`const {state}=await ${L('core/state.js')},{roadSurfaceGeometry3d}=await ${L('core/gaia-road-spline.js')},{roadJunctionPlateaus3d,junctionPlateau3d}=await ${L('core/gaia-road-junctions.js')};
  const tiles=state.entities.filter(e=>e.terrainHeightfield),roads=state.entities.filter(e=>e.roadSpline),j=state.entities.find(e=>e.roadJunction3d).roadJunction3d,top=junctionPlateau3d(j,roads,tiles).y;
  return roads.map(r=>{const s=roadSurfaceGeometry3d(r.roadSpline,tiles,{plateaus:roadJunctionPlateaus3d(r,state.entities)}).crossSections,mid=c=>({x:(c.left.x+c.right.x)/2,z:(c.left.z+c.right.z)/2,y:c.left.y});
   const plainS=roadSurfaceGeometry3d(r.roadSpline,tiles).crossSections;let natural=0;for(let i=1;i<plainS.length;i++){const a=mid(plainS[i-1]),b=mid(plainS[i]),da=Math.hypot(a.x-j.center.x,a.z-j.center.z),db=Math.hypot(b.x-j.center.x,b.z-j.center.z);if(Math.min(da,db)>=j.radius&&Math.max(da,db)<=j.radius+Math.max(3,r.roadSpline.width))natural=Math.max(natural,Math.abs(b.y-a.y)/Math.hypot(b.x-a.x,b.z-a.z))}
   let edge=0,steep=0;for(let i=1;i<s.length;i++){const a=mid(s[i-1]),b=mid(s[i]),da=Math.hypot(a.x-j.center.x,a.z-j.center.z),db=Math.hypot(b.x-j.center.x,b.z-j.center.z);
    if((da<=j.radius)!==(db<=j.radius))edge=Math.max(edge,Math.abs(b.y-a.y));if(Math.min(da,db)>=j.radius&&Math.max(da,db)<=j.radius+Math.max(3,r.roadSpline.width))steep=Math.max(steep,Math.abs(b.y-a.y)/Math.hypot(b.x-a.x,b.z-a.z))}
   return {edge,steep,natural,onTop:s.filter(c=>Math.hypot(mid(c).x-j.center.x,mid(c).z-j.center.z)<=j.radius).every(c=>Math.abs(c.left.y-top)<1e-6)}})`);
 for(const m of meet){assert.ok(m.onTop&&m.edge<.12&&m.steep<=Math.max(.6,m.natural+.25),'road meets the junction without a step: '+JSON.stringify(meet))}
 checks.push('junction edge: no step (largest jump across the plateau edge '+Math.max(...meet.map(m=>m.edge)).toFixed(3)+' m between two road sections, slope on the ramp '+meet.map(m=>m.steep.toFixed(2)+' (road itself there '+m.natural.toFixed(2)+')').join(', ')+')');
 // The junction follows its road: move the second road 0.5 m with the Inspector, the junction moves; Ctrl+Z puts both back.
 await select(second.id);await page.waitForTimeout(150);
 await set('Route Gaia · Décalage X',.5);await unfold();await page.locator('.gaia-road-inspector button',{hasText:'Déplacer'}).click();await page.waitForTimeout(200);
 const moved=(await scene()).entities.find(e=>e.roadJunction3d);
 assert.ok(moved&&Math.hypot(moved.roadJunction3d.center.x-junction.roadJunction3d.center.x,moved.roadJunction3d.center.z-junction.roadJunction3d.center.z)>.2,'the junction follows the moved road: '+JSON.stringify([junction.roadJunction3d.center,moved?.roadJunction3d.center]));
 await key('Control+z');const back=(await scene()).entities.find(e=>e.roadJunction3d);
 assert.deepEqual(back.roadJunction3d.center,junction.roadJunction3d.center,'Ctrl+Z puts the road and its junction back');
 checks.push(`junction follows its road: moved to ${moved.roadJunction3d.center.x.toFixed(2)}, ${moved.roadJunction3d.center.z.toFixed(2)} with the road, back after Ctrl+Z`);
 await page.screenshot({path:path.join(output,'editor.png')});

 // ---- 4. Play: the car stays on the raised road -------------------------------------------------------------------
 [first]=await roads();
 const [p0,p1]=first.roadSpline.points,mid={x:p0.x+(p1.x-p0.x)*.85,z:p0.z+(p1.z-p0.z)*.85},car=await inPage(page,`const {state,notify}=await ${L('core/state.js')},{prefab3d}=await ${L('assets/catalog-3d.js')},{defaultRigidbody3d}=await ${L('core/physics-3d.js')};
  const o=prefab3d('primitive-cube',state.nextId++,arg.x*64-32,arg.z*64-32);Object.assign(o,{name:'Voiture',w:64,h:48,depth3d:64,elevation3d:arg.y+1.2,collision3d:true,rigidbody3d:{...defaultRigidbody3d(),friction:.05,vx:arg.vx,vz:arg.vz}});
  state.entities.push(o);notify();return o.id`,{x:mid.x,z:mid.z,y:await height(mid.x,mid.z)+.5-1.2+.3,vx:(p0.x-p1.x)/Math.hypot(p0.x-p1.x,p0.z-p1.z)*3*64,vz:(p0.z-p1.z)/Math.hypot(p0.x-p1.x,p0.z-p1.z)*3*64});
 const snapshot=JSON.stringify((await scene()).entities);
 await page.locator('#play').click();
 const allow=page.locator('#scriptTrustAllow');
 await until(page,new Function(`return ${L('core/state.js')}.then(m=>m.state.playing)`));
 const rides=[];
 const sample=`const {state}=await ${L('core/state.js')},{roadSurfaceBuffers3d}=await ${L('core/gaia-road-spline.js')},{roadJunctionBuffers3d,roadJunctionPlateaus3d}=await ${L('core/gaia-road-junctions.js')},{heightfieldAt3d}=await ${L('core/gaia-terrain-physics.js')};${SURFACE}
  const o=state.entities.find(e=>e.name==='Voiture'),x=(o.x+o.w/2)/64,z=(o.y+o.depth3d/2)/64,t=tiles[0].terrainHeightfield;return {x,z,bottom:o.elevation3d,ground:heightfieldAt3d(t,x,z),surface:under(x,z)}`;
 rides.push(...await collectPhysicsRide({read:()=>inPage(page,sample),clock:()=>readObservedPhysicsClock(page),wait:ms=>page.waitForTimeout(ms),beforeSample:async()=>{if(await allow.isVisible().catch(()=>false))await allow.click()}}));
 // Never below the road or junction surface under it (it would have gone through), and at rest exactly on it.
 const ride=list=>list.map(r=>[+r.x.toFixed(2),+r.z.toFixed(2),r.surface===null?null:+(r.bottom-r.surface).toFixed(3),+(r.bottom-r.ground).toFixed(2)]);
 const checkRide=(list,where)=>{
  assert.ok(list.every(r=>r.surface!==null),where+': the car stays over the road or the junction: '+JSON.stringify(ride(list)));
  assert.ok(list.every(r=>r.bottom>=r.surface-.05),where+': the car never sinks into the road: '+JSON.stringify(ride(list)));
  const end=list.at(-1);assert.ok(Math.abs(end.bottom-end.surface)<.05,where+': the car rests on the road surface: '+JSON.stringify(ride(list)));
  assert.ok(end.bottom-end.ground>.3,where+': on the raised road, not on Gaia: '+JSON.stringify(ride(list)));
 };
 checkRide(rides,'editor');
// Pushed at 3 m/s along the road: measured from where the car was placed, in the push direction (the first sample
// is taken at a frame-dependent moment). Road friction 1.1 with the car's 0.05 stops it after about 0.8 m.
const pushDir=[(p0.x-p1.x)/Math.hypot(p0.x-p1.x,p0.z-p1.z),(p0.z-p1.z)/Math.hypot(p0.x-p1.x,p0.z-p1.z)];
const pushed=list=>(list.at(-1).x-mid.x)*pushDir[0]+(list.at(-1).z-mid.z)*pushDir[1];
assert.ok(pushed(rides)>.4,'the car moves along the road, '+pushed(rides).toFixed(2)+' m from where it was placed: '+JSON.stringify(rides.map(r=>[+r.x.toFixed(2),+r.z.toFixed(2),+(r.bottom-r.ground).toFixed(2)])));
 await page.locator('#play').click();await until(page,new Function(`return ${L('core/state.js')}.then(m=>!m.state.playing)`));
 assert.equal(JSON.stringify((await scene()).entities),snapshot,'Stop gives the scene back exactly');
 checks.push(`Play: the car slides ${pushed(rides).toFixed(2)} m along the road from where it was placed, never below the road or junction surface (lowest ${Math.min(...rides.map(r=>r.bottom-r.surface)).toFixed(3)} m), rests on it (${(rides.at(-1).bottom-rides.at(-1).surface).toFixed(3)} m) ${(rides.at(-1).bottom-rides.at(-1).ground).toFixed(2)} m above Gaia; Stop restores the scene`);

 // ---- 5. Save, reload, reopen ------------------------------------------------------------------------------------
 const saved=(await scene()).entities;
 await inPage(page,`(await ${L('core/project-hub.js')}).saveProject()`);
 await page.reload({waitUntil:'load'});await page.locator('body.reference-engine').waitFor();
 await inPage(page,`const {listProjects,openProject}=await ${L('core/project-hub.js')};openProject(listProjects().find(p=>p.name==='Routes Gaia').id)`);
 await page.locator('#hubClose').click().catch(()=>{});
 const reopened=await until(page,new Function(`return ${L('core/state.js')}.then(m=>m.state.entities.some(e=>e.roadJunction3d)&&JSON.parse(JSON.stringify(m.state.entities)))`));
 const pick=list=>list.filter(e=>e.roadSpline||e.roadJunction3d||e.name==='Terrain').map(e=>[e.id,e.roadSpline,e.roadStreetscape3d,e.roadJunction3d,e.terrainHeightfield?.heights,e.x,e.y,e.w,e.h]);
 assert.deepEqual(pick(reopened),pick(saved),'roads, junction and terrain identical after reopening');
 checks.push('save, reload, reopen: 2 roads, the junction and every terrain sample identical');

 // ---- 6. Web export ----------------------------------------------------------------------------------------------
 const folder=await exportScene({entities:reopened,mode:'3d',id:'gaia-roads',title:'Routes Gaia'});
 game=await serve(folder);const gameErrors=[],gamePage=await play(context,game.origin,{errors:gameErrors});
 const inGame=await until(gamePage,async()=>{const {state}=await globalThis.__WARLIKE_IMPORT__('js/core/state.js');return state.playing&&state.entities.some(e=>e.name==='Voiture')&&state.entities.filter(e=>e.roadSpline).length===2&&state.entities.some(e=>e.roadJunction3d)});
 assert.ok(inGame);
 const gameSample=new Function(`return (async()=>{const I=m=>globalThis.__WARLIKE_IMPORT__('js/'+m);const {state}=await I('core/state.js'),{roadSurfaceBuffers3d}=await I('core/gaia-road-spline.js'),{roadJunctionBuffers3d,roadJunctionPlateaus3d}=await I('core/gaia-road-junctions.js'),{heightfieldAt3d}=await I('core/gaia-terrain-physics.js');${SURFACE}
  const o=state.entities.find(e=>e.name==='Voiture'),x=(o.x+o.w/2)/64,z=(o.y+o.depth3d/2)/64,t=tiles[0].terrainHeightfield;return {x,z,bottom:o.elevation3d,ground:heightfieldAt3d(t,x,z),surface:under(x,z)}})()`);
 const gameRide=await collectPhysicsRide({read:()=>gamePage.evaluate(gameSample),clock:()=>readObservedPhysicsClock(gamePage),wait:ms=>gamePage.waitForTimeout(ms)});
 await gamePage.screenshot({path:path.join(output,'exported-game.png')});
 checkRide(gameRide,'exported game');
 assert.ok(pushed(gameRide)>.4,'exported game: the car moves along the road, '+pushed(gameRide).toFixed(2)+' m');
 assert.deepEqual(gameErrors,[]);
 checks.push(`exported game: 2 roads, the junction, the terrain; the car slides ${pushed(gameRide).toFixed(2)} m along the road, never below the surface (lowest ${Math.min(...gameRide.map(r=>r.bottom-r.surface)).toFixed(3)} m), rests on it`);
 assert.deepEqual(errors,[]);
 report.physicsObservation={editor:{seconds:rides.at(-1).physicsSeconds,frames:rides.at(-1).physicsFrame,samples:rides.length},export:{seconds:gameRide.at(-1).physicsSeconds,frames:gameRide.at(-1).physicsFrame,samples:gameRide.length}};
 report.result='PASS';
}catch(error){report.failure=String(error.stack||error);throw error}
finally{
 await writeFile(path.join(output,'report.json'),JSON.stringify(report,null,2));
 console.log(JSON.stringify(report,null,1));
 await browser?.close();game?.server.close();server.closeAllConnections();server.close();
}
function roadFootprintX(road){return (Math.min(...road.points.map(p=>p.x))-road.width/2)*64}
