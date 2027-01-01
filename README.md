# WarLike Engine + WarLike Editor — un moteur et son éditeur dans un seul dépôt

**One Engine. Unlimited Worlds.**

> Version Engine et Editor : `3.0.0-beta.12` · 23 décembre 2026 · préversion de développement.

## Nouveautés intégrées à `main` depuis la beta.12

### Gaia — créer un terrain et y placer un village

Dans une scène 3D, sélectionne un terrain. L’Inspector regroupe les outils **Terrain**, **Sculpture**, **Textures**, **Végétation**, **Eau** et **Routes**.

1. Dans **Terrain**, choisis le mode **Procédural**, un **Biome** et un profil de **Bâtiments**. Les bâtiments proposés suivent les routes existantes ou se regroupent si le terrain n’a pas de route.
2. Clique sur **Aperçu**. La vue de dessus montre le relief, le décor et les bâtiments proposés en jaune. Tu peux modifier les réglages et recalculer l’aperçu sans toucher à la scène.
3. Clique sur **Appliquer le terrain** pour remplacer le relief, les textures et le décor du terrain sélectionné. Gaia conserve les bâtiments existants et recreuse les rivières. **Annuler** rétablit l’état précédent en une opération.

Pour affiner le résultat, sculpte le relief, peins les surfaces selon la pente et l’altitude, puis règle les [transitions entre textures](docs/gaia-terrain-blending.md). La [végétation procédurale](docs/gaia-nature.md) laisse les routes dégagées. Dans **Eau**, trace une [rivière](docs/gaia-water.md) de l’amont vers l’aval ou clique dans un creux pour remplir un bassin. Dans **Routes**, ajuste le tracé et les carrefours.

- **Importer un monde 3D** — Dans **Gaia Terrain**, prévisualise un fichier `warlike.gaia.world.v1` de 1 à 16 tuiles (24 Mo maximum). **Importer dans la scène** ajoute les terrains aux objets déjà présents.
- **Créer un monde 2D** — Dans **TileMap → Monde 2D…**, génère une [carte de côté ou de dessus](docs/gaia-2d.md), ou choisis la [vue isométrique](docs/gaia-isometric.md). Sur une Tilemap existante, la génération remplace la couche de base.

### WarAI — piloter une escouade en Play et dans le jeu exporté

1. Dans **Inspector → Navigation**, ajoute **WarAI Agent** à chaque unité et **Nav Mesh Agent** sur le même objet pour les déplacements. Règle la faction et donne aux membres d’une même escouade le même identifiant dans **Escouade** (`squadId`).
2. Donne le rôle `leader` à une unité. Sur ce chef, règle **Formation d’escouade** sur une ligne (`line`), colonne (`column`), coin (`wedge`) ou grille (`grid`). Le réglage `none` désactive la formation.
3. Lance **Play** avec une faction adverse à proximité. Au calme, les membres rejoignent leur place. Au contact, ils partagent les positions par radio et peuvent concentrer leurs tirs. L’engagement, le regroupement, la recherche d’un couvert et le repli priment sur la formation.

Un agent mémorise la dernière position connue d’un adversaire et vérifie sa ligne de vue avant de tirer. Sous le feu, la suppression ralentit ses tirs et favorise la recherche d’un abri marqué `Cover`. Un ordre de déplacement manuel reste prioritaire jusqu’à l’arrivée ou à l’annulation de l’ordre.

| Action | WarScript | WarNode · groupe WarAI |
|---|---|---|
| Passer en coin sur le chef | `WarAI.SetFormation("wedge")` | `waraiSetFormation` |
| Détecter la suppression | `WarAI.IsSuppressed()` | `waraiSuppressed` |
| Vérifier si le couloir de tir est bloqué | `WarAI.IsFiringLaneBlocked()` | `waraiFiringLaneBlocked` |

Le [guide WarAI Agent](docs/warai-agent.md) détaille les réglages de perception, de combat et d’escouade. Le [planificateur](docs/warai-cognitive-core.md) répartit les calculs de perception et de décision dans le temps.

**Éditeur**

- **Écrans étroits** — La Scène est de nouveau visible sous 1100 px de large ; elle faisait 0 px de haut ([#918](https://github.com/Motherlode94/WarLike-Engine/pull/918)).
- **Script Studio** — Explorateur redimensionnable, sous-dossiers conservés ([#896](https://github.com/Motherlode94/WarLike-Engine/pull/896)). Enregistrer un script ne l'attache plus à l'objet depuis lequel l'éditeur a été ouvert ([#895](https://github.com/Motherlode94/WarLike-Engine/pull/895)).
- **Manipulation** — Sélection multiple d'assets et de dossiers, aimantation aux sommets, arêtes et surfaces, vue orthographique, Inspector modifiable pendant Play ([#895](https://github.com/Motherlode94/WarLike-Engine/pull/895)).
- **Projets et ressources** — Les projets locaux s'ouvrent sans compte ([#891](https://github.com/Motherlode94/WarLike-Engine/pull/891)). Project affiche tous les dossiers par défaut ; la vue compacte reste disponible ([#890](https://github.com/Motherlode94/WarLike-Engine/pull/890)).

**Moteur et performances**

- **Rendu Gaia** — Le moteur réduit le nombre de triangles sur les zones planes de couleur uniforme et les tronçons de route rectilignes. Il conserve les virages, les changements de pente et les données de terrain éditables ([#1015](https://github.com/Motherlode94/WarLike-Engine/pull/1015)).
- Sur une scène de test d'une cinquantaine d'unités, sélectionner un objet passe de 2 600 à 80 ms, et les scripts d'environ 660 à 30 ms par image ([#898](https://github.com/Motherlode94/WarLike-Engine/pull/898)). La hiérarchie ne recalcule que les branches déplacées ([#921](https://github.com/Motherlode94/WarLike-Engine/pull/921)). Mesuré sans carte graphique : **60 images/s n'est pas certifié**.
- Les modèles GLB identiques sont regroupés à l'affichage pour les scènes denses ([#893](https://github.com/Motherlode94/WarLike-Engine/pull/893)).
- Les clics et les scripts reconnaissent le Box Collider 3D des anciennes scènes ([#892](https://github.com/Motherlode94/WarLike-Engine/pull/892)).

**Modèles WarLike Originals**

- **Soldats** — Dans chacune des 7 armées, les 16 rôles portent 16 armes différentes ; 20 armes sont aussi disponibles seules ([#899](https://github.com/Motherlode94/WarLike-Engine/pull/899), [documentation](docs/warlike-military.md)).
- **Véhicules armés** — *GameObject → Séparer la tourelle et le canon* donne à chaque pièce son propre Transform, sur 45 modèles ([#919](https://github.com/Motherlode94/WarLike-Engine/pull/919), [documentation et exemple de visée](docs/warlike-turret-separation.md)).

**Limites connues**

- En 3D, `transform.forward` et `Quaternion.LookRotation` visent en miroir gauche/droite par rapport au rendu. [Détail et contournement](docs/warlike-turret-separation.md#limite-connue-du-moteur-rapport-reproductible).
- La coop locale n'est pas utilisable : la fenêtre de salon n'est plus dans le code ([#885](https://github.com/Motherlode94/WarLike-Engine/pull/885)).

## État de la version 3.0.0-beta.12

- **Scène** — Créer un GameObject vide depuis la hiérarchie ou par clic droit ne génère plus de cube. La commande Cube reste disponible pour ajouter une primitive.
- **Activation** — Un objet désactivé et ses descendants restent masqués dans la scène, même quand ils sont sélectionnés. Réactiver le parent conserve les enfants désactivés individuellement.
- **Ressources** — La vue compacte masque les catégories automatiques vides et conserve les dossiers personnels. « Tous les dossiers » rétablit l’arborescence complète sans déplacer de fichiers.
- **Vue Jeu** — Sans caméra dans la scène, la vue Jeu explique pourquoi l’écran est noir et propose d’ajouter une caméra (en Play : arrêter puis l’ajouter). Un jeu exporté garde le message seul ; voir [le relevé de prise en main](docs/onboarding-audit.md).
- **Vue Scène** — À l’ouverture d’un projet 3D, la vue Scène montre la scène : l’origine à 10 m si elle est vide, son contenu cadré sinon. Voir [la vue d’accueil](docs/scene-home-view.md).
- **Inspector** — Champs aérés, composants en rectangles à contour droit, en-tête de l’objet réorganisé, ligne de couleur et barre « Normal / Verrouiller » repositionnées. Présentation seule ; voir [la lisibilité de l’Inspector](docs/inspector-density.md).
- **Tests de session** — [CERT.06](docs/engine-cert-06.md) documente 25 cycles Play, Pause et Stop en 2D et 25 en 3D, avec réouverture et récupération des projets.

## État de la version 3.0.0-beta.11

Correctif de démarrage de l'éditeur :

- Les étapes de présentation du démarrage (à partir de l'ancrage des panneaux) sont isolées : une étape qui échoue (par exemple un module resté en cache après une mise à jour) n'empêche plus les suivantes, dont l'espace de travail de référence.
- Une garde de démarrage affiche un bandeau explicite si l'espace de travail n'est pas prêt après 12 s ou si une étape a échoué, avec le conseil de recharger sans cache (Ctrl+F5).
- Les menus Fichier, Édition, etc. sont exclusifs (un seul ouvert à la fois) et se ferment au clic à l'extérieur.
- Le menu « Affichage » de la vue Scène garde un rendu de liste déroulante même sans le style de l'espace de travail, au lieu de chevaucher la barre d'outils.

Aucune clé de projet ou de sauvegarde n'est modifiée.

## État de la version 3.0.0-beta.10

Cette version regroupe les améliorations intégrées à main avant sa préparation :

- [CAM.02 (#819)](https://github.com/Motherlode94/WarLike-Engine/pull/819) : déplacement RTS à la souris, panoramique et orbite.
- [OPT.01 (#820)](https://github.com/Motherlode94/WarLike-Engine/pull/820) : réduction des allocations et calculs de synchronisation physique.
- [CAM.03 (#821)](https://github.com/Motherlode94/WarLike-Engine/pull/821) : zoom RTS 3D vers le pointeur.
- [FIX Canvas (#822)](https://github.com/Motherlode94/WarLike-Engine/pull/822) : visibilité de travail des Canvas et descendants, distincte de leur activation en jeu.
- [CAM.04 (#829)](https://github.com/Motherlode94/WarLike-Engine/pull/829) : navigation RTS optionnelle par clic et glissement sur la minimap.

> **Révisé le 26 décembre 2026.** La migration vers Godot annoncée avec cette version est abandonnée : WarLike garde son propre moteur, et Godot n'est qu'une référence d'ergonomie.

WarLike conserve son éditeur, son document de scène, WarScript et WarNode. Voir [ARCHITECTURE.md](ARCHITECTURE.md).

Les lots ED.SC, ED.UI, GODOT.01 et OPT.02 restent des chantiers distincts ; leur présence sur une branche ou dans une PR ne constitue pas une livraison dans cette version. Les performances GPU réelles et la validation complète d'IRON DEFIANCE restent à mesurer.


> **Documentation.** [Guide du moteur](docs/engine-guide.md) · [Guide de l'éditeur](docs/editor-guide.md) · [Index de tous les documents](docs/README.md)

> **Politique de création (20 novembre 2026).** WarLike Engine ne propose plus de jeux de démonstration préinstallés. Un nouveau projet 3D contient uniquement Main Camera, Terrain et Directional Light ; un nouveau projet 2D ne contient qu’une caméra 2D. Chaque créateur construit son propre gameplay, ses personnages et ses animations à partir des ressources et composants du moteur. Les anciennes scènes de certification sont conservées uniquement comme fixtures techniques et ne sont plus proposées dans les menus de création. Les projets existants ne sont pas effacés.


## À l'origine de WarLike Engine — l'histoire de son créateur

**WarLike Engine est un projet personnel de Hardi MBANVU (HardieBay), originaire de Kinshasa, en République démocratique du Congo.** Artiste et développeur, il réunit dans son parcours la composition, le rap, le chant, le beatmaking, la guitare, l'illustration et le développement logiciel.

Sa démarche part d'un intérêt concret : **comprendre comment une idée devient un programme qui fonctionne réellement**. Après s'être investi dans la création musicale et les outils numériques, il s'est tourné vers la programmation et les moteurs de jeux pour ne plus seulement utiliser des logiciels conçus par d'autres, mais apprendre à créer les siens.

WarLike Engine est né de cette ambition : disposer d'un **moteur de jeux 2D et 3D qu'il puisse comprendre, programmer et faire évoluer**, directement depuis le navigateur. Le projet s'inspire de l'ergonomie d'Unity pour la création de scènes, l'Inspector, les GameObjects, les composants, les animations et le cycle Play/Stop, tout en développant sa propre identité avec **WarScript** et **WarNode**.

Pour son créateur, l'expérience de développement compte autant que la liste des fonctionnalités. Une caméra qui réagit immédiatement à la souris, un Gizmo qui déplace l'objet dans la bonne direction ou un script dont l'effet apparaît en Play sont des éléments fondamentaux. L'objectif est que **WarLike Engine donne envie d'apprendre à coder et de créer des jeux**, sans devoir constamment lutter contre l'éditeur.

L'ambition dépasse un moteur isolé. WarLike Engine appartient à l'écosystème **WarLike**, aux côtés d'outils de production musicale, de création visuelle, de bibliothèques d'assets et de services Web. Ces produits sont pensés comme des logiciels complémentaires ; leurs interconnexions restent soumises à leur état réel de développement et de validation.

> **« Créer sur mon propre moteur, voir mon code prendre vie et avoir encore plus envie de programmer. »** — intention de création exprimée par le fondateur, reformulée pour cette présentation.

**WarLike Engine est encore en développement.** Cette histoire présente une intention et un parcours, pas une certification de parité avec Unity ni une promesse que toutes les fonctionnalités prévues sont terminées.

Pour découvrir la vision et les étapes du projet, lire le [contrat de certification Unity Feeling](docs/unity-feeling-acceptance.md).

---

## Collision et Trigger2D — événements WarScript / WarNode

Le moteur émet désormais les événements natifs `Enter`, `Stay` et `Exit` pour les **BoxCollider2D solides** et **zones Trigger2D**. WarScript prend en charge les callbacks sans paramètres `OnTriggerEnter2D()` et `OnCollisionEnter2D()` (ainsi que Stay/Exit), avec `trigger.otherId`, `trigger.otherName`, `collision.otherId` et `collision.otherName`. WarNode/Blueprint propose les événements `triggerEnter2d`, `triggerStay2d`, `triggerExit2d`, `collisionEnter2d`, `collisionStay2d`, `collisionExit2d` sur l'objet qui possède le collider. Les scènes sans script conservent leurs collisions. [Guide complet Physics2D](docs/physics2d-contact-events.md). La prise en charge des formes Circle/Capsule reste à développer.

## Tilemap Editor et Sprite Animation 2D

Dans WarLike Editor, le mode 2D dispose désormais d'une palette **Tilemap** pour peindre et effacer des cellules directement dans la scène ; les murs et pierres possèdent des collisions réelles en Play. Le moteur sait également lire une **Sprite Sheet PNG horizontale** avec vitesse d'animation, boucle et prévisualisation. Ces ajouts font partie de la [PR complémentaire au chantier #63](https://github.com/Motherlode94/WarLike-Engine/pulls) ; leur validation CI/navigateur reste requise. Lire le [guide Tilemap et animation 2D](docs/tilemap-and-sprite-animation-2d.md).

## Mode 2D — caméra et création d'objets

WarLike Editor dispose d'un catalogue **Objets 2D** : Main Camera 2D, joueur, sprite/rectangle, plateforme, trigger et corps physique. La **Camera2D** est un GameObject natif de la scène : elle peut rester fixe ou suivre un personnage avec zoom et lissage, sans remplacer la vue d'édition. Ces premières commandes sont intégrées à la [PR #63](https://github.com/Motherlode94/WarLike-Engine/pull/63), dont les tests restent à valider. Consulter le [guide WarLike 2D et les limites actuelles](docs/editor-2d-workflow.md).

## Découvrir WarScript — le langage de gameplay de WarLike

**WarScript**, écrit **`.wls`**, permet de donner un comportement aux objets d'un jeu WarLike sans avoir besoin de connaître tout JavaScript ou C#. Par exemple : faire tourner une porte, déplacer un personnage, réagir à une touche ou déclencher un événement de gameplay.

Il est **inspiré de la syntaxe C# et du cycle de vie MonoBehaviour de Unity**, mais **ce n'est ni C# complet ni le moteur Unity**. WarLike Engine interprète WarScript directement dans le navigateur, pendant **Play** et dans les **jeux Web exportés**. L'outil permettant de l'écrire se trouve dans **WarLike Editor → Script Studio**. Un seul dépôt contient le moteur et l'éditeur.

### Premier exemple : faire tourner un GameObject

Voici un fichier `Tourner.wls` complet :

```csharp
public float speed = 45;

Start() {
    Log("La rotation commence !");
}

Update() {
    Rotate(speed * Time.deltaTime);
}
```

**Explication, ligne par ligne :**

- `public float speed = 45;` définit une vitesse de rotation en **degrés par seconde**. Le champ est réglable pour chaque GameObject depuis l'Inspector.
- `Start()` s'exécute **une seule fois** au lancement du comportement actif.
- `Log(...)` affiche un message dans la Console du moteur.
- `Update()` s'exécute à chaque image de simulation active.
- `Time.deltaTime` est le temps écoulé (en secondes) depuis l'image précédente : multiplier la vitesse par cette durée évite de dépendre directement des FPS.
- `Rotate(...)` fait tourner l'objet auquel le script est attaché.

### Tester ce script en cinq étapes

1. Dans **WarLike Editor**, ouvrir une scène et sélectionner un GameObject dans la **Hierarchy** (ou créer un Cube dans une scène 3D).
2. Dans l'**Inspector**, choisir **Ajouter un composant → Jeu Web → WarScript · C# simplifié**.
3. Cliquer sur **Modifier le WarScript** pour ouvrir **Script Studio**, puis écrire ou coller le code ci-dessus dans un fichier `.wls`.
4. Cliquer sur **Vérifier / compiler**, enregistrer avec **Ctrl+S**, puis ajuster la valeur `speed` dans l'Inspector.
5. Cliquer sur **Play** : l'objet tourne et la Console affiche le message. **Stop** rétablit la scène d'édition. En cas d'erreur, la Console indique le nom de l'objet ainsi que la ligne et la colonne du script.

### Un deuxième exemple : répondre à la touche E

```csharp
public bool opened = false;

Update() {
    if (Input.GetKeyDown("e")) {
        opened = !opened;
        Log(opened);
        Signal("door:toggle");
    }
}
```

La touche **E** change la valeur `opened` et émet un **signal** nommé `door:toggle`. Un graphe **WarNode / Blueprint** configuré pour écouter ce signal peut réagir. **Cet exemple ne crée pas automatiquement une animation d'ouverture de porte** : il faut encore relier le signal à une action de gameplay.

### Les notions essentielles

| Notion | Sens pour un débutant |
| --- | --- |
| **GameObject** | Un objet de la scène, par exemple un personnage, un cube ou une porte |
| **Component** | Une capacité attachée à cet objet : Collider, Audio, Animator, WarScript… |
| **WarScript** | Un composant dont le comportement est écrit en `.wls` |
| **Inspector** | Le panneau où l'on règle les valeurs propres à cet objet |
| **`Awake()` / `Start()`** | Initialisation du comportement |
| **`Update()` / `FixedUpdate()`** | Logique par image / logique au pas de simulation |
| **`Input.GetKeyDown("e")`** | Détecte le moment où l'utilisateur presse la touche E |
| **`Move(x,y,z)`** | Déplace l'objet en mètres avec les règles de collision du moteur |
| **`transform.position`** | Position de l'objet dans la scène, en mètres |
| **`Get` / `Set` / `Signal`** | Échange de données et d'événements avec le système Blueprint |

### WarScript, JavaScript, TypeScript ou C# ?

| Langage | Quand le choisir | Dans un export Web autonome ? |
| --- | --- | --- |
| **WarScript `.wls`** | Apprendre et programmer rapidement le gameplay avec une syntaxe proche de C# | **Oui**, par l'interpréteur WarScript intégré |
| **JavaScript `.js`** | Créer des comportements Web avec les APIs de script prises en charge par WarLike | **Oui**, dans le périmètre du runtime Web |
| **TypeScript `.ts`** | Profiter du typage et des diagnostics pendant l'édition | **Oui**, après compilation en JavaScript à jour |
| **C# natif `.cs`** | Utiliser le bridge local .NET et l'API MonoBehaviour native | **Non**, les composants C# actifs bloquent actuellement l'export autonome |

**Limites à connaître avant de commencer :** WarScript est volontairement plus petit que C#. Il prend en charge les boucles `for`, `break`, `continue` et les méthodes typées avec paramètres et retour de valeur. Les boucles `foreach`, les tableaux, les coroutines, les classes héritées personnalisées et les bibliothèques .NET restent hors du périmètre. Les scripts sont bornés en taille et en temps d'exécution pour éviter de bloquer la simulation. Un `.wls` ne peut pas utiliser directement `using UnityEngine;`.

**Pour aller plus loin :** [Guide complet WarScript : syntaxe, API, cycles de vie et restrictions](docs/warscript.md) · [Comparatif des langages de scripts](docs/script-languages.md) · [WarLike Engine vs WarLike Editor](docs/unity-6000-6-web-architecture.md).

---

## Toolchain complémentaire — Rust, Python, WGSL (expérimental)

WarLike Engine et WarLike Editor restent des applications Web TypeScript/JavaScript. Des outils **optionnels**, non utilisés automatiquement par le runtime, sont disponibles : [Rust (noyau géométrique), Python (audit GLB) et WGSL (shader WebGPU pilote)](docs/engine-toolchain-rust-python-wgsl.md). L'objectif est de valider leur valeur avant intégration, sans imposer de dépendance au navigateur ni modifier le build actuel.


**Références de conception : ergonomie Unity pour l'édition ; Godot comme référence d'ergonomie pour les viewports et la manipulation des scènes, jamais comme dépendance (WL-GODOT-001, révisée le 26 décembre 2026).** Le dépôt `Motherlode94/WarLike-Engine` contient deux modules logiques : **WarLike Engine**, runtime qui doit faire fonctionner les jeux dans le navigateur et leurs exports, et **WarLike Editor**, application Web de création de scènes, scripts, assets et builds. L'Editor dépend de l'Engine ; **le jeu exporté ne dépend pas de l'Editor**. Il ne s'agit ni d'un second dépôt ni d'une compatibilité binaire avec Unity.

**Documentation centrale :** [Architecture Web Unity 6000.6 et différence Engine / Editor](docs/unity-6000-6-web-architecture.md) · [Architecture du dépôt](ARCHITECTURE.md) · [Scripts et leurs limites](docs/script-languages.md) · [Tests Play et export](docs/runtime-acceptance.md).

> Les modules existants sont à auditer avant de déclarer une parité. Le C# natif repose actuellement sur le bridge local et ne fonctionne pas tel quel dans les exports Web autonomes.

---

> **WarLike Corps — propriété des créations originales : Hardi MBANVU.** © 2026 Hardi MBANVU. Tous droits réservés sur les éléments originaux détenus par le titulaire. Voir [Titularité et droits](PROPRIETARY.md) et [Licences des composants tiers](THIRD_PARTY_NOTICES.md). Les dépendances et assets externes conservent leurs licences ; la publication du dépôt ne protège pas la confidentialité du code.

## Reprise des parties et fins — novembre 2026

Les sauvegardes conservent maintenant l'état gagné/perdu et le texte de fin. Une ancienne sauvegarde 2D est contrôlée. [Comportement, compatibilité et limites](docs/game-save-outcomes.md).

## Snapping avancé et Bone Sockets — novembre 2026

**Snapping 3D :** la barre des Gizmos permet de choisir `Grille`, `Sommet`, `Arête` ou `Surface`, avec activation et pas configurables. Le moteur utilise les triangles réels des GLB chargés, calcule la position du sommet le plus proche ou la projection sur l'arête la plus proche dans une tolérance proportionnelle à la distance caméra, et conserve le placement de surface. Les Gizmos déplacent l'objet le long de leur axe, y compris en mode Local. La barre Scene et les Gizmos partagent l'état enregistré `warlike.snap3d.enabled`. Les modes Sommet/Arête ne sont pas re-quantifiés sur la grille.

**Sockets animés :** `boneSocketTransform3d` utilise la même matrice monde échantillonnée que la déformation glTF, avec offsets **dans le repère local de l'os**. L'orientation complète est calculée depuis les axes transformés et corrigée du cisaillement par orthonormalisation, puis convertie en angles du moteur. Un décalage angulaire XYZ est composé par multiplication des quaternions, et l'Inspector permet d'activer/désactiver l'héritage de rotation. Les références cycliques entre sockets et les parents de la Hierarchy sont refusées. Les données restent stockées dans `socket3d` et traversent la conversion scène/runtime.

**Limites :** le snapping sur sommets/arêtes considère le triangle intercepté le plus proche, pas encore tous les triangles voisins dans un index spatial (BVH) ; il n'y a pas d'accrochage automatique sur pivots et bounding boxes d'objets non-GLB. L'orientation d'un os sous shear est orthonormalisée : la géométrie graphique conserve son affine, mais un GameObject orientable par Euler ne peut pas recevoir une rotation cisaillée exacte. Les sockets ne constituent pas des joints physiques Rapier et doivent être testés visuellement sur différents rigs.

Tests : `tests/advanced-snapping-bone-sockets.test.mjs`, `tests/typed-inspector-sockets.test.mjs`, `tests/scene-raycast-placement-3d.test.mjs`.

## Éditeur 3D — placement sur triangles, Gizmos, sockets et panneaux (novembre 2026)

Cette étape améliore **l'éditeur existant**, sans ajouter de second moteur.

- **Project Browser → Scene View :** lorsqu'un GLB est chargé, le dépôt d'un asset cherche l'intersection exacte entre le rayon de caméra et les triangles chargés du modèle (y compris les positions déformées par l'Animator). Les trous d'un maillage chargé ne sont plus « sélectionnés » par une boîte englobante. En absence de surface interceptée, le placement retombe sur le plan du sol. **Maj** lors du dépôt demande un alignement sur la normale.
- **Gizmos :** commandes Global/Local, axes X/Y/Z indépendants pour déplacer, tourner ou redimensionner, et pas de snapping configurable en mètres, partagé avec la barre de l'éditeur. Ces opérations restent des outils légers basés sur le mouvement de pointeur ; des poignées à interaction par plans et pivots arbitraires sont encore à faire.
- **Sockets :** la section « Bone Socket » de l'Inspector choisit un GameObject possédant un rig glTF, un os et un offset XYZ. Lorsqu'un poseur glTF est actif, les positions de l'asset attaché sont mises à jour à partir de la pose osseuse de l'Animator. L'orientation reprend pour l'instant celle de l'objet parent : l'héritage exact de la rotation de l'os, les contraintes de physique et le retargeting doivent encore être finalisés.
- **Inspector typé :** les instances de composants exposant un dictionnaire `properties` déclaratif (types `number`, `boolean`, `color`, `string`, `vector3`, `enum`) peuvent afficher des champs validés et écrire dans les données avec historique Undo/Redo. Ce mécanisme ne signifie pas que toutes les classes C# et tous les scripts natifs y sont automatiquement connectés.
- **Docking :** des fenêtres détachées Hierarchy, Inspector et Project peuvent être regroupées en onglets en faisant glisser l'en-tête d'une fenêtre flottante sur une autre. Les groupes et leurs dimensions sont persistés dans le layout. Le docking libre multi-splits (arbre de zones) de Unity reste une évolution distincte.

Tests : `tests/scene-raycast-placement-3d.test.mjs` et `tests/typed-inspector-sockets.test.mjs`. Les validations CI ne remplacent pas un test navigateur de la Scene View, des rigs GLB et des dispositions de fenêtres.

## Collisions affines exactes — BoxCollider + Rapier (novembre 2026)

Les **BoxColliders 3D** disposant d'une transformation affine (`worldMatrix3d` et `matrixReference3d`) utilisent maintenant un **convex hull Rapier** construit depuis leurs huit coins effectivement transformés (mètres, offsets inclus). Le volume obtenu correspond exactement au *parallélépipède* d'un BoxCollider sous rotation, échelle non uniforme et *shear*, plutôt qu'à une boîte orthogonale de substitution. Les sommets sont convertis en espace local du rigidbody afin de conserver les translations et rotations natives de Rapier.

La forme du collider est reconstruite lorsque la géométrie affine change, mais pas pour une translation seule. La création de hulls dégénérés est refusée. Les comportements dynamiques, kinematic et statiques utilisent la même géométrie de volume dans Rapier. Les erreurs de génération et les formes incompatibles sont visibles dans la console et dans le statut 3D ; ces objets perdent **explicitement** la collision plutôt que de recevoir une fausse collision.

**Limites obligatoires :** le hull est exact **pour le BoxCollider défini**, pas pour la surface d'un modèle GLB arbitraire, notamment concave. Une capsule ou une sphère soumise à un shear n'est pas actuellement un collider exact ; elle est signalée comme incompatible. Les collisions sur le moteur physique alternatif `builtin`, les raycasts/picks de l'éditeur hors Rapier et les maillages GLB concaves ne sont pas convertis par ce mécanisme. Ils exigent un pipeline de maillages/compound et des tests dédiés.

Vérification : `tests/sheared-box-rapier.test.mjs` comporte les coordonnées des huit sommets, offsets, quaternion de corps, changement de forme, erreur de géométrie dégénérée et un véritable test de raycast contre Rapier WASM.

## Scene View 3D — Affine WebGL, Gizmos et Rapier (novembre 2026)

- **WebGL :** le vertex shader accepte `uAffineMatrix` (matrice de correction 4×4) et `uAffineNormal` (inverse-transposée 3×3). Les GLB, primitives et objets composés peuvent donc conserver leur position et leur *shear* lorsque le document v2 contient une transformation affine non décomposable en TRS. Les matériaux et normales continuent d'utiliser les données originales.
- **Hierarchy :** `updateEditorEntityHierarchy3d` recalcule les matrices monde des enfants, conserve `localMatrix3d` comme transformation parent-relative et accepte les modifications directes de l'Inspector. Le changement de parent en mode 3D conserve la transformation mondiale.
- **Gizmos :** les déplacements et rotations conservent `worldMatrix3d` et actualisent la référence locale. Le glisser-déposer sur le canvas met également à jour le graphe.
- **Rapier :** les corps dynamiques restent maîtres de leur position mondiale pendant Play. Leurs nouvelles positions/rotations mettent à jour l'affichage affine, sans supprimer le cisaillement de la matrice visuelle. Les enfants purement graphiques suivent les transformations de leurs parents.
- **Limite physique importante :** Rapier ne représente pas directement le *shear* dans la pose d'un rigidbody. Les BoxColliders cisaillés possèdent désormais un convex hull exact du volume de la boîte transformée ; les capsules, sphères et GLB concaves ne sont pas couverts par ce mécanisme. Le moteur ne doit pas annoncer une collision exacte sous *shear*.
- **Validation :** `tests/affine-render-3d.test.mjs`, `tests/editor-hierarchy-3d-runtime.test.mjs` et `tests/affine-rapier-3d.test.mjs`. Vérifier également le rendu visuel sur les modèles GLB riggés et les colliders réels dans un navigateur WebGL.

## Noyau mathématique 3D de WarLike Engine

Le **[Math Core v1](docs/math-core-v1.md)** fournit des opérations de vecteurs, quaternions, matrices 4×4 column-major, inversion à pivot partiel, intersections rayon/boîte, barycentres, géométrie de segments et accumulation du temps physique. Les hiérarchies de Transform du Scene Graph v2, les déplacements des gizmos et les offsets de collision de caméra utilisent ce noyau commun. Des tests de précision, de stabilité numérique et d'intégration couvrent le module.

## Transformations hiérarchiques 3D — noyau matriciel

Le graphe de scène v2 (`js/core/scene-graph-v2.js`) fournit désormais des matrices 4×4 affines **column-major** : `composeTransformMatrix`, `multiplyMatrix4`, `invertMatrix4`, `worldTransformMatrices`, `setLocalTransform` et `reparent(scene,id,parentId,{keepWorld:true})`. Les matrices mondiales sont calculées à partir des transformations locales et des parents. Le changement de parent préserve **exactement** la matrice monde ; si l'échelle non uniforme produit du *shear*, le Transform conserve une matrice affine `matrix` / `matrixMode:'affine'` plutôt que de perdre l'information dans une décomposition TRS. Un parent non inversible entraîne une erreur et ne change pas la scène. Les éditions TRS explicites effacent la surcharge affine.

Le pont `js/core/scene-contract.js` convertit les poses des entités historiques (coordonnées mondiales) en transformations locales du graphe v2 et reconstruit les poses mondiales lors du retour au runtime. **Mise à jour :** cette limite historique est levée pour le rendu des matrices affines et les BoxColliders cisaillés. Voir les sections « Scene View 3D » et « Collisions affines exactes » ci-dessus. Les interactions et collisions sur les modèles complexes restent à valider. Les tests figurent dans `tests/scene-graph-transforms.test.mjs`.

## Éditeur unifié — Hierarchy, Inspector, Project et fenêtres (novembre 2026)

L'éditeur existant est conservé. **Hierarchy** affiche maintenant les relations `parentId` de la scène, avec indentation, repli/dépli, sélection synchronisée vers l'Inspector et glisser-déposer d'un GameObject sur un autre pour changer son parent. Glisser un objet sur l'en-tête de scène le ramène à la racine. Les opérations empêchent les cycles et les parents inexistants.

**Suppr**, **Ctrl/Cmd+D** et **couper/copier/coller** traitent désormais le sous-arbre complet ; les nouveaux IDs et les références `parentId` sont remappés au collage. Les opérations enregistrent l'historique existant. Le **Project Browser** conserve son drag/drop 2D et 3D avec placement sur le plan de scène, tandis que le Window Manager existant conserve fenêtres flottantes, ancrage simple, redimensionnement et dispositions persistées. Les contrôles Inspector existants continuent à notifier le rendu et à alimenter Undo/Redo.

**Limites :** ce changement n'ajoute pas encore une hiérarchie complète des transformations 3D héritées entre parents/enfants, un docking par arbre d'onglets à la Unity, ni un système général de propriétés typées pour tous les scripts. Ces mécanismes devront être implémentés et testés indépendamment avant de les annoncer comme compatibles Unity.

## Nouveau — Import de packs WarLike Library (novembre 2026)

Ouvrir `asset-store/library-import.html` pour un prefab individuel GLB ou PNG, ou `asset-store/library-bundle.html` pour un bundle `warlike.library.bundle.v2` contenant jusqu'à **16 modèles/sprites/scripts** pour **32 Mo** au total. Les données sont vérifiées avant écriture (tailles, extensions, identifiants, empreintes SHA-256, structure GLB ou en-tête PNG). Les modèles et sprites sont installés dans la bibliothèque locale de prefabs ; les scripts sont archivés dans IndexedDB, **sans exécution automatique**.

Dans **Window → Script Studio**, le bouton « Scripts Library » permet de choisir un script importé et de l'ajouter au projet courant. Le moteur n'exécute un script que lorsque l'utilisateur le rattache volontairement à un objet puis démarre Play dans le runtime compatible (TS doit être compilé, C# requiert le bridge .NET local). Les conflits de prefab exigent confirmation et les objets déjà instanciés ne sont pas migrés automatiquement. La compatibilité de rendu 2D/3D et la persistance complète doivent encore être testées sur appareil.

# WarLike Engine

**Moteur et éditeur de jeux 2D / 3D développé par Hardi Victor MBANVU — HardieBay.**

[Ouvrir le moteur](https://warlike-engine.pages.dev/) · [Documentation française](https://warlike-engine.pages.dev/docs/) · [Débutant : mon premier jeu, de zéro à l’export](https://warlike-engine.pages.dev/docs/debuter-de-zero.html) · · [Sources et licences](SOURCES.md)

WarLike réunit un Hub de projets, une scène, une hiérarchie d’objets, un Inspecteur de composants, Blueprint Studio et un export de jeu Web. Le Hub et l’espace de travail reprennent l’organisation visuelle d’Unity, avec des thèmes personnalisables : graphite, clair, science-fiction, fantastique, nature et six autres palettes.

Le Hub propose aussi cartes de projets, tri, favoris et duplication des projets de l’auteur. **Mon Blueprint** regroupe événements, fonctions et variables ; le panneau **Détails** règle la sélection. Les variables typées exposées possèdent une valeur par défaut et un remplacement propre à l’objet dans l’Inspecteur. **Compiler** affiche les diagnostics avant Play. [Guide Hub, Blueprint et valeurs d’instance](docs/blueprint-inspector.md).

## Commencer un jeu

1. Dans le Hub, créer un **projet vierge** en 2D ou en 3D. Il ne contient aucun joueur, caméra, terrain ou lumière.
2. Parcourir **Project / Assets**, puis déposer les ressources visuelles souhaitées dans la scène.
3. Régler les Transform et ajouter explicitement les Colliders nécessaires.
4. Construire les comportements par **composants**, **scripts** ou **Blueprints**. Le modèle n’acquiert pas automatiquement de rôle joueur, ennemi ou NPC.
5. Dans **Blueprint Studio**, créer des événements vides et composer les conditions et actions. **Mes comportements** importe et exporte les graphes de l’auteur ; **Projet & export** règle le projet et ses scènes.
6. Tester avec **Play**, enregistrer le projet et **Exporter le jeu**. Les scènes existantes restent prises en charge.

Les menus de scènes démo, kits, jeux préconstruits, Blueprints préfaits et composants de gameplay de genre ont été retirés : comme dans Unity, chaque comportement s’écrit dans un script ou un graphe. Les composants retirés restent dans les anciens projets, inactifs, avec un avertissement dans l’Inspector. [Construction manuelle et compatibilité des projets](docs/manual-authoring.md).

Les fenêtres flottantes se déplacent par leur en-tête et se redimensionnent par leurs huit bords et coins. Les dimensions sont mémorisées. Les panneaux conservent leur défilement, même à 140 % de zoom.

Sur **mobile et tablette**, la barre inférieure donne accès à Scène, Hiérarchie, Inspecteur, Assets et Console, un panneau à la fois. **Menus** conserve les commandes du studio ; **Dossiers** affiche l’arborescence des ressources. En Play, les boutons tactiles permettent de se déplacer, courir, sauter, interagir et attaquer. En 3D, glisser sur la scène oriente la caméra ; en édition, activer **Caméra tactile**. Les graphes complexes restent plus confortables sur ordinateur.

Le bouton **✎ Annoter** fige une capture de l’éditeur : entourer une zone, dessiner une flèche ou au crayon, puis choisir **Note**, écrire le texte et toucher l’image pour le placer. Couleur, épaisseur, annuler/rétablir et effacer sont disponibles. **Exporter PNG** télécharge l’image annotée, à joindre manuellement au chat ; **Copier l’image** fonctionne si le navigateur le permet. La capture reste sur l’appareil. **Nouvelle capture** remplace l’image ; **Importer une capture** sert de solution de repli si un contenu externe bloque la capture. Fermer conserve les annotations en mémoire jusqu’au rechargement. Pendant l’annotation, Play et les commandes du joueur sont suspendus.

## Animator, FX Studio et coop privée

Le menu **Animation** ouvre un graphe Animator avec états déplaçables, transitions conditionnelles, mélange repos/marche/course, couches par os et événements FX, son ou Blueprint. Le graphe utilise les véritables clips du modèle ; son aperçu permet de régler les transitions avant Play. **FX Studio** ajoute des courbes de taille et d’opacité, des couleurs évolutives, une émission directionnelle, des traînées et des collisions de particules. Les effets peuvent être liés aux pouvoirs et aux états d’animation.

La **coop locale accueille jusqu’à quatre joueurs**, en 2D ou 3D. Dans le dossier du moteur ou d’un jeu exporté, lancer **start-warlike-multi.cmd** sous Windows, ou `python3 python/warlike.py multiplayer` avec Python 3.10+. Ouvrir l’adresse affichée dans le terminal, puis **Game → Multijoueur local · Coop privée**. L’hôte saisit la clé du terminal ; les invités ouvrent l’adresse réseau de l’hôte et saisissent le code du salon. Le navigateur hôte calcule les déplacements, collisions, pouvoirs et progression ; le serveur Python relaie les commandes et états, sans service extérieur. Les sauvegardes et escouades restent gérées par l’hôte.

Sur le site public, le panneau explique le lancement local. Pour jouer, tous utilisent l’adresse servie par votre Python. La coop est également accessible depuis le menu de démarrage des exports Web. [Guide Animator, FX Studio, LAN et limites](docs/creative-studios-and-lan.md).

## Souris et navigation de logiciel

Le clic droit ouvre un menu adapté à la Hiérarchie, à la scène, aux ressources ou aux composants. Les commandes de copie, collage, duplication, suppression et cadrage agissent sur la sélection. Les champs de texte conservent leur édition et leur presse-papiers natifs.

| Geste dans l’éditeur | Effet |
| --- | --- |
| Clic / Ctrl ou Maj + clic | Sélection simple / multiple |
| Glisser dans le vide | Rectangle de sélection |
| Molette centrale maintenue | Déplacer la vue 2D / 3D |
| Alt + clic gauche en 3D | Orbiter autour du point de vue |
| Alt + clic droit en 3D | Rapprocher / éloigner la caméra |
| Clic droit maintenu en 3D | Regarder ; déplacement avec les touches physiques WASD, Q/E verticalement, Maj pour accélérer |
| F / double clic dans la Hiérarchie | Cadrer la sélection |
| Q, W, E, R, T | Main, déplacement, rotation, échelle, rectangle |
| Ctrl/Cmd+S | Enregistrer le projet dans le Hub |
| Ctrl/Cmd+Maj+S | Exporter la scène JSON |
| Ctrl/Cmd+P | Play / Stop |
| Ctrl + molette | Taille de l’interface, sans zoom de page |

**Window → Plein écran** agrandit l’espace de travail. Les gestes de navigation déplacent la caméra de l’éditeur sans modifier les objets. En Play, le joueur utilise son propre contrôleur et sa caméra.

## Physique, caméra et contrôles en Play

Le contrôleur 3D, le vol, les véhicules et les corps physiques partagent un balayage de collision qui arrête les mouvements rapides devant les parois fines. Les objets désactivés ou détruits cessent de bloquer. Le personnage peut monter une petite marche avec suffisamment de hauteur libre et suivre une plateforme mobile ; la tolérance après un rebord et la mémorisation d’un appui de saut se règlent dans l’Inspecteur.

La caméra se rapproche immédiatement devant un obstacle et reprend progressivement sa distance lorsqu’il disparaît. Un changement de scène ou une grande téléportation recadre le suivi. Le tir FPS est arrêté par les murs et les combats 3D prennent l’altitude en compte. Les dialogues, l’inventaire et le journal bloquent les commandes de déplacement et de combat. [Détails, paramètres et limites](docs/runtime-foundation.md).

Blueprint Studio indique les nœuds en erreur et permet de les sélectionner depuis le diagnostic, au clic ou au clavier. Les commandes et conditions ont leurs libellés français ; la validation avertit des clés manquantes et des signaux écoutés sans émetteur explicite dans la scène.

## Physique 2D et obstacles

Les terrains Kenney 2D bloquent réellement le déplacement. **Box Collider 2D** permet d’activer un volume solide ou un trigger et de régler ses dimensions et décalages. **Rigidbody 2D** ajoute gravité, vitesse, rebond et friction, avec corps dynamique, cinématique ou statique.

Le **Contrôleur de personnage 2D** propose vue du dessus et plateforme. Son mode automatique reconnaît les personnages et les terrains Kenney Platformer, y compris dans les scènes existantes. Le mode plateforme applique la gravité, permet de sauter et empêche de traverser sols, plafonds et obstacles. Une collision balayée empêche de passer à travers un mur fin à grande vitesse.

Le bouton **Scène test 2D** construit une scène Kenney avec plateformes, obstacles solides et caisses physiques. Les paramètres sont conservés par les sauvegardes, le copier-coller et l’export Web. [Guide de la physique 2D](docs/physics-2d.md).

## Contrôles et presse-papiers

- **ZQSD / WASD / flèches** : déplacement ; **Maj** : sprint.
- **2D** : le personnage reste droit et se retourne vers la gauche ou la droite selon son déplacement. Son dernier regard horizontal est conservé pendant un déplacement vertical ou à l’arrêt.
- **3D** : le clic droit fait tourner la caméra et le personnage ; les déplacements restent relatifs à la caméra. Reculer ou se déplacer latéralement conserve cette orientation. Le mode première personne utilise le verrouillage de la souris.
- **3D** : E pour entrer/sortir d’un véhicule, F pour attaquer, espace pour sauter, Ctrl pour esquiver.
- Dans la scène : **Ctrl/Cmd+C**, **X**, **V** pour copier, couper et coller les objets sélectionnés. Les composants et références internes de la sélection sont conservés avec de nouveaux identifiants. Dans un champ de texte ou un éditeur de scripts, les raccourcis restent ceux du texte.

## Bibliothèque livrée avec le moteur

**7 626 modèles 3D dans 105 packs CC0**, avec géométrie réelle, textures locales et animations originales lorsqu’elles sont présentes :

| Auteur | Modèles | Packs | Exemples |
| --- | ---: | ---: | --- |
| [Kenney](https://kenney.nl/) | 4 716 | 50 | Personnages, véhicules, armes, ville, nature, bâtiments, mobilier, espace |
| [Quaternius](https://quaternius.com/) | 2 910 | 55 | Ultimate Guns **55 armes**, Ultimate Monsters **50 monstres**, personnages, dinosaures, animaux et bibliothèques d’animations Standard |

Les sprites PNG 2D, sons enregistrés et éléments UI Kenney sont également intégrés. Ils disposent de leurs propres dossiers et aperçus. Les couleurs des menus du jeu peuvent utiliser les habillages du UI Pack.

Les crédits détaillés sont dans **Hub → À propos / Sources**, dans l’Inspecteur de la ressource et dans [l’inventaire des packs](docs/complete-model-library.md). Chaque entrée indique l’auteur, la licence et le lien du pack. Les sources exactes, SHA-256 et notices d’origine sont conservés dans `scripts/assets/` et `assets/free/`.

Le dépôt inclut les fichiers utilisables ; les liens officiels servent à l’attribution et à la provenance. Les anciens catalogues externes restent optionnels. L’export Web emporte les modèles et textures effectivement référencés, sans copier toute la bibliothèque.

**Périmètre :** les 50 packs 3D Kenney recensés sont intégrés. 27 autres anciens packs Quaternius n’ont pas pu être récupérés à cause des quotas de leurs hébergements ; ils sont recensés dans l’inventaire. Les packs soumis à une licence interdisant la redistribution d’assets, dont certaines éditions récentes QAL, ne sont pas inclus.

## WarScript, Python, C++ et C# : rôles réels

| Langage | Utilisation |
| --- | --- |
| WarScript `.wls` | Langage C# simplifié : champs publics, méthodes sans classe obligatoire, `Awake`, `OnEnable/OnDisable`, `Start`, mises à jour et nettoyage, transformations et variables/signaux Blueprint ; exécution dans Play Web et export Web. [Guide](docs/warscript.md) |
| JavaScript / TypeScript | Noyau Web, Blueprint, simulation et rendu ; composants de scripts JS natifs et TS compilés dans Script Studio, inclus dans l’export. [Langages de scripts](docs/script-languages.md) |
| Python | Serveur et relais LAN privé, validation des scènes, inventaire, import de sources 3D, contrôle des archives et orchestration des builds |
| C++17 / WebAssembly | Navigation A*, gravité par lots, intersections 3D, tirs et vision IA avec recherche du premier obstacle ; buffers réutilisés, compilation automatique et binaire livré au navigateur, avec repli JavaScript si le module est indisponible |
| C# / .NET 8 | Compilation native des `.cs` par Roslyn dans le bridge local ; `MonoBehaviour`, `gameObject`, `transform`, `Time`, `Input` et champs sérialisés. Monde à composants et comportements natifs, simulation, véhicules et règles de jeu ; bridge local avec Inspector typé, escouades en formation (déplacer / maintenir / suivre), étapes manuelles ou aperçu continu et restauration de la scène |

```bash
# Serveur et outils Python sans dépendances supplémentaires
python3 python/warlike.py serve
python3 python/warlike.py multiplayer
python3 python/warlike.py validate mon-projet.json
python3 python/warlike.py assets

# Compiler le runtime C++ avec Emscripten activé
python3 python/warlike.py build-native

# Lancer le bridge avec le SDK .NET 8 installé
python3 python/warlike.py csharp
```

Dans **Window → C# Runtime**, connecter le bridge, synchroniser la scène puis lancer une étape ou **Aperçu C# continu**. L’aperçu effectue au maximum 30 étapes par seconde sans empiler les requêtes. Il s’arrête à la fermeture du panneau ou au démarrage de Play. **Blueprint → Projet & export → Exécution de Play → Web + C# local** compile les sources MonoBehaviour attachées avec Roslyn dans le bridge .NET, puis synchronise les étapes natives avec les composants et Blueprints Web. Le navigateur ne compile pas lui-même le C# ; l’export Web refuse les comportements natifs actifs.

[Débogueur, Play 2D/3D et export : contrôles reproductibles et limites](docs/runtime-acceptance.md). Les points d’arrêt restent dans le projet éditable et sont ignorés dans le jeu Web livré.

[Runtime C#](csharp/README.md) · [Systèmes C++](native/README.md) · [Pipeline des modèles](docs/complete-model-library.md)

## Organisation du dépôt

```text
js/core/             Scènes, Blueprint, gameplay, sauvegardes et export
js/ui/               Hub, Inspecteur, Hiérarchie, dossiers et fenêtres
js/assets/           Catalogues, chargement GLB et animations
css/                 Thèmes et présentation de l’éditeur
assets/free/         Modèles, textures, sprites, audio, UI et licences
python/              Commandes de développement Python
native/              Sources C++ et runtime compilé dans dist/
csharp/              Runtime .NET, bridge local et démonstration
scripts/assets/      Import reproductible et inventaire des packs
tests/               Tests des systèmes et des ressources
docs/                Guides et références
```

## Développer et vérifier

```bash
npm install
npm test
npm run typecheck
npm run build:runtime
sh native/tests/run-smoke.sh
dotnet run --project csharp/WarLike.Demo
```

Le site est statique, déployable sur Cloudflare Pages depuis `main` avec le dépôt comme répertoire de sortie. Les workflows vérifient JavaScript, TypeScript et .NET ; des workflows distincts reconstruisent les assets et le module WASM.

## Limites actuelles

WarLike reste un moteur expérimental. Les déplacements automatiques passent par le composant Nav Mesh Agent, dont les trajets sont calculés par A* sur une grille, sans maillage de navigation précalculé. WarAI utilise cette navigation pour rejoindre les positions de formation. Lorsque la protection du couloir de tir est activée, un allié ou un neutre dans l’axe suspend le tir. Le tireur attend que le passage se libère, sans se décaler automatiquement.

Le rendu principal prend en charge une partie de glTF, avec animations squelettiques et textures, mais pas tous ses matériaux et extensions. L’Animator inclut un studio de poses, des courbes, le mélange 2D, l’IK de chaînes/regard, un transfert par correspondance d’os et le root motion de translation ; les avatars humanoïdes automatiques et l’IK de corps entier restent hors périmètre. La coop LAN est limitée à quatre joueurs et 256 objets, avec simulation dans le navigateur hôte ; elle n’est pas un serveur dédié ni un multijoueur Internet. La physique et les interactions demandent des tests dans le jeu construit. Les imports GLB temporaires doivent être rendus durables avant l’export ; les modèles externes non intégrés nécessitent Internet. C# s’exécute dans le processus .NET, indépendamment du Play Web.

Les références Unity, Game Creator, Emerald AI ou Opsive décrivent des inspirations d’ergonomie et de fonctionnalités. Leurs plugins commerciaux ne sont pas inclus dans WarLike.

### Blueprint et physique des personnages

Fonctions partagées avec paramètres et retours typés, points d’arrêt, pause et pas à pas : voir le [guide de l’éditeur](docs/editor-guide.md). Capsules, boîtes orientées, sphères, pentes, marches et articulations utilisent Rapier dans le navigateur et pour les personnages LAN sur l’hôte : [guide physique 3D](docs/RAPIER-PLAYMODE.md).


## Animation et Animator

[Clips de transformation, timeline, transitions, paramètres et API Animator](docs/animation-studio.md).

L’Atelier du mouvement reste une fixture interne de certification. Dans un projet vierge, importer son personnage puis configurer explicitement ses composants et animations. Le studio Squelette est accessible dans Window et l’Animator. [Fonctionnement et limites de l’animation avancée](docs/animation-studio.md).

## WarLike Asset Store — catalogue intégré

[Lancer WarLike Asset Store](https://warlike-engine.pages.dev/asset-store/) — nouvelle interface indépendante accessible depuis **Assets → WarLike Asset Store** dans l'éditeur.

- Catalogue dynamique de modèles **Kenney CC0** via un manifeste externe existant ; recherche, catégories, tri, aperçus et fiches de licence/source.
- Installation directe des modèles **GLB** sélectionnés dans le stockage local `IndexedDB` déjà utilisé par WarLike Engine (`warlike-local-assets-v1/glb`).
- Import manuel de fichiers `.glb` jusqu'à 25 Mo et affichage des modèles déjà installés.
- Retour dans **Project / Assets** après rechargement de l'éditeur, sur le **même domaine et le même navigateur**.
- Liens vers les packs officiels Kenney/Quaternius, sans redistribution de contenus payants tiers.

**Limites :** le catalogue dépend d'un manifeste hébergé par un tiers et d'un navigateur autorisant IndexedDB et CORS ; certaines installations peuvent échouer. Pas encore d'achat, de paiement, d'avis certifiés, de portail éditeur ou de synchronisation cloud. La compatibilité des modèles reste à valider en navigateur et sur des projets réels.

### Asset Store — interface premium (version 1.1)

La boutique dispose maintenant de cartes d'assets enrichies, statistiques de catalogue, favoris persistants par navigateur, filtre « Mes favoris », fiches détaillées, téléchargement direct des modèles GLB, et **prévisualisation 3D manipulable** à la demande (rotation, zoom) via un composant externe chargé uniquement lors de l'ouverture de l'aperçu. L'installation locale GLB/IndexedDB et la connexion à Project / Assets restent conservées.

**Limites :** l'aperçu 3D nécessite une connexion au CDN externe et le chargement du GLB ; le manifeste distant, ses miniatures et les autorisations CORS peuvent limiter certains modèles. Cette version ne comprend ni achats, ni notes réelles, ni avis certifiés, ni compte vendeur. Les fonctionnalités n'ont pas encore été soumises à une batterie de tests dans un navigateur.

### Asset Store — catalogue rempli depuis les assets livrés

La boutique charge maintenant les deux manifestes **locaux** `assets/free/kenney/models.json` et `assets/free/quaternius/models.json` au lieu d'être dépendante du catalogue tiers initial. L'inventaire du moteur documente **4 716 modèles Kenney (50 packs)** et **2 910 modèles Quaternius (55 packs)**, soit **7 626 modèles dans 105 packs**. Le nombre effectivement affiché dépend du chargement et de la validation des entrées à l'exécution.

Nouveautés : filtres par auteur et par pack, sections de collections réelles, métadonnées (triangles, clips d'animation si disponibles), aperçus issus des fichiers existants, liens vers les sources et licences. Installer, prévisualiser ou télécharger utilise désormais le GLB **du domaine WarLike Engine** et valide sa signature avant utilisation. Les modèles tiers payants d'Unity Asset Store ne sont pas recopiés.

Les deux manifestes peuvent être volumineux. Le chargement réel, la compatibilité des miniatures et l'intégration dans l'éditeur doivent encore être testés dans un navigateur après déploiement Cloudflare Pages. Les tests automatisés de mapping et de chemins sont définis dans `tests/asset-store-catalog.test.mjs`.

### Asset Store — collections 2D, UI et audio

La boutique inclut désormais [la galerie média](https://warlike-engine.pages.dev/asset-store/media.html), accessible depuis la page principale de l'Asset Store. Elle lit directement trois manifestes locaux déjà livrés dans le dépôt : `assets/free/kenney/sprites.json` (sprites 2D), `ui.json` (UI / HUD), `audio.json` (effets sonores). L'inventaire des tests du moteur documente respectivement **100 sprites, 40 éléments UI et 24 sons**, sous réserve de leur chargement effectif.

Fonctionnalités : recherche, catégories, filtre par pack, favoris locaux, aperçu d'image, préécoute OGG, fiches d'asset avec auteur/licence/source et téléchargement du fichier. Les fichiers sont sur le même domaine que l'éditeur ; la galerie ne simule aucun asset inexistant, paiement ou installation automatique dans le projet. L'import multimédia direct dans les projets sera une étape distincte. La syntaxe JavaScript a été vérifiée, mais l'expérience complète doit encore être testée en navigateur.

### Asset Store — collections thématiques et animations (mise à jour)

La nouvelle page [Collections](https://warlike-engine.pages.dev/asset-store/collections.html) organise les ressources réelles du dépôt en sélections : combat et tactique, personnages, villes, nature, véhicules, modèles animés, sprites 2D, UI/HUD et sons. Les nombres de ressources et les packs populaires sont calculés depuis les manifestes chargés, sans produits fictifs.

Le catalogue 3D dispose d'un filtre **Animations uniquement** et les fiches proposent le choix d'un clip d'animation lorsque le visualiseur 3D peut lire les clips du GLB. Les URLs filtrées `?category=...`, `?animated=1`, `?pack=...` et `?q=...` ouvrent directement les sélections ; la galerie multimédia accepte `?type=sprite|ui|audio`.

Limites : une collection est une sélection éditoriale d'assets, **pas encore un ZIP ni un prefab d'ensemble**. La lecture des animations dépend des clips embarqués compatibles avec le visualiseur ; aucun retargeting n'est promis. Les changements de code et la syntaxe des nouveaux modules ont été contrôlés, mais pas encore testés en navigateur avec tous les modèles.

### Asset Store — prefabs gratuits natifs

[Ouvrir la bibliothèque de prefabs gratuits](https://warlike-engine.pages.dev/asset-store/prefabs.html).

La galerie produit de **véritables entrées de prefabs WarLike 3D**, à la demande, depuis les modèles GLB Kenney et Quaternius existants. Le bouton **Installer le prefab** écrit une entrée dans la même clé `localStorage` que `js/core/prefab-library.js` : `warlike.prefabs.library.v1`. La fiche contient `mode: '3d'`, `components.type: 'mesh3d'`, `model3dId` pointant vers un modèle réellement présent dans la bibliothèque du moteur, des transformations de base et les données de provenance/licence. Les prefabs s'affichent ensuite dans les ressources du moteur sur **le même domaine/navigateur**, avec un rechargement éventuel du navigateur.

La galerie est filtrable par catégorie, auteur, modèle et présence d'animations ; elle n'invente aucun prefab Unity `.prefab` ou gameplay préconfiguré. Un prefab installé et modifié n'est **pas écrasé** par une nouvelle installation. Les données restent locales, sans synchronisation de compte. Des tests sont ajoutés dans `tests/asset-store-prefabs.test.mjs` pour l'installation, l'instanciation et le non-écrasement.

### WarLike Asset Store — espace 2D

[Ouvrir l'espace 2D](https://warlike-engine.pages.dev/asset-store/2d.html).

Cet espace indépendant référence les ressources PNG incluses dans `assets/free/kenney/sprites.json` et `assets/free/kenney/ui.json`, avec recherche, filtres de catégories et packs, prévisualisation d'images réelles et installation de **prefabs natifs 2D** dans `warlike.prefabs.library.v1`.

Chaque prefab conserve `assetId`, `spriteUrl`, dimensions, mode `2d` et provenance Kenney, sans inventer d'animation, scripts ou contrôle joueur. Les prefabs réinstallés ne remplacent pas les personnalisations. Les fichiers PNG restent distribués avec le moteur et les prefabs utilisent le même stockage local (domaine et navigateur identiques). Voir `tests/asset-store-prefabs-2d.test.mjs` pour la validation de format et de non-écrasement.

Les boutons et parcours ont été vérifiés en code, mais le rendu et l'instanciation complète en navigateur restent à valider après publication.

### Espace 2D — aperçu animé et prefabs enrichis

L'[espace 2D](https://warlike-engine.pages.dev/asset-store/2d.html) propose maintenant une prévisualisation agrandie des vrais PNG, avec sélecteur de clips lorsque le manifeste contient des images d'animation, lecture/pause, vitesse de 1 à 18 images/seconde, zoom et filtre **Animations réelles**. Aucun clip n'est généré artificiellement : seuls les chemins PNG déclarés dans les packs sont affichés. Les prefabs natifs 2D installés préservent les listes de frames valides, le clip initial et les propriétés existantes ; l'installation ne remplace pas les copies personnalisées. Test de régression ajouté dans `tests/asset-store-prefabs-2d.test.mjs`.

Limite : cette interface prévisualise les animations par séquence PNG ; elle ne garantit pas encore la lecture de ces clips dans tous les modes de gameplay de l'éditeur. Les scripts sont vérifiés syntaxiquement, pas encore testés dans un navigateur complet.

### Asset Store 3D — visualisation interactive

La [bibliothèque 3D des prefabs](https://warlike-engine.pages.dev/asset-store/prefabs.html) comprend désormais un visualiseur GLB à la demande, avec rotation, zoom et lecture des clips réellement disponibles via le composant `model-viewer`. Elle dispose aussi d'un filtre sur les modèles animés et permet, lors de la création initiale d'un prefab natif, de choisir l'échelle (de 0,25× à 4×) et d'activer ou non la collision simple. Les modèles et licences restent ceux de Kenney et Quaternius.

Le modèle est téléchargé depuis le même domaine, vérifié (entête GLB version 2, taille maximale 25 Mo) et affiché dans un visualiseur chargé depuis CDN uniquement après clic. Les prefabs existants et leurs personnalisations ne sont pas écrasés. La lecture des clips dans l'Asset Store ne garantit pas leur pilotage automatique par les scripts de gameplay du moteur. Les scripts sont vérifiés syntaxiquement ; tests en navigateur et suites automatisées à exécuter.

### Asset Store — quatre rayons 3D distincts

[Armes](https://warlike-engine.pages.dev/asset-store/3d-departments.html?section=armes) · [Maisons & bâtiments](https://warlike-engine.pages.dev/asset-store/3d-departments.html?section=maisons) · [Animations](https://warlike-engine.pages.dev/asset-store/3d-departments.html?section=animations) · [Matériaux & textures](https://warlike-engine.pages.dev/asset-store/3d-departments.html?section=materiaux).

Les rayons sont alimentés par les **manifestes Kenney et Quaternius déjà intégrés**. Ils proposent recherche, tri et filtre par auteur et pack. Les sections Armes/Maisons relient directement au modèle et à son prefab natif. Le rayon Animations ne présente que les entrées dont la liste de clips est non vide. Le rayon Matériaux agrège les chemins de texture déclarés dans les manifestes GLB ; seuls les chemins locaux sous `assets/free/textures/` au format image sont acceptés, avec un téléchargement individuel. Les images sont des textures, **pas des matériaux Unity .mat ni des shaders autonomes**.

Le moteur contient un seul store principal et des départements spécialisés, sans dupliquer les fichiers. Les catégories basées sur la désignation peuvent contenir des accessoires associés, non des modèles strictement identiques. Syntaxe des pages vérifiée ; contrôles réels dans le navigateur non effectués.

## Correctif — identité du paquet npm (novembre 2026)

Le paquet `package.json` s'appelait `warlike-studio` alors qu'il représente WarLike Engine. Le nom est désormais `warlike-engine` afin d'éviter les collisions entre logiciels, métadonnées de build et outils d'intégration. Les scripts de test, export et validation de jeux restent inchangés. Le test `tests/engine-package-identity.test.mjs` empêche une régression. Cela ne change ni le runtime 2D/3D ni l'état réel des exports.

### Animation, prefabs et scripts — 19 novembre 2026

[Documentation et limites de la livraison](docs/animation-prefabs-scripting-depth-2026-11-19.md) : 55 correspondances Avatar optionnelles/obligatoires, masques pondérés réutilisables, couches additives référencées, WarScript v2 et prefabs imbriqués liés avec variantes. La conversion explicite d’un sous-ensemble C# vers WarScript permet des copies Web ; la compilation C#/.NET arbitraire pour le Web reste absente. Les nouveaux parcours UI ne sont pas encore validés en navigateur.
