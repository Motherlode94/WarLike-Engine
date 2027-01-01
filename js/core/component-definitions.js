import * as footprint from './placement-footprint.js';
import {newId,templates} from '../../script-editor/core.js';
import {defaultCollider3d,defaultJoint3d} from './collider-3d.js';
import {defaultAnimatorGraph} from './animator-graph.js';
import {defaultFxEmitter} from './fx-runtime.js';
import {defaultCollider2d,defaultRigidbody2d} from './physics-2d.js';
import {defaultJoint2d,defaultEffector2d} from './physics-tools-2d.js';
import {defaultCameraRig} from './play-camera.js';
import {defaultSpriteAnimation2d} from './sprite-animation-2d.js';
import {defaultTilemap2d} from './tilemap-2d.js';
import {defaultSceneCamera2d,defaultPixelPerfectCamera2d} from './scene-camera-2d.js';
import {defaultSceneCamera} from './scene-camera-3d.js';
import {defaultUiCanvas,defaultUiRect,defaultUiElement} from './ui-canvas-layout.js';
import {defaultRigidbody3d} from './physics-3d.js';
import * as uphys from './unity-physics-3d.js';
import {defaultEnvironmentProbe3d} from './environment-probes-3d.js';
import {newSequence} from './logic-sequences.js';
import {defaultNavMeshAgent,navMeshAgentLabels} from './nav-mesh-agent.js';
import {defaultWarAIAgent,warAIAgentLabels,warAIAgentOptions} from './warai-component.js';
import {defaultInputActions} from './input-actions.js';
import {registeredComponentChoices,registerComponentManifest} from './component-registry.js';
import * as uiKit from './ui-layout-components.js';
import {defaultUiTextPro} from './ui-text-pro.js';
import * as spriteKit from './sprite-2d-unity.js';
import * as phys2d from './physics-2d-unity.js';
import * as uphys2d from './unity-physics-2d.js';
import * as misc from './unity-misc-components.js';
import * as media from './unity-media-defs.js';
import {effectComponentLabels as effectLabels,defaultLineRenderer,defaultTrailRenderer,defaultParticleSystemForceField,defaultLensFlare,defaultHalo} from './effect-renderers.js';
import {defaultTextMesh,textMeshLabels,textMeshOptions} from './text-mesh.js';
import {defaultParticleSystem,particleSystemLabels,particleSystemOptions} from './particle-system.js';
import {defaultVolume,volumeLabels,volumeOptions} from './volume.js';
import {defaultSky,defaultWeather,atmosphereLabels,atmosphereOptions} from './atmosphere.js';
import {audioComponentLabels as audioLabels,defaultAudioListener,defaultAudioLowPassFilter,defaultAudioHighPassFilter,defaultAudioEchoFilter,defaultAudioDistortionFilter,defaultAudioReverbFilter,defaultAudioChorusFilter,defaultAudioReverbZone} from './audio-filters.js';
import {cinematicComponentLabels as cineLabels,cinematicComponentOptions as cineOptions,defaultSplineAnimate,defaultTimelineTrigger,defaultVehiclePursuit} from './cinematics.js';
import {standardComponentLabels as unityLabels,defaultPositionConstraint,defaultRotationConstraint,defaultScaleConstraint,defaultLookAtConstraint,defaultAimConstraint,aimAxisOptions,defaultParentConstraint,defaultConstantForce,defaultConstantForce2d,defaultPlayableDirector} from './unity-standard-components.js';
// The component browser adds the same data that the existing Web runtime reads.
export const webComponentDefinitions=[
 {id:'webScripts',name:'JavaScript / TypeScript',category:'Scripts',description:'Modules JS natifs ou TS compilés, exécutés dans Play et l’export Web.',create:()=>[{scriptId:newId(),name:'script.js',source:templates.javascript,language:'javascript',enabled:true,values:{}}]},
 {id:'warScripts',name:'WarScript · C# simplifié',category:'Scripts',description:'Comportement .wls exécuté dans Play Web et le jeu exporté.',create:()=>[{scriptId:newId(),name:'NewBehaviourScript.wls',source:templates.warscript,enabled:true,values:{},unityAxes:true}]},
 {id:'animatorGraph',name:'Animator · Graphe d’états',category:'Animation',description:'États, transitions, mélange 1D, couches et événements.',create:defaultAnimatorGraph},
 {id:'fxEmitter',name:'Émetteur FX',category:'Effets visuels',description:'Énergie, feu, électricité, fumée, soin et portail en 2D/3D.',create:defaultFxEmitter,
  fieldLabels:{enabled:'Actif',preview:'Aperçu dans la Scène',kind:'Préréglage',color:'Couleur',endColor:'Couleur de fin',rate:'Particules / s',scale:'Échelle',lifetime:'Durée de vie (s)',speed:'Vitesse',gravity:'Gravité',trail:'Traînées',collision:'Arrêter au contact',shape:'Forme d’émission',direction:'Direction (°)',spread:'Ouverture (°)',drag:'Freinage'},
  fieldOptions:{kind:[['energy','Énergie'],['fire','Feu'],['electric','Éclair'],['smoke','Fumée'],['heal','Soin'],['portal','Portail']],shape:[['burst','Éclatement radial'],['cone','Cône directionnel']]}},
 {id:'volume',name:'Volume',category:'Rendu',description:'Unity · Rendering (URP) : le rendu de la scène est une donnée de la scène. Global : partout. Local : quand la caméra est dans la boîte de l’objet, avec un fondu sur Blend Distance. Effets à cocher : Bloom, Color Adjustments, White Balance, Vignette, Chromatic Aberration, Film Grain, Fog. Visible aussi dans la vue Scène. En 2D : mêmes effets sur l’image ; le Fog voile la scène comme un objet à 15 m, sa hauteur l’éclaircit vers le haut (vue de côté), « Part du ciel » et « Halo du soleil » ne servent qu’en 3D ; un volume Local compte quand le centre de la vue est dans son rectangle.',fieldLabels:volumeLabels.volume,fieldOptions:volumeOptions.volume,create:defaultVolume},
 {id:'sky',name:'Sky · Soleil, lune et ciel',category:'Rendu',description:'Un vrai ciel à la place de la couleur unie : dégradé de l’horizon au zénith, disque du soleil là d’où vient la lumière, lune et étoiles la nuit, horizon chaud à l’aube et au crépuscule. Porte l’heure de la scène et son cycle jour / nuit : enregistrés avec le projet et le jeu exporté (le curseur ☀ de la vue règle la même heure). En 2D : dégradé derrière la scène, soleil qui traverse l’écran de gauche (6 h) à droite (18 h), lune et étoiles, scène assombrie et bleutée la nuit. Un seul par scène.',fieldLabels:atmosphereLabels.sky,fieldOptions:atmosphereOptions.sky,create:defaultSky},
 {id:'weather',name:'Weather · Météo',category:'Rendu',description:'Le temps qu’il fait : dégagé, nuageux, pluie, orage, neige ou brouillard, avec intensité, vent et transition douce. Assombrit le soleil et le ciel, épaissit le brouillard, affiche la pluie ou la neige, déclenche les éclairs. Pilotable par Blueprint. En 2D : pluie, neige, nuages qui assombrissent la scène, brouillard en voile et éclairs. Un seul par scène.',fieldLabels:atmosphereLabels.weather,fieldOptions:atmosphereOptions.weather,create:defaultWeather},
 {id:'tilemap2d',name:'Tilemap 2D',category:'Rendering',description:'Grille de tuiles native avec pinceau, dimensions et collisions par cellule.',modes:['2d'],create:defaultTilemap2d},
 {id:'spriteAnimation2d',name:'Sprite Animation 2D',category:'Animation',description:'Animation d’une Sprite Sheet horizontale PNG, configurable dans Inspector.',modes:['2d'],create:defaultSpriteAnimation2d},
 {id:'spriteRenderer2d',name:'Sprite Renderer 2D',category:'Rendering',description:'Ordre de dessin, teinte RGB, opacité et Mask Interaction du sprite/rectangle 2D.',modes:['2d'],fieldLabels:{enabled:'Actif',sortingOrder:'Order in Layer',opacity:'Opacité',tint:'Teinte (Color)',maskInteraction:'Mask Interaction'},fieldOptions:{maskInteraction:spriteKit.maskInteractionOptions},create:()=>({enabled:true,sortingOrder:0,opacity:1,tint:'#ffffff',maskInteraction:'none'})},
 {id:'collider2d',name:'Collider 2D',category:'Physique',description:'Ancien collider 2D WarLike (rectangle, cercle ou capsule). Utilise Box, Circle ou Capsule Collider 2D.',modes:['2d'],legacy:true,create:defaultCollider2d},
 {id:'rigidbody2d',name:'Rigidbody 2D',category:'Physique',description:'Gravité, vitesse, rebond et friction.',modes:['2d'],create:defaultRigidbody2d},
 {id:'joint2d',name:'Articulation 2D',category:'Physique',description:'Ancienne articulation 2D WarLike. Utilise Distance Joint 2D ou Spring Joint 2D.',modes:['2d'],legacy:true,create:defaultJoint2d},
 {id:'effector2d',name:'Zone de forces 2D',category:'Physique',description:'Ancienne zone de forces WarLike. Utilise Area Effector 2D.',modes:['2d'],legacy:true,create:defaultEffector2d},
 {id:'uiCanvas',name:'UI Canvas · Overlay',category:'Interface du jeu',description:'Racine de l’interface de jeu, échelle responsive. Panels, textes, boutons et barres de progression sont rendus en Play et dans l’export Web.',create:defaultUiCanvas},
 {id:'uiRect',name:'UI RectTransform',category:'Interface du jeu',description:'Ancres, pivot, taille et position d’un objet UI rattaché au Canvas.',create:defaultUiRect},
 {id:'uiTextPro',name:'WarTextMesh · texte de l’interface',category:'Interface du jeu',description:'Texte net à toutes les tailles : dégradé, contour, ombre, lueur, souligné, espacement et texte riche. S’ajoute à un Text ou à un Button.',create:defaultUiTextPro},
 {id:'uiElement',name:'UI Element · Panel / Text / Button',category:'Interface du jeu',description:'Contrôle UI natif : texte, progression et signaux de bouton en Play et à l’export Web.',create:defaultUiElement},
 {id:'sceneCamera3d',name:'Camera · Scene (Main Camera)',category:'Caméra',description:'Caméra native de scène, priorités, projection perspective et modes fixe/suivi. Active en Game/Play et export.',modes:['3d'],create:defaultSceneCamera},
 {id:'camera2d',name:'Camera 2D · Scène',category:'Caméra',description:'Caméra orthographique 2D (comme Unity) : Size = demi-hauteur visible en unités du monde, identique quelle que soit la fenêtre ; suivi, décalage, zone morte, anticipation et limites du monde (comme Cinemachine).',modes:['2d'],
  fieldLabels:{enabled:'Camera active',priority:'Priorité',mode:'Mode',targetId:'Cible · ID (0 = joueur)',sizeMode:'Taille',orthographicSize:'Size · demi-hauteur visible (unités)',zoom:'Zoom (mode ancien)',followSharpness:'Réactivité du suivi',offsetX:'Décalage X',offsetY:'Décalage Y',pixelPerfect:'Arrondir la position (ancien Pixel Perfect)',deadZoneWidth:'Zone morte · largeur (0 = aucune)',deadZoneHeight:'Zone morte · hauteur (0 = aucune)',lookAheadX:'Anticipation X (devant le mouvement)',lookAheadY:'Anticipation Y',lookAheadSharpness:'Anticipation · réactivité',boundsEnabled:'Limites du monde (Confiner)',boundsMinX:'Limites · X minimum',boundsMinY:'Limites · Y minimum',boundsMaxX:'Limites · X maximum',boundsMaxY:'Limites · Y maximum',sortMode:'Tri des sprites',rtsPanSpeed:'Stratégie · vitesse de déplacement',rtsEdgeScroll:'Stratégie · défilement par les bords',rtsZoomMin:'Stratégie · zoom minimum',rtsZoomMax:'Stratégie · zoom maximum',rtsControls:'Stratégie · contrôles en Play',backgroundMode:'Mode arrière-plan',backgroundColor:'Couleur de fond / haut',backgroundBottomColor:'Couleur du bas',backgroundImage:'Image de fond',backgroundFit:'Ajustement de l’image'},
  fieldOptions:{backgroundFit:[['cover','Cover · remplir'],['contain','Contain · image entière'],['stretch','Stretch · étirer']],backgroundMode:[['legacy','Ancien · fond existant'],['solid','Solid Color'],['gradient','Gradient'],['image','Image'],['parallax','Parallax multicouche']],sizeMode:[['orthographic','Orthographic Size · comme Unity'],['legacyZoom','Zoom ancien · dépend de la fenêtre']],sortMode:[['default','Ordre de la scène (Y-sort sur une carte isométrique)'],['yAxis','Axe Y · vue du dessus (Y-sort)'],['sceneOrder','Ordre de la scène, toujours']]},
  create:defaultSceneCamera2d},
 {id:'pixelPerfectCamera2d',name:'Pixel Perfect Camera',category:'Caméra',description:'Unity · Pixel Perfect Camera : agrandissement entier depuis une Reference Resolution, Crop Frame, Grid Snapping et Upscale Render Texture. À placer sur la Camera 2D.',modes:['2d'],
  fieldLabels:{enabled:'Actif',assetsPPU:'Assets Pixels Per Unit',refResolutionX:'Reference Resolution X',refResolutionY:'Reference Resolution Y',cropFrame:'Crop Frame',gridSnapping:'Grid Snapping'},
  fieldOptions:{cropFrame:[['none','None'],['pillarbox','Pillarbox · bandes gauche/droite'],['letterbox','Letterbox · bandes haut/bas'],['windowbox','Windowbox · bandes partout'],['stretchFill','Stretch Fill · étirer']],gridSnapping:[['none','None'],['pixelSnapping','Pixel Snapping'],['upscaleRenderTexture','Upscale Render Texture']]},
  create:defaultPixelPerfectCamera2d},
 {id:'cameraRig',name:'Caméra de jeu',category:'Caméra',description:'Suivi fluide, distance, sensibilité et évitement des obstacles.',create:defaultCameraRig},
 {id:'inputActions',name:'Input Actions · Commandes',category:'Input',description:'Touches modulaires par joueur ou véhicule, profils enregistrés et exportables.',create:defaultInputActions},

 // Older WarLike components, kept for existing projects: no longer offered in Add Component (Unity's own replace them).
 {id:'collider3d',name:'Collider 3D',category:'Physique',description:'Ancien collider WarLike (boîte, capsule ou sphère). Utilise Box, Sphere ou Capsule Collider.',modes:['3d'],legacy:true,create:defaultCollider3d},
 {id:'joint3d',name:'Articulation 3D',category:'Physique',description:'Ancienne articulation WarLike. Utilise Hinge Joint, Fixed Joint ou Character Joint.',modes:['3d'],legacy:true,create:defaultJoint3d},
 {id:'characterController',name:'Character Controller',category:'Physique',description:'Unity · Physics : capsule déplacée par script (controller.Move, controller.SimpleMove) ; monte les marches et les pentes, glisse le long des murs, isGrounded.',modes:['3d'],fieldLabels:uphys.unityPhysicsLabels.characterController,createFor:object=>uphys.createUnityPhysicsComponent('characterController',object),create:()=>uphys.createUnityPhysicsComponent('characterController',null)},
 {id:'boxCollider',name:'Box Collider',category:'Physique',description:'Unity · Physics : boîte de collision (Center, Size en mètres ; 0 = taille de l’objet), Is Trigger, matériau.',modes:['3d'],fieldLabels:uphys.unityPhysicsLabels.boxCollider,create:uphys.defaultBoxCollider},
 {id:'sphereCollider',name:'Sphere Collider',category:'Physique',description:'Unity · Physics : sphère de collision (Center, Radius), Is Trigger, matériau.',modes:['3d'],fieldLabels:uphys.unityPhysicsLabels.sphereCollider,create:uphys.defaultSphereCollider},
 {id:'capsuleCollider',name:'Capsule Collider',category:'Physique',description:'Unity · Physics : capsule de collision (Center, Radius, Height, Direction X/Y/Z), Is Trigger, matériau.',modes:['3d'],fieldLabels:uphys.unityPhysicsLabels.capsuleCollider,fieldOptions:uphys.unityPhysicsOptions.capsuleCollider,create:uphys.defaultCapsuleCollider},
 {id:'meshCollider',name:'Mesh Collider',category:'Physique',description:'Unity · Physics : collision sur les triangles du modèle GLB ; Convex pour un corps dynamique ou un trigger.',modes:['3d'],fieldLabels:uphys.unityPhysicsLabels.meshCollider,create:uphys.defaultMeshCollider},
 {id:'wheelCollider',name:'Wheel Collider',category:'Physique',description:'Unity · Physics : roue à suspension d’un véhicule (enfant d’un Rigidbody) ; Motor Torque, Brake Torque, Steer Angle.',modes:['3d'],fieldLabels:uphys.unityPhysicsLabels.wheelCollider,create:uphys.defaultWheelCollider},
 {id:'terrainCollider',name:'Terrain Collider',category:'Physique',description:'Unity · Physics : collision exacte du terrain (heightfield) ; désactivé, le terrain ne bloque plus rien.',modes:['3d'],fieldLabels:uphys.unityPhysicsLabels.terrainCollider,create:uphys.defaultTerrainCollider},
 {id:'hingeJoint3d',name:'Hinge Joint',category:'Physique',description:'Unity · Physics : charnière autour d’un axe (porte, roue) avec limites, moteur ou ressort ; Connected Body vide = le monde.',modes:['3d'],fieldLabels:uphys.unityPhysicsLabels.hingeJoint3d,create:uphys.defaultHingeJoint3d},
 {id:'fixedJoint3d',name:'Fixed Joint',category:'Physique',description:'Unity · Physics : soude deux corps (ou un corps au monde) sans aucun mouvement relatif.',modes:['3d'],fieldLabels:uphys.unityPhysicsLabels.fixedJoint3d,create:uphys.defaultFixedJoint3d},
 {id:'articulationBody',name:'Articulation Body',category:'Physique',description:'Unity · Physics : chaîne articulée exacte le long de la hiérarchie (bras robot, ragdoll) ; joint fixe, glissière, pivot ou rotule, limites et drive.',modes:['3d'],fieldLabels:uphys.unityPhysicsLabels.articulationBody,fieldOptions:uphys.unityPhysicsOptions.articulationBody,create:uphys.defaultArticulationBody},
 {id:'cloth',name:'Cloth',category:'Physique',description:'Unity · Physics : tissu simulé (drapeau, rideau, cape) sur la surface de l’objet ; raideur, gravité, vent et collisions avec les Sphere et Capsule Colliders.',modes:['3d'],fieldLabels:uphys.unityPhysicsLabels.cloth,fieldOptions:uphys.unityPhysicsOptions.cloth,create:uphys.defaultCloth},
 {id:'rigidbody3d',name:'Rigidbody 3D',category:'Physique',description:'Masse, gravité, friction et rebond.',modes:['3d'],create:defaultRigidbody3d},
 {id:'environmentProbe3d',name:'Zone de réflexion HDR 3D',category:'Rendu',description:'Zone locale de teinte et intensité du HDRI global (pas encore une capture de cubemap locale).',modes:['3d'],create:defaultEnvironmentProbe3d},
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
 // SOCKET.CATALOG.01 — the two attachments are ordinary components: added from Add Component, absent from an object
 // that does not have one. Their data (`socket3d`, `socket2d`) and their dedicated Inspector sections are unchanged.
 {id:'socket3d',name:'Bone Socket',category:'Animation',description:'Attache cet objet à un os ou à un socket d’un personnage GLB riggé : arme dans la main, casque sur la tête. La position suit l’Animator.',modes:['3d'],create:()=>({enabled:true,targetId:null,bone:'',offset:[0,0,0],followRotation:true})},
 {id:'socket2d',name:'Sprite Socket 2D',category:'Animation',description:'Attache cet objet à un point animé (main, tête, buste…) de la feuille de sprites d’un autre objet.',modes:['2d'],create:()=>({enabled:true,targetId:null,socket:'',offset:[0,0],rotationOffset:0,followRotation:true}),
  // A Light 2D shines along its up axis: attached to a hand it needs a quarter turn, as the Inspector always set it.
  createFor:object=>({enabled:true,targetId:null,socket:'',offset:[0,0],rotationOffset:object?.light2d?90:0,followRotation:true})},
 {id:'splineAnimate',name:'Spline Animate',category:'Animation',description:'Unity · Splines : déplace l’objet le long d’un chemin de points (voitures, avions, hélicoptères, caméra sur rail) ; démarrage au signal, signal d’arrivée.',modes:['3d'],fieldLabels:cineLabels.splineAnimate,fieldOptions:cineOptions.splineAnimate,create:defaultSplineAnimate},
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
 {id:'boxCollider2d',name:'Box Collider 2D',category:'Physique',description:'Unity · Physics 2D : rectangle de collision (Size, Offset, Edge Radius pour arrondir les coins). Is Trigger le rend traversable.',modes:['2d'],fieldLabels:uphys2d.unityPhysics2dLabels.boxCollider2d,create:uphys2d.defaultBoxCollider2d},
 {id:'circleCollider2d',name:'Circle Collider 2D',category:'Physique',description:'Unity · Physics 2D : cercle de collision (Radius, Offset).',modes:['2d'],fieldLabels:uphys2d.unityPhysics2dLabels.circleCollider2d,create:uphys2d.defaultCircleCollider2d},
 {id:'capsuleCollider2d',name:'Capsule Collider 2D',category:'Physique',description:'Unity · Physics 2D : capsule verticale ou horizontale (Size, Direction) : personnages sans accroche aux coins.',modes:['2d'],fieldLabels:uphys2d.unityPhysics2dLabels.capsuleCollider2d,fieldOptions:uphys2d.unityPhysics2dOptions.capsuleCollider2d,create:uphys2d.defaultCapsuleCollider2d},
 {id:'compositeCollider2d',name:'Composite Collider 2D',category:'Physique',description:'Unity · Physics 2D : fusionne les colliders « Used By Composite » de l’objet et de ses enfants (et les tuiles du Tilemap Collider 2D) en une seule forme, pleine (Polygons) ou en contours (Outlines). Ajoute un Rigidbody 2D statique.',modes:['2d'],fieldLabels:uphys2d.unityPhysics2dLabels.compositeCollider2d,fieldOptions:uphys2d.unityPhysics2dOptions.compositeCollider2d,create:uphys2d.defaultCompositeCollider2d},
 {id:'customCollider2d',name:'Custom Collider 2D',category:'Physique',description:'Unity · Physics 2D : formes libres décrites dans Shapes (box, circle, polygon, edges), en px depuis le coin de l’objet.',modes:['2d'],fieldLabels:uphys2d.unityPhysics2dLabels.customCollider2d,create:uphys2d.defaultCustomCollider2d},
 {id:'tilemapCollider2d',name:'Tilemap Collider 2D',category:'Physique',description:'Unity · Physics 2D : un collider par tuile pleine du Tilemap ; Used By Composite les fusionne avec un Composite Collider 2D.',modes:['2d'],fieldLabels:uphys2d.unityPhysics2dLabels.tilemapCollider2d,create:uphys2d.defaultTilemapCollider2d},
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
 {id:'navMeshAgent',name:'Nav Mesh Agent',category:'Navigation',description:'Unity · Navigation : un script appelle agent.SetDestination(point) et l’objet y marche en contournant les obstacles (Speed, Acceleration, Stopping Distance, Auto Braking).',fieldLabels:navMeshAgentLabels,fieldOptions:{travelMode:[['land','Terrestre'],['amphibious','Amphibie'],['aquatic','Aquatique']]},create:defaultNavMeshAgent},
 {id:'waraiAgent',name:'WarAI Agent',category:'Navigation',description:'WarAI · Perception, mémoire et décision pendant Play : perçoit les unités des autres factions en ligne de vue, choisit Tenir / Engager / Couvert / Replier / Regrouper par utilité, tire à vue dégagée et se déplace via le Nav Mesh Agent du même objet. Escouade : rôles chef/assaut/soutien/tireur, contacts partagés par radio, tir concentré, cohésion sur le chef, succession du chef. Suppression : monte sous le feu, ralentit le tir, pousse au couvert. Formation d’escouade ligne/colonne/coin/grille ancrée sur le chef, couloir de tir : jamais de tir à travers un allié. Patrouille sur points Inspector, secours des blessés d’escouade, dispersion de tir réaliste. Pilotable en WarScript via WarAI.* et en WarNode (groupe WarAI). Même code pour toutes les factions, aucun avantage. Faction/escouade vides = lues sur RTSUnitIdentity.',fieldLabels:warAIAgentLabels,fieldOptions:warAIAgentOptions,create:defaultWarAIAgent},
 {id:'navMeshSurface',name:'Nav Mesh Surface',category:'Navigation',description:'Unity · Navigation : zone marchable ; hors des surfaces, les agents IA ne passent pas.',fieldLabels:misc.miscComponentLabels.navMeshSurface,fieldOptions:misc.miscComponentOptions.navMeshSurface,create:misc.defaultNavMeshSurface},
 {id:'navMeshLink',name:'Nav Mesh Link',category:'Navigation',description:'Unity · Navigation : passage entre deux points (saut, échelle, téléporteur) utilisé quand aucun chemin au sol n’existe.',fieldLabels:misc.miscComponentLabels.navMeshLink,fieldOptions:misc.miscComponentOptions.navMeshLink,create:misc.defaultNavMeshLink},
 {id:'lodGroup',name:'LOD Group',category:'Rendu',description:'Unity · Rendering : masque l’objet quand il devient trop petit à l’écran (Culled), en Play.',modes:['3d'],fieldLabels:misc.miscComponentLabels.lodGroup,fieldOptions:misc.miscComponentOptions.lodGroup,create:misc.defaultLodGroup},
 {id:'billboard',name:'Billboard',category:'Rendu',description:'Unity · Rendering : l’objet fait toujours face à la caméra (arbres, panneaux, sprites en 3D).',modes:['3d'],fieldLabels:misc.miscComponentLabels.billboard,fieldOptions:misc.miscComponentOptions.billboard,create:misc.defaultBillboard},
 {id:'placementFootprint',name:'Placement Footprint',category:'Navigation',description:'Placement : surface au sol occupée par l’objet, indépendante de sa taille visuelle (rectangle, losange, cercle, polygone). Utilisée par le test de chevauchement (pinceau, Placement.CanPlace, aperçu de placement) et le tracé au sol.',fieldLabels:footprint.placementFootprintLabels,fieldOptions:footprint.placementFootprintOptions,create:footprint.defaultPlacementFootprint},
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
];
// Extension registration rejects built-in IDs and preserves existing scene fields unchanged.
export const registerWarLikeComponent=(/** @type {any} */spec,/** @type {any} */source=null)=>registerComponentManifest(spec,{builtinIds:webComponentDefinitions.map(d=>d.id),source});
// Stable Inspector metadata: classification never depends on translated display names.
export const inspectorCoreComponentIds=new Set(['collider2d','rigidbody2d','joint2d','effector2d','collider3d','rigidbody3d','joint3d','cameraRig']);
export function inspectorComponentGroup(id){return inspectorCoreComponentIds.has(id)?(id==='cameraRig'?'render':'physics'):'extension'}
export const componentDependencies=Object.freeze({
 // Rigidbody 2D may legitimately run without a Collider 2D.
 collider2d:['joint2d','effector2d'],
 rigidbody2d:['joint2d','constantForce2d','compositeCollider2d'],
 tilemap2d:['tilemapCollider2d'],
 collider3d:['rigidbody3d','joint3d'],
 rigidbody3d:['joint3d','constantForce','hingeJoint3d','fixedJoint3d'],
 navMeshAgent:['waraiAgent']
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
 object[id]=definition.createFor?definition.createFor(object):definition.create();
 // A plugin component remembers its pack: if the pack is missing later, the Inspector names it (data kept).
 if(definition.source)object.pluginComponents={...(object.pluginComponents&&typeof object.pluginComponents==='object'?object.pluginComponents:{}),[id]:{pack:definition.source.pack,version:definition.source.version}};
 if(id==='collider2d')object.collision2d=true;
 // A body needs a collider: Unity's Box Collider, unless the object already has one (old Collider 3D included).
 const ensureCollider3d=()=>{if(!object.collider3d&&!uphys.hasUnityCollider3d(object))object.boxCollider=uphys.defaultBoxCollider();object.collision3d=true};
 if(['rigidbody3d','joint3d','hingeJoint3d','fixedJoint3d'].includes(id)){ensureCollider3d();if(id!=='rigidbody3d')object.rigidbody3d??={...defaultRigidbody3d(),lockRotations:false}}
 if(['boxCollider','sphereCollider','capsuleCollider','meshCollider','characterController','articulationBody'].includes(id)){object.collision3d=true;if(id==='articulationBody')ensureCollider3d()}
 // 2D: Unity's Box Collider 2D, unless the object already has a 2D collider (old Collider 2D included).
 const ensureCollider2d=(trigger=false)=>{if(!uphys2d.hasCollider2dComponent(object))object.boxCollider2d={...uphys2d.defaultBoxCollider2d(),isTrigger:trigger};object.collision2d=true};
 if(id==='constantForce'){ensureCollider3d();object.rigidbody3d??={...defaultRigidbody3d(),lockRotations:false}}if(id==='constantForce2d'){ensureCollider2d();object.rigidbody2d??=defaultRigidbody2d()}
 if(id==='collider3d')object.collision3d=true;if(['rigidbody2d','joint2d'].includes(id))ensureCollider2d();if(id==='joint2d')object.rigidbody2d??=defaultRigidbody2d();if(id==='effector2d')ensureCollider2d(true);
 if(uphys2d.unityPhysics2dComponentIds.includes(id))object.collision2d=true;
 // Composite Collider 2D needs a Rigidbody 2D (Unity adds one); static, the usual choice for level geometry.
 if(id==='compositeCollider2d')object.rigidbody2d??={...defaultRigidbody2d(),bodyType:'static'};
 // Tilemap Collider 2D requires the Tilemap it collides with.
 if(id==='tilemapCollider2d')object.tilemap2d??=defaultTilemap2d();
 return true;
}
// "Réinitialiser" restores default values without breaking the components that
// depend on this one: same invariants as addObjectComponent.
function reconcileResetComponent(object,id){
 if(id==='rigidbody3d'&&object.rigidbody3d&&(object.joint3d||object.constantForce))object.rigidbody3d.lockRotations=false;
}
export function resetObjectComponent(object,id){const definition=[...webComponentDefinitions,...registeredComponentChoices('2d'),...registeredComponentChoices('3d')].find(d=>d.id===id);if(!definition||!hasObjectComponent(object,id))return false;const previous=object[id];object[id]=definition.create();reconcileResetComponent(object,id,previous);return true}
/** Removes the pack record of a plugin component (the component left the object). */
export function forgetPluginComponent(object,id){if(!object?.pluginComponents||typeof object.pluginComponents!=='object')return;delete object.pluginComponents[id];if(!Object.keys(object.pluginComponents).length)delete object.pluginComponents}
export function removeObjectComponent(object,id){if(![...webComponentDefinitions,...registeredComponentChoices('2d'),...registeredComponentChoices('3d')].some(d=>d.id===id)||!hasObjectComponent(object,id)||componentRemovalBlockers(object,id).length)return false;delete object[id];forgetPluginComponent(object,id);if(id==='collider2d')object.collision2d=false;
 // Removing the last Unity 2D collider leaves the object without collision (not solid by its sprite).
 if(uphys2d.unityPhysics2dComponentIds.includes(id)&&!uphys2d.hasCollider2dComponent(object))object.collision2d=false;if(id==='collider3d')object.collision3d=false;if(id==='superhero')delete object.heroState;if(id==='survival')delete object.survivalState;return true}
export {webComponentKinds as webDataComponentKinds} from './runtime-capabilities.js';
export function inspectorComponentRank(title){
 if(title==='Transform')return 0;
 if(/Renderer|Material|Sprite/.test(title))return 10;
 if(/Animator/.test(title))return 15;
 if(/Collider|Rigidbody|Collision|Articulation/.test(title))return 20;
 if(/Controller/.test(title))return 30;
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
