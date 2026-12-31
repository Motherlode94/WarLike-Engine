import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {defaultSky,defaultWeather,skyEffects,environmentTemperature,sunShafts3d,cloudDrift3d,weatherFrame,LEGACY_HAZE} from '../js/core/atmosphere.js';
import {getEnvironment,setEnvironment,setEnvironmentSwitch,getWeatherType,setWeatherType,setHazeColor,ENVIRONMENT_NUMBERS} from '../js/core/environment-controls.js';
import {setGlobalWaterTemperature,waterTemperature,waterPhase} from '../js/core/gaia-water.js';
import {evaluateDataExpression,dataOperations} from '../js/core/blueprint-ports.js';
import {actionFields} from '../js/core/blueprint-catalog.js';
import {WarScriptRuntime} from '../js/core/war-script-runtime.js';
import {SKY_SHADER} from '../js/core/sky-pass-3d.js';

const skyObj=(sky={})=>({id:1,name:'Ciel',type:'object',sky:{...defaultSky(),...sky}});
const weatherObj=(weather={})=>({id:2,name:'Météo',type:'object',weather:{...defaultWeather(),...weather}});

test('neutral by default: no Sky, or a Sky saved before this lot, draws as before', () => {
 const none=skyEffects([]);assert.deepEqual(none,{rays:null,haze:{...LEGACY_HAZE,color:[...LEGACY_HAZE.color]},clouds:null});
 const old={id:1,sky:{enabled:true,hour:10,cycle:false,dayMinutes:24,sun:true,sunSize:1,moon:true,stars:true,glow:.6,eventName:''}};
 assert.deepEqual(skyEffects([old]),none);
 // A Weather saved before keeps every river and lake at its own temperature.
 assert.equal(environmentTemperature([{id:2,weather:{enabled:true,type:'snow',intensity:1}}],12),null);
 const d=defaultSky();assert.equal(d.rays,false);assert.equal(d.clouds,false);assert.equal(d.haze,'off','a Sky created now starts without haze: fog is opt-in');assert.equal(defaultWeather().globalTemperature,false);
});

test('Sky: rays, custom haze, clouds following the weather and the wind', () => {
 const s=skyObj({rays:true,rayIntensity:9,rayLength:.4,haze:'custom',hazeDensity:.3,hazeColor:'#ff8000',hazeHeight:12,clouds:true,cloudScale:2});
 const w=weatherObj({type:'storm',intensity:1,windDirection:90,windStrength:1});
 const fx=skyEffects([s,w],weatherFrame([s,w],false));
 assert.deepEqual(fx.rays,{intensity:3,length:.4},'clamped to the Inspector range');
 assert.deepEqual(fx.haze,{density:.3,color:[1,128/255,0],start:22,height:12});
 assert.equal(fx.clouds.cover,1);assert.equal(fx.clouds.storm,1);assert.equal(fx.clouds.windDirection,90);
 assert.equal(skyEffects([skyObj({haze:'off'})]).haze.density,0);
 // Without a Weather the Sky's own cover is used; the drift follows the wind direction.
 assert.equal(skyEffects([skyObj({clouds:true,cloudCover:.25})]).clouds.cover,.25);
 const drift=cloudDrift3d(fx.clouds,100);assert.ok(drift[0]>0&&Math.abs(drift[1])<1e-9,'wind towards 90° drifts along x');
});

test('global temperature: day and night, weather, and the Gaia water that follows it', () => {
 const w=weatherObj({globalTemperature:true,temperature:10,dayNightSwing:10,type:'clear'});
 assert.equal(environmentTemperature([w],15),15);assert.equal(environmentTemperature([w],3),5);
 w.weather.type='rain';w.weather.intensity=1;assert.ok(environmentTemperature([w],15)<12,'rain cools');
 w.weather.type='snow';assert.ok(environmentTemperature([w],15)<0,'snow keeps it below freezing');
 const lake={temperature:20};
 setGlobalWaterTemperature(environmentTemperature([w],15));assert.ok(waterPhase(waterTemperature(lake)).frozen,'the lake freezes');
 setGlobalWaterTemperature(null);assert.equal(waterTemperature(lake),20,'off: its own temperature again');
});

test('one set of controls: get, set, switches, weather type, haze colour', () => {
 const s=skyObj(),w=weatherObj(),list=[s,w],clock={hour:8};
 assert.equal(setEnvironment(list,'rayIntensity',1.2),1.2);assert.equal(s.sky.rays,true,'turning rays up switches them on');
 assert.equal(setEnvironment(list,'rayIntensity',0),0);assert.equal(s.sky.rays,false);
 setEnvironment(list,'hazeDensity',50);assert.equal(s.sky.hazeDensity,10);assert.equal(s.sky.haze,'custom');
 setEnvironment(list,'hour',26,{clock});assert.equal(clock.hour,2);assert.equal(s.sky.hour,2);assert.equal(getEnvironment(list,'hour',{clock}),2);
 setEnvironment(list,'temperature',-5);assert.equal(w.weather.globalTemperature,true);assert.equal(typeof getEnvironment(list,'currentTemperature',{clock}),'number');
 setEnvironmentSwitch(list,'clouds',true);assert.equal(getEnvironment(list,'clouds'),1);
 assert.equal(getEnvironment(list,'sun'),1,'default switches read as on');
 setWeatherType(list,'storm',.8,2);assert.equal(getWeatherType(list),'storm');assert.equal(w.weather.intensity,.8);assert.equal(w.weather.transition,2);
 assert.equal(setHazeColor(list,'#AABBCC'),'#aabbcc');
 assert.throws(()=>setEnvironment(list,'storm',1),/lecture seule/);
 assert.throws(()=>setEnvironment(list,'nope',1),/inconnu/);
 assert.throws(()=>setWeatherType(list,'hail'),/Temps inconnu/);
 assert.throws(()=>setHazeColor(list,'red'),/#rrggbb/);
 assert.throws(()=>setEnvironment([w],'rayIntensity',1),/Aucun composant Sky/);
 assert.throws(()=>setEnvironment([s],'windStrength',1),/Aucun composant Weather/);
 for(const [name,spec] of Object.entries(ENVIRONMENT_NUMBERS))if(spec)assert.ok(spec[2]<spec[3],name);
});

test('Blueprint / WarNode: actions and value nodes', () => {
 assert.ok(dataOperations.environmentValue&&dataOperations.weatherTypeValue);
 assert.ok(actionFields('environmentSet')[0].choices.includes('hazeDensity'));
 assert.ok(!actionFields('environmentSet')[0].choices.includes('currentTemperature'),'read-only values are not offered to set');
 assert.ok(actionFields('environmentSwitch')[0].choices.includes('rays'));
 const s=skyObj({rayIntensity:.9}),w=weatherObj({type:'fog'});
 assert.equal(evaluateDataExpression({$expr:'environmentValue',type:'number',property:'rayIntensity',inputs:{}},{entities:[s,w]}),.9);
 assert.equal(evaluateDataExpression({$expr:'weatherTypeValue',type:'string',inputs:{}},{entities:[s,w]}),'fog');
});

test('WarScript: Sky.* and Weather.*', () => {
 const s=skyObj(),w=weatherObj(),o={id:3,name:'Script',type:'object',x:0,y:0,w:10,h:10,warScripts:[{scriptId:'env',enabled:true,values:{},unityAxes:true}]};
 const source=`using UnityEngine;
public class Env : MonoBehaviour {
    public float rays; public string kind = ""; public bool clouds; public float hour; public float temp;
    void Start() {
        Sky.Set("rayIntensity", 1.5f);
        Sky.SetEnabled("clouds", true);
        Sky.SetHazeColor(new Color(1f, 0.5f, 0f));
        Sky.SetHour(18.5f);
        Weather.SetType("snow", 1f, 0f);
        Weather.Set("temperature", 2f);
        rays = Sky.Get("rayIntensity");
        clouds = Sky.IsEnabled("clouds");
        kind = Weather.GetType();
        hour = Sky.GetHour();
        temp = Weather.Temperature();
    }
}`;
 const ctx={mode:'3d',entities:[s,w,o],project:{id:'env',scripts:[{id:'env',name:'Env.wls',language:'warscript',source}]},globals:{},keys:new Set(),pressedKeys:new Set(),previousKeys:new Set(),time:{scale:1,frame:0,targetFrameRate:-1},pointer:{},log:()=>{}};
 const rt=new WarScriptRuntime();rt.update(.02,ctx);rt.late();
 assert.deepEqual(rt.errors,[]);
 const f=o.warScripts[0].runtime?.fields||{};
 assert.equal(f.rays,1.5);assert.equal(f.clouds,true);assert.equal(f.kind,'snow');assert.equal(f.hour,18.5);assert.ok(f.temp<0,'snow: below freezing ('+f.temp+')');
 assert.equal(s.sky.hazeColor,'#ff8000');assert.equal(s.sky.rays,true);assert.equal(w.weather.globalTemperature,true);
});

test('sun shafts follow the sun on screen; shaders carry the new inputs', () => {
 const cam={forward:[0,0,1],right:[1,0,0],up:[0,1,0],fieldOfView:90,projection:'perspective'};
 const ahead=sunShafts3d({intensity:1,length:.6},[0,.2,1],cam,1);
 assert.ok(ahead&&Math.abs(ahead.sun[0]-.5)<1e-9&&ahead.sun[1]>.5&&ahead.visible>0);
 assert.equal(sunShafts3d({intensity:1,length:.6},[0,.2,-1],cam,1),null,'behind the camera');
 assert.equal(sunShafts3d(null,[0,.2,1],cam,1),null,'rays off');
 assert.equal(sunShafts3d({intensity:1,length:.6},[0,.2,1],{...cam,projection:'orthographic'},1),null);
 for(const name of ['uClouds','uCloudDrift','uEyeXZ','cloudDensity'])assert.ok(SKY_SHADER.includes(name),name);
 const renderer=readFileSync(new URL('../js/core/viewport-3d-renderer.js',import.meta.url),'utf8');
 for(const name of ['uHazeColor','uHazeDensity','uHazeStart','uHazeHeight','cloudShadowAt'])assert.ok(renderer.includes(name),name);
 const post=readFileSync(new URL('../js/core/post-process-3d.js',import.meta.url),'utf8');
 for(const name of ['SHAFT_MASK','SHAFT_BLUR','uShafts'])assert.ok(post.includes(name),name);
});

test('review #484 — the water tools keep the authored °C; shafts follow the sky sun (none at night)', async () => {
 const {authoredWaterTemperature}=await import('../js/core/gaia-water.js');
 const river={temperature:25};setGlobalWaterTemperature(-5);
 assert.equal(waterTemperature(river),-5);assert.equal(authoredWaterTemperature(river),25,'what the tools show and write back');
 setGlobalWaterTemperature(null);
 const tools=readFileSync(new URL('../js/core/gaia-water-tools.js',import.meta.url),'utf8');
 assert.ok(!/temperature\.value=String\(waterTemperature\(/.test(tools),'the °C field shows the authored value');
 // At midnight the sky's sun is below the horizon: no shafts even facing its direction.
 const {atmosphereFrame}=await import('../js/core/atmosphere.js');
 const solar={direction:[0,.08,1],color:[1,1,1],intensity:1,ambient:.3,sky:[.2,.3,.5]};
 const night=atmosphereFrame([skyObj({rays:true,rayIntensity:1})],solar,0,{playing:false});
 assert.ok(night.sky.sunDirection[1]<0);
 const cam={forward:night.sky.sunDirection.map((v,i)=>i===1?0:v),right:[1,0,0],up:[0,1,0],fieldOfView:60,projection:'perspective'};
 assert.equal(sunShafts3d(night.effects.rays,night.sky.sunDirection,cam,1),null);
 const renderer=readFileSync(new URL('../js/core/viewport-3d-renderer.js',import.meta.url),'utf8');
 assert.ok(renderer.includes('sunShafts3d(atmosphere.effects?.rays,atmosphere.sky?.sunDirection||atmosphere.solar.direction,'));
});
