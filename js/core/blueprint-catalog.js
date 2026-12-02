// French authoring labels and parameter schemas. Runtime opcodes stay stable.
const groups={
 'Animation & FX':['playAnimatorState','setAnimatorParameter','setAnimation','emitOwnedFx','emitFx'],
 'Fonctions':['callFunction','returnFunction'],
 'Logique':['branch','wait','waitRandom','restartSequence','stopSequence','emitSignal','enableObject','toggleActive'],
 'Transform':['lookAtObject','rotateBy','translateBy'],
 'Physique':['addForce','setVelocity'],
 'Timeline':['playDirector','pauseDirector','stopDirector','skipDirector'],
 'Vidéo':['playVideo','pauseVideo','stopVideo'],
 'Particules':['playParticles','stopParticles','emitParticles'],
 'Rendu':['volumeWeight','weatherSet','timeSet'],
 'Débogage':['debugLog'],
 'Variables':['setVariable','addVariable','setLocal','addLocal'],
 'Partie & sauvegarde':['winGame','loseGame','pauseGame','resumeGame','saveGame','loadGame','setCheckpoint','restoreCheckpoint','loadScene'],
 'Objectifs & temps':['setObjective','addObjectiveProgress','completeObjective','startTimer','stopTimer'],
 'Interface & dialogue':['message','showDialogue','closeDialogue','openLink','playSound'],
 'Monde & objets':['spawnObject','destroyObject','moveObject','teleportObject','setPosition','setRotation','setScale','setColor','setVisibility','toggleVisibility','setCollision','setTag','removeTag','setLight','setAudio'],
 'Score':['setScore','addScore'],
};
export const instructionLabels={
 lookAtObject:'Regarder un objet · Look At',rotateBy:'Tourner de… · Rotate',translateBy:'Déplacer en local · Translate',toggleVisibility:'Basculer la visibilité',toggleActive:'Basculer actif / inactif',
 addForce:'Ajouter une force · Add Force',setVelocity:'Définir la vélocité · Change Velocity',debugLog:'Journal de débogage · Debug Log',waitRandom:'Attendre un délai aléatoire',
 
 volumeWeight:'Volume · Weight (fondu du rendu)',weatherSet:'Weather · Changer le temps',timeSet:'Ciel · Régler l’heure du jour',playParticles:'Particle System · Play',stopParticles:'Particle System · Stop',emitParticles:'Particle System · Emit (nombre)',playVideo:'Vidéo · Lire',pauseVideo:'Vidéo · Pause',stopVideo:'Vidéo · Arrêter',restartSequence:'Redémarrer les instructions',stopSequence:'Arrêter les instructions',playDirector:'Timeline · Lire',skipDirector:'Timeline · Passer la cinématique',pauseDirector:'Timeline · Pause',stopDirector:'Timeline · Arrêter',
 
 callFunction:'Appeler une fonction',returnFunction:'Retourner de la fonction',
 
 playAnimatorState:'Activer un état Animator',setAnimatorParameter:'Définir un paramètre Animator',emitOwnedFx:'Déclencher le FX de l’objet',
 emitFx:'Émettre un effet visuel',
 branch:'Si / Sinon',wait:'Attendre',emitSignal:'Envoyer un signal',enableObject:'Activer un objet',
 setVariable:'Définir une variable',addVariable:'Modifier une variable',setLocal:'Définir une variable locale',addLocal:'Modifier une variable locale',
 winGame:'Terminer par une victoire',loseGame:'Terminer par une défaite',pauseGame:'Mettre en pause',resumeGame:'Reprendre la partie',saveGame:'Sauvegarder la partie',loadGame:'Charger une sauvegarde',setCheckpoint:'Poser un checkpoint',restoreCheckpoint:'Revenir au checkpoint',loadScene:'Changer de scène',
 setObjective:'Créer un objectif',addObjectiveProgress:'Faire progresser un objectif',completeObjective:'Terminer un objectif',startTimer:'Démarrer un compte à rebours',stopTimer:'Arrêter un compte à rebours',
 message:'Afficher un message',openLink:'Proposer un lien web · Open URL (https)',playSound:'Jouer un son · Play One Shot',showDialogue:'Afficher un dialogue',closeDialogue:'Fermer le dialogue',
 spawnObject:'Créer une instance d’objet',destroyObject:'Détruire un objet',moveObject:'Déplacer un objet',teleportObject:'Téléporter un objet',setPosition:'Définir la position',setRotation:'Définir la rotation',setScale:'Définir l’échelle',setColor:'Changer la couleur',setVisibility:'Afficher / masquer',setCollision:'Activer la collision',setTag:'Ajouter un tag',removeTag:'Retirer un tag',
 setAnimation:'Jouer une animation',
 
 
 setScore:'Définir le score',addScore:'Modifier le score',setLight:'Allumer / éteindre la lumière',setAudio:'Activer / couper le son',
};
export const conditionLabels={hasComponent:'Possède un composant · Has Component',isVisible:'Est visible',isPlayer:'Est le joueur · Is Player',keyHeld:'Touche maintenue · Is Key Pressed',distanceToObjectLess:'Distance à un objet inférieure à',distanceToObjectGreater:'Distance à un objet supérieure à',directorPlaying:'Timeline en lecture',aboveElevation:'Hauteur supérieure à · 3D',dataBoolean:'Résultat booléen du graphe',animatorStateIs:'État Animator actif',always:'Toujours vrai',variable:'Variable globale',localVariable:'Variable locale',distanceLess:'Joueur à proximité',distanceGreater:'Joueur éloigné',hasTag:'Possède un tag',tagMissing:'Tag absent',tagCountAtLeast:'Groupe · au moins N objets portent le tag',tagNoneLeft:'Groupe · plus aucun objet ne porte le tag',objectEnabled:'Objet activé',randomChance:'Probabilité',entityExists:'Objet présent',objectiveActive:'Objectif en cours',objectiveComplete:'Objectif terminé',timerRunning:'Compte à rebours actif',timerExpired:'Temps écoulé',gamePhaseIs:'État de la partie',saveExists:'Sauvegarde disponible',distanceToPointLess:'Proche d’un point',distanceToPointGreater:'Éloigné d’un point',gameTimeAbove:'Temps de jeu supérieur à',objectType:'Type d’objet',};
export const eventLabels={update:'À chaque image · On Update',keyUp:'Au relâchement d’une touche',becameVisible:'Quand l’objet devient visible',becameInvisible:'Quand l’objet devient invisible',directorStopped:'À la fin de la Timeline',start:'Au démarrage',interact:'À l’interaction',enter:'À l’entrée dans la zone',exit:'À la sortie de la zone',keyDown:'À l’appui d’une touche',actionDown:'À l’appui d’une action',actionHeld:'Pendant une action maintenue',actionUp:'Au relâchement d’une action',interval:'À intervalle régulier',signal:'À la réception d’un signal',variableChanged:'Quand une variable change',objectiveCompleted:'Quand un objectif est terminé',timerExpired:'Quand le temps est écoulé',triggerEnter2d:'Trigger 2D · entrée',triggerStay2d:'Trigger 2D · maintien',triggerExit2d:'Trigger 2D · sortie',collisionEnter2d:'Collision 2D · contact',collisionStay2d:'Collision 2D · maintien',collisionExit2d:'Collision 2D · séparation'};
const words=value=>String(value).replace(/([A-Z])/g,' $1').replace(/^./,c=>c.toUpperCase());
export const labelFor=(type,kind='action')=>(kind==='event'?eventLabels:kind==='condition'?conditionLabels:instructionLabels)[type]||words(type);
export const actionGroup=type=>Object.entries(groups).find(([,types])=>types.includes(type))?.[0]||'Autres';
const keyed=new Set(['setVariable','addVariable','setLocal','addLocal','setObjective','completeObjective','addObjectiveProgress','startTimer','stopTimer','saveGame','loadGame']);
const keyConditions=new Set(['variable','localVariable','objectiveActive','objectiveComplete','timerRunning','timerExpired','saveExists','tagCountAtLeast','tagNoneLeft']);
const bools=new Set(['enableObject','setVisibility','setCollision','setLight','setAudio']);
const texts=new Set(['message','openLink','playSound','showDialogue','setVariable','setLocal','setAnimation','emitSignal','setTag','removeTag','setObjective','loadScene','winGame','loseGame']);
const noValue=new Set(['branch','destroyObject','completeObjective','setCheckpoint','restoreCheckpoint','stopTimer','saveGame','loadGame','pauseGame','resumeGame','closeDialogue']);
export const targetable=type=>!['debugLog','waitRandom','restartSequence','stopSequence','callFunction','returnFunction','branch','wait','message','openLink','playSound','emitSignal','setVariable','addVariable','setLocal','addLocal','setObjective','completeObjective','addObjectiveProgress','startTimer','stopTimer','saveGame','loadGame','restoreCheckpoint','loadScene','winGame','loseGame','pauseGame','resumeGame','showDialogue','closeDialogue','spawnObject'].includes(type);
export function actionFields(type){
 if(type==='lookAtObject')return [{key:'otherId',label:'ID de l’objet à regarder · 0 = joueur',type:'number',default:0},{key:'value',label:'Décalage · degrés',type:'number',default:0}];
 if(type==='rotateBy')return [{key:'value',label:'Angle · degrés (sens horaire)',type:'number',default:90}];
 if(type==='translateBy')return [{key:'x',label:'Vers la droite (local)',type:'number',default:0},{key:'y',label:'Vers l’avant (local)',type:'number',default:32}];
 if(['toggleVisibility','toggleActive','restartSequence','stopSequence','pauseDirector','stopDirector','playVideo','pauseVideo','stopVideo','playParticles','stopParticles'].includes(type))return [];
 if(type==='emitParticles')return [{key:'value',label:'Nombre de particules',type:'number',default:10}];
 if(type==='weatherSet')return [{key:'key',label:'Temps',type:'select',choices:['clear','cloudy','rain','storm','snow','fog'],default:'rain'},{key:'value',label:'Intensité (0–1)',type:'number',default:.6},{key:'duration',label:'Transition (s, −1 = celle du composant)',type:'number',default:-1}];
 if(type==='timeSet')return [{key:'value',label:'Heure (0–24)',type:'number',default:12}];
 if(type==='volumeWeight')return [{key:'value',label:'Weight visé (0–1)',type:'number',default:1},{key:'duration',label:'Durée du fondu (s, 0 = tout de suite)',type:'number',default:1}];
 if(type==='addForce'||type==='setVelocity')return [{key:'x',label:type==='addForce'?'X · 2D px/s, 3D m/s':'Vélocité X',type:'number',default:0},{key:'y',label:'Y / Z au sol',type:'number',default:0},{key:'up',label:'Vers le haut · 3D, m/s',type:'number',default:type==='addForce'?5:0},...(type==='addForce'?[{key:'forceMode',label:'Mode',type:'select',choices:['impulse','velocityChange']}]:[])];
 if(type==='debugLog')return [{key:'value',label:'Message',type:'text',default:'Blueprint exécuté'}];
 if(type==='waitRandom')return [{key:'min',label:'Minimum · s',type:'number',default:.5},{key:'max',label:'Maximum · s',type:'number',default:2}];
 if(type==='playDirector')return [{key:'value',label:'Reprendre depuis le début',type:'boolean',default:false}];
 if(type==='skipDirector')return [];

 if(type==='loadScene')return [{key:'value',label:'Identifiant de la scène',type:'text'},{key:'preserveProgress',label:'Conserver le groupe et l’état des scènes visitées',type:'boolean'},{key:'spawnId',label:'ID point d’apparition · 0 = coordonnées',type:'number',default:0},{key:'entryElevation',label:'Hauteur d’entrée · m · optionnel',type:'number'},{key:'entryX',label:'Entrée X · optionnel',type:'number'},{key:'entryY',label:'Entrée Y · optionnel',type:'number'}];
 if(type==='playAnimatorState')return [{key:'value',label:'Identifiant de l’état',type:'text',default:'motion'},{key:'duration',label:'Durée · s',type:'number',default:1}];
 if(type==='setAnimatorParameter')return [{key:'key',label:'Nom du paramètre',type:'text'},{key:'value',label:'Valeur',type:'text'},{key:'valueType',label:'Type',type:'select',choices:['number','boolean','string']}];
 if(type==='emitOwnedFx')return [{key:'value',label:'Nombre de particules',type:'number',default:24}];
 if(type==='emitFx')return [{key:'value',label:'Effet',type:'select',choices:['energy','fire','electric','smoke','heal','portal']},{key:'color',label:'Couleur #RRGGBB',type:'text',default:'#64e9ff'},{key:'scale',label:'Échelle',type:'number',default:1}];
 const fields=[];
 if(keyed.has(type))fields.push({key:'key',label:/Game$/.test(type)?'Emplacement de sauvegarde':/Objective/.test(type)?'Identifiant de l’objectif':/Timer/.test(type)?'Identifiant du compte à rebours':/Item/.test(type)?'Identifiant de l’objet':'Nom de variable',type:'text'});
 if(!noValue.has(type))fields.push({key:'value',label:type==='wait'?'Durée (secondes)':type==='showDialogue'?'Texte du dialogue':type==='loadScene'?'Identifiant de la scène':type==='spawnObject'?'ID de l’objet modèle':type==='setObjective'?'Texte de l’objectif':type==='startTimer'?'Durée (secondes)':type==='emitSignal'?'Nom du signal':'Valeur',type:bools.has(type)?'boolean':texts.has(type)?'text':'number'});
 if(['moveObject','teleportObject','setPosition','spawnObject'].includes(type))fields.push({key:'x',label:'X',type:'number'},{key:'y',label:'Y / Z au sol',type:'number'});
 if(type==='setObjective')fields.push({key:'total',label:'Quantité à atteindre',type:'number',default:1});
 if(type==='showDialogue')fields.push({key:'speaker',label:'Nom du personnage',type:'text'},{key:'signal',label:'Signal à la fermeture',type:'text',default:'dialogue:closed'},{key:'choices',label:'Réponses du joueur · six maximum',type:'dialogueChoices'});
 if(type==='spawnObject')fields.push({key:'name',label:'Nom de l’instance',type:'text'});
 return fields;
}
export function conditionFields(type){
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
 if(!['always','objectEnabled','objectiveActive','objectiveComplete','timerRunning','timerExpired','saveExists','tagNoneLeft'].includes(type))fields.push({key:'value',label:['distanceToPointLess','distanceToPointGreater'].includes(type)?'Distance':'Valeur',type:['variable','localVariable','hasTag','tagMissing','objectType','gamePhaseIs'].includes(type)?'text':'number'});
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
