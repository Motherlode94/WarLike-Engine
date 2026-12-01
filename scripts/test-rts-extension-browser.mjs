// Real-browser check of the RTS extension on its starter kit, in 2D and in 3D, played
// twice each: in the editor (Tester) and as an exported game (ZIP built by the engine,
// unzipped, served alone). With the real mouse and keyboard:
//   command camera (start on the base, arrow keys, screen edge, wheel), minimap clicks,
//   selection by click, building placed by a worker and built, technology researched,
//   orders by right click, and (editor) Stop restoring the scene and the view.
// Usage: node scripts/test-rts-extension-browser.mjs [2d|3d] [editor|export]
//        (WARLIKE_CHROMIUM=/path/to/chrome ; WARLIKE_SHOTS=/folder to keep screenshots)
//
// Every wait is on a state of the game, never on a duration. The opponent is told not to
// attack during the test (first attack far in the future), so the result does not depend
// on a fight.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,writeFile,mkdir,mkdtemp,stat} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {chromium} from 'playwright';
import {shippedInZip} from './export-zip-contents.mjs';
// Waits for a condition read inside the page. page.waitForFunction does not await an async
// predicate (a pending promise counts as true at once): poll with evaluate instead.
const until=async(page,predicate,arg,{timeout=30000}={})=>{const end=Date.now()+timeout;for(;;){if(await page.evaluate(predicate,arg))return;if(Date.now()>end)throw Error('Attente dépassée : '+String(predicate).slice(0,160));await page.waitForTimeout(50)}};
const root=path.resolve(import.meta.dirname,'..');
const modes=process.argv.slice(2).filter(a=>['2d','3d'].includes(a)),places=process.argv.slice(2).filter(a=>['editor','export'].includes(a));
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.wasm':'application/wasm','.png':'image/png','.svg':'image/svg+xml','.glb':'model/gltf-binary','.jpg':'image/jpeg','.webp':'image/webp'};
const serve=async folder=>{const server=createServer(async(req,res)=>{try{let file=path.resolve(folder,'.'+decodeURIComponent(new URL(req.url,'http://local').pathname));if(!file.startsWith(folder)){res.writeHead(403).end();return}if((await stat(file)).isDirectory())file=path.join(file,'index.html');res.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');res.end(await readFile(file))}catch{res.writeHead(404).end()}});await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));return server};

// The kit exported by the engine itself, for one mode. Returns the folder of the unzipped game.
async function exportKit(mode){
 const element=()=>({style:{},dataset:{},classList:{add(){},remove(){},toggle(){}},append(){},appendChild(){},setAttribute(){},replaceChildren(){},addEventListener(){},querySelector:()=>null,querySelectorAll:()=>[]});
 const previous=globalThis.document;globalThis.document={querySelector:element,querySelectorAll:()=>[],createElement:element,dispatchEvent(){},getElementById:()=>null,addEventListener(){}};
 let entities;
 try{
  const {state}=await import(root+'/js/core/state.js'),{workspace}=await import(root+'/js/core/workspaces.js'),{createSceneItem}=await import(root+'/js/core/editor-create-catalog.js');
  workspace.mode=mode;state.playing=false;state.entities=[];state.nextId=1;state.selected=[];assert.ok(createSceneItem('rts-kit'));
  entities=structuredClone(state.entities);entities.find(o=>o.rtsCommander).rtsCommander.firstAttack=99999;
 }finally{if(previous===undefined)delete globalThis.document;else globalThis.document=previous}
 const {exportGamePackage}=await import(root+'/js/core/game-build.js'),{freshGameProject}=await import(root+'/js/core/game-project.js');
 const fetcher=async url=>{try{const data=await readFile(decodeURIComponent(url.pathname));return {ok:true,json:async()=>JSON.parse(data),text:async()=>data.toString(),arrayBuffer:async()=>data.buffer.slice(data.byteOffset,data.byteOffset+data.length)}}catch{return {ok:false}}};
 const built=await exportGamePackage({entities,camera:{x:0,y:0,zoom:1},mode,project:{...freshGameProject(),id:'rts-kit-'+mode,title:'Kit RTS '+mode}},{fetcher});
 const output=await mkdtemp(path.join(tmpdir(),'rts-export-')),zip=await built.blob.arrayBuffer(),view=new DataView(zip),names=[];let offset=0;
 while(view.getUint32(offset,true)===0x04034b50){const size=view.getUint32(offset+18,true),length=view.getUint16(offset+26,true),extra=view.getUint16(offset+28,true),name=new TextDecoder().decode(new Uint8Array(zip,offset+30,length)),start=offset+30+length+extra;names.push(name);const file=path.join(output,name);await mkdir(path.dirname(file),{recursive:true});await writeFile(file,new Uint8Array(zip,start,size));offset=start+size}
 for(const needed of ['js/core/rts-economy.js','js/core/rts-build.js','js/core/rts-tech.js','js/core/rts-camera.js','js/core/rts-play-2d.js','js/runtime/ui/rts-hud-ui.js'])assert.ok(shippedInZip(names).has(needed),'in the ZIP: '+needed);
 return {output,files:names.length};
}

// The same game, the same checks, whether it runs in the editor or exported.
async function playChecks(page,mode,where){
 const checks=[],shot=async name=>{if(process.env.WARLIKE_SHOTS)await page.screenshot({path:path.join(process.env.WARLIKE_SHOTS,'rts-'+mode+'-'+where+'-'+name+'.png')})};
 await page.evaluate(async()=>{
  const [{state},{workspace},{sequenceRuntime},rts,build,tech,{view3d},{project3d},{gameSession}]=await Promise.all(['state','workspaces','logic-sequences','rts-economy','rts-build','rts-tech','viewport-3d-shared','viewport-3d-picking','game-session'].map(name=>globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/'+name+'.js'):import('/js/core/'+name+'.js')));
  const three=workspace.mode==='3d',canvas=document.getElementById(three?'canvas3d':'canvas'),own=test=>state.entities.filter(o=>rts.rtsAlive(o)&&rts.rtsTeamOf(o)==='player'&&test(o));
  const mid=o=>({x:o.x+o.w/2,y:o.y+(three?o.depth3d??o.h:o.h)/2});
  globalThis.__rts={state,sequenceRuntime,rts,build,tech,view3d,gameSession,three,canvas,own,mid,
   // Screen position (page pixels) of a scene point; height in metres for 3D.
   screen(x,y,height=0){const r=canvas.getBoundingClientRect();if(three){const p=project3d([x/64,height,y/64],view3d.lastCamera,view3d.lastViewport.width,view3d.lastViewport.height);return p?{x:r.left+p.x,y:r.top+p.y}:null}return {x:r.left+(x*state.camera.zoom+state.camera.x)*r.width/canvas.clientWidth,y:r.top+(y*state.camera.zoom+state.camera.y)*r.height/canvas.clientHeight}},
   centre(){return three?{x:view3d.target[0]*64,y:view3d.target[2]*64}:{x:(canvas.clientWidth/2-state.camera.x)/state.camera.zoom,y:(canvas.clientHeight/2-state.camera.y)/state.camera.zoom}},
   zoom(){return three?view3d.radius:state.camera.zoom},
   // How far the view moved from a point, along the screen's right and down directions (scene units).
   moved(from){const c=this.centre(),dx=c.x-from.x,dy=c.y-from.y,yaw=three?view3d.yaw:0,right=three?[Math.cos(yaw),-Math.sin(yaw)]:[1,0],down=three?[Math.sin(yaw),Math.cos(yaw)]:[0,1];return {right:dx*right[0]+dy*right[1],down:dx*down[0]+dy*down[1]}},
   gold(){return rts.rtsStock(sequenceRuntime.globals,'player','gold')},
   panel(){const p=document.querySelector('#rtsHud [data-rts-production]');return !p||p.hidden?null:{title:p.querySelector('[data-rts-title]').textContent,note:p.querySelector('[data-rts-note]').textContent,buttons:[...p.querySelectorAll('button')].map(b=>b.textContent)}},
   // Pixels of the marks drawn over the game, by colour family.
   marks(){const c=document.querySelector('#rtsHud [data-rts-overlay]');if(!c||!c.width)return {green:0,red:0,yellow:0};const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let green=0,red=0,yellow=0;for(let i=0;i<d.length;i+=4){if(d[i+3]<40)continue;if(d[i+1]>180&&d[i]<140&&d[i+2]<180)green++;else if(d[i]>200&&d[i+1]<160&&d[i+2]<160)red++;else if(d[i]>200&&d[i+1]>170&&d[i+2]<120)yellow++}return {green,red,yellow}},
   box(){const r=canvas.getBoundingClientRect();return {left:r.left,top:r.top,width:r.width,height:r.height}}};
 });
 const R=(body,arg)=>page.evaluate(new Function('arg','const R=globalThis.__rts;return ('+body+')(arg)'),arg);
 const until=async(what,body,arg,timeout=240000)=>{try{await page.waitForFunction(new Function('arg','const R=globalThis.__rts;return ('+body+')(arg)'),arg,{timeout,polling:150})}catch(error){throw Error(mode+' '+where+' · '+what+' : attendu, jamais arrivé — '+JSON.stringify(await R('()=>({time:R.sequenceRuntime.time,phase:R.gameSession.phase,gold:R.gold(),centre:R.centre(),zoom:R.zoom(),selected:R.state.selected,panel:R.panel(),placing:{...R.build.rtsPlacement}})')))}};
 const near=(a,b,tolerance)=>Math.abs(a.x-b.x)<=tolerance&&Math.abs(a.y-b.y)<=tolerance;
 await until('partie lancée','()=>R.state.playing&&R.gameSession.phase==="playing"&&R.sequenceRuntime.time>.3&&document.getElementById("rtsHud")&&!document.getElementById("rtsHud").hidden');
 const base=await R('()=>R.mid(R.own(o=>o.rtsHeadquarters)[0])'),foe=await R('()=>R.mid(R.state.entities.find(o=>o.rtsHeadquarters&&R.rts.rtsTeamOf(o)==="enemy"))');
 const box=await R('()=>R.box()'),middle={x:box.left+box.width/2,y:box.top+box.height/2};

 // 1. The game starts on the player's headquarters, at the zoom / distance of the Camera component.
 await until('caméra sur la base','base=>{const c=R.centre();return Math.abs(c.x-base.x)<3&&Math.abs(c.y-base.y)<3}',base,30000);
 assert.equal(await R('()=>R.zoom()'),mode==='3d'?26:.75);checks.push('starts on the headquarters ('+(mode==='3d'?'26 m':'zoom 0.75')+')');
 // 2. Arrow key, then the left edge of the screen, then the wheel.
 await page.mouse.move(middle.x,middle.y);
 await page.keyboard.down('ArrowRight');await until('défilement au clavier','base=>R.moved(base).right>200',base,60000);await page.keyboard.up('ArrowRight');
 const afterKey=await R('()=>R.centre()'),drift=await R('base=>R.moved(base).down',base);assert.ok(Math.abs(drift)<3,'the right arrow scrolls towards the right of the screen only: '+drift);
 // The first pixels of the game on the left (in the editor a panel splitter covers the very edge).
 const edge=await R('()=>{const r=R.canvas.getBoundingClientRect(),y=r.top+r.height/2;for(let x=Math.ceil(r.left);x<r.left+14;x++)if(document.elementFromPoint(x,y)===R.canvas)return x+1;return null}');assert.ok(edge,'the left edge of the game can be reached by the pointer');
 await page.mouse.move(edge,middle.y);await until('défilement au bord','from=>R.moved(from).right<-150',afterKey,60000);await page.mouse.move(middle.x,middle.y);
 const still=await R('()=>R.centre()');await page.waitForTimeout(400);assert.ok(near(await R('()=>R.centre()'),still,1),'pointer back in the middle: the view stops');
 const zoomBefore=await R('()=>R.zoom()');await page.mouse.wheel(0,-240);await until('molette','z=>R.three?R.zoom()<z-.5:R.zoom()>z+.05',zoomBefore,30000);
 await page.mouse.wheel(0,240);await until('molette retour','z=>Math.abs(R.zoom()-z)<(R.three?1.5:.06)',zoomBefore,30000);checks.push('arrow key, screen edge and wheel move the view');
 // 3. Minimap: a left click looks there.
 const map=await page.locator('#rtsHud [data-rts-minimap]').boundingBox();assert.ok(map&&map.width>90,'minimap shown');
 const onMap=point=>R('point=>{const m=R.state.entities.find(o=>o.rtsMinimap),b=R.rts.rtsWorldBounds(R.state.entities,m.rtsMinimap),s=Math.max(b.width,b.height);return {u:(point.x-b.x)/s,v:(point.y-b.y)/s}}',point);
 const clickMap=async(point,button='left')=>{const at=await onMap(point);await page.mouse.click(map.x+at.u*map.width,map.y+at.v*map.height,{button})};
 await clickMap(foe);await until('minicarte → base adverse','foe=>{const c=R.centre();return Math.abs(c.x-foe.x)<40&&Math.abs(c.y-foe.y)<40}',foe,30000);
 await clickMap(base);await until('minicarte → ma base','base=>{const c=R.centre();return Math.abs(c.x-base.x)<40&&Math.abs(c.y-base.y)<40}',base,30000);checks.push('a click on the minimap moves the view');
 // 4. Selection by a real click (the object moves: aim where it is now, try again if it left).
 const clickOn=async(what,pick,button='left')=>{for(let attempt=0;attempt<8;attempt++){const at=await R('()=>{const o=('+pick+')(R);if(!o)return null;const m=R.mid(o),p=R.screen(m.x,m.y,R.three?(Number(o.elevation3d)||0)+(Number(o.h)||64)/128:0);return p&&{...p,id:o.id,world:m,free:document.elementFromPoint(p.x,p.y)===R.canvas}}');assert.ok(at,what+' : introuvable');
  // Hidden behind the command panel or outside the screen: look at it first, through the minimap.
  if(!at.free){await clickMap(at.world);await page.waitForTimeout(250);continue}
  await page.mouse.click(at.x,at.y,{button});if(button!=='left')return at.id;try{await page.waitForFunction(id=>globalThis.__rts.state.selected.length===1&&globalThis.__rts.state.selected[0]===id,at.id,{timeout:1500});return at.id}catch{}}throw Error(mode+' '+where+' · '+what+' : le clic ne sélectionne pas')};
 const worker=await clickOn('ouvrier','R=>R.own(o=>o.rtsBuilder&&!o.rtsBuilder.siteId)[0]');
 await until('marque de sélection','()=>R.marks().green>20',null,15000);
 await until('panneau du bâtisseur','()=>R.panel()&&R.panel().buttons.length===2',null,15000);
 assert.deepEqual((await R('()=>R.panel()')).buttons,['Construire · Caserne (120 gold)','Construire · Dépôt (60 gold)']);checks.push('a click selects a worker; the panel offers the two buildings');
 // 5. Place a depot: refused on the headquarters, accepted on free ground; the worker builds it.
 await page.locator('#rtsHud [data-rts-production] button',{hasText:'Construire · Dépôt'}).click();await until('placement armé','()=>R.build.rtsPlacing()',null,15000);
 const hover=async point=>{const p=await R('point=>R.screen(point.x,point.y)',point);await page.mouse.move(p.x-6,p.y-6);await page.mouse.move(p.x,p.y);return p};
 await hover(base);await until('refus sur le quartier général','()=>R.build.rtsPlacement.point&&!R.build.rtsPlacement.ok&&R.build.rtsPlacement.reason==="Emplacement occupé"&&R.marks().red>50',null,15000);await shot('1-refused');
 const spot={x:base.x-270,y:base.y+30},at=await hover(spot);await until('emplacement libre','()=>R.build.rtsPlacement.ok&&R.marks().green>200',null,15000);await shot('2-ghost');
 const goldBefore=await R('()=>R.gold()');await page.mouse.click(at.x,at.y);
 await until('chantier posé','()=>!R.build.rtsPlacing()&&R.state.entities.some(R.build.isRtsSite)',null,15000);
 const site=await R('()=>{const s=R.state.entities.find(R.build.isRtsSite);return {id:s.id,x:R.mid(s).x,y:R.mid(s).y,paid:s.rtsConstruction.cost}}');
 assert.ok(near(site,spot,6),'placed where the pointer was: '+JSON.stringify([site,spot]));assert.equal(site.paid,60);assert.ok(await R('gold=>R.gold()<=gold-60+25',goldBefore),'60 gold paid');
 assert.equal(await R('worker=>R.state.entities.find(o=>o.id===worker).rtsBuilder.siteId',worker),site.id);
 await until('barre du chantier','()=>R.marks().yellow>10',null,60000);await shot('3-site');
 await until('dépôt construit','id=>{const s=R.state.entities.find(o=>o.id===id);return s&&R.rts.rtsBuilt(s)&&s.rtsConstruction.finalColor===""}',site.id);
 await until('ouvrier libéré','worker=>R.state.entities.find(o=>o.id===worker).rtsBuilder.siteId===0',worker,15000);checks.push('a depot placed with the mouse (refused on the headquarters) is built by the worker');
 // 6. Research at the headquarters, by its button.
 await clickOn('quartier général','R=>R.own(o=>o.rtsHeadquarters)[0]');
 await until('panneau du quartier général','()=>R.panel()&&R.panel().buttons.some(b=>b.startsWith("Rechercher · Armes I (100 gold)"))',null,15000);
 assert.equal((await R('()=>R.panel()')).buttons.length,3,'three technologies on the headquarters');
 await until('100 or','()=>R.gold()>=100');const damageBefore=await R('()=>R.own(o=>o.tacticalUnit)[0].tacticalUnit.damage');
 await page.locator('#rtsHud [data-rts-production] button',{hasText:'Rechercher · Armes I ('}).click();
 await until('recherche lancée','()=>R.state.entities.some(o=>o.rtsTech&&R.rts.rtsTeamOf(o)==="player"&&o.rtsTech.name==="Armes I"&&o.rtsTech.status==="researching")',null,15000);
 await until('Armes I acquise','()=>R.sequenceRuntime.globals.rts_player_tech_armes_i===1&&R.panel()&&R.panel().buttons.includes("✓ Armes I")');
 assert.equal(await R('()=>R.own(o=>o.tacticalUnit)[0].tacticalUnit.damage'),damageBefore*1.25);
 assert.ok((await R('()=>R.panel()')).buttons.some(b=>b.startsWith('Rechercher · Armes II')),'Armes II is now offered');await shot('4-research');checks.push('« Armes I » researched from the headquarters: soldiers hit 25 % harder');
 // 7. Orders: right click on the ground, then right click on the minimap.
 const soldier=await clickOn('soldat','R=>R.own(o=>o.tacticalUnit&&!o.rtsOrder)[0]');
 const ground=await R('point=>R.screen(point.x,point.y)',{x:base.x+60,y:base.y-200});await page.mouse.click(ground.x,ground.y,{button:'right'});
 await until('ordre de déplacement','id=>R.state.entities.find(o=>o.id===id).rtsOrder?.type==="move"',soldier,15000);
 const far={x:base.x+500,y:base.y+250};await clickMap(far,'right');
 await until('ordre par la minicarte','arg=>{const o=R.state.entities.find(o=>o.id===arg.id).rtsOrder;return o&&o.type==="move"&&Math.abs(o.x-arg.far.x)<60&&Math.abs(o.y-arg.far.y)<60}',{id:soldier,far},15000);checks.push('right click on the ground and on the minimap send the selected soldier');
 return checks;
}

const report={runs:[]};let browser;
try{
 browser=await chromium.launch({headless:true,...(process.env.WARLIKE_CHROMIUM?{executablePath:process.env.WARLIKE_CHROMIUM}:{}),args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--in-process-gpu']});
 for(const mode of modes.length?modes:['2d','3d'])for(const where of places.length?places:['editor','export']){
  const context=await browser.newContext({viewport:{width:1400,height:900}}),page=await context.newPage(),errors=[],external=[];
  page.on('pageerror',error=>errors.push(error.message));page.on('console',message=>{if(message.type()==='error'&&!/404/.test(message.text()))errors.push(message.text().slice(0,200))});page.on('dialog',dialog=>dialog.accept());page.setDefaultTimeout(60000);
  let server,checks;
  if(where==='editor'){
   server=await serve(root);
   await page.goto('http://127.0.0.1:'+server.address().port+'/',{waitUntil:'load'});await page.locator('#hubOverlay .hub-window[data-simple-hub="true"]').waitFor();
   await page.evaluate(async mode=>{(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/project-hub.js'):import('/js/core/project-hub.js'))).createProject('RTS '+mode,mode)},mode);
   if(await page.locator('#hubOverlay').isVisible())await page.locator('#hubClose').click();
   // The kit, as the menu creates it; the opponent is told to wait (test only).
   const authored=await page.evaluate(async()=>{const {state}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js')),{createSceneItem}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/editor-create-catalog.js'):import('/js/core/editor-create-catalog.js'));if(!createSceneItem('rts-kit'))throw Error('kit refusé');state.entities.find(o=>o.rtsCommander).rtsCommander.firstAttack=99999;state.selected=[];return JSON.stringify(state.entities)});
   await page.waitForTimeout(900);
   const viewBefore=await page.evaluate(async()=>{const {state}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js')),{view3d}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/viewport-3d-shared.js'):import('/js/core/viewport-3d-shared.js'));return JSON.stringify({camera:state.camera,target:view3d.target,radius:view3d.radius,yaw:view3d.yaw,pitch:view3d.pitch})});
   await page.locator('#play').click();
   checks=await playChecks(page,mode,where);
   await page.locator('#play').click();await until(page,async()=>!(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'))).state.playing);await page.waitForTimeout(600);
   assert.equal(await page.evaluate(async()=>JSON.stringify((await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'))).state.entities)),authored,mode+': Stop restores the authored scene');
   assert.equal(await page.evaluate(async()=>{const {state}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js')),{view3d}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/viewport-3d-shared.js'):import('/js/core/viewport-3d-shared.js'));return JSON.stringify({camera:state.camera,target:view3d.target,radius:view3d.radius,yaw:view3d.yaw,pitch:view3d.pitch})}),viewBefore,mode+': Stop restores the editor view');
   assert.equal(await page.evaluate(()=>document.getElementById('rtsHud').hidden),true);checks.push('Stop restores the scene and the editor view');
  }else{
   const game=await exportKit(mode);server=await serve(game.output);const origin='http://127.0.0.1:'+server.address().port;
   await context.route('**/*',route=>{const url=new URL(route.request().url());if(url.origin===origin||['blob:','data:'].includes(url.protocol))return route.continue();external.push(url.href);return route.abort()});
   await page.goto(origin,{waitUntil:'domcontentloaded'});await page.getByRole('button',{name:'Jouer',exact:true}).click();
   checks=await playChecks(page,mode,where);checks.push('exported game: '+game.files+' files, no outside request');
   assert.deepEqual(external,[],mode+': the exported game asks nothing outside');
  }
  assert.deepEqual(errors,[],mode+' '+where+': no error in the page');
  report.runs.push({mode,where,checks});console.log(mode,where,'·',checks.length,'checks');
  await context.close();server.close();
 }
 console.log(JSON.stringify({result:'PASS',report}));
}catch(error){console.error(JSON.stringify({result:'FAIL',error:String(error?.stack||error).slice(0,1500),report}));process.exitCode=1}
finally{await browser?.close()}
