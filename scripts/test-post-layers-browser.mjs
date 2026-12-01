// Real-browser check of the third post-processing path of the 2D picture: the layers of the page
// (js/core/post-2d-layers.js). What the canvas holds is not the picture any more on that path, so the
// check is made on screenshots of the page, compared with the canvas path on the same scene.
//   · a game without Sky, Weather nor Volume: nothing is added to the page, even with the path forced;
//   · grade, colour filter, vignette and bloom: same picture as the canvas path, the interface of the
//     game on its own canvas, not graded, and the pointer still reaching the game canvas;
//   · Stop: the layers are put away, the filter removed, the editor shows what it showed before;
//   · film grain: a noise layer that moves; chromatic aberration: this path steps aside;
//   · without a forced path the engine compares the paths on the real pace and settles on one;
//   · an exported 2D game: the layers travel with it and give the picture of the canvas path there too.
// Usage: node scripts/test-post-layers-browser.mjs   (WARLIKE_CHROMIUM=/path/to/chrome ; WARLIKE_SHOTS=/folder).
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,writeFile,stat,mkdtemp,mkdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {chromium} from 'playwright';
const until=async(page,predicate,arg,{timeout=30000}={})=>{const end=Date.now()+timeout;for(;;){if(await page.evaluate(predicate,arg))return;if(Date.now()>end)throw Error('Attente dépassée : '+String(predicate).slice(0,160));await page.waitForTimeout(50)}};
const root=path.resolve(import.meta.dirname,'..');
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.wasm':'application/wasm','.png':'image/png','.svg':'image/svg+xml','.glb':'model/gltf-binary','.jpg':'image/jpeg','.webp':'image/webp'};
const serve=async folder=>{const s=createServer(async(req,res)=>{try{let file=path.resolve(folder,'.'+decodeURIComponent(new URL(req.url,'http://local').pathname));if(!file.startsWith(folder)){res.writeHead(403).end();return}if((await stat(file)).isDirectory())file=path.join(file,'index.html');res.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');res.end(await readFile(file))}catch{res.writeHead(404).end()}});await new Promise(resolve=>s.listen(0,'127.0.0.1',resolve));return s};
const server=createServer(async(req,res)=>{try{let file=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://local').pathname));if(!file.startsWith(root)){res.writeHead(403).end();return}if((await stat(file)).isDirectory())file=path.join(file,'index.html');res.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');res.end(await readFile(file))}catch{res.writeHead(404).end()}});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
// A grey ground and four blocks under an empty background, camera at the origin (the scene of the atmosphere test).
const scene2d=()=>{const r=(id,name,x,y,w,h,color)=>({id,name,type:'object',x,y,w,h,color,visible:true,solid2d:false,collision2d:false,collision3d:false});return [r(1,'Sol',-200,420,3000,600,'#8a8f98'),r(2,'Rouge',120,300,96,96,'#e02020'),r(3,'Vert',300,300,96,96,'#20c040'),r(4,'Bleu',480,300,96,96,'#2040e0'),r(5,'Blanc',660,230,120,160,'#ffffff')]};
let browser;const errors=[],checks=[],report={};
try{
 browser=await chromium.launch({headless:true,...(process.env.WARLIKE_CHROMIUM?{executablePath:process.env.WARLIKE_CHROMIUM}:{}),args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--in-process-gpu']});
 const context=await browser.newContext({viewport:{width:1400,height:900}}),page=await context.newPage(),lab=await context.newPage();
 page.on('pageerror',error=>errors.push(error.message));page.on('console',message=>{const text=message.text();if(message.type()==='error'&&!/404/.test(text))errors.push(text.slice(0,300))});page.on('dialog',dialog=>dialog.accept());page.setDefaultTimeout(60000);
 await page.bringToFront();
 await page.goto('http://127.0.0.1:'+server.address().port+'/',{waitUntil:'load'});await page.locator('#hubOverlay .hub-window[data-simple-hub="true"]').waitFor();
 await page.evaluate(async()=>{(await import('/js/core/project-hub.js')).createProject('Calques 2D','2d')});if(await page.locator('#hubOverlay').isVisible())await page.locator('#hubClose').click();
 await page.evaluate(async entities=>{const {state,notify}=await import('/js/core/state.js'),{replaceEntities}=await import('/js/core/scene-commands.js'),{toolsState}=await import('/js/core/view-options.js'),{setRenderQuality}=await import('/js/core/render-quality.js');
  toolsState.grid=false;setRenderQuality({lighting2d:false});replaceEntities(entities,'test');state.nextId=100;state.selected=[];Object.assign(state.camera,{x:0,y:0,zoom:1});notify()},scene2d());
 await page.waitForTimeout(1000);
 const put=parts=>page.evaluate(async parts=>{
  const {state,notify}=await import('/js/core/state.js'),{defaultVolume}=await import('/js/core/volume.js'),{defaultSky,defaultWeather}=await import('/js/core/atmosphere.js'),defaults={volume:defaultVolume,sky:defaultSky,weather:defaultWeather};
  for(const key of ['volume','sky','weather']){const name='Test '+key;let o=state.entities.find(e=>e.name===name);const values=parts[key];
   if(!values){if(o)state.entities.splice(state.entities.indexOf(o),1);continue}
   if(!o){o={id:state.nextId++,name,type:'object',x:-9000,y:-9000,w:64,h:64,color:'#8195ef',visible:false,solid2d:false,collision2d:false,collision3d:false};state.entities.push(o)}
   o[key]={...defaults[key](),...values}}
  notify()},parts);
 const force=mode=>page.evaluate(async mode=>{const m=await import('/js/core/atmosphere-2d.js');m.resetPost2dTrial();m.usePost2dPath(mode)},mode);
 const playing=on=>until(page,async on=>(await import('/js/core/state.js')).state.playing===on,on);
 const play=async()=>{await page.locator('#play').click();await playing(true);await page.waitForTimeout(900)};
 const stop=async()=>{await page.locator('#play').click();await playing(false);await page.waitForTimeout(700)};
 const shot=async name=>{const png=await page.locator('#viewport').screenshot();if(process.env.WARLIKE_SHOTS)await writeFile(path.join(process.env.WARLIKE_SHOTS,'layers-'+name+'.png'),png);return png.toString('base64')};
 // What the page holds: the layers, their state, and who owns a pixel of the interface.
 const dom=()=>page.evaluate(()=>{
  const canvas=document.getElementById('canvas'),box=e=>{const r=e.getBoundingClientRect();return [r.left,r.top,r.width,r.height].map(Math.round).join(',')};
  const layers=[...document.querySelectorAll('[data-warlike-post-layer]')].map(e=>{const s=getComputedStyle(e);return {role:e.dataset.warlikePostLayer,backdrop:s.backdropFilter||s.webkitBackdropFilter||'',shown:s.display!=='none',box:box(e),blend:s.mixBlendMode,pointer:s.pointerEvents,opacity:s.opacity,size:s.backgroundSize,position:s.backgroundPosition,image:s.backgroundImage.slice(0,30),after:e.previousElementSibling===canvas||e.previousElementSibling?.dataset?.warlikePostLayer!==undefined}});
  const hud=document.querySelector('[data-warlike-post-layer="interface"]'),at=(c,x,y)=>{if(!c||!c.width)return null;const sx=c.width/c.getBoundingClientRect().width;return [...c.getContext('2d').getImageData(Math.round(x*sx),Math.round(y*sx),1,1).data]};
  const r=canvas.getBoundingClientRect(),under=document.elementFromPoint(r.left+r.width/2,r.top+r.height*.35);
  // (24, 24): inside the status box of the interface, away from its text.
  const glow=document.querySelector('[data-warlike-post-layer="glow"]');
  return {filter:canvas.style.filter,canvasBox:box(canvas),canvasSize:[canvas.width,canvas.height],glowSize:glow?glow.width+'x'+glow.height:'',layers,inCanvas:at(canvas,22,22),inHud:hud&&getComputedStyle(hud).display!=='none'?at(hud,22,22):null,under:under?.id||under?.dataset?.warlikePostLayer||under?.tagName};
 });
 // Screenshots are decoded in a second page (a page cannot read its own composited picture).
 await lab.setContent('<canvas id="c"></canvas>');
 const compare=(a,b,points={})=>lab.evaluate(async({a,b,points})=>{
  const load=async data=>{const image=new Image();image.src='data:image/png;base64,'+data;await image.decode();const c=document.createElement('canvas');c.width=image.naturalWidth;c.height=image.naturalHeight;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(image,0,0);return {w:c.width,h:c.height,d:g.getImageData(0,0,c.width,c.height).data}};
  const A=await load(a),B=b?await load(b):A;if(A.w!==B.w||A.h!==B.h)return {same:false,sizes:[A.w,A.h,B.w,B.h]};
  let sum=0,max=0,far=0;const count=A.w*A.h;
  for(let i=0;i<A.d.length;i+=4){const d=Math.max(Math.abs(A.d[i]-B.d[i]),Math.abs(A.d[i+1]-B.d[i+1]),Math.abs(A.d[i+2]-B.d[i+2]));sum+=d;if(d>max)max=d;if(d>10)far++}
  const at=(img,[x,y])=>{const sum=[0,0,0];for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){const i=((y+dy)*img.w+x+dx)*4;sum[0]+=img.d[i];sum[1]+=img.d[i+1];sum[2]+=img.d[i+2]}return sum.map(v=>Math.round(v/25))};
  return {same:true,w:A.w,h:A.h,mean:Math.round(sum/count*100)/100,max,far:Math.round(far/count*10000)/10000,a:Object.fromEntries(Object.entries(points).map(([k,p])=>[k,at(A,p)])),b:Object.fromEntries(Object.entries(points).map(([k,p])=>[k,at(B,p)]))};
 },{a,b,points});
 const points={red:[168,348],white:[720,310],ground:[400,480],sky:[500,120],corner:[14,560],hud:[22,22],beside:[652,310]};
 const light=c=>.299*c[0]+.587*c[1]+.114*c[2];

 // 1. A game that has no atmosphere: nothing is added to the page, even with the path forced.
 await force('layers');await play();let d=await dom();
 assert.deepEqual([d.layers.length,d.filter],[0,''],'no layer and no filter in a game without Sky, Weather nor Volume');await stop();checks.push('a game without atmosphere: nothing added to the page');

 // 2. Grade, colour, vignette and bloom under a Sky: same picture as the canvas path.
 const look={sky:{hour:12,cycle:false},volume:{colorAdjustments:true,saturation:-40,contrast:20,postExposure:.3,colorFilter:'#ffd9b0',vignette:true,vignetteIntensity:.6,bloom:true,bloomThreshold:.6,bloomIntensity:1}};
 await put(look);await page.waitForTimeout(600);const editorBefore=await shot('0-editor');
 await force('canvas');await play();d=await dom();assert.equal(d.layers.filter(l=>l.shown).length,0,'the canvas path shows no layer');
 const onCanvas=await shot('1-game-canvas'),hudOnCanvas=d.inCanvas;await stop();
 await force('layers');await play();d=await dom();const onLayers=await shot('2-game-layers');
 const shown=d.layers.filter(l=>l.shown).map(l=>l.role);
 assert.deepEqual(d.layers.map(l=>l.role),['grade','colour','vignette','grain','interface'],'five layers, in this order, right after the game canvas');assert.ok(d.layers.every(l=>l.after),'siblings following the canvas');
 assert.deepEqual(shown,['colour','vignette','interface'],'what this picture asks for, and nothing else (no grain; the grade is a filter on the canvas, the glow is added to the canvas)');
 assert.equal(d.filter,'brightness(1.231) contrast(1.2) saturate(0.6)','the grade is a CSS filter on the game canvas');
 for(const l of d.layers.filter(l=>l.shown)){assert.equal(l.box,d.canvasBox,'layer « '+l.role+' » over the box of the canvas');assert.equal(l.pointer,'none','layer « '+l.role+' » takes no pointer event')}
 assert.deepEqual(d.layers.filter(l=>l.shown).map(l=>l.blend),['multiply','multiply','normal']);assert.equal(d.under,'canvas','the pointer still reaches the game canvas');
 // The interface: on its own canvas, no longer in the game canvas.
 assert.ok(d.inHud&&d.inHud[3]>200,'the status box of the game is drawn on the canvas of the interface: '+JSON.stringify(d.inHud));
 assert.ok(hudOnCanvas&&Math.abs(hudOnCanvas[0]-d.inHud[0])<=3&&Math.abs(hudOnCanvas[2]-d.inHud[2])<=3,'the same box as on the canvas path: '+JSON.stringify([hudOnCanvas,d.inHud]));
 assert.ok(Math.abs(d.inCanvas[0]-d.inHud[0])+Math.abs(d.inCanvas[1]-d.inHud[1])+Math.abs(d.inCanvas[2]-d.inHud[2])>30,'and not in the game canvas, which holds the sky there: '+JSON.stringify(d.inCanvas));
 let c=await compare(onCanvas,onLayers,points);report.sameAsCanvas={mean:c.mean,max:c.max,far:c.far,canvas:c.a,layers:c.b};
 assert.ok(c.same,'same size');assert.ok(c.mean<1.5&&c.far<.01,'the layers give the picture of the canvas path: '+JSON.stringify(report.sameAsCanvas));
 for(const key of ['red','white','ground','sky','corner','beside'])assert.ok(c.a[key].every((v,i)=>Math.abs(v-c.b[key][i])<=6),'« '+key+' » : canvas '+c.a[key]+' · calques '+c.b[key]);
 assert.ok(c.a.hud.every((v,i)=>Math.abs(v-c.b.hud[i])<=3),'the interface is not graded: '+c.a.hud+' / '+c.b.hud);
 // The picture is really processed: white takes the colour of the filter, the corner is darkened, the white block glows on the sky beside it.
 assert.ok(c.b.white.every((v,i)=>Math.abs(v-[255,217,176][i])<=4),'the colour filter multiplies white: '+c.b.white);assert.ok(light(c.b.corner)<light(c.b.ground)*.6,'the corner is darkened: '+c.b.corner+' / '+c.b.ground);assert.ok(light(c.b.beside)>light(c.b.sky)+40,'bloom beside the white block: '+c.b.beside+' / '+c.b.sky);
 checks.push('grade, colour filter, vignette, bloom: same picture as the canvas path (mean gap '+c.mean+', largest '+c.max+', '+(c.far*100).toFixed(2)+' % of the pixels further than 10)');
 await stop();d=await dom();
 assert.deepEqual([d.filter,d.layers.filter(l=>l.shown).length],['',0],'Stop: filter removed, layers put away');
 c=await compare(editorBefore,await shot('3-editor-after'));assert.ok(c.same&&c.mean<.2&&c.far<.001,'the editor shows what it showed before the game: '+JSON.stringify({mean:c.mean,max:c.max,far:c.far}));
 checks.push('Stop puts everything away: the editor is as before');

 // 2 bis. The glow of Bloom as a layer of the page, the grade as a layer over both: the same picture again.
 await page.evaluate(async()=>{(await import('/js/core/atmosphere-2d.js')).usePost2dGlow('layer')});await force('layers');await play();d=await dom();const glowLaid=await shot('2b-game-glow-layer');
 assert.deepEqual(d.layers.filter(l=>l.shown).map(l=>l.role),['glow','grade','colour','vignette','interface'],'the glow and the grade are layers now');assert.equal(d.filter,'','and the canvas carries no filter');
 assert.deepEqual(d.layers.filter(l=>l.shown).map(l=>l.blend),['plus-lighter','normal','multiply','multiply','normal']);assert.equal(d.layers.find(l=>l.role==='grade').backdrop,'brightness(1.231) contrast(1.2) saturate(0.6)','the grade filters what is under it');
 assert.equal(Number(d.layers.find(l=>l.role==='glow').opacity),.5,'the glow at the strength of the Bloom (intensity 1)');{const [gw,gh]=d.glowSize.split('x').map(Number),[cw,ch]=d.canvasSize;assert.deepEqual([gw,gh],[Math.max(8,Math.ceil(cw/4)),Math.max(8,Math.ceil(ch/4))],'a quarter of the canvas, stretched by the page')}
 for(const l of d.layers.filter(l=>l.shown)){assert.equal(l.box,d.canvasBox,'layer « '+l.role+' » over the box of the canvas');assert.equal(l.pointer,'none')}assert.equal(d.under,'canvas','the pointer still reaches the game canvas');
 c=await compare(onCanvas,glowLaid,points);report.glowLayer={mean:c.mean,max:c.max,far:c.far,canvas:c.a,layers:c.b};
 assert.ok(c.same&&c.mean<2&&c.far<.02,'with the glow as a layer the picture is still the one of the canvas path: '+JSON.stringify(report.glowLayer));
 for(const key of ['red','white','ground','sky','corner','beside'])assert.ok(c.a[key].every((v,i)=>Math.abs(v-c.b[key][i])<=8),'« '+key+' » : canvas '+c.a[key]+' · calques '+c.b[key]);
 assert.ok(c.a.hud.every((v,i)=>Math.abs(v-c.b.hud[i])<=3),'the interface is not graded: '+c.a.hud+' / '+c.b.hud);
 await stop();d=await dom();assert.deepEqual([d.filter,d.layers.filter(l=>l.shown).length],['',0],'Stop: everything put away, the glow too');
 await page.evaluate(async()=>{(await import('/js/core/atmosphere-2d.js')).usePost2dGlow('canvas')});
 checks.push('the glow as a layer, the grade as a layer over both: same picture as the canvas path (mean gap '+c.mean+', largest '+c.max+', '+(c.far*100).toFixed(2)+' % of the pixels further than 10)');

 // 3. Without bloom the picture is the same too (the glow is the only part that goes through WebGL).
 await put({sky:{hour:12,cycle:false},volume:{colorAdjustments:true,saturation:-40,contrast:20,postExposure:-.4,hueShift:25,colorFilter:'#c0e0ff',vignette:true,vignetteIntensity:.5,vignetteColor:'#200030',vignetteSmoothness:.3}});
 await force('canvas');await play();const plainCanvas=await shot('4-nobloom-canvas');await stop();await force('layers');await play();c=await compare(plainCanvas,await shot('5-nobloom-layers'),points);await stop();
 report.withoutBloom={mean:c.mean,max:c.max,far:c.far};// A level of difference on average: the page rounds once, the canvas filter after each of its steps.
 assert.ok(c.mean<1.5&&c.max<=6,'without bloom: '+JSON.stringify(report.withoutBloom));
 for(const key of ['red','white','ground','sky','corner'])assert.ok(c.a[key].every((v,i)=>Math.abs(v-c.b[key][i])<=4),'« '+key+' » : canvas '+c.a[key]+' · calques '+c.b[key]);
 checks.push('exposure, contrast, saturation, hue, coloured vignette without bloom: same picture (mean gap '+c.mean+', largest '+c.max+')');

 // 4. No Sky: the empty background is part of the graded picture on this path too.
 await put({volume:{colorAdjustments:true,saturation:-100,vignette:true,vignetteIntensity:.4}});
 await force('canvas');await play();const greyCanvas=await shot('6-grey-canvas');await stop();await force('layers');await play();c=await compare(greyCanvas,await shot('7-grey-layers'),points);await stop();
 report.withoutSky={mean:c.mean,max:c.max,far:c.far};assert.ok(c.mean<1.5&&c.max<=6,'without a Sky: '+JSON.stringify(report.withoutSky));assert.ok(Math.max(...c.b.red)-Math.min(...c.b.red)<=3&&Math.max(...c.b.sky)-Math.min(...c.b.sky)<=3,'everything is grey, the background too: '+c.b.red+' / '+c.b.sky);
 checks.push('no Sky: the background of the page is graded with the picture');

 // 5. Film grain: a layer of noise, blended in overlay, that moves at every image.
 await put({volume:{filmGrain:true,grainIntensity:.5}});await force('layers');await play();d=await dom();const grain=d.layers.find(l=>l.role==='grain');
 assert.ok(grain.shown&&grain.blend==='overlay'&&Number(grain.opacity)===.2&&grain.size==='128px 128px'&&grain.image.startsWith('url("data:image/png'),'the grain layer: '+JSON.stringify(grain));
 const positions=new Set([grain.position]);for(let i=0;i<4;i++){await page.waitForTimeout(120);positions.add((await dom()).layers.find(l=>l.role==='grain').position)}assert.ok(positions.size>=3,'the grain moves: '+[...positions].join(' | '));
 const grainy=await shot('8-grain');await stop();await put({});await page.waitForTimeout(500);c=await compare(grainy,grainy,points);assert.ok(c.same);checks.push('film grain: a moving noise layer');

 // 6. Chromatic aberration has no equivalent on the page: this path steps aside, the picture is still processed.
 await put({volume:{chromaticAberration:true,chromaticIntensity:1,vignette:true,vignetteIntensity:.5}});await force('layers');await play();d=await dom();
 assert.deepEqual([d.filter,d.layers.filter(l=>l.shown).length],['',0],'no layer with chromatic aberration');assert.ok(d.inCanvas[3]>200,'the interface is back in the game canvas');await stop();checks.push('chromatic aberration: the layers step aside');

 // 7. No forced path: the engine compares on the real pace and settles; whatever it keeps, the picture is the same.
 await put(look);await force('auto');await page.locator('#play').click();await playing(true);
 await until(page,async()=>(await import('/js/core/atmosphere-2d.js')).post2dPath()!=='',null,{timeout:60000});
 const chosen=await page.evaluate(async()=>(await import('/js/core/atmosphere-2d.js')).post2dPath());assert.ok(['canvas','layers'].includes(chosen),'a path is kept: '+chosen);await page.waitForTimeout(600);
 c=await compare(onCanvas,await shot('9-game-auto'),points);report.auto={chosen,mean:c.mean,max:c.max,far:c.far};assert.ok(c.mean<1.5&&c.far<.01,'the kept path shows the same picture: '+JSON.stringify(report.auto));await stop();
 d=await dom();assert.deepEqual([d.filter,d.layers.filter(l=>l.shown).length],['',0]);checks.push('left to itself the engine keeps « '+chosen+' » on this machine, same picture');

 // 8. An exported 2D game: the module travels with the game, and the page of the player gives the same picture.
 {
  const parked=(id,name,extra)=>({id,name,type:'object',x:-9000,y:-9000,w:64,h:64,visible:false,solid2d:false,collision2d:false,collision3d:false,solid3d:false,...extra});
  const {defaultVolume}=await import(root+'/js/core/volume.js'),{defaultSky}=await import(root+'/js/core/atmosphere.js'),{exportGamePackage}=await import(root+'/js/core/game-build.js'),{freshGameProject}=await import(root+'/js/core/game-project.js');
  const extra=[parked(90,'Ciel',{sky:{...defaultSky(),...look.sky}}),parked(92,'Volume',{volume:{...defaultVolume(),...look.volume}})];
  const fetcher=async url=>{try{const data=await readFile(decodeURIComponent(url.pathname));return {ok:true,json:async()=>JSON.parse(data),text:async()=>data.toString(),arrayBuffer:async()=>data.buffer.slice(data.byteOffset,data.byteOffset+data.length)}}catch{return {ok:false}}};
  const built=await exportGamePackage({entities:[...scene2d(),...extra],camera:{x:0,y:0,zoom:1},mode:'2d',project:{...freshGameProject(),id:'calques-2d',title:'Calques 2D'}},{fetcher});
  const output=await mkdtemp(path.join(tmpdir(),'layers-export-')),zip=await built.blob.arrayBuffer(),view=new DataView(zip),names=[];let offset=0;
  while(view.getUint32(offset,true)===0x04034b50){const size=view.getUint32(offset+18,true),length=view.getUint16(offset+26,true),more=view.getUint16(offset+28,true),name=new TextDecoder().decode(new Uint8Array(zip,offset+30,length)),start=offset+30+length+more;names.push(name);const file=path.join(output,name);await mkdir(path.dirname(file),{recursive:true});await writeFile(file,new Uint8Array(zip,start,size));offset=start+size}
  for(const needed of ['js/core/atmosphere-2d.js','js/core/post-2d-layers.js','js/core/post-2d-gl.js'])assert.ok(names.includes(needed),'in the ZIP: '+needed);
  const gameServer=await serve(output),origin='http://127.0.0.1:'+gameServer.address().port,game=await context.newPage(),external=[];
  game.on('pageerror',error=>errors.push(error.message));game.on('dialog',dialog=>dialog.accept());game.setDefaultTimeout(60000);
  await game.route('**/*',route=>{const url=new URL(route.request().url());if(url.origin===origin||['blob:','data:'].includes(url.protocol))return route.continue();external.push(url.href);return route.abort()});
  await game.bringToFront();await game.goto(origin,{waitUntil:'domcontentloaded'});await game.getByRole('button',{name:'Jouer',exact:true}).click();
  const gamePath=mode=>game.evaluate(async mode=>{const m=await import('/js/core/atmosphere-2d.js');m.resetPost2dTrial();m.usePost2dPath(mode)},mode);
  const gameShot=async name=>{const png=await game.locator('#viewport').screenshot();if(process.env.WARLIKE_SHOTS)await writeFile(path.join(process.env.WARLIKE_SHOTS,'layers-export-'+name+'.png'),png);return png.toString('base64')};
  const gameDom=()=>game.evaluate(()=>({filter:document.getElementById('canvas').style.filter,shown:[...document.querySelectorAll('[data-warlike-post-layer]')].filter(e=>getComputedStyle(e).display!=='none').map(e=>e.dataset.warlikePostLayer)}));
  await gamePath('canvas');await game.waitForTimeout(1500);const exportedCanvas=await gameShot('canvas');assert.deepEqual((await gameDom()).shown,[]);
  await gamePath('layers');await game.waitForTimeout(900);const exportedDom=await gameDom(),exportedLayers=await gameShot('layers');
  assert.deepEqual(exportedDom,{filter:'brightness(1.231) contrast(1.2) saturate(0.6)',shown:['colour','vignette','interface']},'the exported game uses the layers of its page');
  c=await compare(exportedCanvas,exportedLayers);report.exported={mean:c.mean,max:c.max,far:c.far,files:names.length};assert.ok(c.same&&c.mean<1.5&&c.far<.01,'same picture in the exported game: '+JSON.stringify(report.exported));
  await gamePath('canvas');await game.waitForTimeout(500);assert.deepEqual(await gameDom(),{filter:'',shown:[]},'back on the canvas path: everything put away');assert.deepEqual(external,[],'the exported game asks nothing outside');
  checks.push('exported 2D game ('+names.length+' files): the layers travel with the game, same picture (mean gap '+c.mean+', largest '+c.max+')');await game.close();gameServer.close();
 }

 assert.deepEqual(errors,[]);
 console.log(JSON.stringify({result:'PASS',checks,report},null,1));
}catch(error){console.error(JSON.stringify({result:'FAIL',error:String(error?.stack||error).slice(0,1800),errors,checks,report}));process.exitCode=1}
finally{await browser?.close();server.close()}
