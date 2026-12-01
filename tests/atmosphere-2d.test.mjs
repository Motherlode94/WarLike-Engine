// Sky, Weather and Volume in a 2D scene: what is drawn, in which order, and nothing at all
// in a scene that has none of them.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as a2d from '../js/core/atmosphere-2d.js';
import {defaultSky,defaultWeather} from '../js/core/atmosphere.js';
import {defaultVolume} from '../js/core/volume.js';

const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const near=(a,b,e=1e-3)=>Math.abs(a-b)<=e;
let nextId=1;
const thing=(name,extra={})=>({id:nextId++,name,type:'object',x:0,y:0,w:64,h:64,...extra});
const sky=(values={})=>thing('Ciel',{visible:false,sky:{...defaultSky(),...values}});
const weather=(values={},extra={})=>thing('Météo',{visible:false,weather:{...defaultWeather(),...values},...extra});
const volume=(values={},extra={})=>thing('Volume',{visible:false,volume:{...defaultVolume(),...values},...extra});
const view={x:0,y:0,zoom:1,originY:300};
const frame=(entities,hour=14,options={},at=view)=>a2d.atmosphere2dFrame(entities,at,hour,options);

// A canvas that writes down what is asked of it.
function recorder(){
 const log=[],target={canvas:{width:800,height:600}};
 const ctx=new Proxy(target,{get(t,key){if(key in t)return t[key];if(key==='createLinearGradient'||key==='createRadialGradient'||key==='createPattern')return(...args)=>{const stops=[];log.push([key,args,stops]);return {addColorStop:(offset,color)=>stops.push([offset,color])}};if(key==='createImageData')return(width,height)=>({data:new Uint8ClampedArray(width*height*4)});return(...args)=>{log.push([key,args]);return undefined}},set(t,key,value){t[key]=value;log.push(['set '+String(key),value]);return true}});
 ctx.filter='none';log.length=0;
 return {ctx,log,sets:key=>log.filter(e=>e[0]==='set '+key).map(e=>e[1]),calls:key=>log.filter(e=>e[0]===key)};
}
const withDocument=run=>{const previous=globalThis.document,previousStyle=globalThis.getComputedStyle,made=[];
 globalThis.document={createElement:()=>{const r=recorder();const canvas={width:0,height:0,getContext:()=>r.ctx,recorder:r};made.push(canvas);return canvas}};
 globalThis.getComputedStyle=()=>({backgroundColor:'rgb(18, 26, 36)'});
 try{return run(made)}finally{globalThis.document=previous;globalThis.getComputedStyle=previousStyle}};
const page=()=>({width:800,height:600,nodeType:1,parentElement:null});

test('a 2D scene without Sky, Weather nor Volume: no frame, and the renderer draws nothing more',()=>{
 const scene=[thing('Sol',{w:640,h:32}),thing('Joueur',{type:'player'})];
 assert.equal(frame(scene),null);assert.equal(frame(scene,2,{playing:true}),null,'not at night either');
 // Components that ask for nothing visible do not open a frame.
 assert.equal(frame([...scene,volume()]),null,'a volume with nothing ticked');
 assert.equal(frame([...scene,volume({colorAdjustments:true})]),null,'an effect ticked at its neutral values');
 assert.equal(frame([...scene,weather()]),null,'clear weather');
 assert.equal(frame([...scene,volume({fog:true,colorAdjustments:true,saturation:-100,enabled:false})]),null,'a disabled component');
 assert.equal(frame([...scene,volume({fog:true,weight:0})]),null,'a weight of 0');
 const r=recorder();
 assert.equal(a2d.drawDaylight2d(r.ctx,800,600,null),false);assert.equal(a2d.drawSky2d(r.ctx,page(),800,600,null),false);assert.equal(a2d.drawAtmosphere2d(r.ctx,page(),800,600,null),false);
 assert.deepEqual(r.log,[],'nothing touches the canvas');
 // The renderer: one frame computed, every pass guarded by it, in this order.
 const source=read('js/core/renderer.js');
 assert.match(source,/;const air=atmosphere2dFrame\(state\.entities,\{x:\(w\/2-c\.x\)\/c\.zoom,y:\(h\/2-c\.y\)\/c\.zoom,zoom:c\.zoom,originY:c\.y\},lighting\.hour,\{playing:state\.playing\}\)/);
 assert.match(source,/ctx\.restore\(\);if\(air\)\{drawDaylight2d\(ctx,w,h,air\);drawSky2d\(ctx,canvas,w,h,air\)\}drawLighting2d\(ctx,state\.entities,c,w,h\);drawFx2d\([^;]+\);if\(air\)drawAtmosphere2d\(ctx,canvas,w,h,air\);if\(state\.playing\)applyCameraOutput2d\(ctx,w,h,\{canvas\}\);drawGame\(ctx,w,h\)/,'scene, veils, sky, lights, particles, post, camera bars, interface');
 assert.doesNotMatch(source,/updateLighting/,'in 2D the hour only runs through a Sky (game logic), never through the clock of the 3D view');
 assert.ok(read('js/core/player-modules.js').includes('"js/core/atmosphere-2d.js"'),'shipped with exported games');
});

test('Sky in 2D: gradient, the sun crosses the screen from 6 h to 18 h, moon and stars at night',()=>{
 const scene=[sky()],noon=frame(scene,12),plan=a2d.skyPlan2d(noon,800,600);
 assert.ok(noon.sky&&noon.veils.length===0,'full daylight leaves the colours of the scene alone');assert.equal(noon.post,null);assert.equal(noon.fog,null);
 assert.ok(near(plan.sun.x,400,1)&&plan.sun.y<140,'noon: in the middle, high');assert.equal(plan.moon,null);assert.equal(plan.stars,0);
 assert.ok(plan.zenith[2]>plan.zenith[0]&&plan.horizon.every((v,i)=>v>=plan.zenith[i]),'blue above, lighter at the horizon');
 const morning=a2d.skyPlan2d(frame(scene,8),800,600),evening=a2d.skyPlan2d(frame(scene,16),800,600);
 assert.ok(morning.sun.x<300&&evening.sun.x>500&&near(morning.sun.y,evening.sun.y,1)&&morning.sun.y>plan.sun.y,'rises on the left, sets on the right');
 const dawn=a2d.skyPlan2d(frame(scene,6),800,600);assert.ok(dawn.sun.x<80&&dawn.sun.y>500,'6 h: at the bottom left');
 assert.ok(dawn.horizon[0]>dawn.horizon[2],'warm horizon at dawn');
 const night=frame(scene,0),nightPlan=a2d.skyPlan2d(night,800,600);
 assert.equal(nightPlan.sun,null);assert.ok(near(nightPlan.moon.x,400,1)&&nightPlan.moon.y<140&&nightPlan.stars>.9,'midnight: the moon where the sun was at noon');
 assert.ok(Math.max(...nightPlan.zenith)<.1,'dark sky');
 // Options of the component.
 const bare=a2d.skyPlan2d(frame([sky({sun:false,moon:false,stars:false})],0),800,600);assert.equal(bare.moon,null);assert.equal(bare.stars,0);
 assert.equal(a2d.skyPlan2d(frame([sky({sun:false})],12),800,600).sun,null);
 assert.ok(near(a2d.skyPlan2d(frame([sky({sunSize:2})],12),800,600).sun.radius,plan.sun.radius*2,.01));
 assert.equal(a2d.skyPlan2d(frame([sky({enabled:false}),weather({type:'cloudy'})],12),800,600),null,'a disabled Sky draws no sky');
 assert.equal(a2d.skyPlan2d(null,800,600),null);
});

test('time of day on the scene: nothing by day, a blue veil at night, a warm one at dawn and dusk; only with a Sky',()=>{
 assert.deepEqual(a2d.daylightVeils2d(12,{sky:true}),[]);assert.deepEqual(a2d.daylightVeils2d(9,{sky:true}),[]);assert.deepEqual(a2d.daylightVeils2d(15,{sky:true}),[]);
 const night=a2d.daylightVeils2d(0,{sky:true});assert.equal(night.length,1);assert.ok(near(night[0].alpha,.66)&&night[0].color[2]>night[0].color[0]*3,'dark blue');
 const dusk=a2d.daylightVeils2d(18,{sky:true});assert.equal(dusk.length,2);assert.ok(dusk[0].alpha>.2&&dusk[0].alpha<.5,'half-light at sunset');assert.ok(dusk[1].color[0]>dusk[1].color[2]*3&&near(dusk[1].alpha,.16),'warm');
 let previous=0;for(const hour of [16.5,17,17.5,18,18.5,19,20]){const alpha=a2d.daylightVeils2d(hour,{sky:true})[0]?.alpha||0;assert.ok(alpha>=previous,'evening darkens smoothly at '+hour);previous=alpha}
 assert.ok(near(a2d.daylightVeils2d(6,{sky:true})[0].alpha,a2d.daylightVeils2d(18,{sky:true})[0].alpha),'dawn mirrors dusk');
 assert.deepEqual(a2d.daylightVeils2d(0,{sky:false}),[],'no Sky: the hour changes nothing in a 2D scene');
 assert.equal(frame([weather()],0),null);assert.equal(frame([volume()],0),null);
 assert.ok(frame([sky()],0).veils[0].alpha>.6);
 // Drawn on the scene only: the empty background and the sky, painted afterwards, are not darkened.
 const r=recorder();assert.ok(a2d.drawDaylight2d(r.ctx,800,600,frame([sky()],0)));
 assert.deepEqual(r.sets('globalCompositeOperation'),['source-atop']);assert.equal(r.calls('fillRect').length,1);assert.equal(r.calls('save').length,r.calls('restore').length);
 const day=recorder();assert.equal(a2d.drawDaylight2d(day.ctx,800,600,frame([sky()],12)),false);assert.deepEqual(day.log,[]);
});

test('the sky is painted behind what is already drawn; its backdrop is kept while its colours stay',()=>withDocument(made=>{
 const r=recorder(),canvas={...page(),width:1600,height:1200},noon=frame([sky()],12);
 assert.ok(a2d.drawSky2d(r.ctx,canvas,800,600,noon));
 assert.deepEqual(r.sets('globalCompositeOperation'),['destination-over'],'under the scene');assert.equal(r.calls('drawImage').length,1);assert.equal(r.calls('save').length,r.calls('restore').length);
 assert.equal(r.calls('arc').length,1,'the sun disc is drawn directly, every image');assert.ok(r.log.findIndex(e=>e[0]==='arc')<r.log.findIndex(e=>e[0]==='drawImage'),'disc first, backdrop beneath it');
 const buffer=made[0];assert.deepEqual([buffer.width,buffer.height],[1600,1200],'at the resolution of the screen');
 const painted=buffer.recorder.log.length;assert.ok(buffer.recorder.calls('arc').length===0&&buffer.recorder.calls('createLinearGradient').length===1,'the backdrop holds the gradient, not the sun');
 a2d.drawSky2d(recorder().ctx,canvas,800,600,frame([sky()],12));assert.equal(buffer.recorder.log.length,painted,'same hour: the backdrop is not repainted');
 // A running clock moves the sun at every image: by day the backdrop stays, only the disc is redrawn elsewhere.
 const later=recorder();a2d.drawSky2d(later.ctx,canvas,800,600,frame([sky()],12.004));assert.equal(buffer.recorder.log.length,painted,'the sun moved, the colours did not: nothing repainted');assert.notEqual(later.calls('arc')[0][1][0],r.calls('arc')[0][1][0]);
 a2d.drawSky2d(recorder().ctx,canvas,800,600,frame([sky()],0));assert.ok(buffer.recorder.log.length>painted+150,'another hour: repainted, with stars');
}));

test('Weather in 2D: clouds dim the scene, fog veils it, lightning flashes',()=>{
 const cloudy=frame([weather({type:'cloudy',intensity:1})]);assert.equal(cloudy.sky,null);assert.equal(cloudy.veils.length,1);assert.ok(cloudy.veils[0].alpha>.25&&cloudy.veils[0].alpha<.4);
 assert.ok(frame([weather({type:'cloudy',intensity:.3})]).veils[0].alpha<cloudy.veils[0].alpha,'follows the intensity');
 assert.deepEqual(cloudy.veils[0].color,[.4,.44,.5]);const overcastNight=frame([sky({hour:0}),weather({type:'cloudy',intensity:1})],0).veils;
 assert.equal(overcastNight.length,2);assert.ok(Math.max(...overcastNight[1].color)<.1,'at night clouds darken the scene, they never light it: '+overcastNight[1].color);
 const rain=frame([weather({type:'rain',intensity:.8})]);assert.ok(rain.veils.length===1,'rain comes with clouds (the drops are the shared overlay)');
 const foggy=frame([weather({type:'fog',intensity:.6})]),thick=frame([weather({type:'fog',intensity:1})]);
 assert.ok(foggy.fog.alpha>.2&&foggy.fog.alpha<.6&&thick.fog.alpha>foggy.fog.alpha&&thick.fog.alpha<=.94,'a veil the game stays readable through: '+foggy.fog.alpha+' '+thick.fog.alpha);
 // In Play the weather in progress (transition, lightning) is what counts.
 const storm=weather({type:'storm',intensity:1},{_weather:{cloud:.5,rain:.5,snow:0,fog:0,storm:.5,flash:.8,strike:0,type:'storm',clock:0}});
 assert.ok(near(frame([storm],14,{playing:true}).flash,.8));assert.equal(frame([storm],14,{playing:false}).flash,0,'no lightning in the editor');
 // With a Sky, clouds grey it and hide the sun.
 const grey=a2d.skyPlan2d(frame([sky(),weather({type:'cloudy',intensity:1})],12),800,600),blue=a2d.skyPlan2d(frame([sky()],12),800,600);
 assert.ok(grey.zenith[2]-grey.zenith[0]<blue.zenith[2]-blue.zenith[0]);assert.ok(!grey.sun||grey.sun.alpha<.3);
});

test('Volume in 2D: post settings as in 3D, local volumes by the centre of the view',()=>{
 const grey=frame([volume({colorAdjustments:true,saturation:-100})]);assert.equal(grey.post.saturation,0);assert.equal(grey.post.bloom,false);assert.equal(grey.post.vignette,0);assert.equal(grey.sky,null);assert.deepEqual(grey.veils,[]);
 assert.ok(near(frame([volume({colorAdjustments:true,saturation:-100,weight:.5})]).post.saturation,.5),'Weight');
 const full=frame([volume({bloom:true,vignette:true,vignetteIntensity:.5,chromaticAberration:true,filmGrain:true,whiteBalance:true,temperature:40})]).post;
 assert.ok(full.bloom&&full.bloomIntensity===1&&full.vignette===.5&&full.chromaticAberration===.3&&full.grain===.3&&full.temperature===40);
 // A local volume of 256 × 128 units at (640, 0): inside, outside, and fading over 2 m (128 units).
 const local=()=>volume({mode:'local',blendDistance:2,colorAdjustments:true,saturation:-100},{x:640,y:0,w:256,h:128});
 assert.equal(frame([local()],14,{},{x:700,y:60,zoom:1,originY:0}).post.saturation,0,'centre of the view inside');
 assert.equal(frame([local()],14,{},{x:0,y:60,zoom:1,originY:0}),null,'far away');
 assert.ok(near(frame([local()],14,{},{x:576,y:60,zoom:1,originY:0}).post.saturation,.5),'half way through the blend distance');
 assert.equal(frame([local()],14,{},{x:700,y:400,zoom:1,originY:0}),null,'under the rectangle');
 // The zoom does not move the centre of the view.
 assert.equal(frame([local()],14,{},{x:700,y:60,zoom:3,originY:0}).post.saturation,0);
});

test('Fog in 2D: Unity’s three curves read at one distance, thinning upwards with a height falloff',()=>{
 const d=a2d.FOG_PLANE_2D;assert.equal(d,15);
 const fog=values=>frame([volume({fog:true,...values})]).fog;
 assert.ok(near(fog({fogMode:'linear',fogStart:0,fogEnd:30}).alpha,.5),'Linear: half way between Start and End');
 assert.equal(frame([volume({fog:true,fogMode:'linear',fogStart:20,fogEnd:60})]),null,'Linear: the scene is before Start');
 assert.ok(near(fog({fogMode:'linear',fogStart:0,fogEnd:10}).alpha,.94),'never fully opaque');
 assert.ok(near(fog({fogMode:'exponential',fogDensity:.05}).alpha,1-Math.exp(-d*.05)));
 assert.ok(near(fog({fogMode:'exponentialSquared',fogDensity:.05}).alpha,1-Math.exp(-((d*.05)**2))));
 assert.ok(near(fog({fogMode:'exponential',fogDensity:.05,weight:.5}).alpha,.5*(1-Math.exp(-d*.05))),'Weight');
 assert.deepEqual(fog({fogColor:'#ff0000',fogDensity:.05}).color,[1,0,0]);
 // Without falloff: the same veil everywhere.
 const flat=fog({fogDensity:.05});assert.deepEqual(a2d.fogBands2d(flat,600),[[0,flat.alpha],[1,flat.alpha]]);assert.deepEqual(a2d.fogBands2d(null,600),[]);
 // With falloff: whole under the base height, thinner above; world y = 0 is on screen at originY.
 const high=fog({fogDensity:.08,fogHeightFalloff:.5,fogBaseHeight:0}),bands=a2d.fogBands2d(high,600,{zoom:1,originY:300});
 assert.equal(bands.length,13);assert.ok(near(bands.at(-1)[1],high.alpha)&&near(bands[6][1],high.alpha),'whole from the ground line down');
 for(let i=1;i<=6;i++)assert.ok(bands[i-1][1]<bands[i][1],'thinner towards the top');
 assert.ok(near(bands[0][1],high.alpha*Math.exp(-.5*300/64)),'300 units above the ground = 4.7 m');
 // It belongs to the world: when the camera climbs, the fog stays down; zooming out brings more height on screen.
 assert.ok(a2d.fogBands2d(high,600,{zoom:1,originY:900})[6][1]<bands[6][1]);
 assert.ok(a2d.fogBands2d(high,600,{zoom:.5,originY:300})[0][1]<bands[0][1]);
 assert.ok(a2d.fogBands2d(fog({fogDensity:.08,fogHeightFalloff:.5,fogBaseHeight:2}),600,{zoom:1,originY:300})[4][1]>bands[4][1],'a higher base');
 const f=frame([volume({fog:true,fogDensity:.08,fogHeightFalloff:.5})],14,{},{x:0,y:0,zoom:2,originY:120});assert.equal(f.zoom,2);assert.equal(f.originY,120);
});

test('post-processing on the canvas: fog first, then the effects in the order of the 3D stack',()=>withDocument(made=>{
 const run=(entities,hour=14,options={})=>{const r=recorder(),f=frame(entities,hour,options);return {r,f,drawn:a2d.drawAtmosphere2d(r.ctx,page(),800,600,f)}};
 // Fog alone: one veil, no opaque background needed, no filter.
 const veil=run([volume({fog:true,fogDensity:.05})]);assert.ok(veil.drawn);assert.equal(veil.r.calls('fillRect').length,1);assert.ok(!veil.r.sets('globalCompositeOperation').includes('destination-over'));assert.deepEqual(veil.r.sets('filter'),[]);
 const height=run([volume({fog:true,fogDensity:.05,fogHeightFalloff:.4})]);assert.equal(height.r.calls('createLinearGradient').length,1);assert.equal(height.r.calls('createLinearGradient')[0][2].length,13);
 const flash=run([weather({type:'storm'},{_weather:{cloud:0,rain:0,snow:0,fog:0,storm:1,flash:1,strike:0,type:'storm',clock:0}})],14,{playing:true});assert.ok(flash.r.sets('globalCompositeOperation').includes('lighter'));
 // Colour grading: the empty background is filled first (it is part of the picture), then one filter.
 const grey=run([volume({colorAdjustments:true,saturation:-100,contrast:20,postExposure:1,hueShift:90})]);
 assert.equal(grey.r.sets('globalCompositeOperation')[1],'destination-over');assert.equal(grey.r.sets('fillStyle')[0],'rgb(18,26,36)','the colour of the page behind the canvas');
 assert.deepEqual(grey.r.sets('filter'),['brightness(2) contrast(1.2) saturate(0) hue-rotate(90deg)','none']);
 // Exposure alone never goes through a filter: a multiplied grey to darken, a dodge to brighten.
 const dark=run([volume({colorAdjustments:true,postExposure:-1})]);assert.deepEqual(dark.r.sets('filter'),[]);assert.ok(dark.r.sets('globalCompositeOperation').includes('multiply'));assert.ok(dark.r.sets('fillStyle').includes('rgba(128,128,128,1)'),'half the light');
 const bright=run([volume({colorAdjustments:true,postExposure:1})]);assert.deepEqual(bright.r.sets('filter'),[]);assert.ok(bright.r.sets('globalCompositeOperation').includes('color-dodge'));
 // With a Sky the picture is already whole: no background fill.
 const sunny=run([sky(),volume({colorAdjustments:true,saturation:-100})]);assert.ok(!sunny.r.sets('globalCompositeOperation').includes('destination-over'));
 // Color Filter and White Balance: one multiplied colour; warm = less blue.
 const red=run([volume({colorAdjustments:true,colorFilter:'#ff0000'})]);assert.ok(red.r.sets('globalCompositeOperation').includes('multiply'));assert.ok(red.r.sets('fillStyle').includes('rgba(255,0,0,1)'));
 const warm=run([volume({whiteBalance:true,temperature:60})]),tone=/rgba\((\d+),(\d+),(\d+),1\)/.exec(warm.r.sets('fillStyle').find(v=>typeof v==='string'&&v.startsWith('rgba')));
 assert.ok(Number(tone[1])===255&&Number(tone[3])<Number(tone[1])-30,'warm: '+tone[0]);
 // Vignette: multiplied, from white at the centre to the colour at the edge.
 const vignette=run([volume({vignette:true,vignetteIntensity:.6,vignetteColor:'#000000'})]),stops=vignette.r.calls('createRadialGradient')[0][2];
 assert.equal(stops[0][1],'rgba(255,255,255,1)');assert.equal(stops.at(-1)[1],'rgba(102,102,102,1)','40 % of the light left at the edge');
 // Chromatic Aberration: three channels added back, red the widest.
 const chroma=run([volume({chromaticAberration:true,chromaticIntensity:1})]),images=chroma.r.calls('drawImage');
 assert.equal(images.length,3);assert.ok(images[0][1][3]>images[1][1][3]&&images[1][1][3]>images[2][1][3]&&images[2][1][3]===800);assert.ok(near(images[0][1][3],800*1.06));
 // Bloom: bright parts, blurred, added.
 const bloom=run([volume({bloom:true,bloomThreshold:.5,bloomIntensity:1,bloomScatter:.5})]);assert.ok(bloom.r.sets('globalCompositeOperation').includes('lighter'));
 // Worked out at a quarter of the size (200 × 150 for 800 × 600), blurred there (12 px ÷ 4), then stretched back over the picture.
 const small=made.filter(c=>c.width===200&&c.height===150);assert.equal(small.length,2,'two quarter-size layers: bright parts, then their blur');assert.ok(small.some(c=>c.recorder.sets('filter').includes('blur(3px)')));assert.deepEqual(bloom.r.sets('filter'),[],'no filter on the full-size picture');
 const stretched=bloom.r.calls('drawImage').at(-1)[1];assert.deepEqual(stretched.slice(1),[0,0,800,600]);
 const grain=run([volume({filmGrain:true,grainIntensity:.5})]);assert.ok(grain.r.sets('globalCompositeOperation').includes('overlay'));assert.ok(near(grain.r.sets('globalAlpha').at(-1),.2));
 // Order: fog, chromatic aberration, bloom, grade, colour, vignette, grain.
 const all=run([volume({fog:true,fogDensity:.05,chromaticAberration:true,bloom:true,colorAdjustments:true,saturation:-50,colorFilter:'#ff8080',vignette:true,filmGrain:true})]);
 const order=all.r.log.map(e=>e[0]==='set filter'&&/saturate/.test(e[1])?'grade':e[0]==='set imageSmoothingEnabled'?'bloom':e[0]==='set fillStyle'&&e[1]==='#000'?'chroma':e[0]==='set globalCompositeOperation'&&e[1]==='overlay'?'grain':e[0]==='createRadialGradient'?'vignette':e[0]==='set fillStyle'&&e[1]==='rgba(255,128,128,1)'?'colour':e[0]==='set fillStyle'&&/^rgba\(128,128,128/.test(String(e[1]))?'fog':null).filter(Boolean);
 assert.deepEqual(order,['fog','chroma','bloom','grade','colour','vignette','grain']);
 for(const r of [veil.r,grey.r,all.r,chroma.r])assert.equal(r.calls('save').length,r.calls('restore').length,'the state of the canvas is given back');
 // A browser without canvas filters: exposure and desaturation by blending, no crash.
 const plain=recorder();delete plain.ctx.filter;const f=frame([volume({colorAdjustments:true,saturation:-100,postExposure:-1,bloom:true})]);
 assert.equal(a2d.canvasFilters2d(plain.ctx),false);assert.ok(a2d.drawAtmosphere2d(plain.ctx,page(),800,600,f));
 assert.ok(plain.sets('globalCompositeOperation').includes('saturation')&&plain.sets('globalCompositeOperation').includes('multiply'));assert.deepEqual(plain.sets('filter'),[]);
}));

test('two paths for the post-processing: both are timed on the first images and the faster one is kept',()=>{
 // Node has no WebGL: the canvas path is the only one, nothing is measured.
 assert.equal(a2d.post2dPath(),'canvas');assert.equal(a2d.post2dGpuActive(),false);
 // The graphics card must be clearly faster (10 %) to replace the canvas path.
 assert.equal(a2d.pickPost2dPath(2,18),'gpu','a browser where canvas filters are slow');assert.equal(a2d.pickPost2dPath(51,11),'canvas','a machine without graphics card');assert.equal(a2d.pickPost2dPath(5,5.2),'canvas','no clear gain: the reference stays');
 // Sixteen images: two warm-up and six timed on each path.
 assert.deepEqual([0,1,7,8,15].map(a2d.trialPath2d),['gpu','gpu','gpu','canvas','canvas']);
 a2d.resetPost2dTrial();let choice='';for(let i=0;i<16;i++){const path=a2d.trialPath2d(i);choice=a2d.recordPost2dTrial(path,i<2?400:path==='gpu'?3:20);assert.equal(choice,i<15?'':'gpu','decided after the sixteenth image only')}
 assert.equal(a2d.recordPost2dTrial('canvas',999),'gpu','the choice is kept');
 a2d.resetPost2dTrial();for(let i=0;i<16;i++){const path=a2d.trialPath2d(i);choice=a2d.recordPost2dTrial(path,path==='gpu'?(i<2?1:40):(i<10?900:9))}assert.equal(choice,'canvas','warm-up images do not count');
 a2d.resetPost2dTrial();
 const gl=read('js/core/post-2d-gl.js');assert.match(gl,/typeof WebGLRenderingContext==='undefined'\)return null/);assert.ok(read('js/core/player-modules.js').includes('"js/core/post-2d-gl.js"'),'shipped with exported games');
});
