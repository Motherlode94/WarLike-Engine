# Extension FPS : arme, arsenal, ramassages, vagues d'ennemis (30 novembre 2026)

Complète ce que le moteur avait déjà pour le tir à la première personne (modèle d'arme avec dispersion, recul, visée, rechargement et zones de dégâts ; HUD de combat). L'extension est en **3D** uniquement. Elle fonctionne dans l'éditeur (Tester), le lecteur et les jeux exportés.

## Composants (Add Component › Gameplay › FPS)

| Composant | Rôle |
| --- | --- |
| **FPS · Arme** | L'arme du joueur : fusil d'assaut, pistolet-mitrailleur, pistolet, fusil à pompe ou fusil de précision. Dégâts, cadence, chargeur, réserve et portée se règlent ; `-1` garde la valeur du préréglage. Sons en option. |
| **FPS · Arsenal** | Plusieurs armes portées. Touches 1 à 9 ou molette pour changer. Chaque arme garde son chargeur et sa réserve. Nombre d'armes maximum, arme de départ, durée du changement. |
| **FPS · Ramassage** | Munitions, soin ou arme, pris en marchant dessus. Rayon, réapparition après un délai, rotation sur place, son, signal Blueprint. |
| **FPS · Vagues d'ennemis** | Copie un ennemi modèle, vague après vague, en cercle autour de l'objet. La vague suivante part quand la précédente est éliminée. Santé en plus par vague, retrait des ennemis tombés, victoire à la fin. |

« FPS · Arme » enregistre le composant `fpsWeapon` que le moteur lisait déjà : un joueur armé dans un ancien projet garde son arme, et la retrouve maintenant dans l'Inspector.

Règles à connaître :

- Les armes ne tirent qu'en vue à la première personne (rig de caméra « First Person », ou caméra de scène en « First Person »).
- Sans Arsenal, le joueur porte une seule arme : une arme ramassée la remplace. Avec un Arsenal plein, l'arme ramassée remplace celle en main. Une arme déjà portée donne deux chargeurs.
- Un ramassage de munitions sert l'arme en main. Un soin n'est pris que si le joueur est blessé.
- Les ennemis des vagues apparaissent à la hauteur de l'objet « Vagues » : le poser au niveau du sol, dans un espace dégagé (aucun contrôle des murs).

## Dans l'éditeur

- **GameObject › FPS** : Joueur FPS, Ennemi · assaillant (corps à corps), Ennemi · tireur (à distance, composant Combat existant en mode arme à feu), Vagues d'ennemis, Ramassage · munitions / soin / arme.
- **GameObject › FPS › Kit de départ FPS (jouable)** : ajoute à la scène 3D ouverte une arène fermée avec des abris, un joueur armé, un ennemi modèle (inactif), trois vagues (3, 5 puis 8 assaillants), un tireur et quatre ramassages. Une seule étape d'annulation. Les objets existants ne sont pas touchés, à une exception près, écrite dans la Console : si la scène a déjà un joueur, c'est lui qui est équipé (caméra en première personne, arme, arsenal ; ce qu'il avait est gardé) au lieu d'en créer un second. Si la scène a déjà un grand sol, l'arène n'est pas ajoutée.
- Dans un projet 2D, les entrées sont grisées (« Projet 3D ») et le menu de création rapide affiche un message.
- Si une caméra de scène active n'est pas en « First Person », la Console le signale : les armes ne tireraient pas.

## En jeu

- Clic gauche ou F : tirer. Clic droit : viser. R : recharger. 1 à 9 (ou les mêmes touches d'un clavier AZERTY : & é " ' ( …) et molette : changer d'arme.
- HUD : munitions et arme en main, liste des armes portées (à partir de deux), ligne des vagues (« Vague 2 / 3 · 4 ennemis », « Vague suivante dans 3 s »), message bref après un ramassage, en plus du réticule, du marqueur de touche et des éliminations déjà présents.

## Blueprint et nœuds

Les mêmes entrées apparaissent dans l'éditeur de Blueprint et dans le graphe de nœuds, groupe « FPS · Armes et vagues » :

- Instructions : **FPS · Donner des munitions**, **FPS · Donner une arme**, **FPS · Prendre en main l'arme n°**, **FPS · Recharger**, **FPS · Lancer les vagues d'ennemis** (pour un objet « Vagues » dont « Démarrer au lancement » est décoché).
- Conditions : **FPS · Balles dans le chargeur au moins égales à**, **FPS · Porte l'arme**.
- Les instructions d'arme visent la cible si elle est armée, sinon le joueur : une zone de déclenchement peut donc armer le joueur sans réglage.
- Variables Blueprint tenues à jour : `fps_ammo`, `fps_reserve`, `fps_magazine`, `fps_weapon`, `fps_slot`, `fps_slots`, `fps_weapons`, `fps_wave`, `fps_waves`, `fps_enemies`, `fps_kills`, `fps_wave_countdown`, `fps_waves_cleared`. Un texte d'interface lié à l'une d'elles l'affiche.

## Scripts (WarScript, JavaScript, TypeScript)

Les appels d'arme agissent sur les armes du joueur, quel que soit l'objet qui porte le script.

| Appel | Effet |
| --- | --- |
| `FPS.Ammo()`, `FPS.Reserve()`, `FPS.Magazine()` | Balles chargées, en réserve, taille du chargeur |
| `FPS.Weapon()`, `FPS.Slot()`, `FPS.Weapons()`, `FPS.HasWeapon("shotgun")` | Arme en main, son numéro, nombre d'armes, arme portée ou non |
| `FPS.AddAmmo(30)`, `FPS.GiveWeapon("sniper")`, `FPS.SwitchWeapon(2)`, `FPS.Reload()` | Commandes |
| `FPS.Wave()`, `FPS.Waves()`, `FPS.EnemiesLeft()`, `FPS.Kills()`, `FPS.WaveCountdown()` | État des vagues |
| `FPS.StartWaves()` | Lance les vagues de l'objet qui porte le script, sinon de tous les objets « Vagues » |

Armes : `assaultRifle`, `smg`, `pistol`, `shotgun`, `sniper`. En JavaScript et TypeScript : `ctx.FPS.Ammo()`. Sans arme, les lectures donnent `0`, `""` ou `false` ; les commandes lèvent une erreur claire. Les commandes ne renvoient rien. Dans le bac à sable des scripts non approuvés, les lectures datent du début de l'image.

## Corrections apportées au passage

- **Zones de dégâts.** Dans le tir FPS existant, la hauteur de l'impact était mal lue : toutes les touches comptaient « membre » (×0,75 à ×0,9 selon l'arme) et un tir à la tête n'était jamais reconnu. Corrigé : tête, corps et membres appliquent leurs multiplicateurs, le marqueur rouge et la mention « tête » apparaissent. Conséquence pour les jeux qui avaient déjà une arme FPS : les ennemis tombent plus vite sur un tir au corps ou à la tête.
- **Réglages vides.** Un réglage d'arme vide ou négatif donnait une arme inutilisable (0 balle, cadence nulle) ; il reprend maintenant la valeur du préréglage. Un `0` écrit reste `0`.
- **Scripts RTS dans le bac à sable** (extension RTS livrée plus tôt le même jour) : `RTS.Team()` renvoyait « player » ou « enemy » même pour une autre équipe, donc `RTS.Stock()` lisait le mauvais stock, et `RTS.Queue()` / `RTS.Progress()` valaient toujours 0. Les données manquantes sont maintenant transmises au bac à sable. Les scripts approuvés (exécution directe) n'étaient pas touchés.
- L'aperçu du script dans l'éditeur de scripts n'échoue plus sur un appel `RTS.*`, `FPS.*` ou `Particles.*`.

## Vérification

- Tests : `tests/fps-extension.test.mjs` (composants et anciens réglages, arsenal, ramassages, vagues, HUD, vraie séquence Blueprint, vrais scripts WarScript et JavaScript, kit, zones de dégâts) et `tests/script-sandbox-extensions.test.mjs`, qui exécute le vrai code du bac à sable pour `FPS.*` et `RTS.*`.
- Chrome, projet 3D neuf, kit créé par le vrai menu et joué : HUD, compte à rebours et première vague, touche 2, touche `"` (AZERTY), molette, tir maintenu jusqu'à une élimination, ramassages (le test place le joueur dessus), victoire après 16 éliminations (le test achève lui-même les ennemis), Stop qui restaure la scène à l'identique.
- Chrome, duel avec un tireur à 9 m : il touche le joueur à distance ; le joueur l'abat, touche comptée « tête ».
- Chrome, vraie sauvegarde puis vrai chargement en cours de partie (instructions Blueprint sur deux touches) : mêmes chargeurs, mêmes réserves, même arme en main, arme ramassée toujours portée, ramassage toujours pris, et le tir reprend.
- Jeu exporté : ZIP produit par le moteur (728 fichiers), décompressé, servi seul et joué dans Chrome : HUD, vagues, `FPS.*` en WarScript et en JavaScript, changement d'arme, tir. Aucune requête externe.
- Ancien projet 3D dont le joueur porte le `fpsWeapon` d'avant l'extension (plus un composant inconnu) : rouvert à l'identique, Inspector affiché sans rien écrire, même arme et même réserve en jeu, Stop et nouvelle sauvegarde identiques octet pour octet. Projet 2D : rien ne change, aucune variable `fps_`.
- Graphe de nœuds, en cliquant : « ＋ Action » propose le groupe FPS, « FPS · Donner une arme » affiche la liste des cinq armes, « ◇ Condition » propose les deux conditions.

## Limites

- 3D et première personne seulement. Pas d'arme affichée à l'écran, pas de flamme de bouche ni de traçante : seulement l'étincelle à l'impact. Tir instantané ; pas de projectiles, de grenades ni d'armure.
- Sauvegarde de partie : chargeurs, réserves, armes ramassées, arme en main, numéro de vague et ramassages pris sont conservés. Une partie sauvegardée avant l'extension garde les munitions de son arme. Au chargement, un rechargement en cours est abandonné et le délai avant la vague suivante repart de zéro.
- Vagues : un seul ennemi modèle par objet « Vagues ». La victoire attend toutes les vagues de tous les objets « Vagues » ; les ennemis posés à la main (le tireur du kit) ne comptent pas.
- Le tireur vise parfaitement (6 dégâts toutes les 1,1 s) ; il ne se met pas à couvert.
- L'Arsenal lit sa liste d'armes au début de la partie.
- Le signal d'un ramassage est à écouter depuis un autre objet (le ramassage disparaît en même temps).
- Le kit est volontairement simple et se perd vite si l'on ne bouge pas : la première vague est au contact en dix secondes environ. L'équilibrage est à faire par jeu.
- Les jeux qui avaient déjà une arme FPS reçoivent les nouvelles variables `fps_*`.
- Non vérifié : Edge réel, Firefox, Safari, GPU réel. La visée à la souris (capture du pointeur) n'existe pas dans le navigateur de test : les tirs y sont partis droit devant. Les sons n'ont pas été écoutés (le code s'exécute sans erreur). Manette et partie en coop locale non testées.
