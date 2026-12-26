# GODOT.01 — prototype Godot Web isolé

Preuve de faisabilité demandée par WL-GODOT-001 : un runtime Godot WebAssembly affiche une scène 2D et une scène 3D dans un navigateur et se pilote depuis la page. **Ce n'est pas une intégration** : rien dans `js/` ne l'importe, aucun projet WarLike ne l'utilise, aucun backend ne change.

## Version et licence épinglées

- Godot **4.7.2-stable** (officiel, `ed1daf0bf`), modèle d'export Web **sans threads**, rendu `gl_compatibility` (WebGL 2).
- Licence du moteur : MIT (Godot Engine contributors, Juan Linietsky, Ariel Manzur). Les composants tiers du binaire sont listés dans le `COPYRIGHT.txt` de Godot ; à reprendre dans `THIRD_PARTY_NOTICES.md` avant toute livraison.
- Les fichiers sont téléchargés depuis les versions officielles de `godotengine/godot` et vérifiés avec les sommes SHA-512 publiées (`build.sh`).

## Construire et vérifier

```sh
godot/prototype-01/build.sh /tmp/godot-out          # environ 1,4 Go téléchargés la première fois
WARLIKE_CHROMIUM=/chemin/vers/chrome node scripts/test-godot-prototype-browser.mjs /tmp/godot-out
```

Le dossier exporté n'est pas versionné. Aucun workflow ne lance ce test : le téléchargement est trop lourd pour chaque pull request.

## Ce que le test prouve (26 décembre 2026, Chrome, rendu logiciel SwiftShader)

| Point | Résultat |
| --- | --- |
| Scène 2D visible | oui : sol, carré, triangle, texte ; démarrage en 1,0 s |
| Scène 3D visible | oui : sol, cube, sphère, lumière directionnelle et ombres ; démarrage en 1,1 s |
| Hébergement statique ordinaire | oui : aucune isolation cross-origin (`crossOriginIsolated` est faux) |
| Page → Godot | `window.warlikeGodotCommand` déplace un nœud nommé ; Godot renvoie la position ; l'image change |
| Godot → page | état publié dans `window.warlikeGodotProbe` et par l'événement `warlike:godot` |
| Commande inconnue | refusée avec un message |
| Requêtes hors origine | aucune |

Les temps sont ceux d'un serveur local ; ils ne disent rien d'un réseau réel ni d'un vrai GPU.

## Limites mesurées, à trancher avant GODOT.02

- **Poids** : `index.wasm` pèse 39,5 Mo (10,2 Mo en gzip), contre 5,5 Mo (0,94 Mo en gzip) pour le lecteur actuel. Cloudflare Pages refuse les fichiers de plus de 25 Mio : ce binaire ne peut pas être servi tel quel par le site actuel. Il faut soit un autre hébergement pour ce fichier, soit un modèle d'export compilé sans les modules inutiles.
- **Pas de threads** dans ce modèle : la physique et le chargement tournent sur le fil principal.
- **Rien du contrat WarLike n'est couvert** : identifiants stables, hiérarchie, composants, Play / Stop, WarScript, GLB, export. Ce sont les lots GODOT.02 et suivants.
- Non vérifié : Firefox, Safari, mobile, vrai GPU, mémoire sur une grande scène.

## Décision du propriétaire à consigner

Le 26 décembre 2026, le propriétaire a précisé que WarLike garde sa Hierarchy, ses GameObjects, son Inspector, ses composants, WarScript, WarNode, son gestionnaire d'assets et son interface, et reprend de Godot ses pratiques de construction 2D / 3D et de Play. Reste à confirmer si Godot est embarqué comme moteur de rendu et de simulation (WL-GODOT-001) ou seulement pris comme référence d'ergonomie : ce prototype sert à la première lecture, pas à la seconde.
