// A GameObject switched off (« Actif ») or hidden with the eye of the Hierarchy disappears with everything below it, and
// comes back with it — real clicks, compared on the pixels of the view, in edit mode and in Play, 2D and 3D. Then the
// Project folders: « Créer › Dossier » and « Sous-dossier » make real folders where the author is.
// WARLIKE_SCENE=/path/to/scene.json checks another scene: every parent named in WARLIKE_PARENTS (comma separated).
import zlib from 'node:zlib';
import assert from 'node:assert/strict';
import {writeFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import {serve,launch,until} from './ws-export-browser.mjs';

const root=path.resolve(import.meta.dirname,'..'),out=path.join(root,'.validation-tools/inactive-objects');
await mkdir(out,{recursive:true});
const L=m=>`(globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/${m}'):import('/js/${m}'))`;
const run=(page,body,arg=null)=>page.evaluate(new Function('arg',`return (async()=>{${body}})()`),arg);
const report={test:'inactive-objects-browser',result:'FAIL',checks:[],failures:[],errors:[]};
const near=(a,b,tolerance,label)=>assert.ok(Math.abs(a-b)<=tolerance,`${label}: ${a} instead of ${b} (±${tolerance})`);
const nearAll=(a,b,tolerance,label)=>a.forEach((v,i)=>near(v,b[i],tolerance,label+'['+i+']'));
// One case = one independent scene: a failing case is reported and the next one still runs.
const check=async(label,body)=>{try{const detail=await body();report.checks.push(label+(detail?' — '+detail:''))}catch(e){report.failures.push(label+' — '+e.message.replace(/\s+/g,' ').slice(0,420))}};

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




// PNG (8-bit RGB / RGBA, not interlaced) → raw pixels.
function png(buffer){let at=8,w=0,h=0,type=0;const data=[];while(at<buffer.length){const n=buffer.readUInt32BE(at),t=buffer.toString('latin1',at+4,at+8),d=buffer.subarray(at+8,at+8+n);if(t==='IHDR'){w=d.readUInt32BE(0);h=d.readUInt32BE(4);type=d[9]}if(t==='IDAT')data.push(d);at+=12+n}
 const c=type===6?4:3,raw=zlib.inflateSync(Buffer.concat(data)),out=Buffer.alloc(w*h*c),s=w*c;for(let y=0;y<h;y++){const f=raw[y*(s+1)];for(let x=0;x<s;x++){const v=raw[y*(s+1)+1+x],a=x>=c?out[y*s+x-c]:0,b=y?out[(y-1)*s+x]:0,q=x>=c&&y?out[(y-1)*s+x-c]:0;let p=0;if(f===1)p=a;else if(f===2)p=b;else if(f===3)p=(a+b)>>1;else if(f===4){const e=a+b-q,pa=Math.abs(e-a),pb=Math.abs(e-b),pc=Math.abs(e-q);p=pa<=pb&&pa<=pc?a:pb<=pc?b:q}out[y*s+x]=v+p&255}}return {w,h,c,out}}
const differ=(a,b)=>{let n=0;for(let i=0;i<a.w*a.h;i++){let d=0;for(let k=0;k<3;k++)d=Math.max(d,Math.abs(a.out[i*a.c+k]-b.out[i*b.c+k]));if(d>24)n++}return n};

import {readFile} from 'node:fs/promises';
const row=(page,name)=>page.locator('.unity-hierarchy-row',{has:page.locator('.hierarchy-object-label',{hasText:name})}).first();
// Allow slow CI compositors the same capture budget as the sky/weather test.
// Keep the default timeout for interactions and all pixel comparisons unchanged.
const shot=async page=>{await frames(page);await page.waitForTimeout(350);await frames(page);const viewport=page.locator('#viewport'),clip=await viewport.boundingBox();if(!clip)throw Error('Viewport unavailable for screenshot');return png(await page.screenshot({clip,timeout:180000}))};
const deselect=page=>run(page,`const {state,notify}=await ${L('core/state.js')};state.selected=[];notify()`);
const setActive=async(page,name,on)=>{await row(page,name).locator('.hierarchy-object-label').click();await frames(page);await page.locator('#properties .unity-object-identity input[aria-label="GameObject actif"]').setChecked(on);await frames(page);await deselect(page)};
const eye=async(page,name)=>{await row(page,name).hover();await row(page,name).locator('.hierarchy-eye').click();await frames(page)};
// Reference image: the same scene without the parent and its descendants.
const without=async(page,name)=>{await run(page,`const {state,notify}=await ${L('core/state.js')};const root=state.entities.find(o=>o.name===arg);const gone=new Set([root.id]);for(let n=-1;n!==gone.size;){n=gone.size;for(const o of state.entities)if(gone.has(o.parentId))gone.add(o.id)}globalThis.__all=[...state.entities];state.entities.splice(0,state.entities.length,...globalThis.__all.filter(o=>!gone.has(o.id)));state.selected=[];notify()`,name);const image=await shot(page);await run(page,`const {state,notify}=await ${L('core/state.js')};state.entities.splice(0,state.entities.length,...globalThis.__all);notify()`);await frames(page);return image};
const plain="{type:'object',w:64,h:64,depth3d:64,elevation3d:0,rotation:0,visible:false,collision3d:false,solid2d:false,solid3d:false}";
async function visibility(browser,origin,dim){
 const {context,page}=await open(browser,origin,'Hiérarchie '+dim,dim),T=dim.toUpperCase()+' ';let parents=['Unités','Infanterie','Interface','Ambiance'];
 if(process.env.WARLIKE_SCENE&&dim==='3d'){await run(page,`await (await ${L('core/scene.js')}).importScene(new File([arg],'scene.json'))`,await readFile(process.env.WARLIKE_SCENE,'utf8'));parents=(process.env.WARLIKE_PARENTS||'').split(',');await run(page,`Object.assign((await ${L('core/viewport-3d-shared.js')}).view3d,{target:[2,1,12],yaw:.3,pitch:.5,radius:32})`);let last=null;for(let i=0;i<20;i++){const next=await shot(page);if(last&&differ(last,next)<9&&i>5)break;last=next;await page.waitForTimeout(700)}}
 else await run(page,`
  const [{state,notify},{resetHistory,record},{createSceneItem},{updateEditorEntityHierarchy3d},{view3d}]=await Promise.all([${L('core/state.js')},${L('core/history.js')},${L('core/editor-create-catalog.js')},${L('core/scene-graph-v2.js')},${L('core/viewport-3d-shared.js')}]);
  const three=arg==='3d',group=(id,name,parentId)=>({...${plain},id,name,x:three?-32:200,y:three?-32:150,...(parentId?{parentId}:{})});
  state.entities=[];state.nextId=1;state.selected=[];createSceneItem(three?'main-camera':'camera-2d');Object.assign(state.entities[0],three?{x:0,y:600,elevation3d:4,rotation:180,rotationX3d:20}:{x:200,y:150});
  state.entities.push(group(50,'Monde'),group(51,'Unités',50),group(52,'Infanterie',51),group(53,'Interface',50),group(54,'Ambiance',50));state.nextId=60;
  const make=(kind,parentId,at)=>{state.selected=[];const known=new Set(state.entities);if(!createSceneItem(kind))throw Error(kind);for(const o of state.entities)if(!known.has(o)&&o.parentId==null&&!o.eventSystem){o.parentId=parentId;if(at)Object.assign(o,at)}};
  make(three?'cube':'sprite-2d',52,three?{x:-160,y:-32}:{x:120,y:120});make(three?'sphere':'physics-2d',51,three?{x:96,y:-32}:{x:300,y:120});make('text-mesh',52,three?{x:0,y:0,elevation3d:2}:{x:200,y:220});make('ui-button',53);make('point-light',54,three?{x:0,y:0,elevation3d:1.5}:{x:260,y:200});make('sky',54);
  // Drifting clouds would change the pixels between two images.
  for(const o of state.entities)if(o.sky)o.sky.clouds=false;
  if(three)updateEditorEntityHierarchy3d(state.entities);state.selected=[];Object.assign(view3d,{target:[0,1,0],yaw:.4,pitch:.4,radius:12});Object.assign(state.camera,{zoom:1,x:60,y:60});resetHistory();record('Base');notify();`,dim);
 await page.evaluate(()=>document.querySelector('.scene-placement-options')?.removeAttribute('open'));
 if(!process.env.WARLIKE_SCENE)await check(T+'Activation, rendu en jeu et œil indépendants',async()=>{
  const units=row(page,'Unités'),select=async()=>{await units.locator('.hierarchy-object-label').click();await frames(page)};
  await select();
  const active=page.locator('#properties .unity-object-identity input[aria-label="GameObject actif"]');
  const render=page.locator('#properties input[aria-label="Afficher le rendu en Play"]');
  assert.equal(await page.locator('#properties input[aria-label="GameObject actif"]').count(),1);
  await render.uncheck();await frames(page);
  assert.ok(await active.isChecked());
  assert.equal(await units.evaluate(r=>r.classList.contains('is-inactive')),false);
  await active.uncheck();await frames(page);
  assert.equal(await units.evaluate(r=>r.classList.contains('is-inactive')),true);
  assert.equal(await render.isChecked(),false);
  await row(page,'Infanterie').locator('.hierarchy-object-label').click();await frames(page);
  assert.ok(await active.isChecked());
  assert.ok(await page.locator('.inspector-parent-inactive').isVisible());
  await select();await active.check();await frames(page);
  assert.equal(await render.isChecked(),false);
  await render.check();await frames(page);
  await eye(page,'Unités');
  assert.ok(await active.isChecked()&&await render.isChecked());
  await eye(page,'Unités');await deselect(page);
 });
 for(const name of parents)await check(T+name+' : « Actif » masque toute la branche, puis la rend',async()=>{
  const on=await shot(page),gone=await without(page,name),seen=differ(on,gone);assert.ok(seen>100,'visible au départ : '+seen);await setActive(page,name,false);const off=differ(await shot(page),gone);assert.ok(off<=8,off+' pixels restent affichés');
  await setActive(page,name,true);const back=differ(await shot(page),on);assert.ok(back<=8,back+' pixels ne reviennent pas');return seen+' px';
 });
 for(const name of parents.filter(n=>n!=='Ambiance'))await check(T+name+' : l’œil masque toute la branche, puis la rend ; Play n’en tient pas compte',async()=>{
  const on=await shot(page),gone=await without(page,name),before=await scene(page);await eye(page,name);const off=differ(await shot(page),gone);assert.ok(off<=8,off+' pixels restent affichés');
  assert.ok(await row(page,name).evaluate(e=>e.classList.contains('editor-hidden')));const after=await scene(page);assert.deepEqual(after.map(o=>({...o,editorHidden:0})),before.map(o=>({...o,editorHidden:0})),'rien d’autre ne change');
  await eye(page,name);const back=differ(await shot(page),on);assert.ok(back<=8,back+' pixels ne reviennent pas');
 });
 if(!process.env.WARLIKE_SCENE){
  await check(T+'une branche masquée ne se sélectionne plus au clic',async()=>{
   const id=await run(page,`return (await ${L('core/state.js')}).state.entities.find(o=>/^(Cube|Sprite)/i.test(o.name)).id`),r=await page.locator(dim==='3d'?'#canvas3d':'#canvas').boundingBox();
   const at=await run(page,dim==='3d'?`const [{state},{view3d,objectBounds3d},{project3d}]=await Promise.all([${L('core/state.js')},${L('core/viewport-3d-shared.js')},${L('core/viewport-3d-picking.js')}]);const b=objectBounds3d(state.entities.find(o=>o.id===arg.id)),q=project3d([b.x,b.y,b.z],view3d.lastCamera,arg.w,arg.h);return {x:q.x,y:q.y}`:`const {state}=await ${L('core/state.js')};const o=state.entities.find(o=>o.id===arg.id),k=state.camera;return {x:(o.x+o.w/2)*k.zoom+k.x,y:(o.y+o.h/2)*k.zoom+k.y}`,{id,w:r.width,h:r.height});
   const picked=async()=>{await deselect(page);await page.mouse.click(r.x+at.x,r.y+at.y);await frames(page);const v=await run(page,`return (await ${L('core/state.js')}).state.selected`);return v.includes(id)};
   assert.ok(await picked(),'sélectionnable');await eye(page,'Unités');assert.equal(await picked(),false,'œil');await eye(page,'Unités');await setActive(page,'Unités',false);assert.equal(await picked(),false,'inactif');await setActive(page,'Unités',true)});
  await check(T+'Play : désactiver puis réactiver un parent pendant le jeu',async()=>{
   await deselect(page);await page.locator('#play').click();await until(page,new Function(`return ${L('core/game-session.js')}.then(m=>m.gameSession.elapsed>.3)`),null,{timeout:60000});await page.locator('#editorPause').click();
   try{for(const name of ['Infanterie','Interface']){const on=await shot(page),gone=await without(page,name);assert.ok(differ(on,gone)>100,name+' visible');await setActive(page,name,false);const off=differ(await shot(page),gone);assert.ok(off<=8,name+' : '+off+' pixels restent');await setActive(page,name,true);const back=differ(await shot(page),on);assert.ok(back<=8,name+' : '+back+' pixels ne reviennent pas')}}finally{
    if(await run(page,`return (await ${L('core/state.js')}).state.playing`))await page.locator('#play').click();await until(page,new Function(`return ${L('core/state.js')}.then(m=>!m.state.playing)`))}});
  await page.screenshot({path:path.join(out,dim+'.png')});
  await folders(page,T);
 }
 await context.close();
}
async function folders(page,T){
 const tree=()=>run(page,`const [{gameProject},{folderTree}]=await Promise.all([${L('core/game-project.js')},${L('core/asset-user-folders.js')}]);return folderTree(gameProject.assetFolders||{folders:[],items:{}}).map(x=>(x.system||'')+'/'+x.depth+'/'+x.folder.name)`);
 const documents=()=>run(page,`return (await ${L('ui/project-create-browser.js')}).listProjectDocuments().map(d=>d.type)`),open=id=>page.locator('#visualPackFolders [data-folder-id="'+id+'"]').click(),type=async name=>{await page.locator('#assetFolderName').fill(name);await page.locator('#assetFolderName').press('Enter');await frames(page)};
 const menu=async(...path)=>{await page.locator('#visualPackFolders [data-folder-id="project-scenes"]').scrollIntoViewIfNeeded();await page.locator('#visualPackFolders [data-folder-id="project-scenes"]').click({button:'right'});assert.equal(await page.locator('#warlikeDesktopMenu').isVisible(),false,'the Project window owns its context menu');for(const [i,label] of path.entries()){const item=page.locator('.unity-context-host .unity-menu-item',{has:page.locator('.unity-menu-label',{hasText:new RegExp('^'+label+'$')})}).last();await item.hover();if(i===path.length-1)await item.click();else await page.waitForTimeout(150)}await frames(page)};
 await check(T+'Sous-dossier dans Scripts, puis un autre dedans : de vrais dossiers, aucun document',async()=>{
  await open('project-scripts');assert.ok(await page.locator('#assetFolderSub').isEnabled());await page.locator('#assetFolderSub').click();await type('Unités');await page.locator('#assetFolderSub').click();await type('Infanterie');
  assert.deepEqual(await tree(),['project-scripts/1/Unités','project-scripts/2/Infanterie']);assert.deepEqual(await documents(),[])});
 await check(T+'clic droit › Créer › Dossier crée le dossier dans celui qui est ouvert, pas dans Documents',async()=>{
  await menu('Créer','Dossier');await type('Snipers');assert.deepEqual(await tree(),['project-scripts/1/Unités','project-scripts/2/Infanterie','project-scripts/3/Snipers']);assert.deepEqual(await documents(),[])});
 await check(T+'un Material créé depuis le menu est rangé dans le dossier ouvert',async()=>{
  await menu('Créer','Material');assert.deepEqual(await documents(),['material']);assert.match(await page.locator('#visualPackSelect').inputValue(),/^user-folder-/);assert.ok(await page.locator('#visualPackItems .free-asset-preview[data-asset-id^="doc-"]').count()===1,'visible dans le dossier')});
 // ---- several files and folders at once
 const card=name=>page.locator('#visualPackItems .free-asset-preview',{has:page.locator('.free-asset-name',{hasText:new RegExp('^'+name+'$')})}).first(),pressed=()=>page.locator('#visualPackItems [aria-pressed=true] .free-asset-name').allTextContents(),bar=page.locator('#assetSelectionBar'),items=()=>run(page,`return (await ${L('core/game-project.js')}).gameProject.assetFolders.items`);
 const scriptNames=()=>run(page,`return (await ${L('core/game-project.js')}).gameProject.scripts.map(s=>s.name)`);
 await check(T+'le dossier ouvert montre ses sous-dossiers en cartes ; double-clic pour entrer',async()=>{
  await run(page,`const [{gameProject},{notify}]=await Promise.all([${L('core/game-project.js')},${L('core/state.js')}]);gameProject.scripts=['A','B','C','D'].map((n,i)=>({id:'s'+i,name:n+'.wls',language:'warscript',source:'public class '+n+' {}',revision:1}));notify()`);
  await open('project-scripts');assert.ok(await card('Unités').isVisible());await card('Unités').dblclick();await frames(page);assert.ok(await card('Infanterie').isVisible());await open('project-scripts')});
 await check(T+'Ctrl + clic, Maj + clic, Ctrl + A et Échap sélectionnent fichiers et dossiers',async()=>{
  await card('Unités').click();assert.deepEqual(await pressed(),['Unités']);await card('B.wls').click({modifiers:['Control']});assert.deepEqual(await pressed(),['Unités','B.wls']);assert.match(await bar.locator('strong').textContent(),/^2 sélectionnés \(1 dossier\)/);
  await card('B.wls').click({modifiers:['Control']});assert.deepEqual(await pressed(),['Unités']);await card('A.wls').click();await card('C.wls').click({modifiers:['Shift']});assert.deepEqual(await pressed(),['A.wls','B.wls','C.wls']);
  await page.keyboard.press('Control+a');assert.deepEqual((await pressed()).sort(),['A.wls','B.wls','C.wls','D.wls','Unités']);await page.keyboard.press('Escape');assert.deepEqual(await pressed(),[]);assert.ok(await bar.isHidden())});
 await check(T+'le groupe glissé dans un dossier y va en entier ; un dossier emmène ses sous-dossiers',async()=>{
  await page.locator('#assetFolderNew').click();await type('Cible');await page.locator('#visualPackFolders [data-item-key]',{hasText:'Cible'}).scrollIntoViewIfNeeded();await open('project-scripts');await card('Unités').click();for(const n of ['A.wls','B.wls'])await card(n).click({modifiers:['Control']});await page.screenshot({path:path.join(out,(T.trim())+'-selection.png')});
  const target=page.locator('#visualPackFolders .user-folder',{hasText:'Cible'});await target.scrollIntoViewIfNeeded();await card('A.wls').dragTo(target);await frames(page);
  assert.deepEqual(await tree(),['/0/Cible','/1/Unités','/2/Infanterie','/3/Snipers']);const m=await items(),id=await target.getAttribute('data-user-folder-id');assert.equal(Object.values(m).filter(v=>v===id).length,2)});
 await check(T+'plusieurs dossiers sélectionnés dans l’arbre, rangés avec la barre',async()=>{
  for(const n of ['X1','X2']){await page.locator('#assetFolderNew').click();await type(n)}
  const node=n=>page.locator('#visualPackFolders .user-folder',{hasText:n});await open('project-scripts');await node('X1').click({modifiers:['Control']});await node('X2').click({modifiers:['Control']});assert.equal(await page.locator('#visualPackFolders .is-selected').count(),2);
  await page.locator('#assetSelectionTarget').selectOption({label:'Cible'});await frames(page);assert.ok((await tree()).includes('/1/X1')&&(await tree()).includes('/1/X2'))});
 await check(T+'Suppr efface le groupe après une seule question ; la scène ouverte reste',async()=>{
  await open('project-scripts');await card('C.wls').click();await card('D.wls').click({modifiers:['Control']});let asked=0;const count=()=>asked++;page.on('dialog',count);await page.keyboard.press('Delete');await frames(page);page.off('dialog',count);assert.equal(asked,1);assert.deepEqual(await scriptNames(),['A.wls','B.wls']);
  await open('project-scenes');await card('.*').click();await page.keyboard.press('Control+a');assert.ok(await run(page,`return (await ${L('core/game-project.js')}).gameProject.activeSceneId`))});
 await check(T+'clic droit sur le groupe : les actions portent sur tout le groupe',async()=>{
  await open('project-scripts');await frames(page);
  for(const name of ['A.wls','B.wls'])assert.equal(await card(name).count(),0,name+' was moved out of Scripts');
  await page.locator('#visualPackFolders .user-folder',{hasText:'Cible'}).click();await frames(page);
  await card('A.wls').click();await card('B.wls').click({modifiers:['Control']});await card('B.wls').click({button:'right'});assert.deepEqual(await pressed(),['A.wls','B.wls']);assert.ok(await page.locator('.unity-context-host .unity-menu-label',{hasText:'Supprimer les 2 éléments'}).isVisible());await page.keyboard.press('Escape')});
 await check(T+'dossiers et rangements conservés après rechargement',async()=>{
  const before=await tree(),id=await run(page,`const h=await ${L('core/project-hub.js')};h.saveProject();return h.hub.projectId`);await page.reload({waitUntil:'load'});await page.locator('body.reference-engine').waitFor();await run(page,`(await ${L('core/project-hub.js')}).openProject(arg)`,id);assert.deepEqual(await tree(),before)});
}

let server,browser;
try{server=await serve(root);browser=await launch();for(const dim of process.env.WARLIKE_SCENE?['3d']:(process.env.DIM||'3d,2d').split(','))await visibility(browser,server.origin,dim);
 assert.deepEqual(report.errors,[],'no JavaScript error');assert.deepEqual(report.failures,[],'every case passes');report.result='PASS'}
catch(e){report.failure=e.message.replace(/\s+/g,' ').slice(0,420);process.exitCode=1}
finally{await writeFile(path.join(out,'report.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,1));await browser?.close();if(server){server.server.closeAllConnections();await new Promise(r=>server.server.close(r))}}
