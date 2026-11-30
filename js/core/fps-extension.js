// FPS extension (3D, first person):
//   FPS · Arme      the weapon in hand, from a preset, with optional overrides
//   FPS · Arsenal   several weapons, switching with 1–9 or the mouse wheel
//   FPS · Ramassage ammunition, health or a weapon picked up by walking on it
//   FPS · Vagues    waves of enemies copied from a model object
// Pure logic: no DOM, no rendering. The weapon model itself (spread, recoil,
// reload, damage) stays in fps-weapons.js; the 3D view casts the rays.
// Nothing is written in authored components. While playing, the weapons carried
// live on the player as `_fpsLoadout` (next to the `_fpsWeapon` the engine
// already kept there), so a saved game keeps magazines, reserves and weapons
// picked up, exactly as it kept the single weapon before. Wave numbers and
// pickup countdowns live in the Blueprint variables (`fps_*`), which UI texts,
// Blueprint conditions and sandboxed scripts can read without any extra API.
import {WEAPON_PRESETS,resolveWeapon,createWeaponState,startReload} from './fps-weapons.js';
import {healthOf} from './ai-perception.js';

const n=(value,fallback=0)=>Number.isFinite(Number(value))?Number(value):fallback;
const clamp=(value,min,max)=>Math.max(min,Math.min(max,n(value,min)));
const on=c=>!!c&&typeof c==='object'&&c.enabled!==false;
const METRE=64,MAX_RESERVE=9999;

export const fpsComponentIds=Object.freeze(['fpsWeapon','fpsLoadout','fpsPickup','fpsWaveSpawner']);
export const fpsPresetIds=Object.freeze(Object.keys(WEAPON_PRESETS));
export const fpsPresetLabel=id=>WEAPON_PRESETS[id]?.label||String(id||'');
// -1 keeps the value of the preset (see resolveWeapon). Every default below is also
// what the runtime does when the field is absent: the Inspector shows defaults on
// older data without writing them, so both must agree (weapons made before the
// extension have no `sounds` field and stay silent).
export const defaultFpsWeapon=()=>({enabled:true,preset:'assaultRifle',damage:-1,rpm:-1,magazine:-1,reserve:-1,range:-1,sounds:false});
export const defaultFpsLoadout=()=>({enabled:true,weapons:'pistol ; shotgun',maxWeapons:4,startSlot:1,switchTime:.35,wheel:true,sounds:true});
export const defaultFpsPickup=()=>({enabled:true,kind:'ammo',amount:0,weapon:'shotgun',radius:1.2,respawn:0,spin:90,sound:'pickup',eventName:''});
export const defaultFpsWaveSpawner=()=>({enabled:true,enemyId:0,waves:'3 ; 5 ; 8',spawnRadius:9,startDelay:3,delayBetween:5,autoStart:true,healthPerWave:0,corpseTime:6,winOnClear:true,eventName:''});
export const fpsComponentLabels=Object.freeze({
 fpsWeapon:{enabled:'Arme active',preset:'Arme (préréglage)',damage:'Dégâts par balle (−1 : préréglage)',rpm:'Cadence en tirs par minute (−1 : préréglage)',magazine:'Balles par chargeur (−1 : préréglage)',reserve:'Munitions en réserve (−1 : préréglage)',range:'Portée en mètres (−1 : préréglage)',sounds:'Sons de tir, de rechargement et de changement d’arme'},
 fpsLoadout:{enabled:'Arsenal actif',weapons:'Autres armes portées, séparées par « ; » (assaultRifle, smg, pistol, shotgun, sniper)',maxWeapons:'Nombre d’armes maximum (1 à 9)',startSlot:'Arme en main au départ (1 = la première)',switchTime:'Durée du changement d’arme (s)',wheel:'Changer d’arme avec la molette',sounds:'Sons de tir, de rechargement et de changement d’arme'},
 fpsPickup:{enabled:'Actif',kind:'Contenu',amount:'Quantité (0 = deux chargeurs, ou santé complète)',weapon:'Arme donnée (contenu « Arme »)',radius:'Rayon de ramassage (m)',respawn:'Réapparition après (s) · 0 = jamais',spin:'Rotation sur place (degrés/s) · 0 = fixe',sound:'Son joué (pickup, heal, click… vide = aucun)',eventName:'Signal Blueprint émis au ramassage (facultatif)'},
 fpsWaveSpawner:{enabled:'Actif',enemyId:'Ennemi modèle · ID de l’objet à copier (peut être inactif)',waves:'Ennemis par vague, séparés par « ; »',spawnRadius:'Rayon d’apparition autour de cet objet (m)',startDelay:'Délai avant la première vague (s)',delayBetween:'Délai entre deux vagues (s)',autoStart:'Démarrer au lancement du jeu',healthPerWave:'Santé en plus à chaque vague (%)',corpseTime:'Retirer les ennemis tombés après (s) · 0 = les laisser',winOnClear:'Victoire quand toutes les vagues sont repoussées',eventName:'Signal Blueprint émis à chaque vague (facultatif)'}
});
const presetOptions=fpsPresetIds.map(id=>[id,fpsPresetLabel(id)]);
export const fpsComponentOptions=Object.freeze({
 fpsWeapon:{preset:presetOptions},
 fpsPickup:{kind:[['ammo','Munitions pour l’arme en main'],['health','Soin'],['weapon','Arme']],weapon:presetOptions}
});

// « pistol ; Fusil à pompe ; SMG » → ['pistol','shotgun','smg']: preset ids or their
// French labels, unknown names ignored, no duplicates, 9 at most.
export function parseFpsWeapons(text){
 const list=[];
 for(const part of String(text??'').split(/[;,\n]/)){
  const wanted=part.trim().toLowerCase();if(!wanted)continue;
  const id=fpsPresetIds.find(p=>p.toLowerCase()===wanted||fpsPresetLabel(p).toLowerCase()===wanted);
  if(id&&!list.includes(id))list.push(id);
 }
 return list.slice(0,9);
}
// « 3 ; 5 ; 8 » → [3,5,8]: 20 waves of 1 to 40 enemies at most.
export function parseFpsWaves(text){
 return String(text??'').split(/[;,\n]/).map(part=>part.trim()).filter(Boolean).map(Number).filter(v=>Number.isFinite(v)&&v>=1).map(v=>Math.min(40,Math.round(v))).slice(0,20);
}

// A component read with its defaults: a field absent from older or hand-written
// data behaves exactly as the default the Inspector shows for it.
const loadoutOf=o=>({...defaultFpsLoadout(),...o.fpsLoadout}),pickupOf=o=>({...defaultFpsPickup(),...o.fpsPickup}),spawnerOf=o=>({...defaultFpsWaveSpawner(),...o.fpsWaveSpawner});
// `live` holds the arsenals built or checked during this session; one that comes
// back from a save is checked again before use.
let live=new WeakSet(),spawners=new WeakMap(),notices=new WeakMap();
export function resetFpsExtension(){live=new WeakSet();spawners=new WeakMap();notices=new WeakMap()}

// ---- Weapons carried by an object -------------------------------------------------
export const fpsArmed=o=>!!o&&(on(o.fpsWeapon)||on(o.fpsLoadout));
const capacityOf=o=>on(o.fpsLoadout)?clamp(Math.round(n(loadoutOf(o).maxWeapons,4)),1,9):1;
const switchTimeOf=o=>on(o.fpsLoadout)?clamp(n(loadoutOf(o).switchTime,.35),0,3):0;
const primaryOf=o=>on(o.fpsWeapon)?String(WEAPON_PRESETS[o.fpsWeapon.preset]?o.fpsWeapon.preset:'assaultRifle'):'';
const seedOf=o=>n(o.id,7)||7;
const slotFor=(component,seed,primary=false)=>{const def=resolveWeapon(component);return {preset:def.preset,state:createWeaponState(def,seed),primary}};
// Ammunition kept by a saved game: only the counts are taken back, on a fresh
// state of the current weapon definition, so an old or damaged save can never
// leave a weapon that cannot fire (timers of another session, changed presets).
function restored(slot,saved){
 const s=slot.state,from=saved&&typeof saved==='object'?saved:null;
 if(from){s.ammo=clamp(Math.round(n(from.ammo,s.ammo)),0,s.def.magazine);s.reserve=clamp(Math.round(n(from.reserve,s.reserve)),0,MAX_RESERVE)}
 return slot;
}
function buildLoadout(o){
 const slots=[],seed=seedOf(o);
 // The primary weapon keeps the seed it always had: same spread as before the extension.
 if(on(o.fpsWeapon)){
  const slot=slotFor(o.fpsWeapon,seed,true);
  // A game saved before the arsenal existed only carries `_fpsWeapon`.
  slots.push(o._fpsWeapon?.def?.preset===slot.preset?restored(slot,o._fpsWeapon):slot);
 }
 if(on(o.fpsLoadout))for(const preset of parseFpsWeapons(loadoutOf(o).weapons)){
  if(slots.length>=capacityOf(o))break;
  if(!slots.some(slot=>slot.preset===preset))slots.push(slotFor({preset},seed+slots.length*101));
 }
 const active=on(o.fpsLoadout)?clamp(Math.round(n(loadoutOf(o).startSlot,1))-1,0,Math.max(0,slots.length-1)):0;
 return {slots,active,switchUntil:0,primary:primaryOf(o),time:0};
}
// An arsenal read back from a saved game: same weapons in the same order, same
// ammunition, same weapon in hand. Anything unreadable falls back to a fresh one.
function adoptLoadout(o,saved){
 if(!saved||typeof saved!=='object'||!Array.isArray(saved.slots)||!saved.slots.length||saved.slots.length>9)return buildLoadout(o);
 const slots=[],seed=seedOf(o);let primaryUsed=false;
 for(const old of saved.slots){
  const preset=old?.preset;if(!WEAPON_PRESETS[preset]||slots.some(slot=>slot.preset===preset))continue;
  const primary=old.primary===true&&!primaryUsed;if(primary)primaryUsed=true;
  // The slot of « FPS · Arme » takes its overrides again; one whose weapon was swapped in play keeps its place.
  const slot=primary&&primaryOf(o)===preset?slotFor(o.fpsWeapon,seed,true):Object.assign(slotFor({preset},seed+slots.length*101),{primary});
  slots.push(restored(slot,old.state));
 }
 if(!slots.length)return buildLoadout(o);
 return {slots,active:clamp(Math.round(n(saved.active)),0,slots.length-1),switchUntil:0,primary:typeof saved.primary==='string'?saved.primary:primaryOf(o),time:0};
}
// The runtime arsenal of an object, or null when it carries no weapon.
export function fpsLoadoutOf(o){
 if(!fpsArmed(o))return null;
 let rt=o._fpsLoadout;
 if(!rt||!live.has(rt)){rt=o._fpsLoadout=rt?adoptLoadout(o,rt):buildLoadout(o);live.add(rt)}
 const primary=primaryOf(o);
 if(primary!==rt.primary){
  // Historic behaviour kept: changing fpsWeapon.preset while playing (script,
  // Blueprint) puts that weapon in hand with a full magazine.
  const index=rt.slots.findIndex(slot=>slot.primary);
  if(!primary){if(index>=0)rt.slots.splice(index,1)}
  else{
   const slot=slotFor(o.fpsWeapon,seedOf(o),true);
   rt.slots=rt.slots.filter((other,i)=>i===index||other.preset!==slot.preset);
   const at=rt.slots.findIndex(other=>other.primary);
   if(at>=0)rt.slots[at]=slot;else rt.slots.unshift(slot);
   rt.active=rt.slots.indexOf(slot);
  }
  rt.primary=primary;rt.active=clamp(rt.active,0,Math.max(0,rt.slots.length-1));
 }
 return rt.slots.length?rt:null;
}
export const fpsActiveWeapon=o=>{const rt=fpsLoadoutOf(o);return rt?rt.slots[rt.active].state:null};
// The 3D view calls this once per frame with its clock (seconds); commands that
// arrive from a Blueprint or a script use the same clock.
export function fpsBeginFrame(o,time){const rt=fpsLoadoutOf(o);if(rt)rt.time=n(time);return rt}
export const fpsSwitching=(o,time)=>{const rt=fpsLoadoutOf(o);return !!rt&&n(time,rt.time)<rt.switchUntil};
export function fpsSwitchWeapon(o,slot,time){
 const rt=fpsLoadoutOf(o);if(!rt)return false;
 slot=Math.round(n(slot,-1));if(slot<0||slot>=rt.slots.length||slot===rt.active)return false;
 // A reload under way is abandoned: the magazine keeps what it had.
 const from=rt.slots[rt.active].state;from.reloading=false;from.ads=0;from.recoilDebt=[0,0];from.triggerWasDown=false;
 rt.active=slot;rt.switchUntil=n(time,rt.time)+switchTimeOf(o);return true;
}
export function fpsCycleWeapon(o,direction,time){
 const rt=fpsLoadoutOf(o);if(!rt||rt.slots.length<2)return false;
 return fpsSwitchWeapon(o,(rt.active+(direction<0?-1:1)+rt.slots.length)%rt.slots.length,time);
}
// Adds (or removes, with a negative number) rounds to the reserve of the weapon in hand.
export function fpsAddAmmo(o,amount){
 const s=fpsActiveWeapon(o);if(!s)return 0;
 const before=s.reserve;s.reserve=clamp(Math.round(s.reserve+n(amount)),0,MAX_RESERVE);return s.reserve-before;
}
// 'added' (new weapon, now in hand), 'ammo' (already carried: two magazines),
// 'replaced' (arsenal full: takes the place of the weapon in hand) or null.
export function fpsGiveWeapon(o,preset,time){
 const rt=fpsLoadoutOf(o);if(!rt||!WEAPON_PRESETS[preset])return null;
 const owned=rt.slots.find(slot=>slot.preset===preset);
 if(owned){owned.state.reserve=clamp(owned.state.reserve+owned.state.def.magazine*2,0,MAX_RESERVE);return 'ammo'}
 const slot=slotFor({preset},seedOf(o)+rt.slots.length*101+rt.slots.reduce((sum,other)=>sum+other.state.seed%97,0));
 if(rt.slots.length<capacityOf(o)){rt.slots.push(slot);fpsSwitchWeapon(o,rt.slots.length-1,time);return 'added'}
 slot.primary=rt.slots[rt.active].primary;rt.slots[rt.active]=slot;rt.switchUntil=n(time,rt.time)+switchTimeOf(o);return 'replaced';
}
export function fpsReload(o,time){const rt=fpsLoadoutOf(o);if(!rt||n(time,rt.time)<rt.switchUntil)return false;return startReload(rt.slots[rt.active].state,n(time,rt.time))}
export const fpsHasWeapon=(o,preset)=>!!fpsLoadoutOf(o)?.slots.some(slot=>slot.preset===preset);
// Off unless ticked on « FPS · Arme »; on unless unticked on « FPS · Arsenal ».
export const fpsSounds=o=>on(o?.fpsWeapon)&&o.fpsWeapon.sounds===true||on(o?.fpsLoadout)&&o.fpsLoadout.sounds!==false;
// What the HUD shows: the weapons carried and the one in hand.
export function fpsLoadoutView(o,time){
 const rt=fpsLoadoutOf(o);if(!rt)return null;
 return {active:rt.active,switching:n(time,rt.time)<rt.switchUntil,slots:rt.slots.map((slot,index)=>({index,preset:slot.preset,label:slot.state.def.label||slot.preset,ammo:slot.state.ammo,reserve:slot.state.reserve,active:index===rt.active}))};
}
// Number keys of a QWERTY row and the characters the same keys give on an AZERTY keyboard.
const slotKeys=[['1','&'],['2','é'],['3','"'],['4','\''],['5','('],['6','-'],['7','è'],['8','_'],['9','ç']];
export function fpsSlotFromKeys(pressed){
 if(!pressed||typeof pressed.has!=='function')return -1;
 for(let i=0;i<slotKeys.length;i++)if(slotKeys[i].some(key=>pressed.has(key)))return i;
 return -1;
}
// A short message for the player (« +30 munitions »), shown by the HUD for a moment.
export function fpsNotify(o,text,time){if(o)notices.set(o,{text:String(text).slice(0,60),at:n(time)})}
export function fpsNoticeOf(o,time,duration=2.2){const note=o&&notices.get(o);return note&&n(time)-note.at<duration&&n(time)>=note.at?note.text:null}

// ---- Pickups ----------------------------------------------------------------------
const centre=o=>({x:n(o.x)+n(o.w,32)/2,y:n(o.y)+n(o.depth3d??o.h,32)/2,z:n(o.elevation3d)});
const pickupKey=o=>'fps_pickup_'+o.id;
// Applies the content to the player. Returns the message shown, or null when
// nothing was taken (full health, no weapon in hand…): the pickup then stays.
export function fpsTakePickup(player,component,time){
 const c={...defaultFpsPickup(),...component};
 if(c.kind==='health'){
  const stats=player?.stats,max=Math.max(1,n(stats?.maxHealth,100)),health=healthOf(player);
  if(!player||health<=0||health>=max)return null;
  const next=Math.min(max,health+(n(c.amount)>0?n(c.amount):max));
  if(stats)stats.health=next;player.hp=next;
  return '+'+Math.round(next-health)+' santé';
 }
 if(!fpsArmed(player))return null;
 if(c.kind==='weapon'){
  const result=fpsGiveWeapon(player,c.weapon,time);if(!result)return null;
  return result==='ammo'?'Munitions · '+fpsPresetLabel(c.weapon):fpsPresetLabel(c.weapon);
 }
 const s=fpsActiveWeapon(player);if(!s||s.reserve>=MAX_RESERVE)return null;
 const added=fpsAddAmmo(player,n(c.amount)>0?n(c.amount):s.def.magazine*2);
 return added>0?'+'+added+' munitions':null;
}
function tickPickup(o,player,frame,globals,time,emitSignal,sound){
 const c=pickupOf(o),key=pickupKey(o),left=n(globals[key]);
 if(left>0){
  // Waiting to come back. The countdown is a Blueprint variable, so it survives a save.
  const next=Math.round((left-frame)*1000)/1000;
  if(next>0){globals[key]=next;o._sequenceDestroyed=true}
  else{delete globals[key];delete o._sequenceDestroyed}
  return;
 }
 if(o._sequenceDestroyed||o.enabled===false)return;
 if(n(c.spin)&&frame>0)o.rotation=(n(o.rotation)+n(c.spin)*frame)%360;
 if(!player||healthOf(player)<=0)return;
 const a=centre(player),b=centre(o),radius=clamp(n(c.radius,1.2),.2,20);
 if(Math.hypot(a.x-b.x,a.y-b.y)>radius*METRE||Math.abs(a.z-b.z)>radius+1.5)return;
 const message=fpsTakePickup(player,c,time);if(!message)return;
 fpsNotify(player,message,time);
 if(c.sound)try{sound(String(c.sound))}catch{}
 if(c.eventName)try{emitSignal(String(c.eventName),o.id)}catch{}
 o._sequenceDestroyed=true;
 if(n(c.respawn)>0)globals[key]=Math.min(3600,n(c.respawn));
}

// ---- Waves ------------------------------------------------------------------------
const waveKey=o=>'fps_wave_'+o.id,startKey=o=>'fps_waves_on_'+o.id;
// Starts the waves of a spawner whose « Démarrer au lancement » is off (Blueprint, script).
export function fpsStartWaves(o,globals){if(!o?.fpsWaveSpawner||!globals)return false;globals[startKey(o)]=1;return true}
const stripped=['sequenceLocal','sequenceLocalTypes','parentId','prefabSourceId','prefabNodeKey','prefabInstanceRootId','prefabLinks','prefabOverrides','rtsOrder','rtsQueue','aiTargetId'];
function spawnEnemy(o,template,entities,ctx,index,count,wave){
 const c=spawnerOf(o),copy=structuredClone(template),at=centre(o);
 for(const key of Object.keys(copy))if(key.startsWith('_'))delete copy[key];
 for(const key of stripped)delete copy[key];
 copy.id=ctx.allocateId?ctx.allocateId():Math.max(0,...entities.map(e=>n(e.id)))+1;
 copy.name=String(template.name||'Ennemi').replace(/^Modèle\s*·\s*/,'').slice(0,70)+' '+copy.id;
 copy.enabled=true;copy.visible=true;copy.playable3d=false;copy.fpsWaveOwner=o.id;delete copy.fpsWaveDead;
 // A ring around the spawner; each wave is turned by the golden angle so that
 // enemies do not always come out at the same places.
 const angle=index/count*Math.PI*2+wave*2.399963,radius=Math.max(0,n(c.spawnRadius,9))*METRE*(count>12&&index%2?.72:1);
 copy.x=at.x+Math.cos(angle)*radius-n(copy.w,32)/2;copy.y=at.y+Math.sin(angle)*radius-n(copy.depth3d??copy.h,32)/2;
 copy.elevation3d=n(o.elevation3d);
 if(copy.ai&&typeof copy.ai==='object')copy.ai={...copy.ai,enabled:true,state:'idle',homeX:null,homeY:null};
 if(copy.stats&&typeof copy.stats==='object'){
  const max=Math.max(1,Math.round(n(copy.stats.maxHealth,100)*(1+Math.max(0,n(c.healthPerWave))/100*(wave-1))));
  copy.stats={...copy.stats,maxHealth:max,health:max};if('hp' in copy)copy.hp=max;
 }
 entities.push(copy);return copy;
}
function tickSpawner(o,entities,frame,ctx,globals,emitSignal){
 const c=spawnerOf(o),waves=parseFpsWaves(c.waves),key=waveKey(o);
 let st=spawners.get(o);if(!st){st={timer:null,fallen:new Map()};spawners.set(o,st)}
 const launched=clamp(Math.round(n(globals[key])),0,waves.length),info={launched,total:waves.length,alive:0,countdown:0,done:false,missing:false,kills:0};
 const keep=clamp(n(c.corpseTime,6),0,600);
 for(const e of entities){
  if(e.fpsWaveOwner!==o.id)continue;
  if(healthOf(e)>0&&!e._sequenceDestroyed&&e.enabled!==false){info.alive++;continue}
  // Counted once, on the object itself, so a reloaded save does not count it twice.
  if(!e.fpsWaveDead){e.fpsWaveDead=true;info.kills++}
  if(keep>0&&!e._sequenceDestroyed){const since=(st.fallen.get(e.id)||0)+frame;st.fallen.set(e.id,since);if(since>=keep){e._sequenceDestroyed=true;st.fallen.delete(e.id)}}
 }
 if(!waves.length){info.done=true;return info}
 const template=entities.find(e=>e.id===Math.round(n(c.enemyId))&&e!==o);
 if(!template){info.missing=launched<waves.length;info.done=!info.missing&&info.alive===0;return info}
 const started=c.autoStart!==false||n(globals[startKey(o)])===1;
 if(info.alive>0||!started){st.timer=null;return info}
 if(launched>=waves.length){info.done=true;return info}
 if(st.timer===null)st.timer=clamp(n(launched===0?c.startDelay:c.delayBetween),0,600);
 st.timer-=frame;info.countdown=Math.max(0,st.timer);
 if(st.timer>0)return info;
 st.timer=null;
 const wave=launched+1,count=waves[launched];
 for(let i=0;i<count&&entities.length<10000;i++){spawnEnemy(o,template,entities,ctx,i,count,wave);info.alive++}
 globals[key]=wave;info.launched=wave;
 if(c.eventName)try{emitSignal(String(c.eventName),o.id)}catch{}
 return info;
}

// Weapon in hand, written to the Blueprint variables for UI texts, Blueprint
// conditions and sandboxed scripts (which only see a snapshot of the variables).
// Nothing is written for an object without a weapon.
export function fpsPublishWeapon(globals,player){
 const rt=globals&&fpsArmed(player)?fpsLoadoutOf(player):null;if(!rt)return false;
 const slot=rt.slots[rt.active],s=slot.state;
 globals.fps_ammo=s.ammo;globals.fps_reserve=s.reserve;globals.fps_magazine=s.def.magazine;globals.fps_weapon=slot.preset;
 globals.fps_slot=rt.active+1;globals.fps_slots=rt.slots.length;globals.fps_weapons=rt.slots.map(other=>other.preset).join(';');
 return true;
}

// ---- One frame ----------------------------------------------------------------------
// Does nothing in a scene without FPS components, and nothing in 2D.
export function updateFpsExtension(dt,ctx,{globals={},emitSignal=()=>{},setPhase=()=>{},sound=()=>{},now=null}={}){
 const entities=ctx?.entities;if(!ctx?.playing||ctx.mode!=='3d'||!Array.isArray(entities))return false;
 const player=ctx.player||null,frame=clamp(dt,0,.1),rt=fpsArmed(player)?fpsLoadoutOf(player):null;
 const time=Number.isFinite(now)?now:rt?rt.time:0;
 const pickups=[],waveObjects=[];
 for(const o of entities){if(o.fpsPickup&&o.fpsPickup.enabled!==false)pickups.push(o);if(on(o.fpsWaveSpawner)&&o.enabled!==false&&!o._sequenceDestroyed)waveObjects.push(o)}
 if(!rt&&!pickups.length&&!waveObjects.length)return false;
 for(const o of pickups)tickPickup(o,player,frame,globals,time,emitSignal,sound);
 if(rt)fpsPublishWeapon(globals,player);
 if(waveObjects.length){
  let wave=0,total=0,alive=0,kills=0,countdown=Infinity,done=true,missing=false,wins=false;
  // The list grows while a wave comes out: iterate over the spawners found before.
  for(const o of waveObjects){
   const info=tickSpawner(o,entities,frame,ctx,globals,emitSignal);
   wave=Math.max(wave,info.launched);total=Math.max(total,info.total);alive+=info.alive;kills+=info.kills;
   if(info.countdown>0)countdown=Math.min(countdown,info.countdown);
   if(!info.done)done=false;if(info.missing)missing=true;if(o.fpsWaveSpawner.winOnClear!==false)wins=true;
  }
  globals.fps_wave=wave;globals.fps_waves=total;globals.fps_enemies=alive;globals.fps_kills=Math.round(n(globals.fps_kills))+kills;
  globals.fps_wave_countdown=Number.isFinite(countdown)?Math.ceil(countdown):0;globals.fps_wave_missing=missing?1:0;
  // A player who fell with the last enemy has lost: the variable is set, the victory is not declared.
  if(done&&!missing&&total>0&&!n(globals.fps_waves_cleared)){globals.fps_waves_cleared=1;if(wins&&(!player||healthOf(player)>0))setPhase('won','Toutes les vagues sont repoussées.')}
 }
 return true;
}
// Read by the HUD: null without a wave spawner in the game.
export function fpsWaveView(globals){
 if(!globals||!(n(globals.fps_waves)>0))return null;
 return {wave:Math.round(n(globals.fps_wave)),total:Math.round(n(globals.fps_waves)),enemies:Math.round(n(globals.fps_enemies)),countdown:Math.round(n(globals.fps_wave_countdown)),kills:Math.round(n(globals.fps_kills)),missing:n(globals.fps_wave_missing)===1,cleared:n(globals.fps_waves_cleared)===1};
}
