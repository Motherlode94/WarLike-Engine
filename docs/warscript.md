# WarScript · C# simplifié

WarScript est le langage `.wls` de WarLike. Il s’inspire de C# mais s’exécute directement dans le navigateur via un interpréteur dédié, sans traduction en JavaScript ni .NET obligatoire. Le même runtime accompagne le jeu exporté. Le C# natif `.cs` reste disponible en parallèle via le bridge .NET.

> **Nouveau : WarScript parle Unity.** Un nouveau script est une classe `MonoBehaviour` avec l’API Unity (GameObject, Rigidbody, Vector3, Physics.Raycast, coroutines, GetComponent<T>…). Voir [warscript-unity.md](warscript-unity.md). La suite de cette page décrit l’API historique, toujours prise en charge.

## Créer et utiliser un comportement

1. Sélectionner un GameObject, **Ajouter un composant → Jeu Web → WarScript · C# simplifié**.
2. Déplier le composant **WarScript** puis **Modifier le WarScript**. On peut aussi ouvrir **Window → Script Studio** et créer un `.wls`.
3. Écrire le code, utiliser **Vérifier / compiler** et enregistrer avec Ctrl+S. Le script est attaché à l’objet depuis lequel Script Studio a été ouvert.
4. Régler ses champs publics dans l’Inspector puis lancer Play. Arrêter Play avant de changer les sources. Les fichiers liés suivent leurs sauvegardes externes, comme les autres scripts de Script Studio.
5. Enregistrer le projet puis exporter le jeu Web. Les erreurs WarScript bloquent Play et l’export avec le nom de l’objet, la ligne et la colonne.

```csharp
public float speed = 45;
private float elapsed = 0;

Start() {
    Log("Comportement prêt");
}

Update() {
    elapsed += Time.deltaTime;
    Rotate(speed * Time.deltaTime);
    if (Input.GetKeyDown("e")) {
        Set("lastInteraction", elapsed);
        Signal("script:interaction");
    }
}
```

`class Nom { … }`, `public` et `void` sont facultatifs. Les points-virgules peuvent être remplacés par un retour à la ligne à la fin d’une instruction. Les noms des champs et méthodes sont sensibles à la casse. Les commentaires `//` et `/* … */` sont acceptés.

## Syntaxe v2

Types : `float`, `int`, `bool`, `string`, `Vector3`, `var`. Les champs déclarés en tête de script sont publics par défaut ; `private` les masque dans l’Inspector. Les variables locales appartiennent à leur méthode ou leur bloc. Les valeurs publiques enregistrées sont propres à chaque GameObject, même lorsque plusieurs objets partagent le même fichier.

Les conditions `if` / `else`, `return`, affectations `=`, `+=`, `-=`, `*=`, `/=`, `++`, `--`, calculs, comparaisons et opérateurs `&&`, `||`, `!` sont disponibles. Les méthodes personnelles peuvent déclarer un type de retour (`float`, `int`, `bool`, `string`, `Vector3` ou `void`) et jusqu’à huit paramètres typés. Les formes anciennes sans paramètres sont conservées. `for`, `while`, `break` et `continue` partagent le budget de 4096 opérations du callback ; les appels sont limités à huit niveaux. Un `Vector3` se crée avec `Vector3(x,y,z)` ou `new Vector3(x,y,z)` ; l’addition, la soustraction et la multiplication/division par un nombre sont prises en charge.

| Méthode | Appel par le moteur |
| --- | --- |
| `Awake()` | Une fois quand l’objet devient actif, même si le composant est désactivé |
| `OnEnable()` | À chaque activation du composant sur un objet actif |
| `OnDisable()` | À chaque désactivation, avant le nettoyage final |
| `Start()` | Une fois avant les mises à jour |
| `FixedUpdate()` | Pas de simulation de 0,02 s |
| `Update()` | Une fois par image de simulation active |
| `LateUpdate()` | Après les composants et le gameplay de cette image |
| `OnDestroy()` | À la suppression du composant, au remplacement de scène ou à Stop |

`Awake` et `Start` ne se répètent pas lors d’une réactivation. `enabled = false` suspend uniquement ce script ; `gameObject.SetActive(false)` suspend l’objet et tous ses scripts. Le moteur observe ces changements aux frontières des callbacks. Un changement dans `Awake`, `OnEnable` ou `Start` peut donc empêcher les callbacks suivants de cette image. `OnDestroy` est appelé une seule fois pour les instances déjà éveillées, même si elles ont été désactivées ou mises en erreur. Un objet resté inactif depuis le chargement n’est pas éveillé et ne reçoit pas `OnDestroy`.

Un composant désactivé ne reçoit plus les mises à jour. Pause suspend le traitement ; les menus et journaux filtrent les touches lorsque l’interface accapare les entrées. Les champs d’instance sont sérialisés dans la sauvegarde de partie, et Stop restaure la scène d’édition. En coop, seul l’hôte exécute les WarScripts.

## Mode Unity — classe MonoBehaviour compatible

WarScript accepte désormais la forme **C# inspirée d'Unity** suivante, toujours interprétée par la VM WarScript bornée :

```csharp
public class HeroController : MonoBehaviour {
    [SerializeField] private float speed = 3;
    public int steps = 0;

    void Awake() { Log("Hero prêt"); }
    void Start() { Log("Début"); }
    void Update() {
        transform.Translate(speed * Time.deltaTime, 0, 0);
        steps++;
    }
    void OnDestroy() { Log("Fin"); }
}
```

- **MonoBehaviour** est le seul type de base explicitement accepté pour cette forme. Ce n'est pas un compilateur Unity/.NET.
- `[SerializeField]` permet d'exposer à la configuration du composant un champ `private` sans rendre tous les champs privés modifiables ; les `public` restent configurables.
- `Awake`, `OnEnable`, `Start`, `FixedUpdate`, `Update`, `LateUpdate`, `OnDisable` et `OnDestroy` conservent les garanties du runtime WarScript actuel.
- La conversion `WarScript → C#` conserve `[SerializeField]` et génère une classe `WarLike.Runtime.MonoBehaviour` ; elle échoue explicitement pour les API non compatibles.
- Les véritables APIs `GetComponent<T>()`, `AddComponent<T>()`, `Transform` et les messages du framework existent dans **WarLike.Runtime C#**. Leur syntaxe générique n'est **pas** interprétée dans les fichiers `.wls`. Utiliser un composant `.cs` natif pour ces besoins.

**Limitation importante :** l'exécution native C# nécessite le pont local autorisé. L'export Web autonome exécute WarScript, pas automatiquement l'assemblage C#/.NET. Les contraintes d'isolation et de confiance des scripts restent obligatoires.

## API v1

| API | Utilisation |
| --- | --- |
| `Time.deltaTime`, `Time.fixedDeltaTime`, `Time.time` | Temps en secondes ; le pas fixe utilise 0,02 s |
| `Rotate(angle)` / `Rotate(x,y,z)` | Rotation en degrés ; la forme courte agit autour de l’axe principal 2D/3D |
| `Move(x,y,z)` | Déplacement avec collisions, en mètres ; en 2D utiliser X/Y, en 3D X/Z au sol et Y vertical |
| `transform.Translate(x,y,z)`, `transform.Rotate(…)` | Alias de Move et Rotate |
| `transform.position` / `.x`, `.y`, `.z` | Position en mètres ; une affectation directe téléporte l’objet |
| `transform.rotation.x/y/z` | Angles en degrés |
| `Input.GetKey("d")`, `Input.GetKeyDown("e")` | Touche maintenue ou pressée cette image |
| `Get("nom")`, `Set("nom", valeur)` | Variables globales partagées avec Blueprint ; une variable absente vaut 0 |
| `Signal("nom")` | Déclenche les comportements Blueprint qui écoutent ce signal |
| `Log(valeur)`, `Debug.Log(valeur)` | Console du moteur |
| `SetVisible(bool)`, `SetLight(bool)` | Rendu et activation de la lumière |
| `enabled`, `isActiveAndEnabled` | Activation du script courant (booléen modifiable) et état combiné script/objet en lecture seule |
| `gameObject.activeSelf`, `gameObject.SetActive(bool)` | État et activation de l’objet ; le choix de visibilité du Renderer est conservé |
| `light.intensity`, `light.enabled`, `gameObject.active` | Propriétés modifiables de l’objet courant |
| `Mathf.Sin/Cos/Abs/Min/Max/Clamp` | Calculs numériques ; angles trigonométriques en radians |

Le moteur conserve 64 unités de scène par mètre. WarScript agit sur les mêmes entités que les composants et Blueprint ; il ne crée pas un deuxième état de scène. Dans Play C# local, les écritures natives arrivent avant WarScript et le gameplay Web.

## Périmètre

WarScript v2 n’est pas un compilateur C#. Il prend en charge les **boucles `while` bornées** par le budget d'exécution ainsi que la forme `class ... : MonoBehaviour`, mais n’implémente pas les imports, bibliothèques .NET, boucles `for` / `foreach`, tableaux, héritages personnalisés, paramètres de méthodes ni coroutines. Les messages de collision sont sans paramètre (voir WS.27). Une boucle sans terminaison échoue avec un diagnostic de ligne/colonne plutôt que de bloquer l’éditeur. La conversion C# génère un compteur de sécurité pour les boucles `while`. Pour du C# complet, choisir `.cs` et `MonoBehaviour` dans le runtime .NET.

Chaque script WarScript est limité à 64 Ko et 12 000 symboles ; les champs et méthodes n’ont pas de plafond de nombre distinct. Chaque appel de cycle de vie conserve son budget de 4096 opérations et sa profondeur de 8 appels. Le nombre de scripts attachés par objet et actifs par scène n’a plus de plafond fixe. Une erreur arrête le composant concerné et s’affiche dans Console ; les autres composants continuent. Corriger puis relancer Play.

Voir aussi : [Animation Studio et API Animator](animation-studio.md).

## Exemple de fonction et boucle

```csharp
public int total = 0;
int Twice(int n) { return n * 2; }
void Update() {
    for (int i = 0; i < 4; i++) {
        if (i == 1) { continue; }
        total += Twice(i);
    }
}
```

Le passage explicite C# → copie WarScript Web, les masques et les prefabs sont détaillés dans [la livraison du 19 novembre](animation-prefabs-scripting-depth-2026-11-19.md). Ce passage ne compile pas un assemblage .NET dans le navigateur.

## Exercice gameplay — caméra et sprite

Sur un GameObject 2D portant Camera2D, utiliser `camera.mode = "follow";`, `camera.targetId = 2;` (remplacer 2 par l’identifiant réel de la cible), puis `camera.zoom = 2;` pour le mode zoom historique ou `camera.orthographicSize = 180;` pour le cadrage orthographique en unités de scène. Sur une caméra 3D, `camera.fieldOfView = 75;` règle la lentille native.

Cadrage du suivi 2D (zone morte, anticipation, limites du monde) : `camera.deadZoneWidth`, `camera.deadZoneHeight`, `camera.lookAheadX`, `camera.lookAheadY`, `camera.boundsEnabled`, `camera.boundsMinX`, `camera.boundsMinY`, `camera.boundsMaxX`, `camera.boundsMaxY` — voir [camera-2d-framing.md](camera-2d-framing.md).

Sur un personnage avec Sprite Renderer 2D, essayer :

```csharp
void Update() {
    if (Input.GetKey("q")) { sprite.flipX = true; }
    if (Input.GetKey("d")) { sprite.flipX = false; }
}
```

Modifier ensuite `sprite.opacity` (0 à 1), `sprite.flipY` et `sprite.enabled`. En 3D, `mesh.visible` modifie la visibilité de l’objet, pas ses matériaux. Animator.Play et Animator.CrossFade restent les commandes natives existantes. Ces exemples ne nécessitent aucun composant payant. Vérifier les résultats en Play ; les effets d’une caméra Pixel Perfect sur le zoom restent prioritaires.

## WS.17 — Audio Source

Play/Stop activent la source native; pause et redémarrage one-shot restent à compléter.

Exercice gratuit : adapter les composants et tester en Play.

```csharp
Start(){Audio.SetVolume(.5);Audio.SetSpatial(false);Audio.Play();}
```

## WS.18 — Santé, IA, combat, contrôleurs et véhicules : retirés

Les API de gameplay (`Health`, `AI`, `Combat`, `RTS`, `FPS`, `SetHealth`, `health`, l’ancien `controller.*` du contrôleur de personnage WarLike, `vehicle.*`, `world.timeScale`) ont été retirées avec les composants de genre, en décembre 2026. Comme dans Unity, la santé ou les dégâts s’écrivent dans le script : un champ `public float vie = 100;`, une méthode qui le diminue, un `Signal("mort")` quand il atteint zéro. Un script qui les utilise encore affiche une erreur de compilation qui nomme l’API absente.

Depuis décembre 2026, `controller.*` désigne de nouveau un composant, mais celui d’Unity : le **Character Controller** (voir WS.27). Il ne lit aucune touche ; c’est le script qui décide du mouvement.

## WS.19 — Interaction API

`Interaction.Find(range)` returns the nearest reachable interactable ID (0 if none). `Interaction.Distance(range)` returns its distance in metres (-1 if none). This queries proximity in 2D and 3D without activating the object.

```csharp
void Update() {
    if (Input.GetKeyDown("e")) {
        Log(Interaction.Find(3));
    }
}
```

## WS.20 — UI Programming

Texte et interactivité; sliders, images et callbacks à compléter.

Exercice gratuit : adapter les composants et tester en Play.

```csharp
Start(){UI.SetText(1,"Ready");UI.SetInteractable(1,false);}
```

## WS.21 — Scene Management

Transition différée via game-session; test navigateur à compléter.

Exercice gratuit : adapter les composants et tester en Play.

```csharp
Start(){Scene.Load("next");}
```

## WS.22 — Save System

Un jeu garde deux sortes de données, comme dans Unity.

### Variables persistantes (équivalent de `PlayerPrefs`)

Elles restent d'une session à l'autre, même après une nouvelle partie ou le chargement d'une sauvegarde : meilleur score, réglages, tutoriel déjà vu, objets débloqués.

| Appel | Rôle |
| --- | --- |
| `Save.SetInt/SetFloat/SetString/SetBool(clé, valeur)` | Enregistre une valeur |
| `Save.GetInt/GetFloat/GetString/GetBool(clé, défaut)` | Lit une valeur ; rend `défaut` si la clé n'existe pas ou n'a pas ce type |
| `Save.HasKey(clé)` · `Save.DeleteKey(clé)` · `Save.DeleteAll()` | Teste, supprime une clé, efface tout le profil |

Clés : lettres, chiffres, `_ . : -`, 64 caractères. Limites : 256 variables et 64 Ko par profil. Une copie de secours est écrite à chaque enregistrement : si les données sont abîmées, le jeu repart de la copie, sinon des valeurs par défaut, sans jamais s'arrêter.

### Champs `[Persist]`

Un champ marqué `[Persist]` est rechargé au démarrage du script et enregistré automatiquement dès qu'il change, sans aucun appel. La valeur est propre à chaque objet de la scène. Un script restauré depuis une sauvegarde de partie garde la valeur de cette sauvegarde.

```csharp
[Persist] public int best = 0;      // meilleur score, conservé entre les sessions
[Persist] public Vector3 checkpoint;
```

### Profils de joueur

Chaque profil a ses propres variables et ses propres emplacements de partie : plusieurs joueurs sur le même ordinateur, ou plusieurs « fichiers » comme dans les jeux classiques. Le profil actif est retenu pour la session suivante.

`Save.SetProfile("lea")` · `Save.Profile()` · `Save.SetProfile("")` (profil par défaut) · `Save.DeleteProfile("lea")` (supprime ses variables et ses parties).

### Parties complètes

Mêmes emplacements et mêmes données que l'action Blueprint « Sauvegarder la partie » : objets, variables globales, progression des scènes. Le chargement s'applique à l'image suivante.

| Appel | Rôle |
| --- | --- |
| `Save.Game("slot")` · `Save.Load("slot")` · `Save.Exists("slot")` | Sauvegarde, charge, teste (sans nom : `quick`) |
| `Save.DeleteSlot("slot")` | Supprime une sauvegarde |
| `Save.SlotCount()` · `Save.SlotName(i)` | Liste les sauvegardes du profil, la plus récente d'abord |
| `Save.SlotDate("slot")` · `Save.SlotAge("slot")` | Date (`2026-12-02 00:40`) et âge en secondes (`-1` si absente) |
| `Save.AutoSave(secondes, "slot")` | Sauvegarde automatique toutes les 10 à 3600 s de jeu ; `0` l'arrête |

### JSON

`JSON.Stringify(valeur)` et `JSON.Parse(texte)` pour les nombres, textes, booléens et `Vector3` (les collections suivent avec WS.26).

### Exercice gratuit — WarLike Academy

Un menu « Continuer » qui charge la sauvegarde la plus récente, une sauvegarde automatique toutes les 2 minutes, et un meilleur score conservé sans code.

```csharp
[Persist] public int best = 0;
public int score = 0;

Start() {
    Save.AutoSave(120, "auto");
    if (Save.SlotCount() > 0) {
        Log("Dernière partie : " + Save.SlotName(0) + " — " + Save.SlotDate(Save.SlotName(0)));
    }
}

void Continuer() {
    if (Save.SlotCount() > 0) {
        Save.Load(Save.SlotName(0));
    }
}

void Gagner(int points) {
    score = score + points;
    if (score > best) {
        best = score;            // enregistré tout seul grâce à [Persist]
    }
}
```

## WS.23 — Prefab API

Créer, détruire et retrouver des objets pendant le jeu, comme `Instantiate` et `Destroy` dans Unity.

### Instantiate

`Instantiate(source)` crée une copie et rend l'**identifiant** du nouvel objet (un `int`).

| Forme | Effet |
| --- | --- |
| `Instantiate(source)` | Copie à la place du modèle |
| `Instantiate(source, position)` | … à une position `Vector3` en mètres (comme `transform.position`) |
| `Instantiate(source, position, rotationY)` | … tournée de `rotationY` degrés |
| `Instantiate(source, position, rotationY, parentId)` | … comme enfant d'un autre objet |

La `source` peut être :

- l'identifiant d'un objet de la scène (`Instantiate(12)`) ou son nom (`Instantiate("Balle")`) : c'est le « modèle », copié avec tous ses enfants ;
- un asset du catalogue : `"crate"` en 2D, un modèle ou une primitive 3D (`"primitive-cube"`).

Astuce : un modèle **caché ou désactivé** dans la scène sert de prefab. Ses copies apparaissent visibles et actives, et leurs scripts redémarrent (`Awake`, `Start`…) avec les valeurs écrites dans le modèle.

### Destroy

`Destroy()` détruit l'objet du script, `Destroy(id)` un autre objet, `Destroy(id, secondes)` après un délai de jeu. Les enfants sont détruits avec lui et `OnDestroy()` est appelé sur leurs scripts. Les copies créées en jeu sont retirées de la scène ; un objet placé dans l'éditeur est seulement marqué détruit, comme avec l'action Blueprint, et **Stop** le rétablit.

### Références

`gameObject.id` (lecture seule), `Find("Nom")`, `FindWithTag("ennemi")`, `CountWithTag("ennemi")` (rendent `0` si rien ne correspond), et `GameObject.Exists(id)`, `GameObject.Name(id)`, `GameObject.Position(id)`, `GameObject.SetPosition(id, position)`, `GameObject.SetActive(id, bool)`, `GameObject.Parent(id)`, `GameObject.SetParent(id, parentId)` (`0` détache).

### Pool d'objets

Pour les objets créés très souvent (balles, particules, ennemis), `Prefab.Preload("Balle", 20)` prépare 20 copies cachées. `Instantiate("Balle")` les réutilise au lieu d'en créer de nouvelles, et `Prefab.Release(id)` en rend une au pool au lieu de la détruire.

Limites : 128 instanciations par image, 10 000 objets par scène, 256 objets par pool.

### Exercice gratuit — WarLike Academy

Un canon qui tire une balle par seconde ; chaque balle disparaît au bout de 3 secondes.

```csharp
public float cadence = 1;
private float attente = 0;

Start() {
    Prefab.Preload("Balle", 10);
}

Update() {
    attente = attente - Time.deltaTime;
    if (attente <= 0) {
        attente = cadence;
        int balle = Instantiate("Balle", transform.position);
        Destroy(balle, 3);
    }
}
```

## WS.24 — Events System

Des scripts qui se parlent sans se connaître : l'un annonce « porte ouverte », tous ceux qui écoutent réagissent.

### Émettre

| Appel | Effet |
| --- | --- |
| `Events.Emit("nom")` · `Events.Emit("nom", valeur)` | Envoie l'événement à tous les scripts abonnés |
| `Events.SendTo(id, "nom", valeur)` | Seulement aux scripts de l'objet `id` |
| `SendMessage(id, "Methode", valeur)` | Appelle `Methode` sur les scripts de l'objet `id` qui la possèdent, sans abonnement |

Un nom d'événement contient des lettres, chiffres, `_ . : -` (60 caractères), par exemple `"porte.ouverte"`. La valeur est une donnée simple (nombre, texte, booléen, `Vector3`) copiée : le récepteur ne peut pas modifier celle de l'émetteur.

### Écouter

```csharp
Start() {
    Events.On("porte.ouverte", "QuandPorteOuverte");   // à chaque fois
    Events.Once("boss.mort", "Victoire");              // une seule fois
}

void QuandPorteOuverte(int code) { Log("Porte " + code); }
void Victoire() { Log("Gagné !"); }
```

Une méthode d'écoute prend 0 ou 1 paramètre (la valeur). `Events.Off("nom", "Methode")` arrête une écoute, `Events.Off("nom")` toutes celles de cet événement. Pendant l'écoute, `Events.Value()`, `Events.Name()` et `Events.Sender()` (identifiant de l'émetteur, `0` pour un signal sans acteur) décrivent l'événement.

### Ordre de livraison

Les événements sont livrés **après `Update`**, dans l'ordre d'émission et l'ordre des scripts, avant `LateUpdate`. Un événement émis par une méthode d'écoute est livré dans la même image, au tour suivant (8 tours au plus, puis la suite à l'image d'après) : pas de récursion infinie. Limites : 1 024 événements par image, 32 abonnements par script, 16 Ko par valeur.

Les abonnements font partie de l'état du script : ils sont conservés par `Save.Game` et retrouvés par `Save.Load`, sans relancer `Start`.

### Pont avec les Blueprints

`Events.Emit("porte")` émet aussi le signal Blueprint « porte » ; un signal Blueprint « alarme » (action *Émettre un signal*, dialogue, animation, `game:saved`…) arrive aux scripts abonnés à `"alarme"`, avec `Events.Sender()` égal à l'acteur du signal. Un même événement n'est jamais livré deux fois.

Dans l'aperçu du Script Studio, les événements fonctionnent vraiment, mais seul le script affiché écoute.

### Exercice gratuit — WarLike Academy

Un interrupteur prévient toutes les lampes, sans connaître leur nombre.

```csharp
// Interrupteur.wls
Update() {
    if (Input.GetKeyDown("e")) { Events.Emit("lumiere", true); }
}

// Lampe.wls (sur chaque lampe)
Start() { Events.On("lumiere", "Basculer"); }
void Basculer(bool allumee) { light.enabled = allumee; }
```

## WS.25 — Programmation orientée objet

Déclare tes propres classes dans un script : des objets avec leurs données et leurs méthodes, comme en C#.

### Classe, champs, constructeur

```csharp
class Arme {
    public string nom;
    private int munitions;

    public Arme(string n, int m) {   // constructeur : même nom que la classe
        nom = n;
        munitions = m;
    }

    public bool Tirer() {
        if (munitions <= 0) { return false; }
        munitions--;
        return true;
    }
}

Arme arme;                           // un champ du script qui contient un objet (null au départ)

Start() {
    arme = new Arme("Pistolet", 6);
    arme.Tirer();
    Log(arme.nom);
}
```

Les classes se déclarent au niveau du script (avant ou après les champs et méthodes du script, ou dans `public class MonScript : MonoBehaviour { }`). Un champ, une variable ou un paramètre peut avoir le type d'une classe ; sa valeur par défaut est `null`. `var a = new Arme("x", 1);` déduit le type.

### Encapsulation

| Accès | Visible depuis |
| --- | --- |
| `public` | partout |
| `protected` | la classe et ses sous-classes |
| `private` (par défaut) | la classe seulement |

Les **propriétés** exposent une donnée sans la livrer :

```csharp
public int Vie { get; private set; } = 100;           // lue partout, modifiée dans la classe
public bool Mort { get { return Vie <= 0; } }         // calculée
public int Niveau { get { return niveau; } set { niveau = Mathf.Clamp(value, 1, 99); } }
```

Le compilateur refuse l'accès à un membre `private` ou `protected` depuis l'extérieur, l'écriture d'une propriété en lecture seule et `new` sur un constructeur `private`.

### Héritage

```csharp
abstract class Ennemi {
    protected int pv;
    public Ennemi(int vie) { pv = vie; }
    public abstract int Score();                         // à écrire dans chaque sous-classe
    public virtual void Toucher(int d) { pv = pv - d; }  // peut être redéfinie
}

class Dragon : Ennemi {
    private int armure = 2;
    public Dragon() : base(50) { }                       // appelle le constructeur d'Ennemi
    public override int Score() { return 100; }
    public override void Toucher(int d) {
        if (armure > 0) { armure--; return; }
        base.Toucher(d);                                 // la version d'Ennemi
    }
}
```

- Héritage simple (`class B : A`), 8 niveaux au plus. Seul le script lui-même hérite de `MonoBehaviour`.
- Une méthode redéfinie doit être `virtual`, `abstract` ou `override` dans la classe de base, garder la même signature, et porter `override`. L'appel choisit la version de l'objet réel (`Ennemi e = new Dragon(); e.Score()` donne `100`).
- Une classe `abstract` ne se crée pas avec `new` ; une classe concrète redéfinit toutes les méthodes `abstract`.
- `objet is Dragon` teste le type, `objet as Dragon` convertit (ou donne `null`). `this.champ` désigne le champ de l'objet.

### Références et sauvegarde

Un objet est une **référence** : `Arme b = a;` puis `b.nom = "x"` modifie aussi `a`. Les objets d'un script sont gardés d'une image à l'autre, dans `Save.Game` / `Save.Load`, dans les champs `[Persist]` et dans `JSON.Stringify` / `JSON.Parse`, avec leurs références partagées et leurs cycles (`$class`, `$id`, `$ref` dans le JSON). Une valeur envoyée par `Events.Emit` est une copie.

Les méthodes d'une classe peuvent appeler l'API WarScript (`Log`, `Events`, `Save`…) ; elles agissent pour l'objet du script. Les champs `public` d'un type objet n'apparaissent pas dans l'Inspector.

Limites : 16 classes par script, 48 membres par classe, 256 `new` par appel de méthode, 4 096 objets en mémoire par script, 16 appels imbriqués. Pas de membres `static`, ni de surcharge (un constructeur et un nom de méthode par classe). La conversion C# ne prend pas encore les classes en charge.

### Exercice gratuit — WarLike Academy

Un inventaire d'objets dont chaque sorte s'utilise différemment.

```csharp
abstract class Objet {
    public string Nom { get; private set; }
    public Objet(string nom) { Nom = nom; }
    public abstract void Utiliser();
}
class Potion : Objet {
    public Potion() : base("Potion") { }
    public override void Utiliser() { health = health + 25; }
}
class Cle : Objet {
    private int porte;
    public Cle(int idPorte) : base("Clé") { porte = idPorte; }
    public override void Utiliser() { Events.SendTo(porte, "ouvrir"); }
}

Objet enMain;

Start() { enMain = new Potion(); }

Update() {
    if (Input.GetKeyDown("e") && enMain != null) {
        enMain.Utiliser();
        Log(enMain.Nom + " utilisé");
        enMain = null;
    }
}
```

## WS.26 — Collections

Ranger plusieurs valeurs dans une seule variable : tableaux, listes et dictionnaires, comme en C#.

### Tableaux — taille fixe

```csharp
int[] scores = { 3, 1, 2 };               // valeurs de départ
string[] noms = new string[] { "Léa", "Tom" };
float[] vitesses = new float[10];         // 10 cases à 0

scores[0] = 5;                            // les cases commencent à 0
for (int i = 0; i < scores.Length; i++) { Log(scores[i]); }
```

### List<T> — taille variable

```csharp
List<string> sac = new List<string>();
sac.Add("Potion");
sac.Insert(0, "Clé");
if (sac.Contains("Potion")) { sac.Remove("Potion"); }
Log(sac.Count + " objet(s), premier : " + sac[0]);
```

| Méthode | Effet |
| --- | --- |
| `Add(x)` · `Insert(i, x)` · `AddRange(autreListe)` | Ajoute |
| `Remove(x)` (rend `bool`) · `RemoveAt(i)` · `Clear()` | Retire |
| `Contains(x)` · `IndexOf(x)` (`-1` si absent) | Cherche |
| `Sort()` (nombres, chaînes, booléens) · `Reverse()` | Range |
| `ToArray()` · `Count` | Copie en tableau · nombre d'éléments |

### Dictionary<K, V> — des valeurs rangées par clé

```csharp
Dictionary<string, int> stock = new Dictionary<string, int> { { "bois", 3 }, { "pierre", 1 } };
stock["bois"] += 2;                        // lit puis écrit
stock["fer"] = 7;                          // ajoute ou remplace
int or = stock.GetValueOrDefault("or", 0); // 0 si la clé n'existe pas
if (stock.ContainsKey("pierre")) { stock.Remove("pierre"); }
```

La clé est un `int` ou un `string`. Lire `stock["x"]` sans clé `"x"` est une erreur : teste avec `ContainsKey` ou utilise `GetValueOrDefault`. `Add(clé, valeur)` refuse une clé déjà présente. `Keys` et `Values` donnent des listes, `Count` le nombre de paires. L'ordre est celui des ajouts.

### foreach

```csharp
foreach (string objet in sac) { Log(objet); }
foreach (var paire in stock) { Log(paire.Key + " : " + paire.Value); }
foreach (string lettre in "WarLike") { }
```

Modifier une collection pendant qu'on la parcourt est une erreur (comme en C#) : parcours une copie, `foreach (int x in liste.ToArray())`, ou utilise `for`.

### Types et références

- Les éléments ont un type, vérifié par le compilateur et à l'exécution : `List<Arme>`, `Dictionary<int, List<string>>`, `List<int[]>`… Une `List<int>` ne va pas dans une `List<float>`.
- Une collection est une **référence**, comme un objet : `List<int> b = a;` puis `b.Clear()` vide aussi `a`. Un champ collection vaut `null` tant qu'on ne l'a pas créé avec `new` ou `{ … }`.
- Les chaînes ont aussi `Length`, `mot[i]` et `foreach`.
- Les collections sont gardées entre les images, dans `Save.Game`, `[Persist]` et `JSON.Stringify` (avec leur type, `$list` / `$dict`).

Limites : 4 096 éléments par collection, 256 éléments dans `{ … }`, tableaux à une dimension (utilise `List<int[]>` pour une grille). Les champs de type collection n'apparaissent pas dans l'Inspector.

### Exercice gratuit — WarLike Academy

Un tableau des scores qui garde les 5 meilleurs et compte les parties de chaque joueur.

```csharp
[Persist] Dictionary<string, int> parties = new Dictionary<string, int>();
List<int> meilleurs = new List<int>();

void FinDePartie(string joueur, int score) {
    parties[joueur] = parties.GetValueOrDefault(joueur, 0) + 1;
    meilleurs.Add(score);
    meilleurs.Sort();
    meilleurs.Reverse();
    while (meilleurs.Count > 5) { meilleurs.RemoveAt(meilleurs.Count - 1); }
    foreach (var p in parties) { Log(p.Key + " : " + p.Value + " partie(s)"); }
}
```

## WS.27 — Physique 3D d’Unity : Character Controller, Wheel Collider, messages de contact

Ces API agissent sur les composants Unity de la catégorie **Physics** (Add Component). Elles n’existent qu’en 3D ; en 2D elles s’arrêtent avec une erreur qui le dit.

| API | Équivalent Unity | Utilisation |
| --- | --- | --- |
| `controller.Move(x, y, z)` | `CharacterController.Move` | Déplacement en mètres (y vers le haut), avec collisions, marches jusqu’à Step Offset et pentes jusqu’à Slope Limit. Renvoie les `CollisionFlags` : 1 = côtés, 2 = au-dessus, 4 = en dessous |
| `controller.SimpleMove(x, z)` | `CharacterController.SimpleMove` | Vitesse en m/s au sol ; la gravité (9,81 m/s²) s’applique. Renvoie `isGrounded` |
| `controller.isGrounded`, `controller.velocity` (`.x/.y/.z`), `controller.collisionFlags` | mêmes propriétés | Lecture seule, état du dernier déplacement |
| `WheelCollider.SetMotorTorque(id, Nm)`, `SetBrakeTorque(id, Nm)`, `SetSteerAngle(id, degrés)` | `motorTorque`, `brakeTorque`, `steerAngle` | `id` = l’objet qui porte la Wheel Collider |
| `WheelCollider.IsGrounded(id)`, `WheelCollider.RPM(id)` | `isGrounded`, `rpm` | Lecture |

Messages de contact 3D (méthodes `void` sans paramètre, comme les messages 2D) : `OnCollisionEnter`, `OnCollisionStay`, `OnCollisionExit`, `OnTriggerEnter`, `OnTriggerStay`, `OnTriggerExit`. Le nom de l’autre objet se lit dans `collision.otherName` ou `trigger.otherName`. Un collider dont **Is Trigger** est coché laisse passer les corps et envoie les messages `OnTrigger…`.

```csharp
public float vitesse = 3;
public string touche = "";
Update() {
    controller.SimpleMove((Input.GetKey("d") ? vitesse : 0) - (Input.GetKey("q") ? vitesse : 0), 0);
}
OnTriggerEnter() { touche = trigger.otherName; }
```

```csharp
// Sur la voiture (Rigidbody + Box Collider) ; les roues 31 à 34 sont ses enfants avec une Wheel Collider.
Update() {
    float couple = Input.GetKey("z") ? 300 : 0;
    WheelCollider.SetMotorTorque(33, couple);
    WheelCollider.SetMotorTorque(34, couple);
    WheelCollider.SetSteerAngle(31, Input.GetKey("q") ? -25 : Input.GetKey("d") ? 25 : 0);
    WheelCollider.SetSteerAngle(32, Input.GetKey("q") ? -25 : Input.GetKey("d") ? 25 : 0);
}
```

Détail des composants, réglages et limites : [Physique 3D d’Unity](unity-physics-3d.md).

## API générique de variantes visuelles — AssetState

Sur un objet visuel d'une famille de catalogue déclarée : `AssetState.Get(id)` renvoie `master`, `damagedLight`, `damaged` ou une chaîne vide ; `AssetState.Has(id, "damagedLight")` teste la disponibilité ; `AssetState.Set(id, "master")` change explicitement la référence d'asset. Le nœud WarNode « Asset · changer de variante visuelle » utilise la même fonction. En JS/TS, utiliser `ctx.AssetState` (lecture du snapshot, commande validée par l'hôte). Utiliser un enfant visuel indépendant pour les acteurs ayant un Mesh Collider, Animator ou modèle procédural. Aucun changement de collider, règles de dégâts, faction, réparation, équipage ou économie n'est automatique. Les scripts du jeu définissent ces règles. L'export inclut les variantes des modèles référencés lorsque le projet contient un appel AssetState ou le nœud correspondant. L'API ne prétend pas à une conversion Unity native. Rendu et sauvegardes restent à certifier.
