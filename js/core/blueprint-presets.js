import {newSequence} from './logic-sequences.js';

// Both workspace types store the same sequence data; geometry is expressed
// in editor-plane coordinates (X/Y in 2D, ground X/Z in the 3D workspace).
const legacyBlueprintPresets=[
 {id:'pressure-plate-enter',label:'Plaque · Entrée du joueur',category:'Mécanismes reliés',modes:['2d','3d'],description:'Sur une plaque : émet mechanism:open à chaque entrée. Ajouter aussi Plaque · Sortie sur le même objet.',create:()=>({...newSequence(),event:'enter',radius:80,once:false,instructions:[{type:'emitSignal',value:'mechanism:open'}]})},
 {id:'pressure-plate-exit',label:'Plaque · Sortie du joueur',category:'Mécanismes reliés',modes:['2d','3d'],description:'Sur la même plaque : émet mechanism:close quand le joueur quitte la zone.',create:()=>({...newSequence(),event:'exit',radius:80,once:false,instructions:[{type:'emitSignal',value:'mechanism:close'}]})},
 {id:'mechanism-door-open',label:'Porte · Ouvrir par signal',category:'Mécanismes reliés',modes:['2d','3d'],description:'Sur une porte : reçoit mechanism:open, désactive sa collision et la masque. Conserver son signal avec celui de la plaque.',create:()=>({...newSequence(),event:'signal',signal:'mechanism:open',once:false,instructions:[{type:'setCollision',value:false},{type:'setVisibility',value:false}]})},
 {id:'mechanism-door-close',label:'Porte · Fermer par signal',category:'Mécanismes reliés',modes:['2d','3d'],description:'Sur la même porte : reçoit mechanism:close, rétablit visibilité et collision. Prévoir un emplacement de porte hors de la plaque.',create:()=>({...newSequence(),event:'signal',signal:'mechanism:close',once:false,instructions:[{type:'setVisibility',value:true},{type:'setCollision',value:true}]})},
  {id:'interact',label:'Interagir',modes:['2d','3d'],description:'Touche E près de l’objet',create:()=>({...newSequence(),event:'interact',radius:110,instructions:[{type:'message',value:'Interaction WarLike !'}]})},
 {id:'trigger',label:'Zone de détection',modes:['2d','3d'],description:'Déclenché à l’entrée dans une zone',create:()=>({...newSequence(),event:'enter',radius:140,instructions:[{type:'message',value:'Zone détectée !'},{type:'setColor',value:'#e0af55'}]})},
 {id:'timer',label:'Événement temporisé',modes:['2d','3d'],description:'Attendre puis envoyer un signal',create:()=>({...newSequence(),event:'start',once:true,instructions:[{type:'wait',value:2},{type:'emitSignal',value:'warlike:ready'}]})},
 {id:'door',label:'Porte à condition',modes:['2d','3d'],description:'IF variable hasKey, ELSE message',create:()=>({...newSequence(),event:'interact',once:false,conditions:[],branches:[{conditions:[{type:'variable',key:'hasKey',operator:'==',value:1}],instructions:[{type:'message',value:'Porte ouverte !'},{type:'enableObject',value:false}]}],elseInstructions:[{type:'message',value:'Porte verrouillée'}]})},
 {id:'moving2d',label:'Déplacement 2D',modes:['2d'],description:'Déplacer l’objet horizontalement',create:()=>({...newSequence(),event:'interval',interval:.5,instructions:[{type:'moveObject',x:12,y:0}]})},
 {id:'moving3d',label:'Déplacement au sol 3D',modes:['3d'],description:'Déplacer l’objet sur X/Z',create:()=>({...newSequence(),event:'interval',interval:.5,instructions:[{type:'moveObject',x:12,y:0}]})}
,
  {id:'checkpoint',label:'Checkpoint',category:'Gameplay',modes:['2d','3d'],description:'Marque un point de passage lors de l’entrée dans la zone',create:()=>({...newSequence(),event:'enter',radius:110,once:true,instructions:[{type:'setVariable',key:'checkpointReached',value:1},{type:'message',value:'Checkpoint atteint'}]})},
   {id:'alarm',label:'Alarme et signal',category:'Événements',modes:['2d','3d'],description:'Émet un signal réutilisable par un autre Blueprint',create:()=>({...newSequence(),event:'interact',radius:100,instructions:[{type:'emitSignal',value:'alarm'},{type:'message',value:'Alarme déclenchée'}]})},
 {id:'receiver',label:'Réception de signal',category:'Événements',modes:['2d','3d'],description:'Réagit au signal alarm',create:()=>({...newSequence(),event:'signal',signal:'alarm',instructions:[{type:'setColor',value:'#e05c5c'},{type:'message',value:'Signal reçu'}]})},
   {id:'cinematic',label:'Scène temporisée',category:'Événements',modes:['2d','3d'],description:'Messages et attentes pour créer une séquence narrative',create:()=>({...newSequence(),event:'start',once:true,instructions:[{type:'message',value:'Séquence commencée'},{type:'wait',value:2},{type:'message',value:'Séquence terminée'}]})},
 {id:'platform2d',label:'Plateforme mobile 2D',category:'Mouvement',modes:['2d'],description:'Déplace progressivement une plateforme 2D',create:()=>({...newSequence(),event:'interval',interval:.5,instructions:[{type:'moveObject',x:16,y:0}]})},
 {id:'platform3d',label:'Plateforme mobile 3D',category:'Mouvement',modes:['3d'],description:'Déplace une plateforme sur le plan au sol X/Z',create:()=>({...newSequence(),event:'interval',interval:.5,instructions:[{type:'moveObject',x:16,y:0}]})}
,
 {id:'horror-whisper',label:'Murmure inquiétant',category:'Horreur',modes:['2d','3d'],description:'Message inquiétant lorsque le joueur entre dans la zone',create:()=>({...newSequence(),event:'enter',radius:170,once:true,instructions:[{type:'message',value:'Tu as entendu ça ?'},{type:'wait',value:1.5},{type:'message',value:'Il y a quelqu’un derrière toi...'}]})},
 {id:'horror-jumpscare',label:'Sursaut / Jumpscare',category:'Horreur',modes:['2d','3d'],description:'Alerte soudaine et signal pour synchroniser les effets',create:()=>({...newSequence(),event:'enter',radius:95,once:true,instructions:[{type:'emitSignal',value:'horror:jumpscare'},{type:'setColor',value:'#d63232'},{type:'message',value:'FUYEZ !'}]})},
 {id:'horror-flicker',label:'Lumière instable',category:'Horreur',modes:['2d','3d'],description:'Alterner la couleur d’un objet sous forme de signal visuel',create:()=>({...newSequence(),event:'interval',interval:.65,instructions:[{type:'setColor',value:'#631f28'},{type:'wait',value:.2},{type:'setColor',value:'#b1a899'}]})},
  {id:'horror-locked',label:'Porte verrouillée',category:'Horreur',modes:['2d','3d'],description:'Verrou exigeant la variable keyFound',create:()=>({...newSequence(),event:'interact',radius:100,branches:[{conditions:[{type:'variable',key:'keyFound',operator:'==',value:1}],instructions:[{type:'message',value:'La serrure cède...'},{type:'enableObject',value:false}]}],elseInstructions:[{type:'message',value:'Fermée. Il me faut une clé.'}]})},
 ,
  {id:'horror-hide',label:'Cachette',category:'Horreur',modes:['2d','3d'],description:'Point d’interaction signalant une cachette et la furtivité',create:()=>({...newSequence(),event:'interact',radius:85,instructions:[{type:'emitSignal',value:'horror:hide'},{type:'message',value:'Accroupis-toi pour réduire le bruit.'}]})},
 {id:'horror-sound',label:'Alerte sonore',category:'Horreur',modes:['2d','3d'],description:'Déclenche un signal pour les sources audio du projet',create:()=>({...newSequence(),event:'enter',radius:110,once:true,instructions:[{type:'emitSignal',value:'horror:sound'},{type:'message',value:'Un bruit résonne au loin...'}]})}
,
 {id:"genre-wanted",label:"Indice de recherche",category:"Monde ouvert",modes:['2d','3d'],description:"Augmente la pression de recherche après interaction",create:()=>({...newSequence(),event:"interact",radius:150,once:true,instructions:[{"type":"addVariable","key":"wantedLevel","value":1},{"type":"emitSignal","value":"world:wanted"},{"type":"message","value":"Avis de recherche augmenté"}]})},
 {id:"genre-police",label:"Alerte police",category:"Monde ouvert",modes:['2d','3d'],description:"Détecte un signal de crime et active une poursuite",create:()=>({...newSequence(),event:"signal",signal:'world:wanted',radius:150,once:false,instructions:[{"type":"setBehavior","value":"chase"},{"type":"setAnimation","value":"run"},{"type":"message","value":"Patrouille alertée"}]})},
 {id:"genre-shop",label:"Commerce",category:"Monde ouvert",modes:['2d','3d'],description:"Achat par interaction avec variable argent",create:()=>({...newSequence(),event:"interact",radius:150,once:true,instructions:[{"type":"addVariable","key":"money","value":-20},{"type":"giveItem","key":"supplies","value":1},{"type":"message","value":"Provisions achetées"}]})},
 {id:"genre-mission",label:"Début de mission",category:"Monde ouvert",modes:['2d','3d'],description:"Déclenche une mission et annonce un objectif",create:()=>({...newSequence(),event:"interact",radius:150,once:true,instructions:[{"type":"setVariable","key":"missionActive","value":1},{"type":"emitSignal","value":"world:mission-start"},{"type":"message","value":"Nouvelle mission : rejoins le point de rendez-vous"}]})},
 {id:"genre-reputation",label:"Réputation",category:"Western",modes:['2d','3d'],description:"Augmente l'honneur après une bonne action",create:()=>({...newSequence(),event:"interact",radius:150,once:true,instructions:[{"type":"addVariable","key":"honor","value":1},{"type":"message","value":"Honneur +1"}]})},
 {id:"genre-horse",label:"Monture",category:"Western",modes:['2d','3d'],description:"Annonce une interaction avec une monture",create:()=>({...newSequence(),event:"interact",radius:150,once:true,instructions:[{"type":"emitSignal","value":"western:mount"},{"type":"message","value":"Monture appelée"}]})},
 {id:"genre-bounty",label:"Prime",category:"Western",modes:['2d','3d'],description:"Déclenche une chasse à la prime",create:()=>({...newSequence(),event:"interact",radius:150,once:true,instructions:[{"type":"setVariable","key":"bountyActive","value":1},{"type":"emitSignal","value":"western:bounty"},{"type":"message","value":"Contrat de prime accepté"}]})},
 {id:"genre-camp",label:"Campement",category:"Survie",modes:['2d','3d'],description:"Point de repos, soin et ravitaillement",create:()=>({...newSequence(),event:"interact",radius:150,once:true,instructions:[{"type":"healObject","targetRole":"player","value":25},{"type":"giveItem","key":"supplies","value":1},{"type":"message","value":"Campement sécurisé"}]})},
 {id:"genre-infected",label:"Infecté poursuivant",category:"Survie",modes:['2d','3d'],description:"Active la poursuite d'un infecté",create:()=>({...newSequence(),event:"enter",radius:150,once:false,instructions:[{"type":"setBehavior","value":"chase"},{"type":"setAnimation","value":"run"},{"type":"emitSignal","value":"survival:infected"}]})},
 {id:"genre-horde",label:"Alerte horde",category:"Survie",modes:['2d','3d'],description:"Signal de horde à relier à un gestionnaire d'ennemis",create:()=>({...newSequence(),event:"enter",radius:150,once:false,instructions:[{"type":"emitSignal","value":"survival:horde"},{"type":"message","value":"Une horde approche !"}]})},
 {id:"genre-fuel",label:"Carburant",category:"Survie",modes:['2d','3d'],description:"Ramasse une réserve de carburant",create:()=>({...newSequence(),event:"interact",radius:150,once:true,instructions:[{"type":"giveItem","key":"fuel","value":1},{"type":"message","value":"Carburant récupéré"}]})},
 {id:"genre-scavenge",label:"Fouille",category:"Survie",modes:['2d','3d'],description:"Récupère du matériel en explorant",create:()=>({...newSequence(),event:"interact",radius:150,once:true,instructions:[{"type":"giveItem","key":"scrap","value":2},{"type":"message","value":"Matériaux trouvés"}]})},
 {id:"genre-radio",label:"Radio de mission",category:"Monde ouvert",modes:['2d','3d'],description:"Message et signal radio",create:()=>({...newSequence(),event:"signal",signal:'world:wanted',radius:150,once:false,instructions:[{"type":"message","value":"Message radio reçu"},{"type":"emitSignal","value":"world:radio-ack"}]})},
 {id:"genre-ambush",label:"Embuscade",category:"Western",modes:['2d','3d'],description:"Déclenche alerte et ennemis agressifs",create:()=>({...newSequence(),event:"enter",radius:150,once:false,instructions:[{"type":"emitSignal","value":"western:ambush"},{"type":"message","value":"Embuscade !"}]})}
,
 {id:'fps-combat-zone',label:'FPS · Zone de combat',category:'FPS / TPS',modes:['3d'],description:'Détection du joueur, signal tactique et alerte',create:()=>({...newSequence(),event:'enter',radius:210,once:true,instructions:[{type:'emitSignal',value:'fps:combat'},{type:'message',value:'Contacts ennemis !'}]})},
 {id:'tps-cover',label:'TPS · Couverture',category:'FPS / TPS',modes:['3d'],description:'Signale une zone de couverture',create:()=>({...newSequence(),event:'interact',radius:90,instructions:[{type:'setVariable',key:'playerInCover',value:1},{type:'emitSignal',value:'tps:cover'},{type:'message',value:'Couverture activée'}]})},
 {id:'rts-capture',label:'RTS · Capture de zone',category:'RTS',modes:['2d','3d'],description:'Entrée dans un point stratégique, variable et signal',create:()=>({...newSequence(),event:'enter',radius:135,once:true,instructions:[{type:'addVariable',key:'rtsCapturedPoints',value:1},{type:'emitSignal',value:'rts:capture'},{type:'message',value:'Position capturée'}]})},
 {id:'rts-base-alert',label:'RTS · Alerte base',category:'RTS',modes:['2d','3d'],description:'Alerte quand un ennemi entre dans le périmètre',create:()=>({...newSequence(),event:'enter',radius:240,instructions:[{type:'emitSignal',value:'rts:base-alert'},{type:'message',value:'Alerte : intrusion !'}]})},
 {id:'adventure-objective',label:'Aventure · Objectif',category:'Action / Aventure',modes:['2d','3d'],description:'Valide un objectif et déclenche la suite',create:()=>({...newSequence(),event:'interact',radius:100,once:true,instructions:[{type:'addVariable',key:'objectivesDone',value:1},{type:'emitSignal',value:'adventure:objective'},{type:'message',value:'Objectif accompli'}]})},
 {id:'action-arena',label:'Action · Déclencheur arène',category:'Action / Aventure',modes:['2d','3d'],description:'Signale l’entrée dans une zone de combat',create:()=>({...newSequence(),event:'enter',radius:160,once:true,instructions:[{type:'emitSignal',value:'action:arena-enter'},{type:'message',value:'Combat engagé'}]})},
 {id:'race-start-line',label:'Course · Départ',category:'Course / Sport',modes:['2d','3d'],description:'Initialise le chronomètre logique et les passages',create:()=>({...newSequence(),event:'enter',radius:120,once:true,instructions:[{type:'setVariable',key:'raceStarted',value:1},{type:'setVariable',key:'raceFinished',value:0},{type:'setVariable',key:'raceElapsed',value:0},{type:'setVariable',key:'raceCheckpoint',value:0},{type:'emitSignal',value:'race:start'},{type:'message',value:'GO !'}]})},
 {id:'race-gate',label:'Course · Checkpoint',category:'Course / Sport',modes:['2d','3d'],description:'Compte un passage après le départ',create:()=>({...newSequence(),event:'enter',radius:125,branches:[{conditions:[{type:'variable',key:'raceStarted',operator:'==',value:1}],instructions:[{type:'addVariable',key:'raceCheckpoint',value:1},{type:'emitSignal',value:'race:checkpoint'},{type:'message',value:'Checkpoint !'}]}]})},
 {id:'race-finish-line',label:'Course · Ligne d’arrivée',category:'Course / Sport',modes:['2d','3d'],description:'Arrivée conditionnelle après au moins un checkpoint',create:()=>({...newSequence(),event:'enter',radius:125,once:false,branches:[{conditions:[{type:'variable',key:'raceCheckpoint',operator:'>=',value:1}],instructions:[{type:'setVariable',key:'raceFinished',value:1},{type:'emitSignal',value:'race:finish'},{type:'message',value:'Arrivée !'}]}],elseInstructions:[{type:'message',value:'Checkpoint manquant'}]})}

,
 {id:'rp-dialogue',label:'RP · Dialogue et réputation',category:'RP / Roleplay',modes:['2d','3d'],description:'Interagir avec un citoyen pour augmenter sa réputation',create:()=>({...newSequence(),event:'interact',radius:140,instructions:[{type:'addVariable',key:'reputation',value:1},{type:'emitSignal',value:'rp:dialogue'},{type:'message',value:'Bienvenue ! Réputation +1'}]})},
 {id:'rp-job',label:'RP · Métier rémunéré',category:'RP / Roleplay',modes:['2d','3d'],description:'Effectuer une tâche pour gagner de l’argent',create:()=>({...newSequence(),event:'interact',radius:130,instructions:[{type:'addVariable',key:'money',value:20},{type:'message',value:'Salaire reçu : +20 crédits'}]})},
 {id:'sim-production',label:'Simulation · Production',category:'Simulation',modes:['2d','3d'],description:'Lancer une opération de production',create:()=>({...newSequence(),event:'interact',radius:125,instructions:[{type:'addVariable',key:'materials',value:2},{type:'emitSignal',value:'sim:production'},{type:'message',value:'Production : +2 matériaux'}]})},
 {id:'sim-order',label:'Simulation · Livraison',category:'Simulation',modes:['2d','3d'],description:'Livrer une commande et gagner des crédits',create:()=>({...newSequence(),event:'interact',radius:130,instructions:[{type:'addVariable',key:'money',value:25},{type:'message',value:'Livraison terminée : +25 crédits'}]})},
 {id:'rpg-quest',label:'RPG · Quête',category:'RPG',modes:['2d','3d'],description:'Activer une quête sur une interaction',create:()=>({...newSequence(),event:'interact',radius:135,once:true,instructions:[{type:'setVariable',key:'questActive',value:1},{type:'emitSignal',value:'rpg:quest'},{type:'message',value:'Quête activée !'}]})},
 {id:'rpg-xp',label:'RPG · Gain XP',category:'RPG',modes:['2d','3d'],description:'Attribuer de l’expérience à la fin d’une tâche',create:()=>({...newSequence(),event:'interact',radius:125,once:true,instructions:[{type:'addVariable',key:'experience',value:50},{type:'emitSignal',value:'rpg:xp'},{type:'message',value:'+50 XP'}]})},
 {id:'4x-explore',label:'4X · Explorer',category:'Stratégie 4X',modes:['2d','3d'],description:'Révéler une zone abstraite et ajouter de la science',create:()=>({...newSequence(),event:'interact',radius:140,instructions:[{type:'addVariable',key:'science',value:2},{type:'emitSignal',value:'4x:explore'},{type:'message',value:'Exploration effectuée'}]})},
 {id:'4x-expand',label:'4X · Coloniser',category:'Stratégie 4X',modes:['2d','3d'],description:'Créer un nouveau territoire via variable de faction',create:()=>({...newSequence(),event:'interact',radius:140,instructions:[{type:'addVariable',key:'territory',value:1},{type:'emitSignal',value:'4x:expand'},{type:'message',value:'Territoire étendu'}]})},
 {id:'4x-conquer',label:'4X · Conquête',category:'Stratégie 4X',modes:['2d','3d'],description:'Conquiert un territoire seulement si une armée est disponible',create:()=>({...newSequence(),event:'interact',radius:140,once:true,branches:[{conditions:[{type:'variable',key:'army',operator:'>=',value:1}],instructions:[{type:'addVariable',key:'army',value:-1},{type:'addVariable',key:'territory',value:1},{type:'emitSignal',value:'4x:conquer'},{type:'message',value:'Territoire conquis'}]}],elseInstructions:[{type:'message',value:'Il faut une armée pour attaquer'}]})},
 {id:'4x-end-turn',label:'4X · Fin de tour',category:'Stratégie 4X',modes:['2d','3d'],description:'Avancer le tour et produire les ressources de base',create:()=>({...newSequence(),event:'interact',radius:140,instructions:[{type:'addVariable',key:'turn',value:1},{type:'addVariable',key:'food',value:3},{type:'addVariable',key:'industry',value:2},{type:'addVariable',key:'science',value:1},{type:'emitSignal',value:'4x:turn'},{type:'message',value:'Nouveau tour'}]})},
 {id:'survival-init',label:'Survival · Initialiser',category:'Survival',modes:['2d','3d'],description:'Initialise faim, soif, energie et temperature pour une nouvelle partie',create:()=>({...newSequence(),event:'start',radius:130,once:true,interval:12,conditions:[],instructions:[{"type":"setVariable","key":"hunger","value":100},{"type":"setVariable","key":"thirst","value":100},{"type":"setVariable","key":"energy","value":100},{"type":"setVariable","key":"bodyTemperature","value":37},{"type":"message","value":"Survie initialisee"}]})},
 {id:'survival-needs',label:'Survival · Besoins vitaux',category:'Survival',modes:['2d','3d'],description:'Diminue faim, soif et energie toutes les 12 secondes',create:()=>({...newSequence(),event:'interval',radius:130,once:false,interval:12,conditions:[],instructions:[{"type":"addVariable","key":"hunger","value":-2},{"type":"addVariable","key":"thirst","value":-3},{"type":"addVariable","key":"energy","value":-1}]})},
 {id:'survival-water',label:'Survival · Boire',category:'Survival',modes:['2d','3d'],description:"Restaure la soif via une source d'eau (prototype logique)",create:()=>({...newSequence(),event:'interact',radius:130,once:true,interval:12,conditions:[],instructions:[{"type":"addVariable","key":"thirst","value":25},{"type":"message","value":"Hydratation +25"}]})},
 {id:'survival-food',label:'Survival · Manger',category:'Survival',modes:['2d','3d'],description:'Restaure la faim via un point de ravitaillement',create:()=>({...newSequence(),event:'interact',radius:130,once:true,interval:12,conditions:[],instructions:[{"type":"addVariable","key":"hunger","value":30},{"type":"message","value":"Nutrition +30"}]})},
 {id:'survival-rest',label:'Survival · Repos',category:'Survival',modes:['2d','3d'],description:"Restaure l'énergie dans un abri",create:()=>({...newSequence(),event:'interact',radius:130,once:true,interval:12,conditions:[],instructions:[{"type":"addVariable","key":"energy","value":30},{"type":"message","value":"Repos +30"}]})},
   {id:'survival-shelter',label:'Survival · Abri',category:'Survival',modes:['2d','3d'],description:'Active un refuge et un point de repos',create:()=>({...newSequence(),event:'interact',radius:130,once:true,interval:12,conditions:[],instructions:[{"type":"setVariable","key":"shelterReady","value":1},{"type":"addVariable","key":"energy","value":10},{"type":"message","value":"Refuge securise"}]})},
 {id:'survival-signal',label:'Survival · Alerte',category:'Survival',modes:['2d','3d'],description:'Emet un signal de danger reutilisable',create:()=>({...newSequence(),event:'enter',radius:130,once:true,interval:12,conditions:[],instructions:[{"type":"emitSignal","value":"survival:danger"},{"type":"message","value":"Danger a proximite"}]})},
 {id:"fight-light",label:"Fight · Attaque légère",category:'Fight',modes:['2d','3d'],description:"Coup léger infligeant 12 dégâts au joueur proche",create:()=>({...newSequence(),event:"interact",key:'f',signal:"",radius:95,once:false,instructions:[{"type":"damageObject","targetRole":"player","value":12},{"type":"setAnimation","value":"attack"},{"type":"emitSignal","value":"fight:hit"}]})},
 {id:"fight-heavy",label:"Fight · Attaque lourde",category:'Fight',modes:['2d','3d'],description:"Frappe puissante infligeant 28 dégâts",create:()=>({...newSequence(),event:"interact",key:'f',signal:"",radius:95,once:false,instructions:[{"type":"damageObject","targetRole":"player","value":28},{"type":"emitSignal","value":"fight:heavy"}]})},
 {id:"fight-guard",label:"Fight · Garde",category:'Fight',modes:['2d','3d'],description:"Active la garde et son animation",create:()=>({...newSequence(),event:"start",key:'f',signal:"",radius:95,once:true,instructions:[{"type":"setBehavior","value":"guard"},{"type":"setAnimation","value":"idle"}]})},
 {id:"fight-combo",label:"Fight · Combo 3 coups",category:'Fight',modes:['2d','3d'],description:"Enchaînement temporel de trois frappes",create:()=>({...newSequence(),event:"interact",key:'f',signal:"",radius:95,once:false,instructions:[{"type":"damageObject","targetRole":"player","value":8},{"type":"wait","value":0.3},{"type":"damageObject","targetRole":"player","value":8},{"type":"wait","value":0.3},{"type":"damageObject","targetRole":"player","value":12}]})},
 {id:"fight-counter",label:"Fight · Contre-attaque",category:'Fight',modes:['2d','3d'],description:"Réponse à un signal de parade",create:()=>({...newSequence(),event:"signal",key:'f',signal:"fight:parry",radius:95,once:false,instructions:[{"type":"damageObject","targetRole":"player","value":18},{"type":"emitSignal","value":"fight:counter"}]})},
 {id:"fight-dodge",label:"Fight · Esquive signalée",category:'Fight',modes:['2d','3d'],description:"Émet un événement d'esquive à brancher sur un contrôleur",create:()=>({...newSequence(),event:"keyDown",key:'f',signal:"",radius:95,once:false,instructions:[{"type":"emitSignal","value":"fight:dodge"}]})},
 {id:"fight-knockout",label:"Fight · K.O.",category:'Fight',modes:['2d','3d'],description:"Marque une cible mise hors combat",create:()=>({...newSequence(),event:"interact",key:'f',signal:"",radius:95,once:false,instructions:[{"type":"setVariable","key":"fightKnockout","value":1},{"type":"emitSignal","value":"fight:knockout"}]})},
 {id:"fight-arena",label:"Fight · Début arène",category:'Fight',modes:['2d','3d'],description:"Initialise un affrontement et le compteur de manches",create:()=>({...newSequence(),event:"start",key:'f',signal:"",radius:95,once:true,instructions:[{"type":"setVariable","key":"fightRound","value":1},{"type":"emitSignal","value":"fight:start"}]})}
,
               {id:'game-objective-init',label:'Partie · Objectif de collecte',category:'Partie & progression',modes:['2d','3d'],description:'Crée un objectif réel avec une quantité à atteindre',create:()=>({...newSequence(),event:'start',once:true,instructions:[{type:'setObjective',key:'collect',value:'Récupérer trois objets',total:3}]})},
  {id:'game-win-zone',label:'Partie · Zone de victoire',category:'Partie & progression',modes:['2d','3d'],description:'Termine le jeu quand le joueur entre et que l objectif est accompli',create:()=>({...newSequence(),event:'enter',conditions:[{type:'objectiveComplete',key:'collect'}],once:true,instructions:[{type:'winGame',value:'Mission accomplie !'}]})},
  {id:'game-countdown',label:'Partie · Compte à rebours',category:'Partie & progression',modes:['2d','3d'],description:'Initialise un compte à rebours visible dans le HUD',create:()=>({...newSequence(),event:'start',once:true,instructions:[{type:'startTimer',key:'mission',value:120}]})},
 {id:'game-timeout',label:'Partie · Défaite au temps écoulé',category:'Partie & progression',modes:['2d','3d'],description:'Termine la partie quand le chronomètre mission expire',create:()=>({...newSequence(),event:'timerExpired',signal:'mission',once:true,instructions:[{type:'loseGame',value:'Le temps est écoulé.'}]})},
       {id:'game-save',label:'Sauvegarde · Enregistrer',category:'Partie & progression',modes:['2d','3d'],description:'F5 sauvegarde monde, inventaire, objectifs et variables',create:()=>({...newSequence(),event:'keyDown',key:'f5',instructions:[{type:'saveGame',key:'quick'}]})},
 {id:'game-load',label:'Sauvegarde · Reprendre',category:'Partie & progression',modes:['2d','3d'],description:'F9 restaure la sauvegarde de ce projet',create:()=>({...newSequence(),event:'keyDown',key:'f9',instructions:[{type:'loadGame',key:'quick'}]})},
 {id:'game-checkpoint',label:'Sauvegarde · Checkpoint complet',category:'Partie & progression',modes:['2d','3d'],description:'Mémorise un instantané du monde quand le joueur entre',create:()=>({...newSequence(),event:'enter',once:true,instructions:[{type:'setCheckpoint'},{type:'message',value:'Checkpoint atteint'}]})},
 {id:'game-scene-exit',label:'Scène · Passage de niveau',category:'Partie & progression',modes:['2d','3d'],description:'Charge une scène enregistrée, à choisir dans les paramètres',create:()=>({...newSequence(),event:'interact',instructions:[{type:'loadScene',value:'main'}]})},
 {id:'adventure-choice',label:'Aventure · Dialogue à choix',category:'Aventure',modes:['2d','3d'],description:'Deux réponses éditables qui émettent leurs signaux de récit',create:()=>({...newSequence(),event:'interact',instructions:[{type:'showDialogue',speaker:'Habitant',value:'Veux-tu m’aider ?',choices:[{label:'J’accepte.',signal:'story:accept'},{label:'Plus tard.',signal:'story:later'}]}]})},
  {id:'game-dialogue',label:'Dialogue · Personnage',category:'Partie & progression',modes:['2d','3d'],description:'Affiche un dialogue avec bouton Continuer et signal de fermeture',create:()=>({...newSequence(),event:'interact',instructions:[{type:'showDialogue',speaker:'Guide',value:'Une nouvelle aventure commence ici.',signal:'dialogue:closed'}]})},
 {id:'game-spawn',label:'Monde · Créer une instance',category:'Partie & progression',modes:['2d','3d'],description:'Instancie un objet réel de la scène, à choisir comme modèle',create:()=>({...newSequence(),event:'interact',instructions:[{type:'spawnObject',value:1,x:400,y:250}]})},

];
// Slime Adventure: only executable native sequences in the authoring library.
const adventureDefinitions=[
 {
  "id": "BP_GameManager",
  "label": "BP_GameManager",
  "category": "Partie",
  "description": "Initialise la quête principale.",
  "event": "start",
  "instructions": [
   {
    "type": "setObjective",
    "key": "slime-crystals",
    "value": "Retrouver les trois cristaux",
    "total": 3
   }
  ],
  "extra": {
   "once": true
  }
 },
        {
  "id": "BP_Slime_Animation",
  "label": "BP_Slime_Animation",
  "category": "Personnage",
  "description": "Sur le slime : état idle via signal, clip à configurer.",
  "event": "signal",
  "instructions": [
   {
    "type": "setAnimation",
    "value": "idle"
   }
  ],
  "extra": {
   "signal": "slime:idle"
  }
 },
 {
  "id": "BP_Slime_Interaction",
  "label": "BP_Slime_Interaction",
  "category": "Personnage",
  "description": "Émet un signal d'interaction depuis un objet.",
  "event": "interact",
  "instructions": [
   {
    "type": "emitSignal",
    "value": "slime:interact"
   }
  ],
  "extra": {}
 },
    {
  "id": "BP_Region",
  "label": "BP_Region",
  "category": "Monde",
  "description": "Identifie une région lors de l'entrée.",
  "event": "enter",
  "instructions": [
   {
    "type": "setVariable",
    "key": "slimeRegion",
    "value": "forest"
   }
  ],
  "extra": {}
 },
 {
  "id": "BP_Dungeon_Gate",
  "label": "BP_Dungeon_Gate",
  "category": "Monde",
  "description": "Ouvre le passage après la quête.",
  "event": "interact",
  "instructions": [
   {
    "type": "setCollision",
    "value": false
   },
   {
    "type": "setVisibility",
    "value": false
   }
  ],
  "extra": {
   "conditions": [
    {
     "type": "objectiveComplete",
     "key": "slime-crystals"
    }
   ]
  }
 },
 {
  "id": "BP_Teleport",
  "label": "BP_Teleport",
  "category": "Monde",
  "description": "Téléporte le joueur aux coordonnées configurées.",
  "event": "interact",
  "instructions": [
   {
    "type": "teleportObject",
    "targetRole": "player",
    "x": 400,
    "y": 400
   }
  ],
  "extra": {}
 },
 {
  "id": "BP_Checkpoint",
  "label": "BP_Checkpoint",
  "category": "Monde",
  "description": "Capture un véritable checkpoint.",
  "event": "enter",
  "instructions": [
   {
    "type": "setCheckpoint"
   }
  ],
  "extra": {
   "once": true
  }
 },
 {
  "id": "BP_Dialogue",
  "label": "BP_Dialogue",
  "category": "Village",
  "description": "Dialogue modifiable.",
  "event": "interact",
  "instructions": [
   {
    "type": "showDialogue",
    "speaker": "Gardien",
    "value": "Retrouve les cristaux de la forêt."
   }
  ],
  "extra": {}
 },
 {
  "id": "BP_Quest_Giver",
  "label": "BP_Quest_Giver",
  "category": "Village",
  "description": "Attribue la quête de collecte.",
  "event": "interact",
  "instructions": [
   {
    "type": "setObjective",
    "key": "slime-crystals",
    "value": "Retrouver les trois cristaux",
    "total": 3
   }
  ],
  "extra": {
   "once": true
  }
 },
   {
  "id": "BP_Pause",
  "label": "BP_Pause",
  "category": "Partie",
  "description": "Pause par touche P.",
  "event": "keyDown",
  "instructions": [
   {
    "type": "pauseGame"
   }
  ],
  "extra": {
   "key": "p"
  }
 },
 {
  "id": "BP_Save_Load",
  "label": "BP_Save_Load",
  "category": "Partie",
  "description": "Sauvegarde F5.",
  "event": "keyDown",
  "instructions": [
   {
    "type": "saveGame",
    "key": "quick"
   }
  ],
  "extra": {
   "key": "f5"
  }
 },
 {
  "id": "BP_Load",
  "label": "BP_Load",
  "category": "Partie",
  "description": "Chargement F9.",
  "event": "keyDown",
  "instructions": [
   {
    "type": "loadGame",
    "key": "quick"
   }
  ],
  "extra": {
   "key": "f9",
   "conditions": [
    {
     "type": "saveExists",
     "key": "quick"
    }
   ]
  }
 },
  {
  "id": "BP_Victory",
  "label": "BP_Victory",
  "category": "Partie",
  "description": "Fin du chapitre après collecte.",
  "event": "interact",
  "instructions": [
   {
    "type": "winGame",
    "value": "La forêt est sauvée !"
   }
  ],
  "extra": {
   "once": true,
   "conditions": [
    {
     "type": "objectiveComplete",
     "key": "slime-crystals"
    }
   ]
  }
 }
];
export const blueprintPresets=[...adventureDefinitions].map(({id,label,category,description,event,instructions,extra})=>({id,label,category,description,modes:['2d','3d'],create:()=>({...newSequence(),event,instructions:structuredClone(instructions),...structuredClone(extra)})}));
export function presetsForWorkspace(mode){return blueprintPresets.filter(p=>p.modes.includes(mode)).map(p=>({...p,category:p.category||'Essentiels'}))}
export function createBlueprintPreset(id,mode){const preset=[...blueprintPresets,...legacyBlueprintPresets].find(p=>p.id===id&&p.modes.includes(mode));if(!preset)throw Error('Blueprint indisponible pour ce projet');return structuredClone(preset.create())}

