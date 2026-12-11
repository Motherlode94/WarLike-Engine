# Animation Studio et Animator

## Animator de personnage — modèles GLB / Meshy

Sélectionne un modèle **GLB possédant de vrais clips d'animation** dans la Hiérarchie, puis ouvre **Animator · Graphe et mélanges** depuis le menu Animation. Le bouton **GLB → Contrôleur personnage** (ou **Créer un contrôleur depuis les clips GLB**) analyse le vrai nom et la durée des animations fournies par le modèle.

Le constructeur identifie les clips **Idle, Walk, Run, Jump, Fall, Attack et Death**, les associe à des états de jeu et construit une locomotion **Blend Tree 1D** pilotée par `speed` si les clips correspondants sont présents. Les transitions utilisent les paramètres réels `grounded`, `vertical`, `attacking` et `dead`. Les clips absents sont signalés ; aucune animation n'est inventée. La génération remplace le graphe existant uniquement après confirmation.

Le panneau comporte les **paramètres à gauche**, le graphe des états au centre et l'inspecteur de l'état sélectionné à droite, avec transitions conditionnelles, fondu, temps de sortie et entrée, glisser-déposer des états, **Blend Tree 1D / 2D**, couches par os et lecture dans Play. Les clips du GLB continuent d'être évalués par le runtime de pose/squelette existant, dans l'éditeur comme dans l'export Web.

**Prérequis :** un modèle Meshy 3D statique, même exporté en GLB, ne contient pas nécessairement de rig ni d'animation. L'Animator ne crée pas automatiquement d'armature, de skinning ni de mouvement à partir d'un mesh statique. Il faut importer un GLB animé ou préparer les clips dans le studio Squelette. Certains GLB compressés ou extensions glTF nécessitent encore un import compatible.

## WarNode — visual scripting

Dans **Outils → WarNode · Visual Scripting**, ouvre l'espace WarNode sur l'objet sélectionné. WarNode réutilise délibérément le **compilateur et le runtime d'exécution du Blueprint WarLike**, et non un simple dessin : créer des nœuds, connecter les ports, ajouter des conditions, variables, événements, appels de fonctions et actions Animator (`playAnimatorState`, `setAnimatorParameter`). Le clic droit ouvre la palette d'actions.

**Ouvrir Animator** permet de basculer du graphe logique WarNode vers le contrôleur d'animations du même objet. Les graphes WarNode sont enregistrés dans les séquences existantes et joués dans Play et l'export Web par le runtime de séquences actuel ; cela évite de dupliquer un deuxième système d'exécution. Le débogueur avec points d'arrêt et pas à pas demeure celui du moteur Blueprint existant.

WarNode est un nom et un espace de travail propre à WarLike : la compatibilité d'import des graphes natifs Unreal Engine n'est **pas** prise en charge.

---

## Créer des clips de transformation

Sélectionne un objet et ouvre **Animation → Animation Studio**. Crée un clip, règle sa durée, puis **Enregistrer la pose** à deux instants de la timeline après avoir modifié la transformation de l’objet. Les losanges permettent de retrouver les clés ; le tableau permet de déplacer leur instant, changer leur interpolation ou les supprimer. Un nouvel enregistrement au même instant remplace la clé.

Les pistes disponibles sont X/Y, rotations, élévation et dimensions. X/Y et dimensions utilisent les unités de scène ; l’élévation utilise les mètres et les rotations les degrés. Ces pistes imposent une transformation absolue : elles conviennent à des portes, plateformes et séquences cinématiques. Pour un personnage physique, utilise l’Animator squelettique et son contrôleur de déplacement.

Les interpolations sont `linear`, `step`, `easeIn`, `easeOut` et `easeInOut`. L’interpolation de la clé de départ s’applique jusqu’à la suivante. Les canaux sans clé ne sont pas modifiés. Le panneau propose aussi renommage, duplication, suppression, boucle et vitesse.

**Aperçu** et le curseur appliquent une pose temporaire. **Stop**, le changement de sélection, la fermeture du panneau, Play ou une sauvegarde explicite restaurent la transformation initiale. La sauvegarde automatique attend la fin de l’aperçu. Enregistrer une pose pendant un aperçu capture la pose affichée.

Active **Lire ce clip dans Play** pour choisir le clip exécuté sur cet objet. Le même lecteur est inclus dans l’export Web. Un objet désactivé suspend sa lecture. Un clip sans boucle conserve sa dernière pose ; Stop puis Play réinitialise son horloge. Les clés et événements hors durée sont signalés avant Play et export.

**Signal Blueprint** ajoute un signal nommé à l’instant affiché. Il est émis dans Play au passage de cet instant, une fois par boucle ; l’aperçu de montage ne déclenche aucun comportement de jeu. Les séquences Blueprint le traitent au prochain passage de leur évaluation.

## Construire l’Animator

Ouvre **Animator · Graphe et mélanges** ou **Ouvrir Animator** depuis Animation Studio. Le graphe sélectionne les animations du sprite ou les clips réels du modèle. Les clips de transformation restent un composant distinct du graphe squelettique.

- Sélectionne le clip et la durée de chaque état. Le choix d’un clip GLB renseigne sa durée lorsqu’elle est disponible.
- **Temps de sortie** retarde une transition jusqu’au seuil normalisé : 1 correspond à une durée complète. Sur un état en boucle avec un seuil inférieur à 1, la fenêtre revient à chaque boucle ; sinon le seuil est un minimum avant l’évaluation des conditions.
- Le fondu utilise des secondes, ou une fraction de la durée de l’état source. L’ancienne animation continue d’avancer pendant le mélange.
- Le décalage règle la position normalisée de départ dans l’état cible.
- Les transitions sont évaluées dans l’ordre affiché. Le template d’attaque/pouvoir attend la fin de l’état avant le retour à la locomotion.
- Déclare des paramètres `float`, `int`, `bool`, `trigger` ou `string`. Pendant Play, leurs valeurs sont modifiables pour tester les conditions. Un trigger est consommé par la transition qui l’utilise.
- **Tester cet état dans la scène** permet un aperçu ; **Jouer cet état dans Play** le force temporairement et permet de le relancer depuis le début.

Les couches, masques d’os, mélanges 1D et événements FX/son/signal existants sont conservés. L’état actif et sa progression s’affichent dans le graphe. Les animations avancent sur les images de simulation acceptées : une pause ou l’attente d’une réponse native suspend leur horloge. En LAN, l’hôte anime les transformations ; les invités échantillonnent seulement leur Animator visuel.

## WarScript, JavaScript et TypeScript

Dans WarScript :

```csharp
Start() {
    Animator.SetFloat("alertLevel", 0.5);
    Animator.SetBool("armed", true);
    Animator.SetInteger("stance", 1);
    Animator.SetTrigger("attackRequest");
}
```

La condition de transition peut utiliser l’opérateur `trigger`. `Animator.ResetTrigger("attackRequest")` l’annule. `Animator.Play("attack")` force un état par identifiant ; un second argument facultatif règle la durée du forçage. En JS/TS, utilise les mêmes méthodes via `ctx.Animator` dans les callbacks. Les noms et types doivent correspondre aux déclarations du graphe. Cette syntaxe concerne le runtime Web. Le composant Animator C# natif est décrit plus bas.

### API Animator commune : C#, WarScript et JavaScript

Les trois langages de script du runtime Web passent par un seul répartiteur (`js/core/animator-api.js`) : mêmes appels, même sens, mêmes erreurs. En JavaScript, le script isolé lit une vue calculée à chaque image par ce même module, et ses écritures sont exécutées par ce répartiteur. `tests/animator-api-parity.test.mjs` fait tourner le même scénario dans les trois langages et exige des valeurs identiques.

| Appel (WarScript / JS : `Animator.X`, `ctx.Animator.X`) | C# | Rôle |
|---|---|---|
| `StringToHash(texte)` | `Animator.StringToHash` | Hash stable d’un nom ou d’un chemin (26 bits, compatible avec toutes les données de script). |
| `HasState(couche, état)` | idem | L’état existe-t-il ? |
| `Play(état)`, `Play(état, secondes)` | idem | Forme WarLike : l’état est maintenu le temps indiqué (par défaut, un clip). |
| `Play(état, couche, tempsNormalisé)` | idem | Forme Unity (3 arguments ou hash). |
| `PlayInFixedTime(état, couche, secondes)` | idem | Démarre l’état à un temps en secondes. |
| `CrossFade(état, secondes, décalage)` / `CrossFade(état, secondes, couche, décalage)` | idem | Fondu ; la **durée est en secondes** dans toutes les formes, le décalage est normalisé. |
| `CrossFadeInFixedTime(état, secondes, couche, décalageSecondes)` | idem | Fondu, tout en secondes. |
| `GetCurrentStateInfo(couche)`, `GetNextStateInfo(couche)` | `GetCurrentAnimatorStateInfo`, `GetNextAnimatorStateInfo` | Pendant un fondu, « current » est l’état de départ, « next » l’état d’arrivée. Champs : `normalizedTime`, `length`, `loop`, `speed`, `shortNameHash`, `fullPathHash`, `tagHash` ; en C# aussi `IsName`, `IsTag`. |
| `GetTransitionInfo(couche)` | `GetAnimatorTransitionInfo` | `normalizedTime`, `duration` (secondes), `anyState`, `nameHash`, `fullPathHash`, `userNameHash`. |
| `IsInTransition(couche)` | idem | Fondu en cours. |
| `GetLayerCount()`, `GetLayerName(i)`, `GetLayerIndex(nom)`, `GetLayerWeight(i)`, `SetLayerWeight(i, poids)` | `layerCount`, idem | La couche de base pèse toujours 1. |
| `SetFloat(nom, valeur, amortissement, deltaTime)` | idem | Valeur lissée comme dans Unity ; relue aussitôt par `GetFloat`. |
| `GetParameterCount()` | `parameterCount` | Nombre de paramètres déclarés. |
| `GetParameter(i)`, `GetParameters()` | `GetParameter(i)`, `parameters` | Paramètre déclaré : `name`, `nameHash`, `type` (`Float`, `Int`, `Bool`, `Trigger`), `defaultFloat`, `defaultInt`, `defaultBool`. |
| `GetCurrentClipInfo(couche)`, `GetNextClipInfo(couche)` et leurs `…Count` | `GetCurrentAnimatorClipInfo`, `GetNextAnimatorClipInfo`, `…Count` | Clips joués par l’état et leur poids (plusieurs pour un mélange) : `clip.name`, `clip.length` (durée de l’état), `clip.isLooping`, `weight`. |
| `GetSpeed()`, `SetSpeed(v)` | `speed` | Vitesse de l’Animator, de 0 à 10. |
| `GetEnabled()`, `SetEnabled(b)` | `enabled` | Active ou coupe l’Animator. |
| `GetUpdateMode()`, `SetUpdateMode("Normal" \| "AnimatePhysics" \| "UnscaledTime")` | `updateMode` (`AnimatorUpdateMode`) | `AnimatePhysics` avance par pas fixes de 0,02 s (`Time.fixedDeltaTime`), autant par image que `FixedUpdate` ; `UnscaledTime` suit le temps réel : l’Animator continue pendant une pause (`Time.timeScale = 0`). |
| `GetKeepStateOnDisable()`, `SetKeepStateOnDisable(b)` | `keepAnimatorStateOnDisable` | Par défaut (réglage absent), l’état est conservé quand l’Animator est coupé puis réactivé, comme WarLike l’a toujours fait ; `false` le fait repartir de l’entrée, paramètres par défaut (défaut d’Unity). |
| `GetApplyRootMotion()`, `SetApplyRootMotion(b)` | `applyRootMotion` | Active le root motion de l’Animation Rig ; refusé si aucun os racine n’est réglé. |
| `Update(secondes)` | `Update(float)` | Avance l’Animator tout de suite (0 à 1 s), même coupé, avec ses événements ; utile pour un Animator piloté à la main. |
| `GetDeltaPosition()`, `GetDeltaRotation()`, `GetVelocity()`, `GetAngularVelocity()` | `deltaPosition`, `deltaRotation`, `velocity`, `angularVelocity` | Root motion de l’image (unités Unity, lacet en quaternion) ; zéro sans root motion. |
| `ApplyBuiltinRootMotion()` | idem | Applique le root motion de l’image comme le moteur (collisions comprises), une seule fois. |

**`OnAnimatorMove`** : un script actif qui définit `OnAnimatorMove()` (C#, WarScript, JavaScript : `export function OnAnimatorMove(ctx)`) prend le root motion en charge, comme le « Handled by Script » d’Unity. Le moteur le calcule (même si `applyRootMotion` est coupé, à condition qu’un os racine soit réglé) mais ne l’applique pas ; le script le lit et déplace l’objet lui-même, ou appelle `ApplyBuiltinRootMotion()`. Appel après l’étape d’animation, tous les `OnAnimatorMove` avant le premier `LateUpdate`. Script coupé ou arrêt du jeu : le moteur reprend la main. En JavaScript isolé, la prise en charge est connue à partir de l’image qui suit le démarrage du script.

**`OnAnimatorIK(layerIndex)`** : appelé après l’étape d’animation (et après `OnAnimatorMove`), avant tout `LateUpdate`, pour la couche de base et pour chaque couche marquée `ikPass: true` (« IK Pass » d’Unity). Dans ce rappel, le script fixe la cinématique inverse résolue sur la pose de l’image, sur les chaînes de l’avatar humanoïde :

| Appel (WarScript / JS : `Animator.X`, `ctx.Animator.X`) | C# | Rôle |
|---|---|---|
| `SetIKPosition(but, position)`, `SetIKPositionWeight(but, poids)` | idem, `AvatarIKGoal` | Main ou pied (`LeftHand`, `RightHand`, `LeftFoot`, `RightFoot`) vers une position monde. |
| `SetIKRotation(but, rotation)`, `SetIKRotationWeight(but, poids)` | idem | Oriente la main ou le pied comme un objet de même `transform.rotation`. |
| `SetIKHintPosition(indice, position)`, `SetIKHintPositionWeight(…)` | idem, `AvatarIKHint` | Coude ou genou (`LeftElbow`, `RightElbow`, `LeftKnee`, `RightKnee`) : sens de pliage. |
| `SetLookAtPosition(point)`, `SetLookAtWeight(poids, corps, tête, yeux, limite)` | idem | La tête (et la poitrine selon `corps`) regarde le point ; `limite` borne l’angle. |
| `GetIKPosition…`, `GetIKRotation…`, `GetIKHintPosition…` | idem | Relit ce qui a été fixé dans l’image. |

Les valeurs valent pour l’image où elles sont fixées et la suivante (les commandes JavaScript arrivent une image plus tard), puis expirent : un script qui cesse de les fixer libère la pose, comme dans Unity. L’IK de script s’applique en dernier, après l’IK du rig, l’IK des pieds et les prises.

**Une seule progression par image.** L’étape automatique de la boucle de jeu et `Animator.Update(dt)` partagent le même budget : appelé dans `Update`, `Update(dt)` remplace l’étape de l’image ; appelé dans `LateUpdate` (après l’étape), il n’ajoute que le temps au-delà de celui déjà écoulé, soit max(étape, dt) pour l’image. Un Animator coupé n’avance que par `Update(dt)` et garde alors sa dernière pose, comme dans Unity. Le root motion suit tout le temps réellement avancé depuis sa dernière application (étapes et `Update` compris) : jamais appliqué deux fois, jamais perdu entre deux pas. Les événements sont émis une fois par passage. Même règle en C#, WarScript et JavaScript (en JavaScript isolé, les commandes d’`Update` sont appliquées avant l’étape d’animation, celles de `LateUpdate` après).

| `GetCullingMode()`, `SetCullingMode(…)` | `cullingMode` (`AnimatorCullingMode`) | `AlwaysAnimate` (défaut) ; `CullUpdateTransforms` : machine à états, événements et root motion continuent hors de vue, la pose n’est pas construite (l’objet n’est pas dessiné) ; `CullCompletely` : rien n’avance hors de vue, root motion compris. |

**Visibilité (cullingMode).** Les renderers notent ce qu’ils dessinent réellement (`js/core/render-visibility.js`), par n’importe quelle caméra, vue Scène comprise comme dans Unity : en 3D, tout objet qui passe le frustum culling (dessiné ou projetant une ombre dans la vue) ; en 2D, les sprites qui rencontrent la vue de la caméra. Une image dessinée en deux passes (Scène et Jeu) compte pour une. L’animation lit l’image précédente (une image de retard, comme Unity) ; tant qu’aucune image n’est dessinée (tests, export sans affichage), tout est visible. `Animator.Update(dt)` reste un appel explicite et avance même un Animator hors de vue. Test navigateur : `scripts/test-animator-culling-browser.mjs`.
| `Rebind()` | idem | Repart de l’état d’entrée, paramètres par défaut. |

Les états se désignent par identifiant, nom, **chemin complet** ou hash. Avec les sous-machines (AN.02), le chemin suit Unity : `Base Layer.Locomotion.Sol.Course` ; il départage deux états de même nom dans deux sous-machines. Les autres couches portent leur nom (`UpperBody.Viser`) ; tant qu’une couche joue un clip (avant AN.03), elle rapporte ce clip comme état.

`Animator.IsName(nom)` et `Animator.GetNormalizedTime()` gardent leur sens WarLike : l’état dans lequel l’Animator est ou entre.

Signaux : chaque changement d’état émet `animation:<état>:exit` puis `animation:<état>:enter` (une fois chacun), en plus des signaux de sous-machines `animation:machine:<id>:enter/exit`. La sortie est émise au début du fondu.

Écart connu, non modifié : le pont C# natif .NET (`animator-commands`) lit la durée de `CrossFade` en fraction de clip, comme Unity, alors que le runtime Web l’a toujours lue en secondes. `CrossFadeInFixedTime` donne le même résultat partout.

Le fonctionnement s’inspire des [transitions Unity](https://docs.unity3d.com/6000.1/Documentation/Manual/class-Transition.html), avec un modèle WarLike propre. Les fonctions avancées ajoutées ensuite sont décrites ci-dessous ; leur modèle reste distinct de Mecanim.

## Studio Squelette : poses et courbes

**Window → Squelette · Poses, courbes et IK**, ou le bouton de l’Animator/Inspector, ouvre les os du modèle sélectionné. Il faut un vrai GLB contenant un rig. Crée un clip d’os, choisis un os puis sa position locale, rotation ou échelle. Modifie les trois valeurs et **Enregistrer la clé de cet os** à plusieurs instants de la timeline. Les rotations sont saisies en degrés et stockées comme quaternions. Les positions locales gardent les unités originales du GLB.

Pour position et échelle, choisis `CUBICSPLINE` pour obtenir une courbe Bézier/Hermite. Déplace les points et les poignées de tangente, ou saisis les tangentes entrantes/sortantes. Les rotations utilisent `LINEAR` (slerp) ou `STEP`, pour éviter les singularités d’une courbe d’angles Euler. La fenêtre peut être déplacée et redimensionnée ; sa liste d’os reste défilable.

L’aperçu d’os modifie seulement la pose rendue : les transforms de l’objet et les données GLB restent intacts. **Arrêter l’aperçu des os**, fermer la fenêtre, changer d’objet ou lancer Play annule cette pose temporaire. Les clips créés sont sauvegardés dans `animationRig.clips`, jamais dans le GLB source. **Lire les os dans Play** active le clip sans graphe ; pour l’utiliser dans un Animator, choisis son nom parmi les clips des états. Les clips intégrés et les clips créés partagent le lecteur de poses, les couches et les mélanges.

## Blend Trees 2D et sous-machines

Dans le détail d’un état, **Blend Tree 2D** ajoute des points `(x,y)` et deux paramètres. Les poids sont barycentriques dans un triangle local contenant le point ; à l’extérieur du domaine, ils sont projetés sur l’arête la plus proche. Les points de contrôle sont exacts et les poids normalisés. Les paramètres automatiques `moveX` et `moveY` expriment la vitesse locale en mètres/seconde. Ils peuvent être remplacés par des paramètres déclarés et alimentés en script.

**Sous-machines d’états** groupe les états, avec un état d’entrée et un parent facultatif. Les groupes peuvent être imbriqués jusqu’à la limite de 16. Une transition depuis un groupe concerne ses états descendants ; une transition vers le groupe atteint son entrée. Le graphe montre le nom des groupes. Les changements émettent `animation:machine:<id>:enter` et `animation:machine:<id>:exit`.

Chaque transition peut choisir une **Source d’interruption** : aucune, état source, état cible, source puis cible, ou cible puis source. L’option de priorité réserve l’interruption aux transitions placées avant la transition active. Les transitions depuis « Tous les états » sont évaluées d’abord. Lors d’une interruption, le fondu repart du mélange de poses en cours. Ce modèle reste propre à WarLike ; il ne charge pas les fichiers `.controller` Unity.

## IK et cibles

Le studio propose jusqu’à 12 contraintes :

- **IK à deux os** : racine, articulation et extrémité, qui doivent être trois os directement liés. La cible peut être une position locale ou un autre objet de scène, avec un décalage en mètres. Le pôle règle le côté du coude/genou et le poids mélange la correction à l’animation.
- **Regard IK** : oriente un os vers la cible avec un poids et un angle maximal. L’axe avant local est `+Z` par défaut ; les données `forward` permettent de l’adapter.
- **Poser le pied au sol** : ajuste la cible d’une chaîne de jambe au sol ou au sommet des colliders sous le pied. Cette fonction utilise les boîtes de collision du moteur ; ce n’est pas un raycast sur chaque triangle du décor.

Les contraintes sont appliquées après les clips et les couches. Une chaîne absente est signalée au démarrage. Les modèles avec des échelles non uniformes importantes demandent une vérification visuelle des articulations. Les cibles inaccessibles étendent la chaîne vers le point atteignable ; elles ne changent pas la longueur des os.

## Retargeting

Dans **Transférer une animation entre squelettes**, choisis un modèle source et un clip. La correspondance automatique utilise les noms normalisés uniquement lorsqu’une cible est unique. Vérifie et complète la table d’os, puis règle l’échelle des translations. **Créer le clip transféré** produit des pistes locales dans le squelette cible : le clip est éditable, autonome et exportable, sans dépendance au modèle source pendant Play.

Le transfert corrige les rotations par rapport aux poses de repos et met les translations à l’échelle. C’est un transfert par correspondance d’os, adapté à des chaînes compatibles, pas un solveur universel d’avatars humanoïdes. Un nombre d’os différent, des axes ou une hiérarchie très différents demandent des corrections et une vérification visuelle.

## Root motion

Choisis un os contenant une translation, les axes à extraire et **Appliquer le root motion**. Le déplacement du clip est calculé sur l’image de simulation, boucles comprises, retiré de la pose squelettique et appliqué au GameObject. L’option de collisions utilise le balayage du moteur. L’option **Extraire la rotation Y (virage)** transfère aussi le lacet animé au GameObject, en conservant les boucles et les passages à ±180°. La rotation extraite est retirée de la pose pour ne pas tourner deux fois. Le tangage et le roulis restent sur le squelette ; une rotation ne réalise pas de balayage du collider. N’additionne pas le déplacement d’un contrôleur au déplacement extrait sauf si cet effet est intentionnel.

## Animator C# natif

Un objet avec `animatorGraph` possède désormais un composant natif `Animator` accessible depuis `MonoBehaviour` :

```csharp
using WarLike.Runtime;

public class AnimationDriver : MonoBehaviour {
    Animator animator = null!;
    void Awake() { animator = GetComponent<Animator>()!; }
    void Update() {
        animator.SetFloat("pace", 2.5f);
        if (Input.GetKeyDown(KeyCode.F)) animator.SetTrigger("attackRequest");
    }
}
```

Les méthodes incluent `SetFloat/GetFloat`, `SetInteger/GetInteger`, `SetBool/GetBool`, `SetTrigger/ResetTrigger`, `Play`, `CrossFade`, `GetCurrentAnimatorStateInfo(0)` et `IsInTransition(0)`. Les paramètres doivent respecter les types déclarés. `Play` accepte l’état, la couche de base `0` et un décalage normalisé ; `CrossFade` reçoit une durée normalisée.

Le processus .NET exécute le script et renvoie ses commandes dans l’image native acceptée. Le navigateur évalue ensuite le graphe partagé. Les getters d’état reflètent le dernier état soumis au processus natif : il n’y a pas de deuxième simulateur d’animation concurrent en .NET. Ce pont demande la version du bridge contenant `animator-commands`. Les exports Web continuent d’utiliser WarScript, JS ou TS ; ils n’exécutent pas un processus .NET.

## Démo intégrée

L’Atelier du mouvement est une fixture interne de certification ; il n’est plus proposé dans le menu Game. Dans un projet vierge, importe un personnage puis configure ses composants d’animation. Le personnage utilise les vraies animations Kenney : ZQSD/flèches, Maj pour courir, Espace pour sauter et F pour déclencher l’attaque par WarScript. Trois stations expliquent les poses/courbes, la main et le regard IK sur un mannequin Quaternius et un acteur déplacé par son os root. Les composants et les scripts restent modifiables et l’ensemble est exportable.

Les limites indiquées plus haut remplacent l’ancienne liste de fonctions non disponibles : édition des os, courbes, mélange 2D, IK, transfert et root motion de translation sont maintenant intégrés. L’IK de corps entier, la reconnaissance automatique d’avatars et l’import de contrôleurs Unity restent hors du modèle proposé.

## Aperçu du personnage et montage image par image

Le studio Squelette affiche maintenant le **vrai maillage déformé et ses os** dans une vue de pose intégrée. Cette vue utilise les mêmes poses et contraintes que le lecteur d’animation, avec un dessin Canvas indépendant de WebGL. Elle reste utilisable pour monter les poses lorsque la scène principale ne peut pas démarrer son rendu WebGL.

- Glisse dans l’aperçu pour tourner la vue, utilise la molette pour zoomer et **Cadrer le personnage** pour réinitialiser la caméra. Les flèches, `+`, `−` et `Home` fonctionnent lorsque l’aperçu a le focus.
- Clique un os visible pour le sélectionner, ou filtre la liste par son nom. Les options **Maillage** et **Os** règlent l’affichage.
- L’aperçu affiche les couleurs des matériaux et une approximation des textures échantillonnée par triangle, sans les effets de la scène. Il est limité en fréquence et à 24 000 triangles dessinés par image pour les modèles lourds ; il ne remplace pas le rendu final du jeu.

La timeline possède une cadence de **1 à 120 images/seconde**, un alignement sur les images et un instant numérique. Les boutons **Image précédente/suivante** avancent d’une image. **Clé précédente/suivante** parcourent les instants de toutes les pistes, en conservant exactement les temps des clips importés. Les instants des clés d’une piste sont aussi modifiables numériquement ; une collision avec une autre clé est refusée.

**Copier/Coller la valeur de pose** transfère la valeur locale de la propriété sélectionnée entre os compatibles. **Pose de repos de cet os** remet cette propriété à sa valeur de repos. Ces actions restent temporaires jusqu’à l’enregistrement d’une clé. **Enregistrer toute la pose** capture les transformations locales de tous les nœuds du modèle en une opération annulable ; la capture concerne le montage avant contraintes IK. Les limites de pistes et les noms d’os ambigus sont contrôlés avant modification.

Renommer un clip met à jour ses références dans les états Animator, mélanges 1D/2D, couches, correspondances d’animations et lecture automatique. La suppression d’un clip encore référencé est refusée avec la liste des usages. Annuler/rétablir conserve le clip, l’os et l’instant sélectionnés lorsque le même objet est restauré. Les chargements asynchrones d’anciens objets ou anciennes sources de transfert ne peuvent plus remplacer la sélection courante.

## Bibliothèque remplie et profils prêts à appliquer

**Bibliothèque du modèle** présente tous les clips réellement contenus dans le GLB, avec recherche, catégories et durées. Les personnages Kenney Mini Characters offrent 32 clips ; le mannequin Quaternius UAL1 en fournit 43. Un modèle différent conserve sa propre liste : une action absente n’est pas remplacée par une animation inventée.

**Aperçu** lit un clip source dans la vue du studio. Le sélecteur **Clip source à lire**, sous l’aperçu du personnage, permet aussi de parcourir rapidement ces animations. Ce lecteur possède sa propre horloge et ne déplace pas la tête de lecture du clip en cours de montage. Les sources ne sont pas modifiées.

**Modifier** crée une copie locale éditable, avec les pistes d’os et les temps d’origine. Une sélection multiple permet de rendre plusieurs clips modifiables en une seule opération annulable. La limite de 32 copies par objet est vérifiée avant import ; tous les autres clips restent disponibles en aperçu. Une copie déjà importée depuis le même modèle est rouverte plutôt que dupliquée. Les pistes dépassant 512 clés et les rotations cubiques sont rééchantillonnées dans la limite du format de montage.

Les **Profils Animator prêts à appliquer**, disponibles dans le studio Squelette et le graphe Animator, comprennent :

| Profil | Contenu selon les clips du modèle |
| --- | --- |
| Aventure | Locomotion, saut, chute, attaque, impact et mort |
| Corps à corps | Attaques, deuxième coup, coup de pied, parade et esquive |
| Tir | Posture armée, visée, tir, rechargement et réactions |
| Vie et interactions | Parler, saluer, s’asseoir, ramasser, utiliser, répondre et danser |
| Mobilité | Saut, roulade, escalade, glissade et nage |
| Créatures | Locomotion, saut, attaque, morsure, réactions et mort |

Le panneau affiche les clips choisis et les actions absentes avant application. Appliquer un profil remplace le graphe actuel et réinitialise ses paramètres ; **Ctrl+Z** restaure le précédent. Chaque état emploie la durée réelle de son clip, avec un fondu et un retour à la locomotion après les actions ponctuelles.

Les actions supplémentaires utilisent des triggers comme `attackRequest`, `shootRequest`, `pickupRequest` ou `danceRequest`, selon les états effectivement créés. Une posture en boucle peut être maintenue avec son booléen `<état>Active`, par exemple `blockActive` ou `swimActive`. Le profil Aventure conserve les paramètres automatiques de déplacement, saut et mort. Blueprint, WarScript, JS/TS et le composant Animator C# peuvent alimenter ces paramètres.

Dans **Atelier du mouvement**, les personnages **04 · Clips de combat prêts** et **05 · Clips d’interactions prêts** ouvrent, avec **E**, un choix d’animations. Leurs profils sont déjà renseignés ; les signaux Blueprint déclenchent leurs triggers. Ils complètent les stations de poses, d’IK et de root motion.


Les profils possédant un état de mort le conservent tant que le personnage reste mort, même en chute ou si une action est demandée. Le profil Tir écoute aussi l’action d’attaque standard du moteur ; `shootRequest` reste disponible pour Blueprint et les scripts.

La première compilation native peut charger Roslyn et ses références : Play et le panneau C# lui accordent jusqu’à 30 secondes. Les autres requêtes conservent leur limite de 4,5 secondes. Une compilation interrompue ou invalide reste une erreur visible ; elle n’est pas considérée comme réussie.

## Fiabilisation du retargeting et du viewport 3D (novembre 2026)

Le transfert squelettique automatique rapproche désormais plusieurs noms d'os usuels des exports (ex. `LeftForeArm` / `leftLowerArm`, `Hips` / `pelvis`) en conservant la distinction gauche/droite. Pour éviter les rotations appliquées au mauvais os, les correspondances ambiguës, lorsqu'une même appellation normalisée apparaît plusieurs fois, sont ignorées. L'utilisateur doit alors compléter manuellement la table de correspondance. Cette amélioration ne garantit **pas** le transfert parfait de rigs incompatibles (axes, morphologie, rest pose et hiérarchie différents) ; les poses doivent être validées dans l'Animator avant de les exporter.

Le viewport WebGL limite aussi désormais son nombre de pixels dessinés à environ 2560 × 1440, tout en respectant les proportions de la zone et la limite de ratio 2 sur les écrans à forte densité. Cette limite réduit la pression GPU potentielle sur les écrans haute résolution ; elle ne remplace pas l'optimisation des shaders, des textures, des draw calls ou des animations. Les tests `tests/animator-render-hardening.test.mjs` couvrent les alias d'os, les collisions de noms et le calcul de résolution.


## Controllers partagés et révisions

Les Controllers créés ou assignés depuis Project/Assets ou l'Inspector sont désormais liés en mode partagé. Modifie le graphe d'un objet puis utilise **Enregistrer Controller** dans son Inspector pour publier la nouvelle révision. Les instances liées et inchangées de la scène courante et des scènes sauvegardées reçoivent la révision automatiquement. Leurs paramètres, avatars, clips, Transform et autres composants sont conservés.

Les anciens projets gardent le mode copie locale : coche **Controller partagé** pour activer la liaison. Décoche cette option pour conserver une variante locale. Si une instance contient des modifications locales ou une révision divergente, la publication ne les écrase pas ; l'Inspector signale la révision obsolète et propose la synchronisation explicite. Une instance partagée obsolète ne peut pas écraser la ressource sans résoudre sa divergence.

Le Controller est une source commune d'authoring ; les graphes sérialisés par objet restent des instantanés compatibles avec l'export et les anciennes sauvegardes. Les états et horloges runtime demeurent indépendants. Ce changement ne crée pas encore de graphe partagé en mémoire ni d'édition d'asset indépendante du GameObject.

## AN.02 — Entrées conditionnelles des sous-machines (première étape)

Dans Animator, ouvrir les sous-machines d’états puis `Entry · transitions conditionnelles`. Une entrée peut viser un état enfant direct ou une sous-machine enfant directe. Ajouter une ou plusieurs conditions (ET) sur des paramètres Float, Int, Bool ou String ; l’ordre des entrées définit leur priorité. La première règle vraie est appliquée lors de l’entrée dans le groupe, sinon son entrée par défaut est conservée. Les sous-machines imbriquées résolvent leurs propres entrées à leur tour. Les paramètres Trigger ne sont pas consommés par ce mécanisme et sont exclus des règles Entry. Une édition de paramètres pendant qu’un état est actif ne le fait pas changer sans transition normale. Les anciens graphes sans `entryTransitions` gardent leur fonctionnement. La suppression d'un état cible et la dissolution d'un groupe lié à des règles Entry sont bloquées jusqu'au retrait des règles concernées. Il ne s'agit pas encore d'un nœud Exit complet ni d'un espace de navigation graphique par sous-machine.

## AN.02b — Any State par sous-machine

Dans les détails d'une transition dont la source est « Tous les états », choisir **Portée Any State** : tout le graphe ou une sous-machine précise. Une transition scoped n'est candidate que si l'état actif appartient à cette sous-machine, y compris ses descendants. La priorité est celle de l'ordre des transitions Any State existant ; les règles globales historiques restent inchangées. Pendant un fondu, la portée est celle de l'état cible actif. La destination peut être interne ou externe, et les transitions de groupe existantes restent disponibles. La représentation graphique indique la portée via le groupe source ; la dissolution d'un groupe référencé est bloquée. Les graphes sans `scopeMachineId` conservent leur comportement. Le nœud Exit explicite et la navigation graphique dédiée restent à implémenter.

## AN.02c — Exit explicite d'une sous-machine

Sélectionner un état dans une sous-machine, ouvrir Sous-machines d'états et choisir **Créer transition vers Exit**. Le nœud Exit apparaît dans le graphe ; modifier la destination dans les détails de la transition. La destination est un état ou une sous-machine sœur dans le niveau parent, jamais un état interne au groupe quitté. La transition conserve les conditions, le temps de sortie, le fondu, la priorité et les événements de sortie déjà gérés par le runtime. Exit ne joue pas de clip et n'est pas un état temporaire. Chaque route est stockée sous forme d'une transition existante avec `exitMachineId` facultatif et destination réelle `to` : pas de changement dans les API de scripts ni de migration des anciens graphes. Les transitions sortantes indépendantes du nœud Exit, le chaînage de plusieurs Exit et la navigation graphique par niveau ne sont pas inclus dans ce lot. La dissolution de groupes est bloquée tant que des routes Exit existent afin de ne pas réécrire leurs destinations silencieusement.

## AN.02d — Navigation hiérarchique Animator

La Vue globale historique reste disponible. Base Layer affiche les états racine et les sous-machines directes. Ouvrir un groupe affiche ses états directs, groupes enfants et le fil d'Ariane ; le bouton Machine parente revient au niveau supérieur. Les transitions traversant un niveau sont projetées sur le groupe enfant ou le portail parent. Les nouveaux états et clips ajoutés dans une sous-machine lui sont rattachés, et son Entry peut être choisi sans modifier celui de la racine. Les transitions Any State créées depuis le niveau actif reçoivent sa portée. Navigation conservée uniquement dans l'éditeur, sans changement du runtime ni du format de sauvegarde. Les coordonnées restent celles du graphe global ; les positions de groupes sont calculées à l'affichage. Les conditions Entry restent éditables dans les détails de sous-machine. Aucun test navigateur réel exécuté localement.

## AN.03a — Machines indépendantes par couche (runtime)

Une couche existante conserve le format clip/poids/masque. Pour une machine indépendante, ajouter `stateMachine: {entry, states, transitions, machines: []}` à une couche (ou états inline avec les mêmes champs). Le champ clip historique reste requis par le format de couche. Le runtime conserve un état et une horloge par couche, réévalue ses transitions à partir des paramètres communs, et expose son état dans `_animatorFrame.layers[i].frame` conformément au contrat de l'API Animator. Les Triggers consommés sont remis à zéro après leur évaluation, chaque couche lit le même instantané de paramètres. Les signaux automatiques sont préfixés `animation:layer:<index>:` ; les événements de clips personnalisés gardent leur nom. La désactivation d'une couche suspend sa machine ; le remplacement du Controller réinitialise ses machines. Pas de couches imbriquées, ni de paramètres propres à une couche, ni de syncPhase pour une machine indépendante. Le rendu squelettique 3D mélange les échantillons de la couche, y compris les fondus, avant d'appliquer poids et masques. La composition de sprites 2D multicouches, l'éditeur de graphes par couche, Play/CrossFade ciblés par couche et certification navigateur restent à traiter. Les clips sans Motion n'ajoutent pas de canaux à la couche. Aucun changement de l'API Animator de Claude dans ce lot.

## AN.03d.1 — Phase visuelle synchronisée des machines de couche (3D)

Dans Layers, **Synchroniser la pose sur la phase de base** est disponible pour une machine indépendante. Les clips actifs, y compris les échantillons de Blend Tree et les poses sortantes d'un CrossFade, sont échantillonnés à la phase normalisée de Base Layer multipliée par la durée réelle de chaque clip GLB. Une base bouclée revient à zéro à chaque cycle ; une base non bouclée reste à sa pose finale. Le temps d'état de la couche, ses transitions, son poids, ses masques, les événements et les commandes de lecture restent indépendants. Ce réglage est volontairement une synchronisation visuelle, pas une synchronisation de graphe ou de durée de transition Unity. Tant qu'il est actif, le temps de pose et le décalage d'état de la machine ne déterminent plus l'échantillonnage visuel ; désactiver l'option rétablit sa pose à l'horloge locale. Les couches historiques à clip gardent leur formule de vitesse et de décalage. La conversion d'une ancienne couche conserve le réglage de synchronisation. Cette étape concerne les squelettes 3D ; le compositing des sprites 2D reste un lot séparé. Aucun changement de la cadence, du root motion ni du pipeline des callbacks. Tests de pose et d'horloge ajoutés ; validation CI et navigateur à effectuer.
