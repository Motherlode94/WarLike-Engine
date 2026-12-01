// Diagnostic page (diagnostic.html): what this browser and this graphics card do with the parts
// of the engine that depend on them. Opened by hand in any browser; it runs by itself and
// writes a report that can be copied. It reads and writes no storage, opens no project and
// asks nothing outside the site: only engine modules are loaded and exercised.
//   · the browser and the graphics card (WebGL renderer, limits, precision);
//   · the GPU passes that stand alone: sky shader, post-processing stack;
//   · the 2D atmosphere on a canvas: pixel values against the formulas, canvas filters;
//   · the game logic of the genre extensions (pure JavaScript);
//   · speed: images per second, cost of the 2D atmosphere pass in bursts;
//   · real pace: the 2D atmosphere of the showcase, one image per display frame on a canvas that is shown,
//     for the engine left to itself and for each of its three post-processing paths;
//   · what each canvas operation costs at the real pace (fills by blend mode, gradients, images, copies, WebGL
//     transfers), then the sky and the fog of the engine, then ways of leaving them to the page;
//   · two still pictures (canvas path, layers of the page) left under the table, to be compared by eye.
import {sunAt} from './js/core/lighting.js';
import {atmosphereFrame,defaultSky,defaultWeather} from './js/core/atmosphere.js';
import {defaultVolume} from './js/core/volume.js';
import {atmosphere2dFrame,skyPlan2d,drawDaylight2d,drawSky2d,drawAtmosphere2d,canvasFilters2d,usePost2dGpu,usePost2dPath,post2dGpuActive,post2dPath,resetPost2dTrial} from './js/core/atmosphere-2d.js';
import {postLayersSupported2d,postLayersContext2d,hidePostLayers2d} from './js/core/post-2d-layers.js';
import {createPost2dGl} from './js/core/post-2d-gl.js';
import {createSkyPass3d} from './js/core/sky-pass-3d.js';
import {createPostStack3d} from './js/core/post-process-3d.js';
import * as sim from './js/core/simulation-factory.js';
import * as royale from './js/core/battle-royale.js';
import * as platformer from './js/core/platformer-action.js';

const results=[];
// status: 'ok', 'fail', or 'info' (a fact about the machine, not a verdict).
const note=(group,name,status,detail='')=>{results.push({group,name,status,detail:String(detail)});return status!=='fail'};
const check=(group,name,run)=>{try{const out=run();return note(group,name,out.ok?'ok':'fail',out.detail)}catch(error){return note(group,name,'fail','erreur : '+(error?.message||error))}};
const round=(v,p=10)=>Math.round(v*p)/p;
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
const close=(a,b,tolerance)=>a.every((v,i)=>Math.abs(v-b[i])<=tolerance);
const show=c=>'['+c.map(v=>Math.round(v)).join(', ')+']';

function environment(){
 const nav=navigator;
 note('Navigateur','Agent','info',nav.userAgent);
 note('Navigateur','Onglet','info',document.visibilityState==='visible'?'au premier plan':'en arrière-plan — les mesures de vitesse ne valent rien : relance la page, onglet affiché');
 note('Navigateur','Écran','info',screen.width+' × '+screen.height+' · densité '+round(devicePixelRatio||1,100)+' · '+(nav.hardwareConcurrency||'?')+' cœurs'+(nav.deviceMemory?' · '+nav.deviceMemory+' Go':''));
}

function gpu(){
 const canvas=document.createElement('canvas');canvas.width=256;canvas.height=160;
 const gl=canvas.getContext('webgl',{antialias:true,preserveDrawingBuffer:true});
 if(!gl){note('Carte graphique','WebGL','fail','aucun contexte WebGL : la vue 3D ne peut pas fonctionner ici');return}
 const info=gl.getExtension('WEBGL_debug_renderer_info'),renderer=String(info?gl.getParameter(info.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)),software=/swiftshader|llvmpipe|software|basic render/i.test(renderer);
 note('Carte graphique','Rendu','info',renderer+(software?' — rendu logiciel, pas une carte graphique':''));
 const high=gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER,gl.HIGH_FLOAT);
 note('Carte graphique','Limites','info','texture '+gl.getParameter(gl.MAX_TEXTURE_SIZE)+' px · précision haute '+(high&&high.precision>0?'oui':'non')+' · WebGL 2 '+(document.createElement('canvas').getContext('webgl2')?'oui':'non'));
 const pixel=(x,y)=>{const d=new Uint8Array(4);gl.readPixels(Math.round(x),Math.round(y),1,1,gl.RGBA,gl.UNSIGNED_BYTE,d);return [d[0],d[1],d[2]]};
 const skyOf=hour=>atmosphereFrame([{id:1,sky:{...defaultSky(),hour}}],sunAt(hour,[]),hour).sky;
 const level={right:[1,0,0],up:[0,1,0],forward:[0,0,-1],fieldOfView:60};
 let pass=null;
 check('Carte graphique','Shader du ciel',()=>{pass=createSkyPass3d(gl);return {ok:!!pass,detail:'compilé et lié'}});
 if(pass){
  check('Carte graphique','Ciel de midi',()=>{gl.viewport(0,0,256,160);gl.clearColor(0,0,0,1);gl.clear(gl.COLOR_BUFFER_BIT);pass.draw(skyOf(12),level,256/160);const top=pixel(128,150),low=pixel(128,84);
   return {ok:top[2]>top[0]+25&&low[0]+low[1]+low[2]>top[0]+top[1]+top[2],detail:'haut '+show(top)+' · horizon '+show(low)+' (attendu : bleu en haut, plus clair à l’horizon)'}});
  check('Carte graphique','Soleil dans le ciel',()=>{const sky=skyOf(12),f=sky.sunDirection,r=[f[2],0,-f[0]],n=Math.hypot(...r)||1,right=r.map(v=>v/n),up=[f[1]*right[2]-f[2]*right[1],f[2]*right[0]-f[0]*right[2],f[0]*right[1]-f[1]*right[0]];
   gl.clear(gl.COLOR_BUFFER_BIT);pass.draw(sky,{right,up:up.map(v=>-v),forward:f,fieldOfView:60},256/160);const c=pixel(128,80);return {ok:c[0]>200&&c[1]>180,detail:'centre '+show(c)+' quand on regarde le soleil (attendu : très clair)'}});
  check('Carte graphique','Ciel de minuit',()=>{gl.clear(gl.COLOR_BUFFER_BIT);pass.draw(skyOf(0),level,256/160);const top=pixel(40,150);return {ok:top[0]+top[1]+top[2]<120,detail:'haut '+show(top)+' (attendu : sombre)'}});
 }
 let stack=null;
 check('Carte graphique','Shaders du post-traitement',()=>{stack=createPostStack3d(gl);return {ok:!!stack,detail:'compilés et liés'}});
 if(stack&&pass){
  const noon=()=>{gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,256,160);gl.clear(gl.COLOR_BUFFER_BIT);pass.draw(skyOf(12),level,256/160)};
  check('Carte graphique','Saturation −100 (pile 3D)',()=>{noon();const before=pixel(128,150);const done=stack.apply({enabled:true,saturation:0},256,160);const c=pixel(128,150),spread=Math.max(...c)-Math.min(...c);
   return {ok:done!==false&&spread<=4&&before[2]-before[0]>25,detail:'avant '+show(before)+' · après '+show(c)+' (attendu : gris)'}});
  check('Carte graphique','Filtre rouge (pile 3D)',()=>{noon();stack.apply({enabled:true,colorFilter:[1,0,0]},256,160);const c=pixel(128,150);return {ok:c[1]<=6&&c[2]<=6&&c[0]>20,detail:'après '+show(c)+' (attendu : rouge seul)'}});
  check('Carte graphique','Vignette (pile 3D)',()=>{noon();const centre=pixel(128,80),corner=pixel(4,156);stack.apply({enabled:true,vignette:1,vignetteSmoothness:.5},256,160);const c2=pixel(128,80),k2=pixel(4,156);const lum=p=>p[0]+p[1]+p[2];
   return {ok:lum(k2)<lum(corner)*.35+12&&Math.abs(lum(c2)-lum(centre))<40,detail:'coin '+show(corner)+' → '+show(k2)+' · centre '+show(centre)+' → '+show(c2)}});
 }
}

function canvas2d(){
 const W=640,H=400,canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;const ctx=canvas.getContext('2d',{willReadFrequently:true});
 const filters=canvasFilters2d(ctx);
 note('Canvas 2D','Filtres du canvas','info',filters?'pris en charge (contraste, teinte, saturation, bloom en 2D)':'absents : en 2D, seules l’exposition et la désaturation du Volume s’appliquent');
 usePost2dGpu(true);const onGpu=post2dGpuActive();note('Canvas 2D','Post-traitement 2D','info',onGpu?'les lignes ci-dessous vérifient le chemin de la carte graphique (une passe WebGL) ; celui du canvas donne la même image':'WebGL absent : les lignes ci-dessous vérifient le chemin du canvas');
 const RED=[224,32,32],GREEN=[32,192,64],WHITE=[255,255,255],GROUND=[138,143,152];
 const scene=()=>{ctx.setTransform(1,0,0,1,0,0);ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';ctx.filter&&(ctx.filter='none');ctx.clearRect(0,0,W,H);
  ctx.fillStyle='rgb(138,143,152)';ctx.fillRect(0,300,W,100);ctx.fillStyle='rgb(224,32,32)';ctx.fillRect(80,220,80,80);ctx.fillStyle='rgb(32,192,64)';ctx.fillRect(240,220,80,80);ctx.fillStyle='rgb(255,255,255)';ctx.fillRect(400,180,90,120)};
 const at=(x,y)=>{const d=ctx.getImageData(x,y,1,1).data;return [d[0],d[1],d[2],d[3]]};
 const view={x:W/2,y:H/2,zoom:1,originY:0};let id=1;
 const thing=extra=>({id:id++,name:'t',type:'object',x:-9000,y:-9000,w:64,h:64,visible:false,...extra});
 const render=(entities,hour=14)=>{scene();const frame=atmosphere2dFrame(entities,view,hour);if(frame){drawDaylight2d(ctx,W,H,frame);drawSky2d(ctx,canvas,W,H,frame);drawAtmosphere2d(ctx,canvas,W,H,frame)}return frame};
 check('Canvas 2D','Scène sans composant',()=>{const frame=render([]);const r=at(120,260).slice(0,3),empty=at(30,60);return {ok:frame===null&&close(r,RED,1)&&empty[3]===0,detail:'rouge '+show(r)+' · fond transparent : '+(empty[3]===0?'oui':'non')+' (rien n’est ajouté)'}});
 check('Canvas 2D','Saturation −100',()=>{render([thing({volume:{...defaultVolume(),colorAdjustments:true,saturation:-100}})]);const r=at(120,260),g=at(280,260),spread=Math.max(Math.max(...r.slice(0,3))-Math.min(...r.slice(0,3)),Math.max(...g.slice(0,3))-Math.min(...g.slice(0,3)));
  return {ok:spread<=4,detail:'rouge → '+show(r.slice(0,3))+' · vert → '+show(g.slice(0,3))+' (attendu : gris)'}});
 check('Canvas 2D','Filtre de couleur rouge',()=>{render([thing({volume:{...defaultVolume(),colorAdjustments:true,colorFilter:'#ff0000'}})]);const g=at(280,260).slice(0,3),w=at(440,240).slice(0,3);return {ok:close(g,[32,0,0],4)&&close(w,[255,0,0],4),detail:'vert → '+show(g)+' · blanc → '+show(w)+' (attendu [32, 0, 0] et [255, 0, 0])'}});
 if(filters){
  check('Canvas 2D','Exposition −2 et teinte +120°',()=>{render([thing({volume:{...defaultVolume(),colorAdjustments:true,postExposure:-2}})]);const dark=at(120,260).slice(0,3);render([thing({volume:{...defaultVolume(),colorAdjustments:true,hueShift:120}})]);const hue=at(120,260).slice(0,3);
   return {ok:close(dark,[56,8,8],4)&&hue[1]>hue[0]+60,detail:'rouge à −2 EV → '+show(dark)+' (attendu [56, 8, 8]) · rouge tourné → '+show(hue)+' (attendu : vert)'}});
  check('Canvas 2D','Bloom',()=>{render([]);const before=at(394,240);render([thing({volume:{...defaultVolume(),bloom:true,bloomThreshold:.5,bloomIntensity:2,bloomScatter:.7}})]);const after=at(394,240).slice(0,3);
   return {ok:after[0]+after[1]+after[2]>before[0]+before[1]+before[2]+30,detail:'à côté du bloc blanc : '+show(before.slice(0,3))+' → '+show(after)+' (attendu : plus clair)'}});
 }
 check('Canvas 2D','Brouillard (trois modes d’Unity à 15 m)',()=>{const fog=[255,0,0],read=values=>{render([thing({volume:{...defaultVolume(),fog:true,fogColor:'#ff0000',...values}})]);return at(280,260).slice(0,3)};
  const e=read({fogMode:'exponential',fogDensity:.1}),l=read({fogMode:'linear',fogStart:0,fogEnd:30}),q=read({fogMode:'exponentialSquared',fogDensity:.1});
  return {ok:close(e,mix(GREEN,fog,1-Math.exp(-1.5)),6)&&close(l,mix(GREEN,fog,.5),6)&&close(q,mix(GREEN,fog,1-Math.exp(-2.25)),6),detail:'exponentiel '+show(e)+' / '+show(mix(GREEN,fog,1-Math.exp(-1.5)))+' · linéaire '+show(l)+' / '+show(mix(GREEN,fog,.5))+' · carré '+show(q)+' / '+show(mix(GREEN,fog,1-Math.exp(-2.25)))}});
 check('Canvas 2D','Vignette',()=>{render([thing({volume:{...defaultVolume(),vignette:true,vignetteIntensity:1,vignetteSmoothness:.5}})]);const corner=at(6,394).slice(0,3),centre=at(280,260).slice(0,3);
  return {ok:corner[0]+corner[1]+corner[2]<60&&close(centre,GREEN,4),detail:'coin du sol '+show(GROUND)+' → '+show(corner)+' · centre '+show(centre)+' (inchangé attendu)'}});
 check('Canvas 2D','Ciel de midi derrière la scène',()=>{const frame=render([thing({sky:{...defaultSky(),hour:12}})],12),plan=skyPlan2d(frame,W,H),top=at(30,10).slice(0,3),sun=at(Math.round(plan.sun.x),Math.round(plan.sun.y)).slice(0,3),r=at(120,260).slice(0,3),w=at(440,240).slice(0,3);
  return {ok:top[2]>top[0]+40&&sun[0]>200&&close(r,RED,2)&&close(w,WHITE,2),detail:'ciel '+show(top)+' · soleil '+show(sun)+' · rouge '+show(r)+' et blanc '+show(w)+' intacts'}});
 check('Canvas 2D','Nuit : ciel sombre, lune, voile sur la scène',()=>{const frame=render([thing({sky:{...defaultSky(),hour:0}})],0),plan=skyPlan2d(frame,W,H),top=at(30,10).slice(0,3),moon=at(Math.round(plan.moon.x),Math.round(plan.moon.y)).slice(0,3),r=at(120,260).slice(0,3),expected=mix(RED,[5.1,11.5,35.7],.66);
  return {ok:top[0]+top[1]+top[2]<75&&moon[0]>180&&close(r,expected,6),detail:'ciel '+show(top)+' · lune '+show(moon)+' · rouge '+show(r)+' / '+show(expected)}});
 check('Canvas 2D','Météo : nuages et brouillard',()=>{render([thing({weather:{...defaultWeather(),type:'cloudy',intensity:1}})]);const r=at(120,260).slice(0,3),expected=mix(RED,[102,112.2,127.5],.36);render([thing({weather:{...defaultWeather(),type:'fog',intensity:.6}})]);const g=at(280,260).slice(0,3);
  return {ok:close(r,expected,6)&&g[1]<GREEN[1]-20,detail:'rouge sous les nuages '+show(r)+' / '+show(expected)+' · vert dans le brouillard '+show(g)}});
 // Cost of one whole 2D atmosphere pass (sky, veil, fog, grade, vignette) on a 1280 × 720 canvas.
 const big=document.createElement('canvas');big.width=1280;big.height=720;const bctx=big.getContext('2d'),heavy=[thing({sky:{...defaultSky(),hour:19}}),thing({volume:{...defaultVolume(),colorAdjustments:true,saturation:20,contrast:10,vignette:true,fog:true,fogDensity:.03,fogHeightFalloff:.4}})];
 const whole=()=>{for(let i=0;i<20;i++){bctx.clearRect(0,0,1280,720);bctx.fillStyle='#8a8f98';bctx.fillRect(0,500,1280,220);const frame=atmosphere2dFrame(heavy,{x:640,y:360,zoom:1,originY:0},19+i*.01);drawDaylight2d(bctx,1280,720,frame);drawSky2d(bctx,big,1280,720,frame);drawAtmosphere2d(bctx,big,1280,720,frame)}bctx.getImageData(0,0,1,1)};
 // Outside a game the engine keeps the canvas path (the reference).
 usePost2dGpu('auto');resetPost2dTrial();whole();
 const started=performance.now();whole();const each=(performance.now()-started)/20;note('Vitesse','En rafale, sans affichage · atmosphère 2D en 1280 × 720','info',round(each,10)+' ms par image'+(each>12?' — lourd pour 60 images par seconde':''));
 // The same canvas, one effect at a time: where the time goes in this browser.
 const cost=(label,entities,hourOf=()=>14)=>{try{const t0=performance.now(),runs=12;for(let i=0;i<runs;i++){bctx.setTransform(1,0,0,1,0,0);bctx.globalAlpha=1;bctx.globalCompositeOperation='source-over';bctx.clearRect(0,0,1280,720);bctx.fillStyle='#8a8f98';bctx.fillRect(0,500,1280,220);bctx.fillStyle='#ffffff';bctx.fillRect(600,380,90,120);const hour=hourOf(i),frame=atmosphere2dFrame(entities,{x:640,y:360,zoom:1,originY:0},hour);if(frame){drawDaylight2d(bctx,1280,720,frame);drawSky2d(bctx,big,1280,720,frame);drawAtmosphere2d(bctx,big,1280,720,frame)}}bctx.getImageData(0,0,1,1);return label+' '+round((performance.now()-t0)/runs,10)}catch(error){return label+' erreur'}};
 const vol=values=>[thing({volume:{...defaultVolume(),...values}})];
 // The whole stack of a Volume (grade, colour, vignette, bloom, grain), both ways.
 const stack=vol({colorAdjustments:true,saturation:20,contrast:10,colorFilter:'#ffe8d0',vignette:true,bloom:true,filmGrain:true});
 if(onGpu){usePost2dGpu(true);cost('',stack);const gpu=cost('carte graphique',stack);usePost2dGpu(false);cost('',stack);const cpu=cost('canvas',stack);
  usePost2dGpu('auto');
  note('Vitesse','En rafale, sans affichage · pile de post-traitement 2D (ms par image)','info',gpu+' · '+cpu+' (le choix du moteur se fait sur la cadence réelle, plus bas)')}
 else usePost2dGpu('auto');
 note('Vitesse','En rafale, sans affichage · détail par effet (ms par image)','info',[cost('scène seule',[]),cost('ciel, horloge qui tourne',[thing({sky:{...defaultSky(),hour:10}})],i=>10+i*.004),cost('ciel et voile de nuit',[thing({sky:{...defaultSky(),hour:0}})],i=>i*.004),cost('brouillard avec hauteur',vol({fog:true,fogDensity:.05,fogHeightFalloff:.4})),cost('exposition seule',vol({colorAdjustments:true,postExposure:-.5})),cost('étalonnage par filtres',vol({colorAdjustments:true,saturation:20,contrast:10})),cost('filtre de couleur',vol({colorAdjustments:true,colorFilter:'#ffd0a0'})),cost('vignette',vol({vignette:true})),cost('bloom',vol({bloom:true})),cost('grain',vol({filmGrain:true})),cost('aberration chromatique',vol({chromaticAberration:true}))].join(' · '));
}

function logic(){
 check('Jeu','Simulation : la chaîne du kit atteint l’objectif',()=>{sim.resetSimulationFactory();const m=(id,name,c)=>({id,name,color:'#888888',simMachine:{...sim.defaultSimMachine(),...c}}),scene=[{id:1,name:'Entrepôt',simStock:sim.defaultSimStock()},m(2,'Mine',{}),m(3,'Fonderie',{input:'minerai',inputAmount:2,output:'lingot',cycleTime:4}),m(4,'Outils',{input:'lingot',inputAmount:2,output:'outil',cycleTime:5}),{id:5,name:'Vente',simMarket:sim.defaultSimMarket()}];
  let won=0,repairs=0,t=0;for(;t<600&&!won;t+=.1){sim.updateSimulationFactory(.1,{playing:true,entities:scene},{globals:{},setPhase:()=>{won=1}});for(const o of scene)if(o.simMachine&&sim.machineStatus(o)==='panne'&&sim.simRepair(o,scene))repairs++}
  sim.resetSimulationFactory();return {ok:won===1&&repairs>=1,detail:'objectif atteint en '+Math.round(t)+' s de jeu, '+repairs+' réparation(s)'}});
 check('Jeu','Battle Royale : la zone attend puis rétrécit',()=>{const c={startRadius:40,endRadius:10,waitTime:10,shrinkTime:5,phases:3},a=royale.zoneAt(c,0).radius,b=royale.zoneAt(c,12.5).radius,d=royale.zoneAt(c,99).radius;return {ok:a===40&&Math.abs(b-35)<1e-6&&d===10,detail:'40 m → '+b+' m → '+d+' m'}});
 check('Jeu','Plateforme : un saut sur la tête, pas un contact de côté',()=>{const enemy={x:100,y:170,w:40,h:30};return {ok:platformer.isStomp({x:105,y:140,w:30,h:40},300,enemy)&&!platformer.isStomp({x:105,y:165,w:30,h:40},300,enemy),detail:'règle du saut respectée'}});
}

// Real pace. The burst timings above chain images that are never shown, then read one pixel back: that is
// not what a game does. Here a canvas is shown on the page, one image is drawn per display frame and
// nothing is read back; the pace reached is counted — first for the engine left to itself (as in a game it
// compares its paths on the real pace, then keeps one), then for each of its three paths.
const pace=(draw,{warm=400,span=1100,ready=null,patience=9000}={})=>new Promise(resolve=>{
 let first=0,from=0,last=0,count=0,work=0,worst=0,n=0,done=false;
 const end=out=>{if(done)return;done=true;clearTimeout(guard);resolve(out)};
 const guard=setTimeout(()=>end(count?{fps:count/((last-from)/1000),work:work/(count+1),worst}:{error:'aucune image affichée'}),patience+8000);
 const tick=now=>{
  if(done)return;if(!first)first=now;
  const started=performance.now();try{draw(n++)}catch(error){end({error:error?.message||String(error)});return}
  const spent=performance.now()-started;
  // Counted once the warm-up is over and, when asked, once the engine has settled (or patience is spent).
  if(now-first>=warm&&(!ready||from||ready()||now-first>=patience)){
   if(!from)from=now;else{count++;worst=Math.max(worst,now-last)}
   work+=spent;last=now;
   if(now-from>=span&&count>0){end({fps:count/((now-from)/1000),work:work/(count+1),worst});return}
  }
  requestAnimationFrame(tick)};
 requestAnimationFrame(tick)});
const thing2d=()=>{let id=1;return extra=>({id:id++,name:'t',type:'object',x:-9000,y:-9000,w:64,h:64,visible:false,...extra})};
// The atmosphere of the 2D showcase: a sky whose hour moves, clouds, a Global Volume (fog, bloom, grade, vignette).
const showcaseAir=()=>{const thing=thing2d();
 return [thing({sky:{...defaultSky(),hour:15.6}}),thing({weather:{...defaultWeather(),type:'cloudy',intensity:.6}}),thing({volume:{...defaultVolume(),bloom:true,bloomThreshold:.9,bloomIntensity:.3,bloomScatter:.5,colorAdjustments:true,contrast:8,saturation:14,vignette:true,vignetteIntensity:.22,vignetteSmoothness:.45,fog:true,fogMode:'exponential',fogColor:'#c3d0de',fogDensity:.022,fogBaseHeight:-7.8,fogHeightFalloff:.7}})]};
// A game canvas in a box of its own, and one image of a game on it, drawn as the renderer does: scene, veils,
// sky, fog and post-processing, then the interface — on the canvas of the layers when they show this image.
function stage2d(W,H,style){
 const box=document.createElement('div');box.style.cssText='position:relative;aspect-ratio:16/9;isolation:isolate;overflow:hidden;background:#121a24;'+style;
 const c=document.createElement('canvas');c.width=W;c.height=H;c.style.cssText='position:absolute;left:0;top:0;width:100%;height:100%';box.append(c);
 return {box,c,g:c.getContext('2d'),W,H};
}
function image2d(stage,entities,n,hour){
 const {g,c,W,H}=stage,view={x:W/2,y:H/2,zoom:1,originY:0},ground=Math.round(H*.7);
 g.setTransform(1,0,0,1,0,0);g.globalAlpha=1;g.globalCompositeOperation='source-over';g.clearRect(0,0,W,H);
 g.fillStyle='#8a8f98';g.fillRect(0,ground,W,H-ground);g.fillStyle='#ffffff';g.fillRect(W*.12+(n*5)%(W*.7),ground-H*.17,W*.07,H*.17);g.fillStyle='#e02020';g.fillRect(W*.77,ground-H*.085,W*.047,H*.085);g.fillStyle='#20c040';g.fillRect(W*.6,ground-H*.085,W*.047,H*.085);
 const frame=atmosphere2dFrame(entities,view,hour,{playing:true});
 if(frame){drawDaylight2d(g,W,H,frame);drawSky2d(g,c,W,H,frame);drawAtmosphere2d(g,c,W,H,frame,{layers:true})}
 const over=postLayersContext2d(c,g)||g;over.setTransform(1,0,0,1,0,0);over.globalAlpha=1;over.globalCompositeOperation='source-over';
 over.fillStyle='#101b28dd';over.fillRect(W*.0125,H*.022,W*.2,H*.085);over.fillStyle='#ffffff';over.font='600 '+Math.round(H*.03)+'px sans-serif';over.fillText('Vie 100 · Pièces 12',W*.022,H*.075);
}
const PATHS={canvas:'canvas',gpu:'carte graphique puis recopie',layers:'calques de la page'};
async function cadence(root){
 const status=root?.querySelector('p'),stage=stage2d(1280,720,'width:100%;margin:10px 0'),entities=showcaseAir();(root||document.body).append(stage.box);
 const draw=n=>image2d(stage,entities,n,15.6+n*.0013);
 const line=(name,r,extra='')=>note('Cadence',name,'info',r.error?'erreur : '+r.error:Math.round(r.fps)+' images par seconde · '+round(r.work,10)+' ms de script par image · plus long écart '+Math.round(r.worst)+' ms'+extra);
 let step=0;
 const run=async(name,what,{before,options,extra}={})=>{step++;if(status)status.textContent='Mesure de la cadence '+step+' sur 6… garde cet onglet affiché.';try{before?.();const r=await pace(what,options);line(name,r,r.error||!extra?'':extra())}catch(error){note('Cadence',name,'info','erreur : '+(error?.message||error))}finally{hidePostLayers2d(stage.c)}};
 note('Cadence','Méthode','info','un canvas de 1280 × 720 affiché dans la page, une image par rafraîchissement de l’écran, jamais relu : la situation d’un jeu');
 try{
  await run('Scène seule (repère : la cadence de l’écran)',n=>image2d(stage,[],n,12));
  await run('Atmosphère de la vitrine 2D, comme en jeu',draw,{before:()=>{usePost2dPath('auto');resetPost2dTrial()},options:{ready:()=>post2dPath()!==''},extra:()=>' · chemin gardé par le moteur après comparaison : '+(PATHS[post2dPath()]||'comparaison inachevée')});
  await run('Même atmosphère, chemin canvas',draw,{before:()=>usePost2dPath('canvas')});
  usePost2dPath('gpu');
  if(post2dGpuActive())await run('Même atmosphère, carte graphique puis recopie dans le canvas',draw);
  else{step++;note('Cadence','Même atmosphère, carte graphique puis recopie dans le canvas','info','WebGL absent')}
  if(postLayersSupported2d(stage.c)){
   await run('Même atmosphère, calques de la page',draw,{before:()=>usePost2dPath('layers')});
   // The glow of Bloom is the only part of that path that goes through WebGL: without it, what the page does alone.
   const plain=entities.map(o=>o.volume?{...o,volume:{...o.volume,bloom:false}}:o);
   await run('Même atmosphère sans bloom, calques de la page',n=>image2d(stage,plain,n,15.6+n*.0013),{before:()=>usePost2dPath('layers')});
  }else{step+=2;note('Cadence','Même atmosphère, calques de la page','info','non pris en charge par ce navigateur')}
 }finally{usePost2dPath('auto');resetPost2dTrial();stage.box.remove();if(status)status.textContent='Vérification en cours… garde cet onglet affiché.'}
}
// What each canvas operation costs in this browser, at the real pace. A browser keeps some operations on the
// graphics card and does the others on the processor, reading the canvas back — which ones is not written
// anywhere and differs from one browser to the next. So each operation is drawn once per image, over the same
// small scene, on a canvas of its own that is shown and never read back, and the pace reached is counted.
// Then the same for the sky and the fog of the engine, and for ways of leaving them to the page.
async function operations(root){
 const status=root?.querySelector('p'),W=1280,H=720,fill='position:absolute;left:0;top:0;width:100%;height:100%';
 const host=document.createElement('div');host.style.cssText='position:relative;width:100%;aspect-ratio:16/9;isolation:isolate;overflow:hidden;background:#121a24;margin:10px 0';(root||document.body).append(host);
 const fresh=()=>{host.replaceChildren();host.style.background='#121a24';const c=document.createElement('canvas');c.width=W;c.height=H;c.style.cssText=fill;host.append(c);return {c,g:c.getContext('2d'),host}};
 const off=(w,h,paint)=>{const c=document.createElement('canvas');c.width=w;c.height=h;paint?.(c.getContext('2d'),w,h);return c};
 const base=(g,n)=>{g.setTransform(1,0,0,1,0,0);g.globalAlpha=1;g.globalCompositeOperation='source-over';g.clearRect(0,0,W,H);g.fillStyle='#8a8f98';g.fillRect(0,500,W,220);g.fillStyle='#ffffff';g.fillRect(160+(n*5)%900,380,90,120);g.fillStyle='#e02020';g.fillRect(980,440,60,60)};
 const sky=(g,w,h)=>{const gradient=g.createLinearGradient(0,0,0,h);gradient.addColorStop(0,'#1c3a78');gradient.addColorStop(1,'#9fb8d8');g.fillStyle=gradient;g.fillRect(0,0,w,h)};
 const mist=(g,w,h)=>{const gradient=g.createLinearGradient(0,0,0,h);gradient.addColorStop(0,'rgba(195,208,222,0)');gradient.addColorStop(1,'rgba(195,208,222,.6)');g.fillStyle=gradient;g.fillRect(0,0,w,h)};
 const halo=(g,w)=>{const gradient=g.createRadialGradient(w/2,w/2,10,w/2,w/2,w/2);gradient.addColorStop(0,'rgba(255,240,200,.6)');gradient.addColorStop(1,'rgba(255,240,200,0)');g.fillStyle=gradient;g.fillRect(0,0,w,w)};
 const plain=(g,op)=>{g.globalCompositeOperation=op;g.fillStyle='rgba(20,30,80,.3)';g.fillRect(0,0,W,H);g.globalCompositeOperation='source-over'};
 const webgl=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;const gl=c.getContext('webgl',{alpha:false,antialias:false,depth:false,stencil:false});if(!gl)throw Error('WebGL absent');const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);return {c,gl}};
 const thing=thing2d(),air=(stage,entities,hourOf)=>n=>{const frame=atmosphere2dFrame(entities,{x:640,y:360,zoom:1,originY:0},hourOf(n));if(frame){drawDaylight2d(stage.g,W,H,frame);drawSky2d(stage.g,stage.c,W,H,frame);drawAtmosphere2d(stage.g,stage.c,W,H,frame)}};
 const glowPost={bloomThreshold:.6,bloomScatter:.5,bloomTint:[1,1,1]};
 // name, then what prepares the operation on a fresh stage and returns what is drawn at each image (after the scene).
 const groups=[
  ['Aplats plein écran, par fondu',[
   ['source-over',s=>()=>plain(s.g,'source-over')],['source-atop',s=>()=>plain(s.g,'source-atop')],['destination-over',s=>()=>plain(s.g,'destination-over')],['lighter',s=>()=>plain(s.g,'lighter')],['multiply',s=>()=>plain(s.g,'multiply')]]],
  ['Dégradés et formes',[
   ['dégradé linéaire plein écran',s=>()=>mist(s.g,W,H)],['dégradé radial de 352 px',s=>()=>{s.g.save();s.g.translate(700,150);halo(s.g,352);s.g.restore()}],['disque de 50 px',s=>()=>{s.g.fillStyle='#ffe9b0';s.g.beginPath();s.g.arc(880,180,50,0,Math.PI*2);s.g.fill()}]]],
  ['Images dessinées dans le canvas',[
   ['canvas hors page 1280 × 720',s=>{const src=off(W,H,mist);return()=>s.g.drawImage(src,0,0)}],
   ['canvas hors page 4 × 720 étiré',s=>{const src=off(4,H,mist);return()=>s.g.drawImage(src,0,0,4,H,0,0,W,H)}],
   ['canvas hors page 352 × 352',s=>{const src=off(352,352,halo);return n=>s.g.drawImage(src,500+n%200,60)}],
   ['canvas hors page 4 × 720 repeint à chaque image puis étiré',s=>{const src=off(4,H),sg=src.getContext('2d');return()=>{sg.clearRect(0,0,4,H);mist(sg,4,H);s.g.drawImage(src,0,0,4,H,0,0,W,H)}}],
   ['canvas hors page 1280 × 720 en destination-over',s=>{const src=off(W,H,sky);return()=>{s.g.globalCompositeOperation='destination-over';s.g.drawImage(src,0,0);s.g.globalCompositeOperation='source-over'}}],
   ['ImageBitmap 1280 × 720',async s=>{const src=await createImageBitmap(off(W,H,mist));return()=>s.g.drawImage(src,0,0)}],
   ['ImageBitmap 4 × 720 étirée',async s=>{const src=await createImageBitmap(off(4,H,mist));return()=>s.g.drawImage(src,0,0,4,H,0,0,W,H)}],
   ['ImageBitmap 1280 × 720 en destination-over',async s=>{const src=await createImageBitmap(off(W,H,sky));return()=>{s.g.globalCompositeOperation='destination-over';s.g.drawImage(src,0,0);s.g.globalCompositeOperation='source-over'}}]]],
  ['Copies depuis le canvas',[
   ['vers un canvas hors page 1280 × 720',s=>{const dst=off(W,H),dg=dst.getContext('2d');return()=>{dg.clearRect(0,0,W,H);dg.drawImage(s.c,0,0)}}],
   ['vers un canvas hors page 320 × 180',s=>{const dst=off(320,180),dg=dst.getContext('2d');return()=>{dg.clearRect(0,0,320,180);dg.drawImage(s.c,0,0,320,180)}}],
   ['mise de côté puis retour (le ciel actuel du moteur)',s=>{const dst=off(W,H),dg=dst.getContext('2d');return()=>{dg.clearRect(0,0,W,H);dg.drawImage(s.c,0,0);s.g.clearRect(0,0,W,H);s.g.fillStyle='#1c3a78';s.g.fillRect(0,0,W,H);s.g.drawImage(dst,0,0)}}],
   ['filtre du canvas (contrast) sur une copie',s=>{const dst=off(W,H),dg=dst.getContext('2d');return()=>{dg.clearRect(0,0,W,H);dg.drawImage(s.c,0,0);s.g.filter='contrast(1.2)';s.g.drawImage(dst,0,0);s.g.filter='none'}}]]],
  ['Transferts avec WebGL',[
   ['canvas 1280 × 720 vers une texture',s=>{const {gl}=webgl(16,16);return()=>{gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,s.c);gl.flush()}}],
   ['canvas hors page 320 × 180 vers une texture',s=>{const {gl}=webgl(16,16),src=off(320,180),sg=src.getContext('2d');return n=>{sg.fillStyle=n%2?'#405060':'#506070';sg.fillRect(0,0,320,180);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,src);gl.flush()}}],
   ['canvas WebGL 320 × 180 dessiné dans le canvas (étiré, lighter)',s=>{const {c,gl}=webgl(320,180);return n=>{gl.clearColor(.1,.08+(n%2)*.02,.05,1);gl.clear(gl.COLOR_BUFFER_BIT);s.g.globalCompositeOperation='lighter';s.g.globalAlpha=.5;s.g.drawImage(c,0,0,W,H);s.g.globalAlpha=1;s.g.globalCompositeOperation='source-over'}}],
   ['canvas WebGL 1280 × 720 dessiné dans le canvas',s=>{const {c,gl}=webgl(W,H);return n=>{gl.clearColor(.1,.08+(n%2)*.02,.05,1);gl.clear(gl.COLOR_BUFFER_BIT);s.g.globalAlpha=.3;s.g.drawImage(c,0,0);s.g.globalAlpha=1}}]]],
  ['Ciel et brouillard du moteur',[
   ['ciel, heure qui tourne',s=>air(s,[thing({sky:{...defaultSky(),hour:15.6}})],n=>15.6+n*.0013)],
   ['ciel, heure fixe',s=>air(s,[thing({sky:{...defaultSky(),hour:15.6}})],()=>15.6)],
   ['ciel de nuit (étoiles, lune, voile)',s=>air(s,[thing({sky:{...defaultSky(),hour:0}})],()=>0)],
   ['voile des nuages seul',s=>air(s,[thing({weather:{...defaultWeather(),type:'cloudy',intensity:.6}})],()=>14)],
   ['brouillard avec hauteur',s=>air(s,[thing({volume:{...defaultVolume(),fog:true,fogDensity:.05,fogHeightFalloff:.4}})],()=>14)],
   ['brouillard uniforme',s=>air(s,[thing({volume:{...defaultVolume(),fog:true,fogDensity:.05}})],()=>14)]]],
  ['Laissé à la page (rien de plus dans le canvas)',[
   ['ciel et brouillard en dégradés CSS, étalonnage et vignette en calques',s=>{const fog=document.createElement('div');fog.style.cssText=fill+';pointer-events:none;background:linear-gradient(rgba(195,208,222,0),rgba(195,208,222,.6))';const dark=document.createElement('div');dark.style.cssText=fill+';pointer-events:none;mix-blend-mode:multiply;background:radial-gradient(ellipse 56.569% 56.569% at 50% 50%,#fff 40%,#666 100%)';s.host.append(fog,dark);s.c.style.filter='contrast(1.08) saturate(1.14)';return n=>{const v=120+n%60;s.host.style.background='linear-gradient(rgb(28,58,'+v+'),rgb(159,184,216))'}}],
   ['bloom par un filtre SVG sur le canvas (seuil, flou, addition)',s=>{const holder=document.createElement('div');holder.innerHTML='<svg width="0" height="0" style="position:absolute" aria-hidden="true"><filter id="warlikeBloomTrial" color-interpolation-filters="sRGB" x="0" y="0" width="100%" height="100%"><feComponentTransfer in="SourceGraphic" result="bright"><feFuncR type="linear" slope="2.5" intercept="-1.5"/><feFuncG type="linear" slope="2.5" intercept="-1.5"/><feFuncB type="linear" slope="2.5" intercept="-1.5"/></feComponentTransfer><feGaussianBlur in="bright" stdDeviation="12" result="glow"/><feComposite in="SourceGraphic" in2="glow" operator="arithmetic" k1="0" k2="1" k3="0.5" k4="0"/></filter></svg>';s.host.append(holder);s.c.style.filter='url(#warlikeBloomTrial)';return()=>{}}],
   ['bloom en calque : canvas réduit à 320 × 180, flou WebGL, calque affiché',s=>{const own=createPost2dGl();if(!own)throw Error('WebGL absent');const small=off(320,180),sg=small.getContext('2d');own.canvas.style.cssText=fill+';pointer-events:none;mix-blend-mode:plus-lighter;opacity:.5';s.host.append(own.canvas);return()=>{sg.clearRect(0,0,320,180);sg.drawImage(s.c,0,0,320,180);own.glow(small,glowPost,{dpr:1})}}],
   ['bloom en calque : canvas entier envoyé à WebGL, calque affiché',s=>{const own=createPost2dGl();if(!own)throw Error('WebGL absent');own.canvas.style.cssText=fill+';pointer-events:none;mix-blend-mode:plus-lighter;opacity:.5';s.host.append(own.canvas);return()=>{own.glow(s.c,glowPost,{dpr:4})}}]]]
 ];
 const total=groups.reduce((sum,group)=>sum+group[1].length,0);let step=0;
 note('Opérations','Méthode','info','chaque opération une fois par image, par-dessus la même petite scène, sur un canvas neuf de '+W+' × '+H+' affiché et jamais relu. Résultat : images par seconde / ms de script par image');
 try{
  {const s=fresh(),r=await pace(n=>base(s.g,n),{warm:250,span:500});note('Opérations','Repère : la scène seule','info',r.error?'erreur : '+r.error:Math.round(r.fps)+' / '+round(r.work,10))}
  for(const [group,list] of groups){
   const out=[];
   for(const [name,make] of list){
    step++;if(status)status.textContent='Mesure des opérations '+step+' sur '+total+'… garde cet onglet affiché.';
    try{const s=fresh(),draw=await make(s),r=await pace(n=>{base(s.g,n);draw(n)},{warm:250,span:500});out.push(name+' '+(r.error?'erreur ('+r.error+')':Math.round(r.fps)+' / '+round(r.work,10)))}catch(error){out.push(name+' erreur ('+(error?.message||error)+')')}
   }
   note('Opérations',group,'info',out.join(' · '));
  }
 }finally{host.remove();if(status)status.textContent='Vérification en cours… garde cet onglet affiché.'}
}

// Two still pictures under the table, to be compared by eye: the same image of a game on the canvas path and on
// the layers of the page. A page cannot read back what its compositor shows, so this last check is the reader's.
function preview(root){
 if(!root||!postLayersSupported2d(root))return;
 const thing=thing2d(),entities=[thing({sky:{...defaultSky(),hour:16.5}}),thing({volume:{...defaultVolume(),colorAdjustments:true,saturation:-35,contrast:20,postExposure:.2,colorFilter:'#ffd9b0',vignette:true,vignetteIntensity:.55,bloom:true,bloomThreshold:.6,bloomIntensity:.8}})];
 const section=document.createElement('section');section.id='preview';section.innerHTML='<h2 style="font-size:16px;margin:18px 0 4px">Aperçu à comparer à l’œil</h2><p style="margin:0 0 8px;opacity:.8">La même image d’un jeu par les deux chemins : à gauche le chemin canvas, à droite les calques de la page. Elles doivent être identiques, cadre de l’interface compris (il ne doit pas être assombri par la vignette).</p><div style="display:flex;gap:12px"></div>';
 const row=section.lastElementChild,stages=['canvas','layers'].map(path=>{const stage=stage2d(640,360,'flex:1;min-width:0');stage.path=path;stage.box.dataset.preview=path;row.append(stage.box);return stage});
 root.append(section);
 // As in a game, one pixel of the canvas for one pixel of the screen (a canvas stretched by the page would blur its edges).
 const paint=()=>{try{const dpr=Math.min(2,devicePixelRatio||1);for(const stage of stages){hidePostLayers2d(stage.c);const w=Math.max(160,Math.round(stage.box.clientWidth*dpr)),h=Math.max(90,Math.round(stage.box.clientHeight*dpr));if(stage.c.width!==w||stage.c.height!==h){stage.c.width=stage.W=w;stage.c.height=stage.H=h}usePost2dPath(stage.path);image2d(stage,entities,40,16.5)}}catch{}finally{usePost2dPath('auto')}};
 paint();addEventListener('resize',paint);
}

const frames=()=>new Promise(resolve=>{let count=0;const start=performance.now(),tick=now=>{count++;if(now-start<1000&&count<400)requestAnimationFrame(tick);else resolve(count/((now-start)/1000))};requestAnimationFrame(tick)});

function render(root,verdict){
 const rows=results.map(r=>'<tr class="'+r.status+'"><td>'+r.group+'</td><td>'+r.name+'</td><td>'+(r.status==='ok'?'✔ bon':r.status==='fail'?'✘ écart':'·')+'</td><td></td></tr>').join('');
 root.innerHTML='<p class="verdict '+(verdict.failed?'fail':'ok')+'"></p><p><button type="button" id="copy">Copier le rapport</button> <span id="copied" hidden>Copié.</span></p><table><thead><tr><th>Partie</th><th>Vérification</th><th>Résultat</th><th>Détail</th></tr></thead><tbody>'+rows+'</tbody></table><textarea id="report" readonly rows="14"></textarea>';
 root.querySelector('.verdict').textContent=verdict.text;[...root.querySelectorAll('tbody tr')].forEach((row,i)=>{row.lastElementChild.textContent=results[i].detail});
 const text=['Diagnostic WarLike Engine — '+new Date().toISOString(),verdict.text,...results.map(r=>(r.status==='ok'?'[bon]   ':r.status==='fail'?'[ÉCART] ':'[info]  ')+r.group+' · '+r.name+(r.detail?' : '+r.detail:''))].join('\n');
 const area=root.querySelector('#report');area.value=text;
 root.querySelector('#copy').addEventListener('click',async()=>{try{await navigator.clipboard.writeText(text)}catch{area.select();try{document.execCommand('copy')}catch{}}root.querySelector('#copied').hidden=false});
}

// A hidden tab is slowed down on purpose by the browser: the page waits to be shown, then stays honest
// about it (a tab hidden during the run is said so on the speed lines).
const shown=root=>document.visibilityState==='visible'?Promise.resolve():new Promise(resolve=>{if(root)root.innerHTML='<p class="verdict fail">Affiche cet onglet : la vérification démarre dès qu’il est au premier plan, et garde-le affiché jusqu’au tableau.</p>';const wake=()=>{if(document.visibilityState==='visible'){document.removeEventListener('visibilitychange',wake);resolve()}};document.addEventListener('visibilitychange',wake)});
export async function runDiagnostic(root=document.getElementById('diagnostic')){
 results.length=0;await shown(root);if(root)root.innerHTML='<p>Vérification en cours… garde cet onglet affiché.</p>';await new Promise(resolve=>requestAnimationFrame(()=>setTimeout(resolve,150)));
 let hiddenDuring=false;const watch=()=>{if(document.visibilityState!=='visible')hiddenDuring=true};document.addEventListener('visibilitychange',watch);
 try{environment()}catch(error){note('Navigateur','Lecture','fail',error?.message||error)}
 try{gpu()}catch(error){note('Carte graphique','Passes 3D','fail',error?.message||error)}
 try{canvas2d()}catch(error){note('Canvas 2D','Atmosphère 2D','fail',error?.message||error)}
 try{logic()}catch(error){note('Jeu','Logique des genres','fail',error?.message||error)}
 try{await cadence(root)}catch(error){note('Cadence','Mesure','info','erreur : '+(error?.message||error))}
 try{await operations(root)}catch(error){note('Opérations','Mesure','info','erreur : '+(error?.message||error))}
 const fps=await frames();note('Vitesse','Affichage','info',document.visibilityState==='visible'?Math.round(fps)+' images par seconde (page au repos)':Math.round(fps)+' images par seconde, mais l’onglet est en arrière-plan : le navigateur le ralentit exprès');
 document.removeEventListener('visibilitychange',watch);if(hiddenDuring)note('Vitesse','Attention','info','l’onglet a été masqué pendant la mesure : les lignes de vitesse et de cadence sont à refaire, onglet affiché du début à la fin');
 note('Canvas 2D','Calques de la page','info',postLayersSupported2d(root||document.body)?'pris en charge. Leur image est composée par la page et ne peut pas être relue ici : deux aperçus sous le tableau, à comparer à l’œil (chemin canvas à gauche, calques à droite)':'non pris en charge par ce navigateur : le moteur garde ses deux autres chemins');
 const failed=results.filter(r=>r.status==='fail').length,passed=results.filter(r=>r.status==='ok').length;
 const verdict={failed,passed,text:failed?failed+' écart(s) sur '+(failed+passed)+' vérifications : copie le rapport pour le transmettre.':'Les '+passed+' vérifications sont bonnes dans ce navigateur.'};
 globalThis.__diagnostic={verdict,results:results.map(r=>({...r}))};
 if(root){render(root,verdict);preview(root)}
 return globalThis.__diagnostic;
}
if(typeof document!=='undefined'&&document.getElementById('diagnostic'))runDiagnostic();
