import {defaultCombat,combatFieldLabels} from './combat-runtime.js';
// French authoring labels and parameter schemas. Runtime opcodes stay stable.
// Weapons of the FPS extension (ids of WEAPON_PRESETS in fps-weapons.js).
const fpsWeaponChoices=['assaultRifle','smg','pistol','shotgun','sniper'];
const groups={
 'Combat':['combatMelee','combatFire','combatCast','combatReload'],
 'Survie · Fabrication':['survivalInteract','craftSurvivalItem','consumeSurvivalItem','repairSurvivalTool'],
 'Animation & FX':['playAnimatorState','setAnimatorParameter','emitOwnedFx'],
 'Hero Forge':['castHeroPower','restoreHeroEnergy','giveExperience','upgradeHeroSkill','emitFx','repairSimulationNode','rtsOrder'],
 'Fonctions':['callFunction','returnFunction'],
 'Logique':['branch','wait','waitRandom','restartSequence','stopSequence','emitSignal','enableObject','toggleActive'],
 'Transform':['lookAtObject','rotateBy','translateBy'],
 'Physique':['addForce','setVelocity'],
 'Timeline':['playDirector','pauseDirector','stopDirector','skipDirector'],
 'Véhicule · Cinématique':['enterVehicle','exitVehicle'],
 'Vidéo':['playVideo','pauseVideo','stopVideo'],
 'Particules':['playParticles','stopParticles','emitParticles'],
 'Rendu':['volumeWeight','weatherSet','timeSet'],
 'RTS · Économie':['rtsTrain','rtsCancelTrain','rtsAddResource','rtsResearch','rtsBuild'],
 'FPS · Armes et vagues':['fpsGiveAmmo','fpsGiveWeapon','fpsSwitchWeapon','fpsReload','fpsGiveGrenades','fpsStartWaves'],
 'Débogage':['debugLog'],
 'Variables':['setVariable','addVariable','setLocal','addLocal'],
 'Partie & sauvegarde':['winGame','loseGame','pauseGame','resumeGame','saveGame','loadGame','setCheckpoint','restoreCheckpoint','loadScene'],
 'Objectifs & temps':['setObjective','addObjectiveProgress','completeObjective','startTimer','stopTimer'],
 'Interface & dialogue':['message','showDialogue','closeDialogue','openLink','playSound','consumeQuestItem'],
 'Monde & objets':['spawnObject','destroyObject','moveObject','teleportObject','setPosition','setRotation','setScale','setColor','setVisibility','toggleVisibility','setCollision','setTag','removeTag','setLight','setAudio'],
 'Personnage & inventaire':['setHealth','addHealth','damageObject','healObject','consumeHealingItem','transferItem','giveItem','removeItem','equipItem','setAnimation','setBehavior','setSpeed','addSpeed','setStamina','addStamina'],
 'Score & équipe':['setScore','addScore','setTeam'],
 'Survie & horreur':['setHunger','addHunger','setThirst','addThirst','setFear','setThreat'],
 'Intelligence artificielle':['setAiBehavior','setAiRelation','setAiSpeed','followAiTarget','stopAi','setAiState','setAiFaction','setAiTarget','clearAiTarget','setAiEnabled','setAiDetection','setAiAttackRange','setAiPatrolPoint','setAiLineOfSight','setAiFieldOfView','setAiMemory','setAiSearchDuration']
};
export const instructionLabels={
 lookAtObject:'Regarder un objet · Look At',rotateBy:'Tourner de… · Rotate',translateBy:'Déplacer en local · Translate',toggleVisibility:'Basculer la visibilité',toggleActive:'Basculer actif / inactif',
 addForce:'Ajouter une force · Add Force',setVelocity:'Définir la vélocité · Change Velocity',debugLog:'Journal de débogage · Debug Log',waitRandom:'Attendre un délai aléatoire',
 fpsGiveGrenades:'FPS · Donner des grenades',fpsGiveAmmo:'FPS · Donner des munitions',fpsGiveWeapon:'FPS · Donner une arme',fpsSwitchWeapon:'FPS · Prendre en main l’arme n°',fpsReload:'FPS · Recharger',fpsStartWaves:'FPS · Lancer les vagues d’ennemis',
 rtsTrain:'RTS · Produire des unités (nombre)',rtsCancelTrain:'RTS · Annuler la production',rtsAddResource:'RTS · Ajouter une ressource à l’équipe de la cible',rtsResearch:'RTS · Rechercher une technologie (équipe de la cible)',rtsBuild:'RTS · Construire un bâtiment (la cible est le bâtisseur)',volumeWeight:'Volume · Weight (fondu du rendu)',weatherSet:'Weather · Changer le temps',timeSet:'Ciel · Régler l’heure du jour',playParticles:'Particle System · Play',stopParticles:'Particle System · Stop',emitParticles:'Particle System · Emit (nombre)',playVideo:'Vidéo · Lire',pauseVideo:'Vidéo · Pause',stopVideo:'Vidéo · Arrêter',restartSequence:'Redémarrer les instructions',stopSequence:'Arrêter les instructions',playDirector:'Timeline · Lire',skipDirector:'Timeline · Passer la cinématique',enterVehicle:'Mettre le joueur au volant',exitVehicle:'Faire descendre le joueur du véhicule',pauseDirector:'Timeline · Pause',stopDirector:'Timeline · Arrêter',
 combatMelee:'Combat · Attaquer en mêlée',combatFire:'Combat · Tirer avec une arme',combatCast:'Combat · Lancer un sort',combatReload:'Combat · Recharger le chargeur',
 callFunction:'Appeler une fonction',returnFunction:'Retourner de la fonction',
 consumeQuestItem:'Consommer un objet de quête partagé',repairSurvivalTool:'Réparer un outil de survie',survivalInteract:'Récolter une ressource de survie',craftSurvivalItem:'Fabriquer un objet de survie',consumeSurvivalItem:'Utiliser une provision ou un campement',
 playAnimatorState:'Activer un état Animator',setAnimatorParameter:'Définir un paramètre Animator',emitOwnedFx:'Déclencher le FX de l’objet',
 castHeroPower:'Activer un pouvoir',restoreHeroEnergy:'Restaurer de l’énergie',giveExperience:'Donner de l’expérience',upgradeHeroSkill:'Améliorer une compétence',emitFx:'Émettre un effet visuel',repairSimulationNode:'Secourir / réparer une installation',rtsOrder:'Donner un ordre RTS',
 branch:'Si / Sinon',wait:'Attendre',emitSignal:'Envoyer un signal',enableObject:'Activer un objet',
 setVariable:'Définir une variable',addVariable:'Modifier une variable',setLocal:'Définir une variable locale',addLocal:'Modifier une variable locale',
 winGame:'Terminer par une victoire',loseGame:'Terminer par une défaite',pauseGame:'Mettre en pause',resumeGame:'Reprendre la partie',saveGame:'Sauvegarder la partie',loadGame:'Charger une sauvegarde',setCheckpoint:'Poser un checkpoint',restoreCheckpoint:'Revenir au checkpoint',loadScene:'Changer de scène',
 setObjective:'Créer un objectif',addObjectiveProgress:'Faire progresser un objectif',completeObjective:'Terminer un objectif',startTimer:'Démarrer un compte à rebours',stopTimer:'Arrêter un compte à rebours',
 message:'Afficher un message',openLink:'Proposer un lien web · Open URL (https)',playSound:'Jouer un son · Play One Shot',showDialogue:'Afficher un dialogue',closeDialogue:'Fermer le dialogue',
 spawnObject:'Créer une instance d’objet',destroyObject:'Détruire un objet',moveObject:'Déplacer un objet',teleportObject:'Téléporter un objet',setPosition:'Définir la position',setRotation:'Définir la rotation',setScale:'Définir l’échelle',setColor:'Changer la couleur',setVisibility:'Afficher / masquer',setCollision:'Activer la collision',setTag:'Ajouter un tag',removeTag:'Retirer un tag',
 setHealth:'Définir la santé',addHealth:'Modifier la santé',damageObject:'Infliger des dégâts',healObject:'Soigner',consumeHealingItem:'Consommer un objet de soin',transferItem:'Transférer un objet',giveItem:'Donner un objet',removeItem:'Retirer un objet',equipItem:'Équiper un objet',setAnimation:'Jouer une animation',setBehavior:'Définir le comportement',setSpeed:'Définir la vitesse',addSpeed:'Modifier la vitesse',
 setAiBehavior:'Choisir le comportement IA',setAiRelation:'Choisir la relation IA',setAiSpeed:'Régler la vitesse IA',followAiTarget:'Suivre un objet',stopAi:'Arrêter le comportement IA',setAiState:'Définir l’état IA',setAiFaction:'Définir la faction',setAiTarget:'Désigner une cible IA',clearAiTarget:'Oublier la cible IA',setAiEnabled:'Activer l’IA',setAiDetection:'Régler la détection',setAiAttackRange:'Régler la portée d’attaque',setAiPatrolPoint:'Définir le point de patrouille',setAiLineOfSight:'Exiger une ligne de vue',setAiFieldOfView:'Régler le champ de vision',setAiMemory:'Régler la mémoire IA',setAiSearchDuration:'Régler la durée de recherche',
 reloadWeapon:'Recharger l’arme',setWeaponAmmo:'Définir les munitions',addWeaponAmmo:'Ajouter des munitions',setWeaponDamage:'Définir les dégâts de l’arme',repairVehicle:'Réparer le véhicule',refuelVehicle:'Ravitailler le véhicule',setVehicleEngine:'Allumer le moteur',fireVehicleWeapon:'Tirer avec le véhicule',setVehicleGear:'Changer de rapport',setVehicleWeapon:'Armer le véhicule',
 setScore:'Définir le score',addScore:'Modifier le score',setTeam:'Changer d’équipe',setFuel:'Définir le carburant',addFuel:'Modifier le carburant',setHunger:'Définir la faim',addHunger:'Modifier la faim',setThirst:'Définir la soif',addThirst:'Modifier la soif',setStamina:'Définir l’endurance',addStamina:'Modifier l’endurance',setFear:'Définir la peur',setThreat:'Définir le niveau de menace',setLight:'Allumer / éteindre la lumière',setAudio:'Activer / couper le son',setVehicleState:'Définir l’état du véhicule'
};
export const conditionLabels={fpsAmmoAtLeast:'FPS · Balles dans le chargeur au moins égales à',fpsHasWeapon:'FPS · Porte l’arme',rtsStockAtLeast:'RTS · Stock de l’équipe au moins égal à',rtsSupplyAvailable:'RTS · Place disponible dans la population',rtsHasTech:'RTS · Technologie acquise par l’équipe',hasComponent:'Possède un composant · Has Component',isVisible:'Est visible',isPlayer:'Est le joueur · Is Player',keyHeld:'Touche maintenue · Is Key Pressed',distanceToObjectLess:'Distance à un objet inférieure à',distanceToObjectGreater:'Distance à un objet supérieure à',directorPlaying:'Timeline en lecture',aboveElevation:'Hauteur supérieure à · 3D',combatReady:'Combat · Récupération terminée',combatAmmoAbove:'Combat · Munitions supérieures à',combatManaAbove:'Combat · Mana supérieur à',dataBoolean:'Résultat booléen du graphe',inventoryHasRoom:'Place disponible dans l’inventaire',questItemAtLeast:'Objet de quête possédé par l’équipe',survivalToolUsable:'Outil de survie utilisable',survivalToolDurabilityBelow:'Durabilité d’un outil inférieure à',survivalMilestone:'Étape de campement partagée',survivalPartyDefeated:'Tous les survivants à terre',survivalNeedBelow:'Besoin vital inférieur à',survivalBuilt:'Campement construit',survivalNightsAtLeast:'Nuits survécues au moins égales à',animatorStateIs:'État Animator actif',heroEnergyAbove:'Énergie du héros au moins égale à',heroPowerReady:'Pouvoir prêt',heroFlightActive:'Vol actif',rpgLevelAtLeast:'Niveau RPG au moins égal à',heroReputationAtLeast:'Réputation au moins égale à',simulationPowered:'Installation alimentée',simulationRescued:'Civil secouru',always:'Toujours vrai',variable:'Variable globale',localVariable:'Variable locale',distanceLess:'Joueur à proximité',distanceGreater:'Joueur éloigné',healthBelow:'Santé inférieure à',healthAbove:'Santé supérieure à',inventoryHas:'Possède un objet',inventoryMissing:'Objet manquant',hasTag:'Possède un tag',tagMissing:'Tag absent',tagCountAtLeast:'Groupe · au moins N objets portent le tag',tagNoneLeft:'Groupe · plus aucun objet ne porte le tag',objectEnabled:'Objet activé',playerInVehicle:'Joueur en véhicule',playerOnFoot:'Joueur à pied',randomChance:'Probabilité',aiStateIs:'État de l’IA',aiCanSeeTarget:'Cible visible',aiHasTarget:'Cible acquise',aiAwarenessAbove:'Niveau d’alerte supérieur à',sameFaction:'Même faction que le joueur',isHostile:'Hostile au joueur',entityExists:'Objet présent',objectiveActive:'Objectif en cours',objectiveComplete:'Objectif terminé',timerRunning:'Compte à rebours actif',timerExpired:'Temps écoulé',gamePhaseIs:'État de la partie',saveExists:'Sauvegarde disponible',speedAbove:'Vitesse supérieure à',speedBelow:'Vitesse inférieure à',distanceToPointLess:'Proche d’un point',distanceToPointGreater:'Éloigné d’un point',horrorThreatAbove:'Menace supérieure à',horrorFearAbove:'Peur supérieure à',gameTimeAbove:'Temps de jeu supérieur à',objectType:'Type d’objet',weaponAmmoAbove:'Munitions supérieures à',weaponReady:'Arme prête',vehicleDriveable:'Véhicule utilisable',vehicleFuelBelow:'Carburant inférieur à',vehicleHealthBelow:'Santé du véhicule inférieure à',vehicleHasDriver:'Véhicule conduit'};
export const eventLabels={update:'À chaque image · On Update',keyUp:'Au relâchement d’une touche',becameVisible:'Quand l’objet devient visible',becameInvisible:'Quand l’objet devient invisible',directorStopped:'À la fin de la Timeline',start:'Au démarrage',interact:'À l’interaction',enter:'À l’entrée dans la zone',exit:'À la sortie de la zone',keyDown:'À l’appui d’une touche',actionDown:'À l’appui d’une action',actionHeld:'Pendant une action maintenue',actionUp:'Au relâchement d’une action',interval:'À intervalle régulier',signal:'À la réception d’un signal',healthChanged:'Quand la santé change',death:'À la mort de l’objet',variableChanged:'Quand une variable change',objectiveCompleted:'Quand un objectif est terminé',timerExpired:'Quand le temps est écoulé',triggerEnter2d:'Trigger 2D · entrée',triggerStay2d:'Trigger 2D · maintien',triggerExit2d:'Trigger 2D · sortie',collisionEnter2d:'Collision 2D · contact',collisionStay2d:'Collision 2D · maintien',collisionExit2d:'Collision 2D · séparation'};
Object.assign(eventLabels,{"damageReceived":"Dégâts reçus","healthRestored":"Santé restaurée","revived":"Résurrection"});
const words=value=>String(value).replace(/([A-Z])/g,' $1').replace(/^./,c=>c.toUpperCase());
export const labelFor=(type,kind='action')=>(kind==='event'?eventLabels:kind==='condition'?conditionLabels:instructionLabels)[type]||words(type);
export const actionGroup=type=>Object.entries(groups).find(([,types])=>types.includes(type))?.[0]||(/Vehicle|Fuel|Gear/.test(type)?'Véhicules':/Weapon/.test(type)?'Armes':'Gameplay avancé');
const keyed=new Set(['setVariable','addVariable','setLocal','addLocal','giveItem','removeItem','equipItem','consumeHealingItem','transferItem','setObjective','completeObjective','addObjectiveProgress','startTimer','stopTimer','saveGame','loadGame']);
const keyConditions=new Set(['variable','localVariable','inventoryHas','inventoryMissing','objectiveActive','objectiveComplete','timerRunning','timerExpired','saveExists','tagCountAtLeast','tagNoneLeft']);
const bools=new Set(['enableObject','setVisibility','setCollision','setLight','setAudio','setVehicleEngine','setVehicleWeapon','setAiEnabled','setAiLineOfSight']);
const texts=new Set(['message','openLink','playSound','showDialogue','setVariable','setLocal','setAnimation','setBehavior','emitSignal','setTag','removeTag','setObjective','setAiState','setAiFaction','loadScene','winGame','loseGame','setVehicleState']);
const noValue=new Set(['branch','destroyObject','equipItem','completeObjective','setCheckpoint','restoreCheckpoint','stopTimer','saveGame','loadGame','pauseGame','resumeGame','closeDialogue','clearAiTarget','reloadWeapon','fireVehicleWeapon']);
export const targetable=type=>!['enterVehicle','exitVehicle','debugLog','waitRandom','restartSequence','stopSequence','callFunction','returnFunction','consumeQuestItem','branch','wait','message','openLink','playSound','emitSignal','setVariable','addVariable','setLocal','addLocal','setObjective','completeObjective','addObjectiveProgress','startTimer','stopTimer','saveGame','loadGame','restoreCheckpoint','loadScene','winGame','loseGame','pauseGame','resumeGame','showDialogue','closeDialogue','spawnObject'].includes(type);
export function actionFields(type){
 if(type==='lookAtObject')return [{key:'otherId',label:'ID de l’objet à regarder · 0 = joueur',type:'number',default:0},{key:'value',label:'Décalage · degrés',type:'number',default:0}];
 if(type==='rotateBy')return [{key:'value',label:'Angle · degrés (sens horaire)',type:'number',default:90}];
 if(type==='translateBy')return [{key:'x',label:'Vers la droite (local)',type:'number',default:0},{key:'y',label:'Vers l’avant (local)',type:'number',default:32}];
 if(['toggleVisibility','toggleActive','restartSequence','stopSequence','pauseDirector','stopDirector','playVideo','pauseVideo','stopVideo','playParticles','stopParticles'].includes(type))return [];
 if(type==='emitParticles')return [{key:'value',label:'Nombre de particules',type:'number',default:10}];
 if(type==='weatherSet')return [{key:'key',label:'Temps',type:'select',choices:['clear','cloudy','rain','storm','snow','fog'],default:'rain'},{key:'value',label:'Intensité (0–1)',type:'number',default:.6},{key:'duration',label:'Transition (s, −1 = celle du composant)',type:'number',default:-1}];
 if(type==='timeSet')return [{key:'value',label:'Heure (0–24)',type:'number',default:12}];
 if(type==='volumeWeight')return [{key:'value',label:'Weight visé (0–1)',type:'number',default:1},{key:'duration',label:'Durée du fondu (s, 0 = tout de suite)',type:'number',default:1}];
 if(type==='fpsGiveAmmo')return [{key:'value',label:'Balles ajoutées à la réserve · 0 = deux chargeurs',type:'number',default:0}];
 if(type==='fpsGiveWeapon')return [{key:'key',label:'Arme',type:'select',choices:fpsWeaponChoices,default:'shotgun'}];
 if(type==='fpsGiveGrenades')return [{key:'value',label:'Nombre de grenades',type:'number',default:1}];
 if(type==='fpsSwitchWeapon')return [{key:'value',label:'Numéro de l’arme (1 = la première)',type:'number',default:1}];
 if(type==='fpsReload'||type==='fpsStartWaves')return [];
 if(type==='rtsTrain')return [{key:'value',label:'Nombre d’unités',type:'number',default:1}];
 if(type==='rtsCancelTrain')return [];
 if(type==='rtsResearch')return [{key:'key',label:'Nom de la technologie',type:'text',default:'Armes I'}];
 if(type==='rtsBuild')return [{key:'value',label:'ID du modèle constructible',type:'number',default:0},{key:'x',label:'Position X (centre)',type:'number',default:0},{key:'y',label:'Position Y (sol, centre)',type:'number',default:0}];
 if(type==='rtsAddResource')return [{key:'key',label:'Ressource (gold, wood…)',type:'text',default:'gold'},{key:'value',label:'Quantité (négative pour retirer)',type:'number',default:50}];
 if(type==='addForce'||type==='setVelocity')return [{key:'x',label:type==='addForce'?'X · 2D px/s, 3D m/s':'Vélocité X',type:'number',default:0},{key:'y',label:'Y / Z au sol',type:'number',default:0},{key:'up',label:'Vers le haut · 3D, m/s',type:'number',default:type==='addForce'?5:0},...(type==='addForce'?[{key:'forceMode',label:'Mode',type:'select',choices:['impulse','velocityChange']}]:[])];
 if(type==='debugLog')return [{key:'value',label:'Message',type:'text',default:'Blueprint exécuté'}];
 if(type==='waitRandom')return [{key:'min',label:'Minimum · s',type:'number',default:.5},{key:'max',label:'Maximum · s',type:'number',default:2}];
 if(type==='playDirector')return [{key:'value',label:'Reprendre depuis le début',type:'boolean',default:false}];
 if(type==='enterVehicle')return [{key:'value',label:'Véhicule · ID objet',type:'number',default:0},{key:'speed',label:'Vitesse de départ · m/s',type:'number',default:0}];
 if(type==='exitVehicle'||type==='skipDirector')return [];
 if(type==='setAiBehavior')return [{key:'value',label:'Comportement',type:'select',choices:['idle','patrol','follow','guard','autonomous']}];
 if(type==='setAiRelation')return [{key:'value',label:'Relation',type:'select',choices:['neutral','friendly','hostile']}];
 if(type==='followAiTarget')return [{key:'value',label:'ID de l’objet à suivre',type:'number'},{key:'stoppingDistance',label:'Distance d’arrêt (unités)',type:'number',default:48}];
 if(type==='stopAi')return [];
 if(type==='setAiPatrolPoint')return [{key:'x',label:'Centre X',type:'number'},{key:'y',label:'Centre Y / Z au sol',type:'number'},{key:'radius',label:'Rayon de patrouille',type:'number',default:130}];
 if(['combatMelee','combatFire','combatCast','combatReload'].includes(type)){
  if(type==='combatReload')return [{key:'resultVariable',label:'Variable : action acceptée · facultatif',type:'text'}];
  const mode=type==='combatMelee'?'melee':type==='combatFire'?'firearm':'magic',p=defaultCombat(mode),keys=['damage','range','cooldown',...(mode==='firearm'?['magazineSize','initialAmmo','initialReserve','reloadDuration']:mode==='magic'?['windup','maxMana','initialMana','manaCost','manaRegen','projectileSpeed','blastRadius']:['windup','arc','staminaCost'])];
  return [...(mode==='magic'?[{key:'spell',label:'Sort',type:'select',choices:['bolt','nova']}]:[]),...keys.map(key=>({key,label:combatFieldLabels[key],type:'number',default:p[key]})),{key:'aimId',label:'ID à viser · 0 = orientation',type:'number',default:0},{key:'resultVariable',label:'Variable : attaque acceptée · facultatif',type:'text'}];
 }

 if(type==='loadScene')return [{key:'value',label:'Identifiant de la scène',type:'text'},{key:'preserveProgress',label:'Conserver le groupe et l’état des scènes visitées',type:'boolean'},{key:'spawnId',label:'ID point d’apparition · 0 = coordonnées',type:'number',default:0},{key:'entryElevation',label:'Hauteur d’entrée · m · optionnel',type:'number'},{key:'entryX',label:'Entrée X · optionnel',type:'number'},{key:'entryY',label:'Entrée Y · optionnel',type:'number'}];
 if(type==='consumeQuestItem')return [{key:'key',label:'Objet de quête',type:'text',default:'adventure-key'},{key:'value',label:'Quantité',type:'number',default:1}];
 if(type==='repairSurvivalTool')return [{key:'value',label:'Outil',type:'select',choices:['axe','pickaxe']}];
 if(type==='survivalInteract')return [];
 if(type==='craftSurvivalItem')return [{key:'value',label:'Recette',type:'select',choices:['campfire','shelter','bandage','meal','axe','pickaxe']}];
 if(type==='consumeSurvivalItem')return [{key:'value',label:'Action',type:'select',choices:['drink','eat','rest','refuel','revive']}];
 if(type==='playAnimatorState')return [{key:'value',label:'Identifiant de l’état',type:'text',default:'motion'},{key:'duration',label:'Durée · s',type:'number',default:1}];
 if(type==='setAnimatorParameter')return [{key:'key',label:'Nom du paramètre',type:'text'},{key:'value',label:'Valeur',type:'text'},{key:'valueType',label:'Type',type:'select',choices:['number','boolean','string']}];
 if(type==='emitOwnedFx')return [{key:'value',label:'Nombre de particules',type:'number',default:24}];
 if(type==='castHeroPower')return [{key:'value',label:'Pouvoir',type:'select',choices:['bolt','nova','dash','shield','flight','rally']}];
 if(type==='upgradeHeroSkill')return [{key:'value',label:'Branche',type:'select',choices:['power','guard','command']}];
 if(type==='emitFx')return [{key:'value',label:'Effet',type:'select',choices:['energy','fire','electric','smoke','heal','portal']},{key:'color',label:'Couleur #RRGGBB',type:'text',default:'#64e9ff'},{key:'scale',label:'Échelle',type:'number',default:1}];
 if(type==='repairSimulationNode')return [];
 if(type==='rtsOrder')return [{key:'value',label:'Ordre',type:'select',choices:['move','follow','hold','attack']},{key:'key',label:'ID cible · vide = joueur',type:'text'},{key:'x',label:'Destination X · déplacement',type:'number'},{key:'y',label:'Destination Y/Z · déplacement',type:'number'}];
 if(type==='transferItem')return [{key:'sourceId',label:'ID source · 0 = objet portant ce comportement',type:'number',default:0},{key:'key',label:'Identifiant objet',type:'text'},{key:'value',label:'Quantité',type:'number',default:1}];
 const fields=[];
 if(keyed.has(type))fields.push({key:'key',label:/Game$/.test(type)?'Emplacement de sauvegarde':/Objective/.test(type)?'Identifiant de l’objectif':/Timer/.test(type)?'Identifiant du compte à rebours':/Item/.test(type)?'Identifiant de l’objet':'Nom de variable',type:'text'});
 if(!noValue.has(type))fields.push({key:'value',label:type==='wait'?'Durée (secondes)':type==='showDialogue'?'Texte du dialogue':type==='loadScene'?'Identifiant de la scène':type==='spawnObject'?'ID de l’objet modèle':type==='setObjective'?'Texte de l’objectif':type==='startTimer'?'Durée (secondes)':type==='emitSignal'?'Nom du signal':'Valeur',type:bools.has(type)?'boolean':texts.has(type)?'text':'number'});
 if(['moveObject','teleportObject','setPosition','setAiPatrolPoint','spawnObject'].includes(type))fields.push({key:'x',label:'X',type:'number'},{key:'y',label:'Y / Z au sol',type:'number'});
 if(type==='setObjective')fields.push({key:'total',label:'Quantité à atteindre',type:'number',default:1});
 if(type==='showDialogue')fields.push({key:'speaker',label:'Nom du personnage',type:'text'},{key:'signal',label:'Signal à la fermeture',type:'text',default:'dialogue:closed'},{key:'choices',label:'Réponses du joueur · six maximum',type:'dialogueChoices'});
 if(type==='equipItem')fields.push({key:'slot',label:'Emplacement',type:'select',choices:['weapon','armor']});
 if(type==='spawnObject')fields.push({key:'name',label:'Nom de l’instance',type:'text'});
 return fields;
}
export function conditionFields(type){
 if(type==='fpsAmmoAtLeast')return [{key:'value',label:'Balles',type:'number',default:1}];
 if(type==='fpsHasWeapon')return [{key:'key',label:'Arme',type:'select',choices:fpsWeaponChoices,default:'shotgun'}];
 if(type==='rtsHasTech')return [{key:'key',label:'Nom de la technologie',type:'text',default:'Armes I'}];
 if(type==='rtsStockAtLeast')return [{key:'key',label:'Ressource (gold, wood…)',type:'text',default:'gold'},{key:'value',label:'Quantité',type:'number',default:50}];
 if(type==='rtsSupplyAvailable')return [{key:'value',label:'Places nécessaires',type:'number',default:1}];
 if(type==='hasComponent')return [{key:'value',label:'ID du composant (ex. rigidbody3d, lookAtConstraint)',type:'text',default:'rigidbody3d'}];
 if(['isVisible','isPlayer','directorPlaying'].includes(type))return [];
 if(type==='keyHeld')return [{key:'key',label:'Touche (space = espace)',type:'text',default:'space'}];
 if(type==='distanceToObjectLess'||type==='distanceToObjectGreater')return [{key:'otherId',label:'ID de l’autre objet · 0 = joueur',type:'number',default:0},{key:'value',label:'Distance',type:'number',default:96}];
 if(type==='aboveElevation')return [{key:'value',label:'Hauteur · m',type:'number',default:1}];
 if(type==='combatReady')return [];
 if(['combatAmmoAbove','combatManaAbove'].includes(type))return [{key:'value',label:'Quantité',type:'number',default:0}];
 if(type==='dataBoolean')return [{key:'value',label:'Résultat',type:'boolean',default:false}];
 if(type==='inventoryHasRoom')return [{key:'key',label:'Objet à ajouter',type:'text',default:'adventure-key'}];
 if(type==='questItemAtLeast')return [{key:'key',label:'Objet de quête',type:'text',default:'adventure-key'},{key:'value',label:'Quantité',type:'number',default:1}];
 if(type==='survivalToolUsable'||type==='survivalToolDurabilityBelow')return [{key:'key',label:'Outil',type:'select',choices:['axe','pickaxe']},...(type==='survivalToolDurabilityBelow'?[{key:'value',label:'Durabilité restante · %',type:'number',default:25}]:[])];
 if(type==='survivalMilestone')return [{key:'key',label:'Étape',type:'select',choices:['campfire','shelter','meal','dawn','expedition']}];
 if(type==='survivalPartyDefeated')return [];
 if(type==='survivalNeedBelow')return [{key:'key',label:'Besoin',type:'select',choices:['food','water','rest','warmth']},{key:'value',label:'Seuil · %',type:'number',default:20}];
 if(type==='survivalBuilt')return [{key:'key',label:'Construction',type:'select',choices:['campfire','shelter']}];
 if(type==='survivalNightsAtLeast')return [{key:'value',label:'Nuits',type:'number',default:1}];
 if(type==='animatorStateIs')return [{key:'value',label:'Identifiant de l’état',type:'text',default:'motion'}];
 if(type==='heroPowerReady')return [{key:'value',label:'Pouvoir',type:'select',choices:['bolt','nova','dash','shield','flight','rally']}];
 if(['heroFlightActive','simulationPowered','simulationRescued'].includes(type))return [];
 const fields=[];
 if(keyConditions.has(type))fields.push({key:'key',label:'Identifiant',type:'text'});
 if(['distanceToPointLess','distanceToPointGreater'].includes(type))fields.push({key:'x',label:'Point X',type:'number'},{key:'y',label:'Point Y / Z au sol',type:'number'});
 if(['variable','localVariable'].includes(type))fields.push({key:'operator',label:'Comparaison',type:'select',choices:['==','!=','>','<','>=','<=']});
 if(!['always','objectEnabled','playerInVehicle','playerOnFoot','aiCanSeeTarget','aiHasTarget','sameFaction','isHostile','objectiveActive','objectiveComplete','timerRunning','timerExpired','saveExists','vehicleDriveable','vehicleHasDriver','weaponReady','tagNoneLeft'].includes(type))fields.push({key:'value',label:['distanceToPointLess','distanceToPointGreater'].includes(type)?'Distance':'Valeur',type:['variable','localVariable','hasTag','tagMissing','aiStateIs','objectType','gamePhaseIs'].includes(type)?'text':'number'});
 return fields;
}
export function eventFields(type){
 const fields=[];
 if(['interact','enter','exit'].includes(type))fields.push({key:'radius',label:'Rayon de la zone',type:'number',default:96});
 if(['interact','keyDown','keyUp'].includes(type))fields.push({key:'key',label:'Touche',type:'text',default:'e'});
 if(['signal','objectiveCompleted','timerExpired'].includes(type))fields.push({key:'signal',label:type==='signal'?'Nom du signal':'Identifiant',type:'text'});
 if(['actionDown','actionHeld','actionUp'].includes(type))fields.push({key:'key',label:'Nom de l’action · Input Actions de cet objet',type:'text',default:'interact'});
 if(type==='directorStopped')fields.push({key:'signal',label:'ID de l’objet Playable Director · vide = cet objet',type:'text',default:''});
 if(type==='interval')fields.push({key:'interval',label:'Intervalle (secondes)',type:'number',default:2});
 if(type==='variableChanged')fields.push({key:'variable',label:'Nom de la variable',type:'text'});
 return fields;
}
