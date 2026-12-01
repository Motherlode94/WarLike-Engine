// Real-browser check of the scene's look — Volume, fog, sky, weather: what the 3D view
// actually draws, measured on screenshots. Run on both kinds of graphics level: « classic » (no post-processing
// of its own; the one a software renderer gets) and « high ».
//   · no volume, or a volume with nothing ticked: the image does not change;
//   · each effect changes the image the way it should (grey image, red filter, dark
//     corners, coloured fog, glow, colour fringes, moving grain, turned hues, warm white);
//   · Local volume: nothing outside, full effect inside, in between while approaching;
//   · Inspector checkbox, Play, Blueprint fade of the weight, Stop restoring the scene;
//   · fog: Unity's three modes, height falloff, the sky taking the fog colour;
//   · Sky: gradient, sun disc, stars at night; Weather: clouds, fog, rain, snow, lightning,
//     a Blueprint changing it;
//   · 2D: the same components on the 2D canvas, pixel values against the formulas, and a scene
//     without them drawn with the very same pixels (also against an older checkout);
//   · exported games (2D and 3D): the hour of the Sky, the weather and the fog travel with the game.
// Usage: node scripts/test-volume-browser.mjs [legacy] [high] [sky] [2d] [export]   (all five parts without argument ;
//        WARLIKE_CHROMIUM=/path/to/chrome ;
//        WARLIKE_SHOTS=/folder keeps the screenshots ; WARLIKE_OLD_ROOT=/older/checkout
//        also compares the same scene, without volume, with that older version).
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,writeFile,stat,mkdtemp,mkdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {chromium} from 'playwright';
import {shippedInZip} from './export-zip-contents.mjs';
// Waits for a condition read inside the page. page.waitForFunction does not await an async
// predicate (a pending promise counts as true at once): poll with evaluate instead.
const until=async(page,predicate,arg,{timeout=30000}={})=>{const end=Date.now()+timeout;for(;;){if(await page.evaluate(predicate,arg))return;if(Date.now()>end)throw Error('Attente dépassée : '+String(predicate).slice(0,160));await page.waitForTimeout(50)}};
const root=path.resolve(import.meta.dirname,'..');
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.wasm':'application/wasm','.png':'image/png','.svg':'image/svg+xml','.glb':'model/gltf-binary','.jpg':'image/jpeg','.webp':'image/webp'};
const serve=async folder=>{const server=createServer(async(req,res)=>{try{let file=path.resolve(folder,'.'+decodeURIComponent(new URL(req.url,'http://local').pathname));if(!file.startsWith(folder)){res.writeHead(403).end();return}if((await stat(file)).isDirectory())file=path.join(file,'index.html');res.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');res.end(await readFile(file))}catch{res.writeHead(404).end()}});await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));return server};
// A fixed scene: grey ground, red, green, blue and white blocks, seen from a fixed point.
const scene=()=>{
 const block=(id,name,x,y,color,extra={})=>({id,name,type:'mesh3d',assetId:'primitive-cube',meshShape:'cube',x,y,w:96,h:96,depth3d:96,elevation3d:0,color,rotation:0,animationAuto:false,animationPreview:false,collision3d:true,solid3d:true,...extra});
 return [block(1,'Sol',-1600,-1600,'#8a8f98',{assetId:'primitive-platform',meshShape:'slab',w:3200,h:16,depth3d:3200,elevation3d:-.25}),block(2,'Rouge',-240,-48,'#e02020'),block(3,'Vert',-48,-48,'#20c040'),block(4,'Bleu',144,-48,'#2040e0'),block(5,'Blanc',-48,-420,'#ffffff',{w:160,h:200,depth3d:160}),block(6,'Loin',-48,-1300,'#e0e0e0',{w:400,h:300,depth3d:120})];
};
const view={target:[0,.6,0],yaw:0,pitch:.42,radius:9};
// The 2D scene: a grey ground and four blocks under an empty background, camera at the origin.
const scene2d=()=>{const r=(id,name,x,y,w,h,color)=>({id,name,type:'object',x,y,w,h,color,visible:true,solid2d:false,collision2d:false,collision3d:false});return [r(1,'Sol',-200,420,3000,600,'#8a8f98'),r(2,'Rouge',120,300,96,96,'#e02020'),r(3,'Vert',300,300,96,96,'#20c040'),r(4,'Bleu',480,300,96,96,'#2040e0'),r(5,'Blanc',660,230,120,160,'#ffffff')]};

async function open(browser,folder,level,errors){
 const server=await serve(folder),context=await browser.newContext({viewport:{width:1400,height:900}}),page=await context.newPage();
 page.on('pageerror',error=>errors.push(error.message));page.on('console',message=>{const text=message.text();if(message.type()==='error'&&!/404/.test(text)||/Post-processing 3D/.test(text))errors.push(text.slice(0,300))});page.on('dialog',dialog=>dialog.accept());page.setDefaultTimeout(60000);
 await page.goto('http://127.0.0.1:'+server.address().port+'/',{waitUntil:'load'});await page.locator('#hubOverlay .hub-window[data-simple-hub="true"]').waitFor();
 await page.evaluate(async()=>{(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/project-hub.js'):import('/js/core/project-hub.js'))).createProject('Volume','3d')});
 if(await page.locator('#hubOverlay').isVisible())await page.locator('#hubClose').click();
 await page.evaluate(async({entities,view,level})=>{
  const {state,notify}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js')),{replaceEntities}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/scene-commands.js'):import('/js/core/scene-commands.js')),{view3d}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/viewport-3d-shared.js'):import('/js/core/viewport-3d-shared.js')),{setRenderQuality}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/render-quality.js'):import('/js/core/render-quality.js'));
  // The graphics level is a display preference of this browser: set for the test, not saved.
  // Shadows are off: the software renderer of the test machine speckles them, which would hide small differences.
  setRenderQuality({graphics3d:level,fog3d:.01,exposure3d:1.15,shadows3d:false});
  replaceEntities(entities,'test');state.nextId=100;state.selected=[];Object.assign(view3d,view);notify();
 },{entities:scene(),view,level});
 await page.waitForTimeout(1500);
 return {page,context,server};
}
// Measures on a screenshot of the 3D view, and differences between two of them.
async function shoot(page,name=''){
 await page.waitForTimeout(350);
 const box=await page.locator('#canvas3d').boundingBox(),clip={x:Math.round(box.x)+8,y:Math.round(box.y)+8,width:Math.round(box.width)-16,height:Math.round(box.height)-16};
 const png=await page.screenshot({clip});if(name&&process.env.WARLIKE_SHOTS)await writeFile(path.join(process.env.WARLIKE_SHOTS,'volume-'+name+'.png'),png);
 return png.toString('base64');
}
const measure=(page,a,b=null,at=null)=>page.evaluate(async({a,b,at})=>{
 const load=async data=>{const image=new Image();image.src='data:image/png;base64,'+data;await image.decode();const canvas=document.createElement('canvas');canvas.width=image.width;canvas.height=image.height;const ctx=canvas.getContext('2d');ctx.drawImage(image,0,0);return ctx.getImageData(0,0,canvas.width,canvas.height)};
 const A=await load(a),d=A.data,w=A.width,h=A.height,count=w*h;let r=0,g=0,bl=0,spread=0,redish=0,greenish=0,bright=0,corner=0,cornerN=0,centre=0,centreN=0,fringe=0,top=[0,0,0,0],low=[0,0,0,0],skyBright=0;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(y*w+x)*4,R=d[i],G=d[i+1],B=d[i+2],lum=.299*R+.587*G+.114*B;r+=R;g+=G;bl+=B;spread+=Math.max(R,G,B)-Math.min(R,G,B);if(R>G+50&&R>B+50)redish++;if(G>R+40&&G>B+40)greenish++;if(lum>235)bright++;fringe+=Math.abs(R-B);
  const u=x/w,v=y/h;if(u>.05&&u<.4){if(v<.05){top[0]+=R;top[1]+=G;top[2]+=B;top[3]++}else if(v>.3&&v<.37){low[0]+=R;low[1]+=G;low[2]+=B;low[3]++}if(v<.3&&lum>150)skyBright++}
  if((u<.08||u>.92)&&(v<.1||v>.9)){corner+=lum;cornerN++}else if(u>.4&&u<.6&&v>.4&&v<.6){centre+=lum;centreN++}}
 const out={top:top.slice(0,3).map(v=>v/top[3]),low:low.slice(0,3).map(v=>v/low[3]),skyBright,r:r/count,g:g/count,b:bl/count,spread:spread/count,redish,greenish,bright,corner:corner/cornerN,centre:centre/centreN,fringe:fringe/count,pixels:count};
 if(at){const lumAt=(x,y)=>{const i=(Math.max(0,Math.min(h-1,Math.round(y)))*w+Math.max(0,Math.min(w-1,Math.round(x))))*4;return .299*d[i]+.587*d[i+1]+.114*d[i+2]};let spot=0,ring=0;for(let k=0;k<9;k++)spot+=lumAt(at.x+(k%3-1)*2,at.y+(Math.floor(k/3)-1)*2);for(let k=0;k<12;k++)ring+=lumAt(at.x+Math.cos(k*.5236)*34,at.y+Math.sin(k*.5236)*34);out.spot=spot/9;out.around=ring/12}
 if(b){const B=await load(b),e=B.data;let changed=0,far=0,inner=0;for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(y*w+x)*4,delta=Math.abs(d[i]-e[i])+Math.abs(d[i+1]-e[i+1])+Math.abs(d[i+2]-e[i+2]);if(delta>9){changed++;const u=x/w-.5,v=y/h-.5;if(Math.hypot(u,v)>.3)far++;else if(Math.hypot(u,v)<.1)inner++}}out.changed=changed;out.changedFar=far;out.changedCentre=inner}
 return out;
},{a,b,at});
// Volume of the scene: created once, then its fields replaced for each case.
const setVolume=(page,values)=>page.evaluate(async values=>{
 const {state,notify}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js')),{defaultVolume}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/volume.js'):import('/js/core/volume.js'));
 let o=state.entities.find(e=>e.name==='Volume du test');
 if(values===null){if(o)state.entities.splice(state.entities.indexOf(o),1);notify();return}
 // Behind the camera by default: the editor draws a ghost box for objects that are not rendered.
 if(!o){o={id:state.nextId++,name:'Volume du test',type:'object',visible:false,collision3d:false,solid3d:false};state.entities.push(o)}
 const {box,component,...fields}=values;Object.assign(o,{x:0,y:6400,w:64,h:64,depth3d:64,elevation3d:0},box||{});
 if(component===false)delete o.volume;else o.volume={...defaultVolume(),...fields};notify();
},values);

const report={levels:{}};let browser;const errors=[],only=process.argv.slice(2),part=name=>!only.length||only.includes(name);
try{
 browser=await chromium.launch({headless:true,...(process.env.WARLIKE_CHROMIUM?{executablePath:process.env.WARLIKE_CHROMIUM}:{}),args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--in-process-gpu']});
 for(const level of ['legacy','high'].filter(part)){
  const {page,context,server}=await open(browser,root,level,errors),checks=[],tag=name=>level+'-'+name;
  const plain=await shoot(page,tag('0-plain')),again=await shoot(page),noise=(await measure(page,plain,again)).changed,base=await measure(page,plain);
  assert.ok(noise<=base.pixels*.0005,level+': two captures of the same view are the same image ('+noise+' pixels differ)');
  assert.ok(base.spread>12&&base.redish>500,level+': the test scene has colours: '+JSON.stringify(base));
  const same=async(what,image)=>{const m=await measure(page,plain,image);assert.ok(m.changed<=noise+base.pixels*.0005,level+' · '+what+' : image inchangée attendue, '+m.changed+' pixels diffèrent')};
  // An older version of the engine draws the same scene the same way (no volume in it).
  if(process.env.WARLIKE_OLD_ROOT){const old=await open(browser,path.resolve(process.env.WARLIKE_OLD_ROOT),level,errors);await same('ancienne version du moteur, même scène',await shoot(old.page,tag('0-old')));await old.context.close();old.server.close();checks.push('same image as the older engine without volume')}
  // Nothing ticked: nothing changes.
  await setVolume(page,{});await same('volume sans effet coché',await shoot(page,tag('0-empty-volume')));checks.push('a volume with nothing ticked changes nothing');
  // Color Adjustments.
  await setVolume(page,{colorAdjustments:true,saturation:-100});let m=await measure(page,await shoot(page,tag('1-grey')));assert.ok(m.spread<base.spread*.12&&m.redish<base.redish*.1,level+': saturation −100 gives a grey image (the axis gizmo of the editor, drawn over the view, keeps its colours): '+JSON.stringify(m));
  await setVolume(page,{colorAdjustments:true,saturation:-100,weight:.5});m=await measure(page,await shoot(page));assert.ok(m.spread>base.spread*.25&&m.spread<base.spread*.8,level+': weight 0.5 is half way: '+m.spread+' / '+base.spread);
  await setVolume(page,{colorAdjustments:true,colorFilter:'#ff0000'});m=await measure(page,await shoot(page,tag('2-filter')));assert.ok(m.g<base.g*.15&&m.b<base.b*.15&&m.r>base.r*.7,level+': red colour filter: '+JSON.stringify(m));
  await setVolume(page,{colorAdjustments:true,postExposure:-2});m=await measure(page,await shoot(page));assert.ok(m.r<base.r*.6&&m.g<base.g*.6,level+': post exposure −2 EV darkens');
  await setVolume(page,{colorAdjustments:true,hueShift:120});m=await measure(page,await shoot(page,tag('3-hue')));assert.ok(m.greenish>base.redish*.7&&m.redish>base.redish*3,level+': hue +120° turns the red block green (as many green pixels as there were red ones), and the blue block and sky red: '+JSON.stringify([base.redish,base.greenish,m.redish,m.greenish]));
  checks.push('Color Adjustments: saturation, weight, colour filter, exposure, hue shift');
  await setVolume(page,{whiteBalance:true,temperature:80});m=await measure(page,await shoot(page,tag('4-warm')));assert.ok(m.r-m.b>base.r-base.b+15,level+': warm white balance: '+JSON.stringify([base.r-base.b,m.r-m.b]));
  await setVolume(page,{whiteBalance:true,temperature:-80});m=await measure(page,await shoot(page));assert.ok(m.b-m.r>base.b-base.r+15,level+': cold white balance');checks.push('White Balance: warm and cold');
  // Vignette: corners darken, the centre stays.
  await setVolume(page,{vignette:true,vignetteIntensity:1,vignetteSmoothness:.5});m=await measure(page,await shoot(page,tag('5-vignette')));assert.ok(m.corner<base.corner*.45&&m.centre>base.centre*.85,level+': vignette: '+JSON.stringify([base.corner,base.centre,m.corner,m.centre]));
  await setVolume(page,{vignette:true,vignetteIntensity:1,vignetteSmoothness:.5,vignetteColor:'#ff0000'});const tinted=await measure(page,await shoot(page));assert.ok(tinted.corner>m.corner+8,level+': a red vignette is not black');checks.push('Vignette: intensity and colour');
  // Fog (drawn by the scene shader, also on the classic level): Unity's modes, sky, height.
  const fogBase={fog:true,fogColor:'#ff0000',fogSky:0};
  await setVolume(page,{...fogBase,fogMode:'exponential',fogDensity:.12});m=await measure(page,await shoot(page,tag('6-fog-exponential')));
  assert.ok(m.r-m.g>base.r-base.g+40,level+': red exponential fog: '+JSON.stringify([base.r-base.g,m.r-m.g]));assert.ok(Math.abs(m.top[2]-base.top[2])<6,level+': with Sky 0 the sky keeps its colour');const uniform=m.r-m.g;
  await setVolume(page,{...fogBase,fogMode:'exponential',fogDensity:.12,fogSky:1});m=await measure(page,await shoot(page,tag('6-fog-sky')));assert.ok(m.top[0]>200&&m.top[2]<40,level+': with Sky 1 the sky takes the fog colour: '+m.top);
  await setVolume(page,{...fogBase,fogMode:'exponentialSquared',fogDensity:.12});m=await measure(page,await shoot(page));assert.ok(m.r-m.g>base.r-base.g+40,level+': exponential squared fog');
  // Linear: nothing before Start, everything after End.
  await setVolume(page,{...fogBase,fogMode:'linear',fogStart:0,fogEnd:4});m=await measure(page,await shoot(page,tag('6-fog-linear')));assert.ok(m.g<base.g*.2&&m.redish>base.pixels*.5,level+': linear fog ending before the scene hides it all: '+JSON.stringify([m.g,m.redish]));
  await setVolume(page,{fog:true,fogMode:'exponential',fogDensity:0,fogSky:0});const clear=await shoot(page);await setVolume(page,{...fogBase,fogMode:'linear',fogStart:400,fogEnd:500});m=await measure(page,clear,await shoot(page));
  assert.ok(m.changed<=noise+base.pixels*.0005,level+': linear fog starting beyond the scene = no fog ('+m.changed+' pixels differ)');
  // Height falloff: the camera is above the base, the fog between it and the ground is thinner.
  await setVolume(page,{...fogBase,fogMode:'exponential',fogDensity:.12,fogBaseHeight:0,fogHeightFalloff:1.5});m=await measure(page,await shoot(page,tag('6-fog-height')));
  assert.ok(m.r-m.g>base.r-base.g+6&&m.r-m.g<uniform*.75,level+': height fog is thinner than uniform fog seen from above: '+JSON.stringify([uniform,m.r-m.g]));checks.push('Fog: three modes, share of the sky, height falloff');
  // Bloom: light spreads around the brightest surfaces.
  await setVolume(page,{bloom:true,bloomIntensity:0});const off=await measure(page,await shoot(page));
  await setVolume(page,{bloom:true,bloomIntensity:4,bloomThreshold:.35,bloomScatter:.8});m=await measure(page,await shoot(page,tag('7-bloom')));assert.ok(m.r+m.g+m.b>off.r+off.g+off.b+12,level+': bloom adds light around the bright surfaces: '+JSON.stringify([off.r+off.g+off.b,m.r+m.g+m.b]));
  await setVolume(page,{bloom:true,bloomIntensity:4,bloomThreshold:.35,bloomTint:'#ff0000'});const red=await measure(page,await shoot(page));assert.ok(red.r-red.b>m.r-m.b+3,level+': bloom tint');checks.push('Bloom: intensity, threshold, tint');
  // Chromatic Aberration: red and blue split towards the edges, not at the centre.
  await setVolume(page,{chromaticAberration:true,chromaticIntensity:1});const fringed=await shoot(page,tag('8-chromatic'));m=await measure(page,plain,fringed);
  assert.ok(m.changedFar>base.pixels*.002&&m.changedCentre<m.changedFar*.05,level+': chromatic aberration grows from the centre outwards: '+JSON.stringify([m.changed,m.changedFar,m.changedCentre]));checks.push('Chromatic Aberration');
  // Film Grain: every frame is different, the picture stays the same on average.
  await setVolume(page,{filmGrain:true,grainIntensity:1,grainResponse:0});const g1=await shoot(page,tag('9-grain')),g2=await shoot(page);m=await measure(page,g1,g2);const grain=await measure(page,g1);
  assert.ok(m.changed>base.pixels*.2,level+': grain moves from one frame to the next: '+m.changed);assert.ok(Math.abs(grain.r-base.r)<6&&Math.abs(grain.g-base.g)<6,level+': grain keeps the average colour');checks.push('Film Grain');
  // Local volume: a box around the red block's side of the scene; the camera approaches it.
  const eye=await page.evaluate(async()=>[...(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/viewport-3d-shared.js'):import('/js/core/viewport-3d-shared.js'))).view3d.lastCamera.eye]);
  const local=offset=>({mode:'local',blendDistance:2,colorAdjustments:true,saturation:-100,box:{x:(eye[0]+offset)*64,y:(eye[2]-1)*64,w:128,depth3d:128,h:256,elevation3d:eye[1]-2}});
  // Each case is compared with the same box without the component (the editor shows the box as a ghost).
  const ghost=async offset=>{await setVolume(page,{...local(offset),component:false});const image=await shoot(page);return {image,stats:await measure(page,image)}};
  let reference=await ghost(5);await setVolume(page,local(5));m=await measure(page,reference.image,await shoot(page));assert.ok(m.changed<=noise+base.pixels*.0005,level+': camera outside the local volume: nothing changes ('+m.changed+')');
  reference=await ghost(-1);await setVolume(page,local(-1));m=await measure(page,await shoot(page,tag('10-local-inside')));assert.ok(m.spread<reference.stats.spread*.12,level+': inside the local volume: grey');
  reference=await ghost(1);await setVolume(page,local(1));m=await measure(page,await shoot(page));assert.ok(m.spread>reference.stats.spread*.25&&m.spread<reference.stats.spread*.8,level+': 1 m from a box that blends over 2 m: half way ('+m.spread+' / '+reference.stats.spread+')');checks.push('Local volume: outside, inside, blending');
  // Inspector: the effect is ticked with the real checkbox; undo takes it back.
  await setVolume(page,{});const id=await page.evaluate(async()=>{const {state,notify}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'));const o=state.entities.find(e=>e.name==='Volume du test');state.selected=[o.id];notify();return o.id});
  const card=page.locator('#properties .inspector-component[data-component-key="volume"]');await card.waitFor();await card.evaluate(e=>{e.open=true});
  const labels=await card.locator('.property-row label').allTextContents();for(const wanted of ['Mode','Blend Distance (m, mode Local)','Weight (0–1)','Priority (le plus élevé l’emporte)','Color Adjustments · Saturation (−100 à 100)','Fog · Mode','Fog · part du ciel prise par le brouillard (0 = ciel intact, 1 = tout)'])assert.ok(labels.includes(wanted),'Inspector: '+wanted);
  await card.getByLabel('Color Adjustments · activer',{exact:true}).check();await card.getByLabel('Color Adjustments · Saturation (−100 à 100)',{exact:true}).fill('-100');await card.getByLabel('Color Adjustments · Saturation (−100 à 100)',{exact:true}).press('Tab');
  await page.evaluate(async()=>{const {state,notify}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'));state.selected=[];notify()});
  m=await measure(page,await shoot(page));assert.ok(m.spread<base.spread*.12,level+': ticked and typed in the Inspector, seen in the Scene view');
  const saturation=()=>page.evaluate(async()=>(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'))).state.entities.find(e=>e.name==='Volume du test').volume.saturation);
  await page.keyboard.press('Control+z');await page.waitForTimeout(300);assert.equal(await saturation(),0,level+': Ctrl+Z takes the typed value back');await page.keyboard.press('Control+y');await page.waitForTimeout(300);assert.equal(await saturation(),-100,level+': Ctrl+Y puts it again');
  // Play: the game shows the same look; a Blueprint fades the weight to 0; Stop restores.
  await page.evaluate(async id=>{const {state,notify}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'));state.entities.find(e=>e.name==='Rouge').sequences=[{enabled:true,event:'signal',signal:'jour',instructions:[{type:'volumeWeight',targetId:id,value:0,duration:.4}]}];notify()},id);
  const withBlueprint=await page.evaluate(async()=>JSON.stringify((await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'))).state.entities));
  await page.locator('#play').click();await until(page,async()=>{const {state}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js')),{sequenceRuntime}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/logic-sequences.js'):import('/js/core/logic-sequences.js'));return state.playing&&sequenceRuntime.time>.3});
  m=await measure(page,await shoot(page,tag('11-play')));assert.ok(m.spread<base.spread*.2,level+': the game is grey too: '+m.spread);
  await page.evaluate(async()=>{(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/logic-sequences.js'):import('/js/core/logic-sequences.js'))).emitSequenceSignal('jour',0)});
  await until(page,async()=>(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'))).state.entities.find(e=>e.name==='Volume du test').volume.weight===0,null,{timeout:30000});
  m=await measure(page,await shoot(page));assert.ok(m.spread>base.spread*.7,level+': the Blueprint faded the volume out, colours are back: '+m.spread);
  await page.locator('#play').click();await until(page,async()=>!(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'))).state.playing);await page.waitForTimeout(500);
  assert.equal(await page.evaluate(async()=>JSON.stringify((await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'))).state.entities)),withBlueprint,level+': Stop restores the scene, weight included');
  checks.push('Inspector edit, Play, Blueprint weight fade, Stop, undo');
  await setVolume(page,null);await same('volume retiré',await shoot(page));
  report.levels[level]=checks;console.log(level,'·',checks.length,'groups of checks');
  await context.close();server.close();
 }
 // ---- Sky and weather (the same on every graphics level): checked once ----
 if(part('sky')){
  const {page,context,server}=await open(browser,root,'legacy',errors),checks=[];
  const look=(hour,view)=>page.evaluate(async({hour,view})=>{const {lighting}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/lighting.js'):import('/js/core/lighting.js')),{view3d}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/viewport-3d-shared.js'):import('/js/core/viewport-3d-shared.js'));(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/atmosphere.js'):import('/js/core/atmosphere.js'))).setSceneHour((await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'))).state.entities,lighting,hour);if(view)Object.assign(view3d,view)},{hour,view});
  const put=(name,component,values)=>page.evaluate(async({name,component,values})=>{
   const {state,notify}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js')),defaults=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/atmosphere.js'):import('/js/core/atmosphere.js'));let o=state.entities.find(e=>e.name===name);
   if(values===null){if(o)state.entities.splice(state.entities.indexOf(o),1);notify();return}
   if(!o){o={id:state.nextId++,name,type:'object',x:0,y:6400,w:64,h:64,depth3d:64,elevation3d:0,visible:false,collision3d:false,solid3d:false};state.entities.push(o)}
   o[component]={...(component==='sky'?defaults.defaultSky():defaults.defaultWeather()),...values};notify()},{name,component,values});
  // Where a direction of the sky falls on the screenshot (the picture is clipped 8 px inside the view).
  const onScreen=which=>page.evaluate(async which=>{const {view3d,project3d}={...await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/viewport-3d-shared.js'):import('/js/core/viewport-3d-shared.js')),...await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/viewport-3d-picking.js'):import('/js/core/viewport-3d-picking.js'))},{sunPathAt}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/atmosphere.js'):import('/js/core/atmosphere.js')),{lighting}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/lighting.js'):import('/js/core/lighting.js'));const cam=view3d.lastCamera,d=sunPathAt(lighting.hour),dir=which==='moon'?d.map(v=>-v):d,p=project3d([cam.eye[0]+dir[0]*200,cam.eye[1]+dir[1]*200,cam.eye[2]+dir[2]*200],cam,view3d.lastViewport.width,view3d.lastViewport.height);return p?{x:p.x-8,y:p.y-8}:null},which);
  // Turns the view towards the sun or the moon of an hour (the yaw that puts it nearest the middle).
  const aim=(hour,which)=>page.evaluate(async({hour,which})=>{
   const {view3d,project3d,sceneCamera3d}={...await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/viewport-3d-shared.js'):import('/js/core/viewport-3d-shared.js')),...await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/viewport-3d-picking.js'):import('/js/core/viewport-3d-picking.js'))},{sunPathAt}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/atmosphere.js'):import('/js/core/atmosphere.js')),{lighting}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/lighting.js'):import('/js/core/lighting.js'));(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/atmosphere.js'):import('/js/core/atmosphere.js'))).setSceneHour((await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'))).state.entities,lighting,hour);
   const d=sunPathAt(hour),dir=which==='moon'?d.map(v=>-v):d,size=view3d.lastViewport;let best=null;
   for(let yaw=-3.14;yaw<3.14;yaw+=.02){const cam=sceneCamera3d([0,.6,0],yaw,.12,9),p=project3d([cam.eye[0]+dir[0]*200,cam.eye[1]+dir[1]*200,cam.eye[2]+dir[2]*200],cam,size.width,size.height);if(p&&p.y>20&&p.y<size.height*.4&&(!best||Math.abs(p.x-size.width*.3)<best.off))best={yaw,off:Math.abs(p.x-size.width*.3)}}
   if(best)Object.assign(view3d,{target:[0,.6,0],yaw:best.yaw,pitch:.12,radius:9});return best},{hour,which});
  const lum=c=>.299*c[0]+.587*c[1]+.114*c[2],front={target:[0,.6,0],yaw:0,pitch:.12,radius:9};
  await look(13,front);const flat=await measure(page,await shoot(page,'sky-0-flat'));
  assert.ok(Math.abs(lum(flat.top)-lum(flat.low))<3,'without a Sky component the sky is one flat colour: '+JSON.stringify([flat.top,flat.low]));
  await put('Ciel du test','sky',{});const day=await measure(page,await shoot(page,'sky-1-day'));
  assert.ok(lum(day.low)>lum(day.top)+12&&day.top[2]>day.top[0]+40,'Sky: lighter towards the horizon, blue above: '+JSON.stringify([day.top,day.low]));checks.push('Sky: gradient from horizon to zenith');
  // The sun's disc, low in the morning sky, exactly where the light comes from.
  assert.ok(await aim(6.6,'sun'),'the morning sun can be brought into view');await page.waitForTimeout(400);let at=await onScreen('sun');assert.ok(at&&at.y>0,'the morning sun is in the picture: '+JSON.stringify(at));
  let m=await measure(page,await shoot(page,'sky-2-sun'),null,at);assert.ok(m.spot>m.around+40,'a bright disc where the sun is: '+JSON.stringify([m.spot,m.around]));
  await put('Ciel du test','sky',{sun:false});m=await measure(page,await shoot(page),null,at);assert.ok(m.spot<m.around+25,'« Disque du soleil » unticked: no disc');await put('Ciel du test','sky',{});checks.push('Sky: sun disc where the light comes from');
  // Evening: the moon rises opposite the sun; night: a dark sky with stars.
  assert.ok(await aim(18.5,'moon'),'the evening moon can be brought into view');await page.waitForTimeout(400);at=await onScreen('moon');m=await measure(page,await shoot(page,'sky-3-moon'),null,at);assert.ok(at&&m.spot>m.around+30,'the moon: '+JSON.stringify([at,m.spot,m.around]));
  await look(0,front);const night=await measure(page,await shoot(page,'sky-4-night'));assert.ok(lum(night.top)<40&&night.skyBright>15,'night: dark sky with stars ('+night.skyBright+' bright pixels)');
  await put('Ciel du test','sky',{stars:false});m=await measure(page,await shoot(page));assert.ok(m.skyBright<night.skyBright*.3,'« Étoiles » unticked');await put('Ciel du test','sky',{});checks.push('Sky: moon and stars at night');
  // Weather, previewed in the Scene view: clouds grey and darken, fog swallows the distance.
  await look(13,front);await put('Météo du test','weather',{type:'cloudy',intensity:1});m=await measure(page,await shoot(page,'weather-1-cloudy'));
  assert.ok(m.r+m.g+m.b<day.r+day.g+day.b-25&&m.top[2]-m.top[0]<(day.top[2]-day.top[0])*.5,'overcast: darker, and a grey sky: '+JSON.stringify([day.top,m.top]));
  await put('Météo du test','weather',{type:'fog',intensity:1});m=await measure(page,await shoot(page,'weather-2-fog'));assert.ok(m.spread<day.spread*.8,'fog weather: colours fade with distance: '+JSON.stringify([day.spread,m.spread]));checks.push('Weather in the Scene view: clouds, fog');
  // In the game: rain falls, a Blueprint changes the weather and the hour, lightning strikes, Stop restores.
  await put('Météo du test','weather',{type:'rain',intensity:1,transition:.5});
  await page.evaluate(async()=>{const {state,notify}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'));state.entities.find(e=>e.name==='Rouge').sequences=[{enabled:true,event:'signal',signal:'orage',instructions:[{type:'weatherSet',key:'storm',value:1,duration:.3},{type:'timeSet',value:22}]},{enabled:true,event:'signal',signal:'neige',instructions:[{type:'weatherSet',key:'snow',value:1,duration:.3}]},{enabled:true,event:'signal',signal:'beau',instructions:[{type:'weatherSet',key:'clear',duration:.3}]}];notify()});
  const authored=await page.evaluate(async()=>JSON.stringify((await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'))).state.entities));
  const overlay=()=>page.evaluate(()=>{const c=document.getElementById('weatherOverlay');if(!c||c.hidden)return {shown:false,rain:0,snow:0,painted:0};const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let painted=0;for(let i=3;i<d.length;i+=4)if(d[i]>20)painted++;return {shown:true,rain:Number(c.dataset.rain),snow:Number(c.dataset.snow),painted}});
  const state=()=>page.evaluate(async()=>{const {state}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js')),{sequenceRuntime}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/logic-sequences.js'):import('/js/core/logic-sequences.js')),{lighting}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/lighting.js'):import('/js/core/lighting.js'));const w=state.entities.find(e=>e.name==='Météo du test');return {weather:w._weather||null,type:w.weather.type,hour:lighting.hour,globals:Object.fromEntries(Object.entries(sequenceRuntime.globals).filter(([k])=>/^(weather|sky)_/.test(k)))}});
  const signal=name=>page.evaluate(async name=>{(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/logic-sequences.js'):import('/js/core/logic-sequences.js'))).emitSequenceSignal(name,0)},name);
  assert.equal((await overlay()).shown,false,'no rain on screen while editing');
  await page.locator('#play').click();await until(page,async()=>{const {state}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js')),{sequenceRuntime}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/logic-sequences.js'):import('/js/core/logic-sequences.js'));return state.playing&&sequenceRuntime.time>.3&&sequenceRuntime.globals.weather_rain===1});
  let o=await overlay();assert.ok(o.shown&&o.rain>150&&o.snow===0&&o.painted>300,'rain is drawn over the game: '+JSON.stringify(o));await shoot(page,'weather-3-rain');
  let v=await state();assert.deepEqual([v.globals.weather_type,v.globals.sky_period,v.globals.sky_hour],['rain','jour',13]);
  await signal('neige');await until(page,async()=>{const w=(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'))).state.entities.find(e=>e.name==='Météo du test')._weather;return w.snow===1&&w.rain===0});await page.waitForFunction(()=>{const c=document.getElementById('weatherOverlay');return c&&!c.hidden&&Number(c.dataset.rain)===0&&Number(c.dataset.snow)>100},null,{timeout:30000});o=await overlay();assert.ok(o.painted>300,'snow replaced the rain: '+JSON.stringify(o));await shoot(page,'weather-4-snow');
  await signal('orage');await until(page,async()=>{const {state}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js')),{lighting}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/lighting.js'):import('/js/core/lighting.js'));return state.entities.find(e=>e.name==='Météo du test')._weather.storm===1&&lighting.hour===22});
  await until(page,async()=>(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'))).state.entities.find(e=>e.name==='Météo du test')._weather.flash>.2,null,{timeout:60000,polling:'raf'});
  v=await state();assert.deepEqual([v.globals.weather_type,v.globals.sky_period,v.hour],['storm','nuit',22]);await shoot(page,'weather-5-storm');
  await signal('beau');await until(page,async()=>{const w=(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'))).state.entities.find(e=>e.name==='Météo du test')._weather;return w.rain===0&&w.cloud===0&&w.storm===0});await page.waitForFunction(()=>document.getElementById('weatherOverlay').hidden,null,{timeout:30000});
  await page.locator('#play').click();await until(page,async()=>!(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'))).state.playing);await page.waitForTimeout(500);
  assert.equal(await page.evaluate(async()=>JSON.stringify((await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'))).state.entities)),authored,'Stop restores the scene (the weather is rain again)');assert.equal(await page.evaluate(async()=>(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/lighting.js'):import('/js/core/lighting.js'))).lighting.hour),13,'Stop gives the scene its hour back');
  checks.push('Weather in the game: rain, snow, storm with lightning, Blueprint changes, Stop');
  report.atmosphere=checks;console.log('sky and weather ·',checks.length,'groups of checks');await context.close();server.close();
 }
 // ---- The same atmosphere in a 2D scene: read on the 2D canvas, as the page shows it ----
 if(part('2d')){
  const open2d=async folder=>{
   const server=await serve(folder),context=await browser.newContext({viewport:{width:1400,height:900}}),page=await context.newPage();
   page.on('pageerror',error=>errors.push(error.message));page.on('console',message=>{const text=message.text();if(message.type()==='error'&&!/404/.test(text))errors.push(text.slice(0,300))});page.on('dialog',dialog=>dialog.accept());page.setDefaultTimeout(60000);
   await page.goto('http://127.0.0.1:'+server.address().port+'/',{waitUntil:'load'});await page.locator('#hubOverlay .hub-window[data-simple-hub="true"]').waitFor();
   await page.evaluate(async()=>{(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/project-hub.js'):import('/js/core/project-hub.js'))).createProject('Atmosphère 2D','2d')});if(await page.locator('#hubOverlay').isVisible())await page.locator('#hubClose').click();
   await page.evaluate(async entities=>{const {state,notify}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js')),{replaceEntities}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/scene-commands.js'):import('/js/core/scene-commands.js')),{toolsState}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/view-options.js'):import('/js/core/view-options.js')),{setRenderQuality}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/render-quality.js'):import('/js/core/render-quality.js'));
    // Display preferences of this browser, set for the test: no grid, and no 2D light pass so that colours can be checked against the formulas (it is put back for one check below).
    toolsState.grid=false;setRenderQuality({lighting2d:false});replaceEntities(entities,'test');state.nextId=100;state.selected=[];Object.assign(state.camera,{x:0,y:0,zoom:1});notify()},scene2d());
   await page.waitForTimeout(1200);return {page,context,server};
  };
  // What the page shows: the canvas over the colour of the page behind it. Points are in CSS pixels.
  const snap=(page,{keep='',against='',points={}}={})=>page.evaluate(async({keep,against,points})=>{
   await new Promise(r=>setTimeout(r,480));await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
   const canvas=document.getElementById('canvas'),W=canvas.width,H=canvas.height,box=canvas.getBoundingClientRect(),raw=canvas.getContext('2d').getImageData(0,0,W,H).data,sx=W/box.width,sy=H/box.height;
   let back=[18,26,36];for(let node=canvas;node;node=node.parentElement){const m=/^rgba?\(([^)]+)\)$/.exec(getComputedStyle(node).backgroundColor||''),p=m?m[1].split(/[,\s/]+/).filter(Boolean).map(Number):null;if(p&&(p.length<4||p[3]>=.99)){back=p.slice(0,3);break}}
   const seen=new Uint8ClampedArray(W*H*3);let hash=2166136261;
   for(let i=0,j=0;i<raw.length;i+=4,j+=3){const a=raw[i+3]/255;for(let k=0;k<3;k++){const v=Math.round(raw[i+k]*a+back[k]*(1-a));seen[j+k]=v;hash=Math.imul(hash^v,16777619)}}
   const at=(x,y)=>{const X=Math.max(2,Math.min(W-3,Math.round(x*sx))),Y=Math.max(2,Math.min(H-3,Math.round(y*sy)));const sum=[0,0,0];for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){const j=((Y+dy)*W+X+dx)*3;sum[0]+=seen[j];sum[1]+=seen[j+1];sum[2]+=seen[j+2]}return sum.map(v=>Math.round(v/25*10)/10)};
   const lum=j=>.299*seen[j]+.587*seen[j+1]+.114*seen[j+2];
   let r=0,g=0,b=0,spread=0,maxSpread=0,fringe=0,corner=0,cornerN=0,stars=0,opaque=0;const count=W*H;
   for(let y=0;y<H;y++)for(let x=0;x<W;x++){const j=(y*W+x)*3,R=seen[j],G=seen[j+1],B=seen[j+2],s=Math.max(R,G,B)-Math.min(R,G,B);r+=R;g+=G;b+=B;spread+=s;if(s>maxSpread)maxSpread=s;fringe+=Math.abs(R-B);if(raw[(y*W+x)*4+3]===255)opaque++;
    const u=x/W,v=y/H;if((u<.06||u>.94)&&(v<.08||v>.92)){corner+=lum(j);cornerN++}if(y<200*sy&&x<(box.width/2-150)*sx&&lum(j)>90)stars++}
   const out={w:box.width,h:box.height,dpr:sx,hash:hash>>>0,back,r:r/count,g:g/count,b:b/count,spread:spread/count,maxSpread,fringe:fringe/count,corner:corner/cornerN,stars,opaque:opaque/count,points:Object.fromEntries(Object.entries(points).map(([name,p])=>[name,at(p[0],p[1])]))};
   const store=globalThis.__snaps||(globalThis.__snaps={});
   if(against&&store[against]&&store[against].length===seen.length){const o=store[against];let changed=0;for(let j=0;j<seen.length;j+=3)if(Math.abs(seen[j]-o[j])+Math.abs(seen[j+1]-o[j+1])+Math.abs(seen[j+2]-o[j+2])>9)changed++;out.changed=changed/count}
   if(keep)store[keep]=seen;
   return out;
  },{keep,against,points});
  const shot=async(page,name)=>{if(process.env.WARLIKE_SHOTS)await page.locator('#viewport').screenshot({path:path.join(process.env.WARLIKE_SHOTS,'volume-2d-'+name+'.png')})};
  // The components of the test, on objects parked far outside the view (the 2D editor draws invisible objects).
  const put=(page,parts)=>page.evaluate(async parts=>{
   const {state,notify}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js')),{defaultVolume}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/volume.js'):import('/js/core/volume.js')),{defaultSky,defaultWeather}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/atmosphere.js'):import('/js/core/atmosphere.js')),defaults={volume:defaultVolume,sky:defaultSky,weather:defaultWeather};
   for(const key of ['volume','sky','weather']){
    const name='Test '+key;let o=state.entities.find(e=>e.name===name);const values=parts[key];
    if(!values){if(o)state.entities.splice(state.entities.indexOf(o),1);continue}
    if(!o){o={id:state.nextId++,name,type:'object',x:-9000,y:-9000,w:64,h:64,color:'#8195ef',visible:false,solid2d:false,collision2d:false,collision3d:false};state.entities.push(o)}
    const {box,...fields}=values;Object.assign(o,{x:-9000,y:-9000,w:64,h:64},box||{});if(box)o.spriteRenderer2d={enabled:true,sortingOrder:0,opacity:0};else delete o.spriteRenderer2d;
    o[key]={...defaults[key](),...fields};
   }
   notify();
  },parts);
  const near=(a,b,tolerance,what)=>assert.ok(a.every((v,i)=>Math.abs(v-b[i])<=tolerance),what+' : attendu ≈ '+JSON.stringify(b.map(v=>Math.round(v)))+', lu '+JSON.stringify(a));
  const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
  const RED=[224,32,32],GREEN=[32,192,64],WHITE=[255,255,255],points={red:[168,348],green:[348,348],blue:[528,348],white:[720,310],ground:[400,480],empty:[60,100],low:[60,400],beside:[652,310],mid:[60,300]};
  const {page,context,server}=await open2d(root),checks=[];
  const base=await snap(page,{keep:'plain',points});await shot(page,'0-plain');
  assert.ok(base.w>=820&&base.h>=500,'the 2D view is large enough for the test scene: '+base.w+' × '+base.h);
  near(base.points.red,RED,2,'the red block');near(base.points.green,GREEN,2,'the green block');near(base.points.white,WHITE,2,'the white block');near(base.points.empty,base.back,2,'empty background = colour of the page');
  assert.ok(base.opaque<.9,'without atmosphere the canvas stays see-through where nothing is drawn');
  assert.equal((await snap(page,{against:'plain'})).changed,0,'two readings of the same view are the same image');
  const same=async what=>{const s=await snap(page,{against:'plain'});assert.equal(s.changed,0,'2D · '+what+' : image inchangée attendue ('+s.changed+')');assert.equal(s.hash,base.hash,'2D · '+what+' : mêmes pixels')};
  // An older version of the engine draws the same 2D scene with the same pixels.
  if(process.env.WARLIKE_OLD_ROOT){const old=await open2d(path.resolve(process.env.WARLIKE_OLD_ROOT)),o=await snap(old.page);assert.deepEqual([o.w,o.h,o.hash],[base.w,base.h,base.hash],'same pixels as the older engine for a scene without atmosphere');await old.context.close();old.server.close();checks.push('same pixels as the older engine without atmosphere')}
  // Components that ask for nothing: nothing changes.
  await put(page,{volume:{}});await same('volume sans effet coché');await put(page,{volume:{colorAdjustments:true,vignette:true,vignetteIntensity:0,fog:true,weight:0}});await same('poids 0');
  await put(page,{weather:{type:'clear'}});await same('météo dégagée');await put(page,{sky:{enabled:false,hour:0},volume:{enabled:false,fog:true}});await same('composants désactivés');
  checks.push('a volume with nothing ticked, clear weather, disabled components: same pixels');
  // Color Adjustments (the empty background is part of the graded picture).
  await put(page,{volume:{colorAdjustments:true,saturation:-100}});let s=await snap(page,{points});await shot(page,'1-grey');
  assert.ok(s.maxSpread<=3,'saturation −100: every pixel is grey ('+s.maxSpread+')');near(s.points.red,[72.8,72.8,72.8],4,'red in grey');assert.ok(s.opaque>.999,'post-processing fills the picture');
  await put(page,{volume:{colorAdjustments:true,saturation:-100,weight:.5}});s=await snap(page,{points});assert.ok(s.points.red[0]-s.points.red[1]>60&&s.points.red[0]-s.points.red[1]<130,'weight 0.5 is half way: '+s.points.red);
  await put(page,{volume:{colorAdjustments:true,colorFilter:'#ff0000'}});s=await snap(page,{points});await shot(page,'2-filter');near(s.points.green,[32,0,0],3,'red filter on green');near(s.points.white,[255,0,0],3,'red filter on white');near(s.points.empty,[base.back[0],0,0],3,'red filter on the background');
  await put(page,{volume:{colorAdjustments:true,postExposure:-2}});s=await snap(page,{points});near(s.points.red,[56,8,8],3,'post exposure −2 EV');
  await put(page,{volume:{colorAdjustments:true,contrast:50}});s=await snap(page,{points});assert.ok(s.points.red[0]>RED[0]+10&&s.points.red[1]<RED[1]-10,'contrast +50 pushes values apart: '+s.points.red);
  await put(page,{volume:{colorAdjustments:true,hueShift:120}});s=await snap(page,{points});await shot(page,'3-hue');assert.ok(s.points.red[1]>s.points.red[0]+60,'hue +120°: the red block turns green: '+s.points.red);
  checks.push('Color Adjustments: saturation, weight, colour filter, exposure, contrast, hue shift');
  await put(page,{volume:{whiteBalance:true,temperature:80}});s=await snap(page,{points});assert.ok(s.points.white[0]-s.points.white[2]>25,'warm white balance: '+s.points.white);
  await put(page,{volume:{whiteBalance:true,temperature:-80}});s=await snap(page,{points});assert.ok(s.points.white[2]-s.points.white[0]>25,'cold white balance: '+s.points.white);checks.push('White Balance: warm and cold');
  // Vignette: corners darken, the middle stays.
  await put(page,{volume:{vignette:true,vignetteIntensity:1,vignetteSmoothness:.5}});s=await snap(page,{points});await shot(page,'4-vignette');
  assert.ok(s.corner<base.corner*.2+2,'vignette: dark corners: '+s.corner+' / '+base.corner);near(s.points.blue,base.points.blue,3,'vignette: the middle of the picture');
  await put(page,{volume:{vignette:true,vignetteIntensity:.5,vignetteSmoothness:.5,vignetteColor:'#ff0000'}});const tinted=await snap(page,{points:{corner:[8,8]}});assert.ok(tinted.points.corner[0]>tinted.points.corner[1]+4,'a red vignette: '+tinted.points.corner);checks.push('Vignette: intensity and colour');
  // Fog: Unity's three curves at 15 m, measured on the green block.
  const RED_FOG=[255,0,0];
  await put(page,{volume:{fog:true,fogMode:'exponential',fogDensity:.1,fogColor:'#ff0000'}});s=await snap(page,{points});await shot(page,'5-fog');near(s.points.green,mix(GREEN,RED_FOG,1-Math.exp(-1.5)),5,'Exponential, density 0.1');assert.ok(s.opaque<.9,'fog alone does not need an opaque picture');
  near(s.points.empty,mix(base.back,RED_FOG,1-Math.exp(-1.5)),5,'fog on the empty background');
  await put(page,{volume:{fog:true,fogMode:'linear',fogStart:0,fogEnd:30,fogColor:'#ff0000'}});s=await snap(page,{points});near(s.points.green,mix(GREEN,RED_FOG,.5),5,'Linear, 0 to 30 m');
  await put(page,{volume:{fog:true,fogMode:'exponentialSquared',fogDensity:.1,fogColor:'#ff0000'}});s=await snap(page,{points});near(s.points.green,mix(GREEN,RED_FOG,1-Math.exp(-2.25)),5,'Exponential Squared, density 0.1');
  // Height falloff: whole at the ground line (y = 420), thin 5 m above; it stays in the world when the camera moves.
  await put(page,{volume:{fog:true,fogMode:'exponential',fogDensity:.1,fogColor:'#ff0000',fogHeightFalloff:.5,fogBaseHeight:-420/64}});s=await snap(page,{points});await shot(page,'6-height-fog');
  assert.ok(s.points.empty[0]<base.back[0]+45&&s.points.low[0]>base.back[0]+120,'height fog: thin above, thick near the ground: '+s.points.empty+' / '+s.points.low);near(s.points.ground,mix([138,143,152],RED_FOG,1-Math.exp(-1.5)),6,'whole under the base height');
  await page.evaluate(async()=>{const {state,notify}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'));state.camera.y=200;notify()});const lifted=await snap(page,{points});
  assert.ok(lifted.points.low[0]<s.points.low[0]-60,'the fog bank follows the world, not the screen: '+lifted.points.low+' / '+s.points.low);
  await page.evaluate(async()=>{const {state,notify}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'));state.camera.y=0;notify()});checks.push('Fog: three modes at 15 m, height falloff anchored in the world');
  // Bloom: light spills around the white block, not far from it.
  await put(page,{volume:{bloom:true,bloomThreshold:.5,bloomIntensity:2,bloomScatter:.7}});s=await snap(page,{points});await shot(page,'7-bloom');
  const light=p=>.299*p[0]+.587*p[1]+.114*p[2];assert.ok(light(s.points.beside)>light(base.points.beside)+12,'bloom beside the white block: '+s.points.beside+' / '+base.points.beside);near(s.points.empty,base.points.empty,4,'no bloom far from bright objects');
  near(s.points.white,WHITE,2,'bloom keeps the white block');checks.push('Bloom');
  await put(page,{volume:{chromaticAberration:true,chromaticIntensity:1}});s=await snap(page,{points});await shot(page,'8-chroma');assert.ok(s.fringe>base.fringe*1.15+1,'chromatic aberration: colour fringes: '+s.fringe+' / '+base.fringe);near(s.points.blue,base.points.blue,3,'chromatic aberration leaves the middle');checks.push('Chromatic Aberration');
  await put(page,{volume:{filmGrain:true,grainIntensity:1}});await snap(page,{keep:'grain'});s=await snap(page,{against:'grain'});await shot(page,'9-grain');assert.ok(s.changed>.3,'film grain moves from one image to the next: '+s.changed);assert.ok(Math.abs(s.r-base.r)<8,'grain keeps the brightness');checks.push('Film Grain');
  // Local volume: by the centre of the view (blend 2 m = 128 units).
  const local=x=>put(page,{volume:{mode:'local',blendDistance:2,colorAdjustments:true,saturation:-100,box:{x,y:base.h/2-100,w:200,h:200}}});
  await local(base.w/2-100);s=await snap(page);assert.ok(s.maxSpread<=3,'local volume: centre of the view inside');
  await local(base.w/2+64);s=await snap(page,{points});assert.ok(s.points.red[0]-s.points.red[1]>60&&s.points.red[0]-s.points.red[1]<130,'local volume: half way through the blend distance: '+s.points.red);
  await local(base.w/2+400);await same('volume local loin du centre de la vue');checks.push('Local volume: inside, blending, outside');
  // Sky: gradient behind the scene, sun, moon, stars; the scene keeps its colours by day.
  const plan=hour=>page.evaluate(async({hour,w,h})=>{const {atmosphere2dFrame,skyPlan2d}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/atmosphere-2d.js'):import('/js/core/atmosphere-2d.js')),{state}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'));const f=atmosphere2dFrame(state.entities,{x:w/2,y:h/2,zoom:1,originY:0},hour);return {plan:skyPlan2d(f,w,h),veils:f.veils}},{hour,w:base.w,h:base.h});
  await put(page,{sky:{hour:12}});let p=await plan(12);s=await snap(page,{points:{...points,top:[60,12],sun:[p.plan.sun.x,p.plan.sun.y]}});await shot(page,'10-sky-noon');
  assert.ok(s.points.top[2]>s.points.top[0]+40,'blue sky at noon: '+s.points.top);assert.ok(light(s.points.low)>light(s.points.top)+8,'lighter towards the horizon');assert.ok(light(s.points.sun)>200,'the sun at noon, in the middle and high: '+s.points.sun);
  near(s.points.red,RED,2,'by day the scene keeps its colours');near(s.points.white,WHITE,2,'the sky is behind the objects');assert.ok(s.opaque>.999);
  assert.equal(await page.evaluate(async()=>(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/lighting.js'):import('/js/core/lighting.js'))).lighting.hour),12,'the clock of the view shows the hour of the Sky');
  await put(page,{sky:{hour:0}});p=await plan(0);s=await snap(page,{points:{...points,top:[60,12],moon:[p.plan.moon.x,p.plan.moon.y]}});await shot(page,'11-sky-night');
  assert.ok(light(s.points.top)<25,'dark sky at midnight: '+s.points.top);assert.ok(s.stars>=15,'stars: '+s.stars);assert.ok(light(s.points.moon)>180,'the moon: '+s.points.moon);
  near(s.points.red,mix(RED,[5.1,11.5,35.7],.66),5,'the scene under the night veil');near(s.points.white,mix(WHITE,[5.1,11.5,35.7],.66),5,'white at night');
  await put(page,{sky:{hour:18}});s=await snap(page,{points});await shot(page,'12-sky-dusk');assert.ok(s.points.low[0]>s.points.low[2]+30,'warm horizon at dusk: '+s.points.low);assert.ok(s.points.red[0]<RED[0]-40&&s.points.red[0]>mix(RED,[5,11,36],.66)[0]+20,'half-light at dusk: '+s.points.red);
  await put(page,{sky:{hour:12},volume:{colorAdjustments:true,saturation:-100}});s=await snap(page);assert.ok(s.maxSpread<=3,'post-processing also grades the sky');
  // The slider of the view writes the hour on the Sky (saved with the project).
  await put(page,{sky:{hour:12}});await page.evaluate(()=>{const input=document.getElementById('sunHour');input.value='21';input.dispatchEvent(new Event('input',{bubbles:true}));input.dispatchEvent(new Event('change',{bubbles:true}))});
  assert.equal(await page.evaluate(async()=>(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'))).state.entities.find(e=>e.name==='Test sky').sky.hour),21,'the ☀ slider sets the hour of the Sky');
  // With the 2D light pass of the engine (its default): the lights come over the night, the sky stays behind.
  await put(page,{sky:{hour:12}});const lit=await page.evaluate(async()=>{const {setRenderQuality,renderQuality}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/render-quality.js'):import('/js/core/render-quality.js'));setRenderQuality({lighting2d:true});return (1-renderQuality.ambient2d)*.76});s=await snap(page,{points:{...points,top:[60,12]}});
  near(s.points.red,mix(RED,[7,12,23],lit),3,'2D light pass over the scene, with a Sky');assert.ok(s.points.top[2]>s.points.top[0]+25,'and over the sky: '+s.points.top);await page.evaluate(async()=>{(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/render-quality.js'):import('/js/core/render-quality.js'))).setRenderQuality({lighting2d:false})});
  checks.push('Sky: noon, midnight (moon, stars, night veil), dusk, graded with the picture, hour written on the Sky, 2D light pass');
  // Weather in the editor: clouds dim the scene (not the empty background), fog veils everything.
  await put(page,{weather:{type:'cloudy',intensity:1}});s=await snap(page,{points});near(s.points.red,mix(RED,[102,112.2,127.5],.36),5,'clouds on the red block');near(s.points.empty,base.points.empty,2,'clouds leave the empty background');
  await put(page,{weather:{type:'fog',intensity:.6}});s=await snap(page,{points});await shot(page,'13-weather-fog');const foggy=await page.evaluate(async({w,h})=>{const {atmosphere2dFrame}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/atmosphere-2d.js'):import('/js/core/atmosphere-2d.js')),{state}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js')),{lighting}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/lighting.js'):import('/js/core/lighting.js'));const f=atmosphere2dFrame(state.entities,{x:w/2,y:h/2,zoom:1,originY:0},lighting.hour);return {veils:f.veils,fog:f.fog}},{w:base.w,h:base.h});
  assert.ok(foggy.fog.alpha>.2&&foggy.fog.alpha<.6,'fog weather: a veil the game stays readable through: '+foggy.fog.alpha);let expected=GREEN;for(const veil of foggy.veils)expected=mix(expected,veil.color.map(v=>v*255),veil.alpha);expected=mix(expected,foggy.fog.color.map(v=>v*255),foggy.fog.alpha);
  near(s.points.green,expected,5,'fog weather on the green block (clouds, then the veil)');assert.ok(s.points.green[1]<GREEN[1]-20,'fog weather veils the scene: '+s.points.green);
  checks.push('Weather in the editor: clouds, fog');
  // Inspector in a 2D project: the three components, the real checkbox, undo.
  await put(page,{volume:{}});const offered=await page.evaluate(async()=>{const {componentChoices}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/component-definitions.js'):import('/js/core/component-definitions.js')),{state,notify}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js')),{createSceneItem}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/editor-create-catalog.js'):import('/js/core/editor-create-catalog.js'));const ids=componentChoices('2d').map(c=>c.id),count=state.entities.length,made=['global-volume','box-volume','sky','weather'].map(kind=>createSceneItem(kind));state.entities.length=count;const o=state.entities.find(e=>e.name==='Test volume');state.selected=[o.id];notify();return {ids:['volume','sky','weather'].every(id=>ids.includes(id)),made}});
  assert.deepEqual(offered,{ids:true,made:[true,true,true,true]},'offered and created in a 2D project');
  const card=page.locator('#properties .inspector-component[data-component-key="volume"]');await card.waitFor();await card.evaluate(e=>{e.open=true});
  await card.getByLabel('Color Adjustments · activer',{exact:true}).check();await card.getByLabel('Color Adjustments · Saturation (−100 à 100)',{exact:true}).fill('-100');await card.getByLabel('Color Adjustments · Saturation (−100 à 100)',{exact:true}).press('Tab');
  await page.evaluate(async()=>{const {state,notify}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'));state.selected=[];notify()});s=await snap(page);assert.ok(s.maxSpread<=3,'ticked and typed in the Inspector, seen in the 2D Scene view');
  const saturation=()=>page.evaluate(async()=>(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'))).state.entities.find(e=>e.name==='Test volume').volume.saturation);
  await page.keyboard.press('Control+z');await page.waitForTimeout(300);assert.equal(await saturation(),0,'Ctrl+Z takes the typed value back');checks.push('Inspector in 2D: components offered, created, edited, undone');
  // The game: the Sky starts at its hour and its cycle runs, rain falls, Stop gives everything back.
  await put(page,{sky:{hour:23.5,cycle:true,dayMinutes:.4},weather:{type:'rain',intensity:1,transition:.2},volume:{vignette:true,vignetteIntensity:.6}});
  const authored=await page.evaluate(async()=>JSON.stringify((await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'))).state.entities));
  // The pixels of the game canvas are read below: the canvas path is asked for (in a game the engine may hand the
  // post-processing to the layers of the page, and the canvas then holds the picture before it — scripts/test-post-layers-browser.mjs).
  await page.evaluate(async()=>{(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/atmosphere-2d.js'):import('/js/core/atmosphere-2d.js'))).usePost2dPath('canvas')});
  await page.locator('#play').click();await until(page,async()=>{const g=(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/logic-sequences.js'):import('/js/core/logic-sequences.js'))).sequenceRuntime.globals;return g.weather_rain===1&&g.sky_hour>.2&&g.sky_hour<12});
  const game=await page.evaluate(async()=>{const c=document.getElementById('weatherOverlay'),{lighting}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/lighting.js'):import('/js/core/lighting.js')),g=(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/logic-sequences.js'):import('/js/core/logic-sequences.js'))).sequenceRuntime.globals;return {shown:!c.hidden,rain:Number(c.dataset.rain),hour:lighting.hour,period:g.sky_period}});
  assert.ok(game.shown&&game.rain>150,'rain over the 2D game: '+JSON.stringify(game));assert.ok(game.hour>.2&&game.hour<12&&game.period==='nuit','the clock of the Sky runs past midnight in the game: '+JSON.stringify(game));
  s=await snap(page,{points:{...points,top:[420,12],corner:[base.w-12,base.h-12]}});await shot(page,'14-game-night-rain');let nightGround=[138,143,152];for(const veil of (await plan(1)).veils)nightGround=mix(nightGround,veil.color.map(v=>v*255),veil.alpha);assert.ok(light(nightGround)<50,'night and clouds darken the ground: '+nightGround);
  assert.ok(light(s.points.top)<25,'the game shows the night sky (overcast: no moon, no stars): '+s.points.top);near(s.points.ground,nightGround,5,'the ground at night under the clouds, in the game');near(s.points.corner,nightGround.map(v=>v*.4),5,'the vignette in the game (intensity 0.6 at the corner)');
  await page.locator('#play').click();await until(page,async()=>!(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'))).state.playing);await page.waitForTimeout(500);
  assert.equal(await page.evaluate(async()=>JSON.stringify((await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'))).state.entities)),authored,'Stop restores the scene');assert.equal(await page.evaluate(async()=>(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/lighting.js'):import('/js/core/lighting.js'))).lighting.hour),23.5,'Stop gives the scene its hour back');await page.evaluate(async()=>{(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/atmosphere-2d.js'):import('/js/core/atmosphere-2d.js'))).usePost2dPath('auto')});
  checks.push('2D game: hour of the Sky, cycle, rain, vignette, Stop');
  // Without a Sky, a 2D game never moves the clock (as before).
  await put(page,{});await page.evaluate(async()=>{const {lighting}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/lighting.js'):import('/js/core/lighting.js'));Object.assign(lighting,{hour:9,dayNight:true,speed:3600})});await page.locator('#play').click();await page.waitForTimeout(1500);
  assert.equal(await page.evaluate(async()=>(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/lighting.js'):import('/js/core/lighting.js'))).lighting.hour),9,'no Sky: the hour does not move in a 2D game');await page.locator('#play').click();await until(page,async()=>!(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'))).state.playing);
  await page.evaluate(async()=>{const {lighting}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/lighting.js'):import('/js/core/lighting.js'));Object.assign(lighting,{hour:14,dayNight:false,speed:0})});await page.waitForTimeout(300);await same('après Stop, sans composant');checks.push('after everything, the plain scene has its first pixels again');
  report.atmosphere2d=checks;console.log('atmosphere 2D ·',checks.length,'groups of checks');await context.close();server.close();
 }
 // ---- Exported games: the hour, the sky, the fog and the weather travel with the game ----
 if(part('export')){
  const checks=[];
  for(const mode of ['2d','3d']){
   const extra=[{id:90,name:'Ciel',type:'object',x:-9000,y:-9000,w:64,h:64,visible:false,solid2d:false,collision2d:false,collision3d:false,solid3d:false,sky:{enabled:true,hour:mode==='2d'?0:9.5,cycle:false,dayMinutes:24,sun:true,sunSize:1,moon:true,stars:true,glow:.6,eventName:''}},
    {id:91,name:'Météo',type:'object',x:-9000,y:-9000,w:64,h:64,visible:false,solid2d:false,collision2d:false,collision3d:false,solid3d:false,weather:{enabled:true,type:'rain',intensity:1,windDirection:20,windStrength:.3,transition:.2,lightning:true,auto:false,autoTypes:'clear',autoInterval:60,eventName:'',thunderEvent:''}},
    {id:92,name:'Volume',type:'object',x:-9000,y:-9000,w:64,h:64,visible:false,solid2d:false,collision2d:false,collision3d:false,solid3d:false,volume:{enabled:true,mode:'global',weight:1,priority:0,fog:true,fogMode:'exponential',fogDensity:mode==='2d'?.02:.2,fogColor:'#ff0000'}}];
   const {exportGamePackage}=await import(root+'/js/core/game-build.js'),{freshGameProject}=await import(root+'/js/core/game-project.js');
   const fetcher=async url=>{try{const data=await readFile(decodeURIComponent(url.pathname));return {ok:true,json:async()=>JSON.parse(data),text:async()=>data.toString(),arrayBuffer:async()=>data.buffer.slice(data.byteOffset,data.byteOffset+data.length)}}catch{return {ok:false}}};
   const built=await exportGamePackage({entities:[...(mode==='2d'?scene2d():scene()),...extra],camera:{x:0,y:0,zoom:1},mode,project:{...freshGameProject(),id:'atmosphere-'+mode,title:'Atmosphère '+mode}},{fetcher});
   const output=await mkdtemp(path.join(tmpdir(),'atmosphere-export-')),zip=await built.blob.arrayBuffer(),view=new DataView(zip),names=[];let offset=0;
   while(view.getUint32(offset,true)===0x04034b50){const size=view.getUint32(offset+18,true),length=view.getUint16(offset+26,true),more=view.getUint16(offset+28,true),name=new TextDecoder().decode(new Uint8Array(zip,offset+30,length)),start=offset+30+length+more;names.push(name);const file=path.join(output,name);await mkdir(path.dirname(file),{recursive:true});await writeFile(file,new Uint8Array(zip,start,size));offset=start+size}
   for(const needed of ['js/core/atmosphere.js','js/core/atmosphere-2d.js','js/core/volume.js','js/core/sky-pass-3d.js','js/runtime/ui/weather-overlay.js'])assert.ok(shippedInZip(names).has(needed),'in the ZIP: '+needed);
   const server=await serve(output),origin='http://127.0.0.1:'+server.address().port,context=await browser.newContext({viewport:{width:1400,height:900}}),page=await context.newPage(),external=[];
   page.on('pageerror',error=>errors.push(error.message));page.on('dialog',dialog=>dialog.accept());page.setDefaultTimeout(60000);
   await context.route('**/*',route=>{const url=new URL(route.request().url());if(url.origin===origin||['blob:','data:'].includes(url.protocol))return route.continue();external.push(url.href);return route.abort()});
   await page.goto(origin,{waitUntil:'domcontentloaded'});await page.getByRole('button',{name:'Jouer',exact:true}).click();
   await until(page,async()=>(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/logic-sequences.js'):import('/js/core/logic-sequences.js'))).sequenceRuntime.globals.weather_rain===1);await page.waitForTimeout(1200);
   const seen=await page.evaluate(async()=>{const {lighting}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/lighting.js'):import('/js/core/lighting.js')),g=(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/logic-sequences.js'):import('/js/core/logic-sequences.js'))).sequenceRuntime.globals,c=document.getElementById('weatherOverlay');return {hour:lighting.hour,period:g.sky_period,rain:!c.hidden&&Number(c.dataset.rain)>150}});
   assert.deepEqual(seen,{hour:mode==='2d'?0:9.5,period:mode==='2d'?'nuit':'jour',rain:true},mode+': the exported game starts at the hour of its Sky, with its weather');
   const png=(await page.locator(mode==='2d'?'#canvas':'#canvas3d').screenshot()).toString('base64');if(process.env.WARLIKE_SHOTS)await writeFile(path.join(process.env.WARLIKE_SHOTS,'volume-export-'+mode+'.png'),Buffer.from(png,'base64'));
   const m=await measure(page,png);
   if(mode==='2d')assert.ok(m.top[0]>m.top[1]+25&&m.top[0]<140&&m.r>m.g+20,'2D export: night sky under a red fog: '+JSON.stringify([m.top,m.r,m.g]));
   else assert.ok(m.r>m.g+60&&m.r>m.b+60,'3D export: the red fog of the volume fills the view: '+JSON.stringify([m.r,m.g,m.b]));
   assert.deepEqual(external,[],mode+': the exported game asks nothing outside');
   checks.push(mode.toUpperCase()+' export: '+names.length+' files, hour of the Sky, rain, fog of the Volume, no outside request');await context.close();server.close();
  }
  report.exported=checks;console.log('exported games ·',checks.length,'checks');
 }
 assert.deepEqual(errors,[],'no error and no shader warning in the page');
 console.log(JSON.stringify({result:'PASS',report}));
}catch(error){console.error(JSON.stringify({result:'FAIL',error:String(error?.stack||error).slice(0,1800),errors,report}));process.exitCode=1}
finally{await browser?.close()}
