# Camera 2D · cadrage du suivi (zone morte, anticipation, limites)

Outil de caméra générique, comme Cinemachine dans Unity : il sert les jeux de plateforme, d'action, de tir vu de côté ou de dessus, les RPG et l'aventure, sans contenir de gameplay (WL-ENGINE-001).

Les réglages sont sur le composant **Camera 2D · Scène**, en mode **Suivi** (`follow`). Toutes les valeurs sont en unités du monde. Les valeurs par défaut (0 / désactivé) donnent exactement le suivi d'avant : les anciennes scènes ne changent pas (WL-COMPAT-001).

| Réglage | Effet |
|---|---|
| Zone morte · largeur / hauteur | La caméra ne bouge pas tant que la cible reste dans ce rectangle autour du point visé ; en sortant, la cible pousse le cadre. Évite les tremblements des petits pas et des sauts. |
| Anticipation X / Y | Le cadre se décale devant le mouvement (vers la droite quand la cible va à droite) pour montrer ce qui arrive. Valeur négative = derrière. |
| Anticipation · réactivité | Vitesse à laquelle l'anticipation s'installe et revient au centre à l'arrêt. |
| Limites du monde (Confiner) | Le rectangle visible reste entre X/Y minimum et X/Y maximum. Un niveau plus petit que la vue est centré. L'amortissement du suivi ne peut pas sortir non plus. |

L'état du cadrage (point visé, anticipation) n'est jamais enregistré dans le projet : seule la configuration du composant l'est.

## WarScript

```csharp
Start(){
 camera.mode = "follow";
 camera.deadZoneWidth = 96;   // zone morte de 96 unités
 camera.lookAheadX = 80;      // regarde 80 unités devant
 camera.boundsEnabled = true; // limites du niveau
 camera.boundsMinX = 0; camera.boundsMinY = 0;
 camera.boundsMaxX = 4000; camera.boundsMaxY = 1200;
}
```

Ces propriétés sont lisibles et modifiables sur un GameObject 2D qui porte une Camera 2D ; sur une caméra 3D, elles lèvent une erreur explicite.

## Tests

- `tests/camera-2d-framing.test.mjs` : neutralité des valeurs par défaut, zone morte, anticipation dans les deux sens, limites (bords, niveau plus petit que la vue, amortissement, limites invalides ignorées), mode suivi seulement, WarScript.
- `scripts/test-camera-framing-2d-browser.mjs` (`camera-framing-2d-browser.yml`) : Play dans l'éditeur, zone morte, limites aux deux bords, rien d'enregistré dans la caméra du projet.
