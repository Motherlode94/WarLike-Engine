# WarLike Originals — Transport ferroviaire (trains, métro, tram)

Sept matériels roulants et huit accessoires, construits avec le kit des véhicules (`scripts/assets/warlike-vehicles/rail.mjs`). Dossier `assets/free/warlike/rail/`, identifiants `warlike-rail-<id>`.

| Identifiant | Modèle | Pièces mobiles | Clips en plus de `Idle` |
|---|---|---|---|
| `diesel-locomotive` | Locomotive diesel | 2 bogies, 6 essieux, `Door_L` | `Drive`, `Reverse`, `DoorsOpen` |
| `passenger-coach` | Voiture voyageurs | 2 bogies, 4 essieux, 8 vantaux | `Drive`, `Reverse`, `DoorsOpen` |
| `boxcar` | Wagon couvert | bogies, `Door_L/R` | `Drive`, `Reverse`, `DoorsOpen` |
| `tank-wagon` | Wagon-citerne | bogies | `Drive`, `Reverse` |
| `container-wagon` | Wagon porte-conteneurs | bogies, `Container1/2` | `Drive`, `Reverse` |
| `metro-car` | Rame de métro (motrice) | bogies, 12 vantaux | `Drive`, `Reverse`, `DoorsOpen` |
| `tram` | Tramway articulé | 3 bogies, 12 vantaux, `Pantograph` | `Drive`, `Reverse`, `DoorsOpen`, `PantographRaise` |
| `track-straight`, `buffer-stop`, `catenary-mast` | Voie droite 10 m, heurtoir, poteau caténaire | — | — |
| `rail-signal` | Signal | `Arm` | `SignalClear` |
| `level-crossing` | Passage à niveau | `Barrier_L/R` | `BarriersClose` |
| `station-platform`, `metro-entrance`, `tram-stop` | Quai de gare, bouche de métro, arrêt de tram | — | — |

- Écartement normal (1,435 m). Chaque essieu est un nœud qui tourne ; chaque bogie est un nœud qui pivote. Le matériel roulant repose sur ses roues à y = 0 ; la voie donne la hauteur du rail dans `Socket_RailTop`.
- Attelages : `Socket_CouplerFront` et `Socket_CouplerBack` pour composer une rame. La caisse ne bouge dans aucun clip : le moteur déplace le train sur la voie.
- Livrées : `Paint1` (caisse), `Paint2` (bande et portes), `Paint3` (toit et abouts), recolorables par six livrées civiles (rouge, bleu, vert, jaune, blanc, gris).
- Chaque modèle : variante épave, deux niveaux de détail, trois sprites, masques, Prefab + Animator Controller, SHA-256, `metadata.json`.
- Pas encore de voie courbe ni d'aiguillage. Non vérifié en navigateur.
