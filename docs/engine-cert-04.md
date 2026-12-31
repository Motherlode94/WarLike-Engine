# CERT.04 — Navigation simultanée

22 décembre 2026 · base [7f09e2e](https://github.com/Motherlode94/WarLike-Engine/commit/7f09e2eef8ef2b6031b156ae055cb1a8e5c314c5) · [Données brutes](engine-cert-04-results.json)

**Résultat partiel.** Les trajets parallèles aboutissent jusqu’à 1 000 agents. Deux agents parfaitement alignés allant en sens opposés peuvent subir un retard important, sensible à l’ordre de traitement et au calcul de chemin utilisé.

## Méthode

Node 24.24.0, terrain plat, 64 pixels par mètre, vitesse nominale de 3,5 m/s, 60 pas par seconde simulée. La distance directe est de 14 m pour chaque agent. Arrivée à 2 pixels au plus de la cible. La durée indiquée est le dernier des premiers passages dans cette tolérance. Les positions finales sont vérifiées séparément. Aucun rendu ni physique Rapier.

```bash
node scripts/cert04-navigation.mjs
node scripts/cert04-wasm.mjs
```

La deuxième commande initialise le module du dépôt et vérifie que des requêtes natives ont été effectuées (2 287 ici). Le déplacement reste géré par JavaScript. Les scripts contrôlent les coordonnées, l’acceptation, l’arrivée parallèle et l’absence de chevauchement des boîtes de 32 × 32 pixels dans les scénarios à deux agents. Le délai des face-à-face est une mesure diagnostique sans seuil bloquant.

## Voies parallèles

Groupes de 50 au plus, lignes espacées de 2 m. Tous les agents arrivent au pas 259, soit 4,32 s, à chaque palier et sur les deux chemins. Le P95 mesure uniquement la mise à jour des pas 31 à 240, pendant le mouvement.

| Agents | P95 JS (ms) | P95 WASM activé (ms) |
| ---: | ---: | ---: |
| 20 | 4.36 | 1.98 |
| 50 | 1.93 | 2.01 |
| 100 | 2.89 | 2.00 |
| 250 | 5.90 | 3.24 |
| 500 | 7.82 | 5.94 |
| 1000 | 10.15 | 10.10 |

Pour 1 000 agents, les 20 ordres synchrones cumulés prennent 531 ms en JS et 524 ms avec WASM. Le coût de planification est distinct de la boucle mesurée. Un ordre unique de 129 membres donne 128 places et exclut le membre 129. Ces résultats ne permettent pas de conclure à un gain par rapport à CERT.02, dont les distances et la densité diffèrent.

## Face-à-face et contrôles

Deux agents partent des centres (256, 640) et (1024, 640) et visent (1152, 640) et (128, 640). Le test inverse les tableaux des agents et de leurs cibles ensemble. Il reproduit aussi la scène décalée de 128 pixels vers la gauche.

| Configuration | JS (s) | WASM activé (s) |
| --- | ---: | ---: |
| Face-à-face aligné | 28,13 | 68,15 |
| Même trajet, ordre inversé | 19,78 | 14,03 |
| Décalage latéral de 25 cm | 6,48 | 7,07 |
| Décalage latéral de 1 m | 4,32 | 4,32 |
| Croisement perpendiculaire | 5,68 | 5,68 |
| Échange exact des positions | 6,47 | 6,47 |
| Contournement d’un obstacle fixe | 4,88 | 4,88 |

À 60 s dans le cas aligné avec WASM, aucune arrivée et aucun indicateur failed, avec une distance restante maximale de 28,12 m. Le rejeu prolongé retrouve les deux arrivées au pas 4 089 dans les deux positions de départ. Le retard est reproductible. La cause exacte reste à isoler dans la sélection des détours et les recalculs de trajectoire. Le décalage latéral sert de contrôle expérimental.

Reproduction prolongée sous Bash depuis la racine, dans des copies temporaires des scripts.

```bash
(
  set -e
  a=$(mktemp scripts/long-nav-XXXXXX.mjs)
  b=$(mktemp scripts/long-wasm-XXXXXX.mjs)
  trap 'rm -f "$a" "$b"' EXIT
  sed -e 's/\[20,50,100,250,500,1000\]/[]/' -e 's/\[0,16,64,128\]/[0]/' -e 's/3600/18000/g' scripts/cert04-navigation.mjs > "$a"
  sed "s/cert04-navigation.mjs/$(basename "$a")/" scripts/cert04-wasm.mjs > "$b"
  node "$b"
)
```

Les 102 tests ciblés de CERT.03 ont réussi. Aucun fichier du moteur modifié. La prochaine vérification doit tracer la distance restante et les changements de direction à chaque recalcul, sur ces deux ordres, avant de choisir une correction.
