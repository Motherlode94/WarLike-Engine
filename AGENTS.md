# Règles permanentes de développement — WarLike Engine

## Règle WL-GODOT-001 : délégation progressive de Scene et Game à Godot (13 décembre 2026)

Godot devient le backend cible réel de Scene View et Game View (2D/3D), et non une simple inspiration visuelle. La parité Unity n'est plus un objectif architectural pour ces deux vues. Les API historiques de style Unity restent des contrats de compatibilité tant que des projets les utilisent.

- WarLike conserve le Hub, l'authentification, les assets, le document de scène canonique, l'interface d'édition, l'historique, WarScript et WarNode.
- Godot doit prendre en charge le scene tree projeté, les transformations, le rendu, les caméras, les collisions, la physique, la navigation et les animations via un bridge versionné. WarLike garde les outils d'authoring et délègue leurs opérations spatiales au backend.
- Un seul propriétaire de la simulation et des transformations runtime à la fois : aucun double tick ni double moteur physique pour une même scène. Scene et Game sont des instances isolées du document ; Stop restaure exactement l'état d'édition.
- Le backend historique reste disponible et maintenu pour les corrections P0 jusqu'à certification du remplacement. Aucun changement de backend automatique pour les projets existants ; activation expérimentale explicite, retour réversible, sans perte de données.
- Ne pas réimplémenter de nouveaux systèmes Unity dans Scene/Game lorsqu'une capacité Godot couvre le besoin. Les corrections de stabilité du backend historique restent autorisées.
- Avant intégration, prouver dans un navigateur réel la faisabilité d'un runtime Godot WebAssembly embarqué et pilotable, sans présumer que l'éditeur Godot natif ou le C# natif sont disponibles sur le Web. Tester le bridge WarScript/WarNode, l'export et les limites de plateforme.
- Aucun gameplay spécifique dans le bridge. WL-COMPAT-001, WL-SCOPE-001, WL-ENGINE-001, WL-PR-005 et WL-PR-006 restent applicables.
- Aucune déclaration de migration achevée sans preuves navigateur 2D et 3D, Play/Stop, sauvegarde, réouverture et export ; voir ARCHITECTURE.md.

## Règle obligatoire WL-COMPAT-001 : rétrocompatibilité des projets et de l’interface

**Toute amélioration de WarLike Engine (UI, Inspector, Hierarchy, scène 2D/3D, moteur, assets, scripts, démos, composants et Hub) doit fonctionner avec les projets et sauvegardes déjà existants.** Cette règle s’applique aux nouveaux projets **et** à toutes les anciennes sauvegardes prises en charge. Une interface actualisée ne doit jamais être réservée aux nouveaux projets.

### Invariants non négociables

1. **Séparer données et présentation.** Les changements de menu, CSS, fenêtres, préférences, Inspector et disposition n’ont pas le droit de réécrire la scène, les entités, scripts, assets, animations, composants, sauvegardes ou paramètres de gameplay.
2. **Ne jamais effacer les projets pour résoudre un problème d’interface.** Ne pas appeler `localStorage.clear()`, ni supprimer les clés `warlike.hub.projects.v1`, `warlike.hub.project.*` ou les slots de sauvegarde de jeu pour une migration UI.
3. **Migration automatique, versionnée et idempotente.** Chaque changement de format durable comporte un numéro de version, une validation, une copie de secours et une migration qui ne s’exécute qu’une fois. Échec de migration = état initial conservé et erreur explicite ; jamais de destruction silencieuse.
4. **Respecter les préférences utilisateur.** Une nouvelle disposition par défaut peut être appliquée une seule fois lors d’une mise à niveau ; les changements manuels ultérieurs doivent rester persistants. Prévoir « Réinitialiser la disposition » et, si nécessaire, « Restaurer la disposition précédente ».
5. **Dégradation explicite.** Un composant ancien ou inconnu doit être conservé dans la représentation du projet. S’il n’est pas compatible, afficher une erreur ou un avertissement et proposer une migration ou un mode de lecture au lieu de supprimer ses données.
6. **Aucune prétention de compatibilité sans tests.** Ne pas marquer « compatible », « validé » ou « jouable » sans tests exécutés sur des sauvegardes antérieures représentatives et vérification du rendu en navigateur réel.

### Clés de stockage à protéger

- `warlike.hub.projects.v1` : index de projets.
- `warlike.hub.project.*` : projets et workspaces.
- `warlike.save.v1:*` : sauvegardes de progression.
- `warlike.prefs.v1:*` : variables persistantes, profils et champs `[Persist]` des scripts (WS.22), avec leur copie `#backup`.
- Assets importés et fichiers de projet exportés : conservation complète des données et des références.

Les préférences d’interface sont distinctes : `warlike.workspace.layout.v1`, `warlike.projectHeight`, `warlike.toolbar.expanded.v1`. Une migration de ces préférences ne touche **aucune** clé de projet ni de progression.

### Vérifications à exécuter pour chaque PR affectant l’interface ou le stockage

- Ouvrir une sauvegarde antérieure et une sauvegarde récente dans le même build.
- Comparer le nombre d’entités, leurs IDs, Transform, composants, scripts et chemins d’assets avant et après le chargement.
- Vérifier que la nouvelle interface apparaît sur les anciens projets sans action destructrice.
- Vérifier la persistance après actualisation, fermeture/réouverture et changement de projet.
- Vérifier la sauvegarde puis la réouverture et l’export du projet ; aucune perte silencieuse.
- Vérifier une migration rejouée deux fois (idempotence) ainsi que les sauvegardes corrompues, incomplètes ou inconnues.
- Tester au minimum un projet 2D et un projet 3D dans un navigateur réel, et documenter les résultats non validés.
- Exécuter les tests de régression adaptés, notamment `tests/legacy-editor-layout-migration.test.mjs`, et ajouter un test lorsqu’un nouveau bug de compatibilité est corrigé.

**Règle de livraison :** si l’un de ces points échoue, ne pas présenter la modification comme entièrement validée. Corriger, fournir une migration réversible ou signaler honnêtement la limitation.

### Application au code existant

- L’ouverture des projets passe par `js/core/project-hub.js` et `js/core/workspaces.js` ; ne pas les contourner avec une réinitialisation de l’interface.
- Les fenêtres et leur état sont gérés par `js/ui/docking.js`.
- La migration actuelle de l’ancienne disposition est versionnée et conserve une sauvegarde de l’ancien layout dans `warlike.workspace.layout.before-scene-first.v2`.
- Cette règle doit guider toute contribution humaine ou assistée par IA qui modifie WarLike Engine.

## Règle WL-SCOPE-001 : gel des nouveaux genres

**Depuis le 1er décembre 2026, ne pas ajouter de nouveau genre de jeu** tant que les « Priorités structurelles » de `ARCHITECTURE.md` ne sont pas toutes terminées et validées en navigateur réel.

### Interdit pendant le gel

- Nouveau module de genre ou de mode de jeu dans `js/core/` (par exemple `js/core/<genre>-runtime.js`, `<genre>-scene.js`, `<genre>-systems.js`).
- Nouvelle démo, nouveau kit de genre, nouveau HUD de genre dans `js/runtime/ui/`, nouvelle entrée de genre dans `game-genres.js` ou `genre-templates.js`.
- Extension fonctionnelle d'un genre existant (nouvelles armes, unités, créatures, véhicules) qui ne sert pas une priorité structurelle.

### Autorisé

- Corriger un bug d'un genre existant, avec un test de régression.
- Supprimer, fusionner ou simplifier du code de genre.
- Tout travail sur les priorités structurelles : séparation Engine/Editor, gizmos et Transform, document de scène et Play/Stop, GLB/Animator/physique/WarNode, diagnostics, compatibilité des projets.
- Typage (`// @ts-check`), découpage de gros fichiers, tests et performances du lecteur.
- Les API fondamentales de scripting de la roadmap d'apprentissage (WS.01 à WS.12 : types, Input, Transform, mathématiques, Rigidbody, collisions, requêtes physiques, GameObject, composants, cycle de vie ; puis les lots suivants WS.13 et au-delà : sauvegarde, prefabs, événements, classes, collections…). Elles ne sont pas un genre : elles permettent à chacun d'écrire ses propres comportements sans composant prédéfini.

### Lever le gel

Le gel est levé lorsque chaque priorité structurelle est cochée dans `ARCHITECTURE.md` avec le lien des tests navigateur qui la valident. Une demande de nouveau genre pendant le gel est notée dans `docs/` comme idée, sans code.

## Règle WL-ENGINE-001 : le moteur fournit des outils, pas du gameplay

**Le code du moteur (`js/core/`, `js/runtime/`) et de l'éditeur (`js/ui/`, `js/editor.js`) ne contient aucune logique propre à un jeu.** Le gameplay — règles, unités, ordres, ennemis, armes, scores, objectifs, IA d'un jeu — s'écrit dans les scripts du projet (WarScript, Blueprint / WarNode), jamais dans le moteur.

### Penser « genre », coder « outil »

Quand une demande touche aux jeux, la question à se poser est : *qu'est-ce qui manque au moteur pour que ce genre soit simple à réaliser ?* La réponse est un outil générique, utilisable par plusieurs genres et par des jeux que l'on n'a pas imaginés.

| Besoin d'un genre | Outil moteur / éditeur (oui) | Code de jeu (non) |
|---|---|---|
| Stratégie, city-builder | Caméra stratégie (déplacer, zoomer, tourner), requêtes de sélection par rectangle exposées aux scripts | Sélection d'unités, ordres, ressources, bâtiments d'un RTS |
| RPG isométrique, tactique | Grille isométrique, chemins `IsoGrid.FindPath`, hauteurs et escaliers, masquage des murs | Combat au tour par tour, classes, inventaire d'un RPG |
| Plateforme, action | Physique, collisions, Animator, Input Actions | Double saut, ennemis, power-ups d'un jeu |
| Monde ouvert | Gaia (terrain, eau, végétation, ciel, météo), outil de placement | Quêtes, PNJ, économie |

### Critères d'un outil acceptable

1. **Générique** : nommé d'après ce qu'il fait (caméra, grille, chemin, requête), pas d'après un jeu ou un genre.
2. **Piloté par des données** : réglages dans l'Inspector ou dans un composant, aucune valeur de jeu codée en dur.
3. **Accessible aux scripts** : API WarScript et, quand c'est utile, nœuds Blueprint / WarNode, pour que le gameplay se construise par-dessus.
4. **Neutre par défaut** : sans réglage, l'outil ne change pas le comportement des projets existants (WL-COMPAT-001).
5. **Testé** : tests unitaires et test en navigateur réel, Play et export Web.

### Interdit

- Ajouter dans le moteur ou l'éditeur des composants, systèmes ou panneaux qui implémentent les règles d'un jeu (unités, ordres, armes, ennemis, quêtes, scores…).
- Créer des jeux, démos ou modèles de jeu préfabriqués depuis le moteur.
- Contourner cette règle en nommant « générique » un code qui ne sert qu'un seul jeu.

Cette règle complète WL-SCOPE-001 : le gel interdit les nouveaux genres ; WL-ENGINE-001 précise que, même hors gel, le moteur sert les genres par des outils et ne code jamais leur gameplay.

## Règle WL-CI-001 : aucun fichier que deux pull requests modifient au même endroit

Deux pull requests ouvertes en même temps ne doivent jamais entrer en conflit à cause de la CI ou d'un fichier généré.

1. **`js/runtime/player.bundle.js` n'est jamais commité dans une pull request.** C'est un fichier généré d'une seule ligne : deux PR qui le commitent sont toujours en conflit. Chaque job de CI le reconstruit (`npm run build:runtime`) avant de tester, et `main` le reconstruit et le commite après la fusion. Si une PR le modifie, la CI l'arrête et donne la commande à lancer : `git fetch origin && git checkout origin/main -- js/runtime/player.bundle.js`.
2. **Aucun workflow ne nomme une branche de travail.** Pas de liste `branches: [main, feat/…]`, pas de `refs/heads/feat/…`, pas de `git push origin HEAD:feat/…` : chaque PR ajoutait son nom à la même ligne, d'où un conflit à chaque fois. Seule `main` peut être nommée.
3. `runtime-files.json` et `js/core/player-modules.js` restent commités (`npm run build:runtime`) : ce sont des listes ligne par ligne qui se fusionnent sans conflit.

`tests/ci-generated-files.test.mjs` fait respecter ces trois points.


## Règle WL-PR-005 : maximum cinq pull requests ouvertes par dépôt

**Tous les agents (ChatGPT, Codex, Claude 2D/2.5D, Claude 3D et autres contributeurs automatisés) doivent respecter une limite stricte de cinq PR ouvertes simultanément dans le dépôt concerné. Ne jamais ouvrir ni rouvrir une sixième PR.**

1. Avant de commencer un nouveau chantier destiné à une PR, consulter GitHub et compter toutes les PR dans l'état `open`, toutes branches et tous auteurs confondus. Les brouillons, PR en attente de CI, PR en conflit et PR bloquées comptent également.
2. Si le nombre est inférieur à cinq, coordonner la réservation du créneau entre agents. Vérifier de nouveau le nombre réel immédiatement avant toute création ou réouverture de PR. Les agents doivent sérialiser ces opérations via le coordinateur commun ; sans coordination fiable, s'abstenir d'ouvrir une PR en parallèle.
3. Si le nombre est supérieur ou égal à cinq, ne créer aucune nouvelle PR. Donner la priorité aux corrections, aux tests, aux conflits et à la validation des PR déjà ouvertes. Le prochain chantier reste en backlog.
4. Un créneau ne se libère qu'après confirmation par GitHub qu'une PR est fusionnée ou fermée. Ne jamais fusionner une CI rouge, fermer arbitrairement une PR utile, ni contourner la limite par un autre auteur, un brouillon ou une branche de destination différente.
5. Si GitHub est inaccessible, si le comptage est incomplet ou si l'état est incertain, ne pas ouvrir de PR. Rapporter le blocage et le nombre connu.
6. Si le dépôt dépasse déjà cinq PR, appliquer immédiatement le gel des nouvelles PR jusqu'au retour sous le plafond. Ne pas supprimer le travail existant pour réduire le compteur.

Contrôle avant chaque PR (exemple CLI) :

```sh
gh pr list --repo Motherlode94/WarLike-Engine --state open --limit 5 --json number,title,isDraft
```

Si cinq résultats sont renvoyés, le dépôt est saturé (cinq ou davantage). Une demande « go », « next » ou un enchaînement automatique ne dispense jamais du contrôle. La règle s'applique par dépôt, non par agent. Toute extension de cette règle à un autre dépôt conserve ce même plafond collectif.

Cette consigne est une règle de coordination obligatoire ; elle ne constitue pas un verrou atomique imposé par GitHub. Une simple CI lancée après l'ouverture ne peut pas empêcher la création simultanée de deux PR.

## WL-ASSET-REGISTRY-001 — Collections WarLike modulaires

Chaque collection artistique exporte ses tableaux `warlike<Collection>Models3d` et/ou `warlike<Collection>Sprites2d` dans des fichiers `js/assets/warlike-*.js` distincts. Ne pas ajouter d'import ou de spread dans `catalog.js`, `real-models-3d.js` ou `visual-asset-packs.js` pour enregistrer une collection. `npm run build:runtime` régénère l'index statique et les manifestes. En cas de conflit sur les fichiers générés, régénérer depuis l'arbre fusionné, ne jamais choisir arbitrairement un côté. Les identifiants, fichiers et formats historiques restent inchangés.

## Règle WL-QUALITY-001 : la stabilité passe avant l'évolution

Les corrections d'erreurs, de régressions, de conflits et de CI rouges sont prioritaires sur tout nouveau chantier.

La production artistique peut continuer en parallèle, à condition de rester isolée des branches de correction : une branche dédiée par lot, aucun fichier du moteur modifié pour contourner une anomalie. Un problème qui relève du moteur fait l'objet d'un rapport reproductible transmis à son responsable.

## Règle WL-PR-006 : autorisation du propriétaire avant toute publication

Un agent peut librement analyser les assets, produire des modèles, créer des branches dédiées, y faire des commits, les envoyer sur GitHub, exécuter des tests locaux, transmettre les références des fichiers aux autres agents, préparer la description d'une future PR et enchaîner sur le lot suivant.

Sans autorisation explicite du propriétaire, un agent ne peut pas :

- ouvrir une PR, même en brouillon ;
- fusionner une PR ;
- modifier directement `main` ;
- modifier la branche d'un autre agent ;
- déclencher volontairement une série de workflows CI lourds ;
- modifier Cloudflare ou R2 ;
- modifier le renderer ou les systèmes du moteur pour contourner une anomalie.

Avant toute ouverture de PR, l'agent pose cette question et attend une réponse affirmative explicite :

> Le lot [nom du lot] est terminé et disponible sur la branche [nom]. Les tests locaux donnent [résultat]. Le dépôt comporte actuellement [nombre] PR ouvertes. M'autorises-tu à ouvrir cette PR ou dois-je continuer la production sur une autre branche ?

Cette autorisation reste obligatoire même si le dépôt ne compte aucune PR ouverte. Un « go » ou un « next » ne vaut pas autorisation d'ouvrir une PR. En attendant, la production continue sur une autre branche.
