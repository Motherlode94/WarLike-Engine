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

**Messages** : `Awake`, `OnEnable`, `Start` (aussi `IEnumerator Start`), `FixedUpdate`, `Update`, `LateUpdate`, `OnDisable`, `OnDestroy`, `OnCollisionEnter/Stay/Exit(Collision)`, `OnTriggerEnter/Stay/Exit(Collider)` et leurs versions `2D` (`Collision2D`, `Collider2D`). Le paramètre est facultatif.

**Coroutines** : `IEnumerator`, `yield return null`, `new WaitForSeconds(t)`, `new WaitForSecondsRealtime(t)`, `new WaitUntil(() => …)`, `new WaitWhile(() => …)`, `yield return StartCoroutine(…)`, `yield break`, `StartCoroutine`, `StopCoroutine`, `StopAllCoroutines`, `Invoke`, `InvokeRepeating`, `CancelInvoke`, `IsInvoking`. Comme dans Unity, une attente commence à l’image suivante et un GameObject désactivé arrête ses coroutines.

**Valeurs** : `Vector2`, `Vector3`, `Quaternion`, `Color` (copiés à l’affectation, opérateurs `+ - * /`, `==`), énumérations `KeyCode`, `ForceMode`, `ForceMode2D`, `Space`, `RigidbodyType2D`, `CollisionFlags`.

**Objets de scène** : `GameObject`, `Transform`, `Rigidbody`, `Rigidbody2D`, `CharacterController`, `Collider`/`Collider2D` (Box, Sphere, Capsule, Mesh, Circle…), `Collision`/`Collision2D`, `RaycastHit`/`RaycastHit2D`, `Animator`, `AudioSource`, `Light`, `Camera`, `SpriteRenderer`, `ParticleSystem`.

**Classes statiques** : `Mathf`, `Random`, `Time` (`timeScale` ralentit tout le jeu), `Input` (touches, axes `Horizontal`/`Vertical`/`Mouse X`/`Mouse Y`, boutons `Jump`/`Fire1`…, souris), `Physics` / `Physics2D` (Raycast, Linecast, Overlap…), `Debug`, `GameObject.Find`/`FindWithTag`, `Instantiate`/`Destroy`, `SceneManager`, `PlayerPrefs`, `Application`, `Screen`, `Camera.main`.

**Scripts entre eux** : `GetComponent<PlayerHealth>().TakeDamage(10)`, lecture/écriture des champs `public`, `SendMessage("Méthode")`, champs `static` partagés (`GameManager.score`). Un champ `public PlayerHealth target;` ou `public GameObject prefab;` se règle dans l’Inspector avec la liste des objets de la scène.

## Repère Unity

Un composant WarScript créé maintenant utilise le repère Unity : `transform.position` est le **centre** de l’objet en mètres (64 px = 1 m) et, en 2D, **y monte** et l’angle tourne dans le sens anti-horaire. Les composants des projets existants gardent exactement leur ancien comportement (coin de l’objet, y vers le bas à l’écran) : rien ne change pour eux, et l’ancienne API (`Move`, `Rotate`, `Log`, `Input.GetKey("e")`, `Save.*`, `Events.*`…) reste disponible dans tous les scripts.

## Différences avec Unity à connaître

- Les requêtes physiques (`Raycast`, `Overlap…`) testent les boîtes englobantes des colliders, pas leur forme exacte.
- `GameObject.CreatePrimitive` n’existe pas encore : dupliquer un objet de la scène avec `Instantiate`.
- Pas de génériques ni de délégués écrits par l’utilisateur, pas d’opérateurs binaires `& |` (tester `CollisionFlags` avec `==`), pas de `foreach` sur un `Transform`.
- Chaque appel (Update, coroutine…) garde son budget de 4096 opérations.
- La conversion WarScript → C# natif (bridge .NET) ne couvre pas l’API Unity : un script de ce style reste en WarScript.
