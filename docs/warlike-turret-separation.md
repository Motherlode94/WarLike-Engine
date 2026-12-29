# Séparer la tourelle et le canon

Les modèles armés WarLike Originals ont toujours eu une tourelle et un canon sur leurs propres nœuds, mais posés dans une scène ils ne formaient qu'un seul objet : seule une animation toute faite (`TurretSweep`) pouvait les bouger. Ils peuvent maintenant devenir de vrais GameObjects.

## Dans l'éditeur

1. Poser le véhicule (ou choisir un véhicule déjà présent dans la scène).
2. Menu **GameObject → Séparer la tourelle et le canon** (aussi au clic droit dans la Hiérarchie).

```
Char            châssis : garde son nom, ses scripts, sa physique, sa taille et sa place
└ Tourelle      tourne sur Y, autour de son anneau
  └ Canon       monte et descend sur X, autour de ses tourillons
```

- L'apparence ne change pas, même si le véhicule a été tourné, agrandi ou repeint. L'action s'annule avec Ctrl+Z.
- La tourelle suit le châssis quand il roule et garde sa visée propre.
- Les animations restent avec leur pièce : `Drive` et `Reverse` sur le châssis, `HatchOpen` sur la tourelle, `Fire` (recul) sur le canon. Celles qui tournaient la tourelle ou levaient le canon n'existent plus sur les pièces : le Transform s'en charge. Les paramètres correspondants de l'Animator du châssis n'ont donc plus d'effet.
- Pour en faire un modèle réutilisable, enregistrer le véhicule séparé comme Prefab : la hiérarchie est conservée.

## Exemple : la tourelle vise une cible

À attacher à l'objet « Tourelle ».

```csharp
using UnityEngine;

public class ViseeTourelle : MonoBehaviour {
    public string cible = "Cible";
    public float vitesse = 45f;

    void Update() {
        GameObject but = GameObject.Find(cible);
        if (but == null) { return; }
        Vector3 d = but.transform.position - transform.position;
        Vector3 direction = new Vector3(d.x, 0f, d.z);
        if (direction.magnitude < 0.1f) { return; }
        transform.rotation = Quaternion.RotateTowards(transform.rotation, Quaternion.LookRotation(direction), vitesse * Time.deltaTime);
    }
}
```

`tests/warlike-turret-parts.test.mjs` exécute ce script tel quel et vérifie que le canon dessiné pointe la cible, châssis tourné ou en marche.

## Convention d'orientation (REALISTIC.FIX.FACING)

En 3D, les modèles regardent vers leur +Z local et le rendu tourne le lacet dans le sens horaire : un objet avec `rotation = 90` est dessiné tourné vers −X, `rotation = -90` vers +X. Depuis le correctif REALISTIC.FIX.FACING, l'API de script suit la même convention que le rendu : `transform.forward`, `LookRotation` et `eulerAngles.y` décrivent l'orientation dessinée (le lacet stocké est la négation de l'euler Y côté script). Les anciens scripts qui compensaient le miroir gauche/droite (par exemple en inversant X avant `LookRotation`, comme l'ancienne version de cette page) doivent retirer leur compensation.

## Modèles concernés

45 modèles, 130 pièces (`assets/free/warlike/turret-parts/`, 14 Mo) : chars et blindés, véhicules armés, artillerie, extension militaire, navires, robot de combat, hélicoptères d'attaque, véhicules de science-fiction, nid de sacs de sable, et leurs équivalents du kit 2. Les pièces sont aussi dans la bibliothèque, dossier « Tourelles séparées ».

Non séparables :
- **pack tactique Meshy** (`modern-battle-tank`, `modern-ifv-vehicle`, `modern-self-propelled-howitzer`…) : la tourelle est fondue dans des morceaux de maillage sans nom ;
- **porteur antichar** : son lanceur est sur un mât qui se lève ;
- **lances à eau** des camions et bateaux de pompiers ; épaves et états endommagés.

## Pour les outils

`scripts/assets/build-warlike-turret-parts.mjs` lit les GLB publiés et les découpe sans les modifier ; `--check` vérifie que tout est à jour. Chaque pièce du catalogue porte `articulation` (modèle d'origine, rôle, parent, décalage de pivot à pivot). `js/core/model-articulation.js` ne lit que ces données : une autre collection peut déclarer ses pièces de la même façon.
