# Prise en main et fiabilité des actions — relevé (22 décembre 2026)

Parcours d'un nouvel utilisateur dans Chromium (1440 × 900), sur `main` à `07be7953` : ouvrir le moteur, créer un projet vierge 3D, créer un objet, lancer Tester. Le relevé ne couvre que ce qui a été réellement exécuté ; la liste « Pas encore parcouru » dit ce qui reste.

## Constats

| # | Constat | Gravité | État |
|---|---|---|---|
| 1 | Premier « Tester » sur un projet neuf : écran noir « Aucune caméra active », sans explication ni moyen d'avancer. | Bloquant pour un débutant | Corrigé sur cette branche (ONBOARD.01, ci-dessous) |
| 2 | « Créer un GameObject » crée toujours un cube (« Object 1 ») avec Mesh Renderer et Box Collider. | Élevée | Déjà corrigé par la PR ouverte #875 (GameObject vide) ; non refait ici |
| 3 | L'objet créé est minuscule dans la vue Scène, sous le gizmo : la vue n'est pas cadrée sur lui. | Moyenne | À faire, à réévaluer après #875 |
| 4 | Dock du bas à 1440 px : les onglets « Project / Assets », « Assets / Fonts », « Audio Mixer », « Game Cursor » passent sur deux lignes et sont coupés. | Moyenne | À faire |
| 5 | Inspector : libellés en deux langues (« Add Component », « Untagged », « Layer », « Normal » à côté de « Actif », « Statique », « Supprimer objet 3D »). | Faible | À faire |
| 6 | Échap n'arrête pas Play. Peut être voulu (la touche appartient au jeu) : à confirmer avant tout changement. | À décider | — |

## Suite du relevé (23 décembre 2026)

Corrigés depuis : 1 (#877), 2 (#875), 3 (#879, vue Scène à l'ouverture), 4 (#883, barre du dock), sections socket permanentes (#880), signal `warlike:project-opened` jamais envoyé (#882), lisibilité de l'Inspector (#878). Reste le point 5 (deux langues) et le point 6 (Échap).

Le parcours 2D à la souris, l'import d'une image et l'export par l'interface ont été joués : résultats et nouveaux constats dans [parity-edit-play-export.md](parity-edit-play-export.md) (tableau « Écarts et défauts relevés »).

## Pas encore parcouru

Enregistrer et son retour visuel, recharger puis rouvrir le projet, supprimer et annuler, menu Aide, parcours 2D complet à la souris, import d'un asset, glisser depuis la bibliothèque, export. Play / Pause / Stop et la récupération des projets sont couverts par la PR ouverte #874 (ENGINE.CERT.06).

## ONBOARD.01 — sortir de l'écran noir

La règle FIX.CAMERA.01 reste entière : le jeu ne crée jamais de caméra à la place de l'auteur, et un jeu exporté sans caméra affiche le message seul. Ce qui change est dans l'éditeur uniquement : la couverture noire de la vue Jeu explique la cause et propose un bouton.

- En Play : « ■ Arrêter et ajouter une caméra ». Play s'arrête d'abord, parce que ce qui est créé pendant Play est annulé par Stop.
- En édition, onglet Jeu : « ＋ Ajouter une caméra ».
- Le bouton fait exactement ce que fait GameObject → Main Camera (3D) ou Main Camera 2D : un objet, sélectionné, un pas d'historique, annulable par Ctrl+Z. Rien d'autre dans la scène ne change.
- `js/core/game-camera-source.js` n'importe aucun module d'éditeur : l'éditeur enregistre l'action par `setNoCameraAction()` ; avec `__WARLIKE_BUILD__` elle est ignorée.
- Aucun format de projet ni clé de stockage n'est touché (WL-COMPAT-001) : les projets existants sans caméra voient le même bouton, rien n'est ajouté sans clic.

Preuve : `scripts/test-onboarding-no-camera-browser.mjs` (`onboarding-no-camera-browser.yml`), en 2D et en 3D. `scripts/test-camera-01-browser.mjs` passe sans changement.
