import {defaultCharacterSelect,characterSelectLabels} from './character-select.js';
import {authoredAiDefaults} from './ai-authoring.js';
import {defaultCombat,combatFieldLabels,combatModes,defaultCombatDefense} from './combat-runtime.js';
import {newId,templates} from '../../script-editor/core.js';
import {defaultCollider3d,defaultJoint3d} from './collider-3d.js';
import {defaultSurvival,defaultSurvivalNode,defaultSurvivalWorld} from './survival-runtime.js';
import {survivalBuildTemplates} from './survival-scene.js';
import {defaultAnimatorGraph} from './animator-graph.js';
import {defaultSuperhero} from './superhero-runtime.js';
import {defaultRpgProgression} from './rpg-progression.js';
import {defaultFxEmitter} from './fx-runtime.js';
import {defaultSimulationNode} from './simulation-nodes.js';
import {defaultTacticalUnit} from './rts-orders.js';
import {defaultPlatformMotion,defaultCollider2d,defaultRigidbody2d,defaultController2d} from './physics-2d.js';
import {defaultJoint2d,defaultEffector2d} from './physics-tools-2d.js';
import {defaultCameraRig} from './play-camera.js';
import {defaultSpriteAnimation2d} from './sprite-animation-2d.js';
import {defaultTilemap2d} from './tilemap-2d.js';
import {defaultSceneCamera2d,defaultPixelPerfectCamera2d} from './scene-camera-2d.js';
import {defaultSceneCamera} from './scene-camera-3d.js';
import {defaultUiCanvas,defaultUiRect,defaultUiElement} from './ui-canvas-layout.js';
import {defaultStats,defaultInventory,defaultAi,defaultController} from './gameplay-components.js';
import {defaultRigidbody3d} from './physics-3d.js';
import {defaultGrab3d} from './grab-physics-3d.js';
import {defaultEnvironmentProbe3d} from './environment-probes-3d.js';
import {newSequence} from './logic-sequences.js';
import {defaultSanity} from './paranormal-sanity.js';
import {defaultHorrorSettings} from './horror-survival.js';
import {defaultInputActions} from './input-actions.js';
import {defaultAnimalController} from './animal-controller.js';
import {defaultNavigationAgent} from './navigation-agent.js';
import {defaultVehicleController} from './vehicle-controller.js';
import {defaultGroundVehiclePhysics} from './ground-vehicle-rapier.js';
import {defaultAirplanePhysics,defaultHelicopterPhysics} from './aircraft-flight-physics.js';
import {defaultAircraftSystems} from './aircraft-systems.js';
import {defaultAircraftLandingGear} from './aircraft-landing-gear.js';
import {registeredComponentChoices,registerComponentManifest} from './component-registry.js';
import * as uiKit from './ui-layout-components.js';
import * as spriteKit from './sprite-2d-unity.js';
import * as phys2d from './physics-2d-unity.js';
import * as misc from './unity-misc-components.js';
import * as media from './unity-media-defs.js';
import {effectComponentLabels as effectLabels,defaultLineRenderer,defaultTrailRenderer,defaultParticleSystemForceField,defaultLensFlare,defaultHalo} from './effect-renderers.js';
import {defaultTextMesh,textMeshLabels,textMeshOptions} from './text-mesh.js';
import {defaultParticleSystem,particleSystemLabels,particleSystemOptions} from './particle-system.js';
import * as rts from './rts-economy.js';
import * as rtsBuild from './rts-build.js';
import * as rtsTech from './rts-tech.js';
import {defaultRtsCamera,rtsCameraLabels} from './rts-camera.js';
import {defaultVolume,volumeLabels,volumeOptions} from './volume.js';
import {defaultSky,defaultWeather,atmosphereLabels,atmosphereOptions} from './atmosphere.js';
import * as fps from './fps-extension.js';
import * as platformer from './platformer-action.js';
import * as royale from './battle-royale.js';
import * as factory from './simulation-factory.js';
import {audioComponentLabels as audioLabels,defaultAudioListener,defaultAudioLowPassFilter,defaultAudioHighPassFilter,defaultAudioEchoFilter,defaultAudioDistortionFilter,defaultAudioReverbFilter,defaultAudioChorusFilter,defaultAudioReverbZone} from './audio-filters.js';
import {cinematicComponentLabels as cineLabels,cinematicComponentOptions as cineOptions,defaultSplineAnimate,defaultTimelineTrigger,defaultVehiclePursuit} from './cinematics.js';
import {standardComponentLabels as unityLabels,defaultPositionConstraint,defaultRotationConstraint,defaultScaleConstraint,defaultLookAtConstraint,defaultAimConstraint,aimAxisOptions,defaultParentConstraint,defaultConstantForce,defaultConstantForce2d,defaultPlayableDirector} from './unity-standard-components.js';
// The component browser adds the same data that the existing Web runtime reads.
export const webComponentDefinitions=[
 {id:'spawnPoint',name:'Point d’apparition',category:'Scènes',description:'Point d’entrée natif 2D/3D : utiliser cet ID dans Changer de scène. Position, hauteur et orientation viennent du Transform.',create:()=>({enabled:true})},
 {id:'webScripts',name:'JavaScript / TypeScript',category:'Scripts',description:'Modules JS natifs ou TS compilés, exécutés dans Play et l’export Web.',create:()=>[{scriptId:newId(),name:'script.js',source:templates.javascript,language:'javascript',enabled:true,values:{}}]},
 {id:'warScripts',name:'WarScript · C# simplifié',category:'Scripts',description:'Comportement .wls exécuté dans Play Web et le jeu exporté.',create:()=>[{scriptId:newId(),name:'Rotation.wls',source:templates.warscript,enabled:true,values:{}}]},
 {id:'adventure',name:'Aventure · Journal et quête',category:'Aventure',description:'Journal, indices révélés et objets de quête communs à l’équipe.',create:()=>({combatEnabled:false,title:'Mon aventure',items:[],notes:[]})},
 {id:'adventureInteractable',name:'Aventure · Interaction ciblée',category:'Aventure',description:'Interaction E ciblée avec portée et contrôle des obstacles.',create:()=>({enabled:true,label:'Interagir',radius:150})},
 {id:'animatorGraph',name:'Animator · Graphe d’états',category:'Animation',description:'États, transitions, mélange 1D, couches et événements.',create:defaultAnimatorGraph},
 {id:'survival',name:'Survie · Besoins et fabrication',category:'Survie',description:'Satiété, hydratation, fatigue, froid et recettes sur inventaire.',create:()=>({...defaultSurvival(),buildTemplates:survivalBuildTemplates()})},
 {id:'survivalNode',name:'Survie · Ressource ou campement',category:'Survie',description:'Récolte limitée, régénération, feu ou abri partagé.',create:defaultSurvivalNode},
 {id:'survivalWorld',name:'Survie · Cycle jour / nuit',category:'Survie',description:'Heure, vitesse du temps et jours persistants.',create:defaultSurvivalWorld},
 {id:'superhero',name:'Super-héros · Pouvoirs',category:'Hero Forge',description:'Énergie, trait, onde de choc, ruée, bouclier, vol et ralliement.',create:defaultSuperhero},
 {id:'rpgProgression',name:'Progression RPG',category:'RPG',description:'Expérience, niveaux et compétences combat, défense et commandement.',create:defaultRpgProgression},
 {id:'fxEmitter',name:'Émetteur FX',category:'Effets visuels',description:'Énergie, feu, électricité, fumée, soin et portail en 2D/3D.',create:defaultFxEmitter},
 {id:'simulationNode',name:'Simulation · Réseau et monde',category:'Simulation',description:'Destruction, matériaux, réparation, réseau énergétique et civils.',create:defaultSimulationNode},
 {id:'tacticalUnit',name:'Unité tactique RTS',category:'RTS',description:'Déplacement A*, suivi, défense et attaque d’escouade.',create:defaultTacticalUnit},
 {id:'rtsResource',name:'RTS · Gisement de ressource',category:'RTS',description:'Extension RTS : réserve (or, bois, minerai…) que les récolteurs vident trajet après trajet.',fieldLabels:rts.rtsComponentLabels.rtsResource,fieldOptions:rts.rtsComponentOptions.rtsResource,create:rts.defaultRtsResource},
 {id:'rtsHarvester',name:'RTS · Récolteur',category:'RTS',description:'Extension RTS : unité qui va seule au gisement le plus proche, récolte, rapporte au dépôt de son équipe et recommence.',fieldLabels:rts.rtsComponentLabels.rtsHarvester,create:rts.defaultRtsHarvester},
 {id:'rtsDepot',name:'RTS · Dépôt',category:'RTS',description:'Extension RTS : bâtiment où les récolteurs de la même équipe déposent leurs ressources.',fieldLabels:rts.rtsComponentLabels.rtsDepot,create:rts.defaultRtsDepot},
 {id:'rtsProduction',name:'RTS · Production d’unités',category:'RTS',description:'Extension RTS : caserne ou usine. Paie un coût, attend la durée de production, fait apparaître une copie de l’unité modèle et l’envoie au point de ralliement.',fieldLabels:rts.rtsComponentLabels.rtsProduction,create:rts.defaultRtsProduction},
 {id:'rtsHeadquarters',name:'RTS · Quartier général',category:'RTS',description:'Extension RTS : ressources de départ et population maximale de l’équipe ; sert de dépôt ; sa destruction décide de la victoire ou de la défaite.',fieldLabels:rts.rtsComponentLabels.rtsHeadquarters,fieldOptions:rts.rtsComponentOptions.rtsHeadquarters,create:rts.defaultRtsHeadquarters},
 {id:'rtsCommander',name:'RTS · Commandant adverse',category:'RTS',description:'Extension RTS : adversaire automatique de son équipe. Lance la production et envoie des vagues d’attaque sur les bâtiments et unités des autres équipes.',fieldLabels:rts.rtsComponentLabels.rtsCommander,fieldOptions:rts.rtsComponentOptions.rtsCommander,create:rts.defaultRtsCommander},
 {id:'rtsMinimap',name:'RTS · Minicarte',category:'RTS',description:'Extension RTS : minicarte en jeu (unités et bâtiments par équipe, gisements). Un clic y déplace la caméra, un clic droit y envoie les unités sélectionnées.',fieldLabels:rts.rtsComponentLabels.rtsMinimap,fieldOptions:rts.rtsComponentOptions.rtsMinimap,create:rts.defaultRtsMinimap},
 {id:'volume',name:'Volume',category:'Rendu',description:'Unity · Rendering (URP) : le rendu de la scène est une donnée de la scène. Global : partout. Local : quand la caméra est dans la boîte de l’objet, avec un fondu sur Blend Distance. Effets à cocher : Bloom, Color Adjustments, White Balance, Vignette, Chromatic Aberration, Film Grain, Fog. Visible aussi dans la vue Scène. En 2D : mêmes effets sur l’image ; le Fog voile la scène comme un objet à 15 m, sa hauteur l’éclaircit vers le haut (vue de côté), « Part du ciel » et « Halo du soleil » ne servent qu’en 3D ; un volume Local compte quand le centre de la vue est dans son rectangle.',fieldLabels:volumeLabels.volume,fieldOptions:volumeOptions.volume,create:defaultVolume},
 {id:'sky',name:'Sky · Soleil, lune et ciel',category:'Rendu',description:'Un vrai ciel à la place de la couleur unie : dégradé de l’horizon au zénith, disque du soleil là d’où vient la lumière, lune et étoiles la nuit, horizon chaud à l’aube et au crépuscule. Porte l’heure de la scène et son cycle jour / nuit : enregistrés avec le projet et le jeu exporté (le curseur ☀ de la vue règle la même heure). En 2D : dégradé derrière la scène, soleil qui traverse l’écran de gauche (6 h) à droite (18 h), lune et étoiles, scène assombrie et bleutée la nuit. Un seul par scène.',fieldLabels:atmosphereLabels.sky,create:defaultSky},
 {id:'weather',name:'Weather · Météo',category:'Rendu',description:'Le temps qu’il fait : dégagé, nuageux, pluie, orage, neige ou brouillard, avec intensité, vent et transition douce. Assombrit le soleil et le ciel, épaissit le brouillard, affiche la pluie ou la neige, déclenche les éclairs. Pilotable par Blueprint. En 2D : pluie, neige, nuages qui assombrissent la scène, brouillard en voile et éclairs. Un seul par scène.',fieldLabels:atmosphereLabels.weather,fieldOptions:atmosphereOptions.weather,create:defaultWeather},
 {id:'rtsCamera',name:'RTS · Caméra de commandement',category:'RTS',description:'Extension RTS : la vue défile au clavier (flèches, WASD, ZQSD), aux bords de l’écran et au bouton du milieu ; la molette zoome. Sert quand la scène n’a ni personnage à suivre ni objet Caméra.',fieldLabels:rtsCameraLabels.rtsCamera,create:defaultRtsCamera},
 {id:'rtsBuildable',name:'RTS · Constructible',category:'RTS',description:'Extension RTS : fait de cet objet (souvent inactif) un modèle de bâtiment que les bâtisseurs de son équipe peuvent poser en jeu : prix, durée, technologie requise.',fieldLabels:rtsBuild.rtsBuildLabels.rtsBuildable,create:rtsBuild.defaultRtsBuildable},
 {id:'rtsBuilder',name:'RTS · Bâtisseur',category:'RTS',description:'Extension RTS : unité qui pose les bâtiments constructibles de son équipe, s’y rend et les construit. Compatible avec le Récolteur : elle reprend la récolte ensuite.',fieldLabels:rtsBuild.rtsBuildLabels.rtsBuilder,create:rtsBuild.defaultRtsBuilder},
 {id:'rtsConstruction',name:'RTS · Chantier',category:'RTS',description:'Extension RTS : bâtiment en construction. Tant que l’avancement est sous 1, il ne produit rien et ne sert pas de dépôt. Ajouté seul aux bâtiments posés en jeu ; peut aussi être placé à la main pour commencer la partie avec un chantier.',fieldLabels:rtsBuild.rtsBuildLabels.rtsConstruction,create:rtsBuild.defaultRtsConstruction},
 {id:'rtsTech',name:'RTS · Technologie',category:'RTS',description:'Extension RTS : une technologie de l’arbre. Prix, durée, technologie requise avant, effet sur toute l’équipe (dégâts, portée, vitesse, points de vie, récolte, production, population) ; peut aussi seulement débloquer une production ou une construction.',fieldLabels:rtsTech.rtsTechLabels.rtsTech,fieldOptions:rtsTech.rtsTechOptions.rtsTech,create:rtsTech.defaultRtsTech},
 {id:'fpsWeapon',name:'FPS · Arme',category:'FPS',modes:['3d'],description:'Extension FPS : arme du joueur en vue à la première personne (fusil d’assaut, pistolet-mitrailleur, pistolet, fusil à pompe, fusil de précision). Dispersion, recul, visée, rechargement, zones de dégâts. Clic gauche ou F pour tirer, clic droit pour viser, R pour recharger.',fieldLabels:fps.fpsComponentLabels.fpsWeapon,fieldOptions:fps.fpsComponentOptions.fpsWeapon,create:fps.defaultFpsWeapon},
 {id:'fpsLoadout',name:'FPS · Arsenal',category:'FPS',modes:['3d'],description:'Extension FPS : plusieurs armes portées par le joueur. Touches 1 à 9 ou molette pour changer ; chaque arme garde son chargeur et sa réserve.',fieldLabels:fps.fpsComponentLabels.fpsLoadout,create:fps.defaultFpsLoadout},
 {id:'fpsGrenades',name:'FPS · Grenades',category:'FPS',modes:['3d'],description:'Extension FPS : grenades du joueur armé. Une touche pour lancer ; la grenade rebondit puis explose après son délai et blesse les ennemis proches (et le lanceur). Un mur protège de l’explosion.',fieldLabels:fps.fpsComponentLabels.fpsGrenades,create:fps.defaultFpsGrenades},
 {id:'fpsPickup',name:'FPS · Ramassage',category:'FPS',modes:['3d'],description:'Extension FPS : munitions, soin, arme ou grenades que le joueur prend en marchant dessus. Peut réapparaître après un délai.',fieldLabels:fps.fpsComponentLabels.fpsPickup,fieldOptions:fps.fpsComponentOptions.fpsPickup,create:fps.defaultFpsPickup},
 {id:'simStock',name:'Simulation · Entrepôt',category:'Simulation',description:'Simulation de production : le stock de la scène (marchandises et argent), la place par marchandise et l’objectif à atteindre. Un seul par scène.',fieldLabels:factory.simulationLabels.simStock,create:factory.defaultSimStock},
 {id:'simMachine',name:'Simulation · Machine',category:'Simulation',description:'Simulation de production : transforme une entrée en sortie à chaque cycle (sans entrée : une source, comme une mine). S’use, tombe en panne, se répare, s’améliore et s’arrête depuis le panneau du jeu.',fieldLabels:factory.simulationLabels.simMachine,create:factory.defaultSimMachine},
 {id:'simMarket',name:'Simulation · Vente',category:'Simulation',description:'Simulation de production : vend une marchandise du stock à intervalles réguliers ; l’argent rejoint le stock.',fieldLabels:factory.simulationLabels.simMarket,create:factory.defaultSimMarket},
 {id:'battleRoyaleZone',name:'Battle Royale · Zone',category:'Battle Royale',modes:['3d'],description:'Battle royale : la zone part de cet objet, attend, rétrécit, recommence. Hors zone, on perd de la santé ; les combattants de l’ordinateur y reviennent. Le dernier debout gagne. Les objets marqués « royale-post » dessinent son bord.',fieldLabels:royale.battleRoyaleLabels.battleRoyaleZone,create:royale.defaultBattleRoyaleZone},
 {id:'battleRoyaleCombatant',name:'Battle Royale · Combattant',category:'Battle Royale',modes:['3d'],description:'Battle royale : ce personnage participe au match (le joueur participe d’office). Donne-lui une équipe à lui pour qu’il se batte contre tous.',fieldLabels:royale.battleRoyaleLabels.battleRoyaleCombatant,create:royale.defaultBattleRoyaleCombatant},
 {id:'platformerEnemy',name:'Plateforme · Ennemi',category:'Plateforme',modes:['2d'],description:'Action-plateforme : va et vient à pied ou en vol, fait demi-tour aux murs et au bord de sa plateforme, blesse au contact, meurt quand le héros lui saute sur la tête ou le frappe.',fieldLabels:platformer.platformerLabels.platformerEnemy,create:platformer.defaultPlatformerEnemy},
 {id:'platformerHazard',name:'Plateforme · Piège',category:'Plateforme',modes:['2d'],description:'Action-plateforme : pics, lave ou vide. Blesse le héros au contact, ou lui fait perdre une vie d’un coup.',fieldLabels:platformer.platformerLabels.platformerHazard,create:platformer.defaultPlatformerHazard},
 {id:'platformerAttack',name:'Plateforme · Attaque du héros',category:'Plateforme',modes:['2d'],description:'Action-plateforme : un coup devant le héros (touche F par défaut) qui frappe les ennemis à portée.',fieldLabels:platformer.platformerLabels.platformerAttack,create:platformer.defaultPlatformerAttack},
 {id:'platformerLives',name:'Plateforme · Vies du héros',category:'Plateforme',modes:['2d'],description:'Action-plateforme : sans santé, le héros perd une vie et repart du dernier point de reprise ; sans vie, la partie est perdue.',fieldLabels:platformer.platformerLabels.platformerLives,create:platformer.defaultPlatformerLives},
 {id:'fpsWaveSpawner',name:'FPS · Vagues d’ennemis',category:'FPS',modes:['3d'],description:'Extension FPS : fait apparaître des copies d’un ou plusieurs ennemis modèles, vague après vague, autour de cet objet. La vague suivante part quand la précédente est éliminée.',fieldLabels:fps.fpsComponentLabels.fpsWaveSpawner,create:fps.defaultFpsWaveSpawner},
 {id:'tilemap2d',name:'Tilemap 2D',category:'Rendering',description:'Grille de tuiles native avec pinceau, dimensions et collisions par cellule.',modes:['2d'],create:defaultTilemap2d},
 {id:'spriteAnimation2d',name:'Sprite Animation 2D',category:'Animation',description:'Animation d’une Sprite Sheet horizontale PNG, configurable dans Inspector.',modes:['2d'],create:defaultSpriteAnimation2d},
 {id:'spriteRenderer2d',name:'Sprite Renderer 2D',category:'Rendering',description:'Ordre de dessin, opacité et Mask Interaction (Sprite Mask) du sprite/rectangle de l’objet 2D.',modes:['2d'],fieldLabels:{enabled:'Actif',sortingOrder:'Order in Layer',opacity:'Opacité',maskInteraction:'Mask Interaction'},fieldOptions:{maskInteraction:spriteKit.maskInteractionOptions},create:()=>({enabled:true,sortingOrder:0,opacity:1,maskInteraction:'none'})},
 {id:'collider2d',name:'Collider 2D',category:'Physique',description:'Rectangle, cercle ou capsule ; collision solide ou trigger, dimensions et décalage.',modes:['2d'],create:defaultCollider2d},
 {id:'platformMotion',name:'Plateforme mobile · Aller-retour',category:'Mouvement',description:'Support rectangulaire en translation, collisions et transport du personnage. Courses au sol en unités scène ; hauteur en mètres en 3D.',fieldLabels:{enabled:'Actif',offsetX:'Course X · unités scène',offsetY:'Course Y / Z au sol · unités scène',offsetElevation:'Course verticale · mètres (3D)',duration:'Durée aller · secondes'},create:defaultPlatformMotion},
 {id:'rigidbody2d',name:'Rigidbody 2D',category:'Physique',description:'Gravité, vitesse, rebond et friction.',modes:['2d'],create:defaultRigidbody2d},
 {id:'joint2d',name:'Articulation 2D',category:'Physique',description:'Distance fixe ou ressort vers une ancre ou un objet cible.',modes:['2d'],create:defaultJoint2d},
 {id:'effector2d',name:'Zone de forces 2D',category:'Physique',description:'Force directionnelle et amortissement dans un volume Trigger.',modes:['2d'],create:defaultEffector2d},
 {id:'controller2d',name:'Contrôleur de personnage 2D',category:'Personnage',description:'Vue du dessus ou plateforme avec gravité et saut.',modes:['2d'],create:defaultController2d},
 {id:'uiCanvas',name:'UI Canvas · Overlay',category:'Interface du jeu',description:'Racine de l’interface de jeu, échelle responsive. Panels, textes, boutons et barres de progression sont rendus en Play et dans l’export Web.',create:defaultUiCanvas},
 {id:'uiRect',name:'UI RectTransform',category:'Interface du jeu',description:'Ancres, pivot, taille et position d’un objet UI rattaché au Canvas.',create:defaultUiRect},
 {id:'uiElement',name:'UI Element · Panel / Text / Button',category:'Interface du jeu',description:'Contrôle UI natif : texte, progression et signaux de bouton en Play et à l’export Web.',create:defaultUiElement},
 {id:'sceneCamera3d',name:'Camera · Scene (Main Camera)',category:'Caméra',description:'Caméra native de scène, priorités, projection perspective et modes fixe/suivi. Active en Game/Play et export.',modes:['3d'],create:defaultSceneCamera},
 {id:'camera2d',name:'Camera 2D · Scène',category:'Caméra',description:'Caméra orthographique 2D (comme Unity) : Size = demi-hauteur visible en unités du monde, identique quelle que soit la fenêtre ; suivi, décalage.',modes:['2d'],
  fieldLabels:{enabled:'Camera active',priority:'Priorité',mode:'Mode',targetId:'Cible · ID (0 = joueur)',sizeMode:'Taille',orthographicSize:'Size · demi-hauteur visible (unités)',zoom:'Zoom (mode ancien)',followSharpness:'Réactivité du suivi',offsetX:'Décalage X',offsetY:'Décalage Y',pixelPerfect:'Arrondir la position (ancien Pixel Perfect)',sortMode:'Tri des sprites'},
  fieldOptions:{sizeMode:[['orthographic','Orthographic Size · comme Unity'],['legacyZoom','Zoom ancien · dépend de la fenêtre']],sortMode:[['default','Ordre de la scène'],['yAxis','Axe Y · vue du dessus (Y-sort)']]},
  create:defaultSceneCamera2d},
 {id:'pixelPerfectCamera2d',name:'Pixel Perfect Camera',category:'Caméra',description:'Unity · Pixel Perfect Camera : agrandissement entier depuis une Reference Resolution, Crop Frame, Grid Snapping et Upscale Render Texture. À placer sur la Camera 2D.',modes:['2d'],
  fieldLabels:{enabled:'Actif',assetsPPU:'Assets Pixels Per Unit',refResolutionX:'Reference Resolution X',refResolutionY:'Reference Resolution Y',cropFrame:'Crop Frame',gridSnapping:'Grid Snapping'},
  fieldOptions:{cropFrame:[['none','None'],['pillarbox','Pillarbox · bandes gauche/droite'],['letterbox','Letterbox · bandes haut/bas'],['windowbox','Windowbox · bandes partout'],['stretchFill','Stretch Fill · étirer']],gridSnapping:[['none','None'],['pixelSnapping','Pixel Snapping'],['upscaleRenderTexture','Upscale Render Texture']]},
  create:defaultPixelPerfectCamera2d},
 {id:'cameraRig',name:'Caméra de jeu',category:'Caméra',description:'Suivi fluide, distance, sensibilité et évitement des obstacles.',create:defaultCameraRig},
 {id:'inputActions',name:'Input Actions · Commandes',category:'Input',description:'Touches modulaires par joueur ou véhicule, profils enregistrés et exportables.',create:defaultInputActions},
 {id:'vehicleController',name:'Vehicle Controller · Arcade 2D/3D',category:'Véhicule',description:'Pilotage modulaire indépendant du Prefab : accélération, freinage, direction, vitesse et collisions.',create:defaultVehicleController},
 {id:'groundVehiclePhysics',name:'Ground Vehicle Physics · Rapier 3D',category:'Véhicule',modes:['3d'],description:'Voiture, camion ou blindé : suspensions et traction Rapier. Ajoute Rigidbody3D dynamique et Collider3D, active le backend Rapier.',create:()=>defaultGroundVehiclePhysics('car')},

 {id:'aircraftPhysics',name:'Aircraft Physics · Avion / Hélicoptère',category:'Véhicule',modes:['3d'],description:'Avion ou hélicoptère : poussée, portance, rotor et rotation via Rapier. Contrôles transmis par aircraftInput.',create:()=>({...defaultAirplanePhysics(),enabled:true})},
 {id:'aircraftLandingGear',name:'Aircraft Landing Gear · Suspension Rapier',category:'Véhicule',modes:['3d'],description:'Roues, contacts au sol, amortisseurs et freinage sur piste avec Rapier. Repli contrôlé par Aircraft Systems.',create:()=>defaultAircraftLandingGear('airplane')},
 {id:'aircraftSystems',name:'Aircraft Systems · Train, volets, aérofreins et rotors',category:'Véhicule',modes:['3d'],description:'États aérodynamiques du train, des volets et aérofreins, angles de rotation des hélices/rotors; requiert Aircraft Physics.',create:defaultAircraftSystems}, {id:'navigationAgent',name:'Navigation Agent · Points de passage',category:'Navigation',description:'Déplacement 2D/3D sur points/cible via collisions. Navigation locale sans NavMesh.',create:defaultNavigationAgent},
 {id:'animalController',name:'Animal Controller · Comportement',category:'Personnage',description:'Locomotion de faune 2D/3D : errance et fuite, avec collisions et paramètres Animator. À utiliser sans IA combat active.',create:defaultAnimalController},
 {id:'combat',name:'Combat · Mêlée / Tir / Magie',category:'Gameplay',description:'Attaque directionnelle, préparation, récupération, endurance et obstacles. F ou action personnalisée ; méthodes Blueprint et scripts indépendantes.',create:defaultCombat,fieldLabels:combatFieldLabels,fieldChoices:{mode:combatModes,spell:['bolt','nova']}},
 {id:'combatDefense',name:'Combat · Résistances',category:'Gameplay',description:'Réduction des dégâts physiques et magiques (0–100 %).',create:defaultCombatDefense,fieldLabels:{enabled:'Résistances activées',physicalResistance:'Résistance physique · %',magicResistance:'Résistance magique · %'}},
 {id:'characterSelect',name:'Character Select · Choix du personnage',category:'Personnage',description:'Au lancement de Play, le joueur choisit parmi les personnages de la scène portant un tag ; il joue avec ce modèle et le personnage choisi quitte la scène. À poser sur le joueur.',fieldLabels:characterSelectLabels,create:defaultCharacterSelect},
 {id:'stats',name:'Stats · Santé et endurance',category:'Personnage',description:'Santé, endurance et régénération.',create:defaultStats},
 {id:'inventory',name:'Inventaire',category:'Personnage',description:'Objets, capacité et équipement.',create:defaultInventory},
 {id:'ai',name:'IA · Perception et navigation',category:'Intelligence artificielle',description:'NPC neutre au repos. Choisir explicitement comportement, relation, perception et combat.',create:authoredAiDefaults},
 {id:'controller3d',name:'Contrôleur de personnage 3D',category:'Personnage',description:'Marche, sprint, saut et gravité.',modes:['3d'],create:defaultController},
 {id:'collider3d',name:'Collider 3D',category:'Physique',description:'Boîte orientée, capsule ou sphère, dimensions et décalage en mètres.',modes:['3d'],create:defaultCollider3d},
 {id:'joint3d',name:'Articulation 3D',category:'Physique',description:'Charnière, rotule ou liaison fixe entre deux corps Rapier.',modes:['3d'],create:defaultJoint3d},
 {id:'rigidbody3d',name:'Rigidbody 3D',category:'Physique',description:'Masse, gravité, friction et rebond.',modes:['3d'],create:defaultRigidbody3d},
 {id:'environmentProbe3d',name:'Zone de réflexion HDR 3D',category:'Rendu',description:'Zone locale de teinte et intensité du HDRI global (pas encore une capture de cubemap locale).',modes:['3d'],create:defaultEnvironmentProbe3d},
 {id:'grab3d',name:'Objet saisissable 3D',category:'Interactions',description:'G saisir/déposer, T lancer. Nécessite Rigidbody3D et Collider3D ; portée, distance tenue et vitesse du lancer.',modes:['3d'],create:defaultGrab3d},
 {id:'sequence',name:'Déclencheur · Blueprint',category:'Comportements',description:'Événement → conditions → instructions. Ouvrir le graphe dans Blueprint.',multiple:true,create:()=>({...newSequence(),instructions:[]})},
 {id:'positionConstraint',name:'Position Constraint',category:'Constraints',description:'Unity · Constraints : suit la position d’une source (objet ou joueur) avec poids, décalage et axes contraints.',fieldLabels:unityLabels.positionConstraint,create:defaultPositionConstraint},
 {id:'rotationConstraint',name:'Rotation Constraint',category:'Constraints',description:'Unity · Constraints : copie la rotation d’une source avec poids et décalage.',fieldLabels:unityLabels.rotationConstraint,create:defaultRotationConstraint},
 {id:'scaleConstraint',name:'Scale Constraint',category:'Constraints',description:'Unity · Constraints : reproduit les changements de taille d’une source, centre conservé.',fieldLabels:unityLabels.scaleConstraint,create:defaultScaleConstraint},
 {id:'lookAtConstraint',name:'Look At Constraint',category:'Constraints',description:'Unity · Constraints : oriente l’objet vers une cible (tourelle, caméra, PNJ), vitesse de rotation limitable.',fieldLabels:unityLabels.lookAtConstraint,create:defaultLookAtConstraint},
 {id:'aimConstraint',name:'Aim Constraint',category:'Constraints',description:'Unity · Constraints : pointe un axe local choisi (avant, arrière, droite, gauche) vers une cible, avec tangage en 3D et axes de rotation verrouillables.',fieldLabels:unityLabels.aimConstraint,fieldOptions:{aimAxis:aimAxisOptions},create:defaultAimConstraint},
 {id:'parentConstraint',name:'Parent Constraint',category:'Constraints',description:'Unity · Constraints : se déplace et tourne comme un enfant de la source, sans modifier la hiérarchie.',fieldLabels:unityLabels.parentConstraint,create:defaultParentConstraint},
 {id:'constantForce',name:'Constant Force',category:'Physique',description:'Unity · Physics : force continue (monde et relative) appliquée au Rigidbody 3D dynamique à chaque frame.',modes:['3d'],fieldLabels:unityLabels.constantForce,create:defaultConstantForce},
 {id:'constantForce2d',name:'Constant Force 2D',category:'Physique',description:'Unity · Physics 2D : force continue appliquée au Rigidbody 2D dynamique ; Y positif pousse vers le haut.',modes:['2d'],fieldLabels:unityLabels.constantForce2d,create:defaultConstantForce2d},
 {id:'playableDirector',name:'Playable Director · Timeline',category:'Playables',description:'Unity · Playables : timeline avec piste de signaux (déclenche les Blueprints « À la réception d’un signal ») et piste d’activation d’objets.',fieldLabels:unityLabels.playableDirector,fieldOptions:{wrapMode:[['hold','Hold · reste sur la dernière image'],['loop','Loop · boucle'],['none','None · revient au début']]},create:defaultPlayableDirector},
 {id:'splineAnimate',name:'Spline Animate',category:'Animation',description:'Unity · Splines : déplace l’objet le long d’un chemin de points (voitures, avions, hélicoptères, caméra sur rail) ; démarrage au signal, signal d’arrivée.',modes:['3d'],fieldLabels:cineLabels.splineAnimate,fieldOptions:cineOptions.splineAnimate,create:defaultSplineAnimate},
 {id:'vehiclePursuit',name:'Vehicle Pursuit',category:'Navigation',description:'IA de poursuite : prend en chasse le joueur ou son véhicule (voitures, hélicoptères), freine à distance, contourne les obstacles ; démarrage et abandon sur signal, signal au contact.',modes:['3d'],fieldLabels:cineLabels.vehiclePursuit,create:defaultVehiclePursuit},
 {id:'timelineTrigger',name:'Timeline Trigger',category:'Playables',description:'Unity · Playables : lance un Playable Director quand le joueur (à pied ou au volant) entre dans la zone.',modes:['3d'],fieldLabels:cineLabels.timelineTrigger,fieldOptions:cineOptions.timelineTrigger,create:defaultTimelineTrigger},
 {id:'horizontalLayoutGroup',name:'Horizontal Layout Group',category:'Interface du jeu',description:'Unity · UI : Range les éléments UI enfants en ligne (padding, spacing, alignement, contrôle et expansion des tailles).',fieldLabels:uiKit.uiComponentLabels.horizontalLayoutGroup,fieldOptions:uiKit.uiComponentOptions.horizontalLayoutGroup,create:uiKit.defaultLayoutGroup},
 {id:'verticalLayoutGroup',name:'Vertical Layout Group',category:'Interface du jeu',description:'Unity · UI : Range les éléments UI enfants en colonne (menus, listes).',fieldLabels:uiKit.uiComponentLabels.verticalLayoutGroup,fieldOptions:uiKit.uiComponentOptions.verticalLayoutGroup,create:uiKit.defaultLayoutGroup},
 {id:'gridLayoutGroup',name:'Grid Layout Group',category:'Interface du jeu',description:'Unity · UI : Range les éléments UI enfants en grille (inventaire, sélection de niveaux).',fieldLabels:uiKit.uiComponentLabels.gridLayoutGroup,fieldOptions:uiKit.uiComponentOptions.gridLayoutGroup,create:uiKit.defaultGridLayoutGroup},
 {id:'layoutElement',name:'Layout Element',category:'Interface du jeu',description:'Unity · UI : Tailles min / préférée / flexible d’un élément dans un Layout Group, ou l’en exclure.',fieldLabels:uiKit.uiComponentLabels.layoutElement,fieldOptions:uiKit.uiComponentOptions.layoutElement,create:uiKit.defaultLayoutElement},
 {id:'contentSizeFitter',name:'Content Size Fitter',category:'Interface du jeu',description:'Unity · UI : Ajuste la taille au contenu (texte, enfants d’un Layout Group).',fieldLabels:uiKit.uiComponentLabels.contentSizeFitter,fieldOptions:uiKit.uiComponentOptions.contentSizeFitter,create:uiKit.defaultContentSizeFitter},
 {id:'aspectRatioFitter',name:'Aspect Ratio Fitter',category:'Interface du jeu',description:'Unity · UI : Garde un rapport largeur / hauteur (ou remplit / englobe le parent).',fieldLabels:uiKit.uiComponentLabels.aspectRatioFitter,fieldOptions:uiKit.uiComponentOptions.aspectRatioFitter,create:uiKit.defaultAspectRatioFitter},
 {id:'uiShadow',name:'Shadow',category:'Interface du jeu',description:'Unity · UI Effects : ombre portée derrière un Text, une Image ou un Button (couleur, alpha, décalage).',fieldLabels:uiKit.uiComponentLabels.uiShadow,create:uiKit.defaultUiShadow},
 {id:'uiOutline',name:'Outline',category:'Interface du jeu',description:'Unity · UI Effects : contour autour d’un Text, d’une Image ou d’un Button, pour rester lisible sur tout fond.',fieldLabels:uiKit.uiComponentLabels.uiOutline,create:uiKit.defaultUiOutline},
 {id:'canvasGroup',name:'Canvas Group',category:'Interface du jeu',description:'Unity · UI : Alpha, interactivité et clics pour tout un groupe d’éléments UI (fondu de menu).',fieldLabels:uiKit.uiComponentLabels.canvasGroup,fieldOptions:uiKit.uiComponentOptions.canvasGroup,create:uiKit.defaultCanvasGroup},
 {id:'uiToggle',name:'Toggle',category:'Interface du jeu',description:'Unity · UI : Case à cocher : valeur vers une variable Blueprint et signal au changement.',fieldLabels:uiKit.uiComponentLabels.uiToggle,fieldOptions:uiKit.uiComponentOptions.uiToggle,create:uiKit.defaultUiToggle},
 {id:'toggleGroup',name:'Toggle Group',category:'Interface du jeu',description:'Unity · UI : une seule case cochée à la fois parmi les Toggle qui désignent ce groupe (boutons radio). À poser sur un objet parent, puis choisir ce groupe dans chaque Toggle.',fieldLabels:uiKit.uiComponentLabels.toggleGroup,create:uiKit.defaultToggleGroup},
 {id:'uiScrollbar',name:'Scrollbar',category:'Interface du jeu',description:'Unity · UI : barre de défilement (valeur 0–1, taille de poignée, pas) : variable Blueprint et signal.',fieldLabels:uiKit.uiComponentLabels.uiScrollbar,fieldOptions:uiKit.uiComponentOptions.uiScrollbar,create:uiKit.defaultUiScrollbar},
 {id:'eventSystem',name:'Event System',category:'Événements',description:'Unity · Event : navigation clavier entre les contrôles UI (flèches, Entrée) et contrôle sélectionné au départ. Un seul par scène.',fieldLabels:uiKit.uiComponentLabels.eventSystem,create:uiKit.defaultEventSystem},
 {id:'uiSlider',name:'Slider',category:'Interface du jeu',description:'Unity · UI : Curseur min / max (volume, sensibilité) : variable Blueprint et signal.',fieldLabels:uiKit.uiComponentLabels.uiSlider,fieldOptions:uiKit.uiComponentOptions.uiSlider,create:uiKit.defaultUiSlider},
 {id:'uiDropdown',name:'Dropdown',category:'Interface du jeu',description:'Unity · UI : Liste déroulante d’options : index vers une variable Blueprint et signal.',fieldLabels:uiKit.uiComponentLabels.uiDropdown,fieldOptions:uiKit.uiComponentOptions.uiDropdown,create:uiKit.defaultUiDropdown},
 {id:'uiInputField',name:'Input Field',category:'Interface du jeu',description:'Unity · UI : Champ de saisie (nom du joueur, code) : texte vers une variable Blueprint et signal.',fieldLabels:uiKit.uiComponentLabels.uiInputField,fieldOptions:uiKit.uiComponentOptions.uiInputField,create:uiKit.defaultUiInputField},
 {id:'uiScrollRect',name:'Scroll Rect',category:'Interface du jeu',description:'Unity · UI : Zone défilante à la molette ; masque les enfants hors de la vue.',fieldLabels:uiKit.uiComponentLabels.uiScrollRect,fieldOptions:uiKit.uiComponentOptions.uiScrollRect,create:uiKit.defaultUiScrollRect},
 {id:'uiMask',name:'Mask',category:'Interface du jeu',description:'Unity · UI : Masque les éléments UI enfants à la forme de cet élément.',fieldLabels:uiKit.uiComponentLabels.uiMask,fieldOptions:uiKit.uiComponentOptions.uiMask,create:uiKit.defaultUiMask},
 {id:'rectMask2d',name:'Rect Mask 2D',category:'Interface du jeu',description:'Unity · UI : Masque rectangulaire des enfants, avec marges.',fieldLabels:uiKit.uiComponentLabels.rectMask2d,fieldOptions:uiKit.uiComponentOptions.rectMask2d,create:uiKit.defaultRectMask2d},
 {id:'edgeCollider2d',name:'Edge Collider 2D',category:'Physique',description:'Unity · Physics 2D : collision le long d’une ligne de points (sol en pente, bord de plateforme), statique.',modes:['2d'],fieldLabels:phys2d.physics2dUnityLabels.edgeCollider2d,fieldOptions:phys2d.physics2dUnityOptions.edgeCollider2d,create:phys2d.defaultEdgeCollider2d},
 {id:'polygonCollider2d',name:'Polygon Collider 2D',category:'Physique',description:'Unity · Physics 2D : contour fermé de points (rocher, décor irrégulier), statique.',modes:['2d'],fieldLabels:phys2d.physics2dUnityLabels.polygonCollider2d,fieldOptions:phys2d.physics2dUnityOptions.polygonCollider2d,create:phys2d.defaultPolygonCollider2d},
 {id:'platformEffector2d',name:'Platform Effector 2D',category:'Physique',description:'Unity · Physics 2D : plateforme traversable par le dessous (one way). Requiert Collider 2D.',modes:['2d'],fieldLabels:phys2d.physics2dUnityLabels.platformEffector2d,fieldOptions:phys2d.physics2dUnityOptions.platformEffector2d,create:phys2d.defaultPlatformEffector2d},
 {id:'surfaceEffector2d',name:'Surface Effector 2D',category:'Physique',description:'Unity · Physics 2D : tapis roulant, entraîne ce qui se tient dessus. Requiert Collider 2D.',modes:['2d'],fieldLabels:phys2d.physics2dUnityLabels.surfaceEffector2d,fieldOptions:phys2d.physics2dUnityOptions.surfaceEffector2d,create:phys2d.defaultSurfaceEffector2d},
 {id:'pointEffector2d',name:'Point Effector 2D',category:'Physique',description:'Unity · Physics 2D : attire ou repousse depuis le centre (aimant, explosion). Requiert Collider 2D en Trigger.',modes:['2d'],fieldLabels:phys2d.physics2dUnityLabels.pointEffector2d,fieldOptions:phys2d.physics2dUnityOptions.pointEffector2d,create:phys2d.defaultPointEffector2d},
 {id:'buoyancyEffector2d',name:'Buoyancy Effector 2D',category:'Physique',description:'Unity · Physics 2D : flottaison et courant dans un liquide. Requiert Collider 2D en Trigger.',modes:['2d'],fieldLabels:phys2d.physics2dUnityLabels.buoyancyEffector2d,fieldOptions:phys2d.physics2dUnityOptions.buoyancyEffector2d,create:phys2d.defaultBuoyancyEffector2d},
 {id:'areaEffector2d',name:'Area Effector 2D',category:'Physique',description:'Unity · Physics 2D : force directionnelle dans toute la zone (vent, courant ascendant, tapis d’air). Requiert Collider 2D en Trigger.',modes:['2d'],fieldLabels:phys2d.physics2dUnityLabels.areaEffector2d,fieldOptions:phys2d.physics2dUnityOptions.areaEffector2d,create:phys2d.defaultAreaEffector2d},
 {id:'distanceJoint2d',name:'Distance Joint 2D',category:'Physique',description:'Unity · Physics 2D : garde une distance fixe avec un autre corps ou un point (tige, ou corde avec Max Distance Only).',modes:['2d'],fieldLabels:phys2d.physics2dUnityLabels.distanceJoint2d,fieldOptions:phys2d.physics2dUnityOptions.distanceJoint2d,create:phys2d.defaultDistanceJoint2d},
 {id:'springJoint2d',name:'Spring Joint 2D',category:'Physique',description:'Unity · Physics 2D : ressort vers une distance de repos (élastique, pendule souple).',modes:['2d'],fieldLabels:phys2d.physics2dUnityLabels.springJoint2d,fieldOptions:phys2d.physics2dUnityOptions.springJoint2d,create:phys2d.defaultSpringJoint2d},
 {id:'fixedJoint2d',name:'Fixed Joint 2D',category:'Physique',description:'Unity · Physics 2D : garde un décalage fixe avec un autre corps ou un point.',modes:['2d'],fieldLabels:phys2d.physics2dUnityLabels.fixedJoint2d,fieldOptions:phys2d.physics2dUnityOptions.fixedJoint2d,create:phys2d.defaultFixedJoint2d},
 {id:'hingeJoint2d',name:'Hinge Joint 2D',category:'Physique',description:'Unity · Physics 2D : pivot (pendule, porte) autour d’un point ; les corps ne tournent pas dans ce moteur.',modes:['2d'],fieldLabels:phys2d.physics2dUnityLabels.hingeJoint2d,fieldOptions:phys2d.physics2dUnityOptions.hingeJoint2d,create:phys2d.defaultHingeJoint2d},
 {id:'sliderJoint2d',name:'Slider Joint 2D',category:'Physique',description:'Unity · Physics 2D : glissement sur un axe avec limites et moteur (ascenseur, piston).',modes:['2d'],fieldLabels:phys2d.physics2dUnityLabels.sliderJoint2d,fieldOptions:phys2d.physics2dUnityOptions.sliderJoint2d,create:phys2d.defaultSliderJoint2d},
 {id:'targetJoint2d',name:'Target Joint 2D',category:'Physique',description:'Unity · Physics 2D : ressort vers un point ou le joueur (objet traîné, drone).',modes:['2d'],fieldLabels:phys2d.physics2dUnityLabels.targetJoint2d,fieldOptions:phys2d.physics2dUnityOptions.targetJoint2d,create:phys2d.defaultTargetJoint2d},
 {id:'frictionJoint2d',name:'Friction Joint 2D',category:'Physique',description:'Unity · Physics 2D : freine le mouvement (frottement de vue de dessus).',modes:['2d'],fieldLabels:phys2d.physics2dUnityLabels.frictionJoint2d,fieldOptions:phys2d.physics2dUnityOptions.frictionJoint2d,create:phys2d.defaultFrictionJoint2d},
 {id:'relativeJoint2d',name:'Relative Joint 2D',category:'Physique',description:'Unity · Physics 2D : garde une position relative à un autre corps, avec force max.',modes:['2d'],fieldLabels:phys2d.physics2dUnityLabels.relativeJoint2d,fieldOptions:phys2d.physics2dUnityOptions.relativeJoint2d,create:phys2d.defaultRelativeJoint2d},
 {id:'wheelJoint2d',name:'Wheel Joint 2D',category:'Physique',description:'Unity · Physics 2D : suspension le long d’un axe (roues de véhicule).',modes:['2d'],fieldLabels:phys2d.physics2dUnityLabels.wheelJoint2d,fieldOptions:phys2d.physics2dUnityOptions.wheelJoint2d,create:phys2d.defaultWheelJoint2d},
 {id:'sortingGroup',name:'Sorting Group',category:'Rendering',description:'Unity · Rendering : trie tous les sprites enfants comme un seul bloc (personnage en plusieurs parties).',modes:['2d'],fieldLabels:spriteKit.sprite2dUnityLabels.sortingGroup,create:spriteKit.defaultSortingGroup},
 {id:'spriteMask',name:'Sprite Mask',category:'Rendering',description:'Unity · Rendering : cache ou révèle les sprites dont la Mask Interaction le demande (lampe torche, fenêtre, trou).',modes:['2d'],fieldLabels:spriteKit.sprite2dUnityLabels.spriteMask,fieldOptions:spriteKit.sprite2dUnityOptions.spriteMask,create:spriteKit.defaultSpriteMask},
 {id:'springJoint3d',name:'Spring Joint',category:'Physique',description:'Unity · Physics : ressort entre deux corps ou vers un point (distance min / max, raideur, amortissement).',modes:['3d'],fieldLabels:misc.miscComponentLabels.springJoint3d,fieldOptions:misc.miscComponentOptions.springJoint3d,create:misc.defaultSpringJoint3d},
 {id:'characterJoint3d',name:'Character Joint',category:'Physique',description:'Unity · Physics : rotule entre deux corps (ragdoll). Rapier requis, les deux objets avec Rigidbody 3D.',modes:['3d'],fieldLabels:misc.miscComponentLabels.characterJoint3d,fieldOptions:misc.miscComponentOptions.characterJoint3d,create:misc.defaultCharacterJoint3d},
 {id:'configurableJoint3d',name:'Configurable Joint',category:'Physique',description:'Unity · Physics : axes Locked / Free → fixe, rotule, charnière ou glissière (Rapier).',modes:['3d'],fieldLabels:misc.miscComponentLabels.configurableJoint3d,fieldOptions:misc.miscComponentOptions.configurableJoint3d,create:misc.defaultConfigurableJoint3d},
 {id:'navMeshObstacle',name:'Nav Mesh Obstacle',category:'Navigation',description:'Unity · Navigation : zone que les agents IA contournent (Carve), même sans collision.',fieldLabels:misc.miscComponentLabels.navMeshObstacle,fieldOptions:misc.miscComponentOptions.navMeshObstacle,create:misc.defaultNavMeshObstacle},
 {id:'navMeshSurface',name:'Nav Mesh Surface',category:'Navigation',description:'Unity · Navigation : zone marchable ; hors des surfaces, les agents IA ne passent pas.',fieldLabels:misc.miscComponentLabels.navMeshSurface,fieldOptions:misc.miscComponentOptions.navMeshSurface,create:misc.defaultNavMeshSurface},
 {id:'navMeshLink',name:'Nav Mesh Link',category:'Navigation',description:'Unity · Navigation : passage entre deux points (saut, échelle, téléporteur) utilisé quand aucun chemin au sol n’existe.',fieldLabels:misc.miscComponentLabels.navMeshLink,fieldOptions:misc.miscComponentOptions.navMeshLink,create:misc.defaultNavMeshLink},
 {id:'lodGroup',name:'LOD Group',category:'Rendu',description:'Unity · Rendering : masque l’objet quand il devient trop petit à l’écran (Culled), en Play.',modes:['3d'],fieldLabels:misc.miscComponentLabels.lodGroup,fieldOptions:misc.miscComponentOptions.lodGroup,create:misc.defaultLodGroup},
 {id:'billboard',name:'Billboard',category:'Rendu',description:'Unity · Rendering : l’objet fait toujours face à la caméra (arbres, panneaux, sprites en 3D).',modes:['3d'],fieldLabels:misc.miscComponentLabels.billboard,fieldOptions:misc.miscComponentOptions.billboard,create:misc.defaultBillboard},
 {id:'windZone',name:'Wind Zone',category:'Effets visuels',description:'Unity · Miscellaneous : vent directionnel ou sphérique, rafales et turbulence sur les particules FX.',fieldLabels:misc.miscComponentLabels.windZone,fieldOptions:misc.miscComponentOptions.windZone,create:misc.defaultWindZone},
 {id:'videoPlayer',name:'Video Player',category:'Vidéo',description:'Unity · Video : lit une vidéo du projet en plein écran ou sur l’objet (2D), boucle, vitesse, volume ; signal video:ID:finished.',fieldLabels:media.mediaComponentLabels.videoPlayer,fieldOptions:media.mediaComponentOptions.videoPlayer,create:media.defaultVideoPlayer},
 {id:'eventTrigger',name:'Event Trigger',category:'Événements',description:'Unity · Event : clic, appui, survol de l’objet à la souris → signaux Blueprint (pointer:click:ID…).',fieldLabels:media.mediaComponentLabels.eventTrigger,fieldOptions:media.mediaComponentOptions.eventTrigger,create:media.defaultEventTrigger},
 {id:'physicsRaycaster',name:'Physics Raycaster',category:'Événements',description:'Unity · Event : distance maximale des clics 3D pour les Event Trigger (à placer sur la caméra).',modes:['3d'],fieldLabels:media.mediaComponentLabels.physicsRaycaster,fieldOptions:media.mediaComponentOptions.physicsRaycaster,create:media.defaultPhysicsRaycaster},
 {id:'lineRenderer',name:'Line Renderer',category:'Effets visuels',description:'Unity · Effects : ligne entre plusieurs points (laser, câble, trajectoire), largeur et couleur de début à fin. 2D et 3D.',fieldLabels:effectLabels.lineRenderer,create:defaultLineRenderer},
 {id:'trailRenderer',name:'Trail Renderer',category:'Effets visuels',description:'Unity · Effects : traînée qui suit l’objet en mouvement (projectile, épée, voiture) et s’efface après Time secondes.',fieldLabels:effectLabels.trailRenderer,create:defaultTrailRenderer},
 {id:'particleSystemForceField',name:'Particle System Force Field',category:'Effets visuels',description:'Unity · Effects : zone qui pousse, attire ou freine les particules FX (vent, vortex, aspiration).',fieldLabels:effectLabels.particleSystemForceField,create:defaultParticleSystemForceField},
 {id:'lensFlare',name:'Lens Flare',category:'Effets visuels',description:'Unity · Effects : reflets de lentille à l’écran quand cet objet (soleil, lampe) est dans le champ de la caméra 3D.',modes:['3d'],fieldLabels:effectLabels.lensFlare,create:defaultLensFlare},
 {id:'particleSystem',name:'Particle System',category:'Effets visuels',description:'Unity · Effects : émission continue ou en rafales (Duration, Looping, Start Lifetime / Speed / Size / Color, Gravity, Max Particles, forme Cone ou Sphere). 2D et 3D.',fieldLabels:particleSystemLabels,fieldOptions:particleSystemOptions,create:defaultParticleSystem},
 {id:'meshShadows',name:'Mesh Renderer · Shadows',category:'Rendu',description:'Unity · Mesh Renderer › Lighting : Cast Shadows (On, Off, Shadows Only) et Receive Shadows pour cet objet 3D.',modes:['3d'],fieldLabels:misc.meshShadowsLabels,fieldOptions:misc.meshShadowsOptions,create:misc.defaultMeshShadows},
 {id:'halo',name:'Halo',category:'Effets visuels',description:'Unity · Effects : lueur douce autour de l’objet (lampe, objet à ramasser, magie). 2D et 3D.',fieldLabels:effectLabels.halo,create:defaultHalo},
 {id:'textMesh',name:'Text Mesh',category:'Rendu',description:'Unity · Mesh : texte placé dans le monde (panneau, nom au-dessus d’un personnage, dégâts). En 3D il tourne avec l’objet et passe derrière les décors.',fieldLabels:textMeshLabels,fieldOptions:textMeshOptions,create:defaultTextMesh},
 {id:'audioListener',name:'Audio Listener',category:'Audio',description:'Unity · Audio : point d’écoute du jeu (souvent la caméra). Distance et panoramique des Audio Sources calculés depuis cet objet ; sans lui, le joueur écoute.',fieldLabels:audioLabels.audioListener,create:defaultAudioListener},
 {id:'audioReverbZone',name:'Audio Reverb Zone',category:'Audio',description:'Unity · Audio : réverbération quand l’Audio Listener entre dans la zone (grotte, hall, tunnel).',fieldLabels:audioLabels.audioReverbZone,create:defaultAudioReverbZone},
 {id:'audioLowPassFilter',name:'Audio Low Pass Filter',category:'Audio',description:'Unity · Audio : coupe les aigus de l’Audio Source de cet objet (son étouffé, sous l’eau, derrière un mur).',fieldLabels:audioLabels.audioLowPassFilter,create:defaultAudioLowPassFilter},
 {id:'audioHighPassFilter',name:'Audio High Pass Filter',category:'Audio',description:'Unity · Audio : coupe les graves de l’Audio Source (radio, téléphone).',fieldLabels:audioLabels.audioHighPassFilter,create:defaultAudioHighPassFilter},
 {id:'audioEchoFilter',name:'Audio Echo Filter',category:'Audio',description:'Unity · Audio : écho répété avec délai, déclin, mélange sec et effet.',fieldLabels:audioLabels.audioEchoFilter,create:defaultAudioEchoFilter},
 {id:'audioDistortionFilter',name:'Audio Distortion Filter',category:'Audio',description:'Unity · Audio : saturation de l’Audio Source.',fieldLabels:audioLabels.audioDistortionFilter,create:defaultAudioDistortionFilter},
 {id:'audioReverbFilter',name:'Audio Reverb Filter',category:'Audio',description:'Unity · Audio : réverbération appliquée à une seule Audio Source.',fieldLabels:audioLabels.audioReverbFilter,create:defaultAudioReverbFilter},
 {id:'audioChorusFilter',name:'Audio Chorus Filter',category:'Audio',description:'Unity · Audio : chorus (voix doublées, modulation).',fieldLabels:audioLabels.audioChorusFilter,create:defaultAudioChorusFilter},
 {id:'paranormalDetector',name:'Paranormal · EMF Detector',category:'Paranormal',description:'Mesure la présence des esprits à proximité et consomme sa batterie en Play. Activation explicite et action Input personnalisable.',fieldLabels:{enabled:'Actif',active:'Allumé au départ',battery:'Batterie initiale · %',range:'Portée · unités scène',drain:'Consommation · % / s',toggleAction:'Action Input'},create:()=>({enabled:true,active:false,battery:100,range:250,drain:1,toggleAction:'detector'})},
 {id:'paranormalManifestation',name:'Paranormal · Manifestation',category:'Paranormal',description:'Déclenche des signaux de coups, murmures, scintillements et apparitions à intervalle configurable, en Play.',fieldLabels:{enabled:'Actif',interval:'Intervalle · secondes'},create:()=>({enabled:true,interval:10})},
 {id:'paranormalPossession',name:'Paranormal · Possession',category:'Paranormal',description:'Composant optionnel du runtime paranormal.',create:()=>({enabled:true,range:160,resistance:0,resistAction:'resist'})},
 {id:'paranormalAtmosphere',name:'Paranormal · Atmosphere',category:'Paranormal',description:'Composant optionnel du runtime paranormal.',create:()=>({enabled:true,intensity:1,baseLight:1,duration:2})},
 {id:'paranormalEvidence',name:'Paranormal · Evidence Journal',category:'Paranormal',description:'Collecte EMF automatique optionnelle et progression des preuves.',create:()=>({enabled:true,requiredKinds:'emf',minimumLevel:3})},
 {id:'paranormalHauntedObject',name:'Paranormal · Haunted Object',category:'Paranormal',description:'Déclenche une interaction paranormale à proximité, avec temporisation.',fieldChoices:{kind:['door','mirror','prop']},create:()=>({enabled:true,kind:'door',range:120,cooldown:5,targetId:0})},
 {id:'paranormalHunt',name:'Paranormal · Hunt',category:'Paranormal',description:'Cycle de chasse déclenché par une intention hostile, avec avertissement et récupération.',create:()=>({enabled:true,warning:3,duration:20,cooldown:30})},
 {id:'paranormalSanity',name:'Paranormal · Sanity',category:'Paranormal',description:'Santé mentale et stress selon la proximité des esprits. État initial configurable, simulation en Play.',create:defaultSanity},
 {id:'paranormalSpirit',name:'Paranormal · Spirit',category:'Paranormal',description:'Perception et intentions paranormales, signaux de changement d’état. Ne déplace pas automatiquement l’objet.',fieldChoices:{kind:['ghost','shadow','poltergeist']},create:()=>({enabled:true,kind:'ghost',range:240})},
 {id:'horrorSettings',name:'Survival Horror · Joueur',category:'Survie',description:'Activation persistante du mode horreur, lampe et batterie initiale. Même exécution en Play et dans le jeu Web.',create:defaultHorrorSettings},
 {id:'horrorAiConfig',name:'IA · Survival Horror',category:'Intelligence artificielle',description:'Vision, audition, poursuite et recherche.',create:()=>({enabled:true,visionRange:230,hearingRange:220,chaseSpeed:75,searchSpeed:33,memorySeconds:5})},
 {id:'horrorHideConfig',name:'Cachette',category:'Interactions',description:'Cachette utilisable par le joueur.',create:()=>({enabled:true,radius:90})},
 {id:'horrorFearConfig',name:'Zone de peur',category:'Interactions',description:'Zone de peur avec rayon et intensité.',create:()=>({enabled:true,radius:170,strength:12})},
 {id:'worldPoliceConfig',name:'Police · Recherche',category:'Intelligence artificielle',description:'Patrouille et poursuite selon le niveau de recherche.',create:()=>({enabled:true,range:450,speed:75})},
 {id:'worldInfectedConfig',name:'Infecté · Horde',category:'Intelligence artificielle',description:'Poursuite du joueur à proximité.',create:()=>({enabled:true,range:300,speed:53})}
];
// Extension registration rejects built-in IDs and preserves existing scene fields unchanged.
export const registerWarLikeComponent=spec=>registerComponentManifest(spec,{builtinIds:webComponentDefinitions.map(d=>d.id)});
// Stable Inspector metadata: classification never depends on translated display names.
export const inspectorCoreComponentIds=new Set(['collider2d','rigidbody2d','joint2d','effector2d','collider3d','rigidbody3d','joint3d','cameraRig']);
export function inspectorComponentGroup(id){return inspectorCoreComponentIds.has(id)?(id==='cameraRig'?'render':'physics'):'extension'}
export const componentDependencies=Object.freeze({
 // Rigidbody 2D may legitimately run without a Collider 2D.
 // A moving platform is skipped by the runtime without its solid kinematic body.
 collider2d:['joint2d','effector2d','platformMotion'],
 rigidbody2d:['joint2d','constantForce2d','platformMotion'],
 collider3d:['rigidbody3d','joint3d','controller3d','groundVehiclePhysics','aircraftPhysics','platformMotion'],
 aircraftPhysics:['aircraftSystems','aircraftLandingGear'],
 aircraftSystems:['aircraftLandingGear'],
 vehicleController:['groundVehiclePhysics'],
 rigidbody3d:['joint3d','groundVehiclePhysics','aircraftPhysics','constantForce','platformMotion']
});
export function componentRemovalBlockers(object,id){
 return (Object.hasOwn(componentDependencies,id)?componentDependencies[id]:[]).filter(dependent=>object?.[dependent]!=null);
}
export const componentChoices=mode=>[...webComponentDefinitions.filter(d=>!d.modes||d.modes.includes(mode)),...registeredComponentChoices(mode).filter(d=>!webComponentDefinitions.some(core=>core.id===d.id))];
export function hasObjectComponent(object,id){return id==='sequence'?!!object.sequence:object[id]!=null}
export function addObjectComponent(object,id,mode){
 const definition=componentChoices(mode).find(d=>d.id===id);if(!definition)return false;
 if(id==='sequence'&&object.sequence){object.sequences??=[];if(object.sequences.length>=32)return false;object.sequences.push(definition.create());return true}
 if(['warScripts','webScripts'].includes(id)){
  const list=object[id]??[];if(!Array.isArray(list)||list.length>=8)return false;
  object[id]=[...list,...definition.create()];return true;
 }
 if(hasObjectComponent(object,id))return false;
 object[id]=definition.create();if(id==='platformMotion'){if(mode==='3d'){object.collider3d??=defaultCollider3d();object.rigidbody3d={...defaultRigidbody3d(),...object.rigidbody3d,enabled:true,kinematic:true};object.collision3d=true;}else{object.collider2d??=defaultCollider2d();object.rigidbody2d={...defaultRigidbody2d(),...object.rigidbody2d,enabled:true,bodyType:'kinematic',vx:0,vy:0};object.collision2d=true;}}if(id==='collider2d')object.collision2d=true;if(id==='superhero'){object.rpgProgression??=defaultRpgProgression();object.animatorGraph??=defaultAnimatorGraph();object.stats??=defaultStats()}if(id==='survival'){object.stats??=defaultStats();object.inventory??={capacity:24,items:[],equipment:{weapon:null,armor:null}}}if(id==='controller3d'){object.collider3d??={...defaultCollider3d(),shape:'capsule'};object.collision3d=true;}if(['rigidbody3d','joint3d'].includes(id)){object.collider3d??=defaultCollider3d();object.collision3d=true;if(id==='joint3d')object.rigidbody3d??={...defaultRigidbody3d(),lockRotations:false}}if(id==='aircraftLandingGear'){
  object.aircraftPhysics??={...defaultAirplanePhysics(),enabled:true};
  object.aircraftSystems??=defaultAircraftSystems();
  object.collider3d??=defaultCollider3d();object.collider3d.enabled=true;object.collision3d=true;
  object.rigidbody3d??=defaultRigidbody3d();object.rigidbody3d.enabled=true;
  object.rigidbody3d.kinematic=false;object.rigidbody3d.lockRotations=false;
  object.rigidbody3d.mass=object.aircraftPhysics.mass;
  if(object.aircraftLandingGear.kind!==object.aircraftPhysics.kind)
   object.aircraftLandingGear=defaultAircraftLandingGear(object.aircraftPhysics.kind);
 }
 if(id==='aircraftSystems'){
  object.aircraftPhysics??={...defaultAirplanePhysics(),enabled:true};
  object.collider3d??=defaultCollider3d();object.collider3d.enabled=true;object.collision3d=true;
  object.rigidbody3d??=defaultRigidbody3d();object.rigidbody3d.enabled=true;
  object.rigidbody3d.kinematic=false;object.rigidbody3d.lockRotations=false;
  object.rigidbody3d.mass=object.aircraftPhysics.mass;
 }
 if(id==='aircraftPhysics'){
  object.collider3d??=defaultCollider3d();object.collision3d=true;
  object.rigidbody3d??=defaultRigidbody3d();object.rigidbody3d.enabled=true;
  object.rigidbody3d.kinematic=false;object.rigidbody3d.lockRotations=false;
  object.rigidbody3d.mass=object.aircraftPhysics.mass;
 }
 if(id==='groundVehiclePhysics'){
  object.collider3d??=defaultCollider3d();object.collision3d=true;
  object.rigidbody3d??=defaultRigidbody3d();
  object.rigidbody3d.enabled=true;object.rigidbody3d.kinematic=false;object.rigidbody3d.lockRotations=false;
  object.rigidbody3d.mass=object.groundVehiclePhysics.mass;
  object.vehicleController??=defaultVehicleController();
 }
 if(id==='constantForce'){object.collider3d??=defaultCollider3d();object.collision3d=true;object.rigidbody3d??={...defaultRigidbody3d(),lockRotations:false}}if(id==='constantForce2d'){object.collider2d??=defaultCollider2d();object.collision2d=true;object.rigidbody2d??=defaultRigidbody2d()}
 if(id==='collider3d')object.collision3d=true;if(['rigidbody2d','joint2d'].includes(id)){object.collider2d??=defaultCollider2d();object.collision2d=true;}if(id==='joint2d')object.rigidbody2d??=defaultRigidbody2d();if(id==='effector2d'){object.collider2d??={...defaultCollider2d(),isTrigger:true};object.collision2d=true;}return true;
}
// Reusable authoring kits assemble native components; existing settings are retained.
export const adventureActorKits=Object.freeze({
 slime:Object.freeze(['controller3d','stats','inventory','rpgProgression','cameraRig','animatorGraph','inputActions']),
 driver:Object.freeze(['controller3d','stats','inventory','cameraRig','inputActions']),
 horror:Object.freeze(['controller3d','stats','inventory','adventure','cameraRig','animatorGraph','horrorSettings','inputActions']),
 racing:Object.freeze(['groundVehiclePhysics','cameraRig','inputActions'])
});
export function applyAdventureActorKit(object,kit,mode='3d'){
 if(mode!=='3d'||!object||!Object.hasOwn(adventureActorKits,kit))return false;
 const ids=adventureActorKits[kit],choices=componentChoices(mode);
 if(!ids.every(id=>choices.some(d=>d.id===id)))return false;
 for(const id of ids)if(!hasObjectComponent(object,id)){
  addObjectComponent(object,id,mode);
  if(kit==='slime'&&id==='controller3d')Object.assign(object.controller3d,{walkSpeed:3,sprintSpeed:5,jumpForce:5.6,dodgeDistance:1.8,dodgeCooldown:.8,facingMode:'camera'});
  if(kit==='slime'&&id==='cameraRig')Object.assign(object.cameraRig,{mode:'thirdPerson',distance:4.2,height:.85,followSharpness:12,collision:true});
  if(kit==='horror'&&id==='cameraRig')Object.assign(object.cameraRig,{mode:'firstPerson',height:1.6,collision:true});
  if(kit==='horror'&&id==='inputActions')Object.assign(object.inputActions,{replaceDefaults:true,dodge:'alt'});
  if(kit==='racing'&&id==='cameraRig')Object.assign(object.cameraRig,{mode:'thirdPerson',distance:7.5,height:.9,followSharpness:8,collision:true});
 }
 if(['slime','horror','driver'].includes(kit))object.playable3d=true;
 return true;
}
// "Réinitialiser" restores default values without breaking the components that
// depend on this one: same invariants as addObjectComponent.
function reconcileResetComponent(object,id,previous){
 const validKind=(kind,list)=>list.includes(kind)?kind:null;
 if(id==='aircraftPhysics'&&validKind(previous?.kind,['airplane','helicopter'])==='helicopter')object.aircraftPhysics={...defaultHelicopterPhysics(),enabled:true};
 if(id==='groundVehiclePhysics'){const kind=validKind(previous?.kind,['car','truck','tracked']);if(kind)object.groundVehiclePhysics=defaultGroundVehiclePhysics(kind);}
 if(id==='aircraftLandingGear'&&object.aircraftPhysics&&object.aircraftLandingGear.kind!==object.aircraftPhysics.kind&&['airplane','helicopter'].includes(object.aircraftPhysics.kind))object.aircraftLandingGear=defaultAircraftLandingGear(object.aircraftPhysics.kind);
 if(['rigidbody3d','aircraftPhysics','groundVehiclePhysics'].includes(id)&&object.rigidbody3d){
  const body=object.rigidbody3d,vehicle=object.aircraftPhysics||object.groundVehiclePhysics;
  if(vehicle){body.enabled=true;body.kinematic=false;body.lockRotations=false;if(Number.isFinite(vehicle.mass))body.mass=vehicle.mass;}
  else if(id==='rigidbody3d'){
   if(object.platformMotion){body.enabled=true;body.kinematic=true;}
   if(object.joint3d||object.constantForce)body.lockRotations=false;
  }
 }
 if(id==='rigidbody2d'&&object.platformMotion&&object.rigidbody2d)Object.assign(object.rigidbody2d,{enabled:true,bodyType:'kinematic',vx:0,vy:0});
}
export function resetObjectComponent(object,id){const definition=[...webComponentDefinitions,...registeredComponentChoices('2d'),...registeredComponentChoices('3d')].find(d=>d.id===id);if(!definition||!hasObjectComponent(object,id))return false;const previous=object[id];object[id]=definition.create();reconcileResetComponent(object,id,previous);return true}
export function removeObjectComponent(object,id){if(![...webComponentDefinitions,...registeredComponentChoices('2d'),...registeredComponentChoices('3d')].some(d=>d.id===id)||!hasObjectComponent(object,id)||componentRemovalBlockers(object,id).length)return false;delete object[id];if(id==='collider2d')object.collision2d=false;if(id==='collider3d')object.collision3d=false;if(id==='superhero')delete object.heroState;if(id==='survival')delete object.survivalState;return true}
export {webComponentKinds as webDataComponentKinds} from './runtime-capabilities.js';
export function inspectorComponentRank(title){
 if(title==='Transform')return 0;
 if(/Renderer|Material|Sprite/.test(title))return 10;
 if(/Animator/.test(title))return 15;
 if(/Collider|Rigidbody|Collision|Articulation/.test(title))return 20;
 if(/Super-héros|Progression RPG/.test(title))return 25;
 if(/Stats|Health|Inventaire|Controller|Contrôleur/.test(title))return 30;
 if(/Enemy Intelligence|^IA|AI|Horror|Monde ouvert/.test(title))return 40;
 if(/Logic|Déclencheur|Blueprint/.test(title))return 50;
 if(/Lighting|Audio/.test(title))return 60;
 return 70;
}

/**
 * Declarative editor fields, shared by native/script/custom component adapters.
 * Schema describes allowed types, not arbitrary executable render callbacks.
 */
export function validateEditorProperty(meta,value){
 if(!meta||typeof meta!=='object')throw Error('Métadonnées de propriété absentes');
 switch(meta.type){
  case 'number':{
   const n=typeof value==='number'?value:Number(value);
   if(!Number.isFinite(n))throw Error('Nombre fini requis');
   if(Number.isFinite(meta.min)&&n<meta.min||Number.isFinite(meta.max)&&n>meta.max)throw Error('Valeur hors limites');
   return n;
  }
  case 'boolean':return Boolean(value);
  case 'string':{
   const s=String(value);if(s.length>4096)throw Error('Chaîne trop longue');
   return s;
  }
  case 'color':{
   if(!/^#[a-f\d]{6}$/i.test(String(value)))throw Error('Couleur hexadécimale requise');
   return value.toLowerCase();
  }
  case 'vector3':{
   const o=value;
   if(!o||!['x','y','z'].every(k=>Number.isFinite(Number(o[k]))))throw Error('Vector3 invalide');
   return {x:Number(o.x),y:Number(o.y),z:Number(o.z)};
  }
  case 'enum':{
   if(!Array.isArray(meta.options)||!meta.options.includes(value))throw Error('Choix invalide');
   return value;
  }
  default:throw Error('Type de propriété non pris en charge : '+meta.type);
 }
}
