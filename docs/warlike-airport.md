# WarLike Originals — Aéroport civil

Huit modèles construits avec le kit des véhicules (`scripts/assets/warlike-vehicles/airport.mjs`). Dossier `assets/free/warlike/airport/`, identifiants `warlike-airport-<id>`.

| Identifiant | Modèle | Pièces mobiles | Clips en plus de `Idle` |
|---|---|---|---|
| `airliner` | Avion de ligne biréacteur (36 m) | `Fan_L/R`, `Gear_N/L/R`, `Flap_L/R`, `Rudder`, `Door_L/R` | `FanSpin`, `GearUp`, `FlapsDown`, `RudderTurn`, `DoorsOpen` |
| `terminal` | Terminal passagers | `Door_L/R` | `DoorsOpen` |
| `jet-bridge` | Passerelle d'embarquement | `Tunnel`, `Extension` | `BridgeExtend`, `BridgeSwing` |
| `runway-segment` | Piste, tronçon de 40 m | — | — |
| `pushback-tug` | Tracteur de repoussage | roues directrices, `TowBar` | `Drive`, `Reverse`, `Steer`, `TowBarLower` |
| `baggage-cart` | Chariot à bagages | roues, `Drawbar` | `Drive`, `Reverse`, `Steer` |
| `stairs-truck` | Escalier d'embarquement automoteur | roues directrices, `Stairs` | `Drive`, `Reverse`, `Steer` |
| `apron-light-mast` | Mât d'éclairage de piste | `Crown` | `CrownLower` |

- Points d'attache pour assembler une scène : `Socket_Door` (avion, passerelle, escalier), `Socket_Tow` (avion, tracteur, chariot), `Socket_Gate` (terminal, passerelle), `Socket_Start` / `Socket_End` (piste).
- Six livrées civiles recolorables ; épave, deux niveaux de détail, trois sprites, masques, Prefab + Animator Controller, SHA-256, `metadata.json`.
- Le corps ne bouge dans aucun clip. Non vérifié en navigateur.
