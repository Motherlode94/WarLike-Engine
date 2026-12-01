# Objets persistants (autoloads) — 1er décembre 2026

Un objet marqué **Persistant** dans l'Inspector n'est pas détruit quand le jeu change de scène : il passe dans la scène suivante avec ses enfants, ses variables et ses scripts en cours. C'est l'équivalent des autoloads de Godot et de `DontDestroyOnLoad` dans Unity. Usages typiques : compteur de score, musique, règles de partie.

## Utilisation

1. Créer l'objet dans la première scène du jeu (par exemple un objet vide « Score » avec son Blueprint ou son script).
2. Cocher **Persistant** dans l'en-tête de l'Inspector.
3. Changer de scène avec l'action Blueprint *Charger une scène* : l'objet est toujours là dans la nouvelle scène.

## Règles

- L'objet lui-même est déplacé, pas une copie : ses scripts continuent, ses variables gardent leur valeur.
- Ses enfants dans la Hierarchy voyagent avec lui.
- Revenir dans la scène où il a été créé, ou la recharger, ne le duplique pas : l'exemplaire qui a voyagé remplace celui de la scène, **et reprend son ID** : ce qui le cible par ID dans cette scène (Blueprint, caméra, script) le retrouve après un aller-retour.
- Si son ID est déjà pris dans une autre scène, il en reçoit un libre le temps d'y être ; ses enfants suivent.
- Rangé sous un parent qui n'est pas persistant, il quitte ce parent en partant et devient un objet racine, à la place où il se trouve. Il ne se raccroche pas à l'objet qui porte l'ID de son ancien parent dans la scène suivante.
- Ses scripts JavaScript / TypeScript continuent comme ses WarScripts : champs conservés, pas de second `Start` ni de second `OnEnable`, `Time.time` qui ne repart pas de zéro.
- Son Blueprint « Au démarrage » ne s'exécute qu'une fois, pas à chaque scène.
- Avec « conserver la progression », la scène quittée ne garde pas de copie de l'objet.
- Un objet détruit pendant le jeu ne voyage plus.

## Données

Un seul champ facultatif sur l'objet : `persistAcrossScenes: true`. Il n'est pas écrit quand la case est décochée, donc les scènes existantes sont inchangées et se comportent comme avant. Pendant Play, l'objet qui a voyagé porte `_persistOrigin` (scène et ID d'origine) pour reconnaître son double.

## Limites

- Un objet persistant qui référence par ID un objet d'une scène précise perd sa cible en changeant de scène.
- Les Blueprints « une seule fois » autres que « Au démarrage » peuvent se redéclencher dans une nouvelle scène.
- Un Blueprint du voyageur en pleine attente (« Attendre ») est interrompu par le changement de scène, comme ceux des autres objets.
- Les variables déclarées au niveau du module d'un script JavaScript sont remises à leur valeur de départ quand la scène change (les scripts sont préparés à nouveau) ; ce qui doit durer va dans `ctx.fields`.
- Un objet persistant relu depuis une sauvegarde est un nouvel objet : ses scripts reçoivent `OnEnable` (pas `Start`), comme tout objet d'une partie chargée.
- Revenu dans sa scène d'origine, l'objet qui avait quitté son parent reste un objet racine.

## Vérifié dans un navigateur (1er décembre 2026)

`npm run test:travel:browser` (Chrome, rendu logiciel) joue un jeu à deux scènes, en 2D et en 3D, dans le Play de l'éditeur et en jeu exporté servi depuis son propre dossier. L'objet persistant porte un Blueprint, un WarScript et un script JavaScript, a un enfant, et est rangé sous un parent ordinaire ; dans le niveau, son ID et celui de son parent appartiennent à d'autres objets. Les changements de scène, la sauvegarde et le chargement sont demandés au clavier et faits par les Blueprints du jeu.

- menu → niveau : l'objet et son enfant voyagent, les autres restent ; compteurs WarScript et JavaScript qui continuent ; « Au démarrage », `Start` et `OnEnable` une seule fois ; `Time.time` qui continue ; position inchangée ; plus de parent ;
- niveau → menu : un seul exemplaire, avec son ID d'origine et son état ;
- sauvegarde dans le niveau puis chargement depuis le menu : un seul exemplaire, compteurs repris, et il voyage encore ;
- jeu exporté fermé puis rouvert sur « Continuer la sauvegarde » : même résultat ;
- la question « Autoriser les scripts ? » n'est posée qu'une fois, au lancement ;
- dans l'éditeur : la Hierarchy suit le jeu dans le niveau, et Stop rend la scène et le projet tels qu'ils étaient.

Défauts trouvés par ce passage et corrigés : la scène éditée n'était pas celle que Play retrouvait ; la question des scripts revenait en plein jeu ; l'ID d'origine était perdu au retour ; l'objet rangé sous un parent se raccrochait à un inconnu ; en JavaScript, `OnEnable` était rappelé, l'horloge repartait de zéro, et après un changement d'ID le script lisait l'objet qui avait pris son ancien ID.

**Coop LAN** (`npm run test:lan:browser`, 2D et 3D) : le jeu exporté est servi par son propre serveur Python, un hôte et un invité y jouent. Quand l'hôte change de scène, les deux se retrouvent dans la nouvelle scène avec un seul exemplaire de l'objet persistant, sous le même ID des deux côtés ; son script JavaScript continue de compter (l'invité le voit par la variable partagée) ; au retour il reprend son ID d'origine des deux côtés.

Non vérifié : Firefox, Safari et Edge (les essais automatiques ne tournent que dans Chrome).

**C# local : non exécuté.** La machine d'essai n'a ni .NET 8 ni bubblewrap et ne peut pas les installer. À la lecture du code seulement (`js/core/runtime-session.js`, `csharp/WarLike.Bridge/Program.cs`) : à chaque changement de scène le moteur renvoie la scène au pont C#, qui recrée son monde. Le script C# d'un objet persistant redémarre donc à chaque scène (`Awake` et `Start` rejoués, champs remis à leur valeur de départ), contrairement à ses WarScripts et à ses scripts JavaScript. À confirmer sur une machine qui a le pont.

Code : `carryPersistentObjects` dans `js/core/scene-progress.js`, appelé par `applySessionChange` (`js/core/game-session.js`). Tests : `tests/persistent-objects-autoload.test.mjs`, `tests/scene-travel.test.mjs`, `scripts/test-scene-travel-browser.mjs`.
