import {ENVIRONMENT_NUMBERS,ENVIRONMENT_SWITCHES} from './environment-controls.js';
import {REMOVED_BLUEPRINT_EVENTS,REMOVED_BLUEPRINT_CONDITIONS,REMOVED_BLUEPRINT_ACTIONS} from './removed-blueprint-nodes.js';
// French authoring labels and parameter schemas. Runtime opcodes stay stable.
const groups={
 'Animation & FX':['playAnimatorState','setAnimatorParameter','gripEnabled','gripOffset','gripRotation','gripWeight','gripRotationWeight','setAnimation','emitOwnedFx','emitFx'],
 'Fonctions':['callFunction','returnFunction'],
 'Flux · Unreal':['sequenceFlow','forLoop','whileLoop','forEachWithTag','forEachArray','doOnce','flipFlop','gate','castTo','callCustomEvent'],
 'Arrays':['arrayAdd','arrayRemoveAt','arraySetAt','arrayClear'],
 'WarScript':['setScriptField','callScriptMethod'],
 'WarAI':['waraiSetSquad','waraiSetRole','waraiSetFormation','waraiSetEnabled','waraiSuppress','waraiClearSuppression','waraiSetPatrol'],
 'Logique':['branch','wait','waitRandom','restartSequence','stopSequence','emitSignal','enableObject','toggleActive'],
 'Transform':['lookAtObject','rotateBy','translateBy'],
 'Sockets 2D':['socketAttach','socketDetach','socketRead'],
 'Destination & aperçu':['selectInDragRect','previewGroupAtPointer','confirmGroupDestination','cancelGroupDestination','previewPlacementAtPointer','confirmPlacement','cancelPlacement'],
 'Physique':['addForce','setVelocity'],
 'Timeline':['playDirector','pauseDirector','stopDirector','skipDirector'],
 'Vidéo':['playVideo','pauseVideo','stopVideo'],
 'Particules':['playParticles','stopParticles','emitParticles'],
 'Rendu':['volumeWeight','weatherSet','timeSet','environmentSet','environmentSwitch','hazeColorSet','proceduralSet'],
 'Débogage':['debugLog'],
 'Variables':['setVariable','addVariable','setLocal','addLocal'],
 'Partie & sauvegarde':['pauseGame','resumeGame','saveGame','loadGame','loadScene','unloadScene'],
 'Temps':['startTimer','stopTimer'],
 'Interface':['message','openLink','playSound'],
 'Monde & objets':['spawnObject','destroyObject','moveObject','teleportObject','setPosition','setRotation','setScale','setColor','setVisibility','toggleVisibility','setCollision','setTag','removeTag','setLight','setAudio'],
};
export const instructionLabels={
 previewPlacementAtPointer:'Placement · aperçu sous la souris (vert libre, rouge bloqué)',confirmPlacement:'Placement · confirmer (crée la copie à la place montrée)',cancelPlacement:'Placement · annuler l’aperçu',
 selectInDragRect:'Sélection · rectangle tracé à la souris (tag)',previewGroupAtPointer:'Destination · aperçu au clic, glisser pour orienter',confirmGroupDestination:'Destination · confirmer l’aperçu (ordre exact)',cancelGroupDestination:'Destination · annuler l’aperçu',
 socketAttach:'Socket 2D · Attacher à un point animé',socketDetach:'Socket 2D · Détacher',socketRead:'Socket 2D · Lire position et rotation',
 sequenceFlow:'Sequence · plusieurs sorties dans l’ordre',forLoop:'For Loop · répéter de First à Last',whileLoop:'While Loop · tant que la condition est vraie',forEachWithTag:'For Each · chaque objet avec un tag',doOnce:'Do Once · une seule fois',flipFlop:'Flip Flop · alterner A et B',
 gate:'Gate · laisser passer ou bloquer',forEachArray:'For Each Loop · chaque élément d’un array',castTo:'Cast To · tag, script ou composant',callCustomEvent:'Appeler un événement · Custom Event',
 arrayAdd:'Array · Add (ajouter à la fin)',arrayRemoveAt:'Array · Remove Index',arraySetAt:'Array · Set Array Elem',arrayClear:'Array · Clear',
 setScriptField:'WarScript · Modifier un champ',callScriptMethod:'WarScript · Appeler une méthode',
 waraiSetSquad:'WarAI · Rejoindre une escouade',waraiSetRole:'WarAI · Rôle dans l’escouade',waraiSetFormation:'WarAI · Formation de l’escouade (chef)',waraiSetEnabled:'WarAI · Activer / désactiver l’agent',waraiSuppress:'WarAI · Supprimer (ajouter de la suppression)',waraiClearSuppression:'WarAI · Lever la suppression',waraiSetPatrol:'WarAI · Points de patrouille « x,y ; x,y » (mètres)',
 lookAtObject:'Regarder un objet · Look At',rotateBy:'Tourner de… · Rotate',translateBy:'Déplacer en local · Translate',toggleVisibility:'Basculer la visibilité',toggleActive:'Basculer actif / inactif',
 addForce:'Ajouter une force · Add Force',setVelocity:'Définir la vélocité · Change Velocity',debugLog:'Journal de débogage · Debug Log',waitRandom:'Attendre un délai aléatoire',
 
 volumeWeight:'Volume · Weight (fondu du rendu)',weatherSet:'Weather · Changer le temps',environmentSet:'Ciel et météo · Régler une valeur',proceduralSet:'Modèle procédural · Régler un paramètre',environmentSwitch:'Ciel et météo · Activer / désactiver',hazeColorSet:'Ciel · Couleur de la brume',timeSet:'Ciel · Régler l’heure du jour',playParticles:'Particle System · Play',stopParticles:'Particle System · Stop',emitParticles:'Particle System · Emit (nombre)',playVideo:'Vidéo · Lire',pauseVideo:'Vidéo · Pause',stopVideo:'Vidéo · Arrêter',restartSequence:'Redémarrer les instructions',stopSequence:'Arrêter les instructions',playDirector:'Timeline · Lire',skipDirector:'Timeline · Passer la cinématique',pauseDirector:'Timeline · Pause',stopDirector:'Timeline · Arrêter',
 
 callFunction:'Appeler une fonction',returnFunction:'Retourner de la fonction',
 
 gripEnabled:'IK · Activer la prise',gripOffset:'IK · Position locale de prise',gripRotation:'IK · Orientation du poignet',gripWeight:'IK · Poids de prise',gripRotationWeight:'IK · Poids de rotation',
 playAnimatorState:'Activer un état Animator',setAnimatorParameter:'Définir un paramètre Animator',emitOwnedFx:'Déclencher le FX de l’objet',
 emitFx:'Émettre un effet visuel',
 branch:'Si / Sinon',wait:'Attendre',emitSignal:'Envoyer un signal',enableObject:'Activer un objet',
 setVariable:'Définir une variable',addVariable:'Modifier une variable',setLocal:'Définir une variable locale',addLocal:'Modifier une variable locale',
 pauseGame:'Mettre en pause',resumeGame:'Reprendre la partie',saveGame:'Sauvegarder la partie',loadGame:'Charger une sauvegarde',loadScene:'Changer de scène',unloadScene:'Décharger une scène',
 startTimer:'Démarrer un compte à rebours',stopTimer:'Arrêter un compte à rebours',
 message:'Afficher un message',openLink:'Proposer un lien web · Open URL (https)',playSound:'Jouer un son · Play One Shot',
 spawnObject:'Créer une instance d’objet',destroyObject:'Détruire un objet',moveObject:'Déplacer un objet',teleportObject:'Téléporter un objet',setPosition:'Définir la position',setRotation:'Définir la rotation',setScale:'Définir l’échelle',setColor:'Changer la couleur',setVisibility:'Afficher / masquer',setCollision:'Activer la collision',setTag:'Ajouter un tag',removeTag:'Retirer un tag',
 setAnimation:'Jouer une animation',
 
 
 setLight:'Allumer / éteindre la lumière',setAudio:'Activer / couper le son',
};
export const conditionLabels={waraiActionIs:'WarAI · Action en cours (hold, engage, cover, regroup, formation, retreat, patrol, rescue)',waraiSuppressed:'WarAI · Sous suppression',waraiHasTarget:'WarAI · A une cible',waraiLineOfSightClear:'WarAI · Ligne de vue dégagée',waraiFiringLaneBlocked:'WarAI · Couloir de tir bloqué par un allié',waraiRescuing:'WarAI · En train de secourir un blessé',hasComponent:'Possède un composant · Has Component',isVisible:'Est visible',isPlayer:'Est le joueur · Is Player',keyHeld:'Touche maintenue · Is Key Pressed',distanceToObjectLess:'Distance à un objet inférieure à',distanceToObjectGreater:'Distance à un objet supérieure à',directorPlaying:'Timeline en lecture',aboveElevation:'Hauteur supérieure à · 3D',dataBoolean:'Résultat booléen du graphe',animatorStateIs:'État Animator actif',always:'Toujours vrai',variable:'Variable globale',localVariable:'Variable locale',distanceLess:'Joueur à proximité',distanceGreater:'Joueur éloigné',hasTag:'Possède un tag',tagMissing:'Tag absent',tagCountAtLeast:'Groupe · au moins N objets portent le tag',tagNoneLeft:'Groupe · plus aucun objet ne porte le tag',objectEnabled:'Objet activé',randomChance:'Probabilité',entityExists:'Objet présent',timerRunning:'Compte à rebours actif',timerExpired:'Temps écoulé',saveExists:'Sauvegarde disponible',distanceToPointLess:'Proche d’un point',distanceToPointGreater:'Éloigné d’un point',gameTimeAbove:'Temps de jeu supérieur à',objectType:'Type d’objet',};
export const eventLabels={mouseDown:'Bouton de souris pressé · GetMouseButtonDown',mouseHeld:'Bouton de souris maintenu · GetMouseButton',mouseUp:'Bouton de souris relâché · GetMouseButtonUp',customEvent:'Événement personnalisé · Custom Event',update:'À chaque image · On Update',keyUp:'Au relâchement d’une touche',becameVisible:'Quand l’objet devient visible',becameInvisible:'Quand l’objet devient invisible',directorStopped:'À la fin de la Timeline',start:'Au démarrage',interact:'À l’interaction',enter:'À l’entrée dans la zone',exit:'À la sortie de la zone',keyDown:'À l’appui d’une touche',actionDown:'À l’appui d’une action',actionHeld:'Pendant une action maintenue',actionUp:'Au relâchement d’une action',interval:'À intervalle régulier',signal:'À la réception d’un signal',variableChanged:'Quand une variable change',timerExpired:'Quand le temps est écoulé',triggerEnter2d:'Trigger 2D · entrée',triggerStay2d:'Trigger 2D · maintien',triggerExit2d:'Trigger 2D · sortie',collisionEnter2d:'Collision 2D · contact',collisionStay2d:'Collision 2D · maintien',collisionExit2d:'Collision 2D · séparation'};
const words=value=>String(value).replace(/([A-Z])/g,' $1').replace(/^./,c=>c.toUpperCase());
// A node removed from WarLike keeps a readable name in old graphs, marked as removed.
const removedTables={event:REMOVED_BLUEPRINT_EVENTS,condition:REMOVED_BLUEPRINT_CONDITIONS,action:REMOVED_BLUEPRINT_ACTIONS};
export const labelFor=(type,kind='action')=>(kind==='event'?eventLabels:kind==='condition'?conditionLabels:instructionLabels)[type]||(Object.hasOwn(removedTables[kind]||{},type)?'Supprimé · '+removedTables[kind][type]:words(type));
export const actionGroup=type=>Object.entries(groups).find(([,types])=>types.includes(type))?.[0]||'Autres';
const keyed=new Set(['setVariable','addVariable','setLocal','addLocal','startTimer','stopTimer','saveGame','loadGame']);
const keyConditions=new Set(['variable','localVariable','timerRunning','timerExpired','saveExists','tagCountAtLeast','tagNoneLeft']);
const bools=new Set(['enableObject','setVisibility','setCollision','setLight','setAudio']);
const texts=new Set(['message','openLink','playSound','setVariable','setLocal','setAnimation','emitSignal','setTag','removeTag','loadScene','unloadScene']);
const noValue=new Set(['branch','destroyObject','stopTimer','saveGame','loadGame','pauseGame','resumeGame']);
export const targetable=type=>!['sequenceFlow','forLoop','whileLoop','forEachWithTag','doOnce','flipFlop','gate','forEachArray','castTo','arrayAdd','arrayRemoveAt','arraySetAt','arrayClear','debugLog','waitRandom','restartSequence','stopSequence','callFunction','returnFunction','branch','wait','message','openLink','playSound','emitSignal','setVariable','addVariable','setLocal','addLocal','startTimer','stopTimer','saveGame','loadGame','loadScene','pauseGame','resumeGame','spawnObject'].includes(type);
export function actionFields(type){
 if(type==='socketAttach')return [{key:'otherId',label:'ID de l’objet animé (sprite avec sockets)',type:'number',default:0},{key:'value',label:'Nom du socket',type:'text',default:'hand'},{key:'rotationOffset',label:'Rotation offset · degrés (90 pour une Light 2D)',type:'number',default:0}];
 if(type==='socketDetach')return [];
 // FP.04 Destination Ghost Preview: generic nodes; the game's events (Input actions) decide which buttons drive them.
 if(type==='selectInDragRect')return [{key:'value',label:'Tag des objets sélectionnables',type:'text',default:'Unit'},{key:'selectTag',label:'Tag donné aux objets sélectionnés',type:'text',default:'Selected'},{key:'button',label:'Bouton de souris du rectangle (0 gauche, 1 droit, 2 milieu)',type:'number',default:0},{key:'color',label:'Couleur des anneaux de sélection',type:'text',default:'#f2e3a0'}];
 if(type==='previewGroupAtPointer')return [{key:'value',label:'Tag du groupe',type:'text',default:'Selected'},{key:'shape',label:'Formation',type:'select',choices:['line','grid','column','wedge']},{key:'spacing',label:'Espacement (m)',type:'number',default:1.4},{key:'button',label:'Bouton de souris maintenu (0 gauche, 1 droit, 2 milieu)',type:'number',default:1},{key:'dragMin',label:'Glisser minimal pour orienter (m)',type:'number',default:.75}];
 if(type==='confirmGroupDestination'||type==='cancelGroupDestination')return [];
 if(type==='previewPlacementAtPointer')return [{key:'otherId',label:'ID de l’objet à placer (modèle copié)',type:'number',default:0},{key:'grid',label:'Grille (m) · 0 = libre',type:'number',default:1},{key:'rotation',label:'Rotation (degrés)',type:'number',default:0},{key:'height',label:'Hauteur (m) · vide = sur ce qui est sous la souris, sinon posé à cette hauteur (le sol)',type:'text',default:''}];
 if(type==='confirmPlacement'||type==='cancelPlacement')return [];
 if(type==='socketRead')return [{key:'otherId',label:'ID de l’objet animé · 0 = cet objet',type:'number',default:0},{key:'value',label:'Nom du socket',type:'text',default:'hand'},{key:'resultKey',label:'Préfixe des variables locales (_x, _y, _rotation, _exists)',type:'text',default:'socket'}];
 if(type==='sequenceFlow')return [{key:'value',label:'Nombre de sorties (2 à 6)',type:'number',default:2}];
 if(type==='forLoop')return [{key:'first',label:'First Index',type:'number',default:0},{key:'last',label:'Last Index (inclus)',type:'number',default:3}];
 if(type==='whileLoop')return [{key:'condition',label:'Condition · relie un booléen',type:'boolean',default:false}];
 if(type==='forEachWithTag')return [{key:'value',label:'Tag des objets',type:'text',default:'Ennemi'}];
 if(type==='doOnce'||type==='flipFlop')return [];
 if(type==='gate')return [{key:'startClosed',label:'Start Closed · fermée au départ',type:'boolean',default:false}];
 if(type==='forEachArray')return [{key:'valueType',label:'Type des éléments',type:'select',choices:['number','string','boolean','object']}];
 if(type==='castTo')return [{key:'castKind',label:'Vérifier',type:'select',choices:['tag','script','component']},{key:'value',label:'Nom · tag, classe WarScript ou composant',type:'text',default:'Ennemi'}];
 if(type==='callCustomEvent')return [{key:'value',label:'Nom de l’événement',type:'text',default:'Toucher'},{key:'payload',label:'Valeur envoyée · optionnelle',type:'text',default:''}];
 if(type==='arrayAdd'||type==='arraySetAt'||type==='arrayRemoveAt'||type==='arrayClear')return [{key:'key',label:'Nom de la variable array',type:'text',default:'liste'},{key:'scope',label:'Portée',type:'select',choices:['local','global']},...(type==='arrayRemoveAt'||type==='arraySetAt'?[{key:'index',label:'Index (0 = premier)',type:'number',default:0}]:[]),...(type==='arrayAdd'||type==='arraySetAt'?[{key:'value',label:'Valeur · nombre, true / false ou texte',type:'text',default:''}]:[])];
 if(type==='waraiSetSquad')return [{key:'value',label:'Escouade (vide = solo)',type:'text',default:'alpha'},{key:'role',label:'Rôle',type:'select',choices:['auto','leader','assault','support','marksman']}];
 if(type==='waraiSetRole')return [{key:'value',label:'Rôle',type:'select',choices:['auto','leader','assault','support','marksman']}];
 if(type==='waraiSetFormation')return [{key:'value',label:'Formation (réglée sur le chef)',type:'select',choices:['none','line','column','wedge','grid']}];
 if(type==='waraiSetEnabled')return [{key:'value',label:'Agent actif',type:'boolean',default:true}];
 if(type==='waraiSuppress')return [{key:'value',label:'Suppression ajoutée (0–1)',type:'number',default:.5}];
 if(type==='waraiClearSuppression')return [];
 if(type==='waraiSetPatrol')return [{key:'value',label:'Points « x,y ; x,y » en mètres (vide = pas de patrouille)',type:'text',default:'10,0 ; 20,0'}];
 if(type==='setScriptField')return [{key:'script',label:'Script · nom de la classe',type:'text',default:'Player'},{key:'field',label:'Champ public',type:'text',default:'health'},{key:'valueType',label:'Type de la valeur',type:'select',choices:['number','boolean','string','vector3']},{key:'value',label:'Valeur',type:'text',default:'0'}];
 if(type==='callScriptMethod')return [{key:'script',label:'Script · nom de la classe',type:'text',default:'Player'},{key:'method',label:'Méthode',type:'text',default:'Jump'},{key:'value',label:'Argument · optionnel',type:'text',default:''},{key:'resultKey',label:'Résultat dans la variable locale · optionnel',type:'text',default:''}];
 if(type==='lookAtObject')return [{key:'otherId',label:'ID de l’objet à regarder · 0 = joueur',type:'number',default:0},{key:'value',label:'Décalage · degrés',type:'number',default:0}];
 if(type==='rotateBy')return [{key:'value',label:'Angle · degrés (sens horaire)',type:'number',default:90}];
 if(type==='translateBy')return [{key:'x',label:'Vers la droite (local)',type:'number',default:0},{key:'y',label:'Vers l’avant (local)',type:'number',default:32}];
 if(['toggleVisibility','toggleActive','restartSequence','stopSequence','pauseDirector','stopDirector','playVideo','pauseVideo','stopVideo','playParticles','stopParticles'].includes(type))return [];
 if(type==='emitParticles')return [{key:'value',label:'Nombre de particules',type:'number',default:10}];
 if(type==='weatherSet')return [{key:'key',label:'Temps',type:'select',choices:['clear','cloudy','rain','storm','snow','fog'],default:'rain'},{key:'value',label:'Intensité (0–1)',type:'number',default:.6},{key:'duration',label:'Transition (s, −1 = celle du composant)',type:'number',default:-1}];
 if(type==='timeSet')return [{key:'value',label:'Heure (0–24)',type:'number',default:12}];
 // The same parameters as WarScript Sky.Set / Weather.Set and the Inspector (environment-controls.js).
 if(type==='environmentSet')return [{key:'key',label:'Paramètre',type:'select',choices:Object.keys(ENVIRONMENT_NUMBERS).filter(k=>ENVIRONMENT_NUMBERS[k]),default:'rayIntensity'},{key:'value',label:'Valeur',type:'number',default:1}];
 if(type==='environmentSwitch')return [{key:'key',label:'Option',type:'select',choices:Object.keys(ENVIRONMENT_SWITCHES),default:'rays'},{key:'value',label:'Activée',type:'boolean',default:true}];
 // Rebuilds the target's procedural model (procedural-runtime.js), as WarScript Procedural.Set.
 if(type==='proceduralSet')return [{key:'key',label:'Paramètre de la recette (ex. height)',type:'text',default:'height'},{key:'value',label:'Valeur',type:'number',default:1}];
 if(type==='hazeColorSet')return [{key:'value',label:'Couleur #RRGGBB',type:'text',default:'#9fb4c8'}];
 if(type==='volumeWeight')return [{key:'value',label:'Weight visé (0–1)',type:'number',default:1},{key:'duration',label:'Durée du fondu (s, 0 = tout de suite)',type:'number',default:1}];
 if(type==='addForce'||type==='setVelocity')return [{key:'x',label:type==='addForce'?'X · 2D px/s, 3D m/s':'Vélocité X',type:'number',default:0},{key:'y',label:'Y / Z au sol',type:'number',default:0},{key:'up',label:'Vers le haut · 3D, m/s',type:'number',default:type==='addForce'?5:0},...(type==='addForce'?[{key:'forceMode',label:'Mode',type:'select',choices:['impulse','velocityChange']}]:[])];
 if(type==='debugLog')return [{key:'value',label:'Message',type:'text',default:'Blueprint exécuté'}];
 if(type==='waitRandom')return [{key:'min',label:'Minimum · s',type:'number',default:.5},{key:'max',label:'Maximum · s',type:'number',default:2}];
 if(type==='playDirector')return [{key:'value',label:'Reprendre depuis le début',type:'boolean',default:false}];
 if(type==='skipDirector')return [];

 if(type==='unloadScene')return [{key:'value',label:'Identifiant de la scène à décharger',type:'text'}];
 if(type==='loadScene')return [{key:'value',label:'Identifiant de la scène',type:'text'},{key:'mode',label:'Mode de chargement · single remplace, additive ajoute',type:'select',choices:['single','additive'],default:'single'},{key:'preserveProgress',label:'Conserver le groupe et l’état des scènes visitées',type:'boolean'},{key:'spawnId',label:'ID point d’apparition · 0 = coordonnées',type:'number',default:0},{key:'entryElevation',label:'Hauteur d’entrée · m · optionnel',type:'number'},{key:'entryX',label:'Entrée X · optionnel',type:'number'},{key:'entryY',label:'Entrée Y · optionnel',type:'number'}];
 if(type==='playAnimatorState')return [{key:'value',label:'Identifiant de l’état',type:'text',default:'motion'},{key:'duration',label:'Durée · s',type:'number',default:1}];
 if(type==='setAnimatorParameter')return [{key:'key',label:'Nom du paramètre',type:'text'},{key:'value',label:'Valeur',type:'text'},{key:'valueType',label:'Type',type:'select',choices:['number','boolean','string']}];
 if(type==='gripEnabled')return [{key:'value',label:'Activée',type:'select',choices:['true','false'],default:'true'}];
 if(type==='gripOffset'||type==='gripRotation')return ['x','y','z'].map(key=>({key,label:key.toUpperCase()+(type==='gripRotation'?' · degrés':' · unités locales'),type:'number',default:0}));
 if(type==='gripWeight'||type==='gripRotationWeight')return [{key:'value',label:'Poids · 0 à 1',type:'number',default:1}];
 if(type==='emitOwnedFx')return [{key:'value',label:'Nombre de particules',type:'number',default:24}];
 if(type==='emitFx')return [{key:'value',label:'Effet',type:'select',choices:['energy','fire','electric','smoke','heal','portal']},{key:'color',label:'Couleur #RRGGBB',type:'text',default:'#64e9ff'},{key:'scale',label:'Échelle',type:'number',default:1}];
 const fields=[];
 if(keyed.has(type))fields.push({key:'key',label:/Game$/.test(type)?'Emplacement de sauvegarde':/Timer/.test(type)?'Identifiant du compte à rebours':/Item/.test(type)?'Identifiant de l’objet':'Nom de variable',type:'text'});
 if(!noValue.has(type))fields.push({key:'value',label:type==='wait'?'Durée (secondes)':type==='loadScene'||type==='unloadScene'?'Identifiant de la scène':type==='spawnObject'?'ID de l’objet modèle':type==='startTimer'?'Durée (secondes)':type==='emitSignal'?'Nom du signal':'Valeur',type:bools.has(type)?'boolean':texts.has(type)?'text':'number'});
 if(['moveObject','teleportObject','setPosition','spawnObject'].includes(type))fields.push({key:'x',label:'X',type:'number'},{key:'y',label:'Y / Z au sol',type:'number'});
 if(type==='spawnObject')fields.push({key:'name',label:'Nom de l’instance',type:'text'});
 return fields;
}
export function conditionFields(type){
 if(type==='waraiActionIs')return [{key:'value',label:'Action WarAI',type:'select',choices:['hold','engage','cover','regroup','formation','retreat','patrol','rescue']}];
 if(['waraiSuppressed','waraiHasTarget','waraiLineOfSightClear','waraiFiringLaneBlocked','waraiRescuing'].includes(type))return [];
 if(type==='hasComponent')return [{key:'value',label:'ID du composant (ex. rigidbody3d, lookAtConstraint)',type:'text',default:'rigidbody3d'}];
 if(['isVisible','isPlayer','directorPlaying'].includes(type))return [];
 if(type==='keyHeld')return [{key:'key',label:'Touche (space = espace)',type:'text',default:'space'}];
 if(type==='distanceToObjectLess'||type==='distanceToObjectGreater')return [{key:'otherId',label:'ID de l’autre objet · 0 = joueur',type:'number',default:0},{key:'value',label:'Distance',type:'number',default:96}];
 if(type==='aboveElevation')return [{key:'value',label:'Hauteur · m',type:'number',default:1}];
 if(type==='dataBoolean')return [{key:'value',label:'Résultat',type:'boolean',default:false}];
 if(type==='animatorStateIs')return [{key:'value',label:'Identifiant de l’état',type:'text',default:'motion'}];
 const fields=[];
 if(keyConditions.has(type))fields.push({key:'key',label:'Identifiant',type:'text'});
 if(['distanceToPointLess','distanceToPointGreater'].includes(type))fields.push({key:'x',label:'Point X',type:'number'},{key:'y',label:'Point Y / Z au sol',type:'number'});
 if(['variable','localVariable'].includes(type))fields.push({key:'operator',label:'Comparaison',type:'select',choices:['==','!=','>','<','>=','<=']});
 if(!['always','objectEnabled','timerRunning','timerExpired','saveExists','tagNoneLeft'].includes(type))fields.push({key:'value',label:['distanceToPointLess','distanceToPointGreater'].includes(type)?'Distance':'Valeur',type:['variable','localVariable','hasTag','tagMissing','objectType'].includes(type)?'text':'number'});
 return fields;
}
export function eventFields(type){
 const fields=[];
 if(['interact','enter','exit'].includes(type))fields.push({key:'radius',label:'Rayon de la zone',type:'number',default:96});
 if(['interact','keyDown','keyUp'].includes(type))fields.push({key:'key',label:'Touche',type:'text',default:'e'});
 if(['signal','timerExpired','customEvent'].includes(type))fields.push({key:'signal',label:type==='signal'?'Nom du signal':type==='customEvent'?'Nom de l’événement · appelé par « Appeler un événement »':'Identifiant',type:'text'});
 if(['mouseDown','mouseHeld','mouseUp'].includes(type))fields.push({key:'key',label:'Bouton (Unity : 0 gauche, 1 droit, 2 milieu)',type:'number',default:0});
 if(['actionDown','actionHeld','actionUp'].includes(type))fields.push({key:'key',label:'Nom de l’action · Input Actions de cet objet',type:'text',default:'interact'});
 if(type==='directorStopped')fields.push({key:'signal',label:'ID de l’objet Playable Director · vide = cet objet',type:'text',default:''});
 if(type==='interval')fields.push({key:'interval',label:'Intervalle (secondes)',type:'number',default:2});
 if(type==='variableChanged')fields.push({key:'variable',label:'Nom de la variable',type:'text'});
 return fields;
}
