# WarScript · l’API Unity (MonoBehaviour)

WarScript s’écrit maintenant comme un script Unity. Un nouveau script `.wls` est une classe `MonoBehaviour` :

```csharp
using UnityEngine;
using System.Collections;

public class PlayerController : MonoBehaviour
{
    [Header("Mouvement")]
    [Range(0f, 20f)] public float speed = 6f;
    public float jumpForce = 7f;
    public KeyCode jumpKey = KeyCode.Space;

    private Rigidbody2D rb;

    void Awake()  { rb = GetComponent<Rigidbody2D>(); }

    void Update()
    {
        float h = Input.GetAxis("Horizontal");
        rb.velocity = new Vector2(h * speed, rb.velocity.y);

        bool grounded = Physics2D.Raycast(transform.position, Vector2.down, 0.6f);
        if (Input.GetKeyDown(jumpKey) && grounded)
            rb.AddForce(Vector2.up * jumpForce, ForceMode2D.Impulse);
    }

    void OnTriggerEnter2D(Collider2D other)
    {
        if (other.CompareTag("Coin")) { Destroy(other.gameObject); }
    }
}
```

Le même texte se lit dans Unity ; il s’exécute dans Play Web et dans le jeu exporté, sans .NET.

## Ce qui est pris en charge

**Syntaxe C#** : `using …;`, `namespace`, `public class X : MonoBehaviour`, attributs `[SerializeField]`, `[Header]`, `[Tooltip]`, `[Range]`, `[Min]`, `[Space]`, `[TextArea]`, `[HideInInspector]`, `[RequireComponent]` ; modificateurs `public`/`private`/`protected`/`static`/`const`/`readonly` ; auto-propriétés `{ get; private set; }` ; méthodes `=> expression` ; `switch`/`case`/`default`, `do … while`, `? :`, `??`, casts `(int)x`, chaînes interpolées `$"Score : {score}"`, suffixes `2.5f`, `double`/`long` (lus comme `float`/`int`), arguments `out` (`out RaycastHit hit`, `out var c`).

**C# du langage (lot 2)** :
- **Texte et nombres** : méthodes de `string` (`ToUpper`, `ToLower`, `Trim`, `Substring`, `Split`, `Replace`, `Contains`, `StartsWith`, `EndsWith`, `IndexOf`, `PadLeft`…), `string.Join`, `string.Format`, `string.IsNullOrEmpty`, `int.Parse`, `int.TryParse(s, out int v)`, `float.Parse`, `int.MaxValue`, `Math.*`, `char.IsDigit`… ; formats `x.ToString("F2")`, `$"{x:F2}"`, `"N0"`, `"D3"`, `"P0"`, `"0.00"`. Une chaîne `$"…"` peut contenir des chaînes et des parenthèses : `$"{(ok ? "oui" : "non")}"`.
- **LINQ** (`using System.Linq`) sur les tableaux et les `List` : `Where`, `Select`, `Any`, `All`, `Count`, `Sum`, `Max`, `Min`, `Average`, `First`, `FirstOrDefault`, `Last`, `OrderBy`, `OrderByDescending`, `Distinct`, `Take`, `Skip`, `ToList`, `ToArray`, `Contains` ; sur une `List` : `Find`, `FindAll`, `FindIndex`, `Exists`, `TrueForAll`, `RemoveAll`, `ForEach` ; `Dictionary.TryGetValue(clé, out var v)`. Une requête est évaluée tout de suite (pas d’exécution différée).
- **Types du script** : `enum` (valeurs numérotées, `= 5`, `[Flags]`, casts, `switch`, liste de valeurs dans l’Inspector), `interface` (méthodes), `struct` (copiée à l’affectation et au passage en paramètre), `static class` et membres `static`/`const` des classes, propriétés calculées `{ get { … } set { … } }` et `=> expression`.
- **Instructions** : `try`/`catch (Type e)`/`when (…)`/`finally`, `throw new Exception("…")`, `throw;` ; les erreurs du moteur deviennent l’exception C# attendue (`NullReferenceException`, `IndexOutOfRangeException`, `DivideByZeroException`, `KeyNotFoundException`, `FormatException`, `InvalidOperationException`…). Le budget d’exécution dépassé ne se rattrape pas.
- **Expressions** : `int?` (`HasValue`, `Value`, `??`), `a?.b`, `x switch { 1 => …, > 5 => …, _ => … }`, `if (x is Ennemi e)`, cast vers une classe `(Ennemi)x`, `char` (`(int)'A'`, `(char)65`).
- **Méthodes** : paramètres optionnels `int b = 10`, arguments nommés `Add(1, b: 2)`, `params int[] v`, fonctions locales, déclarations multiples `int a = 1, b = 2;` (aussi dans `for`).
- **Délégués** : `Action`, `Action<T>`, `Func<…>`, `public event Action<int> OnHit;`, `OnHit += v => …`, `-=`, `OnHit?.Invoke(2)`, `OnHit(2)`. Un délégué n’est pas sauvegardé avec les champs.

**Messages** : `Awake`, `OnEnable`, `Start` (aussi `IEnumerator Start`), `FixedUpdate`, `Update`, `LateUpdate`, `OnDisable`, `OnDestroy`, `OnCollisionEnter/Stay/Exit(Collision)`, `OnTriggerEnter/Stay/Exit(Collider)` et leurs versions `2D` (`Collision2D`, `Collider2D`). Le paramètre est facultatif.

**Coroutines** : `IEnumerator`, `yield return null`, `new WaitForSeconds(t)`, `new WaitForSecondsRealtime(t)`, `new WaitUntil(() => …)`, `new WaitWhile(() => …)`, `yield return StartCoroutine(…)`, `yield break`, `StartCoroutine`, `StopCoroutine`, `StopAllCoroutines`, `Invoke`, `InvokeRepeating`, `CancelInvoke`, `IsInvoking`. Comme dans Unity, une attente commence à l’image suivante et un GameObject désactivé arrête ses coroutines.

**Opérateurs binaires** : `& | ^ ~ << >>` sur les `int` (masques, `1 << layer`), `& | ^` sur les `bool`, et les énumérations à drapeaux : `(flags & CollisionFlags.Below) != 0`, `flags.HasFlag(…)`, `(int)flags`.

**Génériques** : méthodes `T Pick<T>(T a, T b)`, `Pick<int>(…)`, classes `class Pool<T> where T : class { … }`, `Pair<A, B>`, `default(T)`. Les classes d’aide peuvent être déclarées avant ou après la classe MonoBehaviour, dans le même fichier.

**Valeurs** : `Vector2`, `Vector3`, `Quaternion`, `Color` (copiés à l’affectation, opérateurs `+ - * /`, `==`), énumérations `KeyCode`, `ForceMode`, `ForceMode2D`, `Space`, `RigidbodyType2D`, `CollisionFlags`.

**Objets de scène** : `GameObject`, `Transform`, `Rigidbody`, `Rigidbody2D`, `CharacterController`, `Collider`/`Collider2D` (Box, Sphere, Capsule, Mesh, Circle…), `Collision`/`Collision2D`, `RaycastHit`/`RaycastHit2D`, `Animator`, `AudioSource`, `Light`, `Camera`, `SpriteRenderer`, `ParticleSystem`.

**Classes statiques** : `Mathf`, `Random`, `Time` (`timeScale` ralentit tout le jeu), `Input` (touches, axes `Horizontal`/`Vertical` (clavier, sinon stick gauche de la manette)/`Mouse X`/`Mouse Y`/`Gamepad Left X`/`Gamepad Left Y`/`Gamepad Right X`/`Gamepad Right Y` (sticks analogiques, Y vers le haut), boutons `Jump`/`Fire1`…, souris), `Physics` / `Physics2D` (Raycast, Linecast, Overlap…), `Debug`, `GameObject.Find`/`FindWithTag`, `Instantiate`/`Destroy`, `SceneManager`, `PlayerPrefs`, `Application`, `Screen`, `Camera.main`.

**Application** : `Application.Quit()` termine le Play dans l’éditeur (retour au menu dans le jeu exporté) ; `Application.builtInPause = false` retire la pause intégrée sur Échap, pour qu’un script gère lui-même Échap (remis à `true` à chaque Play/Stop). `PlayerPrefs.SetInt/GetInt/SetFloat/GetFloat/SetString/GetString/HasKey/DeleteKey/DeleteAll/Save` sont des alias de `Save.*`.


**Scripts entre eux** : `autreScript.enabled = false` met un autre script en veille et `= true` le réveille (OnDisable / OnEnable suivent), `GetComponent<PlayerHealth>().TakeDamage(10)`, lecture/écriture des champs `public`, `SendMessage("Méthode")`, champs `static` partagés (`GameManager.score`). Un champ `public PlayerHealth target;` ou `public GameObject prefab;` se règle dans l’Inspector avec la liste des objets de la scène.

## Repère Unity

Un composant WarScript créé maintenant utilise le repère Unity : `transform.position` est le **centre** de l’objet en mètres (64 px = 1 m) et, en 2D, **y monte** et l’angle tourne dans le sens anti-horaire. Les composants des projets existants gardent exactement leur ancien comportement (coin de l’objet, y vers le bas à l’écran) : rien ne change pour eux, et l’ancienne API (`Move`, `Rotate`, `Log`, `Input.GetKey("e")`, `Save.*`, `Events.*`…) reste disponible dans tous les scripts.

## Différences avec Unity à connaître

- Les requêtes physiques (`Raycast`, `Overlap…`) testent les boîtes englobantes des colliders, pas leur forme exacte.
- `GameObject.CreatePrimitive` n’existe pas encore : dupliquer un objet de la scène avec `Instantiate`.
- Les génériques sont « effacés » à l’exécution (comme en Java) : dans `Pool<T>`, une valeur de type `T` n’est pas vérifiée contre l’argument réel (`Pool<Bullet>` accepterait un autre objet). Pas de tuples (`(int a, int b)`), de motifs `and`/`or`, d’`?[ ]`, de propriétés dans une `interface`, ni de `foreach` sur un `Transform`. Un `bool` s’affiche `true`/`false` (Unity écrit `True`/`False`).
- `>>=` n’existe pas (écrire `x = x >> 2`) ; une division entre deux `int` donne un nombre décimal, comme toujours en WarScript.
- Chaque appel (Update, coroutine…) garde son budget de 65 536 opérations.
## Exporter vers Unity

Dans Script Studio, **WarScript → Unity** crée un fichier `.cs` à placer dans `Assets/` d’un projet Unity : la classe MonoBehaviour, ses attributs, coroutines, génériques et classes d’aide sont réécrits en C# Unity. L’ancienne API WarLike est traduite quand Unity a un équivalent exact (`Log` → `Debug.Log`, `Rotate(a)` → `transform.Rotate`, `transform.position.x += …` → nouveau `Vector3`, `Save.SetInt` → `PlayerPrefs.SetInt`, `Animator.SetTrigger` → `GetComponent<Animator>()…`). Les appels sans équivalent (`Events.*`, `Get`/`Set`/`Signal`, `Tags.*`…) sont signalés et rien n’est généré ; `[Persist]` et l’ancien repère donnent un avertissement. Les commentaires du script ne sont pas recopiés. WarLike ne compile pas ce fichier avec Unity : relis-le avant de l’utiliser.

Le bouton **WarScript → C#** reste destiné au runtime C# natif de WarLike (bridge .NET), qui n’a pas l’API Unity : un script de ce style y est refusé avec un message.
