// FPS weapon model with the mechanics competitive shooters standardised
// (Counter-Strike / Valorant spray patterns and first-shot accuracy, Call of Duty /
// Battlefield aim-down-sights, damage falloff and hit zones):
// fire modes (auto / semi / burst), rate of fire, magazine + reserve, tactical vs empty
// reload, hip / ADS / movement / airborne spread with per-shot bloom and recovery,
// learnable recoil pattern applied to the camera with recovery, ADS time and FOV zoom,
// pellets (shotgun), range falloff and head / body / limb multipliers.
// Pure and deterministic (seeded); the runtime casts the rays and applies damage.
const n=(v,d=0)=>Number.isFinite(Number(v))?Number(v):d;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const P=(pitch,yaw)=>[pitch,yaw];
export const WEAPON_PRESETS=Object.freeze({
 assaultRifle:{label:'Fusil d’assaut',mode:'auto',rpm:700,magazine:30,reserve:120,reload:2.1,reloadEmpty:2.6,damage:30,head:2.5,limb:.8,falloff:[[25,1],[50,.82],[80,.68]],range:120,pellets:1,
  spread:{hip:2.4,ads:.15,move:1.6,air:4,bloom:.32,max:4.5,recovery:7},recoil:{pattern:[P(.9,0),P(1,.1),P(1.1,-.1),P(1,.25),P(1,.35),P(.9,-.2),P(.8,-.45),P(.8,-.5),P(.7,.3),P(.7,.55),P(.6,.6),P(.6,-.3)],recovery:9,adsScale:.7},adsTime:.24,adsFov:.72},
 smg:{label:'Pistolet-mitrailleur',mode:'auto',rpm:900,magazine:32,reserve:160,reload:1.7,reloadEmpty:2.1,damage:22,head:2,limb:.85,falloff:[[12,1],[25,.75],[40,.55]],range:70,pellets:1,
  spread:{hip:2,ads:.35,move:.8,air:3,bloom:.22,max:3.5,recovery:9},recoil:{pattern:[P(.55,0),P(.6,.15),P(.6,-.2),P(.5,.3),P(.5,-.3),P(.45,.25)],recovery:11,adsScale:.75},adsTime:.18,adsFov:.8},
 pistol:{label:'Pistolet',mode:'semi',rpm:400,magazine:12,reserve:48,reload:1.4,reloadEmpty:1.8,damage:34,head:2.4,limb:.85,falloff:[[15,1],[30,.8],[50,.6]],range:70,pellets:1,
  spread:{hip:1.2,ads:.2,move:.7,air:2.5,bloom:.6,max:3,recovery:10},recoil:{pattern:[P(1.6,.1)],recovery:12,adsScale:.8},adsTime:.16,adsFov:.85},
 shotgun:{label:'Fusil à pompe',mode:'semi',rpm:75,magazine:6,reserve:30,reload:2.8,reloadEmpty:3.2,damage:14,head:1.5,limb:.9,falloff:[[8,1],[16,.6],[28,.25]],range:35,pellets:8,
  spread:{hip:5,ads:3.5,move:1,air:2,bloom:0,max:5,recovery:10},recoil:{pattern:[P(3.2,.3)],recovery:7,adsScale:.9},adsTime:.22,adsFov:.85},
 sniper:{label:'Fusil de précision',mode:'semi',rpm:45,magazine:5,reserve:25,reload:3,reloadEmpty:3.6,damage:95,head:2,limb:.75,falloff:[[100,1],[200,.9]],range:250,pellets:1,
  spread:{hip:6,ads:0,move:3,air:8,bloom:0,max:6,recovery:6},recoil:{pattern:[P(4,.2)],recovery:5,adsScale:.8},adsTime:.38,adsFov:.3}
});
// An override replaces the preset value. Empty, null, boolean or negative means
// « keep the preset » (the registered component stores -1 for that); 0 and above
// are taken as written, as before.
const overrides=value=>value!==null&&value!==''&&typeof value!=='boolean'&&Number.isFinite(Number(value))&&Number(value)>=0;
export function resolveWeapon(component={}){
 const base=WEAPON_PRESETS[component.preset]||WEAPON_PRESETS.assaultRifle;
 return {...base,...Object.fromEntries(['rpm','magazine','reserve','damage','range'].filter(k=>overrides(component[k])).map(k=>[k,Number(component[k])])),preset:WEAPON_PRESETS[component.preset]?component.preset:'assaultRifle'};
}
export function createWeaponState(def,seed=7){return {def,ammo:def.magazine,reserve:def.reserve,nextShot:0,reloadUntil:0,reloading:false,shotIndex:0,bloom:0,ads:0,burst:0,triggerWasDown:false,recoilDebt:[0,0],seed:seed>>>0||7};}
const random=s=>{s.seed^=s.seed<<13;s.seed^=s.seed>>>17;s.seed^=s.seed<<5;return (s.seed>>>0)/4294967296;};

// Per-frame: ADS blend, bloom recovery, recoil recovery (returned for the camera), reload completion.
export function tickWeapon(s,dt,{time=0,aiming=false}={}){
 const d=s.def,step=clamp(n(dt),0,.1);
 s.ads=clamp(s.ads+(aiming&&!s.reloading?1:-1)*step/Math.max(.05,d.adsTime),0,1);
 s.bloom=Math.max(0,s.bloom-d.spread.recovery*step);
 if(s.bloom===0)s.shotIndex=0;
 if(s.reloading&&time>=s.reloadUntil){const take=Math.min(d.magazine-s.ammo,s.reserve);s.ammo+=take;s.reserve-=take;s.reloading=false;}
 // Return part of the accumulated recoil (the camera drifts back down).
 const back=Math.min(1,d.recoil.recovery*step*.25),r=[s.recoilDebt[0]*back,s.recoilDebt[1]*back];s.recoilDebt=[s.recoilDebt[0]-r[0],s.recoilDebt[1]-r[1]];
 return {recover:r,fovScale:1+(d.adsFov-1)*s.ads};
}
export function startReload(s,time=0){const d=s.def;if(s.reloading||s.ammo>=d.magazine||s.reserve<=0)return false;s.reloading=true;s.reloadUntil=time+(s.ammo===0?d.reloadEmpty:d.reload);return true;}
export function currentSpread(s,{moving=false,airborne=false}={}){const d=s.def.spread;return (d.hip+(d.ads-d.hip)*s.ads)+(moving?d.move:0)+(airborne?d.air:0)+s.bloom;}
// Trigger handling: returns null when nothing fires, otherwise pellet directions
// (pitch/yaw offsets in degrees around the aim) and the recoil kick for the camera.
export function fireWeapon(s,{time=0,trigger=false,moving=false,airborne=false}={}){
 const d=s.def,pressed=trigger&&!s.triggerWasDown;s.triggerWasDown=trigger;
 if(!trigger||s.reloading||time<s.nextShot)return null;
 if(d.mode==='semi'&&!pressed)return null;
 if(s.ammo<=0){startReload(s,time);return null;}
 // Keep the cadence exact when a frame is longer than the shot interval (low FPS):
 // while the trigger stays held, the next shot is scheduled from the previous one
 // (catch-up window 0.5 s), not from the frame time.
 const interval=60/d.rpm,base=!pressed&&s.nextShot>0&&time-s.nextShot<.5?s.nextShot:time;
 s.ammo--;s.nextShot=base+interval;
 const spread=currentSpread(s,{moving,airborne}),pellets=[];
 for(let i=0;i<Math.max(1,d.pellets);i++){const r=Math.sqrt(random(s))*spread/2,a=random(s)*Math.PI*2;pellets.push({pitch:Math.sin(a)*r,yaw:Math.cos(a)*r});}
 const pat=d.recoil.pattern[Math.min(s.shotIndex,d.recoil.pattern.length-1)],k=1+(d.recoil.adsScale-1)*s.ads;
 const kick={pitch:pat[0]*k,yaw:pat[1]*k};s.recoilDebt=[s.recoilDebt[0]+kick.pitch,s.recoilDebt[1]+kick.yaw];
 s.shotIndex++;s.bloom=Math.min(d.spread.max,s.bloom+d.spread.bloom);
 if(s.ammo===0)startReload(s,time);
 return {pellets,kick,spread};
}
// Hit zone from where the ray met the target's vertical extent (box characters).
export function hitZone(pointY,bottom,height){const h=(n(pointY)-n(bottom))/Math.max(1e-6,n(height,1));return h>=.82?'head':h<.42?'limb':'body';}
// Zone of a scene raycast hit. raycastScene3d gives its point in scene units
// ({x, y: ground depth, z: height × 64}); bounds are in metres with y at the centre.
export const hitZoneOf=(point,bounds)=>hitZone(n(point?.z)/64,n(bounds?.y)-n(bounds?.h,1)/2,n(bounds?.h,1));
export function weaponDamage(def,distance,zone='body'){
 let m=1;for(const [range,mult] of def.falloff)if(n(distance)>=range)m=mult;else break;
 if(n(distance)>def.range)return 0;
 return def.damage*m*(zone==='head'?def.head:zone==='limb'?def.limb:1);
}
