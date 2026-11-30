// Atmosphere: the sky and the weather of a scene, as scene data.
//   Sky     : a real sky instead of one flat colour — gradient from horizon to zenith,
//             the sun's disc where the light comes from, moon and stars at night, warm
//             horizon at dawn and dusk. It carries the hour of its scene and its day/night
//             cycle: scene data, so they are saved with the project and the exported game.
//   Weather : clear, cloudy, rain, storm, snow or fog, with an intensity, wind and a
//             smooth transition. It dims the sun, greys the sky, thickens the fog, shows
//             rain or snow, and flashes lightning in a storm.
// Pure maths here; the 3D view, the precipitation overlay and the Blueprint runtime use it.
const n=(value,fallback=0)=>Number.isFinite(Number(value))?Number(value):fallback;
const clamp=(value,min,max,fallback=min)=>Math.max(min,Math.min(max,n(value,fallback)));
const on=c=>!!c&&typeof c==='object'&&c.enabled!==false;
const lerp=(a,b,t)=>a+(b-a)*t;
const mix3=(a,b,t)=>[lerp(a[0],b[0],t),lerp(a[1],b[1],t),lerp(a[2],b[2],t)];
const unit=v=>{const l=Math.hypot(v[0],v[1],v[2])||1;return [v[0]/l,v[1]/l,v[2]/l]};
const safeSignal=/^[a-zA-Z][a-zA-Z0-9_.:-]{0,95}$/;

export const weatherTypes=Object.freeze(['clear','cloudy','rain','storm','snow','fog']);
export const defaultSky=()=>({enabled:true,hour:14,cycle:false,dayMinutes:24,sun:true,sunSize:1,moon:true,stars:true,glow:.6,eventName:''});
export const defaultWeather=()=>({enabled:true,type:'clear',intensity:.6,windDirection:20,windStrength:.3,transition:4,lightning:true,auto:false,autoTypes:'clear ; cloudy ; rain',autoInterval:60,eventName:'',thunderEvent:''});
export const atmosphereLabels=Object.freeze({
 sky:{enabled:'Actif',hour:'Heure de la scène (0–24)',cycle:'Cycle jour / nuit pendant le jeu',dayMinutes:'Durée d’une journée entière (minutes)',sun:'Disque du soleil',sunSize:'Taille du soleil (1 = normale)',moon:'Lune la nuit',stars:'Étoiles la nuit',glow:'Halo autour du soleil (0–1)',eventName:'Signal émis à chaque changement de période (aube, jour, crépuscule, nuit)'},
 weather:{enabled:'Actif',type:'Temps',intensity:'Intensité (0–1)',windDirection:'Vent · direction (degrés)',windStrength:'Vent · force (0–1)',transition:'Durée de transition (s)',lightning:'Éclairs pendant l’orage',auto:'Changer de temps tout seul',autoTypes:'Temps possibles « clear ; cloudy ; rain »',autoInterval:'Durée de chaque temps (s)',eventName:'Signal émis quand le temps change',thunderEvent:'Signal émis à chaque éclair'}});
export const atmosphereOptions=Object.freeze({weather:{type:[['clear','Dégagé'],['cloudy','Nuageux'],['rain','Pluie'],['storm','Orage'],['snow','Neige'],['fog','Brouillard']]}});
const calm=()=>({cloud:0,rain:0,snow:0,fog:0,storm:0});
// What a kind of weather asks for at a given intensity: cloud cover, rain, snow, fog, storm (each 0–1).
export function weatherTargets(type,intensity=.6){
 const i=clamp(intensity,0,1,.6);
 switch(type){
  case 'cloudy':return {...calm(),cloud:.4+.6*i};
  case 'rain':return {...calm(),cloud:.6+.4*i,rain:.25+.75*i,fog:.25*i};
  case 'storm':return {...calm(),cloud:1,rain:.6+.4*i,fog:.3*i,storm:.3+.7*i};
  case 'snow':return {...calm(),cloud:.5+.4*i,snow:.25+.75*i,fog:.35*i};
  case 'fog':return {...calm(),cloud:.3*i,fog:.4+.6*i};
  default:return calm();
 }
}
export const weatherOwner=entities=>entities.find(o=>o&&o.enabled!==false&&!o._sequenceDestroyed&&on(o.weather))||null;
export const skyOwner=entities=>entities.find(o=>o&&o.enabled!==false&&!o._sequenceDestroyed&&on(o.sky))||null;
const typeList=text=>String(text??'').split(/[;,]+/).map(v=>v.trim()).filter(v=>weatherTypes.includes(v)).slice(0,12);
// Asks for another weather (Blueprint, scripts): the change is smooth, over `transition` seconds.
export function setWeather(o,type,intensity=null,transition=null){
 if(!o?.weather||typeof o.weather!=='object')return false;if(!weatherTypes.includes(type))return false;
 o.weather.type=type;if(intensity!==null&&Number.isFinite(Number(intensity)))o.weather.intensity=clamp(intensity,0,1,.6);if(transition!==null&&Number.isFinite(Number(transition))&&Number(transition)>=0)o.weather.transition=clamp(transition,0,600,4);
 return true;
}
// One frame of weather in a running game. The state lives on the object (`_weather`),
// so a saved game resumes mid-transition and Stop clears it.
export function updateWeather(dt,ctx,{globals={},emitSignal=()=>{},random=Math.random}={}){
 const entities=ctx?.entities;if(!ctx?.playing||!Array.isArray(entities))return false;
 const o=weatherOwner(entities);if(!o)return false;
 const c=o.weather,step=clamp(dt,0,.1,0);
 let s=o._weather;if(!s||typeof s!=='object'){s=o._weather={...weatherTargets(c.type,c.intensity),flash:0,strike:2,type:c.type,clock:Math.max(1,n(c.autoInterval,60))}}
 // Automatic changes: another weather of the list, every interval.
 if(c.auto===true){s.clock=n(s.clock,60)-step;if(s.clock<=0){const list=typeList(c.autoTypes).filter(t=>t!==c.type);if(list.length)c.type=list[Math.min(list.length-1,Math.floor(clamp(random(),0,.999999)*list.length))];s.clock=Math.max(1,n(c.autoInterval,60))}}
 const target=weatherTargets(c.type,c.intensity),rate=step/Math.max(.05,n(c.transition,4));
 for(const key of ['cloud','rain','snow','fog','storm']){const now=clamp(s[key],0,1,0);s[key]=Math.round((now<target[key]?Math.min(target[key],now+rate):Math.max(target[key],now-rate))*1e5)/1e5}
 if(s.type!==c.type){s.type=c.type;const name=String(c.eventName||'').trim();if(safeSignal.test(name))try{emitSignal(name,o.id)}catch{}}
 // Lightning: a bright flash that dies out in a quarter of a second, more often in a stronger storm.
 s.flash=Math.max(0,n(s.flash)-step*4);
 if(c.lightning!==false&&s.storm>0){s.strike=n(s.strike,2)-step;if(s.strike<=0){s.flash=1;s.strike=(3+clamp(random(),0,1)*9)/Math.max(.2,s.storm);const name=String(c.thunderEvent||'').trim();if(safeSignal.test(name))try{emitSignal(name,o.id)}catch{}}}
 Object.assign(globals,{weather_type:c.type,weather_cloud:s.cloud,weather_rain:s.rain,weather_snow:s.snow,weather_fog:s.fog,weather_wind:clamp(c.windStrength,0,1,.3)});
 return true;
}
// The weather to draw now: the running state in a game, what the component asks otherwise
// (so the Scene view previews it). null without a Weather component.
export function weatherFrame(entities,playing=false){
 const o=weatherOwner(entities);if(!o)return null;
 const c=o.weather,s=playing&&o._weather&&typeof o._weather==='object'?o._weather:null,values=s||weatherTargets(c.type,c.intensity);
 return {cloud:clamp(values.cloud,0,1,0),rain:clamp(values.rain,0,1,0),snow:clamp(values.snow,0,1,0),fog:clamp(values.fog,0,1,0),storm:clamp(values.storm,0,1,0),flash:s?clamp(s.flash,0,1,0):0,windDirection:n(c.windDirection,20),windStrength:clamp(c.windStrength,0,1,.3)};
}
// Where the sun really is at an hour (it goes below the horizon at night), the direction TO it.
export const sunPathAt=hour=>{const theta=((n(hour,12)-6)/24)*Math.PI*2;return unit([Math.cos(theta)*.45,Math.sin(theta),Math.sin(theta)*.55+.0001])};
// What the 3D view needs this frame, from the sun the scene already has (`solar`, see lighting.js):
//   solar   : the same, dimmed and greyed by the clouds, lit up by a lightning flash
//   sky     : parameters of the sky pass, or null without a Sky component (flat colour as before)
//   weather : the weather values, or null
//   fog     : fog asked by the weather ({amount, color}), or null
// Without Sky nor Weather, `solar` is returned as given: nothing changes.
export function atmosphereFrame(entities,solar,hour,{playing=false,manualSun=false}={}){
 const weather=weatherFrame(entities,playing),owner=skyOwner(entities);
 if(!weather&&!owner)return {solar,sky:null,weather:null,fog:null};
 let s=solar;const cloud=weather?.cloud||0,flash=weather?.flash||0;
 if(weather&&(cloud>0||flash>0)){
  const light=.299*solar.sky[0]+.587*solar.sky[1]+.114*solar.sky[2],grey=[light*.92,light*.95,light].map(v=>v*(1-.3*cloud));
  s={...solar,intensity:solar.intensity*(1-.75*cloud),ambient:solar.ambient*(1-.3*cloud)+flash*.9,sky:mix3(solar.sky,grey,cloud*.9).map(v=>Math.min(1,v+flash*.55))};
 }
 const fog=weather&&weather.fog>0?{amount:weather.fog,color:mix3(s.sky,[.7,.72,.75],.35).map(v=>v*(.75+.25*Math.min(1,s.ambient*3)))}:null;
 let sky=null;
 if(owner){
  const c=owner.sky,path=sunPathAt(hour),altitude=path[1],sunDirection=manualSun?unit(solar.direction):path,night=clamp((-altitude+.05)*3,0,1),twilight=Math.max(0,1-Math.abs(altitude)*4)*(1-cloud);
  const tint=mix3([.55,.68,.95],[.8,.82,.86],cloud),horizon=mix3(s.sky,[1,1,1],.38*(1-night*.7)).map((v,i)=>Math.min(1,v+twilight*[.5,.2,.02][i]));
  sky={zenith:s.sky.map((v,i)=>v*tint[i]),horizon,sunDirection,moonDirection:[-path[0],-path[1],-path[2]],sunColor:[...solar.color],
   sunOn:c.sun!==false&&sunDirection[1]>-.06?(1-cloud)*(manualSun?1:Math.min(1,solar.intensity+.25)):0,sunCos:Math.cos(1.6*clamp(c.sunSize??1,.2,6,1)*Math.PI/180),glow:clamp(c.glow??.6,0,1,.6)*(1-cloud*.8),
   moonOn:c.moon!==false&&-path[1]>-.06?(1-cloud)*night:0,stars:c.stars!==false?night*(1-cloud):0};
 }
 return {solar:s,sky,weather,fog};
}
// The Sky carries the hour of its scene. In the editor the clock shows that hour; in the game
// it starts from it and runs when the cycle is on (Blueprint « Heure » can still move it).
// `clock` is the lighting state ({hour}). False without a Sky: the scene keeps its own clock.
// Kept exact for an hour already between 0 and 24 (16.2 stays 16.2).
const wrapHour=(value,fallback)=>{const h=n(value,fallback)%24;return h<0?h+24:h};
const skyHour=c=>wrapHour(c.hour,14);
let clockKey=null;
export function syncSkyClock(entities,clock,playing=false,dt=0){
 const owner=skyOwner(entities);if(!owner||!clock)return false;
 const c=owner.sky,hour=skyHour(c);
 if(!playing){clock.hour=hour;clockKey=null;return true}
 // First frame of the game, another scene, or a script that set the hour of the Sky.
 const key=owner.id+":"+hour;if(key!==clockKey){clockKey=key;clock.hour=hour}
 if(c.cycle===true&&dt>0)clock.hour=(n(clock.hour,hour)+Math.min(.1,dt)*24/(clamp(c.dayMinutes,.1,14400,24)*60))%24;
 return true;
}
// Hour chosen in the editor (slider, presets): written on the Sky when there is one.
export function setSceneHour(entities,clock,hour,playing=false){
 const h=wrapHour(hour,12);clock.hour=h;
 if(!playing){const owner=skyOwner(entities);if(owner)owner.sky.hour=h}
 return h;
}
// Hour and period for Blueprints, and the signal at each change of period.
let lastPeriod=null;
export function resetAtmosphere(){lastPeriod=null;clockKey=null}
export function publishSky(ctx,hour,period,{globals={},emitSignal=()=>{}}={}){
 const entities=ctx?.entities;if(!ctx?.playing||!Array.isArray(entities))return false;
 const owner=skyOwner(entities);if(!owner)return false;
 globals.sky_hour=Math.round(((n(hour,12)%24)+24)%24*100)/100;globals.sky_period=period;
 if(lastPeriod!==null&&lastPeriod!==period){const name=String(owner.sky.eventName||'').trim();if(safeSignal.test(name))try{emitSignal(name,owner.id)}catch{}}
 lastPeriod=period;return true;
}
