// @ts-check
// Components removed from WarLike (December 2026): game-genre components (RTS, FPS, survival,
// horror, paranormal, platformer, simulation…), vehicles, genre AI and WarLike's own movement
// controllers. WarLike keeps Unity's components; game behaviour is written in scripts.
//
// WL-COMPAT-001: a project that still contains one of them opens unchanged. The data stays in the
// object (saved, exported, copied) but does nothing: the Inspector shows a « Composant supprimé »
// card and Play / export list a warning. Removing the card removes the data.

/** Object field → name the component had in the Add Component menu. */
export const REMOVED_COMPONENT_FIELDS=Object.freeze({
 grab3d:'Objet saisissable 3D',
 spawnPoint:'Point d’apparition',
 adventure:'Aventure · Journal et quête',
 adventureInteractable:'Aventure · Interaction ciblée',
 survival:'Survie · Besoins et fabrication',
 survivalNode:'Survie · Ressource ou campement',
 survivalWorld:'Survie · Cycle jour / nuit',
 superhero:'Super-héros · Pouvoirs',
 rpgProgression:'Progression RPG',
 simulationNode:'Simulation · Réseau et monde',
 tacticalUnit:'Unité tactique RTS',
 rtsResource:'RTS · Gisement de ressource',
 rtsHarvester:'RTS · Récolteur',
 rtsDepot:'RTS · Dépôt',
 rtsProduction:'RTS · Production d’unités',
 rtsHeadquarters:'RTS · Quartier général',
 rtsCommander:'RTS · Commandant adverse',
 rtsMinimap:'RTS · Minicarte',
 rtsCamera:'RTS · Caméra de commandement',
 rtsBuildable:'RTS · Constructible',
 rtsBuilder:'RTS · Bâtisseur',
 rtsConstruction:'RTS · Chantier',
 rtsTech:'RTS · Technologie',
 fpsWeapon:'FPS · Arme',
 fpsLoadout:'FPS · Arsenal',
 fpsGrenades:'FPS · Grenades',
 fpsPickup:'FPS · Ramassage',
 fpsWaveSpawner:'FPS · Vagues d’ennemis',
 simStock:'Simulation · Entrepôt',
 simMachine:'Simulation · Machine',
 simMarket:'Simulation · Vente',
 battleRoyaleZone:'Battle Royale · Zone',
 battleRoyaleCombatant:'Battle Royale · Combattant',
 platformerEnemy:'Plateforme · Ennemi',
 platformerHazard:'Plateforme · Piège',
 platformerAttack:'Plateforme · Attaque du héros',
 platformerLives:'Plateforme · Vies du héros',
 animalController:'Animal Controller · Comportement',
 combat:'Combat · Mêlée / Tir / Magie',
 combatDefense:'Combat · Résistances',
 characterSelect:'Character Select · Choix du personnage',
 stats:'Stats · Santé et endurance',
 inventory:'Inventaire',
 paranormalDetector:'Paranormal · EMF Detector',
 paranormalManifestation:'Paranormal · Manifestation',
 paranormalPossession:'Paranormal · Possession',
 paranormalAtmosphere:'Paranormal · Atmosphere',
 paranormalEvidence:'Paranormal · Evidence Journal',
 paranormalHauntedObject:'Paranormal · Haunted Object',
 paranormalHunt:'Paranormal · Hunt',
 paranormalSanity:'Paranormal · Sanity',
 paranormalSpirit:'Paranormal · Spirit',
 horrorSettings:'Survival Horror · Joueur',
 horrorAiConfig:'IA · Survival Horror',
 horrorHideConfig:'Cachette',
 horrorFearConfig:'Zone de peur',
 vehicleController:'Vehicle Controller · Arcade 2D/3D',
 groundVehiclePhysics:'Ground Vehicle Physics · Rapier 3D',
 aircraftPhysics:'Aircraft Physics · Avion / Hélicoptère',
 aircraftSystems:'Aircraft Systems · Train, volets, aérofreins et rotors',
 aircraftLandingGear:'Aircraft Landing Gear · Suspension Rapier',
 ai:'IA · Perception et navigation',
 worldPoliceConfig:'Police · Recherche',
 worldInfectedConfig:'Infecté · Horde',
 vehiclePursuit:'Vehicle Pursuit',
 navigationAgent:'Navigation Agent · Points de passage',
 controller2d:'Contrôleur de personnage 2D',
 controller3d:'Contrôleur de personnage 3D',
 platformMotion:'Plateforme mobile · Aller-retour',
 logic:'Visual Logic (ancien éditeur 2D)',
 trafficAI:'Trafic IA (World Builder)',
 pedestrianAI:'Piéton IA (World Builder)'
});
/** Native C# components (csharpComponents[].kind) removed from the menu and from the Web runtime. */
export const REMOVED_NATIVE_KINDS=Object.freeze(new Set(['Weapon','Damageable','Health','Projectile','Team','Score','Respawn','DeathmatchRules','SpawnPoint','AmmoPickup','HealthPickup','KillZone','ObjectiveZone','AutoRotate','LinearMotion','FollowActor','VehicleController','TacticalSquad','Roleplay','RacingRules','SimulationEconomy','RpgProgression','FourXEmpire']));

/** @typedef {{key:string,name:string,native?:boolean}} RemovedComponent */
/** @param {any} entity @returns {RemovedComponent[]} */
export function removedComponentsOf(entity){
 if(!entity||typeof entity!=='object')return [];
 /** @type {RemovedComponent[]} */
 const found=[];
 for(const [key,name] of Object.entries(REMOVED_COMPONENT_FIELDS))if(entity[key]!=null&&entity[key]!==false)found.push({key,name});
 for(const c of [...(Array.isArray(entity.csharpComponents)?entity.csharpComponents:[]),...(entity.csharpComponent?[entity.csharpComponent]:[])])
  if(c&&REMOVED_NATIVE_KINDS.has(c.kind))found.push({key:'csharp:'+c.kind,name:c.kind,native:true});
 return found;
}
/** Warnings for Play and export: the data is kept, the behaviour is gone. @param {any[]} entities */
export function inspectRemovedComponents(entities){
 const issues=[];
 for(const e of entities||[])for(const c of removedComponentsOf(e))
  issues.push({severity:'warning',entityId:e.id,message:(e.name||'#'+e.id)+' · '+c.name+' : composant supprimé de WarLike. Ses données sont conservées mais n’ont plus d’effet ; écris ce comportement dans un script.'});
 return issues;
}
/** Removes the data of one removed component (Inspector « Retirer »). @param {any} entity @param {string} key */
export function dropRemovedComponent(entity,key){
 if(key.startsWith('csharp:')){
  const kind=key.slice(7);
  if(Array.isArray(entity.csharpComponents))entity.csharpComponents=entity.csharpComponents.filter((/** @type {any} */c)=>c?.kind!==kind);
  if(entity.csharpComponent?.kind===kind)entity.csharpComponent=null;
  return true;
 }
 if(!Object.hasOwn(REMOVED_COMPONENT_FIELDS,key)||entity[key]==null)return false;
 delete entity[key];return true;
}
