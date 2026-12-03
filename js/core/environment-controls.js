// One place to read and change the sky and the weather of a scene, shared by every way of driving them:
// the Inspector edits the same fields, WarScript (Sky.*, Weather.*) and Blueprint / WarNode (« Ciel et
// météo · … ») call these functions. Values are clamped to the Inspector's ranges; a change that needs a
// component the scene does not have says so instead of doing nothing.
import {skyOwner,weatherOwner,weatherFrame,weatherTypes,setWeather,environmentTemperature,defaultSky,defaultWeather} from './atmosphere.js';
import {lighting} from './lighting.js';

const n=(v,d=0)=>Number.isFinite(Number(v))?Number(v):d;
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
// name → [component, field, min, max]. « Read only » values have no field.
export const ENVIRONMENT_NUMBERS=Object.freeze({
 hour:['sky','hour',0,24],dayMinutes:['sky','dayMinutes',.1,14400],sunSize:['sky','sunSize',.2,6],glow:['sky','glow',0,1],
 rayIntensity:['sky','rayIntensity',0,3],rayLength:['sky','rayLength',.05,1],
 hazeDensity:['sky','hazeDensity',0,10],hazeStart:['sky','hazeStart',0,100000],hazeHeight:['sky','hazeHeight',0,100000],
 cloudCover:['sky','cloudCover',0,1],cloudScale:['sky','cloudScale',.1,10],cloudSpeed:['sky','cloudSpeed',0,20],
 weatherIntensity:['weather','intensity',0,1],windDirection:['weather','windDirection',-360,360],windStrength:['weather','windStrength',0,1],transition:['weather','transition',0,600],
 temperature:['weather','temperature',-60,100],dayNightSwing:['weather','dayNightSwing',0,60],
 currentTemperature:null,cloud:null,rain:null,snow:null,fog:null,storm:null
});
export const ENVIRONMENT_SWITCHES=Object.freeze({rays:['sky','rays'],clouds:['sky','clouds'],cloudShadows:['sky','cloudShadows'],cycle:['sky','cycle'],sun:['sky','sun'],moon:['sky','moon'],stars:['sky','stars'],lightning:['weather','lightning'],globalTemperature:['weather','globalTemperature']});
export const ENVIRONMENT_LABELS=Object.freeze({
 hour:'Heure (0–24)',dayMinutes:'Durée d’une journée (min)',sunSize:'Taille du soleil',glow:'Halo du soleil',rayIntensity:'Rayons · intensité',rayLength:'Rayons · longueur (part de l’écran)',
 hazeDensity:'Brume · densité',hazeStart:'Brume · commence à (m)',hazeHeight:'Brume · épaisseur en hauteur (m)',cloudCover:'Nuages · couverture',cloudScale:'Nuages · taille',cloudSpeed:'Nuages · vitesse',
 weatherIntensity:'Météo · intensité',windDirection:'Vent · direction (°)',windStrength:'Vent · force',transition:'Météo · transition (s)',temperature:'Température de base (°C)',dayNightSwing:'Écart jour / nuit (°C)',
 currentTemperature:'Température actuelle (°C, lecture)',cloud:'Nuages actuels (lecture)',rain:'Pluie actuelle (lecture)',snow:'Neige actuelle (lecture)',fog:'Brouillard actuel (lecture)',storm:'Orage actuel (lecture)',
 rays:'Rayons de lumière',clouds:'Nuages dans le ciel',cloudShadows:'Ombres des nuages',cycle:'Cycle jour / nuit',sun:'Disque du soleil',moon:'Lune',stars:'Étoiles',lightning:'Éclairs',globalTemperature:'Température globale'
});
const ownerOf=(entities,kind)=>kind==='sky'?skyOwner(entities):weatherOwner(entities);
const need=(entities,kind)=>{const o=ownerOf(entities,kind);if(!o)throw Error(kind==='sky'?'Aucun composant Sky dans la scène (Créer › Ciel)':'Aucun composant Weather dans la scène (Créer › Météo)');return o};
const field=(o,kind,key)=>{const d=(kind==='sky'?defaultSky:defaultWeather)();return o[kind][key]??d[key]};

// Number of a parameter now (the running weather in a game, the hour of the clock).
export function getEnvironment(entities,name,{playing=false,clock=lighting}={}){
 if(name==='hour')return Math.round(n(clock?.hour,skyOwner(entities)?.sky?.hour??12)*1000)/1000;
 if(name==='currentTemperature'){const t=environmentTemperature(entities,n(clock?.hour,12),{playing});if(t===null)throw Error('Température globale désactivée (Weather › Température globale)');return t}
 if(['cloud','rain','snow','fog','storm'].includes(name)){const w=weatherFrame(entities,playing);return w?w[name]:0}
 if(Object.hasOwn(ENVIRONMENT_SWITCHES,name)){const [kind,key]=ENVIRONMENT_SWITCHES[name],o=need(entities,kind);return field(o,kind,key)===true?1:0}
 const spec=ENVIRONMENT_NUMBERS[name];if(!spec)throw Error('Paramètre de ciel ou de météo inconnu : '+name);
 const [kind,key]=spec,o=need(entities,kind);return n(field(o,kind,key));
}
// Changes a number. Turning rays up (or clouds on) switches them on; a haze value makes the haze custom.
export function setEnvironment(entities,name,value,{clock=lighting,playing=false}={}){
 if(Object.hasOwn(ENVIRONMENT_SWITCHES,name))return setEnvironmentSwitch(entities,name,n(value)!==0);
 const spec=ENVIRONMENT_NUMBERS[name];if(spec===undefined)throw Error('Paramètre de ciel ou de météo inconnu : '+name);
 if(spec===null)throw Error(ENVIRONMENT_LABELS[name]+' : valeur en lecture seule');
 const [kind,key,min,max]=spec,v=Number(value);if(!Number.isFinite(v))throw Error(ENVIRONMENT_LABELS[name]+' : nombre attendu');
 if(name==='hour'){const h=((v%24)+24)%24;if(clock)clock.hour=h;const o=skyOwner(entities);if(o)o.sky.hour=h;return h}
 const o=need(entities,kind);o[kind][key]=clamp(v,min,max);
 if(name==='rayIntensity')o.sky.rays=o.sky[key]>0;
 if(name.startsWith('haze')&&o.sky.haze!=='custom')o.sky.haze='custom';
 if(name==='temperature'||name==='dayNightSwing')o.weather.globalTemperature=true;
 return o[kind][key];
}
export function setEnvironmentSwitch(entities,name,on){
 const spec=ENVIRONMENT_SWITCHES[name];if(!spec)throw Error('Option de ciel ou de météo inconnue : '+name);
 const [kind,key]=spec,o=need(entities,kind);o[kind][key]=!!on;return !!on;
}
// The kind of weather (« clear », « rain »…) and a change of it, with its intensity and transition (−1: keep).
export const getWeatherType=entities=>weatherOwner(entities)?.weather?.type||'clear';
export function setWeatherType(entities,type,intensity=-1,transition=-1){
 if(!weatherTypes.includes(type))throw Error('Temps inconnu : '+type+' ('+weatherTypes.join(', ')+')');
 const o=need(entities,'weather');setWeather(o,type,n(intensity,-1)>=0?intensity:null,n(transition,-1)>=0?transition:null);return type;
}
export function setHazeColor(entities,color){
 const hex=String(color||'');if(!/^#[0-9a-f]{6}$/i.test(hex))throw Error('Couleur de brume : #rrggbb attendu');
 const o=need(entities,'sky');o.sky.hazeColor=hex.toLowerCase();if(o.sky.haze!=='custom')o.sky.haze='custom';return o.sky.hazeColor;
}
