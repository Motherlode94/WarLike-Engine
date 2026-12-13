// TMP.03 — real Chromium: Text Pro rendered by the engine in Play (2D scene, 3D viewport), face / outline / underlay / glow
// colours on screen, accents and right-to-left text, rebuild only when something changes, memory of the atlas and caches.
//   node scripts/test-tmp03-render-browser.mjs [2d|3d]
import {waitForBrowserCondition} from './browser-condition.mjs';
import {createServer} from 'node:http';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {launch} from './ws-export-browser.mjs';
const MODE=process.argv[2]==='3d'?'3d':'2d';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),out=path.join(root,'.validation-tools/tmp03');await mkdir(out,{recursive:true});
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.wasm':'application/wasm','.svg':'image/svg+xml','.glb':'model/gltf-binary','.webp':'image/webp'};
const server=createServer(async(req,res)=>{const p=decodeURIComponent(new URL(req.url,'http://l').pathname),f=path.resolve(root,'.'+p);try{const t=path.extname(f)?f:path.join(f,'index.html');const b=await readFile(t);res.writeHead(200,{'Content-Type':mime[path.extname(t)]||'application/octet-stream'});res.end(b)}catch{res.writeHead(404);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await launch(),page=await (await browser.newContext({viewport:{width:1400,height:900}})).newPage();const errors=[];
page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error'&&!/404|Failed to load resource/.test(m.text()))errors.push(m.text().slice(0,200))});
await page.goto('http://127.0.0.1:'+server.address().port,{waitUntil:'load'});await page.locator('body.reference-engine').waitFor();
if(await page.locator('#hubOverlay').isVisible())await page.locator('#hubClose').click().catch(()=>{});
const checks=[],notes=[];const ok=(c,m)=>{checks.push((c?'OK   ':'FAIL ')+m);if(!c)process.exitCode=1};
await page.evaluate(async mode=>{const imp=p=>import(p);const [{createProject},{state,notify},{gameProject,captureGameScene},{replaceEntities},{defaultTextMeshPro}]=await Promise.all([imp('/js/core/project-hub.js'),imp('/js/core/state.js'),imp('/js/core/game-project.js'),imp('/js/core/scene-commands.js'),imp('/js/core/text-pro-component.js')]);
 createProject('TMP03',mode);replaceEntities([],'test');state.nextId=1;state.selected=[];
 const text=(id,name,x,y,extra)=>mode==='3d'?{id,name,type:'object',x:60,y:100,w:8,h:8,depth3d:8,color:'#101820',elevation3d:(5-id)*1.1,textMeshPro:{...defaultTextMeshPro(),fontSize:56,...extra}}:({id,name,type:'object',x,y,w:320,h:80,color:'#101820',textMeshPro:{...defaultTextMeshPro(),fontSize:56,...extra}});
 const list=[
  text(1,'Face',60,10,{text:'Salut éàüç',color:'#00ff00',material:{face:{color:'#ffffff'}}}),
  text(2,'Contour',60,100,{text:'Contour',material:{face:{color:'#ffffff'},outline:{enabled:true,color:'#ff0000',width:.35}}}),
  text(3,'Riche',60,190,{text:'Riche <b>gras</b> <i>italique</i> <color=#ffff00>jaune</color>'}),
  text(4,'Arabe',60,280,{text:'مرحبا بالعالم שלום',direction:'auto'}),
  text(5,'Lueur',60,370,{text:'Lueur',material:{face:{color:'#ffffff'},glow:{enabled:true,color:'#00aaff',alpha:1,outer:.9,inner:.1},underlay:{enabled:true,color:'#ff00ff',alpha:1,offsetX:.05,offsetY:-.05,softness:.05}}})
 ];
 state.entities.splice(0,state.entities.length,...list);state.nextId=6;captureGameScene(list,state.camera,{id:'main',name:'Main'});gameProject.activeSceneId='main';gameProject.startupSceneId='main';notify()},MODE);
if(MODE==='3d')await page.evaluate(async()=>{const {view3d}=await import('/js/core/viewport-3d-shared.js');Object.assign(view3d,{yaw:Number(globalThis.__TMP_YAW??0),pitch:.02,radius:8,target:[3.4,2.8,1.56],followPlayer:false})});
if(await page.locator('#hubOverlay').isVisible())await page.locator('#hubClose').click().catch(()=>{});
await page.locator('#play').click();const allow=page.locator('#scriptTrustAllow');if(await allow.isVisible({timeout:1500}).catch(()=>false))await allow.click();
await waitForBrowserCondition(page,async()=>(await import('/js/core/state.js')).state.playing===true,null,{timeout:120000});
// This scene has no game camera (FIX.CAMERA.01: the Game view would be black): the text is read in the Scene view of the running game.
await page.evaluate(async()=>{(await import('/js/core/play-view.js')).setPlayView('scene')});await page.waitForTimeout(3000);
// ---- What reaches the screen: counts of marker colours in a screenshot of the game canvas.
const colours=async()=>{const shot=await page.screenshot();return page.evaluate(async b64=>{const bytes=Uint8Array.from(atob(b64),c=>c.charCodeAt(0)),bmp=await createImageBitmap(new Blob([bytes],{type:'image/png'})),c=document.createElement('canvas');c.width=bmp.width;c.height=bmp.height;const x=c.getContext('2d');x.drawImage(bmp,0,0);const d=x.getImageData(0,0,c.width,c.height).data;
 const n={red:0,green:0,yellow:0,blue:0,magenta:0,white:0};for(let i=0;i<d.length;i+=4){const r=d[i],g=d[i+1],b=d[i+2];if(r>150&&g<90&&b<90)n.red++;else if(g>150&&r<80&&b<80)n.green++;else if(r>150&&g>150&&b<80)n.yellow++;else if(b>200&&r<60&&g>110&&g<230)n.blue++;else if(r>150&&b>150&&g<80)n.magenta++;else if(r>190&&g>190&&b>190)n.white++}return n},shot.toString('base64'))};
const withText=await colours();await writeFile(path.join(out,'tmp03-'+MODE+'.png'),await page.screenshot());
const info=()=>page.evaluate(async()=>{const {textProRenderer}=await import('/js/core/text-pro-render.js');const r=textProRenderer(),st=r.stats();return {entries:st.entries,builds:st.builds,atlas:st.atlas}});
const i1=await info();
notes.push('colour pixels on screen ('+MODE+'): '+JSON.stringify(withText));notes.push('renderer: '+JSON.stringify(i1));
ok(i1.entries>=5&&i1.builds>=5,'five texts shaded by the renderer ('+i1.entries+' looks, '+i1.builds+' builds)');
ok(withText.red>150,'outline colour reaches the screen (red pixels: '+withText.red+')');
ok(withText.green>150||MODE==='3d'&&withText.green>0,'vertex colour of the face reaches the screen (green pixels: '+withText.green+')');
ok(withText.yellow>80,'rich text colour tag reaches the screen (yellow pixels: '+withText.yellow+')');
ok(withText.magenta>40,'underlay reaches the screen (magenta pixels: '+withText.magenta+')');
ok(withText.white>300,'white faces reach the screen (white pixels: '+withText.white+')');
// ---- Nothing is rebuilt while nothing changes.
await page.waitForTimeout(1500);const i2=await info();ok(i2.builds===i1.builds,'no rebuild while the scene is idle ('+i1.builds+' -> '+i2.builds+')');
// ---- The component can be changed from a script or the Inspector: one rebuild, new pixels.
await page.evaluate(async()=>{const {state}=await import('/js/core/state.js');const o=state.entities.find(e=>e.name==='Face');o.textMeshPro={...o.textMeshPro,text:'Autre texte'}});
await page.waitForTimeout(1200);const i3=await info();ok(i3.builds===i2.builds+1,'changing the text rebuilds that text only ('+i2.builds+' -> '+i3.builds+')');
// ---- Typewriter: maxVisibleCharacters shows a prefix and never grows the atlas by itself.
const atlasBefore=i3.atlas;
await page.evaluate(async()=>{const {state}=await import('/js/core/state.js');const o=state.entities.find(e=>e.name==='Face');for(let n=0;n<=11;n++){o.textMeshPro={...o.textMeshPro,maxVisibleCharacters:n};await new Promise(r=>setTimeout(r,60))}});
await page.waitForTimeout(500);const i4=await info();
ok(i4.atlas.pages===atlasBefore.pages,'progressive display reuses the atlas ('+atlasBefore.pages+' page(s) before and after)');
ok(i4.entries<=96,'look cache stays under its limit ('+i4.entries+')');
// ---- Layout numbers a script can read.
const layout=await page.evaluate(async()=>{const {textProRenderer}=await import('/js/core/text-pro-render.js'),{state}=await import('/js/core/state.js');const l=textProRenderer().layout(state.entities.find(e=>e.name==='Arabe'));return {rtl:l.info.rightToLeft,chars:l.info.characterCount,lines:l.lines.length}});
ok(layout.rtl===true&&layout.chars>=3,'right-to-left text is laid out ('+JSON.stringify(layout)+')');
// ---- Memory: a thousand label changes do not grow the caches.
const mem=await page.evaluate(async()=>{const {textProRenderer}=await import('/js/core/text-pro-render.js'),{state}=await import('/js/core/state.js');const r=textProRenderer(),o=state.entities.find(e=>e.name==='Contour');const before=r.stats();
 for(let i=0;i<300;i++){o.textMeshPro={...o.textMeshPro,text:'Score '+i};r.render(o,2);r.beginFrame()}const after=r.stats();return {before,after}});
ok(mem.after.entries<=96&&mem.after.atlas.pages<=8,'300 changing labels: '+mem.after.entries+' looks cached, '+mem.after.atlas.pages+' atlas page(s)');
notes.push('last build '+mem.after.lastBuildMs.toFixed(1)+' ms; atlas '+JSON.stringify(mem.after.atlas));
ok(errors.length===0,'no page error'+(errors.length?': '+errors.join(' | '):''));
console.log(checks.join('\n'));console.log('NOTES\n - '+notes.join('\n - '));await browser.close();server.close();
