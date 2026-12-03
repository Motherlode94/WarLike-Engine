// Sky and Weather components, and the hour of the scene restored at Stop.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as atmo from '../js/core/atmosphere.js';
import {sunAt,lighting,periodAt} from '../js/core/lighting.js';
import {resolveVolumes} from '../js/core/volume.js';
import {precipitationPlan} from '../js/runtime/ui/weather-overlay.js';
import {SKY_SHADER} from '../js/core/sky-pass-3d.js';
import {componentChoices} from '../js/core/component-definitions.js';
import {viewport3dSource} from './viewport-3d-source.mjs';

const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const near=(a,b,e=1e-6)=>Math.abs(a-b)<=e;
let nextId=1;
const thing=(name,extra={})=>({id:nextId++,name,type:'object',x:0,y:0,w:64,h:64,...extra});
const skyObject=(values={})=>thing('Ciel',{sky:{...atmo.defaultSky(),...values}});
const weatherObject=(values={})=>thing('Météo',{weather:{...atmo.defaultWeather(),...values}});
const length=v=>Math.hypot(v[0],v[1],v[2]);

test('Sky and Weather are components; a scene without them is drawn exactly as before',()=>{
 for(const mode of ['2d','3d'])for(const id of ['sky','weather'])assert.ok(componentChoices(mode).some(c=>c.id===id),mode+' '+id);
 for(const [id,defaults] of [['sky',atmo.defaultSky()],['weather',atmo.defaultWeather()]]){const d=componentChoices('3d').find(c=>c.id===id);assert.deepEqual(Object.keys(defaults).filter(key=>!d.fieldLabels[key]),[],id+': every field is named')}
 assert.deepEqual(componentChoices('3d').find(c=>c.id==='weather').fieldOptions.type.map(o=>o[0]),[...atmo.weatherTypes]);
 // Nothing in the scene: the very same sun object comes back, no sky pass, no weather, no fog.
 const solar=sunAt(14,[]),frame=atmo.atmosphereFrame([thing('Cube')],solar,14);
 assert.equal(frame.solar,solar);assert.deepEqual([frame.sky,frame.weather,frame.fog],[null,null,null]);
 // Clear weather asks for nothing either: sun and sky untouched.
 const clear=atmo.atmosphereFrame([weatherObject()],solar,14);assert.equal(clear.solar,solar);assert.equal(clear.fog,null);assert.deepEqual([clear.weather.cloud,clear.weather.rain,clear.weather.snow,clear.weather.fog],[0,0,0,0]);
 // Switched off, on an object switched off: nothing.
 assert.equal(atmo.atmosphereFrame([thing('Off',{enabled:false,sky:atmo.defaultSky()}),thing('Off',{weather:{...atmo.defaultWeather(),enabled:false,type:'storm'}})],solar,14).solar,solar);
 const view=viewport3dSource();assert.match(view,/const atmosphere=atmosphereFrame\(state\.entities,sunAt\(undefined,state\.entities,\{sunSource:sunSourceId\(gameProject\.lighting\)\}\),lighting\.hour,/);assert.match(view,/if\(atmosphere\.sky&&\(liveOutput\?\.clearFlags\|\|'skybox'\)==='skybox'/);
 for(const file of ['js/editor.js','js/runtime/bootstrap.js'])assert.match(read(file),/initLinkOfferUi\(\);initWeatherOverlay\(\);/,file);
 const modules=read('js/core/player-modules.js');for(const file of ['js/core/atmosphere.js','js/core/sky-pass-3d.js','js/runtime/ui/weather-overlay.js'])assert.ok(modules.includes('"'+file+'"'),file+' is shipped with exported games');
 const menu=read('js/ui/unity-menubar.js');assert.match(menu,/sub\('Environnement',\[createItem\('Ciel · soleil, lune, étoiles','sky'\),createItem\('Météo','weather'\)\]\)/);
});

test('Sky: the sun follows the hour, the moon is opposite, stars come out at night, dusk warms the horizon',()=>{
 const scene=[skyObject()],at=hour=>atmo.atmosphereFrame(scene,sunAt(hour,scene),hour).sky;
 const noon=at(12),dawn=at(6.3),dusk=at(18),midnight=at(0);
 for(const sky of [noon,dawn,dusk,midnight]){assert.ok(near(length(sky.sunDirection),1));assert.ok(near(length(sky.moonDirection),1))}
 assert.ok(noon.sunDirection[1]>.85,'high at noon');assert.ok(Math.abs(dusk.sunDirection[1])<.02,'on the horizon at 18 h');assert.ok(midnight.sunDirection[1]<-.85,'under the ground at midnight');
 assert.ok(dawn.sunDirection[0]>0&&dusk.sunDirection[0]<0,'rises on one side, sets on the other');
 noon.moonDirection.forEach((v,i)=>assert.ok(near(v,-noon.sunDirection[i])));
 assert.deepEqual([noon.sunOn>.9,noon.moonOn,noon.stars],[true,0,0]);assert.deepEqual([midnight.sunOn,midnight.moonOn>.9,midnight.stars>.9],[0,true,true]);
 assert.ok(dusk.stars<.2&&dusk.sunOn>0,'no stars yet at sunset');
 // Colours: the zenith is deeper than the horizon by day; the horizon turns orange at dusk; the night is dark.
 const lum=c=>.299*c[0]+.587*c[1]+.114*c[2];
 assert.ok(lum(noon.horizon)>lum(noon.zenith)+.1&&noon.zenith[2]>noon.zenith[0]*1.5,'blue zenith, lighter horizon');
 assert.ok(dusk.horizon[0]>dusk.horizon[2]+.2,'warm horizon at dusk: '+dusk.horizon);assert.ok(lum(midnight.zenith)<.06);
 // Options.
 assert.equal(atmo.atmosphereFrame([skyObject({sun:false})],sunAt(12,[]),12).sky.sunOn,0);assert.equal(atmo.atmosphereFrame([skyObject({moon:false,stars:false})],sunAt(0,[]),0).sky.moonOn,0);assert.equal(atmo.atmosphereFrame([skyObject({stars:false})],sunAt(0,[]),0).sky.stars,0);
 assert.ok(atmo.atmosphereFrame([skyObject({sunSize:3})],sunAt(12,[]),12).sky.sunCos<noon.sunCos,'a bigger sun covers a wider angle');
 // A Directional Light oriented by its Transform is where the disc is drawn.
 const light={id:99,lightType:'directional',lightDirectionMode:'transform',lightEnabled:true,lightIntensity:1,rotation:35,rotationX3d:50},solar=sunAt(3,[light]),manual=atmo.atmosphereFrame([skyObject(),light],solar,3,{manualSun:true}).sky;
 const expected=solar.direction.map(v=>v/length(solar.direction));manual.sunDirection.forEach((v,i)=>assert.ok(near(v,expected[i])));assert.ok(manual.sunOn>0,'even at 3 in the morning by the clock');
 // The sky pass knows all of it.
 for(const name of ['uSunDir','uMoonDir','uZenith','uHorizon','uStars','uHaze','uHazeAmount','uSunCos'])assert.ok(SKY_SHADER.includes(name),name);
 // Hour and period for Blueprints, and a signal at each change of period.
 atmo.resetAtmosphere();const globals={},signals=[],owner=skyObject({eventName:'periode'}),ctx={playing:true,entities:[owner]},emit=(name,id)=>signals.push([name,id]);
 atmo.publishSky(ctx,17.5,periodAt(17.5),{globals,emitSignal:emit});assert.deepEqual([globals.sky_hour,globals.sky_period],[17.5,'jour']);assert.deepEqual(signals,[],'no signal for the first reading');
 atmo.publishSky(ctx,18.2,periodAt(18.2),{globals,emitSignal:emit});assert.deepEqual(globals.sky_period,'crépuscule');assert.deepEqual(signals,[['periode',owner.id]]);
 atmo.publishSky(ctx,18.4,periodAt(18.4),{globals,emitSignal:emit});assert.equal(signals.length,1,'once per change');
 assert.equal(atmo.publishSky({playing:false,entities:[owner]},1,'nuit',{globals}),false);assert.equal(atmo.publishSky({playing:true,entities:[]},1,'nuit',{globals}),false);atmo.resetAtmosphere();
});

test('Weather: what each kind asks for, and what it does to the sun, the sky and the fog',()=>{
 const t=atmo.weatherTargets;
 assert.deepEqual(t('clear',1),{cloud:0,rain:0,snow:0,fog:0,storm:0});assert.deepEqual(t('unknown',1),t('clear',1));
 assert.deepEqual(t('rain',1),{cloud:1,rain:1,snow:0,fog:.25,storm:0});assert.deepEqual(t('storm',1),{cloud:1,rain:1,snow:0,fog:.3,storm:1});assert.deepEqual(t('snow',1),{cloud:.9,rain:0,snow:1,fog:.35,storm:0});assert.deepEqual(t('fog',1),{cloud:.3,rain:0,snow:0,fog:1,storm:0});
 assert.ok(t('rain',0).rain>0&&t('rain',0).rain<t('rain',.5).rain,'intensity scales it, light rain is still rain');assert.equal(t('cloudy',5).cloud,1,'clamped');
 const solar=sunAt(13,[]),lum=c=>.299*c[0]+.587*c[1]+.114*c[2],spread=c=>Math.max(...c)-Math.min(...c);
 // Overcast: weaker sun, greyer and darker sky, softer ambient. In the editor the Scene view previews what the component asks.
 const cloudy=atmo.atmosphereFrame([weatherObject({type:'cloudy',intensity:1})],solar,13);
 assert.ok(near(cloudy.solar.intensity,solar.intensity*.25));assert.ok(cloudy.solar.ambient<solar.ambient);assert.ok(spread(cloudy.solar.sky)<spread(solar.sky)*.3&&lum(cloudy.solar.sky)<lum(solar.sky),'grey sky');
 assert.deepEqual(cloudy.solar.direction,solar.direction);assert.equal(cloudy.fog,null);
 // Fog weather: a fog for the scene shader, coloured like the sky, that the volumes can override.
 const foggy=atmo.atmosphereFrame([weatherObject({type:'fog',intensity:1})],solar,13);assert.equal(foggy.fog.amount,1);assert.ok(foggy.fog.color.every(v=>v>.3&&v<=1));
 const resolved=resolveVolumes([],[0,2,0],{post:{enabled:false},weatherFog:foggy.fog}).fog;assert.deepEqual([resolved.blend,resolved.mode,resolved.sky],[1,3,1]);assert.ok(near(resolved.density,.076));
 // At night the weather's fog is dark, not a white wall.
 const nightFog=atmo.atmosphereFrame([weatherObject({type:'fog',intensity:1})],sunAt(0,[]),0).fog;assert.ok(lum(nightFog.color)<lum(foggy.fog.color)*.5);
 // With a Sky: clouds hide the sun's disc, the moon and the stars.
 const overcastNight=atmo.atmosphereFrame([weatherObject({type:'storm',intensity:1}),skyObject()],sunAt(0,[]),0).sky;assert.deepEqual([overcastNight.moonOn,overcastNight.stars],[0,0]);
 assert.equal(atmo.atmosphereFrame([weatherObject({type:'storm',intensity:1}),skyObject()],solar,13).sky.sunOn,0);
});

test('Weather in a running game: smooth transitions, automatic changes, lightning, variables and signals',()=>{
 const w=weatherObject({type:'clear',transition:2,eventName:'meteo',thunderEvent:'tonnerre'}),ctx={playing:true,entities:[w]},globals={},signals=[];
 let roll=.5;const options={globals,emitSignal:(name,id)=>signals.push([name,id]),random:()=>roll},run=(seconds,dt=.05)=>{for(let t=0;t<seconds-1e-9;t+=dt)atmo.updateWeather(dt,ctx,options)};
 run(.5);assert.deepEqual([globals.weather_type,globals.weather_rain,globals.weather_cloud],['clear',0,0]);assert.deepEqual(signals,[]);
 // Rain asked: it comes over the transition, it does not jump.
 assert.equal(atmo.setWeather(w,'rain',1),true);run(1);
 assert.ok(near(w._weather.rain,.5,1e-3)&&near(w._weather.cloud,.5,1e-3),'half way after half the transition: '+JSON.stringify(w._weather));assert.deepEqual(signals,[['meteo',w.id]],'the change is announced once');
 let frame=atmo.weatherFrame([w],true);assert.ok(near(frame.rain,.5,1e-3));assert.equal(atmo.weatherFrame([w],false).rain,1,'outside a game the component is previewed as asked');
 run(1.2);assert.deepEqual([w._weather.rain,w._weather.cloud,w._weather.fog],[1,1,.25]);assert.equal(globals.weather_rain,1);assert.equal(globals.weather_type,'rain');
 assert.equal(w._weather.flash,0,'no lightning in plain rain');
 // Storm: lightning strikes, each flash dies out quickly, a signal each time.
 atmo.setWeather(w,'storm',1,0);run(13);
 const strikes=signals.filter(s=>s[0]==='tonnerre').length;assert.ok(strikes>=1&&strikes<=3,'a strike every 7.5 s with this roll: '+strikes);
 w._weather.strike=.01;run(.05);assert.equal(w._weather.flash,1);const lit=atmo.atmosphereFrame([w],sunAt(13,[]),13,{playing:true}),dark=sunAt(13,[]);assert.ok(lit.solar.ambient>dark.ambient+.5,'the flash lights the scene');
 run(.3);assert.equal(w._weather.flash,0,'gone in a quarter of a second');
 w.weather.lightning=false;w._weather.strike=.01;run(1);assert.equal(w._weather.flash,0,'lightning switched off');
 // Back to clear, with its own transition; unknown kinds and objects without the component are refused.
 assert.equal(atmo.setWeather(w,'clear',null,1),true);assert.equal(w.weather.intensity,1,'intensity kept when not given');run(1.1);assert.deepEqual([w._weather.rain,w._weather.cloud,w._weather.storm],[0,0,0]);
 assert.equal(atmo.setWeather(w,'tornado'),false);assert.equal(atmo.setWeather(thing('Rock'),'rain'),false);assert.equal(w.weather.type,'clear');
 // Automatic: another weather of the list at each interval, never the same twice in a row.
 Object.assign(w.weather,{auto:true,autoTypes:'clear ; rain ; snow ; tornado',autoInterval:2});w._weather.clock=.1;roll=0;run(.2);assert.equal(w.weather.type,'rain');roll=.99;run(2.1);assert.equal(w.weather.type,'snow');run(2.1);assert.equal(w.weather.type,'rain','snow is excluded right after snow');
 // A saved game resumes mid-transition (the objects as JSON), nothing runs outside a game or without a Weather.
 w.weather.auto=false;atmo.setWeather(w,'fog',1,4);run(1);const loaded=JSON.parse(JSON.stringify(w)),before=loaded._weather.fog;assert.ok(before>0&&before<1);
 for(let i=0;i<70;i++)atmo.updateWeather(.05,{playing:true,entities:[loaded]},{globals:{}});assert.equal(loaded._weather.fog,1);
 assert.equal(atmo.updateWeather(.05,{playing:false,entities:[w]}),false);assert.equal(atmo.updateWeather(.05,{playing:true,entities:[thing('Rock')]}),false);
});

test('rain and snow on screen: how many, and how the wind slants them',()=>{
 assert.equal(precipitationPlan(null),null);assert.equal(precipitationPlan({rain:0,snow:0,windDirection:0,windStrength:1}),null,'dry weather draws nothing');
 const rain=precipitationPlan({rain:1,snow:0,windDirection:0,windStrength:.5});assert.deepEqual([rain.rain,rain.snow,rain.slant],[420,0,.5]);
 assert.equal(precipitationPlan({rain:.5,snow:0,windDirection:0,windStrength:0}).rain,210);assert.equal(precipitationPlan({rain:0,snow:1,windDirection:0,windStrength:0}).snow,260);
 assert.ok(precipitationPlan({rain:1,snow:0,windDirection:0,windStrength:0},{width:640,height:360}).rain<200,'fewer drops on a small screen');
 assert.ok(near(precipitationPlan({rain:1,snow:0,windDirection:180,windStrength:1}).slant,-1));
 // 3D: wind across the view slants the rain, wind along the view does not.
 assert.ok(near(precipitationPlan({rain:1,snow:0,windDirection:0,windStrength:1},{mode:'3d',yaw:0}).slant,1));assert.ok(Math.abs(precipitationPlan({rain:1,snow:0,windDirection:0,windStrength:1},{mode:'3d',yaw:Math.PI/2}).slant)<1e-9);
});

test('Blueprint: change the weather, set the hour; Stop gives the scene its hour back',async()=>{
 const {updateSequences,resetSequences,sequenceRuntime,sequenceInstructions}=await import('../js/core/logic-sequences.js'),catalog=await import('../js/core/blueprint-catalog.js');
 for(const id of ['weatherSet','timeSet']){assert.ok(sequenceInstructions.includes(id),id);assert.equal(catalog.actionGroup(id),'Rendu')}
 assert.deepEqual(catalog.actionFields('weatherSet').map(f=>[f.key,f.type]),[['key','select'],['value','number'],['duration','number']]);assert.deepEqual(catalog.actionFields('weatherSet')[0].choices,[...atmo.weatherTypes]);assert.deepEqual(catalog.actionFields('timeSet').map(f=>f.key),['value']);
 const hourBefore=lighting.hour;
 try{
  resetSequences();lighting.hour=9;
  const w=weatherObject({transition:5}),sky=skyObject(),actor=thing('Régie',{sequences:[{enabled:true,event:'start',instructions:[{type:'weatherSet',key:'storm',value:.8,duration:.5},{type:'timeSet',value:21.5}]}]});
  const entities=[w,sky,actor],ctx={mode:'3d',playing:true,entities,keys:new Set(),pressedKeys:new Set(),player:null};
  for(let i=0;i<20;i++)updateSequences(.05,ctx);
  assert.equal(sequenceRuntime.errors.length,0,JSON.stringify(sequenceRuntime.errors));
  assert.deepEqual([w.weather.type,w.weather.intensity,w.weather.transition],['storm',.8,.5],'the Blueprint on another object reached the scene’s weather');assert.equal(w._weather.cloud,1);
  assert.deepEqual([sequenceRuntime.globals.weather_type,sequenceRuntime.globals.sky_hour,sequenceRuntime.globals.sky_period],['storm',21.5,'nuit']);assert.equal(lighting.hour,21.5);
  // Unknown weather, or no Weather in the scene: a clear error.
  const bad=thing('Erreur',{sequences:[{enabled:true,event:'start',instructions:[{type:'weatherSet',key:'tornado'}]}]}),alone={mode:'3d',playing:true,entities:[thing('Seul',{sequences:[{enabled:true,event:'start',instructions:[{type:'weatherSet',key:'rain'}]}]})],keys:new Set(),pressedKeys:new Set(),player:null};
  entities.push(bad);for(let i=0;i<3;i++)updateSequences(.05,ctx);assert.ok(sequenceRuntime.errors.some(e=>/Temps inconnu : tornado/.test(JSON.stringify(e))));
  resetSequences();for(let i=0;i<3;i++)updateSequences(.05,alone);assert.ok(sequenceRuntime.errors.some(e=>/Aucun composant Weather dans la scène/.test(JSON.stringify(e))));
 }finally{lighting.hour=hourBefore;resetSequences()}
 const session=read('js/core/play-session.js');assert.match(session,/state\.playHourBackup=lighting\.hour;/);assert.match(session,/if\(Number\.isFinite\(state\.playHourBackup\)\)lighting\.hour=state\.playHourBackup;state\.playHourBackup=null;/);
});

test('3D shader: no black pixels from a Fresnel term fed a negative base',()=>{
 // dot(V,H) or dot(N,V) can come out a hair above 1; 1-x is then negative and pow() of a negative
 // base is undefined in GLSL (NaN → black pixel on several renderers). Both terms are clamped,
 // and the flashlight, held exactly at the eye (the worst case), is skipped while it is off.
 const view=viewport3dSource();
 assert.match(view,/vec3 F=F0\+\(vec3\(1\.\)-F0\)\*pow\(clamp\(1\.-VoH,0\.,1\.\),5\.\);/);assert.match(view,/vec3 indirectFresnel=F0\+\(vec3\(1\.\)-F0\)\*pow\(clamp\(1\.-NoV,0\.,1\.\),5\.\);/);
 assert.doesNotMatch(view,/pow\(1\.-(VoH|NoV),5\.\)/);assert.match(view,/if\(uFlashPower>0\.\)\{\n  vec3 flashRay=vWorld-uFlashPos;/);
});

test('the Sky carries the hour of its scene: shown in the editor, start of the game, optional cycle',()=>{
 const defaults=atmo.defaultSky();assert.equal(defaults.hour,14);assert.equal(defaults.cycle,false);assert.equal(defaults.dayMinutes,24,'the same day as the 60× clock of the view');
 // Without a Sky the scene keeps its own clock.
 const clock={hour:9};assert.equal(atmo.syncSkyClock([thing('Sol')],clock,false),false);assert.equal(atmo.syncSkyClock([skyObject({enabled:false,hour:3})],clock,true,1),false);assert.equal(clock.hour,9);
 // Editor: the clock is the hour written on the Sky (missing or odd values fall back, and wrap).
 const night=skyObject({hour:22});assert.equal(atmo.syncSkyClock([night],clock,false),true);assert.equal(clock.hour,22);
 const bare=thing('Ciel',{sky:{enabled:true}});atmo.syncSkyClock([bare],clock,false);assert.equal(clock.hour,14);
 atmo.syncSkyClock([skyObject({hour:26})],clock,false);assert.equal(clock.hour,2);atmo.syncSkyClock([skyObject({hour:-1})],clock,false);assert.equal(clock.hour,23);
 // Game: starts from the hour of the Sky and stays there without the cycle.
 atmo.resetAtmosphere();clock.hour=5;assert.equal(atmo.syncSkyClock([night],clock,true,.016),true);assert.equal(clock.hour,22);
 atmo.syncSkyClock([night],clock,true,.016);assert.equal(clock.hour,22);
 // A Blueprint « Heure » moves the clock; the Sky does not pull it back.
 clock.hour=6;atmo.syncSkyClock([night],clock,true,.016);assert.equal(clock.hour,6);
 // A script that writes another hour on the Sky is obeyed.
 night.sky.hour=12;atmo.syncSkyClock([night],clock,true,.016);assert.equal(clock.hour,12);
 // Cycle: a whole day in dayMinutes; steps are capped like the rest of the engine; midnight wraps.
 atmo.resetAtmosphere();const turning=skyObject({hour:23.5,cycle:true,dayMinutes:1});
 atmo.syncSkyClock([turning],clock,true,.05);assert.ok(near(clock.hour,23.5+.05*24/60),'1 minute a day: 0.4 h per second');
 for(let i=0;i<40;i++)atmo.syncSkyClock([turning],clock,true,.05);assert.ok(clock.hour>0&&clock.hour<1,'past midnight: '+clock.hour);
 const before=clock.hour;atmo.syncSkyClock([turning],clock,true,5);assert.ok(near(clock.hour-before,.1*24/60),'a long frame counts for 0.1 s');
 assert.equal(turning.sky.hour,23.5,'the game never rewrites the hour of the scene');
 // Another game (Play again): from the hour of the Sky again.
 atmo.resetAtmosphere();atmo.syncSkyClock([turning],clock,true,0);assert.equal(clock.hour,23.5);
 // The slider of the view writes on the Sky in the editor, never in the game.
 const edited=skyObject({hour:8});assert.equal(atmo.setSceneHour([edited],clock,19.25),19.25);assert.equal(edited.sky.hour,19.25);assert.equal(clock.hour,19.25);
 assert.equal(atmo.setSceneHour([edited],clock,24),0);assert.equal(edited.sky.hour,0);
 atmo.setSceneHour([edited],clock,5,true);assert.equal(edited.sky.hour,0);assert.equal(clock.hour,5);
 assert.equal(atmo.setSceneHour([thing('Sol')],clock,7),7);assert.equal(clock.hour,7);
 // Wiring: editor views show the hour of the Sky, the game logic runs the clock once per frame, the old clock yields.
 assert.match(read('js/core/renderer.js'),/if\(!state\.playing\)syncSkyClock\(state\.entities,lighting,false\);const air=atmosphereHoldOpen2d\(\)&&holdAtmosphere2d\(built,spritesLoading\(\)\)\?null:atmosphere2dFrame\(/);
 const view=viewport3dSource();assert.match(view,/if\(workspace\.mode==='3d'&&!state\.playing\)syncSkyClock\(state\.entities,lighting,false\);/);assert.match(view,/updateLighting\(dt,state\.playing&&workspace\.mode==='3d'&&!skyOwner\(state\.entities\)\);/);
 assert.match(read('js/core/logic-sequences.js'),/syncSkyClock\(ctx\.entities,lighting,true,dt\);publishSky\(/);
 const editor=read('js/editor.js');assert.match(editor,/hourInput\.addEventListener\('input',\(\)=>\{setSceneHour\(state\.entities,lighting,Number\(hourInput\.value\),state\.playing\);clockText\(\)\}\)/);assert.match(editor,/setSceneHour\(state\.entities,lighting,Number\(button\.dataset\.dayNightHour\),state\.playing\)/);
});
