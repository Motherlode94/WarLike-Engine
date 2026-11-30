// Script API of the FPS extension: `FPS.*`, identical in WarScript, JavaScript
// and TypeScript. Weapon calls act on the player's weapons, whatever object
// carries the script (a door, a trigger, the player itself). Wave calls read the
// `fps_*` variables kept by the extension. Arguments are validated; a wrong call
// throws a clear error. Reads never fail for want of a weapon: they give 0, ''
// or false, so a script can test `FPS.Weapons() > 0`. Commands need a weapon and
// return nothing, so that the sandboxed worker (which applies them after the
// frame) behaves the same.
import {findPlayerActor} from './gameplay-components.js';
import {fpsArmed,fpsLoadoutOf,fpsAddAmmo,fpsGiveWeapon,fpsSwitchWeapon,fpsReload,fpsHasWeapon,fpsStartWaves,fpsNotify,fpsPresetIds,fpsPresetLabel,fpsGrenadeCount,fpsAddGrenades} from './fps-extension.js';

const count=value=>Math.round(Number.isFinite(Number(value))?Number(value):0);
const none=(args,method)=>{if(args.length)throw Error('FPS.'+method+' n’attend aucun argument.')};
const weaponName=(value,method)=>{if(typeof value!=='string'||!fpsPresetIds.includes(value))throw Error('FPS.'+method+' attend une arme entre guillemets : '+fpsPresetIds.join(', ')+'.');return value};
export const fpsScriptReads=Object.freeze(['Ammo','Reserve','Magazine','Weapon','Slot','Weapons','HasWeapon','Grenades','Wave','Waves','EnemiesLeft','Kills','WaveCountdown']);
export const fpsScriptCommands=Object.freeze(['AddAmmo','GiveWeapon','SwitchWeapon','Reload','AddGrenades','StartWaves']);
export const fpsScriptMethods=Object.freeze([...fpsScriptReads,...fpsScriptCommands]);
export function callFpsScript(entity,ctx,method,args){
 const globals=ctx.globals||{},entities=ctx.entities||[];
 if(!fpsScriptMethods.includes(method))throw Error('Méthode FPS inconnue : '+method);
 const waveRead={Wave:'fps_wave',Waves:'fps_waves',EnemiesLeft:'fps_enemies',Kills:'fps_kills',WaveCountdown:'fps_wave_countdown'}[method];
 if(waveRead){none(args,method);return count(globals[waveRead])}
 if(method==='StartWaves'){
  none(args,method);
  // The spawner that carries the script, else every spawner of the scene.
  const targets=entity?.fpsWaveSpawner?[entity]:entities.filter(o=>o.fpsWaveSpawner);
  if(!targets.length)throw Error('FPS.StartWaves : aucun composant « FPS · Vagues d’ennemis » dans la scène.');
  for(const target of targets)fpsStartWaves(target,globals);return null;
 }
 const player=ctx.player||findPlayerActor(entities,{mode:'3d'}),loadout=fpsArmed(player)?fpsLoadoutOf(player):null;
 if(!loadout){
  if(fpsScriptCommands.includes(method))throw Error('FPS.'+method+' : le joueur ne porte pas d’arme (composant « FPS · Arme » ou « FPS · Arsenal »).');
  if(method==='HasWeapon'){if(args.length!==1)throw Error('FPS.HasWeapon attend une arme.');weaponName(args[0],method);return false}
  none(args,method);return method==='Weapon'?'':0;
 }
 const state=loadout.slots[loadout.active].state;
 switch(method){
  case 'Ammo':none(args,method);return state.ammo;
  case 'Reserve':none(args,method);return state.reserve;
  case 'Magazine':none(args,method);return state.def.magazine;
  case 'Weapon':none(args,method);return loadout.slots[loadout.active].preset;
  case 'Slot':none(args,method);return loadout.active+1;
  case 'Weapons':none(args,method);return loadout.slots.length;
  case 'Grenades':none(args,method);return fpsGrenadeCount(player);
  case 'AddGrenades':{
   if(args.length!==1||!Number.isInteger(args[0])||Math.abs(args[0])>99)throw Error('FPS.AddGrenades attend un nombre entier de grenades entre -99 et 99.');
   if(!player.fpsGrenades||player.fpsGrenades.enabled===false)throw Error('FPS.AddGrenades : le joueur n’a pas le composant « FPS · Grenades ».');
   const added=fpsAddGrenades(player,args[0]);if(added>0)fpsNotify(player,'+'+added+' grenade'+(added>1?'s':''),loadout.time);return null;
  }
  case 'HasWeapon':if(args.length!==1)throw Error('FPS.HasWeapon attend une arme.');return fpsHasWeapon(player,weaponName(args[0],method));
  case 'AddAmmo':{
   if(args.length!==1||typeof args[0]!=='number'||!Number.isFinite(args[0])||Math.abs(args[0])>9999)throw Error('FPS.AddAmmo attend un nombre de balles entre -9999 et 9999.');
   const added=fpsAddAmmo(player,args[0]);if(added>0)fpsNotify(player,'+'+added+' munitions',loadout.time);return null;
  }
  case 'GiveWeapon':{if(args.length!==1)throw Error('FPS.GiveWeapon attend une arme.');const preset=weaponName(args[0],method);if(fpsGiveWeapon(player,preset))fpsNotify(player,fpsPresetLabel(preset),loadout.time);return null}
  case 'SwitchWeapon':if(args.length!==1||!Number.isInteger(args[0])||args[0]<1||args[0]>9)throw Error('FPS.SwitchWeapon attend le numéro de l’arme, de 1 à 9.');fpsSwitchWeapon(player,args[0]-1);return null;
  case 'Reload':none(args,method);fpsReload(player);return null;
  default:throw Error('Méthode FPS inconnue : '+method);
 }
}
