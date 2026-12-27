# WarAI — agents qui réfléchissent (WARAI.01)

WarAI donne à un objet un **rythme de réflexion**. Le moteur décide **quand** l'objet réfléchit ; le script du projet décide **quoi** : patrouiller, poursuivre, ouvrir une porte… (WL-ENGINE-001).

## Pourquoi ne pas tout mettre dans `Update()` ?

`Update()` s'exécute à chaque image. Regarder autour de soi 60 fois par seconde pour 200 personnages coûte cher et ne se voit pas. Avec WarAI, un personnage réfléchit par exemple 5 fois par seconde et continue de bouger à chaque image. Le moteur répartit ces réflexions entre les images.

## Démarrer en trois étapes

1. Sélectionner l'objet, puis **Add Component → Navigation → WarAI Agent**.
2. Écrire une méthode `OnThink()` dans un WarScript de cet objet.
3. **Play**.

## Exemple : un garde

Script de l'objet « Garde ». La scène contient aussi un objet « Joueur ».

```csharp
using UnityEngine;

public class Garde : MonoBehaviour {
    public float vue = 8f;
    public float vitesse = 3f;
    public string etat = "patrouille";
    private Vector3 depart;
    private Vector3 but;

    void Start() {
        depart = transform.position;
        but = depart + new Vector3(3f, 0f, 0f);
    }

    // Quelques fois par seconde : décider.
    void OnThink() {
        GameObject joueur = GameObject.Find("Joueur");
        if (joueur != null && Vector3.Distance(transform.position, joueur.transform.position) < vue) {
            etat = "poursuite";
            but = joueur.transform.position;
            return;
        }
        if (etat == "poursuite" || Vector3.Distance(transform.position, but) < 0.2f) {
            etat = "patrouille";
            float cote = but.x > depart.x ? -3f : 3f;
            but = depart + new Vector3(cote, 0f, 0f);
        }
    }

    // À chaque image : bouger.
    void Update() {
        if (Vector3.Distance(transform.position, but) > 1f || etat == "patrouille") {
            transform.position = Vector3.MoveTowards(transform.position, but, vitesse * Time.deltaTime);
        }
    }
}
```

`tests/warai-play.test.mjs` exécute ce script tel quel.

## Réglages du composant

| Réglage | Rôle | Par défaut |
|---|---|---|
| Actif | Décoché, l'objet ne réfléchit plus | oui |
| Réflexions par seconde | De 0,05 (une toutes les 20 s) à 60 | 10 |
| Priorité | Le plus grand passe d'abord quand plusieurs objets sont prêts | 0 |
| Étape | Ordre dans l'image : Perception, Mémoire, Interprétation, Décision, Action | Décision |
| Durée conseillée | Au-delà, le dépassement est compté ; rien n'est coupé | 2 ms |

Dans `OnThink()`, `Time.deltaTime` est le temps écoulé depuis la réflexion précédente de cet objet.

## Depuis WarScript

| Appel | Effet |
|---|---|
| `WarAI.CreateAgent(id)`, `WarAI.CreateAgent(id, fréquence)` | Donne un agent à un objet pendant Play |
| `WarAI.RemoveAgent(id)`, `WarAI.HasAgent(id)` | L'enlève, le vérifie |
| `WarAI.SetPaused(id, true)`, `WarAI.IsPaused(id)` | Le met en pause, lit son état |
| `WarAI.SetFrequency(id, fréquence)`, `WarAI.SetPriority(id, priorité)` | Le règle |
| `WarAI.ThinkNow(id)` | Réflexion tout de suite, par exemple quand un bruit retentit |

`id` est l'identifiant de l'objet : `gameObject.id`, `Find("Garde")`… **Stop** remet la scène comme avant Play.

## Ce que le moteur garantit

- **Équité** — 4 ms par image pour l'ensemble. Ce qui ne tient pas attend l'image suivante sans perdre son tour, et passe en tête après 8 reports.
- **Rythme stable** — Pas de dérive. Après un blocage, l'objet réfléchit une fois, pas dix fois d'affilée.
- **Départs décalés** — Cent agents posés ensemble ne réfléchissent pas tous dans la même image.
- **Fin propre** — Stop, changement de scène ou destruction : plus aucun appel. Un jeu figé (`Time.timeScale = 0`) ne réfléchit pas.
- **Compatibilité** — Sans composant WarAI Agent, un projet existant se comporte comme avant.

## Limites

- Un `OnThink()` très long n'est pas interrompu : il s'exécute dans la page. La durée conseillée sert à le repérer.
- `OnThink()` existe pour WarScript et GDScript. JavaScript, C# natif, Blueprint et WarNode n'y ont pas encore accès.
- Pas encore de vision, d'ouïe, de mémoire ni de comportements prêts à l'emploi : ce sont les lots suivants (tickets WARAI.02 à WARAI.18).
- Pas encore de fenêtre de suivi dans l'éditeur. Le temps de WarAI est mesuré dans le Runtime Profiler sous le nom `warai`.

## Pour le code du moteur

`js/core/cognitive-core.js` est le planificateur seul, sans lien avec la scène : `register`, `update`, `unregister` (ou `destroyAgent`), `setEnabled`, `wake`, `tick(ms, contexte)`, `pause`, `resume`, `reset`, `clear`, `snapshot`. `js/core/warai-runtime.js` le relie aux objets de la scène et aux scripts.

Tests : `tests/cognitive-core.test.mjs`, `tests/warai-play.test.mjs`, `scripts/test-warai-browser.mjs`.
