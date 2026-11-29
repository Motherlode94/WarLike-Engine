# WARLIKE ONE — cinématique du trailer

Ouvrir : **Fichier ▸ Ouvrir la démo WARLIKE ONE (trailer)**. La démo est créée dans un **nouveau projet 3D** ; le projet en cours est enregistré et n'est pas modifié. Les nouveaux projets restent vides.

## Déroulé (Play)
1. **La poursuite** (Timeline « La poursuite », 12,8 s) : l'Intercepteur file sur la route, poursuivi par deux véhicules, escorté par l'hélicoptère Viper. Trois plans : bord de route, hélico latéral, caméra embarquée. Bandes noires, commandes bloquées, **Espace** pour passer.
2. **La conduite** : à la fin de la Timeline, le joueur prend le volant (caméra replacée derrière la voiture). Objectif : rejoindre la balise de la base avancée, en évitant barrages, caisses, fûts et camions abandonnés. Un troisième intercepteur (**Vehicle Pursuit**) prend le joueur en chasse, contourne les obstacles et abandonne quand la cinématique d'arrivée commence.
3. **L'arrivée** : la **Timeline Trigger** de la balise lance la Timeline « L'arrivée » (10,5 s) : plan grue, atterrissage du transport Atlas, passage du Titan, plan sur la portière.
4. **Le débarquement** : Kade descend de la voiture ; nouvel objectif « Traverse la base jusqu'à la porte WARLIKE ONE », gardes hostiles.
5. **La porte** : la Timeline Trigger de la porte lance une courte Timeline (2,6 s) dont le signal charge la scène **WARLIKE ONE** (Blueprint « Charger la scène »). Arrêter le Play ramène à la scène du trailer.

Carte ouverte de 500 × 500 m : route, désert, forêts et rochers, deux chasseurs et un hélicoptère d'assaut en patrouille.

## Composants du moteur utilisés (réutilisables dans tout projet)
| Composant | Rôle |
|---|---|
| **Playable Director** | Signaux, **piste caméra** (Cinemachine Track : « début-fin:ID caméra »), options **Cinématique** : bandes noires, blocage des commandes, passable (Espace, Entrée, bouton à l'écran, A ou Start à la manette), **fondu d'ouverture** depuis le noir et **fondu de fermeture** au noir (en secondes, 0 = aucun) |
| **Spline Animate** (Animation) | Déplace un objet sur un chemin « x,z[,hauteur] ; … » en mètres : voitures, avions, hélicoptères, caméras sur rail ; démarrage au signal, signal d'arrivée, inclinaison en virage, **accélération et freinage** optionnels (m/s² ; l'objet démarre à l'arrêt et s'arrête sur le dernier point, 0 = vitesse constante comme avant) |
| **Timeline Trigger** (Playables) | Lance un Director quand le joueur (à pied ou au volant) entre dans la zone |
| **Vehicle Pursuit** (Navigation) | IA de poursuite cinématique : prend en chasse le joueur ou son véhicule, freine à la distance de poursuite, contourne les obstacles, altitude optionnelle (hélicoptères) ; démarrage / abandon sur signal, signal au contact |
| **Look At Constraint** | Vise la cible (une caméra 3D vise en lacet et tangage) |
| Blueprints | « Mettre le joueur au volant », « Faire descendre le joueur du véhicule », « Timeline · Passer la cinématique », objectifs, messages (sous-titres pendant une cinématique) |

## Fenêtre Timeline
**Window › Sequencing › Timeline** (onglet « Timeline » à côté de Project / Console / Animation) édite le Playable Director sélectionné, comme la fenêtre Timeline de Unity :
- pistes **Signaux**, **Cinemachine** (plans caméra), **Activation**, et une piste par objet **Spline Animate** démarré par un signal du Director (lecture seule) ;
- glisser un signal ou un clip pour le déplacer, ses bords pour le redimensionner (magnétisme 0,05 s, **Maj** pour le désactiver) ; double-clic sur une piste pour ajouter, **Suppr** ou clic droit pour supprimer ; chaque modification s'annule avec Ctrl+Z ;
- cliquer sur la règle ou **▶** prévisualise la cinématique dans la Scene : véhicules et aéronefs sur leurs chemins, objets activés, et le plan caméra actif dans l'aperçu Camera ;
- l'aperçu ne modifie pas le projet : la scène est rétablie dès qu'on agit ailleurs (Hierarchy, Inspector, Scene, sauvegarde, Play) et la sauvegarde automatique est suspendue pendant l'aperçu ;
- en Play, la tête de lecture suit le Director.

## Son
- **Boucles procédurales** dans le clip des Audio Sources (Inspector) : moteur de voiture, sirène de police, rotor d'hélicoptère, réacteur, vent. Elles sont synthétisées par le moteur (aucun fichier audio), sans coupure au bouclage, et fonctionnent aussi dans l'export.
- **Doppler** (case de l'Audio Source, désactivée par défaut) : la hauteur du son suit la vitesse d'approche ou d'éloignement.
- **Oreille** : pendant un plan de Timeline, la caméra du plan ; au volant, la voiture ; sinon l'Audio Listener ou le joueur, comme avant.
- Le trailer place une source sur chaque véhicule (Position Constraint) : sirènes des poursuivants, moteurs, rotors, réacteurs, et le vent sur la plaine.

## Modèles
Bibliothèque intégrée (GLB) : SWAT et soldats Quaternius, voitures, cônes, débris Kenney Car Kit, hangars Space Kit, bâtiment City Kit, arbres et rochers Nature Kit. Les avions et hélicoptères sont des formes procédurales (aucun GLB d'aéronef dans la bibliothèque pour l'instant).

## Corrections moteur faites en construisant la démo
- Les véhicules procéduraux roulaient de côté / en marche arrière : longueur sur Z et phares vers -Z, comme le sens de conduite.
- Un personnage IA de la bibliothèque sans collider tombait sans fin sous la gravité Rapier.
- Les commandes du joueur, le HUD et le menu du jeu sont neutralisés pendant une cinématique.
- Après un changement de scène en Play, la caméra 3D suit à nouveau le joueur de la nouvelle scène (elle restait sur l'ancienne cible).
- Le transport en atterrissage piquait du nez (dépassement de la courbe) : tangage limité à ±15°, segments verticaux gardent le cap.

## Avertissements dans l'Inspector
Sous le nom de l'objet, avant Play, sans bloquer le lancement :
- **Playable Director** : piste mal écrite, plan caméra qui cite un objet absent ou qui n'est pas une Camera, plan ou signal placé après la fin de la Timeline, « passable » sans bandes noires ni blocage des commandes, fondus plus longs que la Timeline ou ignorés parce qu'elle boucle ;
- **Spline Animate** : points, vitesse ou accélération invalides ;
- **Timeline Trigger** : ID de Director absent, objet supprimé ou sans Playable Director.

Dans le trailer : la poursuite s'ouvre sur un fondu depuis le noir (1,4 s), la porte se ferme sur un fondu au noir (1,1 s) avant le chargement de WARLIKE ONE, et le transport Atlas freine avant de se poser.
